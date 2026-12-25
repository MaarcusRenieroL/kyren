import { and, asc, desc, eq, isNull, lte, ne, sql } from "@kyren/db/drizzle";
import {
  activityEvents,
  members,
  projects,
  taskRecurrences,
  tasks,
} from "@kyren/db/schema";

import type { DbHandle } from "./access";
import { runTaskAutomations } from "./automations/engine";
import { postTaskEvent } from "./chat-events";
import { loadEnabledModules } from "./modules";
import { createPermissionContext } from "./permissions";
import { organizationStatus } from "./platform-policy";

type Db = DbHandle & {
  transaction: <T>(run: (tx: DbHandle) => Promise<T>) => Promise<T>;
  execute: (query: ReturnType<typeof sql>) => Promise<unknown>;
};

export type Cadence = "daily" | "weekly" | "monthly";

const DAY = 86_400_000;

function addMonthsUtc(from: Date, months: number) {
  const target = new Date(from.getTime());
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + months);

  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();

  target.setUTCDate(Math.min(from.getUTCDate(), lastDay));
  return target;
}

/** The first date on the schedule that comes after `after`, counting on from `from`. */
export function nextOccurrence(from: Date, cadence: Cadence, after: Date) {
  if (from.getTime() > after.getTime()) {
    return from;
  }

  if (cadence === "monthly") {
    let months =
      (after.getUTCFullYear() - from.getUTCFullYear()) * 12 +
      (after.getUTCMonth() - from.getUTCMonth());
    let candidate = addMonthsUtc(from, months);

    if (candidate.getTime() <= after.getTime()) {
      months += 1;
      candidate = addMonthsUtc(from, months);
    }

    return candidate;
  }

  const step = cadence === "daily" ? DAY : 7 * DAY;
  const steps = Math.floor((after.getTime() - from.getTime()) / step) + 1;
  return new Date(from.getTime() + steps * step);
}

/**
 * Creates one task for every repeating rule that has fallen due. A rule that
 * is weeks late still creates just one, then moves on past `now`. Returns how
 * many tasks were created.
 */
