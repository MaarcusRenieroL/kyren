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
} from "@tanstack/react-table";
import { ArrowUpRightIcon, FileTextIcon, SearchIcon } from "lucide-react";
import { useTrpcClient } from "@kyren/api/react";
import { Input } from "@kyren/ui/shadcn/input";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { ActorAvatar } from "~/src/components/actor-avatar";
import {
  DataTable,
  DataTableColumnHeader,
} from "~/src/components/data-table/data-table";
import { getDocTitle, type DocsListItem } from "~/src/features/docs/lib/docs";
import { paths } from "~/src/lib/paths";

function formatDocDate(date: Date) {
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

export function ProjectDocsList({ projectId }: { projectId: string }) {
  const trpc = useTrpcClient();
  const [docs, setDocs] = useState<DocsListItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);

  useEffect(() => {
    let isMounted = true;
    setFailed(false);
    setDocs(null);

    trpc.docs.getAll
      .query({ projectId })
      .then((data) => {
        if (isMounted) {
          setDocs(data);
        }
      })
      .catch(() => isMounted && setFailed(true));

    return () => {
      isMounted = false;
    };
  }, [projectId, trpc]);

  const filteredDocs = useMemo(() => {
    const list = docs ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (doc) =>
        getDocTitle(doc.title).toLowerCase().includes(q) ||
        (doc.createdBy ?? "").toLowerCase().includes(q),
    );
  }, [docs, query]);

  const columns = useMemo<ColumnDef<DocsListItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Document" />
        ),
        cell: ({ row }) => {
          const doc = row.original;
          return (
            <div className="min-w-0 py-0.5">
              <Link
                href={paths.doc(doc.slug)}
                className="flex items-center gap-2 text-sm font-medium text-ink hover:underline"
              >
                <FileTextIcon
                  className="size-3.5 shrink-0 text-ink-3"
                  aria-hidden="true"
                />
                <span className="truncate">{getDocTitle(doc.title)}</span>
              </Link>
              {doc.excerpt ? (
                <p className="mt-0.5 truncate pl-5.5 text-xs text-ink-3">
                  {doc.excerpt}
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "author",
        accessorFn: (row) => row.createdBy ?? "Unknown",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Author" />
        ),
        cell: ({ row }) => {
          const name = row.original.createdBy ?? "Unknown";
          return (
            <span className="flex items-center gap-2 text-xs text-ink-2">
              <ActorAvatar name={name} size={20} />
              <span className="max-w-[140px] truncate">{name}</span>
            </span>
          );
        },
      },
      {
        id: "updated",
        accessorFn: (row) => new Date(row.updatedAt).getTime(),
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Updated" />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-ink-3 tabular-nums">
            {formatDocDate(row.original.updatedAt)}
          </span>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: filteredDocs,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: { pageSize: 10 },
    },
  });

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-hairline/80 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-6 py-3.5">
        <div className="flex items-center gap-2.5">
          <FileTextIcon className="size-4 text-ink-3" aria-hidden="true" />
          <h2 className="text-[15px] font-semibold text-ink">Project docs</h2>
          {docs ? (
            <span className="rounded-full border border-hairline bg-surface px-2.5 py-0.5 font-mono text-[11px] text-ink-2">
              {docs.length}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {docs && docs.length > 0 ? (
            <div className="relative h-8 w-44 sm:w-52">
              <SearchIcon
                aria-hidden="true"
                className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter docs"
                aria-label="Filter docs"
                className="h-full w-full rounded-lg border border-hairline bg-surface pr-2.5 pl-8 text-xs outline-none placeholder:text-ink-3 focus-visible:border-ring"
              />
            </div>
          ) : null}
          <Link
            href={paths.docs()}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-hairline bg-surface px-2.5 text-xs font-medium text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink"
          >
            Open in Docs
            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="p-5">
        {failed ? (
          <p className="text-sm text-ink-2">
            Docs could not be loaded. They are safe; reload to try again.
          </p>
        ) : !docs ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : !docs.length ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-xl border border-hairline bg-sunken text-ink-3">
              <FileTextIcon className="size-4" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-ink">
              No docs linked to this project
            </p>
            <p className="text-xs text-ink-3">
              Link a doc to this project from Docs to see it listed here.
            </p>
          </div>
        ) : (
          <DataTable
            table={table}
            ariaLabel="Project docs"
            minWidthClass="min-w-[520px]"
            emptyMessage="No docs match your filter."
          />
        )}
      </div>
    </section>
  );
}
