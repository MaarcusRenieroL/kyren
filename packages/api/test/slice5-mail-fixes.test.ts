import { randomUUID } from "node:crypto";

import { db } from "@kyren/db";
import { and, eq } from "@kyren/db/drizzle";
import { mailMessages, mailRecipients } from "@kyren/db/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

describe("slice5 mail fixes", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let alice: Awaited<ReturnType<World["caller"]>>;
  let bob: Awaited<ReturnType<World["caller"]>>;
  let carol: Awaited<ReturnType<World["caller"]>>;
  let outsider: Awaited<ReturnType<World["caller"]>>;
  let aliceMemberId: string;
  let bobMemberId: string;
  let carolMemberId: string;
  let carolUser: Awaited<ReturnType<World["userIn"]>>["user"];

  beforeAll(async () => {
    org = await world.org("Slice5 Mail");
    const other = await world.org("Slice5 Mail Other");
    const a = await world.userIn(org, "owner", "Alice");
    const b = await world.userIn(org, "member", "Bob");
    const c = await world.userIn(org, "member", "Carol");
    const o = await world.userIn(other, "owner", "Olga");

    alice = await world.caller(a.user, org);
    bob = await world.caller(b.user, org);
    carol = await world.caller(c.user, org);
    outsider = await world.caller(o.user, other);

    aliceMemberId = a.member.id;
    bobMemberId = b.member.id;
    carolMemberId = c.member.id;
    carolUser = c.user;
  });

  it("#210 includes trashed drafts in trash instead of vanishing from both drafts and trash", async () => {
    const { id: draftId } = await alice.mail.saveDraft({
      to: [bobMemberId],
      cc: [],
      subject: "Trashed Draft",
      body: "Draft body",
    });

    const beforeTrashDrafts = await alice.mail.list({ folder: "drafts" });
    expect(beforeTrashDrafts.items.some((item) => item.id === draftId)).toBe(
      true,
    );

    await alice.mail.update({ ids: [draftId], trashed: true });

    const afterTrashDrafts = await alice.mail.list({ folder: "drafts" });
    expect(afterTrashDrafts.items.some((item) => item.id === draftId)).toBe(
      false,
    );

    const trash = await alice.mail.list({ folder: "trash" });
    const trashedDraft = trash.items.find((item) => item.id === draftId);
    expect(trashedDraft).toBeDefined();
    expect(trashedDraft?.draft).toBe(true);

    // Restoring returns it to drafts
    await alice.mail.update({ ids: [draftId], trashed: false });
    const restoredDrafts = await alice.mail.list({ folder: "drafts" });
    expect(restoredDrafts.items.some((item) => item.id === draftId)).toBe(true);

    // Clean up
    await alice.mail.purge({ ids: [draftId] });
  });

  it("#211 paginates with timestamptz cursor without skipping or repeating messages", async () => {
    const base = Date.now();
    const insertedIds: string[] = [];

    for (let i = 0; i < 60; i += 1) {
      const id = randomUUID();
      insertedIds.push(id);
      const at = new Date(base - i * 1000);
      await db.insert(mailMessages).values({
        id,
        organizationId: org.id,
        senderMemberId: aliceMemberId,
        threadId: id,
        subject: `Cursor Msg ${i}`,
        body: "Pagination check",
        sentAt: at,
      });
      await db.insert(mailRecipients).values({
        messageId: id,
        memberId: bobMemberId,
        kind: "to",
      });
    }

    const page1 = await bob.mail.list({ folder: "inbox" });
    expect(page1.items).toHaveLength(50);
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await bob.mail.list({
      folder: "inbox",
      cursor: page1.nextCursor!,
    });
    expect(page2.items.length).toBeGreaterThanOrEqual(10);

    const p1Ids = new Set(page1.items.map((item) => item.id));
    for (const item of page2.items) {
      expect(p1Ids.has(item.id)).toBe(false);
    }

    // Clean up inserted messages
    for (const id of insertedIds) {
      await db.delete(mailMessages).where(eq(mailMessages.id, id));
    }
  });

  it("#212 deduplicates duplicate member IDs in to and cc without unique constraint error", async () => {
    const { id } = await alice.mail.send({
      to: [bobMemberId, bobMemberId],
      cc: [bobMemberId, carolMemberId, carolMemberId],
      subject: "Deduped recipients",
      body: "Testing deduplication",
    });

    const rows = await db
      .select()
      .from(mailRecipients)
      .where(eq(mailRecipients.messageId, id));

    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.memberId === bobMemberId)?.kind).toBe("to");
    expect(rows.find((r) => r.memberId === carolMemberId)?.kind).toBe("cc");
  });

  it("#213 excludes trashed replies from normal thread view and preserves unread state on trashed messages", async () => {
    const { id: rootId } = await alice.mail.send({
      to: [bobMemberId],
      cc: [],
      subject: "Thread Root",
      body: "First message",
    });
    const { id: replyId } = await alice.mail.send({
      to: [bobMemberId],
      cc: [],
      subject: "Re: Thread Root",
      body: "Trashed reply",
      replyToId: rootId,
    });

    // Bob trashes the reply while it is still unread
    await bob.mail.update({ ids: [replyId], trashed: true });

    // Opening the root message from inbox should exclude the trashed reply
    const normalThread = await bob.mail.get({ id: rootId });
    expect(normalThread.messages.map((m) => m.id)).toEqual([rootId]);

    // The trashed reply's readAt should still be null
    const [replyRecBefore] = await db
      .select()
      .from(mailRecipients)
      .where(
        and(
          eq(mailRecipients.messageId, replyId),
          eq(mailRecipients.memberId, bobMemberId),
        ),
      );
    expect(replyRecBefore?.readAt).toBeNull();

    // Viewing the trashed reply directly returns it, but does NOT clear its unread state
    const trashView = await bob.mail.get({ id: replyId });
    expect(trashView.messages.some((m) => m.id === replyId)).toBe(true);

    const [replyRecAfter] = await db
      .select()
      .from(mailRecipients)
      .where(
        and(
          eq(mailRecipients.messageId, replyId),
          eq(mailRecipients.memberId, bobMemberId),
        ),
      );
    expect(replyRecAfter?.readAt).toBeNull();
  });

  it("enforces mail.view and mail.send permission denials and org isolation", async () => {
    const { id: msgId } = await alice.mail.send({
      to: [carolMemberId],
      cc: [],
      subject: "Perm Check",
      body: "Secret",
    });

    await expect(outsider.mail.get({ id: msgId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    await world.override(org, carolUser, "mail.send", "deny");
    await expect(
      carol.mail.saveDraft({
        to: [bobMemberId],
        cc: [],
        subject: "Denied",
        body: "Nope",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      carol.mail.send({
        to: [bobMemberId],
        cc: [],
        subject: "Denied",
        body: "Nope",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await world.override(org, carolUser, "mail.view", "deny");
    const carolNoView = await world.caller(carolUser, org);
    await expect(
      carolNoView.mail.list({ folder: "inbox" }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(carolNoView.mail.get({ id: msgId })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(carolNoView.mail.unread()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(carolNoView.mail.people()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      carolNoView.mail.update({ ids: [msgId], read: true }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      carolNoView.mail.purge({ ids: [msgId] }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