export async function createDueRecurringTasks(
  db: Db,
  now = new Date(),
  organizationId?: string,
) {
  const due = await db
    .select()
    .from(taskRecurrences)
    .where(
      and(
        eq(taskRecurrences.enabled, true),
        lte(taskRecurrences.nextRunAt, now),
        organizationId
          ? eq(taskRecurrences.organizationId, organizationId)
          : undefined,
      ),
    )
    .orderBy(asc(taskRecurrences.nextRunAt))
    .limit(100);
  let created = 0;
  const orgAllowed = new Map<string, boolean>();

  for (const rule of due) {
    let allowed = orgAllowed.get(rule.organizationId);
    if (allowed === undefined) {
      const status = await organizationStatus(db as never, rule.organizationId);
      const enabled = status.suspended
        ? new Set<string>()
        : await loadEnabledModules(db as never, rule.organizationId);
      allowed = !status.suspended && enabled.has("tasks");
      orgAllowed.set(rule.organizationId, allowed);
    }
    if (!allowed) continue;

    const next = nextOccurrence(rule.nextRunAt, rule.cadence as Cadence, now);

    const spawned = await db.transaction(async (tx) => {
      await (tx as unknown as Pick<Db, "execute">).execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${rule.projectId}, 0))`,
      );

      const [project] = await tx
        .select({
          id: projects.id,
          teamId: projects.teamId,
          visibility: projects.visibility,
          taskKeyPrefix: projects.taskKeyPrefix,
        })
        .from(projects)
        .where(
          and(
            eq(projects.id, rule.projectId),
            isNull(projects.deletedAt),
            ne(projects.status, "archived"),
          ),
        )
        .limit(1);

      if (!project) return null;

      // Claim it only after confirming the project is active and not deleted.
      const claimed = await tx
        .update(taskRecurrences)
        .set({ nextRunAt: next, lastRunAt: now })
        .where(
          and(
            eq(taskRecurrences.id, rule.id),
            eq(taskRecurrences.nextRunAt, rule.nextRunAt),
          ),
        )
        .returning({ id: taskRecurrences.id });

      if (!claimed.length) return null;

      const [latest] = await tx
        .select({ taskNumber: tasks.taskNumber })
        .from(tasks)
        .where(eq(tasks.projectId, project.id))
        .orderBy(desc(tasks.taskNumber))
        .limit(1);
      const taskNumber = (latest?.taskNumber ?? 0) + 1;

      // Someone who left the organisation or lost access leaves the task unassigned.
      const [assigneeRow] = rule.assignedToMemberId
        ? await tx
            .select({ id: members.id, userId: members.userId })
            .from(members)
            .where(
              and(
                eq(members.id, rule.assignedToMemberId),
                eq(members.organizationId, rule.organizationId),
              ),
            )
            .limit(1)
        : [];
      const assigneeAllowed =
        assigneeRow &&
        (project.visibility === "organization" ||
          (await createPermissionContext(
            tx as never,
            rule.organizationId,
            assigneeRow.userId,
          ).can("tasks.view", { project })));
      const assignee = assigneeAllowed ? assigneeRow : undefined;

      const [task] = await tx
        .insert(tasks)
        .values({
          organizationId: rule.organizationId,
          projectId: project.id,
          teamId: project.teamId,
          name: rule.name,
          description: rule.description,
          priority: rule.priority,
          assignedToMemberId: assignee?.id ?? null,
          createdByMemberId: rule.createdByMemberId,
          dueAt:
            rule.dueInDays === null
              ? null
              : new Date(now.getTime() + rule.dueInDays * DAY),
          taskNumber,
          key: `${project.taskKeyPrefix}-${taskNumber}`,
        })
        .returning({
          id: tasks.id,
          key: tasks.key,
          name: tasks.name,
          status: tasks.status,
          projectId: tasks.projectId,
          teamId: tasks.teamId,
          parentTaskId: tasks.parentTaskId,
          assignedToMemberId: tasks.assignedToMemberId,
          priority: tasks.priority,
          createdByMemberId: tasks.createdByMemberId,
        });

      if (!task) return null;

      await tx.insert(activityEvents).values({
        organizationId: rule.organizationId,
        actorUserId: null,
        action: "task.created",
        targetType: "task",
        targetId: task.id,
        targetLabel: task.key,
        projectId: task.projectId,
        teamId: task.teamId,
        metadata: { name: task.name, recurring: true },
      });

      return task;
    });

    if (spawned) {
      created += 1;

      await postTaskEvent(db, {
        organizationId: rule.organizationId,
        actorMemberId: spawned.createdByMemberId,
        event: "created",
        task: {
          id: spawned.id,
          key: spawned.key,
          name: spawned.name,
          projectId: spawned.projectId,
        },
      });

      await runTaskAutomations({
        db,
        organizationId: rule.organizationId,
        event: "task.created",
        task: {
          id: spawned.id,
          key: spawned.key,
          status: spawned.status,
          projectId: spawned.projectId,
          parentTaskId: spawned.parentTaskId,
          assignedToMemberId: spawned.assignedToMemberId,
          priority: spawned.priority,
        },
        actorMemberId: spawned.createdByMemberId,
      });
    }
  }

  return created;
}

const lastLazyRun = new Map<string, number>();

/** A cheap check from a task list load, at most every 20 seconds per organization. */
export async function createDueRecurringTasksLazily(
  db: Db,
  organizationId: string,
) {
  // Tests run the sweep themselves; a page load must not claim another file's rules.
  if (process.env.VITEST) return;

  const now = Date.now();
  const previous = lastLazyRun.get(organizationId) ?? 0;

  if (now - previous < 20_000) return;

  lastLazyRun.set(organizationId, now);

  try {
    await createDueRecurringTasks(db, new Date(), organizationId);
  } catch (error) {
    console.error("[tasks] repeating tasks failed", error);
  }
}
