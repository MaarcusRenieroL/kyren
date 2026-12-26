"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { FolderKanbanIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";
import {
  DataTable,
  DataTableColumnHeader,
  DataTableViewOptions,
} from "~/src/components/data-table/data-table";
import { paths } from "~/src/lib/paths";
import { Contributors, Star, StatusPill } from "./status-pill";
import {
  formatUpdated,
  healthLabel,
  projectHealth,
  tintFor,
  type ProjectListItem,
} from "./types";

export function ProjectsDataTable({
  projects,
  favoriteIds,
  onToggleFavorite,
  sortKey,
}: {
  projects: ProjectListItem[];
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  sortKey?: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

  useEffect(() => {
    setSorting([]);
  }, [sortKey]);

  const columns = useMemo<ColumnDef<ProjectListItem>[]>(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Project" />
        ),
        cell: ({ row }) => {
          const project = row.original;
          return (
            <div className="flex min-w-0 items-center gap-3 py-0.5">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline text-ink",
                  tintFor(project.id),
                )}
              >
                <FolderKanbanIcon className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Link
                  href={paths.project(project.slug)}
                  className="block truncate text-sm font-medium text-ink hover:underline"
                >
                  {project.name}
                </Link>
                <p className="truncate font-mono text-xs text-ink-3">
                  {project.taskKeyPrefix ?? project.slug}
                  {project.description ? (
                    <span className="hidden font-sans sm:inline">
                      {" · "}
                      {project.description}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
          );
        },
        enableHiding: false,
      },
      {
        id: "progress",
        accessorFn: (row) => {
          if (row.totalTasks == null) return -1;
          return row.totalTasks ? (row.doneTasks ?? 0) / row.totalTasks : 0;
        },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Progress" />
        ),
        cell: ({ row }) => {
          const project = row.original;
          if (project.totalTasks == null) {
            return <span className="font-mono text-xs text-ink-3">—</span>;
          }
          const total = project.totalTasks;
          const done = project.doneTasks ?? 0;
          const pct = total ? Math.round((done / total) * 100) : 0;

          return (
            <div className="flex w-32 items-center gap-2">
              <span
                role="progressbar"
                aria-label={`${done} of ${total} tasks done`}
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/60"
              >
                <span
                  className="block h-full rounded-full bg-status-done transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </span>
              <span className="w-10 text-right font-mono text-xs text-ink-2 tabular-nums">
                {done}/{total}
              </span>
            </div>
          );
        },
      },
      {
        id: "health",
        accessorFn: (row) => healthLabel[projectHealth(row)],
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Health" />
        ),
        cell: ({ row }) => <StatusPill project={row.original} />,
      },
      {
        id: "team",
        accessorFn: (row) => row.teamName ?? "Workspace level",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Team" />
        ),
        cell: ({ row }) => (
          <span className="block max-w-[140px] truncate text-xs text-ink-2">
            {row.original.teamName ?? "Workspace level"}
          </span>
        ),
      },
      {
        id: "contributors",
        accessorFn: (row) => (row.contributors ?? []).join(", "),
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Contributors" />
        ),
        cell: ({ row }) => (
          <Contributors names={row.original.contributors ?? []} />
        ),
      },
      {
        id: "updated",
        accessorFn: (row) => new Date(row.updatedAt).getTime(),
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Updated" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-ink-3 tabular-nums">
            {formatUpdated(row.original.updatedAt)}
          </span>
        ),
      },
      {
        id: "favorite",
        header: () => <span className="sr-only">Favorite</span>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Star
              project={row.original}
              active={favoriteIds.includes(row.original.id)}
              onToggle={onToggleFavorite}
            />
          </div>
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [favoriteIds, onToggleFavorite],
  );

  const table = useReactTable({
    data: projects,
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

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <DataTableViewOptions table={table} />
      </div>
      <DataTable
        table={table}
        ariaLabel="Projects"
        emptyMessage="No projects to display."
      />
    </div>
  );
}
