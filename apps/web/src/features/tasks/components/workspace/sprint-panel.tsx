"use client";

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
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { useEffect, useMemo, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { usePermission } from "~/src/components/permissions/permission-provider";
import { useAsyncData } from "~/src/lib/use-async-data";
import type { WorkspaceTask } from "~/src/features/tasks/lib/types";
import { getDateInputValue } from "../task-detail/task-detail-utils";
import { Burndown } from "./sprint-panel/burndown-chart";
import { CreateSprintForm } from "./sprint-panel/create-sprint-form";
import { SprintActions } from "./sprint-panel/sprint-actions";

export type SprintScope = "all" | "sprint" | "backlog";

const DAY = 86_400_000;
/** Today in the viewer's own time zone. */
const today = () => getDateInputValue(new Date());
const range = (from: string, to: string) => `${from} to ${to}`;

function daysLeft(endsOn: string) {
  return Math.ceil((Date.parse(endsOn) - Date.parse(today())) / DAY);
}

/** The project's real sprints: the running one, planning, closing and its burndown. */
export function SprintPanel({
  projectId,
  tasks,
  scope,
  onScopeChange,
  onActiveSprint,
  onChanged,
}: {
  projectId: string;
  tasks: WorkspaceTask[];
  scope: SprintScope;
  onScopeChange: (scope: SprintScope) => void;
  onActiveSprint: (id: string | null) => void;
  onChanged: () => void;
}) {
  const trpc = useTrpcClient();
  const canPlanSprints = usePermission("tasks.update_any", { projectId });
  const sprints = useAsyncData(
    () => trpc.sprint.list.query({ projectId }),
    [trpc, projectId],
    { keepPreviousData: true },
  );
  const velocity = useAsyncData(
    () => trpc.sprint.velocity.query({ projectId }),
    [trpc, projectId],
    { keepPreviousData: true },
  );
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(() =>
    getDateInputValue(new Date(Date.now() + 13 * DAY)),
  );
  const [leftover, setLeftover] = useState<"next" | "backlog">("next");
  const [busy, setBusy] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [confirmDeleteSprint, setConfirmDeleteSprint] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const list = useMemo(() => sprints.data ?? [], [sprints.data]);
  const active = list.find((s) => s.status === "active");
  const planned = list.filter((s) => s.status === "planned");
  const target = active ?? planned[0];
  const unplanned = tasks.filter((t) => !t.sprintId && t.status !== "done");

  useEffect(() => {
    onActiveSprint(active?.id ?? null);
  }, [active?.id, onActiveSprint]);

  useEffect(() => {
    if (!planned[0] && leftover === "next") {
      setLeftover("backlog");
    }
  }, [planned, leftover]);

  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      sprints.reload();
      velocity.reload();
      onChanged();
    } catch (error) {
      toastError(error, `Could not ${label}.`);
    } finally {
      setBusy(false);
    }
  }

  const percent = active?.points
    ? Math.round((active.donePoints / active.points) * 100)
    : active?.taskCount
      ? Math.round((active.doneTasks / active.taskCount) * 100)
      : 0;

  if (sprints.status === "loading" && !sprints.data) {
    return null;
  }

  if (sprints.error && !sprints.data) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-2.5 text-xs text-ink-2">
        <span>Could not load sprints.</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void sprints.reload()}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <section
      aria-label="Sprints"
      className="flex flex-col gap-3 rounded-2xl border border-hairline/80 bg-surface/80 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="text-sm font-semibold text-ink">
            {active ? active.name : "No sprint running"}
          </span>
          {active ? (
            <>
              <span className="rounded-md border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
                {range(active.startsOn, active.endsOn)} ·{" "}
                {Math.max(0, daysLeft(active.endsOn))} days left
              </span>
              <div className="flex items-center gap-2">
                <div
                  className="h-1.5 w-24 overflow-hidden rounded-full bg-sunken"
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Sprint progress"
                >
                  <div
                    className="h-full bg-signal"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="text-xs text-ink-2">
                  {active.doneTasks} of {active.taskCount} tasks done
                  {active.points
                    ? ` · ${active.donePoints}/${active.points} pts`
                    : ""}
                </span>
              </div>
            </>
          ) : null}
          {active?.goal ? (
            <span className="text-xs text-ink-2">· Goal: {active.goal}</span>
          ) : null}
        </div>

        <div
          role="radiogroup"
          aria-label="Sprint scope"
          className="flex gap-1 rounded-xl border border-hairline bg-surface p-1"
          onKeyDown={(event) => {
            const options = ["sprint", "backlog", "all"] as const;
            const currentIndex = options.indexOf(scope);
            let nextIndex: number | null = null;
            if (event.key === "ArrowRight" || event.key === "ArrowDown") {
              nextIndex = (currentIndex + 1) % options.length;
            } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
              nextIndex = (currentIndex - 1 + options.length) % options.length;
            } else if (event.key === "Home") {
              nextIndex = 0;
            } else if (event.key === "End") {
              nextIndex = options.length - 1;
            }
            if (nextIndex === null) return;
            event.preventDefault();
            const nextValue = options[nextIndex];
            if (!nextValue) return;
            onScopeChange(nextValue);
            const buttons =
              event.currentTarget.querySelectorAll<HTMLButtonElement>(
                '[role="radio"]',
              );
            buttons[nextIndex]?.focus();
          }}
        >
          {(
            [
              ["sprint", "Sprint"],
              ["backlog", "Unplanned"],
              ["all", "All"],
            ] as const
          ).map(([value, label]) => (
            <Button
              variant="custom"
              key={value}
              type="button"
              role="radio"
              aria-checked={scope === value}
              tabIndex={scope === value ? 0 : -1}
              onClick={() => onScopeChange(value)}
              className={`h-7 rounded-lg px-2.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${scope === value ? "bg-hover text-ink" : "text-ink-3"}`}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {canPlanSprints ? (
        <SprintActions
          target={target}
          unplannedCount={unplanned.length}
          active={active}
          plannedFirst={planned[0]}
          busy={busy}
          leftover={leftover}
          setLeftover={setLeftover}
          onAddUnplanned={() =>
            void run("plan the tasks", async () => {
              const keys = unplanned.slice(0, 200).map((t) => t.key);
              await trpc.sprint.assign.mutate({
                projectId,
                sprintId: target!.id,
                keys,
              });
              toastSuccess(`Added ${keys.length} tasks to ${target!.name}`);
            })
          }
          onStartPlanned={() =>
            void run("start the sprint", () =>
              trpc.sprint.start.mutate({ projectId, id: planned[0]!.id }),
            )
          }
          onCompleteActive={() => setConfirmComplete(true)}
          onToggleCreating={() => setCreating((value) => !value)}
        />
      ) : null}

      {canPlanSprints && creating ? (
        <CreateSprintForm
          name={name}
          setName={setName}
          goal={goal}
          setGoal={setGoal}
          startsOn={startsOn}
          setStartsOn={setStartsOn}
          endsOn={endsOn}
          setEndsOn={setEndsOn}
          busy={busy}
          onSubmit={() => {
            void run("create the sprint", async () => {
              await trpc.sprint.create.mutate({
                projectId,
                name: name.trim(),
                goal: goal.trim() || undefined,
                startsOn,
                endsOn,
              });
              setName("");
              setGoal("");
              setCreating(false);
            });
          }}
        />
      ) : null}

      {active || planned.length > 0 || (velocity.data?.length ?? 0) > 0 ? (
        <Collapsible role="group" className="text-sm">
          <CollapsibleTrigger className="w-full text-left before:mr-2 before:inline-block before:content-['▸'] aria-expanded:before:rotate-90 cursor-pointer text-xs text-ink-2">
            Burndown, planned sprints and velocity
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-2 flex flex-wrap gap-6">
              {active ? (
                <Burndown sprint={active} projectId={projectId} />
              ) : null}
              {planned.length > 0 && canPlanSprints ? (
                <div className="flex flex-col gap-1 text-xs text-ink-2">
                  <span className="font-medium text-ink">Planned sprints</span>
                  <ul className="flex flex-col gap-1">
                    {planned.map((s) => (
                      <li key={s.id} className="flex items-center gap-2">
                        <span>
                          {s.name} ({range(s.startsOn, s.endsOn)})
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            setConfirmDeleteSprint({ id: s.id, name: s.name })
                          }
                          className="h-6 px-2 text-xs text-danger hover:text-danger"
                        >
                          Delete
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {velocity.data?.length ? (
                <ul className="flex flex-col gap-0.5 text-xs text-ink-2">
                  {velocity.data.map((v, idx) => (
                    <li key={`${v.name}-${idx}`}>
                      {v.name}: {v.completedPoints} of {v.committedPoints}{" "}
                      points
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </CollapsibleContent>
        </Collapsible>
      ) : null}

      <AlertDialog open={confirmComplete} onOpenChange={setConfirmComplete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Complete {active?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Unfinished tasks will move to{" "}
              {leftover === "next" && planned[0]
                ? planned[0].name
                : "the backlog"}
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (!active) return;
                setConfirmComplete(false);
                void run("complete the sprint", async () => {
                  await trpc.sprint.complete.mutate({
                    projectId,
                    id: active.id,
                    unfinished: leftover,
                  });
                  toastSuccess(`${active.name} completed`);
                });
              }}
            >
              Complete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(confirmDeleteSprint)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteSprint(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete planned sprint?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDeleteSprint
                ? `“${confirmDeleteSprint.name}” will be deleted and any assigned tasks will return to the backlog.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (!confirmDeleteSprint) return;
                const targetSprint = confirmDeleteSprint;
                setConfirmDeleteSprint(null);
                void run("delete the sprint", async () => {
                  await trpc.sprint.remove.mutate({
                    projectId,
                    id: targetSprint.id,
                  });
                  toastSuccess(`${targetSprint.name} deleted`);
                });
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
