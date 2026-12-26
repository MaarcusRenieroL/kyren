"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";
import { type PulseItem } from "@kyren/ui/components/team-pulse";
import { isFocusable, rankTasks } from "@kyren/utils";
import type { TodayData, TodayTask } from "~/src/lib/today-data";
import { everyWhileVisible } from "~/src/lib/poll";
import { useRealtimeEvent } from "~/src/lib/use-realtime";
import { dayMs, shortAgo } from "../today-helpers";

export interface UseTodayControllerProps {
  data: TodayData;
}

export function useTodayController({ data }: UseTodayControllerProps) {
  const trpc = useTrpcClient();
  const router = useRouter();
  const [tasks, setTasks] = useState<TodayTask[]>(data.tasks);
  const [done, setDone] = useState(data.doneToday);
  const [timer, setTimer] = useState(data.timer);
  const [celebrating, setCelebrating] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState<PulseItem[]>([]);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [greeting, setGreeting] = useState<{
    hello: string;
    date: string;
  } | null>(null);

  const finishTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const realtimeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const now = new Date();
    const hour = now.getHours();
    const hello =
      hour < 12
        ? "Good morning"
        : hour < 18
          ? "Good afternoon"
          : "Good evening";
    const date = now
      .toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
      })
      .replace(",", "")
      .toUpperCase();
    setGreeting({ hello, date });
  }, []);

  useEffect(() => {
    const timers = finishTimersRef.current;

    return () => {
      for (const id of timers) clearTimeout(id);
      if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current);
    };
  }, []);

  useRealtimeEvent(["task.updated"], () => {
    if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current);
    realtimeTimerRef.current = setTimeout(() => {
      realtimeTimerRef.current = null;
      router.refresh();
    }, 500);
  });

  useEffect(() => {
    return everyWhileVisible(() => router.refresh(), 120_000);
  }, [router]);

  useEffect(() => {
    if (!celebrating) {
      setTasks(data.tasks);
      setDone(data.doneToday);
      setTimer(data.timer);
    }
  }, [data.tasks, data.doneToday, data.timer, celebrating]);

  const ranked = useMemo(
    () => rankTasks(tasks, new Date(), data.todayStartMs),
    [tasks, data.todayStartMs],
  );
  const focus = ranked[0] ?? null;
  const task = focus?.task ?? null;
  const next = ranked.slice(1, 4);
  const today = data.todayStartMs;

  const dueToday = tasks.filter(
    (item) =>
      isFocusable(item) &&
      item.dueAt &&
      new Date(item.dueAt).getTime() < today + dayMs &&
      new Date(item.dueAt).getTime() >= today,
  ).length;

  const overdue = tasks.filter(
    (item) =>
      isFocusable(item) && item.dueAt && new Date(item.dueAt).getTime() < today,
  ).length;

  const counts = [
    overdue ? `${overdue} overdue` : null,
    dueToday || !overdue ? `${dueToday} due today` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const planned =
    done +
    tasks.filter(
      (item) =>
        isFocusable(item) &&
        (item.key === task?.key ||
          item.status === "in-progress" ||
          (item.dueAt && new Date(item.dueAt).getTime() < today + dayMs)),
    ).length;

  const running = Boolean(task && timer?.taskKey === task.key);
  const otherRunningTimer =
    timer && (!task || timer.taskKey !== task.key) ? timer : null;
  const inProgress = tasks.filter(
    (item) => item.status === "in-progress",
  ).length;

  const pulse: PulseItem[] = useMemo(
    () => [
      ...local,
      ...data.pulse.map((item) => ({
        id: item.id,
        actor: item.actor,
        verb: item.verb,
        taskKey: item.taskKey,
        title: item.title,
        href: item.href,
        when: shortAgo(item.at),
      })),
    ],
    [local, data.pulse],
  );

  const announce = useCallback((verb: PulseItem["verb"], item: TodayTask) => {
    const id = `local-${item.key}-${verb}-${Date.now()}`;
    setLocal((current) =>
      [
        {
          id,
          actor: "You",
          verb,
          taskKey: item.key,
          title: item.name,
          href: item.href,
          when: "now",
        },
        ...current,
      ].slice(0, 4),
    );
    setFresh(new Set([id]));
  }, []);

  const setStatus = useCallback(
    async (item: TodayTask, status: "in-progress" | "done") => {
      await trpc.task.updateTaskByKey.mutate({ key: item.key, status });
    },
    [trpc],
  );

  const start = useCallback(async () => {
    if (!task || !task.canUpdate || busy || running) return;
    setBusy(true);
    const previous = { tasks, timer };
    setTasks((current) =>
      current.map((item) =>
        item.key === task.key ? { ...item, status: "in-progress" } : item,
      ),
    );
    setTimer({
      taskKey: task.key,
      taskName: task.name,
      taskHref: task.href,
      startedAt: new Date().toISOString(),
    });

    try {
      if (task.status !== "in-progress") {
        await setStatus(task, "in-progress");
        announce("started", task);
      }
    } catch {
      setTasks(previous.tasks);
      setTimer(previous.timer);
      toastError(
        "Could not start the task",
        "Your change was not saved. Try again in a moment.",
      );
      setBusy(false);
      return;
    }

    try {
      await trpc.timesheet.start.mutate({ key: task.key });
    } catch {
      setTimer(previous.timer);
      toastError(
        "The task is in progress, but the timer did not start",
        "Press Resume to try the timer again.",
      );
    } finally {
      setBusy(false);
    }
  }, [task, busy, running, tasks, timer, announce, setStatus, trpc]);

  const pause = useCallback(async () => {
    if (!task || !task.canUpdate || busy || !running) return;
    setBusy(true);
    const previous = timer;
    setTimer(null);
    try {
      await trpc.timesheet.stop.mutate();
    } catch {
      setTimer(previous);
      toastError(
        "Could not pause the timer",
        "Your change was not saved. Try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }, [task, busy, running, timer, trpc]);

  const stopOtherTimer = useCallback(async () => {
    if (!otherRunningTimer || busy) return;
    setBusy(true);
    const previous = timer;
    setTimer(null);
    try {
      await trpc.timesheet.stop.mutate();
      router.refresh();
    } catch {
      setTimer(previous);
      toastError(
        "Could not pause the timer",
        "Your change was not saved. Try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }, [otherRunningTimer, busy, timer, trpc, router]);

  const finish = useCallback(async () => {
    if (!task || !task.canUpdate || busy || celebrating) return;
    setBusy(true);
    setCelebrating(task.key);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let logged = false;

    try {
      if (running) {
        await trpc.timesheet.stop.mutate();
        setTimer(null);
        logged = true;
      }
      await setStatus(task, "done");
    } catch {
      setCelebrating(null);
      setBusy(false);
      if (logged) {
        router.refresh();
      }
      toastError(
        "Could not mark the task done",
        logged
          ? "Your time was logged, but the task is still open. Try again in a moment."
          : "Your change was not saved. Try again in a moment.",
      );
      return;
    }

    announce("finished", task);
    const t1 = setTimeout(
      () => setDone((count) => count + 1),
      reduced ? 0 : 380,
    );
    const t2 = setTimeout(
      () => {
        setTasks((current) => current.filter((item) => item.key !== task.key));
        setCelebrating(null);
        setBusy(false);
        router.refresh();
      },
      reduced ? 0 : 900,
    );
    finishTimersRef.current.push(t1, t2);
  }, [task, busy, celebrating, running, announce, setStatus, router, trpc]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.closest(
          "input, textarea, select, [contenteditable='true'], [role='dialog']",
        )
      ) {
        return;
      }
      if (!task?.canUpdate) return;
      if (event.key.toLowerCase() === "s") void (running ? pause() : start());
      if (event.key.toLowerCase() === "d") void finish();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [task?.canUpdate, running, start, pause, finish]);

  const pullNext = async () => {
    const item = data.unassignedNext;
    if (!item || !data.memberId) return;
    try {
      await trpc.task.updateTaskByKey.mutate({
        key: item.key,
        assignedToMemberId: data.memberId,
      });
      router.refresh();
    } catch {
      toastError(
        "Could not take that task",
        "You may not be allowed to assign tasks here.",
      );
    }
  };

  return {
    router,
    greeting,
    counts,
    tasks,
    task,
    focus,
    next,
    done,
    timer,
    running,
    otherRunningTimer,
    busy,
    celebrating,
    planned,
    inProgress,
    pulse,
    fresh,
    start,
    pause,
    stopOtherTimer,
    finish,
    pullNext,
  };
}
