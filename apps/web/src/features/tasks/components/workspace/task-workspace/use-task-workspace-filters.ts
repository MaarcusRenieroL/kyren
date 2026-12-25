import { useMemo, useState } from "react";
import { useCurrentUserId } from "~/src/components/permissions/permission-provider";
import { statusLabels } from "~/src/features/tasks/lib/constants";
import type {
  TaskPriority,
  TaskStatus,
  WorkspaceTask,
} from "~/src/features/tasks/lib/types";
import {
  dueFilterLabels,
  savedViewLabels,
  type DueFilter,
  type SavedView,
  type TaskGroup,
  type TaskSort,
  type TaskView,
} from "./../task-workspace-header";
import type { SprintScope } from "./../sprint-panel";
import type { ViewConfig, NewViewConfig } from "./../saved-views-menu";

export function useTaskWorkspaceFilters({
  tasks,
  projectSlug,
  initialStatus,
  chosenView,
  setView,
}: {
  tasks: WorkspaceTask[];
  projectSlug?: string;
  initialStatus: TaskStatus | "all";
  chosenView: TaskView;
  setView: (v: TaskView) => void;
}) {
  const userId = useCurrentUserId();
  const [savedView, setSavedView] = useState<SavedView>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilters, setStatusFilters] = useState<Set<TaskStatus>>(() =>
    initialStatus === "all" ? new Set() : new Set([initialStatus]),
  );
  const [priorityFilters, setPriorityFilters] = useState<Set<TaskPriority>>(
    () => new Set(),
  );
  const [dueFilters, setDueFilters] = useState<Set<DueFilter>>(() => new Set());
  const [assigneeFilters, setAssigneeFilters] = useState<Set<string>>(
    () => new Set(),
  );
  const [teamFilters, setTeamFilters] = useState<Set<string>>(() => new Set());
  const [group, setGroup] = useState<TaskGroup>("state");
  const [sort, setSort] = useState<TaskSort>("due");
  const [sprintScope, setSprintScope] = useState<SprintScope>("all");
  const [activeSprintId, setActiveSprintId] = useState<string | null>(null);

  const scopedTasks = useMemo(
    () =>
      projectSlug
        ? tasks.filter((task) => task.projectSlug === projectSlug)
        : tasks,
    [tasks, projectSlug],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<TaskStatus, number> = {
      backlog: 0,
      todo: 0,
      "in-progress": 0,
      review: 0,
      done: 0,
    };
    for (const task of scopedTasks) {
      counts[task.status] = (counts[task.status] ?? 0) + 1;
    }
    return counts;
  }, [scopedTasks]);

  const priorityCounts = useMemo(() => {
    const counts: Record<TaskPriority, number> = {
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const task of scopedTasks) {
      counts[task.priority] = (counts[task.priority] ?? 0) + 1;
    }
    return counts;
  }, [scopedTasks]);

  const dueCounts = useMemo(() => {
    const counts: Record<DueFilter, number> = {
      overdue: 0,
      today: 0,
      week: 0,
      none: 0,
    };
    const now = new Date();
    const nowMs = now.getTime();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    const weekEnd = new Date(todayEnd);
    weekEnd.setDate(weekEnd.getDate() + ((7 - weekEnd.getDay()) % 7));

    for (const task of scopedTasks) {
      if (!task.dueAt) {
        counts.none += 1;
        continue;
      }
      if (task.status === "done") continue;
      const dueMs = new Date(task.dueAt).getTime();
      if (dueMs < nowMs) counts.overdue += 1;
      if (dueMs >= todayStart.getTime() && dueMs <= todayEnd.getTime()) {
        counts.today += 1;
      }
      if (dueMs >= todayStart.getTime() && dueMs <= weekEnd.getTime()) {
        counts.week += 1;
      }
    }
    return counts;
  }, [scopedTasks]);

  const assigneeOptions = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const task of scopedTasks) {
      const id = task.assigneeUserId ?? "__unassigned__";
      const existing = map.get(id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(id, { name: task.assignee || "Unassigned", count: 1 });
      }
    }
    return Array.from(map, ([id, entry]) => ({
      id,
      name: entry.name,
      count: entry.count,
    })).sort((a, b) => {
      if (a.id === "__unassigned__") return 1;
      if (b.id === "__unassigned__") return -1;
      return a.name.localeCompare(b.name);
    });
  }, [scopedTasks]);

  const teamOptions = useMemo(() => {
    const options = new Map<string, { name: string; count: number }>();
    for (const task of scopedTasks) {
      if (task.teamId && task.teamName) {
        const existing = options.get(task.teamId);
        if (existing) existing.count += 1;
        else options.set(task.teamId, { name: task.teamName, count: 1 });
      }
    }
    return Array.from(options, ([id, entry]) => ({
      id,
      name: entry.name,
      count: entry.count,
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, [scopedTasks]);

  const filteredTasks = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    const now = new Date();
    const nowMs = now.getTime();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    const weekEnd = new Date(todayEnd);
    weekEnd.setDate(weekEnd.getDate() + ((7 - weekEnd.getDay()) % 7));

    return tasks.filter((task) => {
      const matchesView =
        savedView === "all" ||
        (savedView === "mine"
          ? task.assigneeUserId === userId && task.status !== "done"
          : savedView === "overdue"
            ? task.status !== "done" &&
              Boolean(task.dueAt) &&
              new Date(task.dueAt!).getTime() < nowMs
            : savedView === "blocked"
              ? task.blockedBy.length > 0 && task.status !== "done"
              : task.status !== "done" &&
                Boolean(task.dueAt) &&
                new Date(task.dueAt!).getTime() <= weekEnd.getTime());
      const matchesProject = !projectSlug || task.projectSlug === projectSlug;
      const matchesSearch =
        !normalizedSearch ||
        [
          task.key,
          task.title,
          task.description,
          task.projectName,
          task.teamName ?? "",
          task.assignee,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);
      const matchesStatus =
        statusFilters.size === 0 || statusFilters.has(task.status);
      const matchesPriority =
        priorityFilters.size === 0 || priorityFilters.has(task.priority);
      const matchesDue =
        dueFilters.size === 0 ||
        Array.from(dueFilters).some((bucket) => {
          if (bucket === "none") return !task.dueAt;
          if (!task.dueAt || task.status === "done") return false;
          const dueMs = new Date(task.dueAt).getTime();
          if (bucket === "overdue") return dueMs < nowMs;
          if (bucket === "today") {
            return dueMs >= todayStart.getTime() && dueMs <= todayEnd.getTime();
          }
          return dueMs >= todayStart.getTime() && dueMs <= weekEnd.getTime();
        });
      const matchesAssignee =
        assigneeFilters.size === 0 ||
        assigneeFilters.has(task.assigneeUserId ?? "__unassigned__") ||
        assigneeFilters.has(task.assignee);
      const matchesTeam =
        teamFilters.size === 0 ||
        (teamFilters.has("workspace") && !task.teamId) ||
        (task.teamId ? teamFilters.has(task.teamId) : false);
      const matchesScope =
        sprintScope === "all" ||
        (sprintScope === "sprint"
          ? Boolean(activeSprintId) && task.sprintId === activeSprintId
          : !task.sprintId);

      return (
        matchesView &&
        matchesProject &&
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesDue &&
        matchesAssignee &&
        matchesTeam &&
        matchesScope
      );
    });
  }, [
    savedView,
    userId,
    assigneeFilters,
    dueFilters,
    priorityFilters,
    projectSlug,
    searchQuery,
    sprintScope,
    activeSprintId,
    statusFilters,
    tasks,
    teamFilters,
  ]);

  const filtersActive =
    savedView !== "all" ||
    Boolean(searchQuery.trim()) ||
    statusFilters.size > 0 ||
    priorityFilters.size > 0 ||
    dueFilters.size > 0 ||
    assigneeFilters.size > 0 ||
    teamFilters.size > 0 ||
    sprintScope !== "all";

  const firstOf = <T extends string>(set: Set<T>): T | "all" =>
    set.size === 1 ? (Array.from(set)[0] ?? "all") : "all";

  const currentConfig: NewViewConfig = {
    search: searchQuery.trim(),
    status: firstOf(statusFilters),
    priority: firstOf(priorityFilters),
    assignee: firstOf(assigneeFilters),
    team: firstOf(teamFilters),
    group,
    sort,
    view: chosenView,
    sprintScope,
  };

  const applyConfig = (config: ViewConfig) => {
    setSearchQuery(config.search);
    setStatusFilters(
      config.status && config.status !== "all"
        ? new Set([config.status as TaskStatus])
        : new Set(),
    );
    setPriorityFilters(
      config.priority && config.priority !== "all"
        ? new Set([config.priority as TaskPriority])
        : new Set(),
    );
    setAssigneeFilters(
      config.assignee && config.assignee !== "all"
        ? new Set([config.assignee])
        : new Set(),
    );
    setTeamFilters(
      config.team && config.team !== "all" ? new Set([config.team]) : new Set(),
    );
    setGroup(config.group as TaskGroup);
    setSort(config.sort as TaskSort);
    setView(config.view as TaskView);
    setSprintScope(
      config.sprintScope === "sprint" || config.sprintScope === "backlog"
        ? config.sprintScope
        : "all",
    );
    setDueFilters(new Set());
    setSavedView("all");
  };

  const clearFilters = () => {
    setSavedView("all");
    setSearchQuery("");
    setStatusFilters(new Set());
    setPriorityFilters(new Set());
    setDueFilters(new Set());
    setAssigneeFilters(new Set());
    setTeamFilters(new Set());
    setSprintScope("all");
  };

  const filterSummary = [
    statusFilters.size > 0
      ? Array.from(statusFilters)
          .map((s) => statusLabels[s].toLowerCase())
          .join(", ")
      : null,
    assigneeFilters.size > 0
      ? `assigned to ${Array.from(assigneeFilters)
          .map((id) => assigneeOptions.find((a) => a.id === id)?.name ?? id)
          .join(", ")}`
      : null,
    teamFilters.size > 0
      ? `on ${Array.from(teamFilters)
          .map((id) =>
            id === "workspace"
              ? "workspace level"
              : (teamOptions.find((t) => t.id === id)?.name ?? id),
          )
          .join(", ")}`
      : null,
    priorityFilters.size > 0
      ? `${Array.from(priorityFilters).join(", ")} priority`
      : null,
    dueFilters.size > 0
      ? `due ${Array.from(dueFilters)
          .map((d) => dueFilterLabels[d].toLowerCase())
          .join(", ")}`
      : null,
    sprintScope === "sprint"
      ? "in the active sprint"
      : sprintScope === "backlog"
        ? "outside sprints"
        : null,
    searchQuery.trim() ? `matching “${searchQuery.trim()}”` : null,
    savedView !== "all" ? `in ${savedViewLabels[savedView]}` : null,
  ].filter(Boolean);

  return {
    savedView,
    setSavedView,
    searchQuery,
    setSearchQuery,
    statusFilters,
    setStatusFilters,
    priorityFilters,
    setPriorityFilters,
    dueFilters,
    setDueFilters,
    assigneeFilters,
    setAssigneeFilters,
    teamFilters,
    setTeamFilters,
    statusCounts,
    priorityCounts,
    dueCounts,
    group,
    setGroup,
    sort,
    setSort,
    sprintScope,
    setSprintScope,
    activeSprintId,
    setActiveSprintId,
    assigneeOptions,
    teamOptions,
    filteredTasks,
    filtersActive,
    currentConfig,
    applyConfig,
    clearFilters,
    filterSummary,
  };
}
