import type { ReactNode } from "react";
import type {
  BulkChange,
  TaskStatus,
  WorkspaceTask,
} from "~/src/features/tasks/lib/types";
import type { TaskGroup, TaskSort } from "./../task-workspace-header";

export const columns: TaskStatus[] = [
  "in-progress",
  "review",
  "todo",
  "backlog",
  "done",
];

export const doneVisible = 3;

export type Swimlane = {
  id: string;
  title: string;
  icon?: ReactNode;
  tasks: WorkspaceTask[];
  totalPoints: number;
};

export type TaskBoardProps = {
  tasks: WorkspaceTask[];
  group?: TaskGroup;
  sort?: TaskSort;
  defaultProjectId?: string;
  onTaskStatusChange?: (task: WorkspaceTask, status: TaskStatus) => void;
  onTasksChange?: (tasks: WorkspaceTask[], change: BulkChange) => void;
  onTaskCreated?: () => void | Promise<void>;
  empty?: ReactNode;
};
