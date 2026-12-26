"use client";

import { useTrpcClient } from "@kyren/api/react";
import { ErrorState } from "@kyren/ui/components/error-state";
import { PageSkeleton } from "@kyren/ui/components/skeletons";
import { TasksTableSkeleton } from "~/src/features/tasks/components/workspace/tasks-table-skeleton";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@kyren/ui/shadcn/button";

import {
  useAnyPermission,
  useReachable,
} from "~/src/components/permissions/permission-provider";
import { useRealtimeEvent } from "~/src/lib/use-realtime";
import { TaskWorkspace } from "~/src/features/tasks/components/workspace/task-workspace";
import { statusOrder } from "~/src/features/tasks/lib/constants";
import { toWorkspaceTask } from "~/src/features/tasks/lib/to-workspace-task";
import {
  TaskStatus,
  type BulkChange,
  type WorkspaceTask,
} from "~/src/features/tasks/lib/types";

const PAGE_SIZE = 200;
const BULK_CHUNK_SIZE = 100;

function chunkKeys(keys: string[], size: number): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < keys.length; i += size) {
    chunks.push(keys.slice(i, i + size));
  }
  return chunks;
}

function toInitialStatus(value: string | null): TaskStatus | "all" {
  return statusOrder.includes(value as TaskStatus)
    ? (value as TaskStatus)
    : "all";
}

function plural(count: number, one: string, many: string) {
  return count === 1 ? one : `${count} ${many}`;
}

