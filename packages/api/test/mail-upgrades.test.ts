import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import { mailInboxes, mailMessages } from "@kyren/db/schema";
import {
  deliverDueScheduledMail,
  receiveOrgMail,
  setOrgMailer,
} from "../src/server";
import { World } from "./helpers";

const world = new World();

afterAll(() => {
  setOrgMailer(null);
  return world.cleanup();
});

type Caller = Awaited<ReturnType<World["caller"]>>;

describe("mail upgrades", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let ana: Caller;
  let ben: Caller;
  let cal: Caller;
  let benMemberId: string;
  let calMemberId: string;

  beforeAll(async () => {
    org = await world.org("Mail Upgrades");
    const a = await world.userIn(org, "owner", "Ana Mail");
    const b = await world.userIn(org, "member", "Ben Mail");
    const c = await world.userIn(org, "member", "Cal Mail");

    ana = await world.caller(a.user, org);
    ben = await world.caller(b.user, org);
    cal = await world.caller(c.user, org);
    benMemberId = b.member.id;
    calMemberId = c.member.id;
  });

  it("hides BCC recipients from non-senders while keeping them visible to the sender", async () => {
    const { id } = await ana.mail.send({
      to: [benMemberId],
      bcc: [calMemberId],
      externalBcc: ["secret@example.com"],
      subject: "Quarterly Review",
      body: "Confidential notes",
    });

    const senderView = await ana.mail.get({ id });
    expect(senderView.messages[0]?.bcc.map((p) => p.id)).toEqual([calMemberId]);
    expect(senderView.messages[0]?.externalBcc).toEqual(["secret@example.com"]);

    const recipientView = await ben.mail.get({ id });
    expect(recipientView.messages[0]?.bcc).toEqual([]);
    expect(recipientView.messages[0]?.externalBcc).toEqual([]);

    const bccInbox = await cal.mail.list({ folder: "inbox" });
    expect(bccInbox.items.some((item) => item.id === id)).toBe(true);
  });

  it("archives messages out of inbox and excludes them from unread count", async () => {
    const { id } = await ana.mail.send({
      to: [benMemberId],
      subject: "Archive me",
      body: "Hello archive",
    });

    const before = await ben.mail.unread();
    expect(before.count).toBeGreaterThanOrEqual(1);

    await ben.mail.update({ ids: [id], archived: true });

    const inbox = await ben.mail.list({ folder: "inbox" });
    expect(inbox.items.some((item) => item.id === id)).toBe(false);

    const archive = await ben.mail.list({ folder: "archive" });
    expect(archive.items.some((item) => item.id === id)).toBe(true);

    const after = await ben.mail.unread();
    expect(after.count).toBe(before.count - 1);
  });

  it("supports personal labels and emptying trash", async () => {
    const label = await ben.mail.createLabel({ name: "Urgent", color: "red" });
    const { id } = await ana.mail.send({
      to: [benMemberId],
      subject: "Labeled message",
      body: "Needs attention",
    });

    await ben.mail.toggleLabel({
      messageIds: [id],
      labelId: label.id,
      apply: true,
    });

    const filtered = await ben.mail.list({
      folder: "inbox",
      labelId: label.id,
    });
    expect(filtered.items.map((i) => i.id)).toEqual([id]);

    await ben.mail.update({ ids: [id], trashed: true });
    await ben.mail.emptyTrash();

    const trash = await ben.mail.list({ folder: "trash" });
    expect(trash.items).toEqual([]);

    await ben.mail.deleteLabel({ id: label.id });
  });

  it("delivers outbound external mail and receives inbound external replies", async () => {
    const sentPayloads: Array<{ to: string[]; subject: string }> = [];
    setOrgMailer(async (mail) => {
      sentPayloads.push({ to: mail.to, subject: mail.subject });
    });

    await ana.mail.send({
      externalTo: ["client@example.com"],
      subject: "Proposal",
      body: "Please see our proposal.",
    });

    expect(sentPayloads).toEqual([
      { to: ["client@example.com"], subject: "Proposal" },
    ]);

    const token = randomBytes(24).toString("hex");
    await db
      .insert(mailInboxes)
      .values({
        organizationId: org.id,
        token,
        enabled: true,
        defaultMemberId: benMemberId,
      })
      .onConflictDoUpdate({
        target: mailInboxes.organizationId,
        set: { token, enabled: true, defaultMemberId: benMemberId },
      });

    const inbound = await receiveOrgMail(
      db as unknown as Parameters<typeof receiveOrgMail>[0],
      token,
      {
        from: "Client <client@example.com>",
        subject: "Re: Proposal",
        text: "Looks great, let's proceed!",
        messageId: "<ext-msg-1@example.com>",
      },
    );

    expect(inbound.status).toBe("delivered");
    const benInbox = await ben.mail.list({ folder: "inbox" });
    expect(benInbox.items.some((item) => item.id === inbound.messageId)).toBe(
      true,
    );

    // Duplicate delivery is ignored.
    const dup = await receiveOrgMail(
      db as unknown as Parameters<typeof receiveOrgMail>[0],
      token,
      {
        from: "Client <client@example.com>",
        subject: "Re: Proposal",
        text: "Looks great, let's proceed!",
        messageId: "<ext-msg-1@example.com>",
      },
    );
    expect(dup.status).toBe("duplicate");
  });

  it("supports scheduled send, snoozed folder, templates, and vacation auto-responder", async () => {
    const tpl = await ana.mail.createTemplate({
      name: "Follow-up",
      subject: "Checking in",
      body: "Just following up!",
    });
    const listTpl = await ana.mail.listTemplates();
    expect(listTpl.some((t) => t.id === tpl.id)).toBe(true);

    // Schedule a message in the future -> lives in scheduled, not drafts.
    const future = new Date(Date.now() + 3_600_000);
    const { id: schedId } = await ana.mail.saveDraft({
      to: [benMemberId],
      subject: "Scheduled hello",
      body: "See you soon",
      scheduledFor: future,
    });

    const scheduledList = await ana.mail.list({ folder: "scheduled" });
    expect(scheduledList.items.some((i) => i.id === schedId)).toBe(true);
    const draftsList = await ana.mail.list({ folder: "drafts" });
    expect(draftsList.items.some((i) => i.id === schedId)).toBe(false);

    // Move scheduledFor into the past and run deliverDueScheduledMail.
    await db
      .update(mailMessages)
      .set({ scheduledFor: new Date(Date.now() - 1000) })
      .where(eq(mailMessages.id, schedId));

    const delivered = await deliverDueScheduledMail(
      db as unknown as Parameters<typeof deliverDueScheduledMail>[0],
      org.id,
    );
    expect(delivered).toBe(1);

    const benInbox = await ben.mail.list({ folder: "inbox" });
    expect(benInbox.items.some((i) => i.id === schedId)).toBe(true);

    // Snooze the message -> moves from inbox to snoozed.
    await ben.mail.update({
      ids: [schedId],
      snoozedUntil: new Date(Date.now() + 3_600_000),
    });
    const snoozedList = await ben.mail.list({ folder: "snoozed" });
    expect(snoozedList.items.some((i) => i.id === schedId)).toBe(true);

    // Vacation auto-responder replies once per thread without looping.
    await cal.mail.saveAutoResponder({
      enabled: true,
      subject: "OOO",
      body: "I am away until Monday.",
    });

    const { id: msgToCal } = await ana.mail.send({
      to: [calMemberId],
      subject: "Quick question",
      body: "Are you free?",
    });

    const anaInbox = await ana.mail.list({ folder: "inbox" });
    const oooReplies = anaInbox.items.filter((i) =>
      i.subject.includes("OOO: Quick question"),
    );
    expect(oooReplies).toHaveLength(1);

    // Replying again on the same thread does NOT trigger a second auto-reply.
    await ana.mail.send({
      to: [calMemberId],
      replyToId: msgToCal,
      subject: "Re: Quick question",
      body: "Ping again",
    });

    const anaInboxAfter = await ana.mail.list({ folder: "inbox" });
    expect(
      anaInboxAfter.items.filter((i) =>
        i.subject.includes("OOO: Quick question"),
      ),
    ).toHaveLength(1);

    await cal.mail.saveAutoResponder({
      enabled: false,
      subject: "OOO",
      body: "",
    });
    await ana.mail.deleteTemplate({ id: tpl.id });
  });
});
