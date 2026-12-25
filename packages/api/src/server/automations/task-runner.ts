import { taskPrioritySchema, taskStatusSchema } from "../../types/zod-schema";
import { and, count, eq, isNull, ne, sql } from "@kyren/db/drizzle";
import {
  activityEvents,
  automations,
  projects,
  tasks,
  workLinks,
} from "@kyren/db/schema";
import { postFromAutomation } from "./post-helper";
import type { EngineContext } from "./types";

const MAX_AUTOMATION_DEPTH = 5;

async function unblockDownstreamFromAutomation(
  db: EngineContext["db"],
  organizationId: string,
  completedTask: { id: string; key: string },
  actorMemberId: string | null | undefined,
  depth: number,
  visitedTaskIds: Set<string>,
) {
  if (depth >= MAX_AUTOMATION_DEPTH) return;
  const blockedLinks = await db
    .select({ targetId: workLinks.targetId })
    .from(workLinks)
    .where(
      and(
        eq(workLinks.organizationId, organizationId),
        eq(workLinks.sourceType, "task"),
        eq(workLinks.sourceId, completedTask.id),
        eq(workLinks.targetType, "task"),
        eq(workLinks.kind, "blocks"),
      ),
    );

  for (const link of blockedLinks) {
    if (visitedTaskIds.has(link.targetId)) continue;
    const [targetTask] = await db
      .select({
        id: tasks.id,
        key: tasks.key,
        name: tasks.name,
        status: tasks.status,
        projectId: tasks.projectId,
        teamId: tasks.teamId,
        parentTaskId: tasks.parentTaskId,
        assignedToMemberId: tasks.assignedToMemberId,
        priority: tasks.priority,
      })
      .from(tasks)
      .innerJoin(
        projects,
        and(
          eq(projects.id, tasks.projectId),
          isNull(projects.deletedAt),
          ne(projects.status, "archived"),
        ),
      )
      .where(
        and(
          eq(tasks.id, link.targetId),
          eq(tasks.organizationId, organizationId),
          isNull(tasks.deletedAt),
        ),
      )
      .limit(1);

    if (!targetTask || targetTask.status === "done") continue;

    const [remaining] = await db
      .select({ count: count() })
      .from(workLinks)
      .innerJoin(tasks, eq(tasks.id, workLinks.sourceId))
      .where(
        and(
          eq(workLinks.organizationId, organizationId),
          eq(workLinks.targetType, "task"),
          eq(workLinks.targetId, targetTask.id),
          eq(workLinks.sourceType, "task"),
          eq(workLinks.kind, "blocks"),
          isNull(tasks.deletedAt),
          ne(tasks.status, "done"),
        ),
      );

    if (Number(remaining?.count ?? 0) > 0) continue;

    await db.insert(activityEvents).values({
      organizationId,
      actorUserId: null,
      action: "task.unblocked",
      targetType: "task",
      targetId: targetTask.id,
      targetLabel: targetTask.key,
      projectId: targetTask.projectId,
      teamId: targetTask.teamId,
      metadata: { name: targetTask.name, unblockedBy: completedTask.key },
    });

    await runTaskAutomationsInternal(
      {
        db,
        organizationId,
        event: "task.blockers_resolved",
        task: {
          id: targetTask.id,
          key: targetTask.key,
          status: targetTask.status,
          projectId: targetTask.projectId,
          parentTaskId: targetTask.parentTaskId,
          assignedToMemberId: targetTask.assignedToMemberId,
          priority: targetTask.priority,
        },
        actorMemberId,
      },
      depth + 1,
      visitedTaskIds,
    );
  }
}

export async function runTaskAutomations(context: EngineContext) {
  return runTaskAutomationsInternal(context, 0, new Set());
}

