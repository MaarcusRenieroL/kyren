import { TRPCError } from "@trpc/server";
import { and, eq, inArray, lte, gte, sql } from "@kyren/db/drizzle";
import { employees, leaveRequests } from "@kyren/db/schema";
import { encryptField } from "@kyren/utils/field-crypto";
import { z } from "zod";

import { currentMemberId } from "../../chat";
import { isoDate, uuid } from "../../zod-common";
import { currentEmployee } from "./employees";
import { annualLeaveBalance, annualLeaveUsed } from "./leave-balance";
import { countWeekdays, leaveTypes, procedure } from "./types";

export const hrLeaveMutationsProcedures = {
  leaveRequest: procedure("hr.view", ["leave.requested"], ["hr.leave.request"])
    .input(
      z
        .object({
          type: z.enum(leaveTypes).default("annual"),
          startDate: isoDate,
          endDate: isoDate,
          note: z.string().trim().max(500).nullable().default(null),
        })
        .refine((value) => value.endDate >= value.startDate, {
          message: "The leave can't end before it starts.",
          path: ["endDate"],
        })
        .refine(
          (value) =>
            +new Date(value.endDate) - +new Date(value.startDate) <=
            366 * 864e5,
          { message: "Leave can span at most a year.", path: ["endDate"] },
        ),
    )
    .mutation(async ({ ctx, input }) => {
      if (!(await ctx.permissions.can("hr.leave.request"))) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can't request leave.",
        });
      }

      const employee = await currentEmployee(ctx);

      if (!employee) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You don't have an employee record yet. Ask HR to add you.",
        });
      }

      if (employee.status === "former") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Former employees can't request leave.",
        });
      }

      if (employee.startDate && input.startDate < employee.startDate) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Leave can't start before your start date.",
        });
      }

      if (employee.endDate && input.endDate > employee.endDate) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Leave can't extend past your end date.",
        });
      }

      const days = countWeekdays(input.startDate, input.endDate);

      if (days === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "That range only covers a weekend.",
        });
      }

      return ctx.db.transaction(async (tx) => {
        // One request per person at a time, so the overlap check cannot be
        // raced by a double submit.
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${`leave:${employee.id}`}, 0))`,
        );

        const [overlap] = await tx
          .select({ id: leaveRequests.id })
          .from(leaveRequests)
          .where(
            and(
              eq(leaveRequests.employeeId, employee.id),
              inArray(leaveRequests.status, ["pending", "approved"]),
              lte(leaveRequests.startDate, input.endDate),
              gte(leaveRequests.endDate, input.startDate),
            ),
          )
          .limit(1);

        if (overlap) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "You already have leave requested for some of those days.",
          });
        }

        // Annual leave can't go past each calendar year's allowance, when one is set.
        if (input.type === "annual") {
          const startYear = Number(input.startDate.slice(0, 4));
          const endYear = Number(input.endDate.slice(0, 4));
          const pendingByYear = new Map<number, number>();

          for (let year = startYear; year <= endYear; year += 1) {
            const segStart =
              year === startYear ? input.startDate : `${year}-01-01`;
            const segEnd = year === endYear ? input.endDate : `${year}-12-31`;
            const segDays = countWeekdays(segStart, segEnd);

            if (segDays === 0) continue;

            // Monthly accrual: what is earned by the month the leave ends in that year,
            // plus verifying total full-year balance so future-month requests don't
            // falsely block earlier-month requests.
            const segEndMonth = Number(segEnd.slice(5, 7));
            const accruedBalance = await annualLeaveBalance(
              tx,
              employee,
              year,
              segEndMonth,
              pendingByYear,
            );
            const fullYearBalance =
              segEndMonth < 12
                ? await annualLeaveBalance(
                    tx,
                    employee,
                    year,
                    12,
                    pendingByYear,
                  )
                : accruedBalance;

            if (accruedBalance && fullYearBalance) {
              const left = Math.min(
                accruedBalance.remaining,
                fullYearBalance.remaining,
              );

              if (segDays > left) {
                throw new TRPCError({
                  code: "BAD_REQUEST",
                  message:
                    left > 0
                      ? `You have ${left} ${left === 1 ? "day" : "days"} of annual leave left in ${year}.`
                      : `You have no annual leave left in ${year}.`,
                });
              }
            }

            pendingByYear.set(year, (pendingByYear.get(year) ?? 0) + segDays);
          }

          // If carry-over is enabled, ensure retroactive requests in year Y do not
          // retroactively invalidate already-booked annual leave in year Y+1.
          if ((employee.annualLeaveCarryOverDays ?? 0) > 0) {
            const nextYear = endYear + 1;
            const nextUsed = await annualLeaveUsed(
              tx,
              employee.id,
              nextYear,
              12,
            );
            if (nextUsed > 0) {
              const nextBalance = await annualLeaveBalance(
                tx,
                employee,
                nextYear,
                12,
                pendingByYear,
              );
              if (
                nextBalance &&
                nextBalance.earned + nextBalance.carried < nextUsed
              ) {
                throw new TRPCError({
                  code: "BAD_REQUEST",
                  message: `Those days were already carried over and used in ${nextYear}.`,
                });
              }
            }
          }
        }

        const [row] = await tx
          .insert(leaveRequests)
          .values({
            ...input,
            note: encryptField(input.note),
            days,
            organizationId: ctx.activeOrganization.id,
            employeeId: employee.id,
          })
          .returning({ id: leaveRequests.id });

        await ctx.audit.record(tx, {
          action: "leave.requested",
          target: { id: row!.id, label: employee.name },
          metadata: { type: input.type, days },
        });

        return { id: row!.id };
      });
    }),

  leaveCancel: procedure("hr.leave.request", ["leave.cancelled"])
    .input(z.object({ id: uuid }))
    .mutation(async ({ ctx, input }) => {
      const mine = await currentEmployee(ctx);

      if (!mine) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "There's no pending request of yours to cancel.",
        });
      }

      await ctx.db.transaction(async (tx) => {
        const result = await tx
          .update(leaveRequests)
          .set({ status: "cancelled" })
          .where(
            and(
              eq(leaveRequests.id, input.id),
              eq(leaveRequests.organizationId, ctx.activeOrganization.id),
              eq(leaveRequests.employeeId, mine.id),
              eq(leaveRequests.status, "pending"),
            ),
          )
          .returning({ id: leaveRequests.id });

        if (!result.length) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "There's no pending request of yours to cancel.",
          });
        }

        await ctx.audit.record(tx, {
          action: "leave.cancelled",
          target: { id: input.id, label: mine.name },
        });
      });

      return { id: input.id };
    }),

  leaveDecide: procedure("hr.view", ["leave.decided"])
    .input(z.object({ id: uuid, decision: z.enum(["approved", "rejected"]) }))
    .mutation(async ({ ctx, input }) => {
      const decider = await currentMemberId(ctx);
      const canManage = await ctx.permissions.can("hr.manage");
      const [row] = await ctx.db
        .select({
          request: leaveRequests,
          name: employees.name,
          managerId: employees.managerId,
        })
        .from(leaveRequests)
        .innerJoin(employees, eq(employees.id, leaveRequests.employeeId))
        .where(
          and(
            eq(leaveRequests.id, input.id),
            eq(leaveRequests.organizationId, ctx.activeOrganization.id),
          ),
        )
        .limit(1);

      if (!row) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Request not found.",
        });
      }

      const mine = await currentEmployee(ctx);

      // Someone else has to decide your own leave.
      if (mine && mine.id === row.request.employeeId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Ask another manager to decide your own leave.",
        });
      }

      const isDirectManager = Boolean(mine && row.managerId === mine.id);

      if (!canManage && !isDirectManager) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can only decide leave for your direct reports.",
        });
      }

      await ctx.db.transaction(async (tx) => {
        // The status is part of the filter, so two deciders cannot both win.
        const decided = await tx
          .update(leaveRequests)
          .set({
            status: input.decision,
            decidedByMemberId: decider,
            decidedAt: new Date(),
          })
          .where(
            and(
              eq(leaveRequests.id, row.request.id),
              eq(leaveRequests.organizationId, ctx.activeOrganization.id),
              eq(leaveRequests.status, "pending"),
            ),
          )
          .returning({ id: leaveRequests.id });

        if (!decided.length) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "That request has already been decided.",
          });
        }

        await ctx.audit.record(tx, {
          action: "leave.decided",
          target: { id: row.request.id, label: row.name },
          metadata: { decision: input.decision, days: row.request.days },
        });
      });

      return { id: row.request.id };
    }),
};
