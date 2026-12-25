import { Input } from "@kyren/ui/shadcn/input";
import { Button } from "@kyren/ui/shadcn/button";
import {
  ArrowDownUpIcon,
  CalendarIcon,
  LayersIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { PriorityMeter, StatusGlyph } from "@kyren/ui/components/status-glyph";
import { cn } from "@kyren/ui/lib/utils";
import { SelectItem } from "@kyren/ui/shadcn/select";
import { DataTableFacetedFilter } from "~/src/components/data-table/data-table-faceted-filter";
import type { TaskPriority, TaskStatus } from "~/src/features/tasks/lib/types";
import { FilterChip } from "./filter-chip";
import {
  dueFilterLabels,
  groupLabels,
  sortLabels,
  statusNames,
  type DueFilter,
  type TaskWorkspaceHeaderProps,
  type TaskGroup,
  type TaskSort,
} from "./types";

export function FilterBar({
  taskCount,
  totalCount,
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
  view = "list",
  viewControl,
  extraToolbarControls,
  searchInputRef,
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
}: Omit<
  TaskWorkspaceHeaderProps,
  | "title"
  | "projectScoped"
  | "defaultProjectId"
  | "savedView"
  | "onSavedViewChange"
  | "onTaskCreated"
  | "toolsTrigger"
>) {
  return (
    <div
      className={cn(
        "mt-3.5 mb-3 flex items-center gap-2",
        compact ? "tab-scroll -mx-4 px-4" : "flex-wrap",
      )}
    >
      <div
        className={cn(
          "relative h-8 min-w-0 shrink-0",
          compact ? "w-[190px]" : "w-60",
        )}
      >
        <SearchIcon
          aria-hidden="true"
          className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3"
        />
        <Input
          ref={searchInputRef}
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="Search tasks..."
          aria-label="Filter tasks"
          className="h-full w-full rounded-lg border border-hairline bg-surface pr-7 pl-8 text-xs outline-none placeholder:text-ink-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/22"
        />
        {searchQuery ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onSearchQueryChange("")}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-ink-3 hover:text-ink"
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-hairline bg-sunken px-1 font-mono text-[10px] text-ink-3"
          >
            /
          </kbd>
        )}
      </div>

      <DataTableFacetedFilter
        title="Status"
        selectedValues={statusFilters}
        onSelectionChange={(next) =>
          onStatusFiltersChange(next as Set<TaskStatus>)
        }
        options={Object.entries(statusNames).map(([value, label]) => ({
          value,
          label,
          icon: (
            <StatusGlyph status={value as TaskStatus} size={11} decorative />
          ),
          count: statusCounts[value as TaskStatus] ?? 0,
        }))}
      />

      <DataTableFacetedFilter
        title="Priority"
        selectedValues={priorityFilters}
        onSelectionChange={(next) =>
          onPriorityFiltersChange(next as Set<TaskPriority>)
        }
        options={(["high", "medium", "low"] as const).map((value) => ({
          value,
          label: value.charAt(0).toUpperCase() + value.slice(1),
          icon: <PriorityMeter priority={value} />,
          count: priorityCounts[value] ?? 0,
        }))}
      />

      <DataTableFacetedFilter
        title="Due"
        selectedValues={dueFilters}
        onSelectionChange={(next) => onDueFiltersChange(next as Set<DueFilter>)}
        options={(["overdue", "today", "week", "none"] as const).map(
          (value) => ({
            value,
            label: dueFilterLabels[value],
            icon: <CalendarIcon className="size-3 text-ink-3" />,
            count: dueCounts[value] ?? 0,
          }),
        )}
      />

      {assigneeOptions.length > 0 ? (
        <DataTableFacetedFilter
          title="Assignee"
          selectedValues={assigneeFilters}
          onSelectionChange={onAssigneeFiltersChange}
          options={assigneeOptions.map((assignee) => ({
            value: assignee.id,
            label: assignee.name,
            count: assignee.count,
          }))}
        />
      ) : null}

      {teamOptions.length > 0 ? (
        <DataTableFacetedFilter
          title="Team"
          selectedValues={teamFilters}
          onSelectionChange={onTeamFiltersChange}
          options={[
            { value: "workspace", label: "Workspace level" },
            ...teamOptions.map((team) => ({
              value: team.id,
              label: team.name,
              count: team.count,
            })),
          ]}
        />
      ) : null}

      {filtersActive ? (
        <Button
          variant="ghost"
          size="sm"
          type="button"
          onClick={onClearFilters}
          className="h-8 gap-1 px-2 text-xs text-ink-2 hover:text-ink"
        >
          Reset
          <XIcon className="size-3.5" aria-hidden="true" />
        </Button>
      ) : null}

      <span className="shrink-0 font-mono text-xs whitespace-nowrap text-ink-3">
        {filtersActive && taskCount !== totalCount
          ? `${taskCount} of ${totalCount}`
          : `${taskCount} ${taskCount === 1 ? "task" : "tasks"}`}
      </span>

      <span className="flex-1" />
      {compact ? (
        viewControl
      ) : (
        <>
          {view === "board" ? (
            <>
              <FilterChip
                label="Group"
                icon={<LayersIcon className="size-3.5" aria-hidden="true" />}
                showValue
                active={false}
                value={group}
                display={groupLabels[group]}
                onValueChange={(value) => onGroupChange(value as TaskGroup)}
              >
                {Object.entries(groupLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </FilterChip>

              <FilterChip
                label="Sort"
                icon={
                  <ArrowDownUpIcon className="size-3.5" aria-hidden="true" />
                }
                showValue
                active={false}
                value={sort}
                display={sortLabels[sort]}
                onValueChange={(value) => onSortChange(value as TaskSort)}
              >
                {Object.entries(sortLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </FilterChip>
            </>
          ) : null}

          {extraToolbarControls}
          {viewControl}
        </>
      )}
    </div>
  );
}
