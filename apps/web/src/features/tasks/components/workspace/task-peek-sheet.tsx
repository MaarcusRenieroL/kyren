"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CheckSquareIcon,
  ClockIcon,
  ExternalLinkIcon,
  Link2Icon,
  SendIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { RichTextPreview } from "@kyren/ui/components/rich-text-editor";
import { PriorityMeter, StatusGlyph } from "@kyren/ui/components/status-glyph";
import { Button } from "@kyren/ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@kyren/ui/shadcn/sheet";
import { Textarea } from "@kyren/ui/shadcn/textarea";

import { usePermission } from "~/src/components/permissions/permission-provider";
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
import type { TaskComment, TaskDetail } from "../task-detail/types";
import {
  InlineAssigneeCell,
  InlineDueDateCell,
  type MemberOption,
} from "./tasks-table-inline-cells";

/** Slide-over quick-peek panel for inspecting and editing a task without leaving the table. */
export function TaskPeekSheet({
  task,
  open,
  onOpenChange,
  members,
  canAssign,
  onTasksChange,
  onTaskUpdated,
}: {
  task: WorkspaceTask | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: MemberOption[];
  canAssign: boolean;
  onTasksChange?: (tasks: WorkspaceTask[], change: BulkChange) => void;
  onTaskUpdated?: () => void | Promise<void>;
}) {
  const trpc = useTrpcClient();
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  const canComment = usePermission(
    "tasks.comment",
    task?.projectId ? { projectId: task.projectId } : undefined,
  );

  const taskKey = task?.key ?? null;

  useEffect(() => {
    if (!open || !taskKey) {
      setDetail(null);
      setComments([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void Promise.all([
      trpc.task.getTaskByKey.query({ key: taskKey }).catch(() => null),
      trpc.comment.getTaskComments.query({ taskKey }).catch(() => []),
    ])
      .then(([loadedTask, loadedComments]) => {
        if (cancelled) return;
        setDetail(loadedTask ?? null);
        setComments(loadedComments);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, taskKey, trpc]);

  if (!task) return null;

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;
    const trimmed = commentBody.trim();
    if (!trimmed || submittingComment) return;
    setSubmittingComment(true);
    try {
      await trpc.comment.createTaskComment.mutate({
        taskKey: task.key,
        body: trimmed,
      });
      setCommentBody("");
      const updated = await trpc.comment.getTaskComments.query({
        taskKey: task.key,
      });
      setComments(updated);
      toastSuccess("Comment added");
      void onTaskUpdated?.();
    } catch (error) {
      toastError(error, "Could not add comment.");
    } finally {
      setSubmittingComment(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-hairline px-5 py-4">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <span className="rounded border border-hairline bg-sunken px-1.5 py-0.5 font-mono text-xs text-ink-2">
                {task.key}
              </span>
              <span className="text-xs text-ink-3">{task.projectName}</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs text-ink-2"
                onClick={() => {
                  const url = `${window.location.origin}${paths.task(task.key)}`;
                  void navigator.clipboard?.writeText(url);
                  toastSuccess("Task link copied");
                }}
              >
                <Link2Icon className="size-3.5" />
                Copy link
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
              >
                <Link href={paths.task(task.key)}>
                  <ExternalLinkIcon className="size-3.5" />
                  Open full page
                </Link>
              </Button>
            </div>
          </div>
          <SheetTitle className="pt-2 text-left text-base leading-snug text-ink">
            {task.title}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Quick peek for {task.key}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 px-5 py-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-hairline bg-sunken/40 p-3">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-ink-3">Status</span>
              {onTasksChange ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 justify-start gap-1.5 px-1.5 text-xs font-normal"
                    >
                      <StatusGlyph status={task.status} size={12} decorative />
                      {statusLabels[task.status]}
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
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
                  <StatusGlyph status={task.status} size={12} decorative />
                  {statusLabels[task.status]}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-ink-3">
                Priority
              </span>
              {onTasksChange ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 justify-start gap-1.5 px-1.5 text-xs font-normal"
                    >
                      <PriorityMeter priority={task.priority} />
                      {priorityLabels[task.priority]}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuRadioGroup
                      value={task.priority}
                      onValueChange={(value) =>
                        onTasksChange([task], {
                          priority: value as TaskPriority,
                        })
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
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
                  <PriorityMeter priority={task.priority} />
                  {priorityLabels[task.priority]}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-ink-3">
                Assignee
              </span>
              <div className="-ml-1.5">
                <InlineAssigneeCell
                  task={task}
                  members={members}
                  canEdit={canAssign && Boolean(onTasksChange)}
                  onChange={onTasksChange}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-ink-3">
                Due date
              </span>
              <div className="-ml-1.5">
                <InlineDueDateCell
                  task={task}
                  canEdit={Boolean(onTasksChange)}
                  onChange={onTasksChange}
                />
              </div>
            </div>
          </div>

          {(task.subtaskCount && task.subtaskCount.total > 0) ||
          (task.timeSpentMinutes ?? 0) > 0 ||
          task.estimatePoints ? (
            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-2">
              {task.subtaskCount && task.subtaskCount.total > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded border border-hairline bg-sunken px-2 py-0.5 font-mono">
                  <CheckSquareIcon className="size-3.5 text-ink-3" />
                  {task.subtaskCount.done}/{task.subtaskCount.total} subtasks
                </span>
              ) : null}
              {(task.timeSpentMinutes ?? 0) > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded border border-hairline bg-sunken px-2 py-0.5 font-mono">
                  <ClockIcon className="size-3.5 text-ink-3" />
                  {formatMinutes(task.timeSpentMinutes ?? 0)}
                </span>
              ) : null}
              {task.estimatePoints ? (
                <span className="rounded border border-hairline bg-sunken px-2 py-0.5 font-mono">
                  {task.estimatePoints} pts
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <h3 className="text-xs font-semibold text-ink-2">Description</h3>
            {loading && !detail ? (
              <div className="h-16 animate-pulse rounded-lg bg-sunken" />
            ) : detail?.description || task.description ? (
              <div className="rounded-lg border border-hairline bg-surface p-3 text-sm text-ink">
                <RichTextPreview
                  value={detail?.description ?? task.description ?? ""}
                />
              </div>
            ) : (
              <p className="text-xs text-ink-3">No description.</p>
            )}
          </div>

          <div className="flex flex-col gap-2.5 border-t border-hairline pt-4">
            <h3 className="text-xs font-semibold text-ink-2">
              Comments ({comments.length})
            </h3>
            {loading && comments.length === 0 ? (
              <div className="h-12 animate-pulse rounded-lg bg-sunken" />
            ) : comments.length > 0 ? (
              <div className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                {comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="rounded-lg border border-hairline bg-sunken/40 p-2.5 text-xs"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-ink-3">
                      <span className="font-medium text-ink">
                        {comment.authorName ?? "Team member"}
                      </span>
                      <span className="font-mono text-[11px]">
                        {new Date(comment.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-ink-2">
                      {comment.body}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-3">No comments yet.</p>
            )}

            {canComment ? (
              <form
                onSubmit={submitComment}
                className="flex flex-col gap-2 pt-1"
              >
                <Textarea
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a quick comment..."
                  aria-label="Quick comment"
                  rows={2}
                  className="text-xs"
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={submittingComment || !commentBody.trim()}
                    className="h-7 gap-1.5 text-xs"
                  >
                    <SendIcon className="size-3" />
                    Comment
                  </Button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
