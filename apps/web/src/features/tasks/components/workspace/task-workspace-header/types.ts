import type { ReactNode, RefObject } from "react";
import type { TaskPriority, TaskStatus } from "~/src/features/tasks/lib/types";

export type TaskGroup = "state" | "priority" | "project" | "assignee" | "none";
export type TaskSort = "due" | "priority" | "key" | "title";
export type TaskView = "list" | "board" | "calendar";
export type SavedView = "all" | "mine" | "week" | "overdue" | "blocked";
export type DueFilter = "overdue" | "today" | "week" | "none";
export type TableDensity = "comfortable" | "compact";

export const dueFilterLabels: Record<DueFilter, string> = {
  overdue: "Overdue",
  today: "Today",
  week: "This week",
  none: "No date",
};

export const savedViewLabels: Record<SavedView, string> = {
  all: "All tasks",
  mine: "My open",
  week: "Due this week",
  overdue: "Overdue",
  blocked: "Blocked",
};

export const groupLabels: Record<TaskGroup, string> = {
  state: "State",
  priority: "Priority",
  project: "Project",
  assignee: "Assignee",
  none: "None",
};

export const sortLabels: Record<TaskSort, string> = {
  due: "Due date",
  priority: "Priority",
  key: "Newest",
  title: "Title",
};

export const statusNames: Record<string, string> = {
  backlog: "Backlog",
  todo: "To do",
  "in-progress": "In progress",
  review: "Review",
  done: "Done",
};

export type TaskWorkspaceHeaderProps = {
  title: string;
  taskCount: number;
  totalCount: number;
  projectScoped?: boolean;
  defaultProjectId?: string;
  assigneeOptions: Array<{ id: string; name: string; count: number }>;
  teamOptions: Array<{ id: string; name: string; count: number }>;
  statusCounts: Record<TaskStatus, number>;
  priorityCounts: Record<TaskPriority, number>;
  dueCounts: Record<DueFilter, number>;
  filtersActive: boolean;
  searchQuery: string;
  statusFilters: Set<TaskStatus>;
  priorityFilters: Set<TaskPriority>;
  dueFilters: Set<DueFilter>;
  assigneeFilters: Set<string>;
  teamFilters: Set<string>;
  group: TaskGroup;
  sort: TaskSort;
  view: TaskView;
  viewControl: ReactNode;
  extraToolbarControls?: ReactNode;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  savedView: SavedView;
  onSavedViewChange: (value: SavedView) => void;
  /** Phones: no grouping, sorting or view switch, and the filters scroll. */
  compact?: boolean;
  onSearchQueryChange: (value: string) => void;
  onStatusFiltersChange: (value: Set<TaskStatus>) => void;
  onPriorityFiltersChange: (value: Set<TaskPriority>) => void;
  onDueFiltersChange: (value: Set<DueFilter>) => void;
  onAssigneeFiltersChange: (value: Set<string>) => void;
  onTeamFiltersChange: (value: Set<string>) => void;
  onGroupChange: (value: TaskGroup) => void;
  onSortChange: (value: TaskSort) => void;
  onClearFilters: () => void;
  onTaskCreated?: () => void | Promise<void>;
  toolsTrigger?: ReactNode;
};
