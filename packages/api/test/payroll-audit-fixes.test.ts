import { afterAll, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { and, eq } from "@kyren/db/drizzle";
import {
  employeeBankDetails,
  payslips,
  roleAssignments,
  roles,
} from "@kyren/db/schema";

import { eraseMember } from "../src/server/privacy/erase";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

const TEST_KEY = Buffer.alloc(32, 7).toString("base64");

async function withEncryptionKey<T>(fn: () => Promise<T>): Promise<T> {
  const prev = process.env.FIELD_ENCRYPTION_KEY;
  process.env.FIELD_ENCRYPTION_KEY = TEST_KEY;
  try {
    return await fn();
  } finally {
    if (prev === undefined) {
      delete process.env.FIELD_ENCRYPTION_KEY;
    } else {
      process.env.FIELD_ENCRYPTION_KEY = prev;
    }
  }
}

describe("Payroll audit regressions", () => {
  it("requires encryption for bankDetailsUpsert, masks get, audits reveal, and supports delete", async () => {
    const org = await world.org("Payroll Bank");
    const o = await world.userIn(org, "owner", "Owner");
    const owner = await world.caller(o.user, org);

    const { id: empId } = await owner.hr.create({
      name: "Alice Bank",
      email: null,
      jobTitle: "Engineer",
      department: null,
      location: null,
      status: "active",
      startDate: null,
      endDate: null,
      managerId: null,
      memberId: null,
    });

    // Rejects invalid ISO currency like ZZZ
    await expect(
      withEncryptionKey(() =>
        owner.payroll.bankDetailsUpsert({
          employeeId: empId,
          accountHolder: "Alice Bank",
          bankName: "Test Bank",
          accountNumber: "12345678",
          routingCode: "021000021",
          currency: "ZZZ",
        }),
      ),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const saved = await withEncryptionKey(() =>
      owner.payroll.bankDetailsUpsert({
        employeeId: empId,
        accountHolder: "Alice Bank",
        bankName: "Test Bank",
        accountNumber: "1234567890",
        routingCode: "021000021",
        currency: "usd",
      }),
    );

    expect(saved.last4).toBe("7890");
    expect(saved.currency).toBe("USD");

    const masked = await owner.payroll.bankDetailsGet({ employeeId: empId });
    expect(masked?.last4).toBe("7890");

    const revealed = await withEncryptionKey(() =>
      owner.payroll.bankDetailsReveal({ employeeId: empId }),
    );
    expect(revealed.accountNumber).toBe("1234567890");
    expect(revealed.routingCode).toBe("021000021");

    await owner.payroll.bankDetailsDelete({ employeeId: empId });
    expect(
      await owner.payroll.bankDetailsGet({ employeeId: empId }),
    ).toBeNull();
  });

  it("deletes employeeBankDetails and scrubs payslips.employeeName on GDPR eraseMember", async () => {
    const org = await world.org("Payroll GDPR");
    const o = await world.userIn(org, "owner", "Owner");
    const m = await world.userIn(org, "member", "Erased Earner");
    const owner = await world.caller(o.user, org);

    const { id: empId } = await owner.hr.create({
      name: "Erased Earner",
      email: "erased@example.com",
      jobTitle: "Engineer",
      department: null,
      location: null,
      status: "active",
      startDate: null,
      endDate: null,
      managerId: null,
      memberId: m.member.id,
    });

    await owner.payroll.setSalary({
      employeeId: empId,
      annualSalary: 6_000_000,
      currency: "USD",
    });

    await withEncryptionKey(() =>
      owner.payroll.bankDetailsUpsert({
        employeeId: empId,
        accountHolder: "Erased Earner",
        bankName: "Bank",
        accountNumber: "99887766",
        routingCode: "112233",
        currency: "USD",
      }),
    );

    const run = await owner.payroll.createRun({
      label: "Jan 2031",
      periodStart: "2031-01-01",
      periodEnd: "2031-01-31",
      deductionRateBps: 2000,
    });

    await eraseMember(db, {
      organizationId: org.id,
      memberId: m.member.id,
      redactContent: false,
    });

    const bankRows = await db
      .select()
      .from(employeeBankDetails)
      .where(eq(employeeBankDetails.employeeId, empId));
    expect(bankRows).toHaveLength(0);

    const slipRows = await db
      .select({ employeeName: payslips.employeeName })
      .from(payslips)
      .where(
        and(eq(payslips.payRunId, run.id), eq(payslips.employeeId, empId)),
      );
    expect(slipRows[0]?.employeeName).toBe("Former employee");
  });

  it("allows payroll.view-only auditor without payroll.payslips.view to open payroll.payslip", async () => {
    const org = await world.org("Payroll Auditor");
    const o = await world.userIn(org, "owner", "Owner");
    const a = await world.userIn(org, "member", "Auditor");
    const e = await world.userIn(org, "member", "Earner");
    const owner = await world.caller(o.user, org);
    const auditor = await world.caller(a.user, org);

    // Give Auditor a custom role with ONLY payroll.view
    const [auditorRole] = await db
      .insert(roles)
      .values({
        organizationId: org.id,
        name: "Payroll Auditor",
        description: "Reads payroll",
        scope: "organization",
        kind: "custom",
        permissions: ["payroll.view"],
      })
      .returning({ id: roles.id });

    await db.insert(roleAssignments).values({
      organizationId: org.id,
      principalType: "user",
      principalId: a.user.id,
      roleId: auditorRole!.id,
      scopeType: "organization",
      scopeId: org.id,
    });

    const { id: empId } = await owner.hr.create({
      name: "Earner",
      email: null,
      jobTitle: "Engineer",
      department: null,
      location: null,
      status: "active",
      startDate: null,
      endDate: null,
      managerId: null,
      memberId: e.member.id,
    });
    await owner.payroll.setSalary({
      employeeId: empId,
      annualSalary: 6_000_000,
      currency: "USD",
    });

    const run = await owner.payroll.createRun({
      label: "Feb 2031",
      periodStart: "2031-02-01",
      periodEnd: "2031-02-28",
      deductionRateBps: 2000,
    });

    // Second admin approves the run
    const adm = await world.userIn(org, "admin", "Approver");
    const approver = await world.caller(adm.user, org);
    await approver.payroll.approveRun({ id: run.id });

    const detail = await owner.payroll.run({ id: run.id });
    const slipId = detail.lines[0]!.id;

    const slip = await auditor.payroll.payslip({ id: slipId });
    expect(slip.employeeName).toBe("Earner");
  });

  it("allows approver to reopen an approved run as draft, but rejects paid runs", async () => {
    const org = await world.org("Payroll Reopen");
    const o = await world.userIn(org, "owner", "Owner");
    const adm = await world.userIn(org, "admin", "Approver");
    const m = await world.userIn(org, "member", "Member");
    const owner = await world.caller(o.user, org);
    const approver = await world.caller(adm.user, org);
    const member = await world.caller(m.user, org);

    const { id: empId } = await owner.hr.create({
      name: "Worker",
      email: null,
      jobTitle: "Engineer",
      department: null,
      location: null,
      status: "active",
      startDate: null,
      endDate: null,
      managerId: null,
      memberId: null,
    });
    await owner.payroll.setSalary({
      employeeId: empId,
      annualSalary: 6_000_000,
      currency: "USD",
    });

    const run = await owner.payroll.createRun({
      label: "Mar 2031",
      periodStart: "2031-03-01",
      periodEnd: "2031-03-31",
      deductionRateBps: 2000,
    });
    await approver.payroll.approveRun({ id: run.id });

    // Member cannot reopen
    await expect(
      member.payroll.reopenRun({ id: run.id }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    // Approver can reopen approved run
    await approver.payroll.reopenRun({ id: run.id });
    const reopened = await owner.payroll.run({ id: run.id });
    expect(reopened.status).toBe("draft");

    // Re-approve and mark paid, then verify reopen is rejected
    await approver.payroll.approveRun({ id: run.id });
    await approver.payroll.markPaid({ id: run.id });
    await expect(
      approver.payroll.reopenRun({ id: run.id }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
