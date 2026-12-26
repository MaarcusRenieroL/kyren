import Link from "next/link";
import { FC } from "react";
import {
  GlobeIcon,
  LockIcon,
  PlusIcon,
  SettingsIcon,
  StarIcon,
  UsersIcon,
} from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";

import { useFavoriteProjects } from "~/src/components/projects/favorites";
import {
  StatusPill,
  type ProjectListItem,
} from "~/src/components/projects/list";

import { Can } from "~/src/components/permissions/permission-provider";
import { CreateTaskModal } from "~/src/features/tasks/components/create-task-modal";
import { paths } from "~/src/lib/paths";

type Props = {
  title: string;
  slug: string;
  projectId: string;
  /** The task key prefix, such as KYR. */
  keyPrefix?: string | null;
  teamName?: string | null;
  description?: string | null;
  status: string;
  visibility?: "organization" | "team" | "private";
  /** The project as the list reads it, for its health. */
  health: ProjectListItem;
  /** "Aug 4 → Dec 1" style dates, when known. */
  dates?: string;
  showTasks?: boolean;
  onTaskCreated?: () => void | Promise<void>;
};

const visibilityMeta = {
  organization: { label: "Organization", Icon: GlobeIcon },
  team: { label: "Team", Icon: UsersIcon },
  private: { label: "Private", Icon: LockIcon },
} as const;

export const ProjectHeader: FC<Props> = ({
  title,
  slug,
  projectId,
  keyPrefix,
  teamName,
  status = "active",
  visibility,
  health,
  dates,
  showTasks = true,
  onTaskCreated,
}) => {
  const archived = status === "archived";
  const favorites = useFavoriteProjects();
  const favorite = favorites.ids.includes(projectId);
  const vis = visibility ? visibilityMeta[visibility] : null;

  return (
    <header className="flex flex-wrap items-center gap-4 rounded-2xl border border-hairline bg-surface px-4 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:px-6 sm:py-5">
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-hairline bg-tint-tasks font-mono text-base font-semibold text-ink"
      >
        {title.charAt(0).toUpperCase()}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-2xl leading-8 break-words sm:text-[length:var(--title-size)] sm:leading-9">
            {title}
          </h1>
          <StatusPill project={health} />
          <Button
            variant="custom"
            type="button"
            aria-pressed={favorite}
            aria-label={
              favorite
                ? `Remove ${title} from favorites`
                : `Add ${title} to favorites`
            }
            onClick={() =>
              favorites.toggle(projectId, title, paths.project(slug))
            }
            className="flex size-7 items-center justify-center rounded-md text-ink-2 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
          >
            <StarIcon
              aria-hidden="true"
              className={cn("size-4", favorite && "fill-ink text-ink")}
            />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-ink-3">
          <span className="rounded-md border border-hairline bg-sunken/60 px-2 py-0.5 text-ink-2">
            {keyPrefix ?? slug}
          </span>
          <span>{teamName ? `${teamName} team` : "Workspace level"}</span>
          {vis ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-hairline bg-sunken/40 px-2 py-0.5 text-ink-2">
              <vis.Icon className="size-3" aria-hidden="true" />
              {vis.label}
            </span>
          ) : null}
          {dates ? <span>· {dates}</span> : null}
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-2 sm:w-auto">
        <Can
          permission={[
            "projects.settings.manage",
            "projects.update",
            "projects.archive",
            "projects.delete",
            "projects.members.manage",
            "roles.assign",
          ]}
          resource={{ projectId }}
        >
          <Button
            variant="outline"
            asChild
            className="h-10 border-hairline bg-transparent px-3.5"
          >
            <Link href={paths.projectSettings(slug)}>
              <SettingsIcon />
              Settings
            </Link>
          </Button>
        </Can>

        {archived || !showTasks ? null : (
          <Can permission="tasks.create" resource={{ projectId }}>
            <CreateTaskModal
              defaultProjectId={projectId}
              onTaskCreated={onTaskCreated}
              trigger={
                <Button className="h-10 px-3.5 font-semibold">
                  <PlusIcon />
                  New task
                </Button>
              }
            />
          </Can>
        )}
      </div>
    </header>
  );
};
