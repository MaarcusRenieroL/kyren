import { and, eq, gte, inArray, lte } from "@kyren/db/drizzle";
import { leaveRequests } from "@kyren/db/schema";
import { decryptField } from "@kyren/utils/field-crypto";

import { type OrganizationContext } from "../../trpc";
import { countWeekdays } from "./types";

function daysInYear(
  rows: { startDate: string; endDate: string; days: number }[],
  year: number,
) {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  let used = 0;

  for (const row of rows) {
    if (row.endDate < yearStart || row.startDate > yearEnd) continue;
    if (row.startDate >= yearStart && row.endDate <= yearEnd) {
      used += row.days;
    } else {
      const from = row.startDate > yearStart ? row.startDate : yearStart;
      const to = row.endDate < yearEnd ? row.endDate : yearEnd;

      used += countWeekdays(from, to);
    }
  }

  return used;
}

/**
 * Annual leave someone has used this calendar year, counting what is still
 * waiting for a decision so two requests can't both spend the same days.
 * Cross-year requests are split across calendar years by weekday count.
 */
export async function annualLeaveUsed(
  db: Pick<OrganizationContext["db"], "select">,
  employeeId: string,
  year: number,
) {
  const rows = await db
    .select({
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      days: leaveRequests.days,
    })
    .from(leaveRequests)
    .where(
      and(
        eq(leaveRequests.employeeId, employeeId),
        eq(leaveRequests.type, "annual"),
        inArray(leaveRequests.status, ["pending", "approved"]),
        lte(leaveRequests.startDate, `${year}-12-31`),
        gte(leaveRequests.endDate, `${year}-01-01`),
      ),
    );

  return daysInYear(rows, year);
}

/**
 * Annual leave earned in `year` by the end of `month`: all of it on
 * 1 January, or with monthly accrual a twelfth for each month worked so far
 * (from the start month in the year someone joins), rounded down to a half day.
 */
export function earnedBy(
  employee: { annualLeaveAccrual: string; startDate: string | null },
  allowance: number,
  year: number,
  month: number,
) {
  if (employee.annualLeaveAccrual !== "monthly") return allowance;

  const start = employee.startDate;
  const firstMonth =
    start && start.startsWith(`${year}-`) ? Number(start.slice(5, 7)) : 1;

  if (start && start > `${year}-12-31`) return 0;

  const months = Math.max(0, month - firstMonth + 1);

  return Math.floor(((allowance * months) / 12) * 2) / 2;
}

/**
 * Someone's annual leave for a year: the allowance, plus what they left
 * unused last year up to their carry-over limit (carried days last one year
 * and never pile up), less what they have used or asked for. Null when no
 * allowance is kept.
 */
export async function annualLeaveBalance(
  db: Pick<OrganizationContext["db"], "select">,
  employee: {
    id: string;
    annualLeaveDays: number | null;
    annualLeaveCarryOverDays: number | null;
    annualLeaveAccrual: string;
    startDate: string | null;
  },
  year: number,
  /** The month (1–12) the balance is for; monthly accrual counts up to it. */
  month = 12,
) {
  if (employee.annualLeaveDays === null) return null;

  const allowance = employee.annualLeaveDays;
  const cap = employee.annualLeaveCarryOverDays ?? 0;
  // Nothing to carry from a year they had not started yet.
  const workedLastYear =
    !employee.startDate || employee.startDate < `${year}-01-01`;
  let carried = 0;

  if (cap > 0 && workedLastYear) {
    const priorRows = await db
      .select({
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        days: leaveRequests.days,
      })
      .from(leaveRequests)
      .where(
        and(
          eq(leaveRequests.employeeId, employee.id),
          eq(leaveRequests.type, "annual"),
          inArray(leaveRequests.status, ["pending", "approved"]),
          lte(leaveRequests.startDate, `${year - 1}-12-31`),
        ),
      );

    let firstYear = employee.startDate
      ? Number(employee.startDate.slice(0, 4))
      : year - 2;

    if (!employee.startDate) {
      for (const row of priorRows) {
        const y = Number(row.startDate.slice(0, 4));

        if (y < firstYear) firstYear = y;
      }
    }

    for (let y = firstYear; y <= year - 1; y += 1) {
      const earnedY = earnedBy(employee, allowance, y, 12);
      const usedY = daysInYear(priorRows, y);
      const unusedOwn = Math.min(
        earnedY,
        Math.max(0, earnedY + carried - usedY),
      );

      carried = Math.min(cap, unusedOwn);
    }
  }
  const earned = earnedBy(employee, allowance, year, month);
  const used = await annualLeaveUsed(db, employee.id, year);

  return {
    year,
    allowance,
    accrual: employee.annualLeaveAccrual as "upfront" | "monthly",
    earned,
    carried,
    used,
    remaining: Math.max(0, earned + carried - used),
  };
}

/** A leave note is stored encrypted; an unreadable one must not break the whole board. */
export function readNote(stored: string | null) {
  try {
    return decryptField(stored);
  } catch {
    return "This note is encrypted and cannot be read right now.";
  }
}
