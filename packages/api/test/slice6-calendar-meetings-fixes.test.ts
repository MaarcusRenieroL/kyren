import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { and, eq } from "@kyren/db/drizzle";
import {
  activityEvents,
  calendarEvents,
  meetings,
  tasks,
} from "@kyren/db/schema";

import { actionItemsOf } from "../src/server/meeting-actions";
import { mailMeeting, setMeetingMailer } from "../src/server/meeting-mail";
import { sendDueMeetingRemindersLazily } from "../src/server/meeting-reminders";
import { calendarBase as base } from "./helpers/calendar-helpers";
import { World } from "./helpers";

const world = new World();

afterAll(() => {
  setMeetingMailer(null);
  return world.cleanup();
});

type Caller = Awaited<ReturnType<World["caller"]>>;

describe("slice 6: calendar fixes (#233–#237) and permissions", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Caller;
  let member: Caller;
  let outsider: Caller;

  beforeAll(async () => {
    org = await world.org("Slice6 Calendar");
    const o = await world.userIn(org, "owner", "Cal Owner");
    const m = await world.userIn(org, "member", "Cal Member");
    const out = await world.userIn(org, "member", "Cal Outsider");
    owner = await world.caller(o.user, org);
    member = await world.caller(m.user, org);
    outsider = await world.caller(out.user, org);
  });

  it("#233 preserves local wall-clock end times across DST transitions", async () => {
    // America/New_York springs forward on 2026-03-08 at 02:00 (EST -5 -> EDT -4).
    const { id } = await owner.calendar.create({
      ...base,
      title: "Morning standup",
      startsAt: new Date("2026-03-07T14:00:00Z"), // 09:00 EST
      endsAt: new Date("2026-03-07T15:00:00Z"), // 10:00 EST
      repeat: "daily",
      repeatUntil: "2026-03-09",
      timeZone: "America/New_York",
    });

    const list = (
      await owner.calendar.list({
        from: new Date("2026-03-07T00:00:00Z"),
        to: new Date("2026-03-10T00:00:00Z"),
      })
    ).filter((e) => e.id === id);

    expect(list.map((e) => [e.startsAt, e.endsAt])).toEqual([
      ["2026-03-07T14:00:00.000Z", "2026-03-07T15:00:00.000Z"],
      ["2026-03-08T13:00:00.000Z", "2026-03-08T14:00:00.000Z"],
      ["2026-03-09T13:00:00.000Z", "2026-03-09T14:00:00.000Z"],
    ]);
  });

  it("#234 splitSeries rejects startsAt before split day and clears skipped when repeat is null", async () => {
    const { id } = await owner.calendar.create({
      ...base,
      title: "Weekly sync",
      startsAt: new Date("2032-04-05T10:00:00Z"),
      endsAt: new Date("2032-04-05T10:30:00Z"),
      repeat: "weekly",
      repeatUntil: null,
      timeZone: "UTC",
    });

    await owner.calendar.skipOccurrence({
      id,
      startsAt: new Date("2032-04-19T10:00:00Z"),
    });

    // Rejects startsAt before the occurrence day (2032-04-12).
    await expect(
      owner.calendar.splitSeries({
        id,
        startsAt: new Date("2032-04-12T10:00:00Z"),
        data: {
          ...base,
          title: "Overlapping",
          startsAt: new Date("2032-04-11T10:00:00Z"),
          endsAt: new Date("2032-04-11T10:30:00Z"),
          repeat: "weekly",
          repeatUntil: null,
        },
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // When repeat is null, skipped is not copied onto the non-repeating event.
    const split = await owner.calendar.splitSeries({
      id,
      startsAt: new Date("2032-04-12T10:00:00Z"),
      data: {
        ...base,
        title: "One-off finale",
        startsAt: new Date("2032-04-12T11:00:00Z"),
        endsAt: new Date("2032-04-12T11:30:00Z"),
        repeat: null,
        repeatUntil: null,
      },
    });

    const [createdRow] = await db
      .select({ skipped: calendarEvents.skipped })
      .from(calendarEvents)
      .where(eq(calendarEvents.id, split.id));

    expect(createdRow?.skipped).toEqual([]);
  });

  it("#235 prunes/clears stale skipped dates on calendar.update", async () => {
    const { id } = await owner.calendar.create({
      ...base,
      title: "Prune skips",
      startsAt: new Date("2032-05-01T09:00:00Z"),
      endsAt: new Date("2032-05-01T10:00:00Z"),
      repeat: "daily",
      repeatUntil: null,
      timeZone: "UTC",
    });

    await owner.calendar.skipOccurrence({
      id,
      startsAt: new Date("2032-05-02T09:00:00Z"),
    });
    await owner.calendar.skipOccurrence({
      id,
      startsAt: new Date("2032-05-06T09:00:00Z"),
    });

    // Moving startsAt forward prunes skips before the new start day.
    await owner.calendar.update({
      id,
      data: {
        ...base,
        title: "Prune skips",
        startsAt: new Date("2032-05-04T09:00:00Z"),
        endsAt: new Date("2032-05-04T10:00:00Z"),
        repeat: "daily",
        repeatUntil: null,
      },
    });

    const [afterMove] = await db
      .select({ skipped: calendarEvents.skipped })
      .from(calendarEvents)
      .where(eq(calendarEvents.id, id));
    expect(afterMove?.skipped).toEqual(["2032-05-06"]);

    // Changing repeat cadence clears skipped completely.
    await owner.calendar.update({
      id,
      data: {
        ...base,
        title: "Prune skips",
        startsAt: new Date("2032-05-04T09:00:00Z"),
        endsAt: new Date("2032-05-04T10:00:00Z"),
        repeat: "weekly",
        repeatUntil: null,
      },
    });

    const [afterCadence] = await db
      .select({ skipped: calendarEvents.skipped })
      .from(calendarEvents)
      .where(eq(calendarEvents.id, id));
    expect(afterCadence?.skipped).toEqual([]);
  });

  it("#236 endSeries deletes dead row when earlier occurrences were all skipped", async () => {
    const { id } = await owner.calendar.create({
      ...base,
      title: "Skip then end",
      startsAt: new Date("2032-06-01T09:00:00Z"),
      endsAt: new Date("2032-06-01T10:00:00Z"),
      repeat: "daily",
      repeatUntil: null,
      timeZone: "UTC",
    });

    await owner.calendar.skipOccurrence({
      id,
      startsAt: new Date("2032-06-01T09:00:00Z"),
    });
    await owner.calendar.skipOccurrence({
      id,
      startsAt: new Date("2032-06-02T09:00:00Z"),
    });

    await owner.calendar.endSeries({
      id,
      startsAt: new Date("2032-06-03T09:00:00Z"),
    });

    const remaining = await db
      .select({ id: calendarEvents.id })
      .from(calendarEvents)
      .where(eq(calendarEvents.id, id));
    expect(remaining).toEqual([]);
  });

  it("#237 includes zero-minute events at 00:00 without leaking previous-day events ending at 00:00", async () => {
    const singleZero = await owner.calendar.create({
      ...base,
      title: "Midnight milestone",
      startsAt: new Date("2032-07-10T00:00:00Z"),
      endsAt: new Date("2032-07-10T00:00:00Z"),
      repeat: null,
      repeatUntil: null,
      timeZone: "UTC",
    });
    const repeatZero = await owner.calendar.create({
      ...base,
      title: "Repeating midnight",
      startsAt: new Date("2032-07-09T00:00:00Z"),
      endsAt: new Date("2032-07-09T00:00:00Z"),
      repeat: "daily",
      repeatUntil: "2032-07-11",
      timeZone: "UTC",
    });
    const endsAtMidnight = await owner.calendar.create({
      ...base,
      title: "Late shift",
      startsAt: new Date("2032-07-09T23:00:00Z"),
      endsAt: new Date("2032-07-10T00:00:00Z"),
      repeat: null,
      repeatUntil: null,
      timeZone: "UTC",
    });

    const list = await owner.calendar.list({
      from: new Date("2032-07-10T00:00:00Z"),
      to: new Date("2032-07-11T00:00:00Z"),
    });
    const ids = list.map((e) => e.id);

    expect(ids).toContain(singleZero.id);
    expect(ids).toContain(repeatZero.id);
    expect(ids).not.toContain(endsAtMidnight.id);
  });

  it("enforces calendar permission denials for non-owners", async () => {
    const { id } = await owner.calendar.create({
      ...base,
      title: "Owner event",
      startsAt: new Date("2032-08-01T10:00:00Z"),
      endsAt: new Date("2032-08-01T11:00:00Z"),
      repeat: "daily",
      repeatUntil: null,
      timeZone: "UTC",
    });

    await expect(
      outsider.calendar.update({
        id,
        data: {
          ...base,
          title: "Hijack",
          startsAt: new Date("2032-08-01T10:00:00Z"),
          endsAt: new Date("2032-08-01T11:00:00Z"),
          repeat: "daily",
          repeatUntil: null,
        },
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(member.calendar.remove({ id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("slice 6: meeting fixes (#249–#255) and permissions", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Caller;
  let guest: Caller;
  let outsider: Caller;
  let projectId: string;

  beforeAll(async () => {
    org = await world.org("Slice6 Meetings");
    const o = await world.userIn(org, "owner", "Meet Owner");
    const g = await world.userIn(org, "member", "Meet Guest");
    const out = await world.userIn(org, "member", "Meet Outsider");
    const project = await world.project(org, { taskKeyPrefix: "S6M" });

    owner = await world.caller(o.user, org);
    guest = await world.caller(g.user, org);
    outsider = await world.caller(out.user, org);
    projectId = project.id;
  });

  it("#249 sendDueMeetingRemindersLazily accepts organizationId", async () => {
    // In VITEST mode it returns immediately, verifying the org-scoped signature.
    await expect(
      sendDueMeetingRemindersLazily(db, org.id),
    ).resolves.toBeUndefined();
  });

  it("#250 mailMeeting sends in parallel and tolerates individual failures", async () => {
    const g2 = await world.userIn(org, "member", "Guest Two");
    const g3 = await world.userIn(org, "member", "Guest Three");
    const delivered: string[] = [];

    setMeetingMailer(async (mail) => {
      if (mail.to === g2.user.email) {
        throw new Error("mailbox full");
      }
      delivered.push(mail.to);
    });

    const { id } = await owner.meeting.create({
      title: "Parallel mail",
      startsAt: new Date(Date.now() + 3_600_000),
      durationMinutes: 30,
      attendeeUserIds: [g2.user.id, g3.user.id],
    });

    const [row] = await db.select().from(meetings).where(eq(meetings.id, id));
    delivered.length = 0;

    const sentCount = await mailMeeting(db, row!, "reminder");
    expect(sentCount).toBe(1);
    expect(delivered).toEqual([g3.user.email]);
    setMeetingMailer(null);
  });

  it("#251–#253 enforces respond/cancel/summarize guards on canceled meetings and organizer RSVP", async () => {
    const g = await world.userIn(org, "member", "RSVP Guest");
    const guestCaller = await world.caller(g.user, org);

    const { id } = await owner.meeting.create({
      title: "Guardrails",
      startsAt: new Date(Date.now() + 3_600_000),
      durationMinutes: 30,
      attendeeUserIds: [g.user.id],
    });

    // #251: Organizer cannot RSVP "no".
    await expect(
      owner.meeting.respond({ id, response: "no" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // Non-organizer cannot cancel (permission denial).
    await expect(guestCaller.meeting.cancel({ id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // Outsider cannot see or cancel.
    await expect(outsider.meeting.cancel({ id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    // Cancel succeeds once.
    await owner.meeting.cancel({ id });

    // #252: Second cancel is rejected without duplicate audit logs.
    await expect(owner.meeting.cancel({ id })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    const cancelLogs = await db
      .select({ id: activityEvents.id })
      .from(activityEvents)
      .where(
        and(
          eq(activityEvents.organizationId, org.id),
          eq(activityEvents.action, "meeting.canceled"),
          eq(activityEvents.targetId, id),
        ),
      );
    expect(cancelLogs).toHaveLength(1);

    // #251: Respond on canceled meeting is rejected.
    await expect(
      guestCaller.meeting.respond({ id, response: "yes" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // #253: Summarize on canceled meeting is rejected.
    await expect(owner.meeting.summarize({ id })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("#254 meeting.createTasks prevents duplicate task creation on retry", async () => {
    const { id } = await owner.meeting.create({
      title: "Idempotent tasks",
      startsAt: new Date(Date.now() + 3_600_000),
      durationMinutes: 30,
      attendeeUserIds: [],
    });

    const first = await owner.meeting.createTasks({
      id,
      projectId,
      titles: ["Follow up", "Send deck"],
    });
    const second = await owner.meeting.createTasks({
      id,
      projectId,
      titles: ["Follow up", "Send deck"],
    });

    expect(first.keys).toEqual(second.keys);

    const created = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(
          eq(tasks.projectId, projectId),
          eq(tasks.description, 'From the meeting "Idempotent tasks".'),
        ),
      );
    expect(created).toHaveLength(2);
  });

  it("#255 actionItemsOf supports markdown headings and numbered lists", () => {
    const summary = [
      "Summary here.",
      "",
      "## Action items:",
      "1. Draft the proposal",
      "2) Share with design",
      "- Book room",
      "",
      "## Next steps:",
      "1. Ignore this",
    ].join("\n");

    expect(actionItemsOf(summary)).toEqual([
      "Draft the proposal",
      "Share with design",
      "Book room",
    ]);
  });

  it("denies meeting.createTasks to outsider", async () => {
    const { id } = await owner.meeting.create({
      title: "Private meeting",
      startsAt: new Date(Date.now() + 3_600_000),
      durationMinutes: 30,
      attendeeUserIds: [],
    });

    await expect(
      outsider.meeting.createTasks({
        id,
        projectId,
        titles: ["Sneaky"],
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
