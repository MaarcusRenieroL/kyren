"use client";

import { Button } from "@kyren/ui/shadcn/button";
import Link from "next/link";
import {
  FC,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ActivityIcon, FileTextIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";

import { DiscussionPanel } from "~/src/components/chat/discussion-panel";
import { useReachable } from "~/src/components/permissions/permission-provider";
import { ActivityFeed } from "~/src/components/workspace/activity/activity-feed";
import type { WorkspaceTask } from "~/src/features/tasks/lib/types";
import { CriticalPathVisualizer } from "./critical-path-visualizer";
import { TimelineGanttVisualizer } from "./timeline-gantt-visualizer";
import { ProjectDocsList } from "./project-docs-tab";
import { ProjectTasks } from "./project-tasks-tab";
import { ProjectMilestonesAndUpdates } from "./project-milestones-and-updates";

type Props = {
  projectId: string;
  projectSlug: string;
  description?: string | null;
  tasks: WorkspaceTask[];
  totalDocs: number;
  showTasks?: boolean;
  showDocs?: boolean;
  showDiscussion?: boolean;
  /** Beside content tabs: details and linked items. */
  aside?: ReactNode;
  /** The Overview's brief: who leads it, when it last changed, who works on it. */
  brief?: {
    owner: string;
    updatedAt: Date;
    editHref?: string | null;
    contributors: ReactNode;
  };
};

type TabId =
  | "overview"
  | "tasks"
  | "timeline"
  | "graph"
  | "docs"
  | "discussion"
  | "activity";

function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-hairline/80 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex items-center gap-3 border-b border-hairline/60 bg-sunken/35 px-6 py-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
          <ActivityIcon className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {subtitle ? <p className="text-xs text-ink-3">{subtitle}</p> : null}
        </div>
      </div>
      <div className="p-6">{children}</div>
    </section>
  );
}

export const ProjectTabs: FC<Props> = ({
  projectId,
  projectSlug,
  description,
  tasks,
  totalDocs,
  showTasks = true,
  showDocs = true,
  showDiscussion = true,
  aside,
  brief,
}) => {
  const [tab, setTab] = useState<TabId>("overview");
  const canViewChat = useReachable("chat.view");
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  const tabs: Array<{
    id: TabId;
    label: string;
    count?: number;
  }> = [
    { id: "overview", label: "Overview" },
    ...(showTasks
      ? [
          {
            id: "tasks" as const,
            label: "Tasks",
            count: tasks.length,
          },
          {
            id: "timeline" as const,
            label: "Timeline",
          },
          {
            id: "graph" as const,
            label: "Dependencies",
          },
        ]
      : []),
    ...(showDocs
      ? [
          {
            id: "docs" as const,
            label: "Docs",
            count: totalDocs,
          },
        ]
      : []),
    ...(showDiscussion && canViewChat
      ? [{ id: "discussion" as const, label: "Discussion" }]
      : []),
    { id: "activity", label: "Activity" },
  ];

  const showAside =
    Boolean(aside) &&
    tab !== "timeline" &&
    tab !== "graph" &&
    tab !== "discussion";

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    if (!nextTab) return;
    setTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  return (
    <div className="w-full">
      <div className="tab-scroll flex gap-5 border-b border-hairline text-[15px]">
        <div
          role="tablist"
          aria-label="Project sections"
          className="flex gap-5"
        >
          {tabs.map(({ id, label, count }, index) => (
            <Button
              variant="custom"
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              id={`project-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`project-tabpanel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={cn(
                "-mb-px flex items-center gap-1.5 border-b-2 py-2.5 whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors",
                tab === id
                  ? "border-signal font-medium text-ink"
                  : "border-transparent text-ink-2 hover:text-ink",
              )}
            >
              {label}
              {count !== undefined ? (
                <span className="font-mono text-xs text-ink-3">{count}</span>
              ) : null}
            </Button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          "mt-6 grid items-start gap-6",
          showAside ? "xl:grid-cols-[minmax(0,1fr)_340px]" : "grid-cols-1",
        )}
      >
        <div
          role="tabpanel"
          id={`project-tabpanel-${tab}`}
          aria-labelledby={`project-tab-${tab}`}
          className="min-w-0"
        >
          {tab === "overview" ? (
            <div className="flex flex-col gap-6">
              <section
                aria-label="Project brief"
                className="flex flex-col overflow-hidden rounded-2xl border border-hairline/80 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              >
                <div className="flex flex-wrap items-center gap-3 border-b border-hairline/60 bg-sunken/35 px-6 py-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
                    <FileTextIcon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold text-ink">
                      Project brief
                    </h2>
                    {brief ? (
                      <p className="font-mono text-xs text-ink-3">
                        {brief.owner} · updated{" "}
                        {brief.updatedAt.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          ...(brief.updatedAt.getFullYear() !==
                          new Date().getFullYear()
                            ? { year: "numeric" as const }
                            : {}),
                        })}
                      </p>
                    ) : null}
                  </div>
                  <span className="flex-1" />
                  {brief?.editHref ? (
                    <Link
                      href={brief.editHref}
                      className="rounded-lg border border-hairline bg-surface px-3 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      Edit
                    </Link>
                  ) : null}
                </div>
                <div className="p-6">
                  {description ? (
                    <div className="flex flex-col gap-3 text-[15px] leading-6 whitespace-pre-line text-ink">
                      {description}
                    </div>
                  ) : (
                    <p className="text-[15px] leading-6 text-ink-3">
                      No brief yet. Write the goal, what is in and out of scope,
                      and when this project is done.
                    </p>
                  )}
                </div>
              </section>
              <ProjectMilestonesAndUpdates projectId={projectId} />
              {brief?.contributors}
            </div>
          ) : null}

          {tab === "tasks" ? (
            <ProjectTasks tasks={tasks} projectSlug={projectSlug} />
          ) : null}

          {tab === "timeline" ? (
            <TimelineGanttVisualizer projectSlug={projectSlug} tasks={tasks} />
          ) : null}

          {tab === "graph" ? (
            <CriticalPathVisualizer projectSlug={projectSlug} />
          ) : null}

          {tab === "docs" ? <ProjectDocsList projectId={projectId} /> : null}

          {tab === "discussion" ? (
            <DiscussionPanel type="project" id={projectId} variant="full" />
          ) : null}

          {tab === "activity" ? (
            <Panel
              title="Activity"
              subtitle="Recent changes, tasks, and updates in this project"
            >
              <ActivityFeed
                selector={{ projectId }}
                emptyText="Nothing has happened in this project yet."
              />
            </Panel>
          ) : null}
        </div>
        {showAside ? (
          <aside className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-1">
            {aside}
          </aside>
        ) : null}
      </div>
    </div>
  );
};
