"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type FC,
  type ReactNode,
  type RefObject,
} from "react";
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { CheckSquareIcon, ClockIcon, EyeIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { PriorityMeter, StatusGlyph } from "@kyren/ui/components/status-glyph";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";

import {
  DataTable,
  DataTableColumnHeader,
} from "~/src/components/data-table/data-table";
import {
  usePermission,
  useReachable,
} from "~/src/components/permissions/permission-provider";
import {
  priorityLabels,
  statusLabels,
  statusOrder,
} from "~/src/features/tasks/lib/constants";
import { formatMinutes } from "~/src/features/tasks/lib/format";
import type {
  BulkChange,
  TaskPriority,
  TaskStatus,
  WorkspaceTask,
} from "~/src/features/tasks/lib/types";
import { paths } from "~/src/lib/paths";
import { BlockedChip } from "./blocked-chip";
import { BulkBar } from "./bulk-bar";
import { EmptyTasks } from "./empty-tasks";
import type { TableDensity } from "./task-workspace-header";
import { TaskPeekSheet } from "./task-peek-sheet";
import {
  InlineAssigneeCell,
  InlineDueDateCell,
  TaskRowActionsMenu,
  type MemberOption,
} from "./tasks-table-inline-cells";
import { TasksTableQuickCreateRow } from "./tasks-table-quick-create";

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

type Props = {
  tasks: WorkspaceTask[];
  projectScoped?: boolean;
  defaultProjectId?: string;
  density?: TableDensity;
  columnVisibility?: VisibilityState;
  onColumnVisibilityChange?: OnChangeFn<VisibilityState>;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onTasksChange?: (tasks: WorkspaceTask[], change: BulkChange) => void;
  onTasksDelete?: (tasks: WorkspaceTask[]) => void;
  onTaskCreated?: () => void | Promise<void>;
  empty?: ReactNode;
};

export const TasksDataTable: FC<Props> = ({
  tasks,
  projectScoped = false,
  defaultProjectId,
  density = "comfortable",
  columnVisibility: controlledVisibility,
  onColumnVisibilityChange,
  pageSize: controlledPageSize = 20,
  onPageSizeChange,
  searchInputRef,
  onTasksChange,
  onTasksDelete,
  onTaskCreated,
  empty,
}) => {
  const router = useRouter();
  const trpc = useTrpcClient();
  const scopedAssign = usePermission(
    "tasks.assign",
    defaultProjectId ? { projectId: defaultProjectId } : undefined,
  );
  const reachableAssign = useReachable("tasks.assign");
  const canAssign = defaultProjectId ? scopedAssign : reachableAssign;

  const scopedCreate = usePermission(
    "tasks.create",
    defaultProjectId ? { projectId: defaultProjectId } : undefined,
  );
  const reachableCreate = useReachable("tasks.create");
  const canCreate = defaultProjectId ? scopedCreate : reachableCreate;

  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [internalVisibility, setInternalVisibility] = useState<VisibilityState>(
    {
      timeSpentMinutes: false,
      teamName: false,
    },
  );
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: controlledPageSize,
  });
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [peekTaskKey, setPeekTaskKey] = useState<string | null>(null);
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const [quickCreateActive, setQuickCreateActive] = useState(false);

  const columnVisibility = controlledVisibility ?? internalVisibility;
  const handleVisibilityChange: OnChangeFn<VisibilityState> =
    onColumnVisibilityChange ?? setInternalVisibility;

  useEffect(() => {
    setPagination((prev) =>
      prev.pageSize === controlledPageSize
        ? prev
        : { pageIndex: 0, pageSize: controlledPageSize },
    );
  }, [controlledPageSize]);

  useEffect(() => {
    if (!canAssign) return;
    let live = true;
    trpc.member.getMembers
      .query()
      .then((rows) => {
        if (live) {
          setMembers(
            rows.map((row) => ({
              id: row.id,
              userId: row.userId,
              name: row.name,
            })),
          );
        }
      })
      .catch(() => {
        if (live) setMembers([]);
      });
    return () => {
      live = false;
    };
  }, [canAssign, trpc]);

  const selectable = Boolean(onTasksChange || onTasksDelete);

  useEffect(() => {
    const visibleIds = new Set(tasks.map((t) => t.id));
    setRowSelection((prev) => {
      const next: RowSelectionState = {};
      let changed = false;
      for (const [id, isSel] of Object.entries(prev)) {
        if (isSel && visibleIds.has(id)) {
          next[id] = true;
        } else if (isSel) {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setFocusedRowId((prev) => (prev && visibleIds.has(prev) ? prev : null));
    setPagination((prev) => {
      const maxPage = Math.max(0, Math.ceil(tasks.length / prev.pageSize) - 1);
      return prev.pageIndex > maxPage ? { ...prev, pageIndex: maxPage } : prev;
    });
  }, [tasks]);

  useEffect(() => {
    if (!focusedRowId) return;
    const el = document.querySelector<HTMLElement>(
      '[data-testid="task-list"] [data-focused="true"]',
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [focusedRowId]);

  const peekTask = useMemo(
    () =>
      peekTaskKey ? (tasks.find((t) => t.key === peekTaskKey) ?? null) : null,
    [peekTaskKey, tasks],
  );

  const columns = useMemo<ColumnDef<WorkspaceTask>[]>(() => {
    const cols: ColumnDef<WorkspaceTask>[] = [];

    if (selectable) {
      cols.push({
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() ? "indeterminate" : false)
            }
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(Boolean(value))
            }
            aria-label="Select all tasks"
            className="cursor-pointer"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            aria-label={`Select ${row.original.key}`}
            className="cursor-pointer"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      });
    }

    cols.push(
      {
        accessorKey: "key",
        meta: { label: "Key" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Key" />
        ),
        sortingFn: (a, b) =>
          a.original.key.localeCompare(b.original.key, undefined, {
            numeric: true,
          }),
        cell: ({ row }) => (
          <span className="font-mono text-xs whitespace-nowrap text-ink-3">
            {row.original.key}
          </span>
        ),
      },
      {
        accessorKey: "title",
        meta: { label: "Title" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Title" />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const task = row.original;
          const done = task.status === "done";
          return (
            <div className="group/title flex min-w-0 max-w-[460px] items-center gap-2">
              {!projectScoped ? (
                <span
                  title={task.projectName}
                  className="hidden shrink-0 rounded-sm border border-hairline px-1.5 py-px font-mono text-[10px] text-ink-3 sm:inline-block"
                >
                  {task.key.split("-")[0]}
                </span>
              ) : null}
              <Link
                href={paths.task(task.key)}
                className={cn(
                  "min-w-0 truncate text-sm font-medium text-ink outline-none hover:underline focus-visible:underline",
                  done && "text-ink-3 line-through",
                )}
              >
                {task.title}
              </Link>
              {done ? null : <BlockedChip blockedBy={task.blockedBy} />}
              {task.subtaskCount && task.subtaskCount.total > 0 ? (
                <span
                  title={`${task.subtaskCount.done} of ${task.subtaskCount.total} subtasks completed`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-hairline bg-sunken px-1.5 py-px font-mono text-[11px] text-ink-2"
                >
                  <CheckSquareIcon className="size-3 text-ink-3" />
                  {task.subtaskCount.done}/{task.subtaskCount.total}
                </span>
              ) : null}
              {task.estimatePoints ? (
                <span className="hidden shrink-0 rounded-sm border border-hairline bg-sunken px-1.5 py-px font-mono text-[11px] text-ink-3 lg:inline-flex">
                  {task.estimatePoints}pts
                </span>
              ) : null}
              <button
                type="button"
                aria-label={`Quick peek ${task.key}`}
                onClick={() => setPeekTaskKey(task.key)}
                className="ml-auto hidden shrink-0 items-center gap-1 rounded border border-hairline bg-surface px-1.5 py-0.5 text-[11px] text-ink-2 opacity-0 transition-opacity hover:text-ink group-hover/title:inline-flex focus-visible:inline-flex focus-visible:opacity-100"
              >
                <EyeIcon className="size-3" />
                Peek
              </button>
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        meta: { label: "Status" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        sortingFn: (a, b) =>
          statusRank[a.original.status] - statusRank[b.original.status],
        cell: ({ row }) => {
          const task = row.original;
          if (!onTasksChange) {
            return (
              <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-ink-2">
                <StatusGlyph status={task.status} size={12} decorative />
                <span>{statusLabels[task.status]}</span>
              </span>
            );
          }

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Change status for ${task.key}`}
                  className="h-7 gap-1.5 px-2 text-xs font-normal whitespace-nowrap text-ink-2 hover:text-ink"
                >
                  <StatusGlyph status={task.status} size={12} decorative />
                  <span>{statusLabels[task.status]}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuRadioGroup
                  value={task.status}
                  onValueChange={(value) =>
                    onTasksChange([task], { status: value as TaskStatus })
                  }
                >
                  {statusOrder.map((status) => (
                    <DropdownMenuRadioItem key={status} value={status}>
                      <StatusGlyph status={status} size={12} decorative />
                      {statusLabels[status]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
      {
        accessorKey: "priority",
        meta: { label: "Priority" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Priority" />
        ),
        sortingFn: (a, b) =>
          priorityRank[a.original.priority] - priorityRank[b.original.priority],
        cell: ({ row }) => {
          const task = row.original;
          if (!onTasksChange) {
            return (
              <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-ink-2">
                <PriorityMeter priority={task.priority} />
                <span>{priorityLabels[task.priority]}</span>
              </span>
            );
          }

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Change priority for ${task.key}`}
                  className="h-7 gap-1.5 px-2 text-xs font-normal whitespace-nowrap text-ink-2 hover:text-ink"
                >
                  <PriorityMeter priority={task.priority} />
                  <span>{priorityLabels[task.priority]}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuRadioGroup
                  value={task.priority}
                  onValueChange={(value) =>
                    onTasksChange([task], { priority: value as TaskPriority })
                  }
                >
                  {(["high", "medium", "low"] as const).map((priority) => (
                    <DropdownMenuRadioItem key={priority} value={priority}>
                      {priorityLabels[priority]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
      {
        accessorKey: "assignee",
        meta: { label: "Assignee" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Assignee" />
        ),
        cell: ({ row }) => (
          <InlineAssigneeCell
            task={row.original}
            members={members}
            canEdit={canAssign && Boolean(onTasksChange)}
            onChange={onTasksChange}
          />
        ),
      },
      {
        accessorKey: "dueAt",
        meta: { label: "Due date" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Due" />
        ),
        sortingFn: (a, b) => {
          const left = a.original.dueAt
            ? new Date(a.original.dueAt).getTime()
            : Infinity;
          const right = b.original.dueAt
            ? new Date(b.original.dueAt).getTime()
            : Infinity;
          return left - right;
        },
        cell: ({ row }) => (
          <InlineDueDateCell
            task={row.original}
            canEdit={Boolean(onTasksChange)}
            onChange={onTasksChange}
          />
        ),
      },
      {
        accessorKey: "timeSpentMinutes",
        meta: { label: "Time logged" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Time" />
        ),
        cell: ({ row }) => {
          const mins = row.original.timeSpentMinutes ?? 0;
          return mins > 0 ? (
            <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-2">
              <ClockIcon className="size-3 text-ink-3" />
              {formatMinutes(mins)}
            </span>
          ) : (
            <span className="font-mono text-xs text-ink-3">—</span>
          );
        },
      },
      {
        accessorKey: "teamName",
        meta: { label: "Team" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Team" />
        ),
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap text-ink-2">
            {row.original.teamName ?? "—"}
          </span>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TaskRowActionsMenu
            task={row.original}
            onPeek={(t) => setPeekTaskKey(t.key)}
            onDelete={onTasksDelete}
          />
        ),
      },
    );

    return cols;
  }, [
    selectable,
    projectScoped,
    onTasksChange,
    onTasksDelete,
    members,
    canAssign,
  ]);

  const table = useReactTable({
    data: tasks,
    columns,
    getRowId: (row) => row.id,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
      pagination,
    },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: handleVisibilityChange,
    onPaginationChange: (updater) => {
      setPagination((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (next.pageSize !== prev.pageSize) {
          onPageSizeChange?.(next.pageSize);
        }
        return next;
      });
    },
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const visibleRows = table.getRowModel().rows;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName ?? "").toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable ||
        Boolean(
          target?.closest(
            "[role='dialog'], [role='menu'], [role='listbox'], [role='radiogroup']",
          ),
        )
      ) {
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef?.current?.focus();
        return;
      }

      if (e.key === "c" && canCreate) {
        e.preventDefault();
        setQuickCreateActive(true);
        return;
      }

      if (e.key === "j" || e.key === "ArrowDown") {
        if (!visibleRows.length) return;
        e.preventDefault();
        const idx = visibleRows.findIndex((r) => r.id === focusedRowId);
        const next =
          idx === -1
            ? visibleRows[0]
            : visibleRows[Math.min(visibleRows.length - 1, idx + 1)];
        if (next) setFocusedRowId(next.id);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        if (!visibleRows.length) return;
        e.preventDefault();
        const idx = visibleRows.findIndex((r) => r.id === focusedRowId);
        const next =
          idx === -1
            ? visibleRows[visibleRows.length - 1]
            : visibleRows[Math.max(0, idx - 1)];
        if (next) setFocusedRowId(next.id);
      } else if (e.key === "x" && focusedRowId && selectable) {
        e.preventDefault();
        setRowSelection((prev) => ({
          ...prev,
          [focusedRowId]: !prev[focusedRowId],
        }));
      } else if (e.key === "Enter" && focusedRowId) {
        const focusedTask = visibleRows.find(
          (r) => r.id === focusedRowId,
        )?.original;
        if (focusedTask && !target?.closest("a, button")) {
          e.preventDefault();
          setPeekTaskKey(focusedTask.key);
        }
      } else if (e.key === "o" && focusedRowId) {
        const focusedTask = visibleRows.find(
          (r) => r.id === focusedRowId,
        )?.original;
        if (focusedTask) {
          e.preventDefault();
          router.push(paths.task(focusedTask.key));
        }
      } else if (e.key === "Escape") {
        if (peekTaskKey) {
          setPeekTaskKey(null);
        } else if (Object.values(rowSelection).some(Boolean)) {
          setRowSelection({});
        } else if (focusedRowId) {
          setFocusedRowId(null);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    canCreate,
    focusedRowId,
    peekTaskKey,
    router,
    rowSelection,
    searchInputRef,
    selectable,
    visibleRows,
  ]);

  if (!tasks.length) {
    return (
      empty ?? (
        <EmptyTasks
          onTaskCreated={onTaskCreated}
          defaultProjectId={defaultProjectId}
        />
      )
    );
  }

  const chosen = table
    .getFilteredSelectedRowModel()
    .rows.map((r) => r.original);

  return (
    <div className="flex flex-col gap-2.5" data-testid="task-list">
      <DataTable
        table={table}
        ariaLabel="Tasks table"
        emptyMessage="No tasks match your filters."
        pageSizeOptions={[10, 20, 30, 50]}
        showSelectedCount={selectable}
        density={density}
        stickyHeader
        focusedRowId={focusedRowId}
        footerRow={
          canCreate ? (
            <TasksTableQuickCreateRow
              colSpan={table.getVisibleLeafColumns().length}
              defaultProjectId={defaultProjectId}
              active={quickCreateActive}
              onActiveChange={setQuickCreateActive}
              onTaskCreated={onTaskCreated}
            />
          ) : null
        }
      />

      {chosen.length > 0 ? (
        <BulkBar
          selected={chosen}
          onChange={onTasksChange}
          onDelete={onTasksDelete}
          onClear={() => setRowSelection({})}
        />
      ) : null}

      <TaskPeekSheet
        task={peekTask}
        open={Boolean(peekTask)}
        onOpenChange={(open) => {
          if (!open) setPeekTaskKey(null);
        }}
        members={members}
        canAssign={canAssign}
        onTasksChange={onTasksChange}
        onTaskUpdated={onTaskCreated}
      />
    </div>
  );
};
