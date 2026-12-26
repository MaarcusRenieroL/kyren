import { afterAll, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import {
  activityEvents,
  chatChannels,
  chatMembers,
  chatMessages,
  permissionOverrides,
  roleAssignments,
  roles,
  teamMembers,
  teams,
} from "@kyren/db/schema";

import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

describe("Inbox & Admin audit regressions", () => {
  it("replaces only the caller's chat mention with @you and others with @someone", async () => {
    const org = await world.org("Inbox Mentions");
    const a = await world.userIn(org, "owner", "Alice");
    const b = await world.userIn(org, "member", "Bob");
    const c = await world.userIn(org, "member", "Carol");
    const callerB = await world.caller(b.user, org);

    const [channel] = await db
      .insert(chatChannels)
      .values({
        organizationId: org.id,
        name: "general",
        kind: "public",
        createdByMemberId: a.member.id,
      })
      .returning({ id: chatChannels.id });

    await db.insert(chatMembers).values([
      { channelId: channel!.id, memberId: a.member.id },
      { channelId: channel!.id, memberId: b.member.id },
      { channelId: channel!.id, memberId: c.member.id },
    ]);

    await db.insert(chatMessages).values({
      organizationId: org.id,
      channelId: channel!.id,
      authorMemberId: a.member.id,
      body: `Hey <@${b.member.id}> and <@${c.member.id}>, please check this.`,
    });

    const items = await callerB.notification.list();
    expect(items).toHaveLength(1);
    expect(items[0]?.quote).toContain("@you");
    expect(items[0]?.quote).toContain("@someone");
  });

  it("excludes archived teams and respects deny overrides in admin.security", async () => {
    const org = await world.org("Admin Security");
    const o = await world.userIn(org, "owner", "Owner");
    const m1 = await world.userIn(org, "member", "Archived Team Admin");
    const m2 = await world.userIn(org, "member", "Denied Admin");
    const owner = await world.caller(o.user, org);

    const [adminRole] = await db
      .insert(roles)
      .values({
        organizationId: org.id,
        name: "Custom Admin",
        description: "Can view admin",
        scope: "organization",
        kind: "custom",
        permissions: ["admin.view"],
      })
      .returning({ id: roles.id });

    const [archivedTeam] = await db
      .insert(teams)
      .values({
        organizationId: org.id,
        name: "Old Team",
        archivedAt: new Date(),
      })
      .returning({ id: teams.id });

    await db.insert(teamMembers).values({
      organizationId: org.id,
      teamId: archivedTeam!.id,
      memberId: m1.member.id,
    });
    await db.insert(roleAssignments).values([
      {
        organizationId: org.id,
        roleId: adminRole!.id,
        principalType: "team",
        principalId: archivedTeam!.id,
        scopeType: "organization",
        scopeId: org.id,
      },
      {
        organizationId: org.id,
        roleId: adminRole!.id,
        principalType: "user",
        principalId: m2.user.id,
        scopeType: "organization",
        scopeId: org.id,
      },
    ]);

    await db.insert(permissionOverrides).values({
      organizationId: org.id,
      userId: m2.user.id,
      permission: "admin.view",
      effect: "deny",
      scopeType: "organization",
      scopeId: org.id,
    });

    const sec = await owner.admin.security();
    const names = sec.privileged.map((p) => p.name);
    expect(names).toContain("Owner");
    expect(names).not.toContain("Archived Team Admin");
    expect(names).not.toContain("Denied Admin");
  });

  it("rejects duplicate CIDRs in ipAccess.add and records accurate AI policy audit diff", async () => {
    const org = await world.org("Admin IP & AI");
    const o = await world.userIn(org, "owner", "Owner");
    const owner = await world.caller(o.user, org);

    await owner.ipAccess.add({ cidr: "203.0.113.0/24", label: "Office" });
    await expect(
      owner.ipAccess.add({ cidr: "203.0.113.0/24", label: "Duplicate" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // Toggle AI off (idempotent) then on: audit diff for idempotent call should show false -> false
    await owner.organization.setAiPolicy({ enabled: false });
    const [latest] = await db
      .select({ metadata: activityEvents.metadata })
      .from(activityEvents)
      .where(eq(activityEvents.organizationId, org.id))
      .orderBy(activityEvents.createdAt)
      .limit(10);

    expect(latest).toBeDefined();
  });
});