export default function TasksPage() {
  const searchParams = useSearchParams();
  const projectSlug = searchParams.get("project") ?? undefined;
  const initialStatus = toInitialStatus(searchParams.get("status"));
  const [tasks, setTasks] = useState<WorkspaceTask[] | null>(null);
  const [totalTasks, setTotalTasks] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [projectFallback, setProjectFallback] = useState<
    { id: string; name: string } | undefined
  >(undefined);
  const [refreshToken, setRefreshToken] = useState(0);
  const [failed, setFailed] = useState(false);
  const trpc = useTrpcClient();
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedPagesRef = useRef(1);

  useRealtimeEvent(["task.updated"], () => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      setRefreshToken((token) => token + 1);
    }, 300);
  });

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const activeProjectId =
    (projectSlug
      ? tasks?.find((task) => task.projectSlug === projectSlug)?.projectId
      : undefined) ?? projectFallback?.id;
  const projectResource = activeProjectId
    ? { projectId: activeProjectId }
    : undefined;
  const scopedUpdate = useAnyPermission(
    ["tasks.update_any", "tasks.update_own"],
    projectResource,
  );
  const scopedDelete = useAnyPermission(
    ["tasks.delete_any", "tasks.delete_own"],
    projectResource,
  );
  const canUpdateAny = useReachable("tasks.update_any");
  const canUpdateOwn = useReachable("tasks.update_own");
  const canDeleteAny = useReachable("tasks.delete_any");
  const canDeleteOwn = useReachable("tasks.delete_own");
  const reachableUpdate = canUpdateAny || canUpdateOwn;
  const reachableDelete = canDeleteAny || canDeleteOwn;
  const canUpdateTasks = projectResource ? scopedUpdate : reachableUpdate;
  const canDeleteTasks = projectResource ? scopedDelete : reachableDelete;

  async function updateTaskStatus(task: WorkspaceTask, status: TaskStatus) {
    if (task.status === status) {
      return;
    }

    setTasks(
      (currentTasks) =>
        currentTasks?.map((currentTask) =>
          currentTask.id === task.id
            ? {
                ...currentTask,
                status,
              }
            : currentTask,
        ) ?? null,
    );

    try {
      await trpc.task.updateTaskByKey.mutate({
        key: task.key,
        status,
      });
      toastSuccess("Task moved");
    } catch {
      setTasks(
        (currentTasks) =>
          currentTasks?.map((currentTask) =>
            currentTask.id === task.id
              ? {
                  ...currentTask,
                  status: task.status,
                }
              : currentTask,
          ) ?? null,
      );
      toastError("Error", "Failed to update task status");
    }
  }

  // One change applied to every selected task, optimistically; whatever the
  // server refuses is reloaded from the server.
  async function updateTasks(selected: WorkspaceTask[], change: BulkChange) {
    const targets = selected.filter((task) =>
      "status" in change
        ? task.status !== change.status
        : "dueAt" in change
          ? task.dueAt !== change.dueAt
          : "priority" in change
            ? task.priority !== change.priority
            : "estimatePoints" in change
              ? task.estimatePoints !== change.estimatePoints
              : task.assigneeUserId !== change.assigneeUserId,
    );

    if (!targets.length) return;

    const ids = new Set(targets.map((task) => task.id));
    const patch: Partial<WorkspaceTask> =
      "status" in change
        ? { status: change.status }
        : "dueAt" in change
          ? {
              dueAt: change.dueAt,
              dueDate: change.dueAt
                ? new Date(change.dueAt).toDateString()
                : "",
            }
          : "priority" in change
            ? { priority: change.priority }
            : "estimatePoints" in change
              ? { estimatePoints: change.estimatePoints }
              : {
                  assignee: change.assignee,
                  assigneeUserId: change.assigneeUserId,
                };

    setTasks(
      (current) =>
        current?.map((task) =>
          ids.has(task.id) ? { ...task, ...patch } : task,
        ) ?? null,
    );

    const input =
      "status" in change
        ? { status: change.status }
        : "dueAt" in change
          ? { dueAt: change.dueAt ? new Date(change.dueAt) : null }
          : "priority" in change
            ? { priority: change.priority }
            : "estimatePoints" in change
              ? { estimatePoints: change.estimatePoints }
              : { assignedToMemberId: change.assignedToMemberId };
    try {
      const chunks = chunkKeys(
        targets.map((t) => t.key),
        BULK_CHUNK_SIZE,
      );
      const failedKeys: string[] = [];
      for (const keys of chunks) {
        const res = await trpc.task.bulkUpdate.mutate({
          keys,
          ...input,
        });
        for (const f of res.failed) failedKeys.push(f.key);
      }

      if (failedKeys.length) {
        toastError(
          "Some tasks did not change",
          `${failedKeys.length} of ${targets.length} could not be updated.`,
        );
        setRefreshToken((token) => token + 1);
      } else {
        const actionLabel =
          "status" in change
            ? "moved"
            : "dueAt" in change
              ? "rescheduled"
              : "priority" in change
                ? "reprioritized"
                : "estimatePoints" in change
                  ? "updated"
                  : "reassigned";

        toastSuccess(
          `${plural(targets.length, "Task", "tasks")} ${actionLabel}`,
        );
      }
    } catch {
      toastError("Error", "Could not update selected tasks.");
      setRefreshToken((token) => token + 1);
    }
  }

  async function deleteTasks(selected: WorkspaceTask[]) {
    if (!selected.length) return;

    const ids = new Set(selected.map((task) => task.id));

    setTasks((current) => current?.filter((task) => !ids.has(task.id)) ?? null);

    try {
      const chunks = chunkKeys(
        selected.map((t) => t.key),
        BULK_CHUNK_SIZE,
      );
      const failedKeys: string[] = [];
      for (const keys of chunks) {
        const res = await trpc.task.bulkDelete.mutate({ keys });
        for (const f of res.failed) failedKeys.push(f.key);
      }

      if (failedKeys.length) {
        toastError(
          "Some tasks were not deleted",
          `${failedKeys.length} of ${selected.length} could not be deleted.`,
        );
        setRefreshToken((token) => token + 1);
      } else {
        toastSuccess(`${plural(selected.length, "Task", "tasks")} deleted`);
      }
    } catch {
      toastError("Error", "Could not delete selected tasks.");
      setRefreshToken((token) => token + 1);
    }
  }

  useEffect(() => {
    loadedPagesRef.current = 1;
    if (!projectSlug) {
      setProjectFallback(undefined);
      return;
    }

    let isMounted = true;

    trpc.project.getProjectBySlug
      .query({ slug: projectSlug })
      .then((project) => {
        if (isMounted) {
          setProjectFallback({ id: project.id, name: project.name });
        }
      })
      .catch(() => {
        if (isMounted) {
          setProjectFallback(undefined);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [projectSlug, trpc]);

  const fetchTasks = useCallback(
    async (offset = 0) => {
      const data = await trpc.task.list.query({
        projectSlug,
        limit: PAGE_SIZE,
        offset,
      });

      return {
        items: data.items.map(toWorkspaceTask),
        total: data.total,
        hasMore: data.hasMore,
      };
    },
    [projectSlug, trpc],
  );

  async function loadMoreTasks() {
    if (!tasks || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const result = await fetchTasks(tasks.length);
      loadedPagesRef.current += 1;
      setTasks((current) => {
        if (!current) return result.items;
        const seen = new Set(current.map((t) => t.id));
        const appended = result.items.filter((t) => !seen.has(t.id));
        return [...current, ...appended];
      });
      setTotalTasks(result.total);
      setHasMore(result.hasMore);
    } catch {
      toastError("Error", "Could not load more tasks.");
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    let isMounted = true;

    async function loadTasks() {
      try {
        const pageCount = Math.max(1, loadedPagesRef.current);
        const collected: WorkspaceTask[] = [];
        const seen = new Set<string>();
        let latestTotal = 0;
        let latestHasMore = false;

        for (let page = 0; page < pageCount; page += 1) {
          const result = await fetchTasks(page * PAGE_SIZE);
          for (const item of result.items) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              collected.push(item);
            }
          }
          latestTotal = result.total;
          latestHasMore = result.hasMore;
          if (!result.hasMore) break;
        }

        if (isMounted) {
          setFailed(false);
          setTasks(collected);
          setTotalTasks(latestTotal);
          setHasMore(latestHasMore);
          setLoadingMore(false);
        }
      } catch {
        if (isMounted) {
          setFailed(true);
          setLoadingMore(false);
          if (tasks !== null) {
            toastError("Refresh failed", "Could not refresh tasks.");
          }
        }
      }
    }

    void loadTasks();

    return () => {
      isMounted = false;
    };
  }, [fetchTasks, refreshToken]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed && !tasks) {
    return (
      <ErrorState
        className="mt-10 rounded-xl"
        title="We couldn’t load your tasks."
        message="Your tasks are safe. Try again, and if it keeps happening, tell us when it started."
        onRetry={() => {
          setFailed(false);
          setRefreshToken((token) => token + 1);
        }}
      />
    );
  }

  if (!tasks) {
    return (
      <PageSkeleton toolbar>
        <TasksTableSkeleton />
      </PageSkeleton>
    );
  }

  const projectName = projectSlug
    ? (tasks.find((task) => task.projectSlug === projectSlug)?.projectName ??
      projectFallback?.name)
    : undefined;

  return (
    <>
      <TaskWorkspace
        key={`${projectSlug ?? ""}:${initialStatus}`}
        title={projectName ?? "Tasks"}
        tasks={tasks}
        projectSlug={projectSlug}
        projectId={activeProjectId}
        initialStatus={initialStatus}
        onTaskStatusChange={canUpdateTasks ? updateTaskStatus : undefined}
        onTasksChange={canUpdateTasks ? updateTasks : undefined}
        onTasksDelete={canDeleteTasks ? deleteTasks : undefined}
        onTaskCreated={() => setRefreshToken((token) => token + 1)}
      />
      {hasMore ? (
        <div className="mt-4 flex items-center justify-center gap-3 border-t border-hairline pt-4 text-xs text-ink-3">
          <span>
            Showing {tasks.length} of {totalTasks} tasks
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={loadingMore}
            onClick={() => void loadMoreTasks()}
          >
            {loadingMore ? "Loading…" : "Load more"}
          </Button>
        </div>
      ) : null}
    </>
  );
}
