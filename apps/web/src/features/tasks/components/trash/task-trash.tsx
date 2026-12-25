"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { SearchIcon, Trash2Icon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kyren/ui/shadcn/alert-dialog";
import { ErrorState } from "@kyren/ui/components/error-state";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import {
  DataTable,
  DataTableColumnHeader,
} from "~/src/components/data-table/data-table";
import { ModuleTabs } from "~/src/components/shell/module-section-nav";
import { useAsyncData } from "~/src/lib/use-async-data";

type TrashItem = inferRouterOutputs<AppRouter>["task"]["trash"][number];

function formatDeletedDate(date: Date | null) {
  if (!date) return "—";
  const d = new Date(date);
  const now = new Date();
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(d.getFullYear() !== now.getFullYear()
      ? { year: "numeric" as const }
      : {}),
  });
}

function daysUntilPurge(date: Date | null): number | null {
  if (!date) return null;
  const deletedMs = new Date(date).getTime();
  const elapsedDays = Math.floor((Date.now() - deletedMs) / 86_400_000);
  return Math.max(0, 30 - elapsedDays);
}

/** Deleted tasks the person could bring back, newest first. */
export function TaskTrash() {
  const trpc = useTrpcClient();
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<{
    key: string;
    action: "restore" | "purge";
  } | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<TrashItem | null>(null);
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const trash = useAsyncData(() => trpc.task.trash.query(), [trpc, version], {
    keepPreviousData: true,
  });

  async function restore(key: string) {
    setBusy({ key, action: "restore" });

    try {
      await trpc.task.restoreByKey.mutate({ key });
      toastSuccess(`${key} restored`);
      setVersion((value) => value + 1);
    } catch (error) {
      toastError(error, "Could not restore the task.");
    } finally {
      setBusy(null);
    }
  }

  async function purge(key: string) {
    setBusy({ key, action: "purge" });

    try {
      await trpc.task.purgeByKey.mutate({ key });
      toastSuccess(`${key} permanently deleted`);
      setVersion((value) => value + 1);
    } catch (error) {
      toastError(error, "Could not permanently delete the task.");
    } finally {
      setBusy(null);
    }
  }

  const filtered = useMemo(() => {
    const items = trash.data ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter(
      (item) =>
        item.key.toLowerCase().includes(needle) ||
        item.name.toLowerCase().includes(needle) ||
        item.projectName.toLowerCase().includes(needle),
    );
  }, [trash.data, query]);

  const columns = useMemo<ColumnDef<TrashItem>[]>(
    () => [
      {
        accessorKey: "key",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Key" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-ink-3">
            {row.original.key}
          </span>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Task" />
        ),
        cell: ({ row }) => (
          <span className="block max-w-[380px] truncate text-sm font-medium text-ink">
            {row.original.name}
          </span>
        ),
      },
      {
        accessorKey: "projectName",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Project" />
        ),
        cell: ({ row }) => (
          <span className="text-xs text-ink-2">{row.original.projectName}</span>
        ),
      },
      {
        id: "deletedAt",
        accessorFn: (row) =>
          row.deletedAt ? new Date(row.deletedAt).getTime() : 0,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Deleted" />
        ),
        cell: ({ row }) => {
          const daysLeft = daysUntilPurge(row.original.deletedAt);
          return (
            <div className="flex flex-col">
              <span className="font-mono text-xs text-ink-3">
                {formatDeletedDate(row.original.deletedAt)}
              </span>
              {daysLeft !== null ? (
                <span className="font-mono text-[10px] text-ink-3">
                  {daysLeft === 0 ? "Purges soon" : `${daysLeft}d left`}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy !== null}
              aria-label={`Restore ${row.original.key}`}
              onClick={() => void restore(row.original.key)}
            >
              {busy?.key === row.original.key && busy.action === "restore"
                ? "Restoring…"
                : "Restore"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy !== null}
              aria-label={`Delete forever ${row.original.key}`}
              onClick={() => setPurgeTarget(row.original)}
              className="text-danger hover:bg-danger-subtle hover:text-danger"
            >
              {busy?.key === row.original.key && busy.action === "purge"
                ? "Deleting…"
                : "Delete forever"}
            </Button>
          </div>
        ),
        enableSorting: false,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 15 } },
  });

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-col">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="font-display text-[length:var(--title-size)] leading-[1.1] text-ink">
            Deleted tasks
          </h1>
          <Link href="/tasks" className="text-sm text-ink-2 hover:underline">
            Back to tasks
          </Link>
        </div>
        <ModuleTabs className="mt-4" />
      </div>

      {trash.error ? (
        <ErrorState
          title="Could not load deleted tasks"
          message="Your deleted tasks are safe. Try again in a moment."
          onRetry={() => setVersion((value) => value + 1)}
        />
      ) : !trash.data ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : trash.data.length === 0 ? (
        <EmptyState
          icon={<Trash2Icon className="size-4" aria-hidden="true" />}
          title="Trash is empty"
          description="Nothing here. Tasks you delete, and have permission to restore, appear here."
        />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative h-9 w-full sm:w-64">
              <SearchIcon
                aria-hidden="true"
                className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter deleted tasks"
                aria-label="Filter deleted tasks"
                className="h-full w-full rounded-lg border border-hairline bg-surface pr-2.5 pl-8 text-[13px]"
              />
            </div>
            <span className="font-mono text-xs text-ink-3">
              {filtered.length} {filtered.length === 1 ? "task" : "tasks"}
            </span>
          </div>

          <DataTable
            table={table}
            ariaLabel="Deleted tasks"
            emptyMessage="No deleted tasks match your filter."
          />
        </div>
      )}

      <AlertDialog
        open={Boolean(purgeTarget)}
        onOpenChange={(open) => {
          if (!open) setPurgeTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {purgeTarget?.key} forever?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the task and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (!purgeTarget) return;
                const key = purgeTarget.key;
                setPurgeTarget(null);
                void purge(key);
              }}
            >
              Delete forever
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
