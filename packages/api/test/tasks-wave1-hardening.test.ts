import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "@kyren/db/drizzle";
import { db } from "@kyren/db";
import { automations, workLinks } from "@kyren/db/schema";
import { parseCsv } from "@kyren/audit";
import { escalateDueTasks } from "../src/server/automations/due-escalation";

import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

describe("tasks wave 1 security & data integrity", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Awaited<ReturnType<World["caller"]>>;
  let member: Awaited<ReturnType<World["caller"]>>;
  let openProj: Awaited<ReturnType<World["project"]>>;
  let privateProj: Awaited<ReturnType<World["project"]>>;

  beforeAll(async () => {
    org = await world.org("Wave1");
    const o = await world.userIn(org, "owner", "W1 Owner");
    const m = await world.userIn(org, "member", "W1 Member");

    owner = await world.caller(o.user, org);
    member = await world.caller(m.user, org);

    openProj = await world.project(org, { taskKeyPrefix: "WOP" });
    privateProj = await world.project(org, {
      taskKeyPrefix: "WPR",
      visibility: "private",
    });
  });

  it("denies org-wide shared taskView creation to non-admins", async () => {
    await expect(
      member.taskView.create({
        name: "Spam",
        shared: true,
        config: {
          search: "",
          status: "all",
          priority: "all",
          assignee: "all",
          team: "all",
          group: "state",
          sort: "due",
          view: "list",
        },
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("seedPresets is idempotent without crashing auditGuard", async () => {
    const first = await owner.automation.seedPresets();
    expect(first.count).toBeGreaterThan(0);

    const second = await owner.automation.seedPresets();
    expect(second.count).toBe(0);
  });

  it("due-escalation never downgrades task priority", async () => {
    const dueSoon = new Date(Date.now() + 2 * 3_600_000);
    const task = await world.task(org, openProj, {
      taskNumber: 1,
      name: "High task",
      priority: "high",
      dueAt: dueSoon,
    });

    await db.insert(automations).values({
      organizationId: org.id,
      projectId: openProj.id,
      name: "Med escalation",
      enabled: true,
      triggerEvent: "task.due_date_approaching",
      triggerConfig: { withinHours: 24 },
      actionType: "set_priority",
      actionConfig: { priority: "medium" },
    });

    const changed = await escalateDueTasks(db as never, {
      organizationId: org.id,
      projectIds: [openProj.id],
    });
    expect(changed).toEqual([]);

    const fetched = await owner.task.getTaskByKey({ key: task.key });
    expect(fetched?.priority).toBe("high");
  });

  it("blocksReach ignores soft-deleted intermediate tasks", async () => {
    const a = await world.task(org, openProj, { taskNumber: 10, name: "A" });
    const b = await world.task(org, openProj, { taskNumber: 11, name: "B" });
    const c = await world.task(org, openProj, { taskNumber: 12, name: "C" });

    await owner.link.addFromTask({
      taskKey: a.key,
      target: { type: "task", key: b.key },
      kind: "blocks",
    });
    await owner.link.addFromTask({
      taskKey: b.key,
      target: { type: "task", key: c.key },
      kind: "blocks",
    });

    await owner.task.deleteTaskByKey({ key: b.key });

    await expect(
      owner.link.addFromTask({
        taskKey: c.key,
        target: { type: "task", key: a.key },
        kind: "blocks",
      }),
    ).resolves.toMatchObject({ created: true });
  });

  it("syncMentions does not link private-project tasks from public task comments", async () => {
    const secret = await world.task(org, privateProj, {
      taskNumber: 1,
      name: "Secret",
    });
    const pub = await world.task(org, openProj, {
      taskNumber: 20,
      name: "Public",
    });

    await member.comment.createTaskComment({
      taskKey: pub.key,
      body: `Checking ${secret.key}`,
    });

    const links = await db
      .select({ id: workLinks.id })
      .from(workLinks)
      .where(
        and(
          eq(workLinks.organizationId, org.id),
          eq(workLinks.targetId, secret.id),
          eq(workLinks.kind, "mentions"),
        ),
      );
    expect(links).toEqual([]);
  });

  it("whiteboard.get redacts private-project task cards", async () => {
    const secret = await world.task(org, privateProj, {
      taskNumber: 2,
      name: "Classified roadmap item",
    });
    const board = await owner.whiteboard.create({ title: "Org Board" });
    await owner.whiteboard.save({
      id: board.id,
      elements: [
        {
          id: "card-1",
          type: "task",
          x: 0,
          y: 0,
          w: 200,
          h: 80,
          taskKey: secret.key,
          taskTitle: secret.name,
          taskStatus: "todo",
        },
      ],
    });

    const asMember = await member.whiteboard.get({ id: board.id });
    expect(asMember.elements[0]).toMatchObject({
      taskKey: "PRIVATE",
      taskTitle: "Private task",
    });
  });

  it("goals.saveKeyResult preserves omitted fields and rejects linking to metric KRs", async () => {
    const obj = await owner.goals.saveObjective({
      title: "Obj 1",
      status: "active",
    });
    const kr = await owner.goals.saveKeyResult({
      objectiveId: obj.id,
      title: "KR 1",
      kind: "metric",
      startValue: 10,
      targetValue: 50,
      currentValue: 25,
    });

    const updated = await owner.goals.saveKeyResult({
      id: kr.id,
      objectiveId: obj.id,
      title: "KR 1 Renamed",
      kind: "metric",
    });
    expect(updated.startValue).toBe(10);
    expect(updated.targetValue).toBe(50);
    expect(updated.currentValue).toBe(25);

    const t = await world.task(org, openProj, { taskNumber: 30, name: "T30" });
    await expect(
      owner.goals.linkTasks({ keyResultId: kr.id, keys: [t.key] }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("sprint.list works on archived projects and sprint.assign protects completed sprints", async () => {
    const arch = await world.project(org, { taskKeyPrefix: "WAR" });
    const sp = await owner.sprint.create({
      projectId: arch.id,
      name: "S1",
      startsOn: "2026-01-01",
      endsOn: "2026-01-14",
    });
    const t = await world.task(org, arch, { taskNumber: 1, name: "Done task" });
    await owner.task.updateTaskByKey({ key: t.key, status: "done" });
    await owner.sprint.assign({
      projectId: arch.id,
      sprintId: sp.id,
      keys: [t.key],
    });
    await owner.sprint.start({ projectId: arch.id, id: sp.id });
    await owner.sprint.complete({
      projectId: arch.id,
      id: sp.id,
      unfinished: "backlog",
    });

    await expect(
      owner.sprint.assign({
        projectId: arch.id,
        sprintId: null,
        keys: [t.key],
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await owner.project.archiveProject({ slug: arch.slug });
    await expect(
      owner.sprint.list({ projectId: arch.id }),
    ).resolves.toHaveLength(1);
  });

  it("parseCsv does not corrupt rows on unquoted mid-cell quotes", () => {
    const rows = parseCsv(
      'Name,Status\nFix 12" monitor,todo\nNext task,done\n',
    );
    expect(rows).toEqual([
      ["Name", "Status"],
      ['Fix 12" monitor', "todo"],
      ["Next task", "done"],
    ]);
  });
});
