"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Link2Icon } from "lucide-react";
import { usePageCrumb } from "~/src/components/shell/breadcrumb-context";
import { paths } from "~/src/lib/paths";
import { useTrpcClient } from "@kyren/api/react";
import { ProjectDetail } from "~/src/lib/types";
import { toWorkspaceTask } from "~/src/features/tasks/lib/to-workspace-task";
import type { WorkspaceTask } from "~/src/features/tasks/lib/types";
import { ProjectDetails } from "~/src/components/project-detail/project-details";
import { ProjectHeader } from "~/src/components/project-detail/project-header";
import {
  ProjectContributors,
  type Contributor,
} from "~/src/components/project-detail/project-contributors";
import type { ProjectListItem } from "~/src/components/projects/list";
import { usePermission } from "~/src/components/permissions/permission-provider";
import { LinkedThread } from "~/src/components/thread/linked-thread";
import { ProjectSummary } from "~/src/components/project-detail/project-summary";
import { ProjectTabs } from "~/src/components/project-detail/project-tabs";
import { ProjectPageLoading } from "~/src/components/project-detail/project-loading";
import { NotFoundContent } from "~/src/components/system/not-found-content";

export default function ProjectPage() {
  const params = useParams<{ slug: string }>();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [enabledModules, setEnabledModules] = useState<string[]>([]);
  const [tasks, setTasks] = useState<WorkspaceTask[] | null>(null);
  const [missing, setMissing] = useState(false);

  const trpc = useTrpcClient();
  const canUpdate = usePermission(
    "projects.update",
    project ? { projectId: project.id } : undefined,
  );
  const canManage = usePermission(
    "projects.settings.manage",
    project ? { projectId: project.id } : undefined,
  );
  const canManageMembers = usePermission(
    "projects.members.manage",
    project ? { projectId: project.id } : undefined,
  );

  usePageCrumb(`/projects/${params.slug}`, project?.name);

  const reloadTasks = useCallback(async () => {
    if (!project) return;
    const taskList = await trpc.task.getTasksByOrgId
      .query({ projectId: project.id })
      .catch(() => null);
    setTasks(taskList ? taskList.map(toWorkspaceTask) : null);
  }, [project, trpc]);

  useEffect(() => {
    let isMounted = true;
    setMissing(false);
    setProject(null);
    setTasks(null);

    async function loadProject() {
      try {
        const data = await trpc.project.getProjectBySlug.query({
          slug: params.slug,
        });

        const [moduleList, taskList] = await Promise.all([
          trpc.modules.list.query().catch(() => null),
          trpc.task.getTasksByOrgId
            .query({ projectId: data.id })
            .catch(() => null),
        ]);

        if (isMounted) {
          setMissing(false);
          setTasks(taskList ? taskList.map(toWorkspaceTask) : null);
          setProject(data as ProjectDetail);
          setEnabledModules(
            moduleList
              ? moduleList.modules
                  .filter((module) => module.enabled)
                  .map((module) => module.id)
              : [],
          );
        }
      } catch {
        if (isMounted) setMissing(true);
      }
    }

    void loadProject();

    return () => {
      isMounted = false;
    };
  }, [params.slug, trpc]);

  if (missing) {
    return (
      <NotFoundContent
        inShell
        description="This project doesn’t exist, or you don’t have access to it."
      />
    );
  }

  if (project == null) {
    return <ProjectPageLoading />;
  }

  const showTasks =
    (project.capabilities?.tasks ?? enabledModules.includes("tasks")) &&
    tasks !== null;
  const showDocs =
    project.capabilities?.docs ?? enabledModules.includes("docs");
  const showDiscussion =
    project.capabilities?.chat ?? enabledModules.includes("chat");
  const list = tasks ?? [];
  const now = Date.now();
  // Health is read from the tasks, as on the projects list.
  const health: ProjectListItem = {
    ...project,
    teamId: project.teamId ?? null,
    teamColor: project.teamColor ?? null,
    teamName: project.teamName ?? null,
    totalTasks: tasks ? list.length : null,
    doneTasks: list.filter((task) => task.status === "done").length,
    overdueTasks: list.filter(
      (task) =>
        task.status !== "done" &&
        task.dueAt &&
        new Date(task.dueAt).getTime() < now,
    ).length,
    startedTasks: list.filter((task) =>
      ["in-progress", "review", "done"].includes(task.status),
    ).length,
  };
  const ownerName = project.owner?.trim() || null;
  const openById = new Map<
    string,
    { id: string; name: string; open: number }
  >();

  for (const task of list) {
    if (!task.assigneeUserId) continue;
    const existing = openById.get(task.assigneeUserId);
    const delta = task.status === "done" ? 0 : 1;
    if (existing) {
      existing.open += delta;
    } else {
      openById.set(task.assigneeUserId, {
        id: task.assigneeUserId,
        name: task.assignee,
        open: delta,
      });
    }
  }

  const ownerEntry = project.createdById
    ? openById.get(project.createdById)
    : ownerName
      ? Array.from(openById.values()).find((entry) => entry.name === ownerName)
      : undefined;

  const contributors: Contributor[] = [
    ...(ownerName
      ? [
          {
            id: ownerEntry?.id ?? project.createdById ?? "owner",
            name: ownerName,
            open: ownerEntry?.open ?? 0,
            lead: true,
          },
        ]
      : []),
    ...Array.from(openById.values())
      .filter((person) => person.id !== ownerEntry?.id)
      .map((person) => ({
        id: person.id,
        name: person.name,
        open: person.open,
        lead: false,
      }))
      .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name)),
  ];

  return (
    <section className="flex w-full flex-col gap-5">
      <ProjectHeader
        slug={project.slug}
        projectId={project.id}
        title={project.name}
        status={project.status}
        visibility={project.visibility}
        description={project.description}
        keyPrefix={project.taskKeyPrefix}
        teamName={project.teamName}
        health={health}
        showTasks={showTasks}
        onTaskCreated={reloadTasks}
      />

      <ProjectSummary
        tasks={tasks}
        totalDocs={project.totalDocs}
        showTasks={showTasks}
        showDocs={showDocs}
      />

      <ProjectTabs
        projectId={project.id}
        projectSlug={project.slug}
        description={project.description}
        tasks={tasks ?? []}
        totalDocs={project.totalDocs}
        showTasks={showTasks}
        showDocs={showDocs}
        showDiscussion={showDiscussion}
        brief={{
          owner: ownerName ?? "Unknown owner",
          updatedAt: project.updatedAt,
          editHref: canUpdate ? paths.projectSettings(project.slug) : null,
          contributors: <ProjectContributors contributors={contributors} />,
        }}
        aside={
          <>
            <ProjectDetails
              project={health}
              owner={ownerName ?? "Unknown owner"}
              startDate={project.createdAt}
              teamName={project.teamName}
              keyPrefix={project.taskKeyPrefix}
              visibility={project.visibility}
              people={contributors.map((person) => person.name)}
              manageHref={
                canManage || canManageMembers
                  ? paths.projectSettingsAccess(project.slug)
                  : null
              }
            />
            <section
              aria-label="Thread"
              className="overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <LinkedThread
                bodyClassName="px-4 py-3.5"
                header={(count) => (
                  <div className="flex items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Link2Icon
                        className="size-3.5 text-ink-3"
                        aria-hidden="true"
                      />
                      <h2 className="text-[13px] font-semibold text-ink">
                        Linked items
                      </h2>
                    </div>
                    <span className="rounded-full border border-hairline bg-surface px-2 py-0.5 font-mono text-[10px] text-ink-2">
                      {count} linked
                    </span>
                  </div>
                )}
                current={{ kind: "project", label: project.name }}
                currentId={project.id}
                projectId={project.id}
                projectName={project.name}
                projectSlug={project.slug}
                discussion={{ type: "project", id: project.id }}
              />
            </section>
          </>
        }
      />
    </section>
  );
}
