import {
  safeTimeZone,
  zonedDayStart,
  zonedInstant,
  zonedWall,
} from "../time-zone";

export const repeatKinds = ["daily", "weekly", "monthly"] as const;
export type RepeatKind = (typeof repeatKinds)[number];

const DAY = 86_400_000;

function formatUtcDay(date: Date): string | null {
  const year = date.getUTCFullYear();
  if (!Number.isFinite(year) || year < 1 || year > 9999) return null;
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${String(year).padStart(4, "0")}-${month}-${day}`;
}

/** The same day of the month `months` later, or that month's last day. */
function addMonths(isoDay: string, months: number): string | null {
  const [year, month, day] = isoDay.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const lastDay = new Date(
    Date.UTC(year, month - 1 + months + 1, 0),
  ).getUTCDate();

  return formatUtcDay(
    new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))),
  );
}

function addDays(isoDay: string, days: number): string | null {
  return formatUtcDay(new Date(Date.parse(`${isoDay}T00:00:00Z`) + days * DAY));
}

/**
 * The end instant of a single occurrence starting at `start`, preserving local
 * wall-clock time of day across DST transitions.
 */
export function occurrenceEnd(
  event: { startsAt: Date; endsAt: Date; repeat: RepeatKind | null },
  start: Date,
  zone: string,
): Date {
  const length = event.endsAt.getTime() - event.startsAt.getTime();
  if (!event.repeat || start.getTime() === event.startsAt.getTime()) {
    return start.getTime() === event.startsAt.getTime()
      ? event.endsAt
      : new Date(start.getTime() + length);
  }
  const startWall = zonedWall(event.startsAt, zone);
  const endWall = zonedWall(event.endsAt, zone);
  const daySpan = Math.round(
    (Date.parse(`${endWall.day}T00:00:00Z`) -
      Date.parse(`${startWall.day}T00:00:00Z`)) /
      DAY,
  );
  const occWall = zonedWall(start, zone);
  const occEndDay = addDays(occWall.day, daySpan);
  if (!occEndDay) return new Date(start.getTime() + length);
  const end = zonedInstant(occEndDay, endWall.msOfDay, zone);
  return end.getTime() < start.getTime()
    ? new Date(start.getTime() + length)
    : end;
}

/**
 * The starts of a repeating event's occurrences that overlap [from, to).
 * Steps follow the wall clock of the event's `timeZone`, so a 9:00 meeting
 * stays at 9:00 across DST; `until` is the last local day (YYYY-MM-DD) an
 * occurrence may start. At most `limit` are returned, so a long range stays
 * bounded.
 */
export function occurrences(
  event: {
    startsAt: Date;
    endsAt: Date;
    repeat: RepeatKind;
    repeatUntil: string | null;
    timeZone: string;
    /**
     * Local days (YYYY-MM-DD, on the series' own clock) whose occurrence was
     * taken out. Kept as days so moving the series to another time keeps them.
     */
    skipped?: string[];
  },
  from: Date,
  to: Date,
  limit = 400,
) {
  const zone = safeTimeZone(event.timeZone);
  const length = event.endsAt.getTime() - event.startsAt.getTime();
  const first = zonedWall(event.startsAt, zone);
  const endWall = zonedWall(event.endsAt, zone);
  const daySpan = Math.round(
    (Date.parse(`${endWall.day}T00:00:00Z`) -
      Date.parse(`${first.day}T00:00:00Z`)) /
      DAY,
  );
  const dayAfterUntil = event.repeatUntil
    ? addDays(event.repeatUntil, 1)
    : null;
  const last = dayAfterUntil
    ? zonedDayStart(dayAfterUntil, zone).getTime()
    : Infinity;
  const starts: Date[] = [];
  const skipped = new Set(event.skipped ?? []);
  const dayOf = (index: number): string | null =>
    event.repeat === "monthly"
      ? addMonths(first.day, index)
      : addDays(first.day, index * (event.repeat === "weekly" ? 7 : 1));
  const at = (index: number, day: string) =>
    // The first is the event itself, even inside a DST change.
    index === 0 ? event.startsAt : zonedInstant(day, first.msOfDay, zone);

  // Skip ahead to near the range instead of walking from the first one.
  const stepDays =
    // A month is never longer than 31 days, so this never skips one.
    event.repeat === "weekly" ? 7 : event.repeat === "daily" ? 1 : 31;
  // Buffer by 2 steps so DST shifts around the range start never miss an occurrence.
  let index = Math.max(
    0,
    Math.floor(
      (from.getTime() - length - event.startsAt.getTime()) / (stepDays * DAY),
    ) - 2,
  );

  for (
    let guard = 0;
    guard < 5000 && starts.length < limit;
    guard += 1, index += 1
  ) {
    const day = dayOf(index);
    if (!day) break;
    const start = at(index, day);

    if (start.getTime() >= to.getTime() || start.getTime() >= last) break;
    let occEndMs: number;
    if (length === 0) {
      occEndMs = start.getTime();
    } else if (index === 0) {
      occEndMs = event.endsAt.getTime();
    } else {
      const occEndDay = addDays(day, daySpan);
      const end = occEndDay
        ? zonedInstant(occEndDay, endWall.msOfDay, zone)
        : new Date(start.getTime() + length);
      occEndMs =
        end.getTime() < start.getTime()
          ? start.getTime() + length
          : end.getTime();
    }
    const overlaps =
      length === 0
        ? start.getTime() >= from.getTime()
        : occEndMs > from.getTime();
    if (overlaps && !skipped.has(day)) {
      starts.push(start);
    }
  }

  return starts;
}

/** The local day an occurrence starting at `start` falls on, on the series' clock. */
export function occurrenceDay(
  event: { allDay: boolean; timeZone: string },
  start: Date,
) {
  return zonedWall(start, event.allDay ? "UTC" : safeTimeZone(event.timeZone))
    .day;
}
