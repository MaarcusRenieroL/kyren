import { TRPCError } from "@trpc/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { meta, safeImageUrl } from "../src/server/chat-unfurl";
import { World, type TestOrg } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

type Caller = Awaited<ReturnType<World["caller"]>>;

describe("slice 5 chat fixes", () => {
  let org: TestOrg;
  let otherOrg: TestOrg;
  let owner: Caller;
  let arjun: Caller;
  let outsider: Caller;
  let foreignOwner: Caller;
  let ownerId: string;
  let arjunId: string;

  beforeAll(async () => {
    org = await world.org("Slice5Chat");
    otherOrg = await world.org("Slice5Other");

    const o = await world.userIn(org, "owner", "Priya Raman");
    const a = await world.userIn(org, "member", "Arjun Mehta");
    const u = await world.userIn(org, "member", "Meera Iyer");
    const f = await world.userIn(otherOrg, "owner", "Foreign Owner");

    owner = await world.caller(o.user, org);
    arjun = await world.caller(a.user, org);
    outsider = await world.caller(u.user, org);
    foreignOwner = await world.caller(f.user, otherOrg);
    ownerId = o.member.id;
    arjunId = a.member.id;
  });

  it("#191/#193/#194/#208: archived channels reject remove, member mutations, update, and typing", async () => {
    const ch = await owner.chat.create({
      name: "archive-guard",
      memberIds: [arjunId],
    });
    const msg = await arjun.chat.send({
      channelId: ch.id,
      body: "Before archive",
    });

    await owner.chat.archive({ channelId: ch.id, archived: true });

    await expect(
      arjun.chat.remove({ messageId: msg.id }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      owner.chat.remove({ messageId: msg.id }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      owner.chat.addMembers({ channelId: ch.id, memberIds: [ownerId] }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      owner.chat.removeMember({ channelId: ch.id, memberId: arjunId }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      owner.chat.setRole({
        channelId: ch.id,
        memberId: arjunId,
        role: "admin",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      owner.chat.update({ channelId: ch.id, topic: "Nope" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(arjun.chat.typing({ channelId: ch.id })).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );
  });

  it("#191/#195: private channel remove & markRead deny non-members and foreign orgs", async () => {
    const priv = await owner.chat.create({
      name: "private-guard",
      visibility: "private",
      memberIds: [arjunId],
    });
    const msg = await arjun.chat.send({
      channelId: priv.id,
      body: "Secret note",
    });

    await expect(
      outsider.chat.remove({ messageId: msg.id }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      outsider.chat.markRead({ channelId: priv.id }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      foreignOwner.chat.markRead({ channelId: priv.id }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("#192: send, schedule, and createPoll reject soft-deleted parent messages", async () => {
    const ch = await owner.chat.create({ name: "deleted-parent-guard" });
    const parent = await owner.chat.send({
      channelId: ch.id,
      body: "Parent to delete",
    });

    await owner.chat.remove({ messageId: parent.id });

    await expect(
      owner.chat.send({
        channelId: ch.id,
        parentId: parent.id,
        body: "Reply to deleted",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      owner.chat.schedule({
        channelId: ch.id,
        parentId: parent.id,
        body: "Scheduled reply",
        sendAt: new Date(Date.now() + 120_000),
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      owner.chat.createPoll({
        channelId: ch.id,
        parentId: parent.id,
        question: "Poll in deleted?",
        options: ["Yes", "No"],
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("#196/#197: aroundId computes accurate hasMore, after paginates forward, and thread rejects reply IDs", async () => {
    const ch = await owner.chat.create({ name: "pagination-check" });
    const m1 = await owner.chat.send({ channelId: ch.id, body: "msg 1" });
    const m2 = await owner.chat.send({ channelId: ch.id, body: "msg 2" });
    const m3 = await owner.chat.send({ channelId: ch.id, body: "msg 3" });
    const reply = await owner.chat.send({
      channelId: ch.id,
      parentId: m1.id,
      body: "reply 1",
    });

    const around = await owner.chat.messages({
      channelId: ch.id,
      aroundId: m2.id,
    });

    expect(around.hasMore).toBe(false);
    expect(around.messages.map((m) => m.id)).toEqual([m1.id, m2.id, m3.id]);

    const forward = await owner.chat.messages({
      channelId: ch.id,
      after: m1.createdAt,
    });

    expect(forward.messages.map((m) => m.id)).toEqual([m2.id, m3.id]);
    expect(forward.hasMore).toBe(false);

    await expect(
      owner.chat.thread({ messageId: reply.id }),
    ).rejects.toBeInstanceOf(TRPCError);
  });

  it("#198/#199: votePoll, closePoll, and unfurl reject soft-deleted poll/message", async () => {
    const ch = await owner.chat.create({ name: "poll-delete-guard" });
    const { messageId } = await owner.chat.createPoll({
      channelId: ch.id,
      question: "Lunch?",
      options: ["Tacos", "Ramen"],
    });
    const page = await owner.chat.messages({ channelId: ch.id });
    const pollId = page.messages.find((m) => m.id === messageId)!.poll!.id;

    await owner.chat.remove({ messageId });

    await expect(
      owner.chat.votePoll({ pollId, optionIndex: 0 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(owner.chat.closePoll({ pollId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await owner.chat.unfurl({ messageId })).toEqual({ fetched: 0 });
  });

  it("#200/#201: meta() matches reversed attribute order and safeImageUrl() blocks javascript:/data:", () => {
    const html =
      '<html><head><meta content="Reversed Title" property="og:title"><meta content="Desc" name="description"></head></html>';

    expect(meta(html, "og:title")).toBe("Reversed Title");
    expect(meta(html, "description")).toBe("Desc");
    expect(
      safeImageUrl("javascript:alert(1)", "https://example.com"),
    ).toBeNull();
    expect(
      safeImageUrl(
        "data:text/html,<script>alert(1)</script>",
        "https://example.com",
      ),
    ).toBeNull();
    expect(safeImageUrl("/img/card.png", "https://example.com/post")).toBe(
      "https://example.com/img/card.png",
    );
  });

  it("#202/#203/#204/#207/#208: sidebar, catchUp, threadFollowing, and markUnread", async () => {
    // User with no channels gets dnd in sidebar early return
    const emptySidebar = await outsider.chat.sidebar();
    expect(emptySidebar.dnd).toBe(false);

    const ch = await owner.chat.create({
      name: "threads-and-catchup",
      memberIds: [arjunId],
    });
    const parent = await owner.chat.send({
      channelId: ch.id,
      body: "Root post",
    });

    // #207: default threadFollowing is false when no row exists
    expect(await arjun.chat.threadFollowing({ parentId: parent.id })).toEqual({
      following: false,
    });

    // Follow thread and add unread reply
    await arjun.chat.followThread({ parentId: parent.id, following: true });
    const reply = await owner.chat.send({
      channelId: ch.id,
      parentId: parent.id,
      body: "Thread reply",
    });

    // #208: markUnread rejects thread replies and deleted messages
    await expect(
      arjun.chat.markUnread({ channelId: ch.id, messageId: reply.id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // #204: catchUp excludes thread replies (only 1 top-level message)
    const catchUp = await arjun.chat.catchUp();
    const entry = catchUp.find((c) => c.channelId === ch.id);
    expect(entry?.count).toBe(1);

    // #202: soft-deleting parent excludes it from threadsUnread
    expect(
      (await arjun.chat.sidebar()).extras.threadsUnread,
    ).toBeGreaterThanOrEqual(1);
    await owner.chat.remove({ messageId: parent.id });
    const afterDelete = (await arjun.chat.sidebar()).extras.threadsUnread;
    expect(afterDelete).toBe(0);

    // #203: DM unread does not inflate mentions count
    const dm = await owner.chat.openDm({ memberIds: [arjunId] });
    await owner.chat.send({ channelId: dm.id, body: "Ping in DM" });
    const arjunSidebar = await arjun.chat.sidebar();
    const dmRow = arjunSidebar.channels.find((c) => c.id === dm.id);
    expect(dmRow?.unread).toBe(1);
    expect(dmRow?.mentions).toBe(0);
  });

  it("#209: draftList and scheduledList filter out private channels the user was removed from", async () => {
    const priv = await owner.chat.create({
      name: "secret-drafts",
      visibility: "private",
      memberIds: [arjunId],
    });

    await arjun.chat.draftSet({
      channelId: priv.id,
      scope: priv.id,
      body: "Secret draft",
    });
    await arjun.chat.schedule({
      channelId: priv.id,
      body: "Secret scheduled",
      sendAt: new Date(Date.now() + 120_000),
    });

    expect(
      (await arjun.chat.draftList()).some((d) => d.channelId === priv.id),
    ).toBe(true);
    expect(
      (await arjun.chat.scheduledList()).some((s) => s.channelId === priv.id),
    ).toBe(true);

    await owner.chat.removeMember({ channelId: priv.id, memberId: arjunId });

    expect(
      (await arjun.chat.draftList()).some((d) => d.channelId === priv.id),
    ).toBe(false);
    expect(
      (await arjun.chat.scheduledList()).some((s) => s.channelId === priv.id),
    ).toBe(false);
  });

  it("#214: statusSet preserves active custom status when updating DND alone", async () => {
    await owner.chat.statusSet({
      emoji: "🚀",
      text: "Shipping",
      clearInMinutes: null,
      dndMinutes: null,
    });

    await owner.chat.statusSet({
      dndMinutes: 30,
    });

    const status = await owner.chat.statusGet();
    expect(status.emoji).toBe("🚀");
    expect(status.text).toBe("Shipping");
    expect(status.dndUntil).not.toBeNull();
  });
});
