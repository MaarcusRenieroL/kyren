"use client";

import Link from "next/link";
import { SquareIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { formatMinutes } from "~/src/features/tasks/lib/format";
import { paths } from "~/src/lib/paths";

type RunningTimer = {
  taskKey: string;
  startedAt: Date | string;
};

export function RunningTimerPill() {
  const trpc = useTrpcClient();
  const [timer, setTimer] = useState<RunningTimer | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [stopping, setStopping] = useState(false);

  const sync = useCallback(async () => {
    try {
      const running = await trpc.timesheet.running.query();
      setTimer(running ?? null);
    } catch {
      // Non-fatal: pill simply hides if unreachable
    }
  }, [trpc]);

  useEffect(() => {
    void sync();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void sync();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("kyren-timer");
      channel.onmessage = () => {
        void sync();
      };
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      channel?.close();
    };
  }, [sync]);

  useEffect(() => {
    if (!timer) {
      setSeconds(0);
      return;
    }
    const startedMs = new Date(timer.startedAt).getTime();
    const tick = () =>
      setSeconds(Math.max(0, Math.floor((Date.now() - startedMs) / 1000)));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  if (!timer) return null;

  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const display =
    hours > 0
      ? `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
      : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  async function handleStop() {
    if (stopping) return;
    setStopping(true);
    try {
      const stopped = await trpc.timesheet.stop.mutate();
      setTimer(null);
      if (stopped) {
        toastSuccess(`Logged ${formatMinutes(stopped.minutes)}`);
      }
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel("kyren-timer");
        ch.postMessage({ type: "timer-changed" });
        ch.close();
      }
    } catch {
      toastError("Error", "Could not stop the timer");
    } finally {
      setStopping(false);
    }
  }

  return (
    <div
      data-slot="running-timer-pill"
      className="flex h-8 items-center gap-1.5 rounded-full border border-signal/40 bg-signal-subtle/60 pl-2.5 pr-1 font-mono text-xs text-ink"
    >
      <span
        aria-hidden="true"
        className="size-2 animate-pulse rounded-full bg-signal"
      />
      <Link
        href={paths.task(timer.taskKey)}
        className="font-semibold hover:underline"
      >
        {timer.taskKey}
      </Link>
      <span className="text-ink-2 tabular-nums">{display}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={stopping}
        aria-label={`End timer on ${timer.taskKey}`}
        onClick={() => void handleStop()}
        className="size-6 rounded-full text-ink-2 hover:bg-destructive/15 hover:text-destructive"
      >
        <SquareIcon className="size-3 fill-current" />
      </Button>
    </div>
  );
}
