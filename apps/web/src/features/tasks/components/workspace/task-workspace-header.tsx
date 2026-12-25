import Link from "next/link";
import type { FC } from "react";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { useReachable } from "~/src/components/permissions/permission-provider";
import { ModuleTabs } from "~/src/components/shell/module-section-nav";
import { paths } from "~/src/lib/paths";
import { CreateTaskModal } from "../create-task-modal";
import {
  savedViewLabels,
  dueFilterLabels,
  groupLabels,
  sortLabels,
  statusNames,
  type DueFilter,
  type TableDensity,
  type TaskGroup,
  type TaskSort,
  type TaskView,
  type SavedView,
  type TaskWorkspaceHeaderProps,
} from "./task-workspace-header/types";
import { FilterBar } from "./task-workspace-header/filter-bar";

export type {
  DueFilter,
  TableDensity,
  TaskGroup,
  TaskSort,
  TaskView,
  SavedView,
};
export {
  savedViewLabels,
  dueFilterLabels,
  groupLabels,
  sortLabels,
  statusNames,
};

export const TaskWorkspaceHeader: FC<TaskWorkspaceHeaderProps> = ({
  title,
  taskCount,
  totalCount,
  projectScoped = false,
  defaultProjectId,
  assigneeOptions,
  teamOptions,
  statusCounts,
  priorityCounts,
  dueCounts,
  filtersActive,
  searchQuery,
  statusFilters,
  priorityFilters,
  dueFilters,
  assigneeFilters,
  teamFilters,
  group,
  sort,
  view,
  viewControl,
  extraToolbarControls,
  searchInputRef,
  savedView,
  onSavedViewChange,
  compact = false,
  onSearchQueryChange,
  onStatusFiltersChange,
  onPriorityFiltersChange,
  onDueFiltersChange,
  onAssigneeFiltersChange,
  onTeamFiltersChange,
  onGroupChange,
  onSortChange,
  onClearFilters,
  onTaskCreated,
  toolsTrigger,
}) => {
  const canImport = useReachable("tasks.create");
  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-3">
        {projectScoped ? <p className="eyebrow w-full">Project tasks</p> : null}
        <h1 className="font-display text-[1.75rem] leading-8 sm:text-[length:var(--title-size)] sm:leading-9">
          {title}
        </h1>
        <div
          role="group"
          aria-label="Quick views"
          className="flex flex-wrap items-center gap-1"
        >
          {Object.entries(savedViewLabels).map(([value, label]) => {
            const active = savedView === value;
            return (
              <Button
                key={value}
                type="button"
                variant={active ? "secondary" : "ghost"}
                size="sm"
                aria-pressed={active}
                onClick={() => onSavedViewChange(value as SavedView)}
                className={cn(
                  "h-7 rounded-full px-2.5 text-xs",
                  active
                    ? "bg-ink text-ink-inverse hover:bg-ink/90"
                    : "text-ink-2 hover:text-ink",
                )}
              >
                {label}
              </Button>
            );
          })}
        </div>
        <span className="flex-1" />
        {toolsTrigger}
        {!compact && canImport ? (
          <Link
            href="/tasks/import"
            className="rounded-lg px-2.5 py-1.5 text-[13px] text-ink-2 outline-none hover:bg-sunken hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
          >
            Import CSV
          </Link>
        ) : null}
        <CreateTaskModal
          defaultProjectId={defaultProjectId}
          onTaskCreated={onTaskCreated}
        />
      </div>

      <ModuleTabs className="mt-4" counts={{ [paths.tasks()]: totalCount }} />

      <FilterBar
        taskCount={taskCount}
        totalCount={totalCount}
        assigneeOptions={assigneeOptions}
        teamOptions={teamOptions}
        statusCounts={statusCounts}
        priorityCounts={priorityCounts}
        dueCounts={dueCounts}
        filtersActive={filtersActive}
        searchQuery={searchQuery}
        statusFilters={statusFilters}
        priorityFilters={priorityFilters}
        dueFilters={dueFilters}
        assigneeFilters={assigneeFilters}
        teamFilters={teamFilters}
        group={group}
        sort={sort}
        view={view}
        viewControl={viewControl}
        extraToolbarControls={extraToolbarControls}
        searchInputRef={searchInputRef}
        compact={compact}
        onSearchQueryChange={onSearchQueryChange}
        onStatusFiltersChange={onStatusFiltersChange}
        onPriorityFiltersChange={onPriorityFiltersChange}
        onDueFiltersChange={onDueFiltersChange}
        onAssigneeFiltersChange={onAssigneeFiltersChange}
        onTeamFiltersChange={onTeamFiltersChange}
        onGroupChange={onGroupChange}
        onSortChange={onSortChange}
        onClearFilters={onClearFilters}
      />
    </div>
  );
};
