"use client";

import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { useEffect, useMemo, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";

import { ModuleTabs } from "~/src/components/shell/module-section-nav";

import type { DocsListItem } from "../../../lib/docs";
import { DocTable } from "../../doc-rows";
import { CreateDocModal } from "../home/create-doc-modal";

type ProjectItem = {
  id: string;
  name: string;
  teamName: string | null;
};

export function ProjectDocsPage() {
  const trpc = useTrpcClient();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [docs, setDocs] = useState<DocsListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function fetchProjectDocs() {
      try {
        setIsLoading(true);
        setLoadError(null);
        const [projectList, docsList] = await Promise.all([
          // The Projects module may be turned off; docs then fall back to the
          // workspace group.
          trpc.project.getProjectsByOrgId.query().catch(() => []),
          trpc.docs.getAll.query({}),
        ]);

        if (isMounted) {
          setProjects(projectList);
          setDocs(docsList);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Failed to load project docs",
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void fetchProjectDocs();

    return () => {
      isMounted = false;
    };
  }, [trpc, reloadTick]);

  const projectOptions = useMemo(() => {
    if (projects.length > 0) return projects;
    const map = new Map<string, ProjectItem>();
    for (const d of docs) {
      if (d.projectId && !map.has(d.projectId)) {
        map.set(d.projectId, {
          id: d.projectId,
          name: d.projectName ?? "Project",
          teamName: d.teamName ?? null,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [projects, docs]);

  const [project, setProject] = useState("all");
  const shown = useMemo(
    () =>
      project === "all"
        ? docs.filter((doc) => doc.projectId)
        : docs.filter((doc) => doc.projectId === project),
    [docs, project],
  );

  return (
    <section className="flex w-full flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[1.75rem] leading-8 sm:text-[length:var(--title-size)] sm:leading-9">
          Project docs
        </h1>
        <span className="flex-1" />
        <CreateDocModal />
      </div>
      <ModuleTabs className="mt-4" />

      <div className="mt-3.5 mb-3 flex flex-wrap items-center gap-2">
        <Select
          value={project}
          onValueChange={(value) => value && setProject(value)}
        >
          <SelectTrigger
            aria-label="Project"
            className="h-8 gap-1.5 rounded-md border-hairline bg-transparent px-2.5 text-[13px] shadow-none data-[size=default]:h-8"
          >
            <span className="text-ink-3">Project</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projectOptions.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="font-mono text-xs text-ink-3">
          {shown.length} {shown.length === 1 ? "doc" : "docs"}
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-12" />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border border-danger/30 bg-danger/5 px-6 py-10 text-center"
        >
          <p className="text-sm text-danger-text">{loadError}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadTick((tick) => tick + 1)}
          >
            Retry
          </Button>
        </div>
      ) : shown.length ? (
        <DocTable docs={shown} />
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-hairline-strong px-6 py-14 text-center">
          <p className="font-display font-semibold text-xl tracking-tight text-ink">
            {project === "all"
              ? "No project docs yet."
              : "No docs in this project yet."}
          </p>
          <p className="max-w-[420px] text-sm text-ink-2">
            Docs you create inside a project show up here and on the project
            page.
          </p>
        </div>
      )}
    </section>
  );
}