async function runTaskAutomationsInternal(
  {
    db,
    organizationId,
    event,
    task,
    actorMemberId,
    previousStatus,
  }: EngineContext,
  depth: number,
  visitedTaskIds: Set<string>,
) {
  if (depth >= MAX_AUTOMATION_DEPTH || visitedTaskIds.has(task.id)) return;
  visitedTaskIds.add(task.id);
  try {
    // Find all active automations for this org matching this event
    const activeRules = await db
      .select()
      .from(automations)
      .where(
        and(
          eq(automations.organizationId, organizationId),
          eq(automations.enabled, true),
          eq(automations.triggerEvent, event),
        ),
      );

    if (!activeRules.length) return;

    const snapshot = { ...task };

    const applyRule = async (rule: any) => {
      // Check project scoping
      if (rule.projectId && rule.projectId !== snapshot.projectId) {
        return;
      }

      const trigConfig = (rule.triggerConfig ?? {}) as Record<string, any>;
      const actionConfig = (rule.actionConfig ?? {}) as Record<string, any>;
      let shouldExecute = false;

      if (event === "task.status_changed") {
        const matchesTo =
          !trigConfig.toStatus || trigConfig.toStatus === snapshot.status;
        const matchesFrom =
          !trigConfig.fromStatus || trigConfig.fromStatus === previousStatus;
        shouldExecute = matchesTo && matchesFrom;
      } else if (event === "task.subtasks_all_done") {
        shouldExecute = true;
      } else if (
        event === "task.created" ||
        event === "task.blockers_resolved"
      ) {
        shouldExecute = true;
      }

      if (!shouldExecute) return;

      let executedAction = false;

      // Execute Action
      if (
        rule.actionType === "update_status" &&
        taskStatusSchema.safeParse(actionConfig.targetStatus).success
      ) {
        // If this was triggered because subtasks are all done, update the parent task!
        const targetTaskId =
          event === "task.subtasks_all_done" && snapshot.parentTaskId
            ? snapshot.parentTaskId
            : snapshot.id;

        const [target] = await db
          .select({
            id: tasks.id,
            key: tasks.key,
            name: tasks.name,
            status: tasks.status,
            projectId: tasks.projectId,
            teamId: tasks.teamId,
          })
          .from(tasks)
          .innerJoin(
            projects,
            and(
              eq(projects.id, tasks.projectId),
              isNull(projects.deletedAt),
              ne(projects.status, "archived"),
            ),
          )
          .where(
            and(
              eq(tasks.id, targetTaskId),
              eq(tasks.organizationId, organizationId),
              isNull(tasks.deletedAt),
            ),
          )
          .limit(1);

        if (target && target.status !== actionConfig.targetStatus) {
          const nextStatus = actionConfig.targetStatus;
          const completion =
            nextStatus === "done"
              ? target.status === "done"
                ? {}
                : { completedAt: new Date() }
              : { completedAt: null };

          const [updated] = await db
            .update(tasks)
            .set({
              status: nextStatus,
              ...completion,
              updatedAt: new Date(),
            })
            .where(and(eq(tasks.id, target.id), isNull(tasks.deletedAt)))
            .returning({ id: tasks.id });

          if (updated) {
            executedAction = true;
            if (target.id === snapshot.id) {
              snapshot.status = nextStatus;
            }

            await db.insert(activityEvents).values({
              organizationId,
              actorUserId: null,
              action: "task.status_changed",
              targetType: "task",
              targetId: target.id,
              targetLabel: target.key,
              projectId: target.projectId,
              teamId: target.teamId,
              metadata: {
                name: target.name,
                automation: rule.name,
                changes: [
                  { field: "status", from: target.status, to: nextStatus },
                ],
              },
            });

            if (nextStatus === "done" && target.status !== "done") {
              await unblockDownstreamFromAutomation(
                db,
                organizationId,
                { id: target.id, key: target.key },
                actorMemberId,
                depth,
                visitedTaskIds,
              );
            }
          }
        }
      } else if (rule.actionType === "assign_actor" && actorMemberId) {
        // Assign to the actor if currently unassigned
        if (!snapshot.assignedToMemberId) {
          const [updated] = await db
            .update(tasks)
            .set({ assignedToMemberId: actorMemberId, updatedAt: new Date() })
            .where(
              and(
                eq(tasks.id, snapshot.id),
                isNull(tasks.deletedAt),
                isNull(tasks.assignedToMemberId),
              ),
            )
            .returning({
              id: tasks.id,
              key: tasks.key,
              name: tasks.name,
              projectId: tasks.projectId,
              teamId: tasks.teamId,
            });

          if (updated) {
            executedAction = true;
            snapshot.assignedToMemberId = actorMemberId;

            await db.insert(activityEvents).values({
              organizationId,
              actorUserId: null,
              action: "task.assigned",
              targetType: "task",
              targetId: updated.id,
              targetLabel: updated.key,
              projectId: updated.projectId,
              teamId: updated.teamId,
              metadata: {
                name: updated.name,
                automation: rule.name,
                assignedToMemberId: actorMemberId,
              },
            });
          }
        }
      } else if (
        rule.actionType === "set_priority" &&
        taskPrioritySchema.safeParse(actionConfig.priority).success
      ) {
        if (snapshot.priority !== actionConfig.priority) {
          const prevPriority = snapshot.priority;
          const [updated] = await db
            .update(tasks)
            .set({ priority: actionConfig.priority, updatedAt: new Date() })
            .where(and(eq(tasks.id, snapshot.id), isNull(tasks.deletedAt)))
            .returning({
              id: tasks.id,
              key: tasks.key,
              name: tasks.name,
              projectId: tasks.projectId,
              teamId: tasks.teamId,
            });

          if (updated) {
            executedAction = true;
            snapshot.priority = actionConfig.priority;

            await db.insert(activityEvents).values({
              organizationId,
              actorUserId: null,
              action: "task.updated",
              targetType: "task",
              targetId: updated.id,
              targetLabel: updated.key,
              projectId: updated.projectId,
              teamId: updated.teamId,
              metadata: {
                name: updated.name,
                automation: rule.name,
                changes: [
                  {
                    field: "priority",
                    from: prevPriority,
                    to: actionConfig.priority,
                  },
                ],
              },
            });
          }
        }
      } else if (
        rule.actionType === "post_to_channel" &&
        actionConfig.channelId
      ) {
        executedAction = await postFromAutomation(db, {
          organizationId,
          channelId: actionConfig.channelId,
          actorMemberId,
          text: `${snapshot.key} · automation “${rule.name}” ran`,
        });
      }

      if (executedAction) {
        await db
          .update(automations)
          .set({
            runCount: sql`${automations.runCount} + 1`,
            lastRunAt: new Date(),
          })
          .where(eq(automations.id, rule.id));
      }
    };

    // One failing rule must not stop the others, and the log names it.
    for (const rule of activeRules) {
      try {
        await applyRule(rule);
      } catch (error) {
        console.error("Automation rule failed", {
          organizationId,
          ruleId: rule.id,
          ruleName: rule.name,
          event,
          error,
        });
      }
    }
  } catch (error) {
    // Non-blocking automation engine execution
    console.error("Automation engine error:", error);
  }
}
