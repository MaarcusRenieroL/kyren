"use client";

import { FolderKanbanIcon } from "lucide-react";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";
import { usePermission } from "~/src/components/permissions/permission-provider";
import {
  type ProjectListItem,
  type ProjectListProps,
  projectHealth,
} from "./list/types";
import { StatusPill } from "./list/status-pill";
import { Tile } from "./list/project-tile";
import { ProjectsDataTable } from "./list/projects-data-table";

export type { ProjectListItem };
export { projectHealth, StatusPill };

export const ProjectList = ({
  isLoading,
  projects,
  view,
  hasFilters,
  favoriteIds,
  onToggleFavorite,
  groupLabel,
  sortKey,
}: ProjectListProps) => {
  const canCreate = usePermission("projects.create");

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="tile overflow-hidden">
            <Skeleton className="h-[52px] rounded-none" />
            <div className="flex flex-col gap-3 p-[18px]">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-1 w-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-hairline-strong bg-surface/50 px-6 py-16 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl border border-hairline bg-sunken text-ink-2">
          <FolderKanbanIcon className="size-5" aria-hidden="true" />
        </span>
        <p className="font-display text-xl font-semibold tracking-tight text-balance text-ink">
          {hasFilters ? "No projects match these filters." : "No projects yet."}
        </p>
        <p className="max-w-[460px] text-[15px] text-ink-2">
          {hasFilters
            ? "Try a different name, team or the Favorites filter."
            : "A project groups tasks and docs under one key, like KYR. Tasks you create inside it are numbered KYR-1, KYR-2 and so on."}
        </p>
        {hasFilters || !canCreate ? null : (
          <p className="text-[13px] text-ink-3">Use New project above.</p>
        )}
      </div>
    );
  }

  const favorites = projects.filter((project) =>
    favoriteIds.includes(project.id),
  );
  const rest = projects.filter((project) => !favoriteIds.includes(project.id));

  if (view === "list") {
    return (
      <ProjectsDataTable
        projects={[...favorites, ...rest]}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
        sortKey={sortKey}
      />
    );
  }

  return (
    <div className="flex flex-col gap-7">
      {favorites.length > 0 ? (
        <section aria-label="Favorites" className="flex flex-col gap-3">
          <h2 className="eyebrow">Favorites</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {favorites.map((project) => (
              <Tile
                key={project.id}
                project={project}
                favorite
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      ) : null}
      {rest.length > 0 ? (
        <section aria-label={groupLabel} className="flex flex-col gap-3">
          {favorites.length > 0 ? (
            <h2 className="eyebrow">{groupLabel}</h2>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rest.map((project) => (
              <Tile
                key={project.id}
                project={project}
                favorite={false}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};
