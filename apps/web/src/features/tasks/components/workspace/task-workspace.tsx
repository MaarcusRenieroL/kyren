"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FC } from "react";
import type { VisibilityState } from "@tanstack/react-table";
import { useTrpcClient } from "@kyren/api/react";
import {
  FileSpreadsheetIcon,
  LayoutTemplateIcon,
  RepeatIcon,
  Rows3Icon,
  SlidersHorizontalIcon,
  Trash2Icon,
  WrenchIcon,
} from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@kyren/ui/shadcn/tabs";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@kyren/ui/shadcn/sheet";
import { useReachable } from "~/src/components/permissions/permission-provider";
import { useSidebar } from "@kyren/ui/shadcn/sidebar";
import { CalendarView } from "./calendar-view";
import { EmptyTasks } from "./empty-tasks";
import { TasksDataTable } from "./tasks-data-table";
import { TaskBoard } from "./task-board";
import {
  TaskWorkspaceHeader,
  type TableDensity,
  type TaskView,
} from "./task-workspace-header";
import { RecurringTasksPanel } from "./recurring-tasks-panel";
import { TemplatesPanel } from "./templates-panel";
import { SprintPanel } from "./sprint-panel";
import type {
  BulkChange,
  TaskStatus,
  WorkspaceTask,
} from "~/src/features/tasks/lib/types";
import { useTaskWorkspaceFilters } from "./task-workspace/use-task-workspace-filters";
import { WorkspaceViewControls } from "./task-workspace/workspace-view-controls";

const DENSITY_STORAGE_KEY = "kyren.tasks.density.v1";
const COLUMNS_STORAGE_KEY = "kyren.tasks.columns.v1";
const PAGE_SIZE_STORAGE_KEY = "kyren.tasks.pageSize.v1";

const toggleableColumns: Array<{ id: string; label: string }> = [
  { id: "key", label: "Key" },
  { id: "status", label: "Status" },
  { id: "priority", label: "Priority" },
  { id: "assignee", label: "Assignee" },
  { id: "dueAt", label: "Due date" },
  { id: "timeSpentMinutes", label: "Time logged" },
  { id: "teamName", label: "Team" },
];

type Props = {
  title: string;
  tasks: WorkspaceTask[];
  // Only tasks of this project are shown (from /tasks?project=<slug>).
  projectSlug?: string;
  projectId?: string;
  initialStatus?: TaskStatus | "all";
  onTaskStatusChange?: (task: WorkspaceTask, status: TaskStatus) => void;
  onTasksChange?: (tasks: WorkspaceTask[], change: BulkChange) => void;
  onTasksDelete?: (tasks: WorkspaceTask[]) => void;
  onTaskCreated?: () => void | Promise<void>;
};

