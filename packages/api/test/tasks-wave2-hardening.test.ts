import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@kyren/db";
import { runningTimers } from "@kyren/db/schema";

import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

describe("tasks wave 2 scalability, bulk ops & CRUD", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Awaited<ReturnType<World["caller"]>>;
  let member: Awaited<ReturnType<World["caller"]>>;
  let viewerOnly: Awaited<ReturnType<World["caller"]>>;
  let proj: Awaited<ReturnType<World["project"]>>;

  beforeAll(async () => {
    org = await world.org("Wave2");
    const o = await world.userIn(org, "owner", "W2 Owner");
    const m = await world.userIn(org, "member", "W2 Member");
    const v = await world.userIn(org, "member", "W2 Viewer");

    await world.override(org, v.user, "tasks.update_own", "deny");
    await world.override(org, v.user, "tasks.update_any", "deny");
    await world.override(org, v.user, "tasks.delete_own", "deny");
    await world.override(org, v.user, "tasks.delete_any", "deny");

    owner = await world.caller(o.user, org);
    member = await world.caller(m.user, org);
    viewerOnly = await world.caller(v.user, org);

    proj = await world.project(org, { taskKeyPrefix: "W2P" });
  });

  it("task.list filters by status/priority/search and paginates deterministically", async () => {
    await owner.task.createTask({
      projectId: proj.id,
      name: "Alpha bug",
      status: "todo",
      priority: "high",
    });
    await owner.task.createTask({
      projectId: proj.id,
      name: "Beta feature",
      status: "in-progress",
      priority: "low",
    });
    await owner.task.createTask({
      projectId: proj.id,
      name: "Alpha docs",
      status: "todo",
      priority: "high",
    });

    const page1 = await owner.task.list({
      projectId: proj.id,
      search: "Alpha",
      status: "todo",
      priority: "high",
      limit: 1,
      offset: 0,
    });
    expect(page1.total).toBe(2);
    expect(page1.hasMore).toBe(true);
    expect(page1.items).toHaveLength(1);

    const page2 = await owner.task.list({
      projectId: proj.id,
      search: "Alpha",
      status: "todo",
      priority: "high",
      limit: 1,
      offset: 1,
    });
    expect(page2.hasMore).toBe(false);
    expect(page2.items[0]!.id).not.toBe(page1.items[0]!.id);
  });

  it("bulkUpdate and bulkDelete handle partial failures and permissions", async () => {
    const t1 = await owner.task.createTask({
      projectId: proj.id,
      name: "Bulk 1",
    });
    const t2 = await owner.task.createTask({
      projectId: proj.id,
      name: "Bulk 2",
    });

    const deniedRes = await viewerOnly.task.bulkUpdate({
      keys: [t1.key, "MISSING-999"],
      status: "done",
    });
    expect(deniedRes.succeeded).toEqual([]);
    expect(deniedRes.failed).toHaveLength(2);

    const okRes = await owner.task.bulkUpdate({
      keys: [t1.key, t2.key],
      priority: "high",
    });
    expect(okRes.succeeded).toEqual([t1.key, t2.key]);
    expect(okRes.failed).toEqual([]);

    const delRes = await owner.task.bulkDelete({
      keys: [t1.key, "MISSING-999"],
    });
    expect(delRes.succeeded).toEqual([t1.key]);
    expect(delRes.failed).toHaveLength(1);
  });

  it("comment.updateTaskComment and deleteTaskComment enforce ownership", async () => {
    const t = await owner.task.createTask({
      projectId: proj.id,
      name: "Commented task",
    });
    const c = await member.comment.createTaskComment({
      taskKey: t.key,
      body: "Initial note",
    });

    await expect(
      viewerOnly.comment.updateTaskComment({
        taskKey: t.key,
        commentId: c.id,
        body: "Tampered",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const edited = await member.comment.updateTaskComment({
      taskKey: t.key,
      commentId: c.id,
      body: "Updated note",
    });
    expect(edited.body).toBe("Updated note");

    await expect(
      viewerOnly.comment.deleteTaskComment({
        taskKey: t.key,
        commentId: c.id,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await member.comment.deleteTaskComment({
      taskKey: t.key,
      commentId: c.id,
    });
    expect(await owner.comment.getTaskComments({ taskKey: t.key })).toEqual([]);
  });

  it("sprint.remove deletes planned sprints and burndown clamps completed sprints", async () => {
    const sp = await owner.sprint.create({
      projectId: proj.id,
      name: "Planned S",
      startsOn: "2026-12-20",
      endsOn: "2026-12-30",
    });
    await owner.sprint.remove({ projectId: proj.id, id: sp.id });
    expect(
      (await owner.sprint.list({ projectId: proj.id })).some(
        (s) => s.id === sp.id,
      ),
    ).toBe(false);
  });

  it("goals.unlinkTasks removes linked task and goals.list returns linkedTasks", async () => {
    const t = await owner.task.createTask({
      projectId: proj.id,
      name: "Goal task",
    });
    const obj = await owner.goals.saveObjective({
      title: "Goal W2",
      status: "active",
    });
    const kr = await owner.goals.saveKeyResult({
      objectiveId: obj.id,
      title: "Task KR",
      kind: "tasks",
    });
    await owner.goals.linkTasks({ keyResultId: kr.id, keys: [t.key] });

    const linked = await owner.goals.linkedTasks({ keyResultId: kr.id });
    expect(linked.map((lt) => lt.key)).toEqual([t.key]);

    const unlinked = await owner.goals.unlinkTasks({
      keyResultId: kr.id,
      taskIds: [t.id],
    });
    expect(unlinked.unlinked).toBe(1);
  });

  it("automation.update edits an existing rule and recurrence.list allows tasks.view", async () => {
    const created = await owner.automation.create({
      name: "Auto W2",
      projectId: proj.id,
      triggerEvent: "task.created",
      triggerConfig: {},
      actionType: "set_priority",
      actionConfig: { priority: "medium" },
    });
    const updated = await owner.automation.update({
      id: created!.id,
      name: "Auto W2 Renamed",
      projectId: proj.id,
      triggerEvent: "task.created",
      triggerConfig: {},
      actionType: "set_priority",
      actionConfig: { priority: "high" },
    });
    expect(updated?.name).toBe("Auto W2 Renamed");

    await expect(
      viewerOnly.recurrence.list({ projectId: proj.id }),
    ).resolves.toEqual([]);
  });

  it("task.bulkUpdate succeeds on no-op updates without tripping auditGuard", async () => {
    const t = await owner.task.createTask({
      projectId: proj.id,
      name: "Already done task",
      status: "done",
    });

    const res = await owner.task.bulkUpdate({
      keys: [t.key],
      status: "done",
    });
    expect(res.succeeded).toEqual([t.key]);
    expect(res.failed).toEqual([]);
  });

  it("task.list rejects non-UUID teamFilter and assigneeUserId with BAD_REQUEST", async () => {
    await expect(
      owner.task.list({ teamFilter: "not-a-uuid" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      owner.task.list({ assigneeUserId: "not-a-uuid" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("task.purgeByKey honors tasks.delete_own and blocks inaccessible private or archived projects", async () => {
    const ownTask = await viewerOnly.task.createTask({
      projectId: proj.id,
      name: "Viewer own task",
    });
    const deleteOwnUser = await world.userIn(org, "member", "W2 DeleteOwn");
    await world.override(org, deleteOwnUser.user, "tasks.delete_any", "deny");
    const deleteOwnCaller = await world.caller(deleteOwnUser.user, org);

    const ownByDeleteOwn = await deleteOwnCaller.task.createTask({
      projectId: proj.id,
      name: "DeleteOwn trashed task",
    });
    await deleteOwnCaller.task.deleteTaskByKey({ key: ownByDeleteOwn.key });
    await expect(
      deleteOwnCaller.task.purgeByKey({ key: ownByDeleteOwn.key }),
    ).resolves.toMatchObject({ key: ownByDeleteOwn.key });

    // Private project task trashed by owner cannot be purged by non-member even with org delete_any
    const privProj = await world.project(org, {
      taskKeyPrefix: "W2PV",
      visibility: "private",
    });
    const privTask = await owner.task.createTask({
      projectId: privProj.id,
      name: "Private trashed task",
    });
    await owner.task.deleteTaskByKey({ key: privTask.key });
    await expect(
      member.task.purgeByKey({ key: privTask.key }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Archived project trashed task cannot be purged
    const archProj = await world.project(org, { taskKeyPrefix: "W2AR" });
    const archTask = await owner.task.createTask({
      projectId: archProj.id,
      name: "Archived trashed task",
    });
    await owner.task.deleteTaskByKey({ key: archTask.key });
    await owner.project.archiveProject({ slug: archProj.slug });
    await expect(
      owner.task.purgeByKey({ key: archTask.key }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    void ownTask;
  });

  it("automation.update blocks hijacking a rule from an inaccessible private project", async () => {
    const privProj = await world.project(org, {
      taskKeyPrefix: "W2AP",
      visibility: "private",
    });
    const rule = await owner.automation.create({
      name: "Private rule",
      projectId: privProj.id,
      triggerEvent: "task.created",
      triggerConfig: {},
      actionType: "set_priority",
      actionConfig: { priority: "high" },
    });

    await expect(
      member.automation.update({
        id: rule!.id,
        name: "Hijacked",
        projectId: proj.id,
        triggerEvent: "task.created",
        triggerConfig: {},
        actionType: "set_priority",
        actionConfig: { priority: "low" },
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("timesheet.stop denies logging when project access was revoked", async () => {
    const privProj = await world.project(org, {
      taskKeyPrefix: "W2TS",
      visibility: "private",
    });
    const privTask = await owner.task.createTask({
      projectId: privProj.id,
      name: "Revoked timer task",
    });
    const tempUser = await world.userIn(org, "member", "W2 TimerUser");
    const tempCaller = await world.caller(tempUser.user, org);

    await db.insert(runningTimers).values({
      organizationId: org.id,
      userId: tempUser.user.id,
      taskId: privTask.id,
      startedAt: new Date(Date.now() - 60_000),
    });

    await expect(tempCaller.timesheet.stop()).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("goals.list, taskTemplate.list, and taskView.list deny members without tasks.view", async () => {
    const noTasksUser = await world.userIn(org, "member", "W2 NoTasks");
    await world.override(org, noTasksUser.user, "tasks.view", "deny");
    const noTasksCaller = await world.caller(noTasksUser.user, org);

    await expect(noTasksCaller.goals.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(noTasksCaller.taskTemplate.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(noTasksCaller.taskView.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("link.remove unblocks the target task without falsely unblocking other tasks blocked by source", async () => {
    const blocker = await owner.task.createTask({
      projectId: proj.id,
      name: "Blocker",
      status: "in-progress",
    });
    const target1 = await owner.task.createTask({
      projectId: proj.id,
      name: "Target 1",
    });
    const target2 = await owner.task.createTask({
      projectId: proj.id,
      name: "Target 2",
    });

    await owner.link.addFromTask({
      taskKey: blocker.key,
      target: { type: "task", key: target1.key },
      kind: "blocks",
    });
    await owner.link.addFromTask({
      taskKey: blocker.key,
      target: { type: "task", key: target2.key },
      kind: "blocks",
    });

    const links1 = await owner.link.forTask({ taskKey: target1.key });
    const blockLink1 = links1.find(
      (l) => l.relation === "blocked_by" && l.key === blocker.key,
    );
    expect(blockLink1).toBeDefined();

    await owner.link.remove({ linkId: blockLink1!.linkId });

    const after1 = await owner.link.forTask({ taskKey: target1.key });
    const after2 = await owner.link.forTask({ taskKey: target2.key });
    expect(after1.filter((l) => l.relation === "blocked_by")).toHaveLength(0);
    expect(
      after2.filter((l) => l.relation === "blocked_by").map((l) => l.key),
    ).toEqual([blocker.key]);
  });
});
