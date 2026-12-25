"use client";

import { useMemo, useState, type DragEvent, type FC } from "react";
import type { TaskPriority, TaskStatus } from "~/src/features/tasks/lib/types";
import { EmptyTasks } from "./empty-tasks";
import { sortTasks } from "./list-view/list-view-helpers";
import {
  columns,
  type Swimlane,
  type TaskBoardProps,
} from "./task-board/types";
import { useSwimlanes } from "./task-board/use-swimlanes";
import { SwimlanesView } from "./task-board/swimlanes-view";
import { ColumnView } from "./task-board/column-view";

export const TaskBoard: FC<TaskBoardProps> = ({
  tasks,
  group = "state",
  sort = "due",
  defaultProjectId,
  onTaskStatusChange,
  onTasksChange,
  onTaskCreated,
  empty,
}) => {
  const [showAllDone, setShowAllDone] = useState(false);
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>(
    {},
  );

  const sortedTasks = useMemo(() => sortTasks(tasks, sort), [tasks, sort]);
  const shown = columns;

  function handleDrop(
    event: DragEvent<HTMLElement>,
    status: TaskStatus,
    lane?: Swimlane,
  ) {
    event.preventDefault();

    const taskId = event.dataTransfer.getData("text/plain");
    const task = sortedTasks.find((candidate) => candidate.id === taskId);

    if (!task) {
      return;
    }

    if (lane && onTasksChange) {
      if (lane.id.startsWith("priority-")) {
        const nextPriority = lane.id.replace("priority-", "") as TaskPriority;
        if (task.priority !== nextPriority) {
          onTasksChange([task], { priority: nextPriority });
        }
      } else if (
        lane.id === "assignee-unassigned" &&
        task.assigneeUserId !== null
      ) {
        onTasksChange([task], {
          assignedToMemberId: null,
          assignee: "Unassigned",
          assigneeUserId: null,
        });
      }
    }

    if (task.status !== status) {
      onTaskStatusChange?.(task, status);
    }
  }

  const toggleLane = (laneId: string) => {
    setCollapsedLanes((prev) => ({
      ...prev,
      [laneId]: !prev[laneId],
    }));
  };

  const isSwimlaneMode =
    group === "assignee" || group === "priority" || group === "project";

  const swimlanes = useSwimlanes(sortedTasks, group, isSwimlaneMode);

  // After every hook, so the hook order never changes between renders.
  if (!sortedTasks.length) {
    return (
      empty ?? (
        <EmptyTasks
          onTaskCreated={onTaskCreated}
          defaultProjectId={defaultProjectId}
        />
      )
    );
  }

  if (isSwimlaneMode) {
    return (
      <SwimlanesView
        shown={shown}
        tasks={sortedTasks}
        swimlanes={swimlanes}
        collapsedLanes={collapsedLanes}
        onToggleLane={toggleLane}
        onDrop={handleDrop}
        canChangeStatus={Boolean(onTaskStatusChange)}
      />
    );
  }

  return (
    <ColumnView
      shown={shown}
      tasks={sortedTasks}
      showAllDone={showAllDone}
      setShowAllDone={setShowAllDone}
      onDrop={handleDrop}
      defaultProjectId={defaultProjectId}
      onTaskCreated={onTaskCreated}
      canChangeStatus={Boolean(onTaskStatusChange)}
    />
  );
};
