import { TRPCError } from "@trpc/server";
import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from "@kyren/db/drizzle";
import {
  activityEvents,
  members,
  projects,
  runningTimers,
  tasks,
  workLinks,
} from "@kyren/db/schema";

import {
  deleteTaskByKeySchema,
  logTaskTimeSchema,
} from "../../../types/zod-schema";
import { listProcedure, permissionProcedure } from "../../trpc";
import { publishOrgEvent } from "../../event-bus";
import { taskByKey } from "../../resources";
import {
  addTimeLog,
  getCurrentMember,
  getTaskForActiveOrganization,
  triggerDownstreamUnblocks,
} from "../task-helpers";

export const taskLifecycleProcedures = {
  deleteTaskByKey: permissionProcedure("tasks.delete_own", taskByKey("key"), {
    module: "tasks",
    audit: ["task.deleted", "task.unblocked"],
  })
    .input(deleteTaskByKeySchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const task = await getTaskForActiveOrganization(ctx, input.key);
      const deletedTask = await db.transaction(async (tx) => {
        const [row] = await tx
          .update(tasks)
          .set({
            deletedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(tasks.id, task.id),
              eq(tasks.organizationId, activeOrganization.id),
              isNull(tasks.deletedAt),
            ),
          )
          .returning({ id: tasks.id, key: tasks.key });

        if (!row) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found.",
          });
        }

        const detached = await tx
          .update(tasks)
          .set({ parentTaskId: null, updatedAt: new Date() })
          .where(
            and(
              eq(tasks.parentTaskId, task.id),
              eq(tasks.organizationId, activeOrganization.id),
              isNull(tasks.deletedAt),
            ),
          )
          .returning({ id: tasks.id });

        await ctx.audit.record(tx, {
          action: "task.deleted",
          target: { id: task.id, label: task.key },
          projectId: task.projectId,
          teamId: task.teamId,
          metadata: {
            name: task.name,
            ...(detached.length
              ? { detachedSubtaskIds: detached.map((r) => r.id) }
              : {}),
          },
        });

        await tx
          .delete(runningTimers)
          .where(
            and(
              eq(runningTimers.organizationId, activeOrganization.id),
              eq(runningTimers.taskId, task.id),
            ),
          );

        await triggerDownstreamUnblocks(ctx, tx, task);

        return row;
      });

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: task.projectId,
        taskKey: task.key,
      });

      return deletedTask;
    }),

  /** Permanently deletes a soft-deleted task from Trash. */
  purgeByKey: permissionProcedure(
    "tasks.delete_own",
    taskByKey("key", { deleted: true }),
    {
      module: "tasks",
      audit: ["task.deleted"],
    },
  )
    .input(deleteTaskByKeySchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const [task] = await db
        .select({
          id: tasks.id,
          key: tasks.key,
          name: tasks.name,
          projectId: tasks.projectId,
          teamId: tasks.teamId,
          projectStatus: projects.status,
        })
        .from(tasks)
        .innerJoin(
          projects,
          and(
            eq(projects.id, tasks.projectId),
            eq(projects.organizationId, activeOrganization.id),
            isNull(projects.deletedAt),
          ),
        )
        .where(
          and(
            eq(tasks.key, input.key),
            eq(tasks.organizationId, activeOrganization.id),
            isNotNull(tasks.deletedAt),
          ),
        )
        .limit(1);

      if (!task) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Trashed task not found.",
        });
      }

      if (task.projectStatus === "archived") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Archived projects are read-only.",
        });
      }

      await db.transaction(async (tx) => {
        await tx
          .delete(runningTimers)
          .where(
            and(
              eq(runningTimers.organizationId, activeOrganization.id),
              eq(runningTimers.taskId, task.id),
            ),
          );
        await tx
          .delete(workLinks)
          .where(
            and(
              eq(workLinks.organizationId, activeOrganization.id),
              or(
                and(
                  eq(workLinks.sourceType, "task"),
                  eq(workLinks.sourceId, task.id),
                ),
                and(
                  eq(workLinks.targetType, "task"),
                  eq(workLinks.targetId, task.id),
                ),
              ),
            ),
          );
        await tx
          .delete(tasks)
          .where(
            and(
              eq(tasks.id, task.id),
              eq(tasks.organizationId, activeOrganization.id),
              isNotNull(tasks.deletedAt),
            ),
          );
        await ctx.audit.record(tx, {
          action: "task.deleted",
          target: { id: task.id, label: task.key },
          projectId: task.projectId,
          teamId: task.teamId,
          metadata: { name: task.name, permanent: true },
        });
      });

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: task.projectId,
        taskKey: task.key,
      });

      return { id: task.id, key: task.key };
    }),

  trash: listProcedure("tasks.view", "tasks").query(async ({ ctx }) => {
    const seen = await ctx.permissions.viewableProjectIds("tasks.view");
    if (!seen.length && !(await ctx.permissions.can("tasks.view"))) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You do not have permission to view tasks.",
      });
    }
    const anyProjects =
      await ctx.permissions.viewableProjectIds("tasks.delete_any");
    const member = await getCurrentMember(ctx);
    const reachable = or(
      anyProjects.length ? inArray(tasks.projectId, anyProjects) : undefined,
      seen.length
        ? and(
            inArray(tasks.projectId, seen),
            eq(tasks.createdByMemberId, member.id),
          )
        : undefined,
    );

    if (!reachable) return [];

    const rows = await ctx.db
      .select({
        key: tasks.key,
        name: tasks.name,
        deletedAt: tasks.deletedAt,
        projectId: tasks.projectId,
        teamId: tasks.teamId,
        projectName: projects.name,
        ownerUserId: members.userId,
      })
      .from(tasks)
      .innerJoin(projects, eq(projects.id, tasks.projectId))
      .leftJoin(members, eq(members.id, tasks.createdByMemberId))
      .where(
        and(
          eq(tasks.organizationId, ctx.activeOrganization.id),
          isNotNull(tasks.deletedAt),
          isNull(projects.deletedAt),
          ne(projects.status, "archived"),
          reachable,
        ),
      )
      .orderBy(desc(tasks.deletedAt))
      .limit(250);

    const anyProjectSet = new Set(anyProjects);
    const permissionCache = new Map<string, Promise<boolean>>();

    const allowed = await Promise.all(
      rows.map((row) => {
        if (anyProjectSet.has(row.projectId)) {
          return Promise.resolve(true);
        }

        const cacheKey = `${row.projectId}:${row.teamId ?? ""}:${row.ownerUserId ?? ""}`;
        let cached = permissionCache.get(cacheKey);
        if (!cached) {
          cached = ctx.permissions
            .check("tasks.delete_own", {
              projectId: row.projectId,
              teamId: row.teamId,
              ownerUserId: row.ownerUserId ?? null,
            })
            .then((decision) => decision.allowed);
          permissionCache.set(cacheKey, cached);
        }
        return cached;
      }),
    );

    return rows
      .filter((_, index) => allowed[index])
      .slice(0, 100)
      .map((row) => ({
        key: row.key,
        name: row.name,
        deletedAt: row.deletedAt,
        projectName: row.projectName,
      }));
  }),

  restoreByKey: permissionProcedure(
    "tasks.delete_own",
    taskByKey("key", { deleted: true }),
    { module: "tasks", audit: ["task.restored"] },
  )
    .input(deleteTaskByKeySchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;

      const restored = await db.transaction(async (tx) => {
        const [row] = await tx
          .update(tasks)
          .set({ deletedAt: null, updatedAt: new Date() })
          .where(
            and(
              eq(tasks.key, input.key),
              eq(tasks.organizationId, activeOrganization.id),
              isNotNull(tasks.deletedAt),
              sql`exists (select 1 from ${projects} where ${projects.id} = ${tasks.projectId} and ${projects.deletedAt} is null)`,
            ),
          )
          .returning({
            id: tasks.id,
            key: tasks.key,
            name: tasks.name,
            projectId: tasks.projectId,
            teamId: tasks.teamId,
            parentTaskId: tasks.parentTaskId,
          });

        if (!row) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "That task isn't in the trash.",
          });
        }

        if (row.parentTaskId) {
          const [parent] = await tx
            .select({ id: tasks.id, deletedAt: tasks.deletedAt })
            .from(tasks)
            .where(
              and(
                eq(tasks.id, row.parentTaskId),
                eq(tasks.organizationId, activeOrganization.id),
              ),
            )
            .limit(1);

          if (!parent || parent.deletedAt !== null) {
            await tx
              .update(tasks)
              .set({ parentTaskId: null })
              .where(eq(tasks.id, row.id));
          }
        }

        const [deletion] = await tx
          .select({ metadata: activityEvents.metadata })
          .from(activityEvents)
          .where(
            and(
              eq(activityEvents.organizationId, activeOrganization.id),
              eq(activityEvents.action, "task.deleted"),
              eq(activityEvents.targetId, row.id),
            ),
          )
          .orderBy(desc(activityEvents.createdAt))
          .limit(1);
        const detachedIds = (
          deletion?.metadata as { detachedSubtaskIds?: unknown } | undefined
        )?.detachedSubtaskIds;

        if (Array.isArray(detachedIds) && detachedIds.length) {
          await tx
            .update(tasks)
            .set({ parentTaskId: row.id, updatedAt: new Date() })
            .where(
              and(
                inArray(tasks.id, detachedIds.map(String)),
                eq(tasks.organizationId, activeOrganization.id),
                eq(tasks.projectId, row.projectId),
                isNull(tasks.parentTaskId),
                isNull(tasks.deletedAt),
              ),
            );
        }

        await ctx.audit.record(tx, {
          action: "task.restored",
          target: { id: row.id, label: row.key },
          projectId: row.projectId,
          teamId: row.teamId,
          metadata: { name: row.name },
        });

        return { key: row.key, projectId: row.projectId };
      });

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: restored.projectId,
        taskKey: restored.key,
      });

      return { key: restored.key };
    }),

  logTime: permissionProcedure("tasks.update_own", taskByKey("key"), {
    module: "tasks",
  })
    .input(logTaskTimeSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization, user } = ctx;
      const { key, durationMinutes, note } = input;

      return await db.transaction(async (tx) => {
        const [task] = await tx
          .select({ id: tasks.id, timeSpentMinutes: tasks.timeSpentMinutes })
          .from(tasks)
          .where(
            and(
              eq(tasks.key, key),
              eq(tasks.organizationId, activeOrganization.id),
              isNull(tasks.deletedAt),
            ),
          )
          .limit(1);

        if (!task) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found.",
          });
        }

        const [member] = await tx
          .select({ id: members.id })
          .from(members)
          .where(
            and(
              eq(members.userId, user.id),
              eq(members.organizationId, activeOrganization.id),
            ),
          )
          .limit(1);

        return addTimeLog(tx, {
          organizationId: activeOrganization.id,
          taskId: task.id,
          memberId: member?.id ?? null,
          durationMinutes,
          note: note ?? null,
        });
      });
    }),
};
