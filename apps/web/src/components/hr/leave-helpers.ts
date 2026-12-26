export const LEAVE_TYPES = [
  { value: "annual", label: "Annual leave" },
  { value: "sick", label: "Sick leave" },
  { value: "parental", label: "Parental leave" },
  { value: "unpaid", label: "Unpaid" },
  { value: "other", label: "Other" },
] as const;

export const statusTone: Record<string, string> = {
  pending: "bg-tint-sun text-ink",
  approved: "bg-tint-teams text-ink",
  rejected: "bg-danger-subtle text-danger-text",
  cancelled: "bg-sunken text-ink-3",
};

export const LEAVE_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  LEAVE_TYPES.map((t) => [t.value, t.label]),
);

function parseIsoUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1));
}

export function range(start: string, end: string): string {
  const startDate = parseIsoUtc(start);
  const endDate = parseIsoUtc(end);
  const currentYear = new Date().getUTCFullYear();
  const sameYear = startDate.getUTCFullYear() === endDate.getUTCFullYear();
  const includeYear = !sameYear || startDate.getUTCFullYear() !== currentYear;

  const fmtStart = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(startDate);

  if (start === end) return fmtStart;

  const fmtEnd = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(endDate);

  return `${fmtStart} – ${fmtEnd}`;
}

export function countWorkingDays(start: string, end: string): number {
  if (!start || !end || end < start) return 0;
  const cursor = parseIsoUtc(start);
  const limit = parseIsoUtc(end);
  let days = 0;
  while (cursor <= limit) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) days += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}
