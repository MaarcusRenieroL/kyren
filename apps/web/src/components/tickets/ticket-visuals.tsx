import type { ReactNode } from "react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleDotIcon,
  ClockIcon,
  ShieldAlertIcon,
  SignalHighIcon,
  SignalLowIcon,
  SignalMediumIcon,
  type LucideIcon,
} from "lucide-react";

import {
  priorityLabels,
  priorityTone,
  statusLabels,
  statusTone,
} from "./labels";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function InitialsAvatar({
  name,
  size = "sm",
  tone = "neutral",
}: {
  name: string;
  size?: "sm" | "md";
  tone?: "neutral" | "accent";
}) {
  const sizeClass = size === "md" ? "size-7 text-xs" : "size-6 text-[10px]";
  const toneClass =
    tone === "accent"
      ? "border-hairline-strong bg-tint-projects text-ink"
      : "border-hairline bg-sunken text-ink-2";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-medium ${sizeClass} ${toneClass}`}
    >
      {initialsOf(name)}
    </span>
  );
}

const statusIcons: Record<string, LucideIcon> = {
  open: CircleDotIcon,
  pending: ClockIcon,
  resolved: CheckCircle2Icon,
  spam: ShieldAlertIcon,
};

export function StatusBadge({ status }: { status: string }) {
  const Icon = statusIcons[status] ?? CircleDotIcon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusTone[status] ?? statusTone.open}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span>{statusLabels[status] ?? status}</span>
    </span>
  );
}

const priorityIcons: Record<string, LucideIcon> = {
  urgent: AlertTriangleIcon,
  high: SignalHighIcon,
  normal: SignalMediumIcon,
  low: SignalLowIcon,
};

export function PriorityBadge({ priority }: { priority: string }) {
  const Icon = priorityIcons[priority] ?? SignalMediumIcon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityTone[priority] ?? priorityTone.normal}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span>{priorityLabels[priority] ?? priority}</span>
    </span>
  );
}

export function SetupCardTrigger({
  icon: Icon,
  title,
  description,
  badge,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: ReactNode;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-hairline bg-sunken text-ink-2 transition-colors group-hover:text-ink"
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block truncate text-xs text-ink-3">{description}</span>
      </span>
      {badge}
      <ChevronDownIcon
        aria-hidden
        className="size-4 shrink-0 text-ink-3 transition-transform duration-200 group-aria-expanded:rotate-180"
      />
    </>
  );
}

export function EmbeddedCardHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-hairline pb-4">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-hairline bg-sunken text-ink-2"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <p className="text-xs text-ink-3">{description}</p>
      </div>
    </div>
  );
}
