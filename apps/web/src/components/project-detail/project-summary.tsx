import { FC, type ComponentType } from "react";
import {
  CalendarClockIcon,
  CheckCircle2Icon,
  CircleDotIcon,
  FileTextIcon,
} from "lucide-react";
import { cn } from "@kyren/ui/lib/utils";
import type { WorkspaceTask } from "~/src/features/tasks/lib/types";

type Props = {
  /** Null while the project's tasks are loading or unreadable. */
  tasks: WorkspaceTask[] | null;
  totalDocs: number;
  showTasks?: boolean;
  showDocs?: boolean;
};

function Stat({
  label,
  value,
  note,
  Icon,
  iconTone = "neutral",
  progressPct,
}: {
  label: string;
  value: string | number;
  note: string;
  Icon: ComponentType<{ className?: string }>;
  iconTone?: "neutral" | "success" | "warning";
  progressPct?: number;
}) {
  return (
    <div className="tile flex flex-col gap-1 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow">{label}</span>
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-lg border",
            iconTone === "success"
              ? "border-success/25 bg-success-subtle text-success-text"
              : iconTone === "warning"
                ? "border-warning/25 bg-warning-subtle text-warning-text"
                : "border-hairline bg-sunken text-ink-3",
          )}
        >
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
      </div>
      <span className="font-mono text-2xl leading-tight font-semibold tracking-tight text-ink tabular-nums sm:text-3xl">
        {value}
      </span>
      <span className="truncate text-[13px] text-ink-2">{note}</span>
      {progressPct !== undefined ? (
        <span
          aria-hidden="true"
          className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted/60"
        >
          <span
            className="block h-full rounded-full bg-status-done transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </span>
      ) : null}
    </div>
  );
}

const weekMs = 7 * 24 * 60 * 60 * 1000;

export const ProjectSummary: FC<Props> = ({
  tasks,
  totalDocs,
  showTasks = true,
  showDocs = true,
}) => {
  if (!showTasks && !showDocs) return null;

  const now = Date.now();
  const open = tasks?.filter((task) => task.status !== "done") ?? [];
  const inProgress = open.filter((task) => task.status === "in-progress");
  const inReview = open.filter((task) => task.status === "review");
  const done = (tasks?.length ?? 0) - open.length;
  const total = tasks?.length ?? 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const overdue = open
    .filter((task) => task.dueAt && new Date(task.dueAt).getTime() < now)
    .sort(
      (a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime(),
    );
  const dueSoon = open
    .filter((task) => {
      if (!task.dueAt) return false;
      const due = new Date(task.dueAt).getTime();
      return due >= now && due <= now + weekMs;
    })
    .sort(
      (a, b) => new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime(),
    );
  const urgentCount = overdue.length + dueSoon.length;

  return (
    <div className="grid w-full grid-cols-2 gap-3 lg:grid-cols-4">
      {showTasks && tasks !== null ? (
        <>
          <Stat
            label="Open tasks"
            value={open.length}
            note={`${inProgress.length} in progress · ${inReview.length} in review`}
            Icon={CircleDotIcon}
          />
          <Stat
            label="Done"
            value={done}
            note={
              total ? `${pct}% complete (${done} of ${total})` : "No tasks yet"
            }
            Icon={CheckCircle2Icon}
            iconTone={done > 0 ? "success" : "neutral"}
            progressPct={total ? pct : undefined}
          />
          <Stat
            label={overdue.length > 0 ? "Overdue & due soon" : "Due this week"}
            value={urgentCount}
            note={
              overdue.length > 0
                ? `${overdue.length} overdue · ${dueSoon.length} due this week`
                : dueSoon[0]
                  ? `${dueSoon[0].key} is the next due`
                  : "Nothing due soon"
            }
            Icon={CalendarClockIcon}
            iconTone={urgentCount > 0 ? "warning" : "neutral"}
          />
        </>
      ) : null}
      {showDocs ? (
        <Stat
          label="Docs"
          value={totalDocs}
          note={totalDocs === 1 ? "doc linked" : "docs linked"}
          Icon={FileTextIcon}
        />
      ) : null}
    </div>
  );
};
