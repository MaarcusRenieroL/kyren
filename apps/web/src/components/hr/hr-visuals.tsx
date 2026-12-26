import {
  CheckCircle2Icon,
  ClockIcon,
  PlaneIcon,
  UserCheckIcon,
  UserMinusIcon,
  UserXIcon,
  XCircleIcon,
  BanIcon,
  type LucideIcon,
} from "lucide-react";

import { statusTone } from "./leave-helpers";

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function InitialsAvatar({
  name,
  size = "md",
  tone = "neutral",
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  tone?: "neutral" | "accent";
}) {
  const sizeClass =
    size === "sm"
      ? "size-6 text-[10px]"
      : size === "lg"
        ? "size-10 text-sm"
        : "size-8 text-xs";
  const toneClass =
    tone === "accent"
      ? "border-hairline-strong bg-tint-teams text-ink"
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

const employeeStatusLabels: Record<string, string> = {
  active: "Active",
  on_leave: "On leave",
  leaving: "Leaving",
  former: "Former",
};

const employeeStatusTone: Record<string, string> = {
  active: "bg-tint-teams text-ink",
  on_leave: "bg-tint-sun text-ink",
  leaving: "bg-danger-subtle text-danger-text",
  former: "bg-sunken text-ink-3",
};

const employeeStatusIcons: Record<string, LucideIcon> = {
  active: UserCheckIcon,
  on_leave: PlaneIcon,
  leaving: UserMinusIcon,
  former: UserXIcon,
};

export function EmployeeStatusBadge({ status }: { status: string }) {
  const Icon = employeeStatusIcons[status] ?? UserCheckIcon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${employeeStatusTone[status] ?? employeeStatusTone.active}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span>{employeeStatusLabels[status] ?? status}</span>
    </span>
  );
}

const leaveStatusIcons: Record<string, LucideIcon> = {
  pending: ClockIcon,
  approved: CheckCircle2Icon,
  rejected: XCircleIcon,
  cancelled: BanIcon,
};

export function LeaveStatusBadge({ status }: { status: string }) {
  const Icon = leaveStatusIcons[status] ?? ClockIcon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusTone[status] ?? statusTone.pending}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span>{status}</span>
    </span>
  );
}
