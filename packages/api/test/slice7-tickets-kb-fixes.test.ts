import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import { ticketMessages, tickets } from "@kyren/db/schema";

import { publicArticles } from "../src/server/kb-public";
import { slaState } from "../src/server/sla";
import { receiveTicketMail } from "../src/server/ticket-inbound";
import { setTicketMailer, type TicketMail } from "../src/server/ticket-mail";
import { portalReply } from "../src/server/ticket-portal";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

type Caller = Awaited<ReturnType<World["caller"]>>;

const minute = 60_000;
const created = new Date("2027-01-01T09:00:00Z");
const at = (minutes: number) => new Date(created.getTime() + minutes * minute);
const policy = { firstResponseMinutes: 60, resolutionMinutes: 240 };

describe("slice 7: tickets & KB fixes", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Caller;
  let member: Caller;
  let inboxToken: string;
  let sent: TicketMail[] = [];

  beforeAll(async () => {
    org = await world.org("Slice7 Support");
    const o = await world.userIn(org, "owner", "Slice7 Owner");
    const m = await world.userIn(org, "member", "Slice7 Member");

    owner = await world.caller(o.user, org);
    member = await world.caller(m.user, org);
    inboxToken = (await owner.tickets.setInbox({ enabled: true })).token!;
  });

  beforeEach(() => {
    sent = [];
    setTicketMailer(async (mail) => {
      sent.push(mail);
    });
  });

  afterAll(() => setTicketMailer(null));

  it("#279 pauses resolution SLA clock while pending", () => {
    const ticket = {
      createdAt: created,
      firstRespondedAt: at(20),
      resolvedAt: null,
    };

    const pending = slaState(ticket, "pending", policy, at(500));
    expect(pending.response.state).toBe("met");
    expect(pending.resolution).toEqual({ state: "none", dueAt: null });

    const reopened = slaState(ticket, "open", policy, at(500));
    expect(reopened.resolution.state).toBe("breached");
  });

  it("#282 rejects public replies on spam tickets without setting firstRespondedAt or emailing", async () => {
    const { id } = await owner.tickets.create({
      subject: "Buy cheap watches",
      requesterName: "Spammer",
      requesterEmail: "spam@example.com",
    });

    await owner.tickets.update({ id, status: "spam" });

    await expect(
      owner.tickets.reply({ id, kind: "reply", body: "Stop emailing us" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(sent).toHaveLength(0);

    const [row] = await db
      .select({ firstRespondedAt: tickets.firstRespondedAt })
      .from(tickets)
      .where(eq(tickets.id, id));
    expect(row!.firstRespondedAt).toBeNull();

    // Internal notes are still allowed on spam tickets.
    await expect(
      owner.tickets.reply({ id, kind: "note", body: "Confirmed spam" }),
    ).resolves.toEqual({ id });
  });

  it("#283 & #284 searches tickets by reference and description, and paginates with hasMore", async () => {
    const t1 = await owner.tickets.create({
      subject: "Printer jam",
      description: "Paper stuck in tray two",
      requesterName: "Alice",
    });
    const t2 = await owner.tickets.create({
      subject: "VPN issue",
      description: "Cannot connect from home",
      requesterName: "Bob",
    });
    const t3 = await owner.tickets.create({
      subject: "Monitor flicker",
      description: "HDMI cable loose",
      requesterName: "Carol",
    });

    const byRef = await owner.tickets.list({
      view: "unassigned",
      q: t1.ref.toLowerCase(),
    });
    expect(byRef.tickets.map((t) => t.id)).toEqual([t1.id]);

    const byDesc = await owner.tickets.list({
      view: "unassigned",
      q: "HDMI cable",
    });
    expect(byDesc.tickets.map((t) => t.id)).toEqual([t3.id]);

    const page1 = await owner.tickets.list({
      view: "unassigned",
      limit: 2,
      offset: 0,
    });
    expect(page1.tickets).toHaveLength(2);
    expect(page1.hasMore).toBe(true);

    const page2 = await owner.tickets.list({
      view: "unassigned",
      limit: 2,
      offset: 2,
    });
    expect(page2.tickets.length).toBeGreaterThanOrEqual(1);
    expect(page2.tickets.some((t) => t.id === t2.id || t.id === t1.id)).toBe(
      true,
    );
  });

  it("#285 rejects portalReply on spam tickets without inserting a message", async () => {
    const { id } = await owner.tickets.create({
      subject: "Portal spam test",
      requesterName: "Spammer",
      requesterEmail: "spam2@example.com",
    });
    const token = (await owner.tickets.get({ id })).portalToken!;

    await owner.tickets.update({ id, status: "spam" });

    const before = await db
      .select()
      .from(ticketMessages)
      .where(eq(ticketMessages.ticketId, id));

    expect(await portalReply(db, token, "Sneaky reply")).toEqual({ ok: false });

    const after = await db
      .select()
      .from(ticketMessages)
      .where(eq(ticketMessages.ticketId, id));
    expect(after).toHaveLength(before.length);
  });

  it("#289 ignores inbound emails with empty or whitespace-only body", async () => {
    const res = await receiveTicketMail(db, inboxToken, {
      from: "empty@customer.example",
      subject: "Blank email",
      text: "   \n\t  ",
      messageId: `<${randomBytes(6).toString("hex")}@customer.example>`,
    });

    expect(res).toEqual({ status: "ignored" });
  });

  it("#290 preserves existing intake field IDs when reordering or removing fields", async () => {
    await expect(
      member.intake.save({
        name: "Unauthorized",
        description: "",
        enabled: true,
        fields: [{ label: "Name", type: "name", required: true }],
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const createdForm = await owner.intake.save({
      name: "Bug report",
      description: "Tell us what broke",
      enabled: true,
      fields: [
        { label: "Name", type: "name", required: true },
        { label: "Email", type: "email", required: true },
        { label: "Summary", type: "text", required: true },
      ],
    });
    expect(createdForm.fields.map((f) => f.id)).toEqual(["f1", "f2", "f3"]);

    // Remove f2, reorder f3 before f1, and add a new field without an id.
    const updated = await owner.intake.save({
      id: createdForm.id,
      name: "Bug report",
      description: "Tell us what broke",
      enabled: true,
      fields: [
        { id: "f3", label: "Summary", type: "text", required: true },
        { id: "f1", label: "Name", type: "name", required: true },
        { label: "Browser", type: "text", required: false },
      ],
    });
    expect(updated.fields.map((f) => f.id)).toEqual(["f3", "f1", "f2"]);
  });

  it("#291, #292 & #293 KB suggest ranks any word, concurrent saves deduplicate slugs, and publicArticles includes org name", async () => {
    await expect(
      member.kb.save({
        title: "Denied",
        body: "Nope",
        status: "published",
        audience: "public",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await owner.kb.save({
      title: "Password reset guide",
      body: "Use Settings -> Security to reset your password.",
      status: "published",
      audience: "public",
    });
    await owner.kb.save({
      title: "Account security",
      body: "Enable two-factor authentication.",
      status: "published",
      audience: "public",
    });

    const suggestions = await member.kb.suggest({
      query: "Cannot reset my password today",
    });
    expect(suggestions[0]?.title).toBe("Password reset guide");

    // Concurrent identical titles should not collide on unique slug.
    const concurrent = await Promise.all([
      owner.kb.save({
        title: "Concurrent Article",
        body: "One",
        status: "draft",
        audience: "public",
      }),
      owner.kb.save({
        title: "Concurrent Article",
        body: "Two",
        status: "draft",
        audience: "public",
      }),
      owner.kb.save({
        title: "Concurrent Article",
        body: "Three",
        status: "draft",
        audience: "public",
      }),
    ]);
    expect(new Set(concurrent.map((a) => a.slug)).size).toBe(3);

    const pub = await publicArticles(db, org.slug);
    expect(pub).not.toBeNull();
    expect(pub!.organization).toBe("Slice7 Support");
    expect(pub!.articles.map((a) => a.title)).toEqual([
      "Account security",
      "Password reset guide",
    ]);
  });
});
