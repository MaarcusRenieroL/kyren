"use client";

import type { Table as TanstackTable } from "@tanstack/react-table";
import type * as React from "react";

import { DataTable as SharedDataTable } from "~/src/components/data-table/data-table";

interface DataTableProps<TData> extends React.ComponentProps<"div"> {
  table: TanstackTable<TData>;
  emptyMessage: string;
}

export function DataTable<TData>({
  table,
  emptyMessage,
  ...props
}: DataTableProps<TData>) {
  return (
    <SharedDataTable
      table={table}
      emptyMessage={emptyMessage}
      ariaLabel="Files"
      minWidthClass="min-w-[760px]"
      showPagination={false}
      {...props}
    />
  );
}
