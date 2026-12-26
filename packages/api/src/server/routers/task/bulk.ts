import { and, eq, inArray, isNull } from "@kyren/db/drizzle";
import { members, projects, runningTimers, tasks } from "@kyren/db/schema";

import {
  bulkDeleteTasksSchema,
  bulkUpdateTasksSchema,
} from "../../../types/zod-schema";
import { publishOrgEvent } from "../../event-bus";
import { listProcedure } from "../../trpc";
import {
  getChangedTaskFields,
  recordTaskChanges,
  triggerDownstreamUnblocks,
} from "../task-helpers";
import { assertProjectAssignee, notifyAndAutomateTaskUpdate } from "./helpers";

export const taskBulkProcedures = {
  bulkUpdate: listProcedure("tasks.update_own", "tasks", {
    audit: [
      "task.updated",
      "task.status_changed",
      "task.assigned",
      "task.unblocked",
    ],
  })
    .input(bulkUpdateTasksSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const { keys, ...values } = input;
      const uniqueKeys = [...new Set(keys)];

      const rows = await db
        .select({
          task: tasks,
          project: {
            id: projects.id,
            name: projects.name,
            slug: projects.slug,
            teamId: projects.teamId,
            visibility: projects.visibility,
            status: projects.status,
            deletedAt: projects.deletedAt,
          },
          creatorUserId: members.userId,
        })
        .from(tasks)
        .innerJoin(projects, eq(projects.id, tasks.projectId))
        .leftJoin(members, eq(members.id, tasks.createdByMemberId))
        .where(
          and(
            eq(tasks.organizationId, activeOrganization.id),
            inArray(tasks.key, uniqueKeys),
            isNull(tasks.deletedAt),
            isNull(projects.deletedAt),
          ),
        );

      const byKey = new Map(rows.map((r) => [r.task.key, r]));
      const succeeded: string[] = [];
      const failed: { key: string; reason: string }[] = [];
      const affectedProjects = new Set<string>();
      let anyAudited = false;

      for (const key of uniqueKeys) {
        const entry = byKey.get(key);
        if (!entry) {
          failed.push({ key, reason: "Task not found." });
          continue;
        }
        if (entry.project.status === "archived") {
          failed.push({ key, reason: "Project is archived." });
          continue;
        }
        const editCheck = await ctx.permissions.check("tasks.update_own", {
          project: {
            id: entry.project.id,
            teamId: entry.project.teamId,
            visibility: entry.project.visibility as
              | "organization"
              | "team"
              | "private",
          },
          teamId: entry.task.teamId,
          ownerUserId: entry.creatorUserId,
        });
        if (!editCheck.allowed) {
          failed.push({ key, reason: "No permission to edit." });
          continue;
        }
        if (values.assignedToMemberId !== undefined) {
          const assignCheck = await ctx.permissions.check("tasks.assign", {
            project: {
              id: entry.project.id,
              teamId: entry.project.teamId,
              visibility: entry.project.visibility as
                | "organization"
                | "team"
                | "private",
            },
            teamId: entry.task.teamId,
          });
          if (!assignCheck.allowed) {
            failed.push({ key, reason: "No permission to assign." });
            continue;
          }
          if (values.assignedToMemberId) {
            try {
              await assertProjectAssignee(
                db,
                activeOrganization.id,
                entry.project,
                values.assignedToMemberId,
              );
            } catch {
              failed.push({ key, reason: "Assignee cannot access project." });
              continue;
            }
          }
        }

        const prev = entry.task;
        const wasDone = prev.status === "done";
        const completion =
          values.status === undefined
            ? {}
            : values.status === "done"
              ? wasDone
                ? {}
                : { completedAt: new Date() }
              : { completedAt: null };

        const updateValues: Record<string, unknown> = {
          updatedAt: new Date(),
          ...completion,
        };
        if (values.status !== undefined) updateValues.status = values.status;
        if (values.priority !== undefined)
          updateValues.priority = values.priority;
        if (values.estimatePoints !== undefined) {
          updateValues.estimatePoints = values.estimatePoints;
        }
        if (values.assignedToMemberId !== undefined) {
          updateValues.assignedToMemberId = values.assignedToMemberId;
        }
        if (values.dueAt !== undefined) updateValues.dueAt = values.dueAt;

        const [updated] = await db.transaction(async (tx) => {
          const [row] = await tx
            .update(tasks)
            .set(updateValues)
            .where(and(eq(tasks.id, prev.id), isNull(tasks.deletedAt)))
            .returning();
          if (!row) return [];

          const changes = getChangedTaskFields(prev, values);
          if (changes.length) {
            await recordTaskChanges(ctx, tx, row, changes);
            anyAudited = true;
          }
          if (values.status === "done" && !wasDone) {
            await triggerDownstreamUnblocks(ctx, tx, prev);
          }
          return [row];
        });

        if (!updated) {
          failed.push({ key, reason: "Task not found." });
          continue;
        }

        await notifyAndAutomateTaskUpdate(
          ctx,
          {
            ...updated,
            projectName: entry.project.name,
            projectSlug: entry.project.slug,
            teamName: null,
            teamColor: null,
            assignee: null,
            due: updated.dueAt,
          },
          prev,
          values,
        );
        succeeded.push(key);
        affectedProjects.add(entry.project.id);
      }

      if (!anyAudited) {
        ctx.audit.skipped("task.updated");
      }

      for (const projectId of affectedProjects) {
        publishOrgEvent(activeOrganization.id, {
          type: "task.updated",
          projectId,
        });
      }

      return { succeeded, failed };
    }),

  bulkDelete: listProcedure("tasks.delete_own", "tasks", {
    audit: ["task.deleted", "task.unblocked"],
  })
    .input(bulkDeleteTasksSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const uniqueKeys = [...new Set(input.keys)];

      const rows = await db
        .select({
          task: tasks,
          project: {
            id: projects.id,
            name: projects.name,
            slug: projects.slug,
            teamId: projects.teamId,
            visibility: projects.visibility,
            status: projects.status,
            deletedAt: projects.deletedAt,
          },
          creatorUserId: members.userId,
        })
        .from(tasks)
        .innerJoin(projects, eq(projects.id, tasks.projectId))
        .leftJoin(members, eq(members.id, tasks.createdByMemberId))
        .where(
          and(
            eq(tasks.organizationId, activeOrganization.id),
            inArray(tasks.key, uniqueKeys),
            isNull(tasks.deletedAt),
            isNull(projects.deletedAt),
          ),
        );

      const byKey = new Map(rows.map((r) => [r.task.key, r]));
      const succeeded: string[] = [];
      const failed: { key: string; reason: string }[] = [];
      const affectedProjects = new Set<string>();
      const anyAudited = false;

      for (const key of uniqueKeys) {
        const entry = byKey.get(key);
        if (!entry) {
          failed.push({ key, reason: "Task not found." });
          continue;
        }
        if (entry.project.status === "archived") {
          failed.push({ key, reason: "Project is archived." });
          continue;
        }
        const delCheck = await ctx.permissions.check("tasks.delete_own", {
          project: {
            id: entry.project.id,
            teamId: entry.project.teamId,
            visibility: entry.project.visibility as
              | "organization"
              | "team"
              | "private",
          },
          teamId: entry.task.teamId,
          ownerUserId: entry.creatorUserId,
        });
        if (!delCheck.allowed) {
          failed.push({ key, reason: "No permission to delete." });
          continue;
        }

        const deleted = await db.transaction(async (tx) => {
          const [row] = await tx
            .update(tasks)
            .set({ deletedAt: new Date(), updatedAt: new Date() })
            .where(and(eq(tasks.id, entry.task.id), isNull(tasks.deletedAt)))
            .returning({ id: tasks.id });
          if (!row) return false;

          await tx
            .update(tasks)
            .set({ parentTaskId: null, updatedAt: new Date() })
            .where(
              and(
                eq(tasks.parentTaskId, entry.task.id),
                eq(tasks.organizationId, activeOrganization.id),
                isNull(tasks.deletedAt),
              ),
            );
          await tx
            .delete(runningTimers)
            .where(
              and(
                eq(runningTimers.organizationId, activeOrganization.id),
                eq(runningTimers.taskId, entry.task.id),
              ),
            );
          await ctx.audit.record(tx, {
            action: "task.deleted",
            target: { id: entry.task.id, label: entry.task.key },
            projectId: entry.task.projectId,
            teamId: entry.task.teamId,
            metadata: { name: entry.task.name },
          });
          await triggerDownstreamUnblocks(ctx, tx, entry.task);
          return true;
        });

        if (!deleted) {
          failed.push({ key, reason: "Task not found." });
          continue;
        }

        succeeded.push(key);
        affectedProjects.add(entry.project.id);
      }

      if (!succeeded.length) {
        ctx.audit.skipped("task.deleted");
      }

      for (const projectId of affectedProjects) {
        publishOrgEvent(activeOrganization.id, {
          type: "task.updated",
          projectId,
        });
      }

      return { succeeded, failed };
    }),
};
