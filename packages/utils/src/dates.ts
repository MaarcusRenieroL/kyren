export type DueTone = "overdue" | "soon" | "later" | "none";

export type FormattedDue = {
  /** Short text for a list cell: "Oct 18", "Today", "No date". */
  text: string;
  tone: DueTone;
  /** The full date, for a tooltip, title and aria-label. */
  full: string;
};

const day = 86_400_000;

function calendarDayUtc(date: Date, timeZone?: string): number {
  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);

    return Date.UTC(get("year"), get("month") - 1, get("day"));
  }

  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

const month = (date: Date, timeZone?: string) =>
  date.toLocaleDateString("en-US", { month: "short", timeZone });

/**
 * How a due date reads in a list: relative for the days around today, short
 * after that. Overdue and within three days are called out through `tone`.
 */
export function formatDueDate(
  value: Date | string | null | undefined,
  now: Date = new Date(),
  timeZone?: string,
): FormattedDue {
  if (!value) return { text: "No date", tone: "none", full: "No due date" };

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return { text: "No date", tone: "none", full: "No due date" };
  }

  const full = date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone,
  });
  const diff = Math.round(
    (calendarDayUtc(date, timeZone) - calendarDayUtc(now, timeZone)) / day,
  );

  if (diff === 0) return { text: "Today", tone: "soon", full };
  if (diff === 1) return { text: "Tomorrow", tone: "soon", full };
  if (diff === -1) return { text: "Yesterday", tone: "overdue", full };

  const sameYear =
    new Date(calendarDayUtc(date, timeZone)).getUTCFullYear() ===
    new Date(calendarDayUtc(now, timeZone)).getUTCFullYear();
  const dayNum = new Date(calendarDayUtc(date, timeZone)).getUTCDate();
  const yearNum = new Date(calendarDayUtc(date, timeZone)).getUTCFullYear();
  const text = sameYear
    ? `${month(date, timeZone)} ${dayNum}`
    : `${month(date, timeZone)} ${dayNum}, ${yearNum}`;

  if (diff < 0) return { text, tone: "overdue", full };
  if (diff <= 3) return { text, tone: "soon", full };

  return { text, tone: "later", full };
}

/** A timestamp for an event list: "Oct 14, 11:40 AM". */
export function formatEventTime(
  value: Date | string,
  now: Date = new Date(),
  timeZone?: string,
) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
  const diff = Math.round(
    (calendarDayUtc(now, timeZone) - calendarDayUtc(date, timeZone)) / day,
  );

  if (diff === 0) return `Today, ${time}`;
  if (diff === 1) return `Yesterday, ${time}`;

  const dateUtc = new Date(calendarDayUtc(date, timeZone));
  const nowUtc = new Date(calendarDayUtc(now, timeZone));
  const sameYear = dateUtc.getUTCFullYear() === nowUtc.getUTCFullYear();

  return `${month(date, timeZone)} ${dateUtc.getUTCDate()}${sameYear ? "" : `, ${dateUtc.getUTCFullYear()}`}, ${time}`;
}