export const TaskWorkspace: FC<Props> = ({
  title,
  tasks,
  projectSlug,
  projectId: propProjectId,
  initialStatus = "all",
  onTaskStatusChange,
  onTasksChange,
  onTasksDelete,
  onTaskCreated,
}) => {
  const projectId =
    propProjectId ??
    (projectSlug
      ? tasks.find((task) => task.projectSlug === projectSlug)?.projectId
      : undefined);
  const scopedTasks = projectSlug
    ? tasks.filter((task) => task.projectSlug === projectSlug)
    : tasks;
  const { isMobile } = useSidebar();
  const canImport = useReachable("tasks.create");
  const trpc = useTrpcClient();
  const [chosenView, setView] = useState<TaskView>("list");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsProjects, setToolsProjects] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [selectedToolsProjectId, setSelectedToolsProjectId] = useState("");
  const [density, setDensity] = useState<TableDensity>("comfortable");
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    timeSpentMinutes: false,
    teamName: false,
  });
  const [pageSize, setPageSize] = useState(20);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  // Phones get the list only; board and calendar need the width.
  const view = isMobile ? "list" : chosenView;

  useEffect(() => {
    try {
      const savedDensity = window.localStorage.getItem(DENSITY_STORAGE_KEY);
      if (savedDensity === "compact" || savedDensity === "comfortable") {
        setDensity(savedDensity);
      }
      const savedColumns = window.localStorage.getItem(COLUMNS_STORAGE_KEY);
      if (savedColumns) {
        const parsed = JSON.parse(savedColumns) as VisibilityState;
        if (parsed && typeof parsed === "object") {
          setColumnVisibility(parsed);
        }
      }
      const savedPageSize = Number(
        window.localStorage.getItem(PAGE_SIZE_STORAGE_KEY),
      );
      if ([10, 20, 30, 50].includes(savedPageSize)) {
        setPageSize(savedPageSize);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const handleDensityChange = (next: TableDensity) => {
    setDensity(next);
    try {
      window.localStorage.setItem(DENSITY_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  };

  const handleColumnVisibilityChange = (
    updater: VisibilityState | ((prev: VisibilityState) => VisibilityState),
  ) => {
    setColumnVisibility((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        window.localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const handlePageSizeChange = (next: number) => {
    setPageSize(next);
    try {
      window.localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage failures
    }
  };

  const {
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
    setActiveSprintId,
    assigneeOptions,
    teamOptions,
    filteredTasks,
    filtersActive,
    currentConfig,
    applyConfig,
    clearFilters,
    filterSummary,
  } = useTaskWorkspaceFilters({
    tasks,
    projectSlug,
    initialStatus,
    chosenView,
    setView,
  });

  const empty =
    scopedTasks.length && (filtersActive || savedView !== "all") ? (
      <EmptyTasks
        filtered={{
          summary: filterSummary.length
            ? filterSummary.join(", ")
            : "in this view",
          total: scopedTasks.length,
          onClear: () => {
            clearFilters();
            setSavedView("all");
          },
        }}
      />
    ) : undefined;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      const activeTag = (active?.tagName ?? "").toLowerCase();
      const isInput =
        activeTag === "input" ||
        activeTag === "textarea" ||
        activeTag === "select" ||
        active?.isContentEditable ||
        Boolean(
          active?.closest("[role='dialog'], [role='menu'], [role='listbox']"),
        );

      if (isInput) return;

      if (e.key === "1") {
        setView("list");
      } else if (e.key === "2" && !isMobile) {
        setView("board");
      } else if (e.key === "3" && !isMobile) {
        setView("calendar");
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobile]);

  useEffect(() => {
    if (!toolsOpen || projectId) return;
    let cancelled = false;
    void trpc.project.getProjectsByOrgId
      .query()
      .then((rows) => {
        if (cancelled) return;
        const active = (
          rows as Array<{ id: string; name: string; status?: string }>
        )
          .filter((p) => p.status !== "archived")
          .map((p) => ({ id: p.id, name: p.name }));
        setToolsProjects(active);
        setSelectedToolsProjectId((prev) => prev || active[0]?.id || "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [toolsOpen, projectId, trpc]);

  const effectiveToolsProjectId = projectId || selectedToolsProjectId;

  return (
    <section className="flex w-full flex-col">
      <TaskWorkspaceHeader
        title={title}
        taskCount={filteredTasks.length}
        totalCount={scopedTasks.length}
        projectScoped={Boolean(projectSlug)}
        defaultProjectId={projectId}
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
        savedView={savedView}
        onSavedViewChange={setSavedView}
        searchInputRef={searchInputRef}
        compact={isMobile}
        extraToolbarControls={
          view === "list" && !isMobile ? (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={
                  density === "compact"
                    ? "Switch to comfortable density"
                    : "Switch to compact density"
                }
                aria-pressed={density === "compact"}
                onClick={() =>
                  handleDensityChange(
                    density === "compact" ? "comfortable" : "compact",
                  )
                }
                className="h-8 gap-1.5 text-xs font-normal"
              >
                <Rows3Icon className="size-3.5" aria-hidden="true" />
                {density === "compact" ? "Compact" : "Comfortable"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Toggle columns"
                    className="h-8 gap-1.5 text-xs font-normal"
                  >
                    <SlidersHorizontalIcon
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {toggleableColumns.map((col) => {
                    const visible = columnVisibility[col.id] !== false;
                    return (
                      <DropdownMenuCheckboxItem
                        key={col.id}
                        checked={visible}
                        onCheckedChange={(checked) =>
                          handleColumnVisibilityChange((prev) => ({
                            ...prev,
                            [col.id]: Boolean(checked),
                          }))
                        }
                      >
                        {col.label}
                      </DropdownMenuCheckboxItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null
        }
        toolsTrigger={
          <Sheet open={toolsOpen} onOpenChange={setToolsOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-[13px]"
              >
                <WrenchIcon className="size-3.5" aria-hidden="true" />
                <span>Tools</span>
              </Button>
            </SheetTrigger>
            <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
              <SheetHeader className="border-b border-hairline px-5 py-4">
                <SheetTitle>Task tools</SheetTitle>
                <SheetDescription>
                  Manage reusable task templates and repeating schedules.
                </SheetDescription>
              </SheetHeader>

              {!projectId ? (
                <div className="flex items-center justify-between gap-3 border-b border-hairline bg-sunken/40 px-5 py-3">
                  <Label
                    htmlFor="tools-project-select"
                    className="shrink-0 text-xs font-medium text-ink-2"
                  >
                    Project
                  </Label>
                  <Select
                    aria-label="Project"
                    value={selectedToolsProjectId}
                    onValueChange={setSelectedToolsProjectId}
                    disabled={toolsProjects.length === 0}
                  >
                    <SelectTrigger
                      id="tools-project-select"
                      aria-label="Project"
                      size="sm"
                      className="w-60 text-xs"
                    >
                      <SelectValue
                        placeholder={
                          toolsProjects.length === 0
                            ? "No active projects"
                            : "Select project"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {toolsProjects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              <div className="flex-1 overflow-y-auto px-5 py-4">
                {effectiveToolsProjectId ? (
                  <Tabs defaultValue="templates" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="templates" className="gap-1.5">
                        <LayoutTemplateIcon className="size-3.5" />
                        Task templates
                      </TabsTrigger>
                      <TabsTrigger value="repeating" className="gap-1.5">
                        <RepeatIcon className="size-3.5" />
                        Repeating tasks
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="templates" className="mt-4">
                      <TemplatesPanel
                        projectId={effectiveToolsProjectId}
                        onCreated={() => void onTaskCreated?.()}
                      />
                    </TabsContent>
                    <TabsContent value="repeating" className="mt-4">
                      <RecurringTasksPanel
                        projectId={effectiveToolsProjectId}
                      />
                    </TabsContent>
                  </Tabs>
                ) : (
                  <p className="text-sm text-ink-3">
                    Create an active project to use repeating tasks and
                    templates.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-hairline bg-sunken/30 px-5 py-3">
                {canImport ? (
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 text-xs text-ink-2 hover:text-ink"
                  >
                    <Link href="/tasks/import">
                      <FileSpreadsheetIcon className="size-3.5" />
                      Import CSV
                    </Link>
                  </Button>
                ) : (
                  <span />
                )}
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-xs text-ink-2 hover:text-ink"
                >
                  <Link href="/tasks/trash">
                    <Trash2Icon className="size-3.5" />
                    Task trash
                  </Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        }
        viewControl={
          <WorkspaceViewControls
            currentConfig={currentConfig}
            applyConfig={applyConfig}
            view={view}
            setView={setView}
            compact={isMobile}
          />
        }
        onSearchQueryChange={setSearchQuery}
        onStatusFiltersChange={setStatusFilters}
        onPriorityFiltersChange={setPriorityFilters}
        onDueFiltersChange={setDueFilters}
        onAssigneeFiltersChange={setAssigneeFilters}
        onTeamFiltersChange={setTeamFilters}
        onGroupChange={setGroup}
        onSortChange={setSort}
        onTaskCreated={onTaskCreated}
        onClearFilters={clearFilters}
      />

      {projectId ? (
        <div className="mb-4 flex flex-col gap-3">
          <SprintPanel
            projectId={projectId}
            tasks={scopedTasks}
            scope={sprintScope}
            onScopeChange={setSprintScope}
            onActiveSprint={setActiveSprintId}
            onChanged={() => void onTaskCreated?.()}
          />
        </div>
      ) : null}

      <div className="min-w-0">
        {view === "board" ? (
          <TaskBoard
            tasks={filteredTasks}
            group={group}
            sort={sort}
            defaultProjectId={projectId}
            onTaskStatusChange={onTaskStatusChange}
            onTasksChange={onTasksChange}
            onTaskCreated={onTaskCreated}
            empty={empty}
          />
        ) : null}
        {view === "list" ? (
          <TasksDataTable
            tasks={filteredTasks}
            projectScoped={Boolean(projectSlug)}
            defaultProjectId={projectId}
            density={density}
            columnVisibility={columnVisibility}
            onColumnVisibilityChange={handleColumnVisibilityChange}
            pageSize={pageSize}
            onPageSizeChange={handlePageSizeChange}
            searchInputRef={searchInputRef}
            onTasksChange={onTasksChange}
            onTasksDelete={onTasksDelete}
            onTaskCreated={onTaskCreated}
            empty={empty}
          />
        ) : null}
        {view === "calendar" ? <CalendarView tasks={filteredTasks} /> : null}
      </div>
    </section>
  );
};
