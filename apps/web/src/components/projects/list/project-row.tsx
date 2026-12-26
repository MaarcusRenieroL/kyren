import Link from "next/link";
import { FolderKanbanIcon } from "lucide-react";
import { cn } from "@kyren/ui/lib/utils";
import { paths } from "~/src/lib/paths";
import { formatUpdated, tintFor, type ProjectListItem } from "./types";
import { Star, StatusPill, Contributors } from "./status-pill";

export function Row({
  project,
  favorite,
  onToggleFavorite,
}: {
  project: ProjectListItem;
  favorite: boolean;
  onToggleFavorite: (id: string) => void;
}) {
  const hasTaskCounts = project.totalTasks != null;
  const total = project.totalTasks ?? 0;
  const done = project.doneTasks ?? 0;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <li className="relative flex min-h-16 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-sunken/35">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline text-ink",
          tintFor(project.id),
        )}
      >
        <FolderKanbanIcon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={paths.project(project.slug)}
          className="block truncate text-[15px] font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {project.name}
        </Link>
        <p className="truncate font-mono text-xs text-ink-3">
          {project.taskKeyPrefix ?? project.slug}
          <span className="hidden sm:inline">
            {" · "}
            {project.description || "No description provided."}
          </span>
        </p>
      </div>
      {hasTaskCounts ? (
        <div className="hidden w-36 shrink-0 items-center gap-2 md:flex">
          <span
            role="progressbar"
            aria-label={`${done} of ${total} tasks done`}
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/60"
          >
            <span
              className="block h-full rounded-full bg-status-done transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </span>
          <span className="w-10 text-right font-mono text-xs text-ink-2">
            {done}/{total}
          </span>
        </div>
      ) : (
        <span className="hidden w-36 shrink-0 font-mono text-xs text-ink-3 md:block">
          —
        </span>
      )}
      <StatusPill project={project} />
      <div className="hidden xl:block">
        <Contributors names={project.contributors ?? []} />
      </div>
      <span className="hidden w-32 truncate text-xs text-ink-2 lg:block">
        {project.teamName ?? "Workspace level"}
      </span>
      <span className="hidden w-20 text-right font-mono text-xs text-ink-3 sm:block">
        {formatUpdated(project.updatedAt)}
      </span>
      <Star project={project} active={favorite} onToggle={onToggleFavorite} />
    </li>
  );
}
