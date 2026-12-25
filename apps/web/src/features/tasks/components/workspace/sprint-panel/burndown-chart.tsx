"use client";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { useAsyncData } from "~/src/lib/use-async-data";

type Sprint = inferRouterOutputs<AppRouter>["sprint"]["list"][number];

/** A small line chart: work left each day against the straight line to zero. */
export function Burndown({
  sprint,
  projectId,
}: {
  sprint: Sprint;
  projectId: string;
}) {
  const trpc = useTrpcClient();
  const data = useAsyncData(
    () =>
      trpc.sprint.burndown.query({
        projectId,
        id: sprint.id,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    [
      trpc,
      projectId,
      sprint.id,
      sprint.taskCount,
      sprint.doneTasks,
      sprint.points,
      sprint.donePoints,
    ],
  );

  if (data.error && !data.data) {
    return (
      <p className="text-xs text-ink-3">
        Burndown unavailable.{" "}
        <button
          type="button"
          onClick={() => void data.reload()}
          className="underline"
        >
          Retry
        </button>
      </p>
    );
  }

  if (!data.data) return null;

  const { days, total, length, unit } = data.data;
  const maxRemaining = days.reduce((m, d) => Math.max(m, d.remaining), 0);
  const scaleMax = Math.max(total, maxRemaining, 1);

  if (total === 0 && maxRemaining === 0) {
    return <p className="text-xs text-ink-3">No {unit} in this sprint yet.</p>;
  }

  const w = 320;
  const h = 90;
  const x = (i: number) => (length > 1 ? (i / (length - 1)) * w : 0);
  const y = (v: number) => h - (v / scaleMax) * h;
  const line = (pick: (d: (typeof days)[number]) => number) =>
    days.map((d, i) => `${x(i)},${y(pick(d))}`).join(" ");

  return (
    <figure className="flex flex-col gap-1">
      <div className="flex items-start gap-1.5">
        <div className="flex h-24 flex-col justify-between text-right font-mono text-[10px] text-ink-3">
          <span>{scaleMax}</span>
          <span>0</span>
        </div>
        <svg
          viewBox={`-4 -4 ${w + 8} ${h + 8}`}
          role="img"
          aria-label={`Burndown: ${days.at(-1)?.remaining ?? total} of ${total} ${unit} left`}
          className="h-24 w-full max-w-sm"
        >
          <polyline
            points={`0,${y(total)} ${w},${y(0)}`}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeDasharray="4 3"
          />
          <polyline
            points={line((d) => d.remaining)}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          {days.map((d, i) => (
            <circle
              key={d.day ?? i}
              cx={x(i)}
              cy={y(d.remaining)}
              r={days.length === 1 ? "3" : "2"}
              fill="currentColor"
            >
              <title>{`${d.day}: ${d.remaining} ${unit} left`}</title>
            </circle>
          ))}
        </svg>
      </div>
      <figcaption className="text-xs text-ink-3">
        {days.at(-1)?.remaining ?? total} of {total} {unit} left
      </figcaption>
    </figure>
  );
}
