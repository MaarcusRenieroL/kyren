import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import { activityEvents, employees, leaveRequests } from "@kyren/db/schema";

import { awayUntilByMember } from "../src/server/away";
import { annualLeaveBalance } from "../src/server/routers/hr/leave-balance";
import { computePay } from "../src/server/routers/payroll/types";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

const baseEmployee = {
  email: null,
  jobTitle: "Engineer",
  department: null,
  location: null,
  status: "active" as const,
  startDate: null,
  endDate: null,
  managerId: null,
  memberId: null,
};

describe("slice 7: awayUntilByMember (#280, #281)", () => {
  it("preserves open-ended OOO (null) when member also has approved leave (#280) and accepts timeZone (#281)", async () => {
    const org = await world.org("Away OOO");
    const o = await world.userIn(org, "owner", "Owner");
    const m = await world.userIn(org, "member", "Away Member");
    const owner = await world.caller(o.user, org);

    const today = new Date().toISOString().slice(0, 10);
    const nextWeek = new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);

    const { id: empId } = await owner.hr.create({
      ...baseEmployee,
      name: "Away Member",
      memberId: m.member.id,
    });

    await db.insert(activityEvents).values({
      organizationId: org.id,
      targetType: "member",
      targetId: m.member.id,
      action: "member.out_of_office",
      metadata: { isOutOfOffice: true, untilDate: null },
    });

    await db.insert(leaveRequests).values({
      organizationId: org.id,
      employeeId: empId,
      type: "annual",
      startDate: today,
      endDate: nextWeek,
      days: 5,
      status: "approved",
    });

    const awayDefault = await awayUntilByMember(db, org.id);
    expect(awayDefault.has(m.member.id)).toBe(true);
    expect(awayDefault.get(m.member.id)).toBeNull();

    const awayTz = await awayUntilByMember(db, org.id, "America/New_York");
    expect(awayTz.has(m.member.id)).toBe(true);
    expect(awayTz.get(m.member.id)).toBeNull();

    // Invalid timezone falls back cleanly to UTC without throwing.
    const awayInvalidTz = await awayUntilByMember(db, org.id, "Invalid/Zone");
    expect(awayInvalidTz.get(m.member.id)).toBeNull();
  });
});

