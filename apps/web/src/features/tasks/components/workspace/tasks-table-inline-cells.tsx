"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  EyeIcon,
  Link2Icon,
  MoreHorizontalIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";

import { toastSuccess } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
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
import { Button } from "@kyren/ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@kyren/ui/shadcn/popover";

import { ActorAvatar } from "~/src/components/actor-avatar";
import { DueDate } from "~/src/components/due-date";
import type { BulkChange, WorkspaceTask } from "~/src/features/tasks/lib/types";
import { paths } from "~/src/lib/paths";
import {
  dueFromDateInput,
  getDateInputValue,
} from "../task-detail/task-detail-utils";

export type MemberOption = {
  id: string;
  userId: string;
  name: string;
};

function addDaysInput(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return getDateInputValue(d);
}

/** Inline assignee popover cell for the tasks data table. */
export function InlineAssigneeCell({
  task,
  members,
  canEdit,
  onChange,
}: {
  task: WorkspaceTask;
  members: MemberOption[];
  canEdit: boolean;
  onChange?: (tasks: WorkspaceTask[], change: BulkChange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const assigned = task.assignee !== "Unassigned";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => m.name.toLowerCase().includes(q));
  }, [members, query]);

  const content = (
    <span className="inline-flex items-center gap-2 text-xs whitespace-nowrap text-ink-2">
      {assigned ? (
        <ActorAvatar name={task.assignee} size={20} />
      ) : (
        <span
          aria-hidden="true"
          className="size-5 shrink-0 rounded-full border border-dashed border-hairline-strong"
        />
      )}
      <span className={cn(!assigned && "text-ink-3")}>{task.assignee}</span>
    </span>
  );

  if (!canEdit || !onChange) {
    return content;
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Change assignee for ${task.key}`}
          className="h-7 px-1.5 font-normal hover:bg-hover"
        >
          {content}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0" align="start">
        <div className="border-b border-hairline p-1.5">
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-ink-3"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Assign to..."
              aria-label="Filter members"
              className="h-7 pl-7 text-xs"
              autoFocus
            />
          </div>
        </div>
        <div className="max-h-56 overflow-y-auto p-1">
          <button
            type="button"
            onClick={() => {
              onChange([task], {
                assignedToMemberId: null,
                assignee: "Unassigned",
                assigneeUserId: null,
              });
              setOpen(false);
            }}
            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-ink-2 hover:bg-hover hover:text-ink"
          >
            <CheckIcon
              className={cn(
                "size-3.5 shrink-0",
                !task.assigneeUserId ? "opacity-100" : "opacity-0",
              )}
            />
            <span>Unassigned</span>
          </button>
          {filtered.map((member) => {
            const selected = task.assigneeUserId === member.userId;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  onChange([task], {
                    assignedToMemberId: member.id,
                    assignee: member.name,
                    assigneeUserId: member.userId,
                  });
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-ink hover:bg-hover"
              >
                <CheckIcon
                  className={cn(
                    "size-3.5 shrink-0",
                    selected ? "opacity-100" : "opacity-0",
                  )}
                />
                <ActorAvatar name={member.name} size={18} />
                <span className="truncate">{member.name}</span>
              </button>
            );
          })}
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-ink-3">
              No matching members
            </p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Inline due-date popover cell with presets and custom date picker. */
export function InlineDueDateCell({
  task,
  canEdit,
  onChange,
}: {
  task: WorkspaceTask;
  canEdit: boolean;
  onChange?: (tasks: WorkspaceTask[], change: BulkChange) => void;
}) {
  const [open, setOpen] = useState(false);
  const currentValue = task.dueAt
    ? getDateInputValue(new Date(task.dueAt))
    : "";

  const dueDisplay = (
    <DueDate
      value={task.dueAt}
      done={task.status === "done"}
      className="text-xs whitespace-nowrap"
    />
  );

  if (!canEdit || !onChange) {
    return dueDisplay;
  }

  function applyDateString(dateStr: string) {
    const parsed = dueFromDateInput(dateStr);
    onChange?.([task], { dueAt: parsed ? parsed.toISOString() : null });
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Change due date for ${task.key}`}
          className="h-7 px-1.5 font-normal hover:bg-hover"
        >
          {dueDisplay}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2.5" align="start">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1">
            {[
              { label: "Today", days: 0 },
              { label: "Tomorrow", days: 1 },
              { label: "Next week", days: 7 },
            ].map((preset) => (
              <Button
                key={preset.label}
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => applyDateString(addDaysInput(preset.days))}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <Input
            type="date"
            aria-label={`Due date input for ${task.key}`}
            value={currentValue}
            onChange={(e) => {
              if (e.target.value) applyDateString(e.target.value);
            }}
            className="h-8 font-mono text-xs"
          />
          {task.dueAt ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 justify-start px-2 text-xs text-ink-2 hover:text-ink"
              onClick={() => {
                onChange([task], { dueAt: null });
                setOpen(false);
              }}
            >
              Clear date
            </Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Per-row actions dropdown (quick peek, open, copy key/link, delete). */
export function TaskRowActionsMenu({
  task,
  onPeek,
  onDelete,
}: {
  task: WorkspaceTask;
  onPeek: (task: WorkspaceTask) => void;
  onDelete?: (tasks: WorkspaceTask[]) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  function copyKey() {
    void navigator.clipboard?.writeText(task.key);
    toastSuccess(`Copied ${task.key}`);
  }

  function copyLink() {
    const url = `${window.location.origin}${paths.task(task.key)}`;
    void navigator.clipboard?.writeText(url);
    toastSuccess("Task link copied");
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for ${task.key}`}
            className="size-7 text-ink-3 hover:text-ink"
          >
            <MoreHorizontalIcon className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => onPeek(task)}>
            <EyeIcon className="size-3.5" />
            Quick peek
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={paths.task(task.key)}>
              <ExternalLinkIcon className="size-3.5" />
              Open full page
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={copyKey}>
            <CopyIcon className="size-3.5" />
            Copy key
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={copyLink}>
            <Link2Icon className="size-3.5" />
            Copy link
          </DropdownMenuItem>
          {onDelete ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-danger focus:text-danger"
                onSelect={() => setConfirmDelete(true)}
              >
                <Trash2Icon className="size-3.5" />
                Delete task
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {onDelete ? (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {task.key}?</AlertDialogTitle>
              <AlertDialogDescription>
                This moves “{task.title}” to the task trash.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  onDelete([task]);
                  setConfirmDelete(false);
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </>
  );
}
