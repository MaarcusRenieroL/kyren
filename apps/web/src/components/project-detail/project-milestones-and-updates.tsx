"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ActivityIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CircleIcon,
  FlagIcon,
  PlusIcon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { usePermission } from "~/src/components/permissions/permission-provider";

type Milestone = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  dueAt: Date | null;
  createdAt: Date;
};

type StatusUpdate = {
  id: string;
  health: string;
  body: string;
  authorName: string;
  createdAt: Date;
};

const healthConfig: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  on_track: {
    label: "On track",
    dot: "bg-success",
    badge: "border-success/30 bg-success-subtle text-success-text",
  },
  at_risk: {
    label: "At risk",
    dot: "bg-warning",
    badge: "border-warning/30 bg-warning-subtle text-warning-text",
  },
  off_track: {
    label: "Off track",
    dot: "bg-danger",
    badge: "border-danger/30 bg-danger-subtle text-danger-text",
  },
};

function formatShortDate(
  date: Date | null | undefined,
  options?: { utc?: boolean },
) {
  if (!date) return null;
  const d = new Date(date);
  const now = new Date();
  const year = options?.utc ? d.getUTCFullYear() : d.getFullYear();
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(options?.utc ? { timeZone: "UTC" } : {}),
    ...(year !== now.getFullYear() ? { year: "numeric" as const } : {}),
  });
}

