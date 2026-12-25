import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, isNull, sql } from "@kyren/db/drizzle";
import {
  keyResultCheckIns,
  keyResults,
  keyResultTasks,
  members,
  objectives,
  projects,
  tasks,
  users,
} from "@kyren/db/schema";
import { z } from "zod";

import { currentMemberId } from "../../chat";
import { listProcedure, permissionProcedure, router } from "../../trpc";

const uuid = z.string().uuid();

const objectiveInput = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).nullable().optional(),
  period: z.string().trim().max(40).nullable().optional(),
  status: z.enum(["active", "closed"]),
  ownerMemberId: uuid.nullable().optional(),
});

const keyResultInput = z.object({
  id: uuid.optional(),
  objectiveId: uuid,
  title: z.string().trim().min(1).max(160),
  kind: z.enum(["metric", "tasks"]),
  startValue: z.number().finite().optional(),
  targetValue: z.number().finite().optional(),
  currentValue: z.number().finite().optional(),
  unit: z.string().trim().max(24).nullable().optional(),
  ownerMemberId: uuid.nullable().optional(),
});

const confidence = z.enum(["on_track", "at_risk", "off_track"]);

const manage = (audit: string[]) =>
  permissionProcedure("tasks.manage_goals", undefined, {
    module: "tasks",
    audit,
  });

/** How far a metric has moved from its start to its target, from 0 to 1. */
export function metricProgress(start: number, target: number, current: number) {
  if (target === start) return current >= target ? 1 : 0;

  return Math.min(1, Math.max(0, (current - start) / (target - start)));
}

