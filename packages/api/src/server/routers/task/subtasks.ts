import { TRPCError } from "@trpc/server";
import { and, desc, eq, isNull, sql } from "@kyren/db/drizzle";
import { members, projects, tasks } from "@kyren/db/schema";
import { sanitizeRichText } from "@kyren/utils";

import {
  createSubtaskSchema,
  importTasksSchema,
} from "../../../types/zod-schema";
import {
  assertAnyPermission,
  moduleProcedure,
  permissionProcedure,
} from "../../trpc";
import { enforceRateLimit } from "../../rate-limit";
import { postTaskEvent } from "../../chat-events";
import { runTaskAutomations } from "../../automations/engine";
import { isUniqueViolation } from "../../db-errors";
import { publishOrgEvent } from "../../event-bus";
import { syncMentions } from "../../mentions";
import { loadProjectById, projectFromInput } from "../../resources";
import {
  getCurrentMember,
  getTaskForActiveOrganization,
} from "../task-helpers";
import { assertParentTask, assertProjectAssignee } from "./helpers";

export const taskSubtaskProcedures = {
  importTasks: permissionProcedure("tasks.create", projectFromInput, {
    module: "tasks",
    audit: ["task.created"],
  })
    .input(importTasksSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, user, activeOrganization } = ctx;

      await enforceRateLimit(db, `api:import-tasks:${user.id}`, {
        max: 20,
        windowMs: 60 * 60 * 1000,
      });

      const memberId = (await getCurrentMember(ctx)).id;

      const importedTasks = await db.transaction(async (tx) => {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${input.projectId}, 0))`,
        );

        const [project] = await tx
          .select({
            id: projects.id,
            teamId: projects.teamId,
            taskKeyPrefix: projects.taskKeyPrefix,
            status: projects.status,
          })
          .from(projects)
          .where(
            and(
              eq(projects.id, input.projectId),
              eq(projects.organizationId, activeOrganization.id),
              isNull(projects.deletedAt),
            ),
          )
          .limit(1);

        if (!project) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Project not found.",
          });
        }

        if (project.status === "archived") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This project is archived. Restore it to make changes.",
          });
        }

        const [latest] = await tx
          .select({ taskNumber: tasks.taskNumber })
          .from(tasks)
          .where(eq(tasks.projectId, project.id))
          .orderBy(desc(tasks.taskNumber))
          .limit(1);
        let taskNumber = latest?.taskNumber ?? 0;
        const now = new Date();

        const valuesToInsert = input.rows.map((row) => {
          taskNumber += 1;
          return {
            name: row.name,
            description: row.description
              ? sanitizeRichText(row.description)
              : null,
            status: row.status,
            completedAt: row.status === "done" ? now : null,
            priority: row.priority,
            dueAt: row.dueAt,
            projectId: project.id,
            teamId: project.teamId,
            createdByMemberId: memberId,
            organizationId: activeOrganization.id,
            key: `${project.taskKeyPrefix}-${taskNumber}`,
            taskNumber,
          };
        });

        const inserted = await tx
          .insert(tasks)
          .values(valuesToInsert)
          .returning({
            id: tasks.id,
            key: tasks.key,
            name: tasks.name,
            description: tasks.description,
            status: tasks.status,
            projectId: tasks.projectId,
            parentTaskId: tasks.parentTaskId,
            assignedToMemberId: tasks.assignedToMemberId,
            priority: tasks.priority,
            createdByMemberId: tasks.createdByMemberId,
          });

        for (const task of inserted) {
          await ctx.audit.record(tx, {
            action: "task.created",
            target: { id: task.id, label: task.key },
            projectId: project.id,
            teamId: project.teamId,
            metadata: { name: task.name, imported: true },
          });

          if (task.description) {
            const viewable =
              await ctx.permissions.viewableProjectIds("tasks.view");
            await syncMentions(tx, {
              organizationId: activeOrganization.id,
              memberId,
              source: { type: "task", id: task.id },
              text: task.description,
              via: "description",
              mode: "replace",
              allowedProjectIds: viewable,
            });
          }
        }

        return inserted;
      });

      for (const task of importedTasks) {
        await runTaskAutomations({
          db,
          organizationId: activeOrganization.id,
          event: "task.created",
          task: {
            id: task.id,
            key: task.key,
            status: task.status,
            projectId: task.projectId,
            parentTaskId: task.parentTaskId,
            assignedToMemberId: task.assignedToMemberId,
            priority: task.priority,
          },
          actorMemberId: task.createdByMemberId,
        });
      }

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: input.projectId,
      });

      return { created: importedTasks.length };
    }),

  createSubtask: moduleProcedure("tasks")
    .meta({
      permissions: ["tasks.create", "tasks.assign"],
    })
    .input(createSubtaskSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization, user } = ctx;
      const parentTask = await getTaskForActiveOrganization(
        ctx,
        input.parentTaskKey,
      );

      const parentProject =
        (await loadProjectById(ctx, parentTask.projectId)) ?? null;

      await assertAnyPermission(ctx, ["tasks.create"], {
        project: parentProject,
      });

      if (parentProject?.status === "archived") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This project is archived. Restore it to make changes.",
        });
      }

      if (input.assignedToMemberId) {
        await assertAnyPermission(ctx, ["tasks.assign"], {
          project: parentProject,
        });

        await assertProjectAssignee(
          db,
          activeOrganization.id,
          parentProject ?? null,
          input.assignedToMemberId,
        );
      }
      const viewableProjectIds =
        await ctx.permissions.viewableProjectIds("tasks.view");

      const [member] = await db
        .select({ id: members.id })
        .from(members)
        .where(
          and(
            eq(members.userId, user.id),
            eq(members.organizationId, activeOrganization.id),
          ),
        )
        .limit(1);

      if (!member) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Member not found in active organization.",
        });
      }

      const [project] = await db
        .select({
          id: projects.id,
          taskKeyPrefix: projects.taskKeyPrefix,
        })
        .from(projects)
        .where(
          and(
            eq(projects.id, parentTask.projectId),
            eq(projects.organizationId, activeOrganization.id),
            isNull(projects.deletedAt),
          ),
        )
        .limit(1);

      if (!project) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project not found.",
        });
      }

      const create = () =>
        db.transaction(async (tx) => {
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtextextended(${parentTask.projectId}, 0))`,
          );

          await assertParentTask(
            tx,
            activeOrganization.id,
            parentTask.projectId,
            parentTask.id,
          );

          const [latestTask] = await tx
            .select({ taskNumber: tasks.taskNumber })
            .from(tasks)
            .where(eq(tasks.projectId, parentTask.projectId))
            .orderBy(desc(tasks.taskNumber))
            .limit(1);

          const taskNumber = (latestTask?.taskNumber ?? 0) + 1;
          const key = `${project.taskKeyPrefix}-${taskNumber}`;

          const [subtask] = await tx
            .insert(tasks)
            .values({
              organizationId: activeOrganization.id,
              projectId: parentTask.projectId,
              parentTaskId: parentTask.id,
              teamId: parentTask.teamId,
              key,
              taskNumber,
              name: input.name,
              status: "todo",
              priority: "medium",
              createdByMemberId: member.id,
              assignedToMemberId: input.assignedToMemberId ?? null,
            })
            .returning();

          if (!subtask) {
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "Failed to create subtask.",
            });
          }

          await ctx.audit.record(tx, {
            action: "task.created",
            target: { id: subtask.id, label: subtask.key },
            projectId: subtask.projectId,
            teamId: subtask.teamId,
            metadata: {
              name: subtask.name,
              parentTaskId: parentTask.id,
              parentTaskKey: parentTask.key,
            },
          });

          await syncMentions(tx, {
            organizationId: activeOrganization.id,
            memberId: member.id,
            source: { type: "task", id: subtask.id },
            text: subtask.name,
            via: "description",
            mode: "replace",
            allowedProjectIds: viewableProjectIds,
          });

          return subtask;
        });

      let createdSubtask: Awaited<ReturnType<typeof create>>;

      try {
        createdSubtask = await create();
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }

        createdSubtask = await create();
      }

      await postTaskEvent(db, {
        organizationId: activeOrganization.id,
        actorMemberId: createdSubtask.createdByMemberId,
        event: "created",
        task: {
          id: createdSubtask.id,
          key: createdSubtask.key,
          name: createdSubtask.name,
          projectId: createdSubtask.projectId,
        },
      });

      await runTaskAutomations({
        db,
        organizationId: activeOrganization.id,
        event: "task.created",
        task: {
          id: createdSubtask.id,
          key: createdSubtask.key,
          status: createdSubtask.status,
          projectId: createdSubtask.projectId,
          parentTaskId: createdSubtask.parentTaskId,
          assignedToMemberId: createdSubtask.assignedToMemberId,
          priority: createdSubtask.priority,
        },
        actorMemberId: createdSubtask.createdByMemberId,
      });

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: createdSubtask.projectId,
        taskKey: createdSubtask.key,
      });

      return createdSubtask;
    }),
};
