"use client";

/* Adapted from https://github.com/sadmann7/tablecn/blob/8e2c6961db23e3ac874eb174c920afe1d6740b45/src/components/data-table/data-table.tsx

MIT License
Copyright (c) 2024 Sadman Sakib

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

import {
  flexRender,
  type Column,
  type Table as TanstackTable,
} from "@tanstack/react-table";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  ChevronsUpDownIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import type * as React from "react";

import { Button } from "@kyren/ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@kyren/ui/shadcn/table";
import { cn } from "@kyren/ui/lib/utils";

interface DataTableProps<TData> extends React.ComponentProps<"div"> {
  table: TanstackTable<TData>;
  emptyMessage: string;
  ariaLabel?: string;
  minWidthClass?: string;
  showPagination?: boolean;
  pageSizeOptions?: number[];
  showSelectedCount?: boolean;
  density?: "comfortable" | "compact";
  stickyHeader?: boolean;
  focusedRowId?: string | null;
  footerRow?: React.ReactNode;
}

export function DataTable<TData>({
  table,
  emptyMessage,
  ariaLabel = "Data table",
  minWidthClass = "min-w-[680px]",
  showPagination = true,
  pageSizeOptions,
  showSelectedCount = false,
  density = "comfortable",
  stickyHeader = false,
  focusedRowId,
  footerRow,
  className,
  ...props
}: DataTableProps<TData>) {
  const pageCount = Math.max(1, table.getPageCount());
  const { pageIndex, pageSize } = table.getState().pagination;
  const totalRows = table.getFilteredRowModel().rows.length;
  const selectedCount = table.getFilteredSelectedRowModel().rows.length;
  const showFooter =
    showPagination && (pageSizeOptions ? totalRows > 0 : pageCount > 1);

  return (
    <div
      className={cn("flex w-full flex-col gap-2.5 overflow-auto", className)}
      {...props}
    >
      <div
        className={cn(
          "overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
          stickyHeader && "max-h-[calc(100vh-280px)] overflow-auto",
        )}
      >
        <Table
          aria-label={ariaLabel}
          className={cn(
            minWidthClass,
            density === "compact" && "[&_td]:py-1.5 [&_th]:py-2",
          )}
        >
          <TableHeader
            className={cn(
              "bg-sunken/60 [&_th]:tracking-normal [&_th]:normal-case",
              stickyHeader && "sticky top-0 z-10 bg-sunken/95 backdrop-blur-sm",
            )}
          >
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    aria-sort={
                      header.column.getIsSorted() === "asc"
                        ? "ascending"
                        : header.column.getIsSorted() === "desc"
                          ? "descending"
                          : undefined
                    }
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => {
                const isFocused = focusedRowId === row.id;
                return (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    data-focused={isFocused ? "true" : undefined}
                    className={cn(
                      "transition-colors hover:bg-sunken/35",
                      isFocused && "bg-sunken/40 ring-1 ring-inset ring-ring",
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={table.getVisibleLeafColumns().length}
                  className="h-24 text-center text-sm text-ink-3"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
            {footerRow}
          </TableBody>
        </Table>
      </div>

      {showFooter ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <span className="font-mono text-xs text-ink-3">
            {showSelectedCount
              ? `${selectedCount} of ${totalRows} row(s) selected.`
              : `Page ${pageIndex + 1} of ${pageCount} · ${totalRows} rows`}
          </span>
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            {pageSizeOptions?.length ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-2">Rows per page</span>
                <Select
                  aria-label="Rows per page"
                  value={String(pageSize)}
                  onValueChange={(value) => table.setPageSize(Number(value))}
                >
                  <SelectTrigger
                    aria-label="Rows per page"
                    size="sm"
                    className="h-8 w-[72px] text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent side="top" align="end">
                    {pageSizeOptions.map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <span className="font-mono text-xs text-ink-2">
              Page {pageIndex + 1} of {pageCount}
            </span>
            <div className="flex items-center gap-1">
              {pageSizeOptions ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Go to first page"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.setPageIndex(0)}
                >
                  <ChevronsLeftIcon className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size={pageSizeOptions ? "icon-sm" : "sm"}
                aria-label={pageSizeOptions ? "Go to previous page" : undefined}
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
              >
                <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
                {pageSizeOptions ? null : "Previous"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size={pageSizeOptions ? "icon-sm" : "sm"}
                aria-label={pageSizeOptions ? "Go to next page" : undefined}
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
              >
                {pageSizeOptions ? null : "Next"}
                <ChevronRightIcon className="size-3.5" aria-hidden="true" />
              </Button>
              {pageSizeOptions ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Go to last page"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.setPageIndex(pageCount - 1)}
                >
                  <ChevronsRightIcon className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: {
  column: Column<TData, TValue>;
  title: string;
  className?: string;
}) {
  if (!column.getCanSort()) {
    return (
      <span className={cn("text-xs font-medium text-ink-2", className)}>
        {title}
      </span>
    );
  }

  const sorted = column.getIsSorted();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "-ml-2 h-7 gap-1.5 px-2 text-xs font-medium text-ink-2 hover:bg-hover hover:text-ink",
        sorted && "text-ink",
        className,
      )}
    >
      <span>{title}</span>
      {sorted === "desc" ? (
        <ArrowDownIcon className="size-3.5" aria-hidden="true" />
      ) : sorted === "asc" ? (
        <ArrowUpIcon className="size-3.5" aria-hidden="true" />
      ) : (
        <ChevronsUpDownIcon
          className="size-3.5 text-ink-3"
          aria-hidden="true"
        />
      )}
    </Button>
  );
}

const columnLabelOverrides: Record<string, string> = {
  updatedAt: "Updated",
  createdAt: "Created",
};

function formatColumnLabel<TData>(column: Column<TData, unknown>) {
  const meta = column.columnDef.meta as { label?: string } | undefined;
  if (meta?.label) return meta.label;
  if (columnLabelOverrides[column.id]) return columnLabelOverrides[column.id];
  const spaced = column.id
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : column.id;
}

export function DataTableViewOptions<TData>({
  table,
}: {
  table: TanstackTable<TData>;
}) {
  const hideable = table
    .getAllColumns()
    .filter(
      (column) =>
        typeof column.accessorFn !== "undefined" && column.getCanHide(),
    );

  if (!hideable.length) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5"
        >
          <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
          Columns
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel className="text-xs">
          Toggle columns
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {hideable.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            checked={column.getIsVisible()}
            onCheckedChange={(value) => column.toggleVisibility(Boolean(value))}
          >
            {formatColumnLabel(column)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
