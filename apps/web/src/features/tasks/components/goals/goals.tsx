"use client";

import Link from "next/link";
import { useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { StatusGlyph } from "@kyren/ui/components/status-glyph";
import type { TaskStatus } from "~/src/features/tasks/lib/types";
import { paths } from "~/src/lib/paths";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kyren/ui/components/shadcn/alert-dialog";
import { ErrorState } from "@kyren/ui/components/error-state";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { useAsyncData } from "~/src/lib/use-async-data";
import { ModuleTabs } from "~/src/components/shell/module-section-nav";
import { CheckInForm } from "./check-in-form";
import { CheckInHistory } from "./check-in-history";
import { GoalHeader } from "./goal-header";
import { Bar, ConfidenceBadge, percent } from "./goal-types";
import { KeyResultForm } from "./key-result-form";

export { ConfidenceBadge } from "./goal-types";

function LinkedTasksList({
  keyResultId,
  canManage,
  version,
  busy,
  onUnlink,
}: {
  keyResultId: string;
  canManage: boolean;
  version: number;
  busy: boolean;
  onUnlink: (taskId: string, taskKey: string) => void;
}) {
  const trpc = useTrpcClient();
  const linked = useAsyncData(
    () => trpc.goals.linkedTasks.query({ keyResultId }),
    [trpc, keyResultId, version],
  );

  if (!linked.data?.length) return null;

  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {linked.data.map((task) => (
        <li
          key={task.id}
          className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-sunken/60 px-2 py-0.5 text-xs"
        >
          <StatusGlyph
            status={task.status as TaskStatus}
            size={10}
            decorative
          />
          <Link
            href={paths.task(task.key)}
            className="font-mono hover:underline"
          >
            {task.key}
          </Link>
          <span className="max-w-44 truncate text-ink-2">{task.name}</span>
          {canManage ? (
            <button
              type="button"
              disabled={busy}
              aria-label={`Unlink ${task.key}`}
              onClick={() => onUnlink(task.id, task.key)}
              className="ml-0.5 text-ink-3 hover:text-danger"
            >
              ×
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Goals for a period, each measured by key results. */
export function Goals({ canManage }: { canManage: boolean }) {
  const trpc = useTrpcClient();
  const [version, setVersion] = useState(0);
  const goals = useAsyncData(() => trpc.goals.list.query(), [trpc, version], {
    keepPreviousData: true,
  });
  const [title, setTitle] = useState("");
  const [period, setPeriod] = useState("");
  const [busy, setBusy] = useState(false);
  const [krToRemove, setKrToRemove] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [editingKrId, setEditingKrId] = useState<string | null>(null);
  const [krTitleDraft, setKrTitleDraft] = useState("");
  const [krTargetDraft, setKrTargetDraft] = useState("");
  const [krUnitDraft, setKrUnitDraft] = useState("");

  /** Runs a change and says whether it worked. */
  async function run(work: () => Promise<unknown>, done: string) {
    setBusy(true);

    try {
      await work();
      toastSuccess(done);
      setVersion((v) => v + 1);

      return true;
    } catch (error) {
      toastError(error, "Could not change the goal.");

      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col">
        <h1 className="font-display text-[length:var(--title-size)] leading-[1.1] text-ink">
          Goals
        </h1>
        <ModuleTabs className="mt-4" />
      </div>

      {canManage ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              await trpc.goals.saveObjective.mutate({
                title,
                period: period || null,
                status: "active",
              });
              setTitle("");
              setPeriod("");
            }, "Goal added");
          }}
        >
          <Input
            aria-label="Goal title"
            placeholder="Goal, e.g. Grow revenue"
            maxLength={160}
            className="min-w-48 flex-1"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Input
            aria-label="Goal period"
            placeholder="Period, e.g. Q4 2026"
            maxLength={40}
            className="w-44"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          />
          <Button type="submit" disabled={busy || !title.trim()}>
            Add goal
          </Button>
        </form>
      ) : null}

      {goals.error && !goals.data ? (
        <ErrorState
          title="Could not load goals"
          message="Your goals are safe. Try again in a moment."
          onRetry={() => setVersion((v) => v + 1)}
        />
      ) : !goals.data ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : goals.data.length === 0 ? (
        <p className="text-sm text-ink-2">No goals yet.</p>
      ) : null}

      {(goals.data ?? []).map((goal) => {
        const canEditGoal = canManage && goal.status !== "closed";
        return (
          <section
            key={goal.id}
            className="flex flex-col gap-3 rounded-xl border border-hairline p-4"
          >
            <GoalHeader
              goal={goal}
              canManage={canManage}
              busy={busy}
              onSave={(changes, done) =>
                run(
                  () =>
                    trpc.goals.saveObjective.mutate({
                      id: goal.id,
                      title: goal.title,
                      description: goal.description,
                      period: goal.period,
                      status: goal.status as "active" | "closed",
                      ownerMemberId: goal.ownerMemberId,
                      ...changes,
                    }),
                  done,
                )
              }
              onDelete={() =>
                setGoalToDelete({ id: goal.id, title: goal.title })
              }
            />
            <Bar value={goal.progress} label={`${goal.title} progress`} />

            <ul className="flex flex-col gap-3">
              {goal.keyResults.map((kr) => (
                <li key={kr.id} className="flex flex-col gap-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-ink">{kr.title}</span>
                    {kr.confidence ? (
                      <ConfidenceBadge value={kr.confidence} />
                    ) : null}
                    <span className="text-xs text-ink-2">
                      {kr.kind === "tasks"
                        ? `${kr.doneTasks} of ${kr.totalTasks} tasks`
                        : `${kr.currentValue} of ${kr.targetValue}${
                            kr.unit ? ` ${kr.unit}` : ""
                          }`}
                    </span>
                    <span className="w-10 text-right text-ink">
                      {percent(kr.progress)}
                    </span>
                  </div>
                  <Bar value={kr.progress} label={`${kr.title} progress`} />
                  {kr.kind === "tasks" ? (
                    <LinkedTasksList
                      keyResultId={kr.id}
                      canManage={canEditGoal}
                      version={version}
                      busy={busy}
                      onUnlink={(taskId, taskKey) =>
                        void run(
                          () =>
                            trpc.goals.unlinkTasks.mutate({
                              keyResultId: kr.id,
                              taskIds: [taskId],
                            }),
                          `Unlinked ${taskKey}`,
                        )
                      }
                    />
                  ) : null}
                  {editingKrId === kr.id && canEditGoal ? (
                    <form
                      className="flex flex-wrap items-center gap-2 pt-1"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!krTitleDraft.trim()) return;
                        const parsedTarget =
                          krTargetDraft.trim() === ""
                            ? kr.targetValue
                            : Number(krTargetDraft);
                        if (
                          kr.kind === "metric" &&
                          !Number.isFinite(parsedTarget)
                        ) {
                          return;
                        }
                        void run(async () => {
                          await trpc.goals.saveKeyResult.mutate({
                            id: kr.id,
                            objectiveId: goal.id,
                            title: krTitleDraft.trim(),
                            kind: kr.kind as "metric" | "tasks",
                            startValue: kr.startValue,
                            targetValue:
                              kr.kind === "metric"
                                ? parsedTarget
                                : kr.targetValue,
                            currentValue: kr.currentValue,
                            unit:
                              kr.kind === "metric"
                                ? krUnitDraft.trim() || null
                                : null,
                          });
                          setEditingKrId(null);
                        }, "Key result updated");
                      }}
                    >
                      <Input
                        aria-label={`Edit title for ${kr.title}`}
                        className="h-8 min-w-44 flex-1"
                        value={krTitleDraft}
                        onChange={(e) => setKrTitleDraft(e.target.value)}
                      />
                      {kr.kind === "metric" ? (
                        <>
                          <Input
                            aria-label={`Target value for ${kr.title}`}
                            type="number"
                            step="any"
                            className="h-8 w-24"
                            value={krTargetDraft}
                            onChange={(e) => setKrTargetDraft(e.target.value)}
                          />
                          <Input
                            aria-label={`Unit for ${kr.title}`}
                            placeholder="Unit"
                            maxLength={24}
                            className="h-8 w-24"
                            value={krUnitDraft}
                            onChange={(e) => setKrUnitDraft(e.target.value)}
                          />
                        </>
                      ) : null}
                      <Button
                        type="submit"
                        size="sm"
                        disabled={busy || !krTitleDraft.trim()}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingKrId(null)}
                      >
                        Cancel
                      </Button>
                    </form>
                  ) : null}
                  {kr.kind === "metric" ? (
                    <CheckInHistory
                      keyResultId={kr.id}
                      title={kr.title}
                      unit={kr.unit}
                      version={version}
                    />
                  ) : null}
                  {(kr.canUpdate && goal.status !== "closed") || canEditGoal ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {kr.canUpdate && goal.status !== "closed" ? (
                        <CheckInForm
                          title={kr.title}
                          value={kr.currentValue}
                          confidence={kr.confidence ?? "on_track"}
                          busy={busy}
                          onSave={(values) =>
                            run(
                              () =>
                                trpc.goals.updateValue.mutate({
                                  keyResultId: kr.id,
                                  ...values,
                                }),
                              "Check-in saved",
                            )
                          }
                        />
                      ) : null}
                      {canEditGoal ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            aria-label={`Edit key result ${kr.title}`}
                            onClick={() => {
                              setEditingKrId(kr.id);
                              setKrTitleDraft(kr.title);
                              setKrTargetDraft(String(kr.targetValue));
                              setKrUnitDraft(kr.unit ?? "");
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            aria-label={`Remove key result ${kr.title}`}
                            onClick={() =>
                              setKrToRemove({ id: kr.id, title: kr.title })
                            }
                          >
                            Remove
                          </Button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>

            {canEditGoal ? (
              <KeyResultForm
                objectiveId={goal.id}
                busy={busy}
                onSave={(values) =>
                  run(async () => {
                    const kr = await trpc.goals.saveKeyResult.mutate({
                      objectiveId: goal.id,
                      ...values,
                    });

                    if (values.keys.length) {
                      try {
                        await trpc.goals.linkTasks.mutate({
                          keyResultId: kr.id,
                          keys: values.keys,
                        });
                      } catch (err) {
                        toastError(
                          err,
                          "Key result created, but linking tasks failed.",
                        );
                      }
                    }
                  }, "Key result added")
                }
              />
            ) : null}
          </section>
        );
      })}

      <AlertDialog
        open={Boolean(goalToDelete)}
        onOpenChange={(open) => {
          if (!open && !busy) setGoalToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete goal?</AlertDialogTitle>
            <AlertDialogDescription>
              {goalToDelete
                ? `Delete "${goalToDelete.title}" and all of its key results.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              className="bg-danger text-on-danger hover:bg-danger/90"
              onClick={async (event) => {
                event.preventDefault();
                if (!goalToDelete) return;
                const ok = await run(
                  () =>
                    trpc.goals.removeObjective.mutate({ id: goalToDelete.id }),
                  "Goal deleted",
                );
                if (ok) setGoalToDelete(null);
              }}
            >
              {busy ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(krToRemove)}
        onOpenChange={(open) => {
          if (!open && !busy) setKrToRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove key result?</AlertDialogTitle>
            <AlertDialogDescription>
              {krToRemove
                ? `Remove "${krToRemove.title}" and its check-in history from this goal.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              className="bg-danger text-on-danger hover:bg-danger/90"
              onClick={async (event) => {
                event.preventDefault();
                if (!krToRemove) return;
                const ok = await run(
                  () =>
                    trpc.goals.removeKeyResult.mutate({ id: krToRemove.id }),
                  "Key result removed",
                );
                if (ok) setKrToRemove(null);
              }}
            >
              {busy ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
