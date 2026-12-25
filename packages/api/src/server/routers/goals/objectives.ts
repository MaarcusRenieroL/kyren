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

  const span = target - start;
  const ratio = Number.isFinite(span)
    ? (current - start) / span
    : current / 2 / (target / 2 - start / 2) -
      start / 2 / (target / 2 - start / 2);
  if (!Number.isFinite(ratio)) return 0;
  return Math.min(1, Math.max(0, ratio));
}

export const goalsObjectivesProcedures = {
  list: listProcedure("tasks.view", "tasks").query(async ({ ctx }) => {
    const reachable = await ctx.permissions.reachable(["tasks.view"]);
    if (!reachable["tasks.view"]) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You do not have permission to view goals.",
      });
    }
    const organizationId = ctx.activeOrganization.id;
    const viewable = await ctx.permissions.viewableProjectIds("tasks.view");
    const goals = await ctx.db
      .select()
      .from(objectives)
      .where(eq(objectives.organizationId, organizationId))
      .orderBy(asc(objectives.createdAt));
    const results = await ctx.db
      .select()
      .from(keyResults)
      .where(eq(keyResults.organizationId, organizationId))
      .orderBy(asc(keyResults.createdAt));
    const counts = viewable.length
      ? await ctx.db
          .select({
            keyResultId: keyResultTasks.keyResultId,
            total: sql<number>`count(*)::int`,
            done: sql<number>`(count(*) filter (where ${tasks.status} = 'done'))::int`,
          })
          .from(keyResultTasks)
          .innerJoin(tasks, eq(tasks.id, keyResultTasks.taskId))
          .innerJoin(
            projects,
            and(eq(projects.id, tasks.projectId), isNull(projects.deletedAt)),
          )
          .innerJoin(keyResults, eq(keyResults.id, keyResultTasks.keyResultId))
          .where(
            and(
              eq(keyResults.organizationId, organizationId),
              inArray(tasks.projectId, viewable),
              // A deleted task is no longer part of the work.
              isNull(tasks.deletedAt),
            ),
          )
          .groupBy(keyResultTasks.keyResultId)
      : [];
    const countOf = new Map(counts.map((c) => [c.keyResultId, c]));
    const latest = await ctx.db
      .selectDistinctOn([keyResultCheckIns.keyResultId], {
        keyResultId: keyResultCheckIns.keyResultId,
        confidence: keyResultCheckIns.confidence,
        at: keyResultCheckIns.createdAt,
      })
      .from(keyResultCheckIns)
      .innerJoin(keyResults, eq(keyResults.id, keyResultCheckIns.keyResultId))
      .where(eq(keyResults.organizationId, organizationId))
      .orderBy(
        keyResultCheckIns.keyResultId,
        desc(keyResultCheckIns.createdAt),
      );
    const latestOf = new Map(latest.map((l) => [l.keyResultId, l]));
    // Who may move a metric: goal managers, and each result's owner.
    const managesGoals = await ctx.permissions.can("tasks.manage_goals");
    const me = await currentMemberId(ctx);

    return goals.map((goal) => {
      const mine = results
        .filter((r) => r.objectiveId === goal.id)
        .map((r) => {
          const c = countOf.get(r.id);
          const totalTasks = c?.total ?? 0;
          const doneTasks = c?.done ?? 0;
          const progress =
            r.kind === "tasks"
              ? totalTasks === 0
                ? 0
                : doneTasks / totalTasks
              : metricProgress(r.startValue, r.targetValue, r.currentValue);

          const last = latestOf.get(r.id);

          return {
            ...r,
            confidence: last
              ? (last.confidence as z.infer<typeof confidence>)
              : null,
            lastCheckInAt: last?.at ?? null,
            totalTasks,
            doneTasks,
            progress,
            canUpdate:
              r.kind === "metric" && (managesGoals || r.ownerMemberId === me),
          };
        });

      return {
        ...goal,
        keyResults: mine,
        progress: mine.length
          ? mine.reduce((sum, r) => sum + r.progress, 0) / mine.length
          : 0,
      };
    });
  }),

  saveObjective: manage(["goal.saved"])
    .input(objectiveInput)
    .mutation(async ({ ctx, input }) => {
      const organizationId = ctx.activeOrganization.id;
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
      const values = {
        title: input.title,
        description: input.description || null,
        period: input.period || null,
        status: input.status,
        ...(input.ownerMemberId !== undefined
          ? { ownerMemberId: input.ownerMemberId }
          : {}),
        updatedAt: new Date(),
      };

      return ctx.db.transaction(async (tx) => {
        const [row] = input.id
          ? await tx
              .update(objectives)
              .set(values)
              .where(
                and(
                  eq(objectives.id, input.id),
                  eq(objectives.organizationId, organizationId),
                ),
              )
              .returning()
          : await tx
              .insert(objectives)
              .values({
                ...values,
                organizationId,
                ownerMemberId:
                  input.ownerMemberId ?? (await currentMemberId(ctx)),
              })
              .returning();

        if (!row) throw new TRPCError({ code: "NOT_FOUND" });

        await ctx.audit.record(tx, {
          action: "goal.saved",
          target: { id: row.id, label: row.title },
        });

        return row;
      });
    }),

  removeObjective: manage(["goal.deleted"])
    .input(z.object({ id: uuid }))
    .mutation(({ ctx, input }) =>
      ctx.db.transaction(async (tx) => {
        const [row] = await tx
          .delete(objectives)
          .where(
            and(
              eq(objectives.id, input.id),
              eq(objectives.organizationId, ctx.activeOrganization.id),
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
};
