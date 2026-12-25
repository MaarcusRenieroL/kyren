"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { ErrorState } from "@kyren/ui/components/error-state";
import { toastError } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import {
  DataTable,
  DataTableColumnHeader,
} from "~/src/components/data-table/data-table";
import { ModuleTabs } from "~/src/components/shell/module-section-nav";
import { formatMinutes } from "~/src/features/tasks/lib/format";

type Outputs = inferRouterOutputs<AppRouter>["timesheet"];
type PersonRow = Outputs["report"]["people"][number];
type TaskRow = Outputs["report"]["tasks"][number];

const DAY = 86_400_000;

/** Monday of the week that holds `date`, as a UTC day. */
function weekStart(date: Date) {
  const day = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const offset = (day.getUTCDay() + 6) % 7;

  return new Date(day.getTime() - offset * DAY);
}

const iso = (date: Date) => date.toISOString().slice(0, 10);

/** "Mon 16 Nov": the days are calendar days, so they are read in UTC. */
const dayLabel = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const shown = (day: string) => dayLabel.format(new Date(`${day}T00:00:00Z`));

function TeamReportTables({
  report,
  rangeLabel,
}: {
  report: Outputs["report"];
  rangeLabel: string;
}) {
  const [peopleSorting, setPeopleSorting] = useState<SortingState>([
    { id: "minutes", desc: true },
  ]);
  const [taskSorting, setTaskSorting] = useState<SortingState>([
    { id: "minutes", desc: true },
  ]);

  const peopleColumns = useMemo<ColumnDef<PersonRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Member" />
        ),
        cell: ({ row }) => (
          <span className="text-sm font-medium text-ink">
            {row.original.name}
          </span>
        ),
      },
      {
        accessorKey: "minutes",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Logged" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-ink-2">
            {formatMinutes(row.original.minutes)}
          </span>
        ),
      },
    ],
    [],
  );

  const taskColumns = useMemo<ColumnDef<TaskRow>[]>(
    () => [
      {
        accessorKey: "key",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Task" />
        ),
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href={`/tasks/${row.original.key}`}
              className="shrink-0 font-mono text-xs font-medium text-ink hover:text-signal hover:underline"
            >
              {row.original.key}
            </Link>
            <span className="truncate text-sm text-ink-2">
              {row.original.name}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "minutes",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Logged" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-ink-2">
            {formatMinutes(row.original.minutes)}
          </span>
        ),
      },
    ],
    [],
  );

  const peopleTable = useReactTable({
    data: report.people,
    columns: peopleColumns,
    state: { sorting: peopleSorting },
    onSortingChange: setPeopleSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const tasksTable = useReactTable({
    data: report.tasks,
    columns: taskColumns,
    state: { sorting: taskSorting },
    onSortingChange: setTaskSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  return (
    <section aria-label="Team report" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">
          Everyone, {rangeLabel}
        </h2>
        <span className="font-mono text-xs text-ink-2">
          {formatMinutes(report.totalMinutes)} total
        </span>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <DataTable
          table={peopleTable}
          ariaLabel="Team member hours"
          minWidthClass="min-w-0"
          emptyMessage="No team hours logged in this period."
        />
        <DataTable
          table={tasksTable}
          ariaLabel="Task hours"
          minWidthClass="min-w-0"
          emptyMessage="No task hours logged in this period."
        />
      </div>
    </section>
  );
}

/** Your logged time for a week, and for people who may, everyone's. */
export function Timesheet({ canSeeReport }: { canSeeReport: boolean }) {
  const trpc = useTrpcClient();
  const [start, setStart] = useState(() => weekStart(new Date()));
  const [mine, setMine] = useState<Outputs["mine"] | null>(null);
  const [report, setReport] = useState<Outputs["report"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reportFailed, setReportFailed] = useState(false);
  const requestIdRef = useRef(0);

  const from = iso(start);
  const to = iso(new Date(start.getTime() + 6 * DAY));
  const rangeLabel = `${shown(from)} – ${shown(to)}`;
  const isCurrentWeek = from === iso(weekStart(new Date()));

  const load = useCallback(async () => {
    const id = ++requestIdRef.current;
    setLoading(true);
    setFailed(false);
    setReportFailed(false);

    // Days start at the viewer's own midnight, not UTC's.
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const [mineResult, reportResult] = await Promise.allSettled([
      trpc.timesheet.mine.query({ from, to, timeZone }),
      canSeeReport
        ? trpc.timesheet.report.query({ from, to, timeZone })
        : Promise.resolve(null),
    ]);

    if (requestIdRef.current !== id) return;

    if (mineResult.status === "fulfilled") {
      setMine(mineResult.value);
    } else {
      setFailed(true);
      toastError(mineResult.reason, "Could not load your timesheet.");
    }

    if (reportResult.status === "fulfilled") {
      setReport(reportResult.value);
    } else {
      setReport(null);
      setReportFailed(true);
    }

    setLoading(false);
  }, [trpc, from, to, canSeeReport]);

  useEffect(() => {
    void load();
  }, [load]);

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const day = iso(new Date(start.getTime() + i * DAY));
        const entries = (mine?.entries ?? []).filter((e) => e.day === day);

        return {
          day,
          entries,
          minutes: entries.reduce((sum, e) => sum + e.minutes, 0),
        };
      }),
    [mine, start],
  );

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-[length:var(--title-size)] leading-[1.1] text-ink">
              Timesheet
            </h1>
            <p className="mt-1.5 text-sm text-ink-2">
              Time you logged on tasks, {shown(from)} to {shown(to)}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setStart((prev) => new Date(prev.getTime() - 7 * DAY))
              }
            >
              Previous week
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStart(weekStart(new Date()))}
            >
              This week
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setStart((prev) => new Date(prev.getTime() + 7 * DAY))
              }
            >
              Next week
            </Button>
          </div>
        </header>
        <ModuleTabs className="mt-4" />
      </div>

      {failed ? (
        <ErrorState
          title="Could not load timesheet"
          message="Your logged time is safe. Try again in a moment."
          onRetry={() => void load()}
        />
      ) : loading && !mine ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <section
          aria-label="Your week"
          className="tile px-5 py-4"
          aria-busy={loading}
        >
          <p className="mb-3 text-sm font-medium text-ink">
            {isCurrentWeek ? "Total this week:" : `Total for ${rangeLabel}:`}{" "}
            {formatMinutes(mine?.totalMinutes ?? 0)}
          </p>
          <ul className="flex flex-col divide-y divide-hairline">
            {days.map(({ day, entries, minutes }) => (
              <li key={day} className="py-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink">{shown(day)}</span>
                  <span className="font-mono text-ink-2">
                    {formatMinutes(minutes)}
                  </span>
                </div>
                {entries.length ? (
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {entries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex justify-between gap-3 text-xs text-ink-2"
                      >
                        <span className="min-w-0 truncate">
                          <Link
                            href={`/tasks/${entry.taskKey}`}
                            className="font-medium text-ink hover:underline"
                          >
                            {entry.taskKey}
                          </Link>{" "}
                          {entry.taskName}
                          {entry.note ? ` — ${entry.note}` : ""}
                        </span>
                        <span className="shrink-0 font-mono">
                          {formatMinutes(entry.minutes)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {canSeeReport && reportFailed ? (
        <ErrorState
          title="Could not load team report"
          message="Your personal timesheet loaded, but the team report failed."
          onRetry={() => void load()}
        />
      ) : canSeeReport && report ? (
        <TeamReportTables report={report} rangeLabel={rangeLabel} />
      ) : null}
    </div>
  );
}
