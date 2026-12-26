"use client";

import { Input } from "@kyren/ui/shadcn/input";
import { Button } from "@kyren/ui/shadcn/button";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowUpRightIcon, SearchIcon } from "lucide-react";

import { PriorityMeter, StatusGlyph } from "@kyren/ui/components/status-glyph";
import { cn } from "@kyren/ui/lib/utils";
import { ActorAvatar } from "~/src/components/actor-avatar";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableViewOptions,
} from "~/src/components/data-table/data-table";
import type {
  TaskPriority,
  TaskStatus,
  WorkspaceTask,
} from "~/src/features/tasks/lib/types";
import { paths } from "~/src/lib/paths";

type StatusFilter = "all" | "open" | "in-progress" | "done";

const filterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "in-progress", label: "In progress" },
  { value: "done", label: "Done" },
];

const statusLabel: Record<TaskStatus, string> = {
  backlog: "Backlog",
  todo: "To do",
  "in-progress": "In progress",
  review: "Review",
  done: "Done",
};

const statusRank: Record<TaskStatus, number> = {
  "in-progress": 0,
  review: 1,
  todo: 2,
  backlog: 3,
  done: 4,
};

const priorityRank: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function formatDue(dueAt: string | null) {
  if (!dueAt) return null;
  const d = new Date(dueAt);
  const now = new Date();
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(d.getFullYear() !== now.getFullYear()
      ? { year: "numeric" as const }
      : {}),
  });
}

export function ProjectTasks({
  tasks,
  projectSlug,
}: {
  tasks: WorkspaceTask[];
  projectSlug: string;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const needle = query.trim().toLowerCase();

  const shown = useMemo(() => {
    return tasks.filter((task) => {
      const matchesStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "open"
            ? task.status !== "done"
            : statusFilter === "in-progress"
              ? task.status === "in-progress"
              : task.status === "done";
      const matchesQuery =
        !needle ||
        task.title.toLowerCase().includes(needle) ||
        task.key.toLowerCase().includes(needle) ||
        task.assignee.toLowerCase().includes(needle);
      return matchesStatus && matchesQuery;
    });
  }, [tasks, statusFilter, needle]);

  const columns = useMemo<ColumnDef<WorkspaceTask>[]>(
    () => [
      {
        accessorKey: "key",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Key" />
        ),
        cell: ({ row }) => (
          <Link
            href={paths.task(row.original.key)}
            className="font-mono text-xs font-medium text-ink-2 hover:text-signal hover:underline"
          >
            {row.original.key}
          </Link>
        ),
        enableHiding: false,
      },
      {
        accessorKey: "title",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Task" />
        ),
        cell: ({ row }) => (
          <Link
            href={paths.task(row.original.key)}
            className="flex min-w-0 items-center gap-2 text-sm font-medium text-ink hover:underline"
          >
            <StatusGlyph status={row.original.status} size={14} decorative />
            <span className="truncate">{row.original.title}</span>
          </Link>
        ),
        enableHiding: false,
      },
      {
        id: "status",
        accessorFn: (row) => statusRank[row.status] ?? 99,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-sunken/50 px-2 py-0.5 text-xs text-ink-2">
            <StatusGlyph status={row.original.status} size={12} decorative />
            {statusLabel[row.original.status]}
          </span>
        ),
      },
      {
        id: "priority",
        accessorFn: (row) => priorityRank[row.priority] ?? 99,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Priority" />
        ),
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-2 capitalize">
            <PriorityMeter priority={row.original.priority} />
            {row.original.priority}
          </span>
        ),
      },
      {
        accessorKey: "assignee",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Assignee" />
        ),
        cell: ({ row }) => (
          <span className="flex items-center gap-2 text-xs text-ink-2">
            <ActorAvatar name={row.original.assignee} size={20} />
            <span className="max-w-[120px] truncate">
              {row.original.assignee}
            </span>
          </span>
        ),
      },
      {
        id: "due",
        accessorFn: (row) =>
          row.dueAt ? new Date(row.dueAt).getTime() : undefined,
        sortUndefined: "last",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Due" />
        ),
        cell: ({ row }) => {
          const label = formatDue(row.original.dueAt);
          if (!label) {
            return <span className="font-mono text-xs text-ink-3">—</span>;
          }
          const overdue =
            row.original.status !== "done" &&
            row.original.dueAt &&
            new Date(row.original.dueAt).getTime() < Date.now();
          return (
            <span
              className={cn(
                "font-mono text-xs tabular-nums",
                overdue ? "text-danger-text" : "text-ink-2",
              )}
            >
              {label}
            </span>
          );
        },
      },
    ],
    [],
  );

  const table = useReactTable({
    data: shown,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: { pageSize: 15 },
    },
  });

  const open = tasks.filter((task) => task.status !== "done").length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-hairline bg-surface px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="relative h-8 w-full min-w-0 sm:w-52">
          <SearchIcon
            aria-hidden="true"
            className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter tasks"
            aria-label="Filter tasks"
            className="h-full w-full rounded-lg border border-hairline bg-sunken/40 pr-2.5 pl-8 text-[13px] outline-none placeholder:text-ink-3 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/22"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-hairline bg-sunken/40 p-0.5">
          {filterOptions.map((option) => (
            <Button
              key={option.value}
              type="button"
              variant="custom"
              aria-pressed={statusFilter === option.value}
              onClick={() => setStatusFilter(option.value)}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium transition-colors",
                statusFilter === option.value
                  ? "bg-ink text-ink-inverse"
                  : "text-ink-2 hover:text-ink",
              )}
            >
              {option.label}
            </Button>
          ))}
        </div>

        <span className="font-mono text-xs text-ink-3">{open} open</span>
        <span className="flex-1" />
        <DataTableViewOptions table={table} />
        <Link
          href={paths.tasksForProject(projectSlug)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-hairline bg-surface px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink"
        >
          Open in Tasks
          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <DataTable
        table={table}
        ariaLabel="Project tasks"
        emptyMessage={
          tasks.length
            ? "No tasks match these filters."
            : "No tasks in this project yet."
        }
      />
    </div>
  );
}
