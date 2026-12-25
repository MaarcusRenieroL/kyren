import { TRPCError } from "@trpc/server";
import { and, asc, eq } from "@kyren/db/drizzle";
import { members, taskRecurrences } from "@kyren/db/schema";
import { sanitizeRichText } from "@kyren/utils";
import { z } from "zod";

import { currentMemberId } from "../chat";
import { loadProjectById, projectFromInput } from "../resources";
import { assertAnyPermission, permissionProcedure, router } from "../trpc";
import { isoDate } from "../zod-common";
import {
  createDueRecurringTasks,
  nextOccurrence,
  type Cadence,
} from "../recurring-tasks";
import { assertProjectAssignee } from "./task/helpers";

const procedure = (audit?: string[]) =>
  permissionProcedure("tasks.create", projectFromInput, {
    module: "tasks",
    audit,
  });

const scope = (organizationId: string, projectId: string) =>
  and(
    eq(taskRecurrences.organizationId, organizationId),
    eq(taskRecurrences.projectId, projectId),
  );

export const recurrenceRouter = router({
  /** The repeating tasks of one project. */
  list: permissionProcedure("tasks.view", projectFromInput, { module: "tasks" })
    .input(z.object({ projectId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      if (!(await loadProjectById(ctx, input.projectId))) {
        return [];
      }
      return ctx.db
        .select()
        .from(taskRecurrences)
        .where(scope(ctx.activeOrganization.id, input.projectId))
        .orderBy(asc(taskRecurrences.createdAt));
    }),

  create: procedure(["recurrence.created"])
    .input(
      z.object({
        projectId: z.string().uuid(),
        name: z.string().trim().min(1).max(120),
        description: z.string().trim().max(10_000).optional(),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
        assignedToMemberId: z.string().uuid().nullable().optional(),
        dueInDays: z.number().int().min(0).max(365).nullable().optional(),
        cadence: z.enum(["daily", "weekly", "monthly"]),
        startsOn: isoDate,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = ctx.activeOrganization.id;
      const project = await loadProjectById(ctx, input.projectId);

      // A project of another organisation reads as missing.
      if (!project) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const startsOn = new Date(`${input.startsOn}T09:00:00.000Z`);

      if (Number.isNaN(startsOn.getTime())) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Pick a start date.",
        });
      }

      if (input.assignedToMemberId) {
        await assertAnyPermission(ctx, ["tasks.assign"], { project });
        await assertProjectAssignee(
          ctx.db,
          organizationId,
          project,
          input.assignedToMemberId,
        );
      }

      const memberId = await currentMemberId(ctx);

      const row = await ctx.db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(taskRecurrences)
          .values({
            organizationId,
            projectId: input.projectId,
            name: input.name,
            description: input.description
              ? sanitizeRichText(input.description)
              : null,
            priority: input.priority,
            assignedToMemberId: input.assignedToMemberId ?? null,
            dueInDays: input.dueInDays ?? null,
            cadence: input.cadence,
            nextRunAt: startsOn,
            createdByMemberId: memberId,
          })
          .returning();

        await ctx.audit.record(tx, {
          action: "recurrence.created",
          target: { id: inserted!.id, label: inserted!.name },
          projectId: input.projectId,
        });

        return inserted!;
      });

      if (startsOn.getTime() <= Date.now()) {
        await createDueRecurringTasks(ctx.db, new Date(), organizationId).catch(
          () => {},
        );
      }

      return row;
    }),

  setEnabled: procedure(["recurrence.paused"])
    .input(
      z.object({
        projectId: z.string().uuid(),
        id: z.string().uuid(),
        enabled: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!(await loadProjectById(ctx, input.projectId))) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found.",
        });
      }
      return ctx.db.transaction(async (tx) => {
        const [existing] = await tx
          .select({
            id: taskRecurrences.id,
            nextRunAt: taskRecurrences.nextRunAt,
            cadence: taskRecurrences.cadence,
          })
          .from(taskRecurrences)
          .where(
            and(
              scope(ctx.activeOrganization.id, input.projectId),
              eq(taskRecurrences.id, input.id),
            ),
          )
          .limit(1);

        if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

        const now = new Date();
        const nextRunAt =
          input.enabled && existing.nextRunAt < now
            ? nextOccurrence(
                existing.nextRunAt,
                existing.cadence as Cadence,
                now,
              )
            : existing.nextRunAt;

        const [row] = await tx
          .update(taskRecurrences)
          .set({ enabled: input.enabled, nextRunAt })
          .where(eq(taskRecurrences.id, existing.id))
          .returning();

        if (!row) throw new TRPCError({ code: "NOT_FOUND" });

        await ctx.audit.record(tx, {
          action: "recurrence.paused",
          target: { id: row.id, label: row.name },
          projectId: input.projectId,
          metadata: { enabled: input.enabled },
        });

        return row;
      });
    }),

  remove: procedure(["recurrence.removed"])
    .input(z.object({ projectId: z.string().uuid(), id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!(await loadProjectById(ctx, input.projectId))) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found.",
        });
      }
      return ctx.db.transaction(async (tx) => {
        const [row] = await tx
          .delete(taskRecurrences)
          .where(
            and(
              scope(ctx.activeOrganization.id, input.projectId),
              eq(taskRecurrences.id, input.id),
            ),
          )
          .returning();

        if (!row) throw new TRPCError({ code: "NOT_FOUND" });

        await ctx.audit.record(tx, {
          action: "recurrence.removed",
          target: { id: row.id, label: row.name },
          projectId: input.projectId,
        });

        return { ok: true };
      });
    }),
});
