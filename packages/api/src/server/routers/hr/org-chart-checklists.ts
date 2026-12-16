import { TRPCError } from "@trpc/server";
import { and, asc, eq, ne } from "@kyren/db/drizzle";
import { employees, hrChecklists } from "@kyren/db/schema";
import { z } from "zod";

import { permissionProcedure } from "../../trpc";

const uuid = z.string().uuid();

export const hrOrgChartChecklistsProcedures = {
  /** Cycle-safe reporting tree derived from active/leaving employees. */
  orgChart: permissionProcedure("hr.view", undefined, {
    module: "hr",
  }).query(async ({ ctx }) => {
    const rows = await ctx.db
      .select({
        id: employees.id,
        name: employees.name,
        title: employees.jobTitle,
        department: employees.department,
        managerId: employees.managerId,
        status: employees.status,
      })
      .from(employees)
      .where(
        and(
          eq(employees.organizationId, ctx.activeOrganization.id),
          ne(employees.status, "former"),
        ),
      )
      .orderBy(asc(employees.name));

    const ids = new Set(rows.map((r) => r.id));

    return rows.map((row) => ({
      ...row,
      managerId:
        row.managerId && row.managerId !== row.id && ids.has(row.managerId)
          ? row.managerId
          : null,
    }));
  }),

  checklistList: permissionProcedure("hr.view", undefined, {
    module: "hr",
  })
    .input(z.object({ employeeId: uuid }))
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select()
        .from(hrChecklists)
        .where(
          and(
            eq(hrChecklists.organizationId, ctx.activeOrganization.id),
            eq(hrChecklists.employeeId, input.employeeId),
          ),
        )
        .orderBy(asc(hrChecklists.createdAt));
    }),

  checklistAdd: permissionProcedure("hr.manage", undefined, {
    module: "hr",
    audit: ["hr.checklist_created"],
  })
    .input(
      z.object({
        employeeId: uuid,
        kind: z.enum(["onboarding", "offboarding"]).default("onboarding"),
        title: z.string().trim().min(1).max(200),
        dueAt: z.coerce.date().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.transaction(async (tx) => {
        const [item] = await tx
          .insert(hrChecklists)
          .values({
            organizationId: ctx.activeOrganization.id,
            employeeId: input.employeeId,
            kind: input.kind,
            title: input.title,
            dueAt: input.dueAt ?? null,
          })
          .returning();

        await ctx.audit.record(tx, {
          action: "hr.checklist_created",
          target: { id: item!.id, label: item!.title },
        });

        return item!;
      });
    }),

  checklistToggle: permissionProcedure("hr.manage", undefined, {
    module: "hr",
    audit: ["hr.checklist_toggled"],
  })
    .input(z.object({ id: uuid, completed: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.transaction(async (tx) => {
        const [updated] = await tx
          .update(hrChecklists)
          .set({ completedAt: input.completed ? new Date() : null })
          .where(
            and(
              eq(hrChecklists.id, input.id),
              eq(hrChecklists.organizationId, ctx.activeOrganization.id),
            ),
          )
          .returning();

        if (!updated) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Checklist item not found.",
          });
        }

        await ctx.audit.record(tx, {
          action: "hr.checklist_toggled",
          target: { id: updated.id, label: updated.title },
        });

        return updated;
      });
    }),
};
