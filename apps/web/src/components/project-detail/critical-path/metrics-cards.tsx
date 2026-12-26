import type { FC } from "react";
import {
  AlertTriangleIcon,
  FlameIcon,
  GitCommitIcon,
  ShieldAlertIcon,
} from "lucide-react";
import { cn } from "@kyren/ui/lib/utils";
import type { GraphData } from "./types";

type MetricsCardsProps = {
  metrics: GraphData["metrics"];
};

export const MetricsCards: FC<MetricsCardsProps> = ({ metrics }) => {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
      <div className="flex flex-col gap-1 rounded-xl border border-hairline bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Longest chain</span>
          <span className="flex size-7 items-center justify-center rounded-lg border border-signal/20 bg-signal/10 text-signal">
            <FlameIcon className="size-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {metrics.criticalPathLength}
          </span>
          <span className="text-xs text-ink-3">tasks</span>
        </div>
        <p className="text-[11px] text-ink-3">
          Sequential path driving completion
        </p>
      </div>

      <div className="flex flex-col gap-1 rounded-xl border border-hairline bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Blocker links</span>
          <span className="flex size-7 items-center justify-center rounded-lg border border-hairline bg-sunken text-ink-3">
            <GitCommitIcon className="size-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {metrics.totalDependencies}
          </span>
          <span className="text-xs text-ink-3">links</span>
        </div>
        <p className="text-[11px] text-ink-3">
          {metrics.blockedTasksCount} tasks currently waiting
        </p>
      </div>

      <div className="flex flex-col gap-1 rounded-xl border border-hairline bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Bottlenecks</span>
          <span className="flex size-7 items-center justify-center rounded-lg border border-warning/25 bg-warning-subtle text-warning-text">
            <AlertTriangleIcon className="size-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {metrics.bottlenecksCount}
          </span>
          <span className="text-xs text-ink-3">tasks</span>
        </div>
        <p className="text-[11px] text-ink-3">
          Tasks blocking 2+ downstream items
        </p>
      </div>

      <div className="flex flex-col gap-1 rounded-xl border border-hairline bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Schedule risk</span>
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-lg border",
              metrics.riskLevel === "high"
                ? "border-danger/25 bg-danger-subtle text-danger-text"
                : metrics.riskLevel === "moderate"
                  ? "border-warning/25 bg-warning-subtle text-warning-text"
                  : "border-success/25 bg-success-subtle text-success-text",
            )}
          >
            <ShieldAlertIcon className="size-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span
            className={cn(
              "font-mono text-2xl font-semibold tracking-tight uppercase",
              metrics.riskLevel === "high"
                ? "text-danger-text"
                : metrics.riskLevel === "moderate"
                  ? "text-warning-text"
                  : "text-success-text",
            )}
          >
            {metrics.riskLevel}
          </span>
        </div>
        <p className="text-[11px] text-ink-3">
          {metrics.riskLevel === "high"
            ? "Overdue or heavy blocker chain"
            : metrics.riskLevel === "moderate"
              ? "Active dependency bottlenecks"
              : "Smooth schedule, minimal blockers"}
        </p>
      </div>
    </div>
  );
};
