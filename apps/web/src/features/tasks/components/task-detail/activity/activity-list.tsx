"use client";

import { useState, type ReactNode } from "react";
import {
  CircleDotIcon,
  HistoryIcon,
  MessageSquareIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { RichTextPreview } from "@kyren/ui/components/rich-text/preview";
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
import { useCurrentUserId } from "~/src/components/permissions/permission-provider";
import { RichTextEditor } from "~/src/components/rich-text/lazy-rich-text-editor";
import { AvatarInitials } from "../avatar-initials";
import type { MemberOption, TaskActivityEvent, TaskComment } from "../types";
import { formatActivityDate, getActivityLabel } from "./activity-helpers";

export function CommentList({
  comments,
  canDeleteAny = false,
  onUpdateComment,
  onDeleteComment,
}: {
  comments: TaskComment[];
  canDeleteAny?: boolean;
  onUpdateComment?: (commentId: string, body: string) => Promise<boolean>;
  onDeleteComment?: (commentId: string) => Promise<boolean>;
}) {
  const currentUserId = useCurrentUserId();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  if (!comments.length) {
    return (
      <p className="text-sm text-ink-3">
        No comments yet. Start the conversation with context, decisions or
        blockers.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      {comments.map((comment) => {
        const author = comment.authorName ?? comment.authorEmail ?? "Unknown";
        const isAuthor =
          Boolean(currentUserId) && comment.authorUserId === currentUserId;
        const canEdit = isAuthor && Boolean(onUpdateComment);
        const canDelete =
          (isAuthor || canDeleteAny) && Boolean(onDeleteComment);
        const isEditing = editingId === comment.id;
        const isBusy = busyId === comment.id;
        const emptyDraft =
          editDraft
            .replace(/<[^>]+>/g, " ")
            .replace(/&nbsp;/g, " ")
            .trim().length === 0;

        return (
          <article key={comment.id} className="group flex gap-3">
            <AvatarInitials value={author} size={32} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{author}</span>
                <span className="font-mono text-xs text-ink-3">
                  {formatActivityDate(comment.createdAt)}
                </span>
                {comment.updatedAt > comment.createdAt ? (
                  <span className="font-mono text-[10px] text-ink-3">
                    (edited)
                  </span>
                ) : null}
                {(canEdit || canDelete) && !isEditing ? (
                  <span className="ml-auto flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    {canEdit ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        aria-label={`Edit comment by ${author}`}
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditDraft(comment.body);
                        }}
                        className="h-6 px-1.5 text-xs text-ink-3 hover:text-ink"
                      >
                        <PencilIcon className="size-3" />
                      </Button>
                    ) : null}
                    {canDelete ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        aria-label={`Delete comment by ${author}`}
                        onClick={() => setPendingDeleteId(comment.id)}
                        className="h-6 px-1.5 text-xs text-ink-3 hover:text-danger"
                      >
                        <Trash2Icon className="size-3" />
                      </Button>
                    ) : null}
                  </span>
                ) : null}
              </div>
              {isEditing ? (
                <div className="flex flex-col gap-2 rounded-lg border border-hairline bg-surface p-2.5">
                  <RichTextEditor
                    value={editDraft}
                    disabled={isBusy}
                    showActions={false}
                    minHeightClassName="[&_.ProseMirror]:min-h-14"
                    onChange={setEditDraft}
                    onSave={setEditDraft}
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingId(null);
                        setEditDraft("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy || emptyDraft}
                      onClick={() => {
                        if (!onUpdateComment || emptyDraft) return;
                        setBusyId(comment.id);
                        void onUpdateComment(comment.id, editDraft).then(
                          (ok) => {
                            setBusyId(null);
                            if (ok) {
                              setEditingId(null);
                              setEditDraft("");
                            }
                          },
                        );
                      }}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                <RichTextPreview
                  value={comment.body}
                  className="min-h-0 rounded-none p-0 text-[15px] leading-[22px] text-ink"
                />
              )}
            </div>
          </article>
        );
      })}
      <AlertDialog
        open={Boolean(pendingDeleteId)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete comment?</AlertDialogTitle>
            <AlertDialogDescription>
              This comment will be removed from the task.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                if (!pendingDeleteId || !onDeleteComment) return;
                const id = pendingDeleteId;
                setPendingDeleteId(null);
                setBusyId(id);
                void onDeleteComment(id).finally(() => setBusyId(null));
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function ActivityList({
  events,
  members,
}: {
  events: TaskActivityEvent[];
  members: MemberOption[];
}) {
  const visibleEvents = events.filter(
    (event) => event.type !== "comment.created",
  );

  if (!visibleEvents.length) {
    return (
      <ActivityEmptyState
        icon={<HistoryIcon className="size-4" />}
        title="No activity yet"
        message="Task updates, comments, and changes will appear here."
      />
    );
  }

  return (
    <div className="relative before:absolute before:left-[11px] before:top-3 before:h-[calc(100%-1.5rem)] before:w-px before:bg-border">
      {visibleEvents.map((event) => {
        const actor = event.actorName ?? event.actorEmail ?? "Unknown";
        const label = getActivityLabel(event, members);

        return (
          <div
            key={event.id}
            className="relative flex gap-3 rounded-md px-1 py-2 hover:bg-muted/30"
          >
            <span className="relative z-10 mt-0.5 flex size-5 items-center justify-center rounded-full border bg-background">
              {event.type === "comment.created" ? (
                <MessageSquareIcon className="size-3 text-primary" />
              ) : (
                <CircleDotIcon className="size-3 text-muted-foreground" />
              )}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-semibold">{actor}</span>
                <span className="text-muted-foreground">{label}</span>
                <span className="text-xs text-muted-foreground">
                  {formatActivityDate(event.createdAt)}
                </span>
              </div>
              {event.commentBody ? (
                <RichTextPreview
                  value={event.commentBody}
                  className="mt-2 min-h-0 rounded-md bg-muted/40 px-3 py-2"
                />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ActivityEmptyState({
  icon,
  title,
  message,
}: {
  icon: ReactNode;
  title: string;
  message: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-dashed bg-muted/20 p-4">
      <span className="flex size-8 items-center justify-center rounded-full bg-background text-muted-foreground">
        {icon}
      </span>
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}
