import { and, eq, gte, inArray, lte } from "@kyren/db/drizzle";
import { leaveRequests } from "@kyren/db/schema";
import { decryptField } from "@kyren/utils/field-crypto";

import { type OrganizationContext } from "../../trpc";
import { countWeekdays } from "./types";

function daysInRange(
  rows: { startDate: string; endDate: string; days: number }[],
  rangeStart: string,
  rangeEnd: string,
) {
  let used = 0;

  for (const row of rows) {
    if (row.endDate < rangeStart || row.startDate > rangeEnd) continue;
    if (row.startDate >= rangeStart && row.endDate <= rangeEnd) {
      used += row.days;
    } else {
      const from = row.startDate > rangeStart ? row.startDate : rangeStart;
      const to = row.endDate < rangeEnd ? row.endDate : rangeEnd;

      used += countWeekdays(from, to);
    }
  }

  return used;
}

/**
 * Annual leave someone has used this calendar year (or through `throughMonth`
 * when specified), counting what is still waiting for a decision so two
 * requests can't both spend the same days. Cross-year requests are split
 * across calendar years by weekday count.
 */
export async function annualLeaveUsed(
  db: Pick<OrganizationContext["db"], "select">,
  employeeId: string,
  year: number,
  throughMonth = 12,
) {
  const rangeStart = `${year}-01-01`;
  const lastDay = new Date(Date.UTC(year, throughMonth, 0)).getUTCDate();
  const rangeEnd = `${year}-${String(throughMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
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
        lte(leaveRequests.startDate, rangeEnd),
        gte(leaveRequests.endDate, rangeStart),
      ),
    );

  return daysInRange(rows, rangeStart, rangeEnd);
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
  /** Additional pending days per year (e.g. earlier segments of a cross-year request). */
  extraUsedByYear?: Map<number, number>,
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
      const usedY =
        daysInRange(priorRows, `${y}-01-01`, `${y}-12-31`) +
        (extraUsedByYear?.get(y) ?? 0);
      const unusedOwn = Math.min(
        earnedY,
        Math.max(0, earnedY + carried - usedY),
      );

      carried = Math.min(cap, unusedOwn);
    }
  }
  const earned = earnedBy(employee, allowance, year, month);
  const used =
    (await annualLeaveUsed(db, employee.id, year, month)) +
    (extraUsedByYear?.get(year) ?? 0);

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