export function ProjectMilestonesAndUpdates({
  projectId,
}: {
  projectId: string;
}) {
  const trpc = useTrpcClient();
  const canUpdate = usePermission("projects.update", { projectId });

  const [milestones, setMilestones] = useState<Milestone[] | null>(null);
  const [updates, setUpdates] = useState<StatusUpdate[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [busyMilestoneId, setBusyMilestoneId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [addingUpdate, setAddingUpdate] = useState(false);
  const [updateHealth, setUpdateHealth] = useState<
    "on_track" | "at_risk" | "off_track"
  >("on_track");
  const [updateBody, setUpdateBody] = useState("");
  const [savingUpdate, setSavingUpdate] = useState(false);

  const [addingMilestone, setAddingMilestone] = useState(false);
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDue, setMilestoneDue] = useState("");
  const [savingMilestone, setSavingMilestone] = useState(false);

  const loadAll = useCallback(
    async (isCancelled?: () => boolean) => {
      setLoadError(null);
      try {
        const [m, u] = await Promise.all([
          trpc.project.milestonesList.query({ projectId }),
          trpc.project.statusUpdatesList.query({ projectId }),
        ]);
        if (isCancelled?.()) return;
        setMilestones(m as Milestone[]);
        setUpdates(u as StatusUpdate[]);
      } catch {
        if (isCancelled?.()) return;
        setLoadError("Could not load milestones and status updates.");
      }
    },
    [projectId, trpc],
  );

  useEffect(() => {
    let cancelled = false;
    setMilestones(null);
    setUpdates(null);
    setShowAllUpdates(false);
    setConfirmDeleteId(null);
    void loadAll(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  async function submitUpdate(event: FormEvent) {
    event.preventDefault();
    if (!updateBody.trim() || savingUpdate) return;
    setSavingUpdate(true);
    try {
      await trpc.project.statusUpdateCreate.mutate({
        projectId,
        health: updateHealth,
        body: updateBody.trim(),
      });
      setUpdateBody("");
      setAddingUpdate(false);
      toastSuccess("Status update posted");
      await loadAll();
    } catch (error) {
      toastError(error, "Could not post status update");
    } finally {
      setSavingUpdate(false);
    }
  }

  async function submitMilestone(event: FormEvent) {
    event.preventDefault();
    if (!milestoneTitle.trim() || savingMilestone) return;
    setSavingMilestone(true);
    try {
      await trpc.project.milestoneCreate.mutate({
        projectId,
        title: milestoneTitle.trim(),
        dueAt: milestoneDue ? new Date(`${milestoneDue}T12:00:00Z`) : null,
      });
      setMilestoneTitle("");
      setMilestoneDue("");
      setAddingMilestone(false);
      toastSuccess("Milestone added");
      await loadAll();
    } catch (error) {
      toastError(error, "Could not add milestone");
    } finally {
      setSavingMilestone(false);
    }
  }

  async function cycleMilestoneStatus(m: Milestone) {
    if (!canUpdate || busyMilestoneId) return;
    setBusyMilestoneId(m.id);
    const next =
      m.status === "planned"
        ? "completed"
        : m.status === "completed"
          ? "missed"
          : "planned";
    try {
      await trpc.project.milestoneUpdate.mutate({
        projectId,
        id: m.id,
        status: next,
      });
      await loadAll();
    } catch (error) {
      toastError(error, "Could not update milestone");
    } finally {
      setBusyMilestoneId(null);
    }
  }

  async function removeMilestone(id: string) {
    if (busyMilestoneId) return;
    setBusyMilestoneId(id);
    try {
      await trpc.project.milestoneDelete.mutate({ projectId, id });
      setConfirmDeleteId(null);
      toastSuccess("Milestone removed");
      await loadAll();
    } catch (error) {
      toastError(error, "Could not delete milestone");
    } finally {
      setBusyMilestoneId(null);
    }
  }

  const latestUpdate = updates?.[0] ?? null;
  const latestCfg = latestUpdate
    ? (healthConfig[latestUpdate.health] ?? healthConfig.on_track!)
    : null;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Status Updates */}
      <section
        aria-label="Status updates"
        className="flex flex-col overflow-hidden rounded-2xl border border-hairline/80 bg-surface/80 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ActivityIcon className="size-4 text-ink-3" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-ink">
              Status updates
            </h2>
            {latestCfg ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px]",
                  latestCfg.badge,
                )}
              >
                <span
                  className={cn("size-1.5 rounded-full", latestCfg.dot)}
                  aria-hidden="true"
                />
                {latestCfg.label}
              </span>
            ) : null}
          </div>
          {canUpdate ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAddingUpdate((v) => !v)}
            >
              <PlusIcon className="size-3.5" />
              Post update
            </Button>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-5">
          {addingUpdate && canUpdate ? (
            <form
              onSubmit={submitUpdate}
              className="flex flex-col gap-3 rounded-xl border border-hairline bg-sunken/35 p-3.5"
            >
              <Select
                value={updateHealth}
                onValueChange={(v) =>
                  setUpdateHealth(v as "on_track" | "at_risk" | "off_track")
                }
              >
                <SelectTrigger aria-label="Project health" className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_track">On track</SelectItem>
                  <SelectItem value="at_risk">At risk</SelectItem>
                  <SelectItem value="off_track">Off track</SelectItem>
                </SelectContent>
              </Select>
              <Textarea
                rows={3}
                aria-label="Status update note"
                placeholder="Share progress, blockers, or next steps..."
                value={updateBody}
                onChange={(e) => setUpdateBody(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAddingUpdate(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  loading={savingUpdate}
                  disabled={!updateBody.trim() || savingUpdate}
                >
                  Post
                </Button>
              </div>
            </form>
          ) : null}

          {loadError && updates === null ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-sunken/30 px-3.5 py-2.5">
              <p className="text-[13px] text-ink-2">{loadError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadAll()}
              >
                Retry
              </Button>
            </div>
          ) : updates === null ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : updates.length === 0 ? (
            <p className="text-[13px] text-ink-3">
              No status updates yet. Post an update to keep stakeholders
              aligned.
            </p>
          ) : (
            <>
              <ul className="flex flex-col divide-y divide-hairline/60">
                {(showAllUpdates ? updates : updates.slice(0, 4)).map((u) => {
                  const cfg = healthConfig[u.health] ?? healthConfig.on_track!;
                  return (
                    <li
                      key={u.id}
                      className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px]",
                            cfg.badge,
                          )}
                        >
                          <span
                            className={cn("size-1.5 rounded-full", cfg.dot)}
                            aria-hidden="true"
                          />
                          {cfg.label}
                        </span>
                        <span className="font-mono text-[11px] text-ink-3">
                          {u.authorName} · {formatShortDate(u.createdAt)}
                        </span>
                      </div>
                      <p className="text-[13px] leading-5 whitespace-pre-line text-ink-2">
                        {u.body}
                      </p>
                    </li>
                  );
                })}
              </ul>
              {updates.length > 4 ? (
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAllUpdates((v) => !v)}
                    className="h-7 px-2 text-xs text-ink-2"
                  >
                    {showAllUpdates
                      ? "Show fewer"
                      : `Show all (${updates.length})`}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>

      {/* Milestones */}
      <section
        aria-label="Milestones"
        className="flex flex-col overflow-hidden rounded-2xl border border-hairline/80 bg-surface/80 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FlagIcon className="size-4 text-ink-3" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-ink">Milestones</h2>
            {milestones ? (
              <span className="font-mono text-xs text-ink-3">
                {milestones.filter((m) => m.status === "completed").length}/
                {milestones.length}
              </span>
            ) : null}
          </div>
          {canUpdate ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAddingMilestone((v) => !v)}
            >
              <PlusIcon className="size-3.5" />
              Add milestone
            </Button>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-5">
          {addingMilestone && canUpdate ? (
            <form
              onSubmit={submitMilestone}
              className="flex flex-col gap-3 rounded-xl border border-hairline bg-sunken/35 p-3.5"
            >
              <Input
                aria-label="Milestone title"
                placeholder="e.g. Beta launch"
                value={milestoneTitle}
                onChange={(e) => setMilestoneTitle(e.target.value)}
              />
              <Input
                type="date"
                aria-label="Milestone target date"
                value={milestoneDue}
                onChange={(e) => setMilestoneDue(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAddingMilestone(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  loading={savingMilestone}
                  disabled={!milestoneTitle.trim() || savingMilestone}
                >
                  Add
                </Button>
              </div>
            </form>
          ) : null}

          {loadError && milestones === null ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-sunken/30 px-3.5 py-2.5">
              <p className="text-[13px] text-ink-2">{loadError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadAll()}
              >
                Retry
              </Button>
            </div>
          ) : milestones === null ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : milestones.length === 0 ? (
            <p className="text-[13px] text-ink-3">
              No milestones yet. Add key checkpoints to track delivery dates.
            </p>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/60"
                >
                  <span
                    className="block h-full rounded-full bg-status-done transition-all duration-500"
                    style={{
                      width: `${Math.round(
                        (milestones.filter((m) => m.status === "completed")
                          .length /
                          milestones.length) *
                          100,
                      )}%`,
                    }}
                  />
                </span>
                <span className="font-mono text-[11px] text-ink-3 tabular-nums">
                  {Math.round(
                    (milestones.filter((m) => m.status === "completed").length /
                      milestones.length) *
                      100,
                  )}
                  %
                </span>
              </div>
              <ul className="flex flex-col divide-y divide-hairline/60">
                {milestones.map((m) => {
                  const Icon =
                    m.status === "completed"
                      ? CheckCircle2Icon
                      : m.status === "missed"
                        ? XCircleIcon
                        : CircleIcon;
                  return (
                    <li
                      key={m.id}
                      className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0"
                    >
                      <button
                        type="button"
                        disabled={!canUpdate || busyMilestoneId === m.id}
                        onClick={() => void cycleMilestoneStatus(m)}
                        aria-label={`Toggle milestone ${m.title} (${m.status})`}
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-md transition-colors",
                          canUpdate && "hover:bg-hover",
                          m.status === "completed"
                            ? "text-success-text"
                            : m.status === "missed"
                              ? "text-danger-text"
                              : "text-ink-3",
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </button>
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[13px] font-medium",
                          m.status === "completed"
                            ? "text-ink-3 line-through"
                            : "text-ink",
                        )}
                      >
                        {m.title}
                      </span>
                      {m.dueAt ? (
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-ink-3">
                          <CalendarIcon className="size-3" aria-hidden="true" />
                          {formatShortDate(m.dueAt, { utc: true })}
                        </span>
                      ) : null}
                      {canUpdate ? (
                        confirmDeleteId === m.id ? (
                          <span className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={busyMilestoneId === m.id}
                              onClick={() => void removeMilestone(m.id)}
                              className="h-7 px-2 text-[11px]"
                            >
                              Confirm
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busyMilestoneId === m.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-7 px-2 text-[11px]"
                            >
                              Cancel
                            </Button>
                          </span>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={busyMilestoneId === m.id}
                            aria-label={`Delete milestone ${m.title}`}
                            onClick={() => setConfirmDeleteId(m.id)}
                            className="size-7 shrink-0 text-ink-3 hover:text-danger-text"
                          >
                            <Trash2Icon className="size-3.5" />
                          </Button>
                        )
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
