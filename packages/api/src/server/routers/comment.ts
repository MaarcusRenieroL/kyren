import { TRPCError } from "@trpc/server";
import { asc, and, eq, isNull } from "@kyren/db/drizzle";
import { members, taskComments, tasks, users } from "@kyren/db/schema";
import { sanitizeRichText } from "@kyren/utils";
import { z } from "zod";

import {
  createTaskCommentSchema,
  getTaskCommentsSchema,
} from "../../types/zod-schema";
import { publishOrgEvent } from "../event-bus";
import { permissionProcedure, router } from "../trpc";
import { taskByKey } from "../resources";
import { syncMentions } from "../mentions";
import { getCurrentMember, getTaskForActiveOrganization } from "./task-helpers";

export const commentRouter = router({
  getTaskComments: permissionProcedure("tasks.view", taskByKey("taskKey"), {
    module: "tasks",
  })
    .input(getTaskCommentsSchema)
    .query(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const task = await getTaskForActiveOrganization(ctx, input.taskKey);

      return db
        .select({
          id: taskComments.id,
          body: taskComments.body,
          authorMemberId: taskComments.authorMemberId,
          authorUserId: members.userId,
          authorName: users.name,
          authorEmail: users.email,
          authorImage: users.image,
          createdAt: taskComments.createdAt,
          updatedAt: taskComments.updatedAt,
        })
        .from(taskComments)
        .leftJoin(members, eq(members.id, taskComments.authorMemberId))
        .leftJoin(users, eq(users.id, members.userId))
        .where(
          and(
            eq(taskComments.organizationId, activeOrganization.id),
            eq(taskComments.taskId, task.id),
            isNull(taskComments.deletedAt),
          ),
        )
        .orderBy(asc(taskComments.createdAt))
        .limit(200);
    }),
  createTaskComment: permissionProcedure(
    "tasks.comment",
    taskByKey("taskKey"),
    { module: "tasks", audit: ["task.comment_added"] },
  )
    .input(createTaskCommentSchema)
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const sanitizedBody = sanitizeRichText(input.body);
      if (!sanitizedBody.trim()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Comment cannot be empty.",
        });
      }
      const task = await getTaskForActiveOrganization(ctx, input.taskKey);
      const member = await getCurrentMember(ctx);
      const viewableProjectIds =
        await ctx.permissions.viewableProjectIds("tasks.view");

      const comment = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(taskComments)
          .values({
            organizationId: activeOrganization.id,
            taskId: task.id,
            authorMemberId: member.id,
            body: sanitizedBody,
          })
          .returning();

        if (!row) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to create comment.",
          });
        }

        await ctx.audit.record(tx, {
          action: "task.comment_added",
          target: { id: task.id, label: task.key },
          projectId: task.projectId,
          teamId: task.teamId,
          metadata: { commentId: row.id, name: task.name },
        });
        await syncMentions(tx, {
          organizationId: activeOrganization.id,
          memberId: member.id,
          source: { type: "task", id: task.id },
          text: row.body,
          via: "comment",
          mode: "append",
          allowedProjectIds: viewableProjectIds,
        });

        return row;
      });

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: task.projectId,
        taskKey: task.key,
      });

      return comment;
    }),

  updateTaskComment: permissionProcedure(
    "tasks.comment",
    taskByKey("taskKey"),
    {
      module: "tasks",
      also: ["tasks.update_any"],
      audit: ["task.updated"],
    },
  )
    .input(
      z.object({
        taskKey: z.string().trim().min(1).max(40),
        commentId: z.string().uuid(),
        body: z.string().trim().min(1).max(10000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const sanitizedBody = sanitizeRichText(input.body);
      if (!sanitizedBody.trim()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Comment cannot be empty.",
        });
      }
      const task = await getTaskForActiveOrganization(ctx, input.taskKey);
      const member = await getCurrentMember(ctx);
      const [existing] = await db
        .select()
        .from(taskComments)
        .where(
          and(
            eq(taskComments.id, input.commentId),
            eq(taskComments.taskId, task.id),
            eq(taskComments.organizationId, activeOrganization.id),
            isNull(taskComments.deletedAt),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Comment not found.",
        });
      }
      const canEditAny = await ctx.permissions.can("tasks.update_any", {
        projectId: task.projectId,
        teamId: task.teamId,
      });
      if (existing.authorMemberId !== member.id && !canEditAny) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can only edit your own comments.",
        });
      }

      const viewableProjectIds =
        await ctx.permissions.viewableProjectIds("tasks.view");

      const updated = await db.transaction(async (tx) => {
        const [row] = await tx
          .update(taskComments)
          .set({ body: sanitizedBody, updatedAt: new Date() })
          .where(eq(taskComments.id, existing.id))
          .returning();

        await ctx.audit.record(tx, {
          action: "task.updated",
          target: { id: task.id, label: task.key },
          projectId: task.projectId,
          teamId: task.teamId,
          metadata: { commentId: existing.id, name: task.name },
        });
        await syncMentions(tx, {
          organizationId: activeOrganization.id,
          memberId: member.id,
          source: { type: "task", id: task.id },
          text: row!.body,
          via: "comment",
          mode: "append",
          allowedProjectIds: viewableProjectIds,
        });
        return row!;
      });

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: task.projectId,
        taskKey: task.key,
      });

      return updated;
    }),

  deleteTaskComment: permissionProcedure(
    "tasks.comment",
    taskByKey("taskKey"),
    {
      module: "tasks",
      also: ["tasks.delete_any"],
      audit: ["task.updated"],
    },
  )
    .input(
      z.object({
        taskKey: z.string().trim().min(1).max(40),
        commentId: z.string().uuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db, activeOrganization } = ctx;
      const task = await getTaskForActiveOrganization(ctx, input.taskKey);
      const member = await getCurrentMember(ctx);
      const [existing] = await db
        .select()
        .from(taskComments)
        .where(
          and(
            eq(taskComments.id, input.commentId),
            eq(taskComments.taskId, task.id),
            eq(taskComments.organizationId, activeOrganization.id),
            isNull(taskComments.deletedAt),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Comment not found.",
        });
      }
      const canDeleteAny = await ctx.permissions.can("tasks.delete_any", {
        projectId: task.projectId,
        teamId: task.teamId,
      });
      if (existing.authorMemberId !== member.id && !canDeleteAny) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can only delete your own comments.",
        });
      }

      await db.transaction(async (tx) => {
        await tx
          .update(taskComments)
          .set({ deletedAt: new Date(), updatedAt: new Date() })
          .where(eq(taskComments.id, existing.id));
        await ctx.audit.record(tx, {
          action: "task.updated",
          target: { id: task.id, label: task.key },
          projectId: task.projectId,
          teamId: task.teamId,
          metadata: { deletedCommentId: existing.id, name: task.name },
        });
      });

      publishOrgEvent(activeOrganization.id, {
        type: "task.updated",
        projectId: task.projectId,
        taskKey: task.key,
      });

      return { id: existing.id };
    }),
});
