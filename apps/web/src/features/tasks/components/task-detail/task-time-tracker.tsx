"use client";

import { useCallback, useEffect, useState } from "react";
import { PlayIcon, SquareIcon, PlusIcon, TimerIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";

import type { TaskDetail, TaskTimeLogItem } from "./types";
import { formatMinutes } from "./time-tracker/time-tracker-utils";
import { EstimateSelector } from "./time-tracker/estimate-selector";
import { ManualTimeForm } from "./time-tracker/manual-time-form";
import { TimeLogHistory } from "./time-tracker/time-log-history";

export function TaskTimeTracker({
  task,
  canEdit,
  onTaskUpdated,
}: {
  task: TaskDetail;
  canEdit: boolean;
  onTaskUpdated?: () => void;
}) {
  const trpc = useTrpcClient();
  const [seconds, setSeconds] = useState(0);
  const [isLogging, setIsLogging] = useState(false);
  const [isTogglingTimer, setIsTogglingTimer] = useState(false);
  const [isSavingEstimate, setIsSavingEstimate] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [timeLogs, setTimeLogs] = useState<TaskTimeLogItem[]>(
    task.timeLogs ?? [],
  );
  const [totalMinutes, setTotalMinutes] = useState(task.timeSpentMinutes ?? 0);
  const [estimatePoints, setEstimatePoints] = useState<number | null>(
    task.estimatePoints ?? null,
  );

  useEffect(() => {
    setTimeLogs(task.timeLogs ?? []);
    setTotalMinutes(task.timeSpentMinutes ?? 0);
    setEstimatePoints(task.estimatePoints ?? null);
  }, [task.id, task.timeLogs, task.timeSpentMinutes, task.estimatePoints]);

  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elsewhere, setElsewhere] = useState<string | null>(null);

  const syncRunningTimer = useCallback(async () => {
    try {
      const timer = await trpc.timesheet.running.query();
      if (timer?.taskKey === task.key) {
        setStartedAt(new Date(timer.startedAt).getTime());
        setElsewhere(null);
      } else {
        setStartedAt(null);
        setElsewhere(timer?.taskKey ?? null);
      }
    } catch {
      // Non-fatal background sync
    }
  }, [trpc, task.key]);

  // The timer lives on the server, so a refresh or another tab sees it too.
  useEffect(() => {
    void syncRunningTimer();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncRunningTimer();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("kyren-timer");
      channel.onmessage = () => {
        void syncRunningTimer();
      };
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      channel?.close();
    };
  }, [syncRunningTimer]);

  const isRunning = startedAt !== null;

  useEffect(() => {
    if (startedAt === null) {
      setSeconds(0);
      return;
    }

    const tick = () =>
      setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));

    tick();
    const interval = setInterval(tick, 1000);

    return () => clearInterval(interval);
  }, [startedAt]);

  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const timerDisplay =
    hours > 0
      ? `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
      : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  async function handleStart() {
    if (!canEdit || isTogglingTimer) return;
    setIsTogglingTimer(true);
    try {
      await trpc.timesheet.start.mutate({ key: task.key });
      setStartedAt(Date.now());
      setElsewhere(null);
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel("kyren-timer");
        ch.postMessage({ type: "timer-changed" });
        ch.close();
      }
    } catch {
      toastError("Error", "Could not start the timer");
    } finally {
      setIsTogglingTimer(false);
    }
  }

  async function handleStop() {
    if (!canEdit || isTogglingTimer) return;
    setIsTogglingTimer(true);
    try {
      const stopped = await trpc.timesheet.stop.mutate();
      setStartedAt(null);

      if (stopped) {
        setTotalMinutes(stopped.totalTimeSpentMinutes);
        toastSuccess(`Logged ${formatMinutes(stopped.minutes)}`);
        onTaskUpdated?.();
      }
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel("kyren-timer");
        ch.postMessage({ type: "timer-changed" });
        ch.close();
      }
    } catch {
      toastError("Error", "Could not stop the timer");
    } finally {
      setIsTogglingTimer(false);
    }
  }

  async function logTime(duration: number, note?: string): Promise<boolean> {
    if (!canEdit || duration <= 0 || isLogging) return false;
    setIsLogging(true);
    try {
      const res = await trpc.task.logTime.mutate({
        key: task.key,
        durationMinutes: duration,
        note: note || null,
      });

      setTotalMinutes(res.totalTimeSpentMinutes);
      if (res.log) {
        setTimeLogs((prev) => [
          {
            id: res.log.id,
            durationMinutes: res.log.durationMinutes,
            note: res.log.note,
            createdAt: new Date(res.log.createdAt),
            userName: "You",
          },
          ...prev,
        ]);
      }
      setShowManualForm(false);
      toastSuccess(`Logged ${formatMinutes(duration)}`);
      onTaskUpdated?.();
      return true;
    } catch {
      toastError("Error", "Could not save logged time");
      return false;
    } finally {
      setIsLogging(false);
    }
  }

  async function handleEstimateChange(points: number | null) {
    if (!canEdit || isSavingEstimate || points === estimatePoints) return;
    const previousEstimate = estimatePoints;
    setEstimatePoints(points);
    setIsSavingEstimate(true);
    try {
      await trpc.task.updateTaskByKey.mutate({
        key: task.key,
        estimatePoints: points,
      });
      toastSuccess(points ? `Estimated: ${points} pts` : "Estimate cleared");
      onTaskUpdated?.();
    } catch {
      toastError("Error", "Could not update estimate");
      setEstimatePoints(previousEstimate);
    } finally {
      setIsSavingEstimate(false);
    }
  }

  return (
    <section aria-label="Time & Estimation" className="tile p-5">
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <TimerIcon className="size-4 text-ink-3" aria-hidden="true" />
          <h2 className="eyebrow text-ink">Time & Estimate</h2>
        </div>
        <span className="font-mono text-xs font-medium text-ink-2">
          {formatMinutes(totalMinutes)} logged
        </span>
      </div>

      {/* Stopwatch & Action Bar */}
      {canEdit ? (
        <div className="flex flex-wrap items-center gap-2 pt-1 pb-3">
          {isRunning ? (
            <Button
              size="sm"
              variant="destructive"
              disabled={isTogglingTimer}
              onClick={() => void handleStop()}
              className="h-8 gap-2 font-mono text-xs"
            >
              <SquareIcon className="size-3 fill-current" />
              <span>Stop ({timerDisplay})</span>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={isTogglingTimer}
              onClick={() => void handleStart()}
              className="h-8 gap-1.5 font-mono text-xs"
            >
              <PlayIcon className="size-3 fill-current text-success" />
              <span>{elsewhere ? "Switch timer here" : "Start Timer"}</span>
            </Button>
          )}
          {elsewhere && !isRunning ? (
            <span className="text-xs text-ink-3">
              Timer running on {elsewhere}
            </span>
          ) : null}

          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowManualForm((v) => !v)}
            className="h-8 gap-1 text-xs text-ink-2 hover:text-ink"
          >
            <PlusIcon className="size-3.5" />
            <span>Manual Entry</span>
          </Button>
        </div>
      ) : null}

      {canEdit && showManualForm && (
        <ManualTimeForm isLogging={isLogging} onLog={logTime} />
      )}

      <EstimateSelector
        estimatePoints={estimatePoints}
        canEdit={canEdit && !isSavingEstimate}
        onEstimateChange={handleEstimateChange}
      />

      <TimeLogHistory timeLogs={timeLogs} />
    </section>
  );
}
