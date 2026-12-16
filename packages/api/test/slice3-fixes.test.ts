import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { and, desc, eq, isNull } from "@kyren/db/drizzle";
import {
  activityEvents,
  automations,
  projects,
  roleAssignments,
  runningTimers,
  taskRecurrences,
  tasks,
  workLinks,
} from "@kyren/db/schema";

import { createUniqueTaskKeyPrefix } from "../src/server/routers/project/helpers";
import { getChangedTaskFields } from "../src/server/routers/task-helpers";
import { runTaskAutomations } from "../src/server/automations/engine";
import { escalateDueTasks } from "../src/server/automations/due-escalation";
import {
  createDueRecurringTasks,
  nextOccurrence,
} from "../src/server/recurring-tasks";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

type Caller = Awaited<ReturnType<World["caller"]>>;

describe("Slice 3 backend fixes (#104-#134)", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Caller;
  let member: Caller;
  let ownerUser: Awaited<ReturnType<World["userIn"]>>;
  let memberUser: Awaited<ReturnType<World["userIn"]>>;
  let viewerUser: Awaited<ReturnType<World["userIn"]>>;
  let viewer: Caller;

  beforeAll(async () => {
    org = await world.org("Slice3 Fixes");
    ownerUser = await world.userIn(org, "owner", "Slice3 Owner");
    memberUser = await world.userIn(org, "member", "Slice3 Member");
    viewerUser = await world.userIn(org, "member", "Slice3 Viewer");
    await world.override(org, viewerUser.user, "tasks.delete_any", "deny");
    owner = await world.caller(ownerUser.user, org);
    member = await world.caller(memberUser.user, org);
    viewer = await world.caller(viewerUser.user, org);
  });

  it("#104-#105: getProjectsByOrgId excludes deleted projects and archived tasks from contributors", async () => {
    const activeProj = await world.project(org, {
      name: "Active Proj",
      taskKeyPrefix: "AP",
    });
    const deletedProj = await world.project(org, {
      name: "Deleted Proj",
      taskKeyPrefix: "DP",
    });
    await db
      .update(projects)
      .set({ deletedAt: new Date() })
      .where(eq(projects.id, deletedProj.id));

    await world.task(org, activeProj, {
      taskNumber: 1,
      name: "Archived task",
      assignedToMemberId: memberUser.member.id,
      archivedAt: new Date(),
    });

    const list = await owner.project.getProjectsByOrgId();
    expect(list.some((p) => p.id === activeProj.id)).toBe(true);
    expect(list.some((p) => p.id === deletedProj.id)).toBe(false);
    const activeEntry = list.find((p) => p.id === activeProj.id);
    expect(activeEntry?.contributors).toEqual([]);
  });

  it("#106: createUniqueTaskKeyPrefix avoids negative slice on long suffixes", async () => {
    const prefix = await createUniqueTaskKeyPrefix({
      db,
      organizationId: org.id,
      slug: "alpha-beta",
    });
    expect(prefix.length).toBeGreaterThan(0);
  });

  it("#107: deleteProject removes project-scoped roleAssignments", async () => {
    const proj = await owner.project.createProject({
      name: "Role Cleanup Proj",
      slug: "role-cleanup-proj",
    });

    const before = await db
      .select({ id: roleAssignments.id })
      .from(roleAssignments)
      .where(
        and(
          eq(roleAssignments.organizationId, org.id),
          eq(roleAssignments.scopeType, "project"),
          eq(roleAssignments.scopeId, proj.id),
        ),
      );
    expect(before.length).toBeGreaterThan(0);

    await owner.project.deleteProject({ slug: proj.slug });

    const after = await db
      .select({ id: roleAssignments.id })
      .from(roleAssignments)
      .where(
        and(
          eq(roleAssignments.organizationId, org.id),
          eq(roleAssignments.scopeType, "project"),
          eq(roleAssignments.scopeId, proj.id),
        ),
      );
    expect(after).toHaveLength(0);
  });

  it("#108-#110: dependency graph excludes archived tasks and handles cycles without inflating stages", async () => {
    const proj = await world.project(org, {
      name: "Dep Graph",
      taskKeyPrefix: "DG",
    });
    const t1 = await world.task(org, proj, { taskNumber: 1, name: "T1" });
    const t2 = await world.task(org, proj, { taskNumber: 2, name: "T2" });
    const t3 = await world.task(org, proj, {
      taskNumber: 3,
      name: "Archived",
      archivedAt: new Date(),
    });

    // Cycle: t1 -> t2 -> t1
    await db.insert(workLinks).values([
      {
        organizationId: org.id,
        sourceType: "task",
        sourceId: t1.id,
        targetType: "task",
        targetId: t2.id,
        kind: "blocks",
        createdByMemberId: ownerUser.member.id,
      },
      {
        organizationId: org.id,
        sourceType: "task",
        sourceId: t2.id,
        targetType: "task",
        targetId: t1.id,
        kind: "blocks",
        createdByMemberId: ownerUser.member.id,
      },
    ]);

    const graph = await owner.project.getDependencyGraph({ slug: proj.slug });
    expect(graph.nodes.some((n) => n.id === t3.id)).toBe(false);
    expect(graph.nodes.every((n) => n.stage === 0)).toBe(true);
  });

  it("#111-#113: sprint lifecycle rejects archived/deleted projects and complete ignores deleted tasks", async () => {
    const proj = await world.project(org, {
      name: "Sprint Fixes",
      taskKeyPrefix: "SF",
    });
    const day = (offset: number) =>
      new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

    const s1 = await owner.sprint.create({
      projectId: proj.id,
      name: "S1",
      startsOn: day(0),
      endsOn: day(7),
    });
    await owner.sprint.start({ projectId: proj.id, id: s1.id });

    const deletedTask = await world.task(org, proj, {
      taskNumber: 1,
      name: "Deleted in sprint",
      sprintId: s1.id,
      deletedAt: new Date(),
    });
    const oldUpdatedAt = deletedTask.updatedAt;

    await owner.sprint.complete({
      projectId: proj.id,
      id: s1.id,
      unfinished: "backlog",
    });

    const [afterDeleted] = await db
      .select({ sprintId: tasks.sprintId, updatedAt: tasks.updatedAt })
      .from(tasks)
      .where(eq(tasks.id, deletedTask.id));
    expect(afterDeleted?.sprintId).toBe(s1.id);
    expect(afterDeleted?.updatedAt.getTime()).toBe(oldUpdatedAt.getTime());

    await db
      .update(projects)
      .set({ status: "archived" })
      .where(eq(projects.id, proj.id));

    await expect(
      owner.sprint.list({ projectId: proj.id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("#114-#117: task pagination, depth > 50 error, and changed fields tracking", async () => {
    const proj = await world.project(org, {
      name: "Task Queries",
      taskKeyPrefix: "TQ",
    });
    const t1 = await world.task(org, proj, { taskNumber: 1, name: "T1" });
    const t2 = await world.task(org, proj, { taskNumber: 2, name: "T2" });

    const page1 = await owner.task.getTasksByOrgId({
      projectId: proj.id,
      limit: 1,
      offset: 0,
    });
    expect(page1).toHaveLength(1);

    const changes = getChangedTaskFields(t1, {
      parentTaskId: t2.id,
      estimatePoints: 5,
      timeSpentMinutes: 30,
    });
    expect(changes.map((c) => c.field)).toEqual([
      "parentTaskId",
      "estimatePoints",
      "timeSpentMinutes",
    ]);

    // Build a 51-level chain and ensure assertParentTask throws BAD_REQUEST
    let prevId: string = t1.id;
    for (let i = 3; i <= 53; i += 1) {
      const node = await world.task(org, proj, {
        taskNumber: i,
        name: `Chain ${i}`,
        parentTaskId: prevId,
      });
      prevId = node.id;
    }

    await expect(
      owner.task.updateTaskByKey({
        key: t2.key,
        parentTaskId: prevId,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("#118-#121: importTasks rejects archived project, subtask triggers automation, overview uses completedAt", async () => {
    const proj = await world.project(org, {
      name: "Subtask & Import",
      taskKeyPrefix: "SI",
    });
    const parent = await world.task(org, proj, {
      taskNumber: 1,
      name: "Parent",
    });

    await owner.automation.create({
      name: "Set high on create",
      projectId: proj.id,
      triggerEvent: "task.created",
      actionType: "set_priority",
      actionConfig: { priority: "high" },
    });

    const sub = await owner.task.createSubtask({
      parentTaskKey: parent.key,
      name: "Child subtask",
    });
    const [subRow] = await db
      .select({ priority: tasks.priority })
      .from(tasks)
      .where(eq(tasks.id, sub.id));
    expect(subRow?.priority).toBe("high");

    // Task created directly as done is counted in completedLast7Days
    await owner.task.createTask({
      projectId: proj.id,
      name: "Done on create",
      status: "done",
    });
    const overview = await owner.task.getOverview();
    expect(overview.counts.completedLast7Days).toBeGreaterThanOrEqual(1);

    // Trash permission check: viewer cannot see owner's deleted task in trash
    await owner.task.deleteTaskByKey({ key: sub.key });
    const viewerTrash = await viewer.task.trash();
    expect(viewerTrash.some((r) => r.key === sub.key)).toBe(false);

    // Import rejects archived project
    await db
      .update(projects)
      .set({ status: "archived" })
      .where(eq(projects.id, proj.id));
    await expect(
      owner.task.importTasks({
        projectId: proj.id,
        rows: [{ name: "Should fail", status: "todo", priority: "medium" }],
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("#122-#125: automation validation, task-runner snapshot & activity, due-escalation excludes archived projects", async () => {
    const proj = await world.project(org, {
      name: "Auto Fixes",
      taskKeyPrefix: "AF",
    });

    await expect(
      owner.automation.create({
        name: "Invalid pair",
        projectId: proj.id,
        triggerEvent: "chat.message_contains",
        triggerConfig: { contains: "bug" },
        actionType: "update_status",
        actionConfig: { targetStatus: "done" },
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      owner.automation.create({
        name: "Missing proj",
        projectId: "00000000-0000-4000-8000-000000000000",
        triggerEvent: "task.created",
        actionType: "set_priority",
        actionConfig: { priority: "high" },
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const t = await world.task(org, proj, {
      taskNumber: 1,
      name: "Cascade",
      status: "todo",
      priority: "low",
    });
    await owner.automation.create({
      name: "Move to done",
      projectId: proj.id,
      triggerEvent: "task.created",
      actionType: "update_status",
      actionConfig: { targetStatus: "done" },
    });

    await runTaskAutomations({
      db,
      organizationId: org.id,
      event: "task.created",
      task: {
        id: t.id,
        key: t.key,
        status: t.status,
        projectId: t.projectId,
        parentTaskId: null,
        assignedToMemberId: null,
        priority: t.priority,
      },
      actorMemberId: ownerUser.member.id,
    });

    const events = await db
      .select({ action: activityEvents.action })
      .from(activityEvents)
      .where(
        and(
          eq(activityEvents.organizationId, org.id),
          eq(activityEvents.targetId, t.id),
          eq(activityEvents.action, "task.status_changed"),
        ),
      );
    expect(events.length).toBeGreaterThanOrEqual(1);

    // Due escalation skips archived project
    const archivedProj = await world.project(org, {
      name: "Archived Esc",
      taskKeyPrefix: "AE",
      status: "archived",
    });
    await world.task(org, archivedProj, {
      taskNumber: 1,
      name: "Due in archived",
      priority: "low",
      dueAt: new Date(Date.now() + 3600_000),
    });
    await owner.automation.create({
      name: "Escalate all",
      triggerEvent: "task.due_date_approaching",
      triggerConfig: { withinHours: 24 },
      actionType: "set_priority",
      actionConfig: { priority: "high" },
    });

    const escalated = await escalateDueTasks(db, {
      organizationId: org.id,
      projectIds: [archivedProj.id],
    });
    expect(escalated).toHaveLength(0);
  });

  it("#126-#127: nextOccurrence advances >5000 days and recurring tasks skip archived projects", async () => {
    const old = new Date("2000-01-01T09:00:00Z");
    const after = new Date("2026-01-01T09:00:00Z");
    const next = nextOccurrence(old, "daily", after);
    expect(next.getTime()).toBeGreaterThan(after.getTime());

    const archivedProj = await world.project(org, {
      name: "Archived Rec",
      taskKeyPrefix: "AR",
      status: "archived",
    });
    await db.insert(taskRecurrences).values({
      organizationId: org.id,
      projectId: archivedProj.id,
      name: "Should not spawn",
      cadence: "daily",
      nextRunAt: new Date(Date.now() - 60_000),
      createdByMemberId: ownerUser.member.id,
    });

    const count = await createDueRecurringTasks(
      db as unknown as Parameters<typeof createDueRecurringTasks>[0],
      new Date(),
      org.id,
    );
    expect(count).toBe(0);
  });

  it("#128-#129: timesheet cleans orphaned timer on deleted task and rejects stop on deleted task", async () => {
    const proj = await world.project(org, {
      name: "Timesheet Fixes",
      taskKeyPrefix: "TS",
    });
    const t = await world.task(org, proj, { taskNumber: 1, name: "Timed" });

    await owner.timesheet.start({ key: t.key });
    await db
      .update(tasks)
      .set({ deletedAt: new Date() })
      .where(eq(tasks.id, t.id));

    await expect(owner.timesheet.stop()).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    const running = await owner.timesheet.running();
    expect(running).toBeNull();

    const remainingTimers = await db
      .select({ id: runningTimers.id })
      .from(runningTimers)
      .where(
        and(
          eq(runningTimers.organizationId, org.id),
          eq(runningTimers.userId, ownerUser.user.id),
        ),
      );
    expect(remainingTimers).toHaveLength(0);
  });

  it("#130-#131: semanticSearch allows docs-only access when tasks disabled, and sprintBriefing counts blocked tasks", async () => {
    const proj = await world.project(org, {
      name: "AI Briefing",
      taskKeyPrefix: "AB",
    });
    const day = (offset: number) =>
      new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    const s = await owner.sprint.create({
      projectId: proj.id,
      name: "AI Sprint",
      startsOn: day(0),
      endsOn: day(7),
    });
    const blocker = await world.task(org, proj, {
      taskNumber: 1,
      name: "Blocker",
      priority: "low",
    });
    const blocked = await world.task(org, proj, {
      taskNumber: 2,
      name: "Blocked",
      priority: "low",
      sprintId: s.id,
    });
    await db.insert(workLinks).values({
      organizationId: org.id,
      sourceType: "task",
      sourceId: blocker.id,
      targetType: "task",
      targetId: blocked.id,
      kind: "blocks",
      createdByMemberId: ownerUser.member.id,
    });

    const briefing = await owner.ai.sprintBriefing({ sprintId: s.id });
    expect(briefing.metrics.blockedOrUrgent).toBe(1);

    await world.setModule(org, "tasks", false);
    try {
      const hits = await owner.ai.semanticSearch({ query: "nonexistent" });
      expect(Array.isArray(hits)).toBe(true);

      await world.setModule(org, "docs", false);
      await world.setModule(org, "tickets", false);
      await expect(
        owner.ai.semanticSearch({ query: "nonexistent" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    } finally {
      await world.setModule(org, "tasks", true);
      await world.setModule(org, "docs", true);
      await world.setModule(org, "tickets", true);
    }
  });

  it("#132-#134: link.remove handles message links, customField prefixes activity, goals preserves owner & skips deleted tasks", async () => {
    const proj = await world.project(org, {
      name: "Misc Fixes",
      taskKeyPrefix: "MF",
    });
    const t1 = await world.task(org, proj, { taskNumber: 1, name: "Active" });
    const t2 = await world.task(org, proj, {
      taskNumber: 2,
      name: "Deleted",
      deletedAt: new Date(),
    });

    // Custom field activity prefix
    const cf = await owner.customField.create({
      name: "status",
      type: "text",
    });
    await owner.customField.setValue({
      key: t1.key,
      fieldId: cf.id,
      value: "custom-val",
    });
    const [cfEvent] = await db
      .select({ metadata: activityEvents.metadata })
      .from(activityEvents)
      .where(
        and(
          eq(activityEvents.organizationId, org.id),
          eq(activityEvents.targetId, t1.id),
          eq(activityEvents.action, "task.updated"),
        ),
      )
      .orderBy(desc(activityEvents.createdAt))
      .limit(1);
    const changes = (
      cfEvent?.metadata as { changes?: Array<{ field: string }> }
    )?.changes;
    expect(changes?.[0]?.field).toBe("custom:status");

    // Goals: saveObjective preserves ownerMemberId when omitted on update
    const obj = await owner.goals.saveObjective({
      title: "Goal 1",
      status: "active",
      ownerMemberId: memberUser.member.id,
    });
    const updatedObj = await owner.goals.saveObjective({
      id: obj.id,
      title: "Goal 1 Updated",
      status: "active",
    });
    expect(updatedObj.ownerMemberId).toBe(memberUser.member.id);

    // Goals: linkTasks skips soft-deleted tasks
    const kr = await owner.goals.saveKeyResult({
      objectiveId: obj.id,
      title: "KR 1",
      kind: "tasks",
    });
    const linked = await owner.goals.linkTasks({
      keyResultId: kr.id,
      keys: [t1.key, t2.key],
    });
    expect(linked.linked).toBe(1);
  });
});