describe("slice 7: HR employee & import fixes (#294–#297)", () => {
  let owner: Awaited<ReturnType<World["caller"]>>;
  let admin: Awaited<ReturnType<World["caller"]>>;
  let plain: Awaited<ReturnType<World["caller"]>>;
  let adminMemberId: string;

  beforeAll(async () => {
    const org = await world.org("HR fixes");
    const o = await world.userIn(org, "owner", "Owner");
    const a = await world.userIn(org, "admin", "HR Admin");
    const m = await world.userIn(org, "member", "Plain Member");

    owner = await world.caller(o.user, org);
    admin = await world.caller(a.user, org);
    plain = await world.caller(m.user, org);
    adminMemberId = a.member.id;
  });

  it("forbids hr.create from linking to caller's own memberId and enforces hr.manage (#294)", async () => {
    await expect(
      admin.hr.create({
        ...baseEmployee,
        name: "Self Create",
        memberId: adminMemberId,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      plain.hr.create({
        ...baseEmployee,
        name: "Unauthorized",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      owner.hr.create({
        ...baseEmployee,
        name: "HR Admin",
        memberId: adminMemberId,
      }),
    ).resolves.toHaveProperty("id");
  });

  it("rejects inverted startDate/endDate in employeeInput (#295)", async () => {
    await expect(
      owner.hr.create({
        ...baseEmployee,
        name: "Inverted Dates",
        startDate: "2026-06-01",
        endDate: "2026-05-01",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("detects and rejects indirect reporting cycles (#296)", async () => {
    const a = (await owner.hr.create({ ...baseEmployee, name: "Emp A" })).id;
    const b = (
      await owner.hr.create({ ...baseEmployee, name: "Emp B", managerId: a })
    ).id;
    const c = (
      await owner.hr.create({ ...baseEmployee, name: "Emp C", managerId: b })
    ).id;

    // A -> B -> C -> A should be rejected.
    await expect(
      owner.hr.update({
        id: a,
        data: { ...baseEmployee, name: "Emp A", managerId: c },
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // A -> B -> A should also be rejected.
    await expect(
      owner.hr.update({
        id: a,
        data: { ...baseEmployee, name: "Emp A", managerId: b },
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("deduplicates email-less employees within batch and across re-imports (#297)", async () => {
    const first = await owner.hr.importEmployees({
      rows: [
        { name: "Sam NoEmail", jobTitle: "Analyst", startDate: "2026-01-10" },
        {
          name: "  sam noemail ",
          jobTitle: "analyst",
          startDate: "2026-01-10",
        },
        { name: "Sam NoEmail", jobTitle: "Manager", startDate: "2026-01-10" },
      ],
    });

    expect(first).toEqual({ created: 2, skipped: 1 });

    const second = await owner.hr.importEmployees({
      rows: [
        { name: "Sam NoEmail", jobTitle: "Analyst", startDate: "2026-01-10" },
      ],
    });

    expect(second).toEqual({ created: 0, skipped: 1 });
  });
});

describe("slice 7: HR leave fixes (#298, #299, #300)", () => {
  it("splits cross-year leave deductions across calendar years (#298)", async () => {
    const org = await world.org("Leave split");
    const o = await world.userIn(org, "owner", "Owner");
    const m = await world.userIn(org, "member", "Worker");
    const owner = await world.caller(o.user, org);
    const worker = await world.caller(m.user, org);

    const { id: empId } = await owner.hr.create({
      ...baseEmployee,
      name: "Worker",
      memberId: m.member.id,
      annualLeaveDays: 5,
      annualLeaveCarryOverDays: 0,
      startDate: "2026-01-01",
    });

    // Use 3 days in 2026, leaving 2 days in 2026.
    await worker.hr.leaveRequest({
      type: "annual",
      startDate: "2026-06-01",
      endDate: "2026-06-03",
    });

    // Dec 30, 2026 (Wed) - Jan 4, 2027 (Mon): 2 weekdays in 2026, 2 weekdays in 2027 (4 total).
    // Before fix, 4 > 2 remaining in 2026 would fail!
    await expect(
      worker.hr.leaveRequest({
        type: "annual",
        startDate: "2026-12-30",
        endDate: "2027-01-04",
      }),
    ).resolves.toHaveProperty("id");

    const [emp] = await db
      .select()
      .from(employees)
      .where(eq(employees.id, empId));

    const bal2026 = await annualLeaveBalance(db, emp!, 2026, 12);
    const bal2027 = await annualLeaveBalance(db, emp!, 2027, 12);

    expect(bal2026?.used).toBe(5);
    expect(bal2026?.remaining).toBe(0);
    expect(bal2027?.used).toBe(2);
    expect(bal2027?.remaining).toBe(3);
  });

  it("rejects leaveRequest for former employees or dates outside [startDate, endDate] (#299)", async () => {
    const org = await world.org("Leave bounds");
    const o = await world.userIn(org, "owner", "Owner");
    const m1 = await world.userIn(org, "member", "Former");
    const m2 = await world.userIn(org, "member", "Bounded");
    const owner = await world.caller(o.user, org);
    const formerCaller = await world.caller(m1.user, org);
    const boundedCaller = await world.caller(m2.user, org);

    await owner.hr.create({
      ...baseEmployee,
      name: "Former",
      memberId: m1.member.id,
      status: "former",
      endDate: "2026-05-01",
    });

    await owner.hr.create({
      ...baseEmployee,
      name: "Bounded",
      memberId: m2.member.id,
      status: "leaving",
      startDate: "2026-03-01",
      endDate: "2026-06-30",
    });

    await expect(
      formerCaller.hr.leaveRequest({
        type: "annual",
        startDate: "2026-04-01",
        endDate: "2026-04-02",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      boundedCaller.hr.leaveRequest({
        type: "annual",
        startDate: "2026-02-25",
        endDate: "2026-03-02",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      boundedCaller.hr.leaveRequest({
        type: "annual",
        startDate: "2026-06-29",
        endDate: "2026-07-02",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("accounts for carried-in days in prior-year carry-over math (#300)", async () => {
    const org = await world.org("Leave carry-over");
    const o = await world.userIn(org, "owner", "Owner");
    const owner = await world.caller(o.user, org);

    const { id: empId } = await owner.hr.create({
      ...baseEmployee,
      name: "Carrier",
      startDate: "2024-01-01",
      annualLeaveDays: 20,
      annualLeaveCarryOverDays: 5,
    });

    // 2024: earned 20, used 15 -> 5 carried into 2025.
    await db.insert(leaveRequests).values({
      organizationId: org.id,
      employeeId: empId,
      type: "annual",
      startDate: "2024-06-03",
      endDate: "2024-06-21",
      days: 15,
      status: "approved",
    });

    // 2025: earned 20 + 5 carried = 25 available; used 20 -> 5 unused from 2025 carries into 2026.
    await db.insert(leaveRequests).values({
      organizationId: org.id,
      employeeId: empId,
      type: "annual",
      startDate: "2025-07-01",
      endDate: "2025-07-28",
      days: 20,
      status: "approved",
    });

    const [emp] = await db
      .select()
      .from(employees)
      .where(eq(employees.id, empId));

    const bal2026 = await annualLeaveBalance(db, emp!, 2026, 12);
    expect(bal2026?.carried).toBe(5);
    expect(bal2026?.remaining).toBe(25);
  });
});

describe("slice 7: Payroll fixes (#301–#304)", () => {
  let owner: Awaited<ReturnType<World["caller"]>>;
  let admin: Awaited<ReturnType<World["caller"]>>;
  let plain: Awaited<ReturnType<World["caller"]>>;
  let empId: string;
  let bonusOnlyId: string;

  beforeAll(async () => {
    const org = await world.org("Payroll fixes");
    const o = await world.userIn(org, "owner", "Owner");
    const a = await world.userIn(org, "admin", "Approver");
    const m = await world.userIn(org, "member", "Plain");

    owner = await world.caller(o.user, org);
    admin = await world.caller(a.user, org);
    plain = await world.caller(m.user, org);

    empId = (await owner.hr.create({ ...baseEmployee, name: "Salaried" })).id;
    bonusOnlyId = (
      await owner.hr.create({ ...baseEmployee, name: "Bonus Only" })
    ).id;
  });

  it("prevents 32-bit Postgres integer overflow in computePay and inputs (#301)", async () => {
    expect(() => computePay(2_000_000_000, 1_000_000_000, 0)).toThrow();

    await expect(
      owner.payroll.setSalary({
        employeeId: empId,
        annualSalary: 2_000_000_000,
        currency: "USD",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects invalid currency codes like ZZZ with BAD_REQUEST (#303)", async () => {
    await expect(
      owner.payroll.setSalary({
        employeeId: empId,
        annualSalary: 5_000_000,
        currency: "ZZZ",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      owner.payroll.createOffCycleRun({
        label: "Bad currency",
        payDate: "2026-10-15",
        currency: "ZZZ",
        deductionRateBps: 0,
        employeeIds: [empId],
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("includes base === 0 bonus-only employees in createRun (#304) and enforces dual-control (#302)", async () => {
    await owner.payroll.setSalary({
      employeeId: empId,
      annualSalary: 6_000_000,
      currency: "USD",
    });
    await owner.payroll.setSalary({
      employeeId: bonusOnlyId,
      annualSalary: 0,
      currency: "USD",
    });

    const { id: runId } = await owner.payroll.createRun({
      label: "October",
      periodStart: "2026-10-01",
      periodEnd: "2026-10-31",
      deductionRateBps: 0,
    });

    const run = await owner.payroll.run({ id: runId });
    const bonusLine = run.lines.find((l) => l.employeeName === "Bonus Only");

    expect(bonusLine).toBeDefined();
    expect(bonusLine?.base).toBe(0);

    // Admin sets bonus on the run, so Admin can no longer approve it.
    await admin.payroll.setBonus({
      payslipId: bonusLine!.id,
      bonus: 50_000,
    });

    await expect(admin.payroll.approveRun({ id: runId })).rejects.toMatchObject(
      {
        code: "FORBIDDEN",
      },
    );

    // Plain member lacks payroll.approve permission.
    await expect(plain.payroll.approveRun({ id: runId })).rejects.toMatchObject(
      {
        code: "FORBIDDEN",
      },
    );
  });
});
