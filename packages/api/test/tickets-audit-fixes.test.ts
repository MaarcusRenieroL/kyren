import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { setTicketMailer, type TicketMail } from "../src/server/ticket-mail";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

type Caller = Awaited<ReturnType<World["caller"]>>;

describe("tickets audit regression fixes", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Caller;
  let viewer: Caller;
  let sent: TicketMail[] = [];

  beforeAll(async () => {
    org = await world.org("Tickets Audit Org");
    const o = await world.userIn(org, "owner", "Audit Owner");
    const v = await world.userIn(org, "member", "Audit Viewer");

    await world.override(org, v.user, "tickets.reply", "deny");
    await world.override(org, v.user, "tickets.update", "deny");

    owner = await world.caller(o.user, org);
    viewer = await world.caller(v.user, org);
  });

  beforeEach(() => {
    sent = [];
    setTicketMailer(async (mail) => {
      sent.push(mail);
    });
  });

  afterAll(() => setTicketMailer(null));

  it("hides portalToken from read-only tickets.view users while returning it to agents", async () => {
    const { id } = await owner.tickets.create({
      subject: "Token visibility check",
      requesterName: "Customer",
    });

    const asOwner = await owner.tickets.get({ id });
    expect(asOwner.portalToken).toMatch(/^[0-9a-f]{64}$/);

    const asViewer = await viewer.tickets.get({ id });
    expect(asViewer.canReply).toBe(false);
    expect(asViewer.canUpdate).toBe(false);
    expect(asViewer.portalToken).toBeNull();
  });

  it("preserves [SUP-N] tag in outbound reply email subjects when ticket subject is 200 chars", async () => {
    const longSubject = "A".repeat(200);
    const { id, ref } = await owner.tickets.create({
      subject: longSubject,
      requesterName: "Long Subject User",
      requesterEmail: "long@customer.test",
    });

    await owner.tickets.reply({
      id,
      kind: "reply",
      body: "Checking on this for you.",
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject.length).toBeLessThanOrEqual(200);
    expect(sent[0]!.subject.endsWith(`[${ref}]`)).toBe(true);
  });

  it("excludes spam tickets from ai.detectDuplicateTickets", async () => {
    const uniqueToken = "ZentroUniqueSpamToken9912";
    const { id: spamId } = await owner.tickets.create({
      subject: `Invoice billing refund ${uniqueToken}`,
      description: `Duplicate billing refund ${uniqueToken}`,
      requesterName: "Spammer",
    });
    await owner.tickets.update({ id: spamId, status: "spam" });

    const { id: openId } = await owner.tickets.create({
      subject: `Invoice billing refund ${uniqueToken}`,
      description: `Duplicate billing refund ${uniqueToken}`,
      requesterName: "Real User",
    });

    const res = await owner.ai.detectDuplicateTickets({
      subject: `Invoice billing refund ${uniqueToken}`,
      description: `Duplicate billing refund ${uniqueToken}`,
    });

    const ids = res.duplicates.map((d) => d.id);
    expect(ids).toContain(openId);
    expect(ids).not.toContain(spamId);
  });

  it("accepts 80-character categories in tickets.update matching intake form slicing", async () => {
    const { id } = await owner.tickets.create({
      subject: "Long category test",
      requesterName: "Intake Visitor",
    });

    const category80 = "C".repeat(80);
    await expect(
      owner.tickets.update({ id, category: category80 }),
    ).resolves.toEqual({ id });

    const updated = await owner.tickets.get({ id });
    expect(updated.category).toBe(category80);
  });
});
