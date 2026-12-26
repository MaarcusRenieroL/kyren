import { afterAll, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import { employees } from "@kyren/db/schema";

import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

const baseEmployee = {
  email: null,
  jobTitle: "Engineer",
  department: "Engineering",
  location: "Remote",
  status: "active" as const,
  startDate: null,
  endDate: null,
  managerId: null,
  memberId: null,
};

describe("HR module audit regressions", () => {
  it("blocks cross-org checklistAdd IDOR", async () => {
    const orgA = await world.org("HR Org A");
    const orgB = await world.org("HR Org B");
    const ownerA = await world.userIn(orgA, "owner", "Owner A");
    const ownerB = await world.userIn(orgB, "owner", "Owner B");
    const callerA = await world.caller(ownerA.user, orgA);
    const callerB = await world.caller(ownerB.user, orgB);

    const { id: empA } = await callerA.hr.create({
      ...baseEmployee,
      name: "Alice OrgA",
    });

    await expect(
      callerB.hr.checklistAdd({
        employeeId: empA,
        kind: "onboarding",
        title: "Cross-org item",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("restricts checklistList to hr.manage or self and supports checklistRemove", async () => {
    const org = await world.org("HR Checklist Auth");
    const o = await world.userIn(org, "owner", "Owner");
    const m1 = await world.userIn(org, "member", "Member One");
    const m2 = await world.userIn(org, "member", "Member Two");
    const owner = await world.caller(o.user, org);
    const member1 = await world.caller(m1.user, org);
    const member2 = await world.caller(m2.user, org);

    const { id: emp1 } = await owner.hr.create({
      ...baseEmployee,
      name: "Member One",
      memberId: m1.member.id,
    });
    await owner.hr.create({
      ...baseEmployee,
      name: "Member Two",
      memberId: m2.member.id,
    });

    const added = await owner.hr.checklistAdd({
      employeeId: emp1,
      kind: "onboarding",
      title: "Set up laptop",
    });

    // Self can read
    const ownList = await member1.hr.checklistList({
      employeeId: emp1,
    });
    expect(ownList).toHaveLength(1);

    // Colleague without hr.manage cannot read
    await expect(
      member2.hr.checklistList({
        employeeId: emp1,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // HR manager can remove
    await owner.hr.checklistRemove({ id: added.id });
    const afterRemove = await owner.hr.checklistList({
      employeeId: emp1,
    });
    expect(afterRemove).toHaveLength(0);
  });

  it("masks leaving status in orgChart for non-managers and breaks 2-node cycles", async () => {
    const org = await world.org("HR OrgChart");
    const o = await world.userIn(org, "owner", "Owner");
    const m = await world.userIn(org, "member", "Viewer");
    const owner = await world.caller(o.user, org);
    const viewer = await world.caller(m.user, org);

    const { id: empA } = await owner.hr.create({
      ...baseEmployee,
      name: "Node A",
      status: "leaving",
    });
    const { id: empB } = await owner.hr.create({
      ...baseEmployee,
      name: "Node B",
      managerId: empA,
    });

    // Force a 2-node cycle in DB to verify cycle-breaking logic
    await db
      .update(employees)
      .set({ managerId: empB })
      .where(eq(employees.id, empA));

    const memberChart = await viewer.hr.orgChart();
    expect(memberChart).toHaveLength(2);

    const nodeA = memberChart.find((n) => n.id === empA);
    const nodeB = memberChart.find((n) => n.id === empB);
    expect(nodeA?.status).toBe("active"); // "leaving" masked for non-HR
    expect(nodeA?.managerId === null || nodeB?.managerId === null).toBe(true);
  });

  it("prevents cross-year carry-over double-spend on annual leave", async () => {
    const org = await world.org("HR CarryOver");
    const o = await world.userIn(org, "owner", "Owner");
    const m = await world.userIn(org, "member", "Employee");
    const owner = await world.caller(o.user, org);
    const member = await world.caller(m.user, org);

    await owner.hr.create({
      ...baseEmployee,
      name: "Employee",
      memberId: m.member.id,
      annualLeaveDays: 10,
      annualLeaveCarryOverDays: 5,
      annualLeaveAccrual: "upfront",
    });

    // 5 working days in Mon-Fri 2027-02-01..2027-02-05
    await member.hr.leaveRequest({
      type: "annual",
      startDate: "2027-02-01",
      endDate: "2027-02-05",
      note: null,
    });

    // 10 + 5 = 15 total; 5 used -> 10 left. Requesting 11 working days must fail.
    await expect(
      member.hr.leaveRequest({
        type: "annual",
        startDate: "2027-03-01",
        endDate: "2027-03-15",
        note: null,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("allows direct line managers to approve direct reports without hr.manage", async () => {
    const org = await world.org("HR Direct Manager");
    const o = await world.userIn(org, "owner", "Owner");
    const mgrUser = await world.userIn(org, "member", "Manager");
    const repUser = await world.userIn(org, "member", "Report");
    const owner = await world.caller(o.user, org);
    const manager = await world.caller(mgrUser.user, org);
    const report = await world.caller(repUser.user, org);

    const { id: mgrEmpId } = await owner.hr.create({
      ...baseEmployee,
      name: "Line Manager",
      memberId: mgrUser.member.id,
    });
    await owner.hr.create({
      ...baseEmployee,
      name: "Direct Report",
      managerId: mgrEmpId,
      memberId: repUser.member.id,
    });

    const req = await report.hr.leaveRequest({
      type: "annual",
      startDate: "2027-04-05",
      endDate: "2027-04-07",
      note: "Spring break",
    });

    const mgrList = await manager.hr.leaveList();
    expect(mgrList.canApproveAny).toBe(true);
    const visibleReq = mgrList.requests.find((r) => r.id === req.id);
    expect(visibleReq?.canDecide).toBe(true);

    // Direct manager can approve
    await manager.hr.leaveDecide({ id: req.id, decision: "approved" });

    // Manager cannot approve their own request
    const ownReq = await manager.hr.leaveRequest({
      type: "annual",
      startDate: "2027-05-03",
      endDate: "2027-05-04",
      note: null,
    });
    await expect(
      manager.hr.leaveDecide({ id: ownReq.id, decision: "approved" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("enforces org isolation on leaveCancel", async () => {
    const orgA = await world.org("HR Cancel A");
    const orgB = await world.org("HR Cancel B");
    const oA = await world.userIn(orgA, "owner", "Owner A");
    const mA = await world.userIn(orgA, "member", "Member A");
    const oB = await world.userIn(orgB, "owner", "Owner B");
    const callerA = await world.caller(oA.user, orgA);
    const memberA = await world.caller(mA.user, orgA);
    const callerB = await world.caller(oB.user, orgB);

    await callerA.hr.create({
      ...baseEmployee,
      name: "Member A",
      memberId: mA.member.id,
    });

    const req = await memberA.hr.leaveRequest({
      type: "annual",
      startDate: "2027-06-07",
      endDate: "2027-06-08",
      note: null,
    });

    await expect(callerB.hr.leaveCancel({ id: req.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    await memberA.hr.leaveCancel({ id: req.id });
    const list = await memberA.hr.leaveList();
    expect(list.requests.find((r) => r.id === req.id)?.status).toBe(
      "cancelled",
    );
  });

  it("syncs unlinked organization members into HR directory idempotently", async () => {
    const org = await world.org("HR Sync Members");
    const o = await world.userIn(org, "owner", "Sync Owner");
    const m = await world.userIn(org, "member", "Sync Member");
    const owner = await world.caller(o.user, org);
    const member = await world.caller(m.user, org);

    const before = await owner.hr.directory();
    expect(before.unlinkedCount).toBe(2);
    expect(before.people).toHaveLength(0);

    await expect(member.hr.syncMembers()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    const first = await owner.hr.syncMembers();
    expect(first.created).toBe(2);

    const after = await owner.hr.directory();
    expect(after.unlinkedCount).toBe(0);
    expect(after.people.map((p) => p.name)).toEqual([
      "Sync Member",
      "Sync Owner",
    ]);

    const second = await owner.hr.syncMembers();
    expect(second.created).toBe(0);
  });
});
