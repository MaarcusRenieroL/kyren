"use client";

import { paths } from "~/src/lib/paths";
import { useCallback, useEffect, useRef, useState } from "react";

import { useParams, useRouter } from "next/navigation";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { ErrorState } from "@kyren/ui/components/error-state";
import { DetailSkeleton } from "@kyren/ui/components/skeletons";

import { NotFoundContent } from "~/src/components/system/not-found-content";
import { useRealtimeEvent } from "~/src/lib/use-realtime";
import { TaskDetailView } from "~/src/features/tasks/components/task-detail/task-detail-view";
import type {
  MemberOption,
  TaskActivityEvent,
  TaskComment,
  TaskDetail,
  TaskUpdate,
} from "~/src/features/tasks/components/task-detail/types";

export default function TaskDetailPage() {
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [activityEvents, setActivityEvents] = useState<TaskActivityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [savingFields, setSavingFields] = useState<Set<string>>(new Set());
  const { taskKey } = useParams<{ taskKey: string }>();
  const router = useRouter();
  const activeTaskKeyRef = useRef(taskKey);
  activeTaskKeyRef.current = taskKey;

  const trpc = useTrpcClient();

  const refreshTaskActivity = useCallback(
    async (keyForRefresh: string) => {
      const [commentData, activityData] = await Promise.all([
        trpc.comment.getTaskComments
          .query({ taskKey: keyForRefresh })
          .catch(() => null),
        trpc.activity.getTaskActivityEvents
          .query({ taskKey: keyForRefresh })
          .catch(() => null),
      ]);

      if (activeTaskKeyRef.current !== keyForRefresh) return;
      if (commentData !== null) setComments(commentData);
      if (activityData !== null) setActivityEvents(activityData);
    },
    [trpc],
  );

  const refreshTask = useCallback(async () => {
    const key = activeTaskKeyRef.current;
    try {
      const refreshed = await trpc.task.getTaskByKey.query({ key });
      if (activeTaskKeyRef.current !== key || !refreshed) return;
      setTask(refreshed);
      await refreshTaskActivity(key);
    } catch {
      // Non-fatal background refresh
    }
  }, [trpc, refreshTaskActivity]);

  useRealtimeEvent(["task.updated"], (event) => {
    if (
      event.type === "task.updated" &&
      (!event.taskKey || event.taskKey === taskKey)
    ) {
      void refreshTask();
    }
  });

  useEffect(() => {
    if (!task) return;
    const prev = document.title;
    document.title = `${task.key} · ${task.name} — Kyren`;
    return () => {
      document.title = prev;
    };
  }, [task]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setFailed(false);
    setForbidden(false);
    setTask(null);
    setComments([]);
    setActivityEvents([]);

    async function fetchTask() {
      try {
        const [taskData, memberData] = await Promise.all([
          trpc.task.getTaskByKey.query({ key: taskKey }),
          // Needs members.view; people with only a project role get no list.
          trpc.member.getMembers.query().catch(() => []),
        ]);

        if (!isMounted) {
          return;
        }

        setFailed(false);

        if (!taskData) {
          setTask(null);
          setMembers(memberData);
          setComments([]);
          setActivityEvents([]);
          return;
        }

        const [commentData, activityData] = await Promise.all([
          trpc.comment.getTaskComments.query({ taskKey }).catch(() => []),
          trpc.activity.getTaskActivityEvents
            .query({ taskKey })
            .catch(() => []),
        ]);

        if (!isMounted) {
          return;
        }

        setTask(taskData);
        setMembers(memberData);
        setComments(commentData);
        setActivityEvents(activityData);
      } catch (err) {
        if (isMounted) {
          const code =
            err && typeof err === "object" && "data" in err
              ? (err.data as { code?: string } | undefined)?.code
              : undefined;
          if (code === "FORBIDDEN") {
            setForbidden(true);
          } else {
            setFailed(true);
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void fetchTask();

    return () => {
      isMounted = false;
    };
  }, [taskKey, trpc, attempt]);

  async function saveTask(field: string, values: TaskUpdate) {
    if (!task || savingFields.has(field)) {
      return;
    }

    const keyForSave = task.key;

    try {
      setSavingFields((prev) => new Set(prev).add(field));

      const updatedTask = await trpc.task.updateTaskByKey.mutate({
        key: keyForSave,
        ...values,
      });

      if (activeTaskKeyRef.current !== keyForSave) return;

      if (updatedTask) {
        setTask((prev) => (prev ? { ...prev, ...updatedTask } : prev));
        await refreshTaskActivity(keyForSave);
        toastSuccess("Task updated");
      }
    } catch {
      toastError("Error", "Failed to update task");
    } finally {
      setSavingFields((prev) => {
        const next = new Set(prev);
        next.delete(field);
        return next;
      });
    }
  }

  async function deleteTask() {
    if (!task || savingFields.has("delete")) {
      return;
    }

    const keyForDelete = task.key;

    try {
      setSavingFields((prev) => new Set(prev).add("delete"));
      await trpc.task.deleteTaskByKey.mutate({ key: keyForDelete });
      toastSuccess("Task deleted");
      router.push(paths.tasks());
    } catch {
      toastError("Error", "Failed to delete task");
    } finally {
      setSavingFields((prev) => {
        const next = new Set(prev);
        next.delete("delete");
        return next;
      });
    }
  }

  async function addComment(body: string): Promise<boolean> {
    if (!task || savingFields.has("comment")) {
      return false;
    }

    const keyForComment = task.key;

    try {
      setSavingFields((prev) => new Set(prev).add("comment"));
      await trpc.comment.createTaskComment.mutate({
        taskKey: keyForComment,
        body,
      });
      if (activeTaskKeyRef.current === keyForComment) {
        await refreshTaskActivity(keyForComment);
      }
      toastSuccess("Comment added");
      return true;
    } catch {
      toastError("Error", "Failed to add comment");
      return false;
    } finally {
      setSavingFields((prev) => {
        const next = new Set(prev);
        next.delete("comment");
        return next;
      });
    }
  }

  async function updateComment(
    commentId: string,
    body: string,
  ): Promise<boolean> {
    if (!task) return false;
    const keyForComment = task.key;
    try {
      await trpc.comment.updateTaskComment.mutate({
        taskKey: keyForComment,
        commentId,
        body,
      });
      if (activeTaskKeyRef.current === keyForComment) {
        await refreshTaskActivity(keyForComment);
      }
      toastSuccess("Comment updated");
      return true;
    } catch {
      toastError("Error", "Failed to update comment");
      return false;
    }
  }

  async function deleteComment(commentId: string): Promise<boolean> {
    if (!task) return false;
    const keyForComment = task.key;
    try {
      await trpc.comment.deleteTaskComment.mutate({
        taskKey: keyForComment,
        commentId,
      });
      if (activeTaskKeyRef.current === keyForComment) {
        await refreshTaskActivity(keyForComment);
      }
      toastSuccess("Comment deleted");
      return true;
    } catch {
      toastError("Error", "Failed to delete comment");
      return false;
    }
  }

  if (isLoading) {
    return <DetailSkeleton />;
  }

  if (forbidden) {
    return (
      <ErrorState
        className="mt-10"
        title="Access denied"
        message="You do not have permission to view this task."
      />
    );
  }

  if (failed) {
    return (
      <ErrorState
        className="mt-10"
        title="This task could not be loaded"
        message="We could not read it right now. Try again."
        onRetry={() => {
          setIsLoading(true);
          setAttempt((value) => value + 1);
        }}
      />
    );
  }

  if (!task) {
    return <TaskDetailNotFound taskKey={safeDecodeURIComponent(taskKey)} />;
  }

  return (
    <TaskDetailView
      key={task.id}
      task={task}
      members={members}
      savingFields={savingFields}
      onSave={saveTask}
      onDelete={deleteTask}
      comments={comments}
      activityEvents={activityEvents}
      onAddComment={addComment}
      onUpdateComment={updateComment}
      onDeleteComment={deleteComment}
      onRefreshTask={refreshTask}
      onSprintChange={(sprintId) =>
        setTask((prev) => (prev ? { ...prev, sprintId } : prev))
      }
    />
  );
}

function safeDecodeURIComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function TaskDetailNotFound({ taskKey }: { taskKey: string }) {
  return (
    <NotFoundContent
      inShell
      description={`${taskKey} doesn’t exist, or it was deleted. It may also belong to another organization.`}
    />
  );
}
