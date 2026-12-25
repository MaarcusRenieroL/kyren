import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNull } from "@kyren/db/drizzle";
import { members, tasks } from "@kyren/db/schema";

import type { ProjectVisibility } from "@kyren/permissions";
import { memberName, postTaskEvent } from "../../chat-events";
import { runTaskAutomations } from "../../automations/engine";
import { createPermissionContext } from "../../permissions";
import { type OrganizationContext } from "../../trpc";
import { getCurrentMember } from "../task-helpers";

/**
 * Ensures `memberId` exists in `organizationId` and, when the project is not
 * workspace-visible, that the member has `tasks.view` on that project.
 */
export async function assertProjectAssignee(
  db: Pick<OrganizationContext["db"], "select">,
  organizationId: string,
  project: {
    id: string;
    teamId: string | null;
    visibility: string;
  } | null,
  memberId: string,
) {
  const [assignee] = await db
    .select({ id: members.id, userId: members.userId })
    .from(members)
    .where(
      and(eq(members.id, memberId), eq(members.organizationId, organizationId)),
    )
    .limit(1);

  if (!assignee) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Assignee not found in active organization.",
    });
  }

  if (project && project.visibility !== "organization") {
    const resolver = createPermissionContext(
      db as never,
      organizationId,
      assignee.userId,
    );
    const canView = await resolver.can("tasks.view", {
      project: {
        id: project.id,
        teamId: project.teamId,
        visibility: project.visibility as ProjectVisibility,
      },
    });
    if (!canView) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "That person does not have access to this project.",
      });
    }
  }

  return assignee;
}

/**
 * A parent must be a task in the same project, and a task can't become its own
 * ancestor. Ids from other projects or organizations read as "not found".
 */
export async function assertParentTask(
  db: Pick<OrganizationContext["db"], "select">,
  organizationId: string,
  projectId: string,
  parentTaskId: string,
  selfId?: string,
) {
  const invalid = new TRPCError({
    code: "BAD_REQUEST",
    message: "Pick a parent task from the same project.",
  });
  let cursor: string | null = parentTaskId;
  let ancestorDepth = 0;

  for (; cursor && ancestorDepth < 50; ancestorDepth += 1) {
    if (cursor === selfId) throw invalid;

    const [row] = await db
      .select({ projectId: tasks.projectId, parentTaskId: tasks.parentTaskId })
      .from(tasks)
      .where(
        and(
          eq(tasks.id, cursor),
          eq(tasks.organizationId, organizationId),
          isNull(tasks.deletedAt),
        ),
      )
      .limit(1);

    if (!row || row.projectId !== projectId) throw invalid;
    cursor = row.parentTaskId;
  }

  if (cursor) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Task nesting depth cannot exceed 50 levels.",
    });
  }

  if (selfId) {
    let frontier = [selfId];
    let descendantDepth = 0;
    const seen = new Set(frontier);

    while (frontier.length && ancestorDepth + descendantDepth < 50) {
      const children = await db
        .select({ id: tasks.id })
        .from(tasks)
        .where(
          and(
            eq(tasks.organizationId, organizationId),
            eq(tasks.projectId, projectId),
            inArray(tasks.parentTaskId, frontier),
            isNull(tasks.deletedAt),
          ),
        );
      const next: string[] = [];
      for (const child of children) {
        if (!seen.has(child.id)) {
          seen.add(child.id);
          next.push(child.id);
        }
      }
      if (!next.length) break;
      descendantDepth += 1;
      frontier = next;
    }

    if (ancestorDepth + descendantDepth >= 50) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Task nesting depth cannot exceed 50 levels.",
      });
    }
  }
}

export type TaskUpdateResult = {
  id: string;
  key: string;
  taskNumber: number;
  name: string;
  description: string | null;
  projectId: string;
  projectName: string;
  projectSlug: string;
  teamId: string | null;
  teamName: string | null;
  teamColor: string | null;
  status: string;
  priority: string;
  assignedToMemberId: string | null;
  parentTaskId: string | null;
  assignee: string | null;
  due: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export async function notifyAndAutomateTaskUpdate(
  ctx: OrganizationContext,
  task: TaskUpdateResult,
  previousTask: {
    status: string;
    assignedToMemberId: string | null;
  },
  values: {
    status?: string;
    assignedToMemberId?: string | null;
  },
) {
  const { db, activeOrganization } = ctx;
  const actorForChat = await getCurrentMember(ctx);
  const chatTask = {
    id: task.id,
    key: task.key,
    name: task.name,
    projectId: task.projectId,
  };

  if (values.status === "done" && previousTask.status !== "done") {
    await postTaskEvent(db, {
      organizationId: activeOrganization.id,
      actorMemberId: actorForChat?.id ?? null,
      event: "done",
      task: chatTask,
    });
  }

  if (
    values.assignedToMemberId &&
    values.assignedToMemberId !== previousTask.assignedToMemberId
  ) {
    await postTaskEvent(db, {
      organizationId: activeOrganization.id,
      actorMemberId: actorForChat?.id ?? null,
      event: "assigned",
      task: chatTask,
      assigneeName: await memberName(db, values.assignedToMemberId),
    });
  }

  if (values.status && values.status !== previousTask.status) {
    const actor = await getCurrentMember(ctx);
    await runTaskAutomations({
      db,
      organizationId: activeOrganization.id,
      event: "task.status_changed",
      task: {
        id: task.id,
        key: task.key,
        status: task.status,
        projectId: task.projectId,
        parentTaskId: task.parentTaskId,
        assignedToMemberId: task.assignedToMemberId,
        priority: task.priority,
      },
      actorMemberId: actor?.id,
      previousStatus: previousTask.status,
    });

    if (task.parentTaskId && task.status === "done") {
      const siblingTasks = await db
        .select({ id: tasks.id, status: tasks.status })
        .from(tasks)
        .where(
          and(
            eq(tasks.parentTaskId, task.parentTaskId),
            isNull(tasks.deletedAt),
          ),
        );
      const allSiblingsDone = siblingTasks.every((t) => t.status === "done");
      if (allSiblingsDone) {
        await runTaskAutomations({
          db,
          organizationId: activeOrganization.id,
          event: "task.subtasks_all_done",
          task: {
            id: task.id,
            key: task.key,
            status: task.status,
            projectId: task.projectId,
            parentTaskId: task.parentTaskId,
            assignedToMemberId: task.assignedToMemberId,
            priority: task.priority,
          },
          actorMemberId: actor?.id,
        });
      }
    }
  }
}
