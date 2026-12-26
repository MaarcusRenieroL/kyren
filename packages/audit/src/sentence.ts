import { getAuditEvent } from "./catalog";
import type { AuditChange, AuditEventLike } from "./types";

const statusLabels: Record<string, string> = {
  backlog: "Backlog",
  todo: "To do",
  "in-progress": "In progress",
  review: "Review",
  done: "Done",
};

const RICH_TEXT_FIELDS = new Set(["description", "body", "content", "notes"]);
const HAS_HTML_RE = /<\/?[a-z][\s\S]*>/i;

function cleanRichText(value: string): string {
  const plain = HAS_HTML_RE.test(value)
    ? value
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<\/(p|div|li|h[1-6]|blockquote|pre)>/gi, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&#x27;/gi, "'")
    : value;

  const normalized = plain.replace(/\s+/g, " ").trim();
  if (!normalized) return "none";
  return normalized.length > 100 ? `${normalized.slice(0, 99)}…` : normalized;
}

export function actorName(
  actor: { name: string | null; email?: string | null } | null,
  actorUserId: string | null,
) {
  if (actor) {
    return actor.name || actor.email || "Someone";
  }

  // The user row is gone, or the system acted.
  return actorUserId ? "Deleted user" : "System";
}

function readable(field: string, value: string | null) {
  if (value === null) {
    return "none";
  }

  if (field === "status") {
    return statusLabels[value] ?? value;
  }

  if (RICH_TEXT_FIELDS.has(field) || HAS_HTML_RE.test(value)) {
    return cleanRichText(value);
  }

  return value;
}

export function getChanges(event: AuditEventLike): AuditChange[] {
  const changes = event.metadata?.changes;

  return Array.isArray(changes) ? (changes as AuditChange[]) : [];
}

/** "title from A to B, priority from low to high" */
export function describeChanges(changes: AuditChange[]) {
  return changes
    .map((change) => {
      const isRich =
        RICH_TEXT_FIELDS.has(change.field) ||
        HAS_HTML_RE.test(change.from ?? "") ||
        HAS_HTML_RE.test(change.to ?? "");

      if (isRich) {
        return change.to
          ? `${change.field} updated`
          : `${change.field} cleared`;
      }

      return `${change.field} from ${readable(change.field, change.from)} to ${readable(change.field, change.to)}`;
    })
    .join(", ");
}

/**
 * A readable sentence, for example "Priya moved KYR-12 from To do to In
 * progress". Unknown actions fall back to the raw action key.
 */
export function describeEvent(event: AuditEventLike, actor: string): string {
  const definition = getAuditEvent(event.action);
  const target = event.targetLabel ?? `a ${event.targetType}`;
  const changes = getChanges(event);

  if (!definition) {
    return `${actor} ${event.action}${event.targetLabel ? ` (${event.targetLabel})` : ""}`;
  }

  if (event.action === "task.status_changed" && changes[0]) {
    return `${actor} moved ${target} from ${readable("status", changes[0].from)} to ${readable("status", changes[0].to)}`;
  }

  if (event.action === "task.assigned" && changes[0]) {
    const { from, to } = changes[0];

    return to
      ? `${actor} assigned ${target} to ${to}${from ? ` (was ${from})` : ""}`
      : `${actor} unassigned ${target}${from ? ` from ${from}` : ""}`;
  }

  if (
    (event.action === "task.updated" ||
      event.action === "project.updated" ||
      event.action === "team.updated" ||
      event.action === "org.updated") &&
    changes.length
  ) {
    return `${actor} updated ${target}: ${describeChanges(changes)}`;
  }

  return `${actor} ${definition.phrase.replace("{target}", target)}`;
}