export const goalsKeyResultsProcedures = {
  saveKeyResult: manage(["goal.saved"])
    .input(keyResultInput)
    .mutation(async ({ ctx, input }) => {
      const reachable = await ctx.permissions.reachable(["tasks.view"]);
      if (!reachable["tasks.view"]) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const organizationId = ctx.activeOrganization.id;
      const [objective] = await ctx.db
        .select({
          id: objectives.id,
          title: objectives.title,
          status: objectives.status,
        })
        .from(objectives)
        .where(
          and(
            eq(objectives.id, input.objectiveId),
            eq(objectives.organizationId, organizationId),
          ),
        )
        .limit(1);

      if (!objective) throw new TRPCError({ code: "NOT_FOUND" });
      if (objective.status === "closed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Closed goals cannot be changed.",
        });
      }

      if (input.ownerMemberId) {
        const [owner] = await ctx.db
          .select({ id: members.id })
          .from(members)
          .where(
            and(
              eq(members.id, input.ownerMemberId),
              eq(members.organizationId, organizationId),
            ),
          )
          .limit(1);
        if (!owner) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Owner must belong to this organization.",
          });
        }
      }

      const updateValues: {
        title: string;
        kind: "metric" | "tasks";
        startValue?: number;
        targetValue?: number;
        currentValue?: number;
        unit?: string | null;
        ownerMemberId?: string | null;
        updatedAt: Date;
      } = {
        title: input.title,
        kind: input.kind,
        updatedAt: new Date(),
      };
      if (input.startValue !== undefined)
        updateValues.startValue = input.startValue;
      if (input.targetValue !== undefined)
        updateValues.targetValue = input.targetValue;
      if (input.currentValue !== undefined)
        updateValues.currentValue = input.currentValue;
      if (input.unit !== undefined) updateValues.unit = input.unit || null;
      if (input.ownerMemberId !== undefined)
        updateValues.ownerMemberId = input.ownerMemberId;

      return ctx.db.transaction(async (tx) => {
        const [row] = input.id
          ? await tx
              .update(keyResults)
              .set(updateValues)
              .where(
                and(
                  eq(keyResults.id, input.id),
                  eq(keyResults.objectiveId, objective.id),
                  eq(keyResults.organizationId, organizationId),
                ),
              )
              .returning()
          : await tx
              .insert(keyResults)
              .values({
                organizationId,
                objectiveId: objective.id,
                title: input.title,
                kind: input.kind,
                startValue: input.startValue ?? 0,
                targetValue: input.targetValue ?? 100,
                currentValue: input.currentValue ?? input.startValue ?? 0,
                unit: input.unit || null,
                ownerMemberId: input.ownerMemberId ?? null,
              })
              .returning();

        if (!row) throw new TRPCError({ code: "NOT_FOUND" });

        await ctx.audit.record(tx, {
          action: "goal.saved",
          target: { id: row.id, label: `${objective.title}: ${row.title}` },
        });

        return row;
      });
    }),

  removeKeyResult: manage(["goal.deleted"])
    .input(z.object({ id: uuid }))
    .mutation(({ ctx, input }) =>
      ctx.db.transaction(async (tx) => {
        const [row] = await tx
          .delete(keyResults)
          .where(
            and(
              eq(keyResults.id, input.id),
              eq(keyResults.organizationId, ctx.activeOrganization.id),
            ),
          )
          .returning();

        if (!row) throw new TRPCError({ code: "NOT_FOUND" });

        await ctx.audit.record(tx, {
          action: "goal.deleted",
          target: { id: row.id, label: row.title },
        });

        return { ok: true };
      }),
    ),

  /** Links tasks by key. Keys that are unknown or not viewable are skipped. */
  linkTasks: manage(["goal.saved"])
    .input(
      z.object({
        keyResultId: uuid,
        keys: z.array(z.string().trim().min(1).max(40)).min(1).max(100),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const reachable = await ctx.permissions.reachable(["tasks.view"]);
      if (!reachable["tasks.view"]) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const organizationId = ctx.activeOrganization.id;
      const [kr] = await ctx.db
        .select({
          id: keyResults.id,
          title: keyResults.title,
          kind: keyResults.kind,
          ownerMemberId: keyResults.ownerMemberId,
          objectiveStatus: objectives.status,
        })
        .from(keyResults)
        .innerJoin(objectives, eq(objectives.id, keyResults.objectiveId))
        .where(
          and(
            eq(keyResults.id, input.keyResultId),
            eq(keyResults.organizationId, organizationId),
          ),
        )
        .limit(1);

      if (!kr) throw new TRPCError({ code: "NOT_FOUND" });
      if (kr.objectiveStatus === "closed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Closed goals cannot be changed.",
        });
      }
      if (kr.kind !== "tasks") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Tasks can only be linked to task-based key results.",
        });
      }

      const viewable = await ctx.permissions.viewableProjectIds("tasks.view");
      const found = viewable.length
        ? await ctx.db
            .select({ id: tasks.id })
            .from(tasks)
            .where(
              and(
                eq(tasks.organizationId, organizationId),
                inArray(tasks.key, input.keys),
                inArray(tasks.projectId, viewable),
                isNull(tasks.deletedAt),
              ),
            )
        : [];

      return ctx.db.transaction(async (tx) => {
        const inserted = found.length
          ? await tx
              .insert(keyResultTasks)
              .values(found.map((t) => ({ keyResultId: kr.id, taskId: t.id })))
              .onConflictDoNothing()
              .returning({ taskId: keyResultTasks.taskId })
          : [];

        if (inserted.length) {
          await ctx.audit.record(tx, {
            action: "goal.saved",
            target: { id: kr.id, label: kr.title },
          });
        } else {
          ctx.audit.skipped("goal.saved");
        }

        return { linked: inserted.length };
      });
    }),

  /** Unlinks tasks from a task-based key result. */
  unlinkTasks: manage(["goal.saved"])
    .input(
      z.object({
        keyResultId: uuid,
        taskIds: z.array(uuid).min(1).max(100),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const organizationId = ctx.activeOrganization.id;
      const [kr] = await ctx.db
        .select({
          id: keyResults.id,
          title: keyResults.title,
          objectiveStatus: objectives.status,
        })
        .from(keyResults)
        .innerJoin(objectives, eq(objectives.id, keyResults.objectiveId))
        .where(
          and(
            eq(keyResults.id, input.keyResultId),
            eq(keyResults.organizationId, organizationId),
          ),
        )
        .limit(1);

      if (!kr) throw new TRPCError({ code: "NOT_FOUND" });
      if (kr.objectiveStatus === "closed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Closed goals cannot be changed.",
        });
      }

      return ctx.db.transaction(async (tx) => {
        const deleted = await tx
          .delete(keyResultTasks)
          .where(
            and(
              eq(keyResultTasks.keyResultId, kr.id),
              inArray(keyResultTasks.taskId, input.taskIds),
            ),
          )
          .returning({ taskId: keyResultTasks.taskId });

        if (deleted.length) {
          await ctx.audit.record(tx, {
            action: "goal.saved",
            target: { id: kr.id, label: kr.title },
          });
        } else {
          ctx.audit.skipped("goal.saved");
        }

        return { unlinked: deleted.length };
      });
    }),

  /** Tasks linked to a key result, filtered to projects the viewer can see. */
  linkedTasks: listProcedure("tasks.view", "tasks")
    .input(z.object({ keyResultId: uuid }))
    .query(async ({ ctx, input }) => {
      const reachable = await ctx.permissions.reachable(["tasks.view"]);
      if (!reachable["tasks.view"]) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const organizationId = ctx.activeOrganization.id;
      const [kr] = await ctx.db
        .select({ id: keyResults.id })
        .from(keyResults)
        .where(
          and(
            eq(keyResults.id, input.keyResultId),
            eq(keyResults.organizationId, organizationId),
          ),
        )
        .limit(1);

      if (!kr) throw new TRPCError({ code: "NOT_FOUND" });

      const viewable = await ctx.permissions.viewableProjectIds("tasks.view");
      if (!viewable.length) return [];

      return ctx.db
        .select({
          id: tasks.id,
          key: tasks.key,
          name: tasks.name,
          status: tasks.status,
        })
        .from(keyResultTasks)
        .innerJoin(tasks, eq(tasks.id, keyResultTasks.taskId))
        .innerJoin(
          projects,
          and(eq(projects.id, tasks.projectId), isNull(projects.deletedAt)),
        )
        .where(
          and(
            eq(keyResultTasks.keyResultId, kr.id),
            inArray(tasks.projectId, viewable),
            isNull(tasks.deletedAt),
          ),
        )
        .orderBy(asc(tasks.key));
    }),

  /** A key result's owner can move its number without managing goals. */
  updateValue: listProcedure("tasks.view", "tasks", {
    audit: ["goal.saved"],
  })
    .input(
      z.object({
        keyResultId: uuid,
        currentValue: z.number().finite(),
        confidence,
        note: z.string().trim().max(1000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const reachable = await ctx.permissions.reachable(["tasks.view"]);
      if (!reachable["tasks.view"]) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const organizationId = ctx.activeOrganization.id;
      const [kr] = await ctx.db
        .select({
          id: keyResults.id,
          title: keyResults.title,
          kind: keyResults.kind,
          ownerMemberId: keyResults.ownerMemberId,
          objectiveStatus: objectives.status,
        })
        .from(keyResults)
        .innerJoin(objectives, eq(objectives.id, keyResults.objectiveId))
        .where(
          and(
            eq(keyResults.id, input.keyResultId),
            eq(keyResults.organizationId, organizationId),
          ),
        )
        .limit(1);

      if (!kr) throw new TRPCError({ code: "NOT_FOUND" });
      if (kr.objectiveStatus === "closed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Closed goals cannot be changed.",
        });
      }

      const me = await currentMemberId(ctx);
      const mine = kr.ownerMemberId === me;

      if (
        kr.kind !== "metric" ||
        !(mine || (await ctx.permissions.can("tasks.manage_goals")))
      ) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      return ctx.db.transaction(async (tx) => {
        await tx
          .update(keyResults)
          .set({ currentValue: input.currentValue, updatedAt: new Date() })
          .where(eq(keyResults.id, kr.id));
        await tx.insert(keyResultCheckIns).values({
          keyResultId: kr.id,
          memberId: me,
          value: input.currentValue,
          confidence: input.confidence,
          note: input.note || null,
        });
        await ctx.audit.record(tx, {
          action: "goal.saved",
          target: { id: kr.id, label: kr.title },
        });

        return { ok: true };
      });
    }),

  /** A key result's check-ins, newest first. */
  checkIns: listProcedure("tasks.view", "tasks")
    .input(z.object({ keyResultId: uuid }))
    .query(async ({ ctx, input }) => {
      const reachable = await ctx.permissions.reachable(["tasks.view"]);
      if (!reachable["tasks.view"]) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const [kr] = await ctx.db
        .select({ id: keyResults.id })
        .from(keyResults)
        .where(
          and(
            eq(keyResults.id, input.keyResultId),
            eq(keyResults.organizationId, ctx.activeOrganization.id),
          ),
        )
        .limit(1);

      if (!kr) throw new TRPCError({ code: "NOT_FOUND" });

      const rows = await ctx.db
        .select({
          id: keyResultCheckIns.id,
          value: keyResultCheckIns.value,
          confidence: keyResultCheckIns.confidence,
          note: keyResultCheckIns.note,
          at: keyResultCheckIns.createdAt,
          by: users.name,
        })
        .from(keyResultCheckIns)
        .leftJoin(members, eq(members.id, keyResultCheckIns.memberId))
        .leftJoin(users, eq(users.id, members.userId))
        .where(eq(keyResultCheckIns.keyResultId, kr.id))
        .orderBy(desc(keyResultCheckIns.createdAt))
        .limit(50);

      return rows.map((row) => ({
        ...row,
        confidence: row.confidence as z.infer<typeof confidence>,
      }));
    }),
};
