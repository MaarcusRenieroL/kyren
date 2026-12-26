import { useMemo } from "react";
import type { WorkspaceTask } from "~/src/features/tasks/lib/types";
import type { TimeBucket, TimelineScale, TimelineTask } from "./types";

function isoWeekNumber(date: Date): number {
  const target = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(
    ((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
}

type UseTimelineLayoutParams = {
  tasks: WorkspaceTask[];
  scale: TimelineScale;
  offsetWeeks: number;
  criticalSet: Set<string>;
};

export function useTimelineLayout({
  tasks,
  scale,
  offsetWeeks,
  criticalSet,
}: UseTimelineLayoutParams) {
  // Establish base reference window around today
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const totalDays = scale === "days" ? 21 : 56;
  const daysBeforeToday = scale === "days" ? 5 : 14;

  const startDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysBeforeToday + offsetWeeks * 7);
    return d;
  }, [today, daysBeforeToday, offsetWeeks]);

  const endDate = useMemo(() => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + totalDays);
    return d;
  }, [startDate, totalDays]);

  // Generate day/week column buckets
  const timeBuckets: TimeBucket[] = useMemo(() => {
    const buckets: TimeBucket[] = [];
    const current = new Date(startDate);

    if (scale === "days") {
      for (let i = 0; i < totalDays; i++) {
        const isToday = current.getTime() === today.getTime();
        buckets.push({
          date: new Date(current),
          label: current.toLocaleDateString("en-US", { weekday: "narrow" }),
          subLabel: `${current.getDate()}`,
          isToday,
        });
        current.setDate(current.getDate() + 1);
      }
    } else {
      const numWeeks = Math.floor(totalDays / 7);
      for (let i = 0; i < numWeeks; i++) {
        const weekEnd = new Date(current);
        weekEnd.setDate(weekEnd.getDate() + 6);
        const isCurrentWeek =
          today.getTime() >= current.getTime() &&
          today.getTime() <= weekEnd.getTime();

        buckets.push({
          date: new Date(current),
          label: current.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          subLabel: `W${isoWeekNumber(current)}`,
          isToday: isCurrentWeek,
        });
        current.setDate(current.getDate() + 7);
      }
    }

    return buckets;
  }, [startDate, totalDays, scale, today]);

  // Map each task to a timeline position [startPercent, widthPercent]
  const timelineTasks: TimelineTask[] = useMemo(() => {
    const totalMs = endDate.getTime() - startDate.getTime();

    return tasks.map((task) => {
      const isCritical = criticalSet.has(task.key);

      if (!task.dueAt) {
        return {
          ...task,
          computedStart: null,
          computedDue: null,
          startPercent: null,
          widthPercent: null,
          offscreenDirection: null,
          isCritical,
        };
      }

      const taskDue = new Date(task.dueAt);
      taskDue.setHours(0, 0, 0, 0);
      const taskDueEnd = new Date(taskDue);
      taskDueEnd.setDate(taskDueEnd.getDate() + 1);

      const durationDays = Math.max(1, Math.min(10, task.estimatePoints ?? 2));
      const taskStart = new Date(taskDueEnd);
      taskStart.setDate(taskStart.getDate() - durationDays);

      const startOffsetMs = taskStart.getTime() - startDate.getTime();
      const endOffsetMs = taskDueEnd.getTime() - startDate.getTime();
      const inWindow = endOffsetMs > 0 && startOffsetMs < totalMs;
      const offscreenDirection = inWindow
        ? null
        : endOffsetMs <= 0
          ? "before"
          : "after";

      const rawStart = inWindow
        ? Math.max(0, Math.min(97.5, (startOffsetMs / totalMs) * 100))
        : null;
      const rawEnd = inWindow
        ? Math.max(0, Math.min(100, (endOffsetMs / totalMs) * 100))
        : null;
      const widthPercent =
        rawStart !== null && rawEnd !== null
          ? Math.min(100 - rawStart, Math.max(2.5, rawEnd - rawStart))
          : null;

      return {
        ...task,
        computedStart: taskStart,
        computedDue: taskDue,
        startPercent: rawStart,
        widthPercent,
        offscreenDirection,
        isCritical,
      };
    });
  }, [tasks, startDate, endDate, criticalSet]);

  return {
    timeBuckets,
    timelineTasks,
  };
}
