"use client";

import type { FC } from "react";
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpIcon, ArrowUpDownIcon } from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import type { FileSort, Folder, LibraryFile } from "./types";
import { formatSize, dateFormat } from "./types";
import { FileThumb } from "./file-thumb";
import { FileActions, FileName } from "./file-actions";
import { DataTable } from "./tablecn-data-table";

type FilesViewProps = {
  files: LibraryFile[];
  folders: Folder[];
  renaming: string | null;
  savingRename?: boolean;
  movingId?: string | null;
  deleting?: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  onStartRename: (file: LibraryFile) => void;
  onSaveRename: (file: LibraryFile) => void;
  onCancelRename: () => void;
  onMove: (file: LibraryFile, target: string) => void;
  onRemove: (file: LibraryFile) => void;
};

type FilesTableProps = FilesViewProps & {
  sort: FileSort;
  columnVisibility: Record<string, boolean>;
  emptyMessage: string;
  onSort: (next: FileSort) => void;
};

type FilesTableMeta = {
  sort: FileSort;
  onSort: (next: FileSort) => void;
  folders: Folder[];
  renaming: string | null;
  savingRename: boolean;
  movingId: string | null;
  deleting: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  onStartRename: (file: LibraryFile) => void;
  onSaveRename: (file: LibraryFile) => void;
  onCancelRename: () => void;
  onMove: (file: LibraryFile, target: string) => void;
  onRemove: (file: LibraryFile) => void;
};

function SortableHeaderButton({
  column,
  label,
  meta,
}: {
  column: FileSort["column"];
  label: string;
  meta: FilesTableMeta;
}) {
  const sorted = meta.sort.column === column;
  const Icon = !sorted
    ? ArrowUpDownIcon
    : meta.sort.descending
      ? ArrowDownIcon
      : ArrowUpIcon;

  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-2 font-semibold"
      onClick={() =>
        meta.onSort({
          column,
          descending: sorted ? !meta.sort.descending : false,
        })
      }
    >
      {label}
      <Icon aria-hidden />
    </Button>
  );
}

const tableColumns: ColumnDef<LibraryFile>[] = [
  {
    accessorKey: "name",
    header: ({ table }) => (
      <SortableHeaderButton
        column="name"
        label="Name"
        meta={table.options.meta as FilesTableMeta}
      />
    ),
    cell: ({ row: { original: file }, table }) => {
      const meta = table.options.meta as FilesTableMeta;
      return (
        <div className="flex min-w-56 max-w-96 items-center gap-3">
          <FileThumb file={file} compact />
          <FileName
            file={file}
            isRenaming={meta.renaming === file.id}
            savingRename={meta.savingRename}
            draft={meta.draft}
            onDraftChange={meta.onDraftChange}
            onSaveRename={meta.onSaveRename}
            onCancelRename={meta.onCancelRename}
          />
        </div>
      );
    },
  },
  {
    accessorKey: "mimeType",
    header: ({ table }) => (
      <SortableHeaderButton
        column="mimeType"
        label="Type"
        meta={table.options.meta as FilesTableMeta}
      />
    ),
    cell: ({ row }) => row.original.mimeType,
  },
  {
    accessorKey: "size",
    header: ({ table }) => (
      <SortableHeaderButton
        column="size"
        label="Size"
        meta={table.options.meta as FilesTableMeta}
      />
    ),
    cell: ({ row }) => formatSize(row.original.size),
  },
  {
    accessorKey: "uploadedBy",
    header: ({ table }) => (
      <SortableHeaderButton
        column="uploadedBy"
        label="Uploaded by"
        meta={table.options.meta as FilesTableMeta}
      />
    ),
    cell: ({ row }) => row.original.uploadedBy ?? "—",
  },
  {
    accessorKey: "createdAt",
    header: ({ table }) => (
      <SortableHeaderButton
        column="createdAt"
        label="Uploaded"
        meta={table.options.meta as FilesTableMeta}
      />
    ),
    cell: ({ row }) => dateFormat.format(new Date(row.original.createdAt)),
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row, table }) => {
      const meta = table.options.meta as FilesTableMeta;
      return (
        <FileActions
          file={row.original}
          folders={meta.folders}
          busy={
            meta.movingId === row.original.id ||
            meta.deleting ||
            meta.savingRename
          }
          onMove={meta.onMove}
          onStartRename={meta.onStartRename}
          onRemove={meta.onRemove}
        />
      );
    },
  },
];

export function FilesTableView({
  files,
  folders,
  renaming,
  savingRename = false,
  movingId = null,
  deleting = false,
  draft,
  onDraftChange,
  onStartRename,
  onSaveRename,
  onCancelRename,
  onMove,
  onRemove,
  sort,
  columnVisibility,
  emptyMessage,
  onSort,
}: FilesTableProps) {
  const meta: FilesTableMeta = {
    sort,
    onSort,
    folders,
    renaming,
    savingRename,
    movingId,
    deleting,
    draft,
    onDraftChange,
    onStartRename,
    onSaveRename,
    onCancelRename,
    onMove,
    onRemove,
  };

  // The library query filters and sorts before paginating.
  const table = useReactTable({
    data: files,
    columns: tableColumns,
    meta,
    state: {
      columnVisibility,
      sorting: [{ id: sort.column, desc: sort.descending }],
    },
    manualSorting: true,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (file) => file.id,
  });

  return <DataTable table={table} emptyMessage={emptyMessage} />;
}

export const FilesGridView: FC<FilesViewProps> = ({
  files,
  folders,
  renaming,
  savingRename = false,
  movingId = null,
  deleting = false,
  draft,
  onDraftChange,
  onStartRename,
  onSaveRename,
  onCancelRename,
  onMove,
  onRemove,
}) => {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex flex-col overflow-hidden rounded-xl border border-hairline"
        >
          <div className="aspect-4/3 overflow-hidden">
            <FileThumb file={file} large />
          </div>
          <div className="flex flex-col gap-1 p-3">
            <FileName
              file={file}
              isRenaming={renaming === file.id}
              savingRename={savingRename}
              draft={draft}
              onDraftChange={onDraftChange}
              onSaveRename={onSaveRename}
              onCancelRename={onCancelRename}
            />
            <span className="text-xs text-ink-3">{formatSize(file.size)}</span>
            <FileActions
              file={file}
              folders={folders}
              busy={movingId === file.id || deleting || savingRename}
              onMove={onMove}
              onStartRename={onStartRename}
              onRemove={onRemove}
            />
          </div>
        </li>
      ))}
    </ul>
  );
};
