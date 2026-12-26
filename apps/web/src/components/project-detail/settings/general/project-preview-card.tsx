import type { FC } from "react";
import { EyeIcon } from "lucide-react";
import { cn } from "@kyren/ui/index";
import type { ProjectGeneralSectionFormValues } from "~/src/lib/zod-schema";
import { formatDate, type ProjectData, type TeamOption } from "./types";

export const ProjectPreviewCard: FC<{
  project: ProjectData;
  preview: ProjectGeneralSectionFormValues;
  previewTeam?: TeamOption;
}> = ({ project, preview, previewTeam }) => {
  return (
    <aside className="flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-4 py-3">
        <div className="flex items-center gap-2">
          <EyeIcon className="size-3.5 text-ink-3" aria-hidden="true" />
          <span className="text-[13px] font-semibold text-ink">
            Live card preview
          </span>
        </div>
        <span className="rounded-full border border-hairline bg-surface px-2 py-0.5 font-mono text-[10px] text-ink-3">
          Projects list
        </span>
      </div>

      <div className="p-4">
        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface shadow-2xs">
          <div className="flex h-13 items-center gap-2.5 border-b border-hairline/60 bg-muted/20 px-4">
            <span className="flex size-8 items-center justify-center rounded-lg border border-hairline bg-tint-projects font-mono text-xs font-semibold">
              {(preview.name || "?").charAt(0).toUpperCase()}
            </span>
            <span className="inline-flex h-[22px] items-center gap-1.5 rounded-sm border border-hairline bg-tint-chip px-2 text-xs">
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 rounded-full",
                  project.status === "archived"
                    ? "border border-ink-3"
                    : "bg-status-done",
                )}
              />
              {project.status === "archived" ? "Archived" : "Active"}
            </span>
          </div>
          <div className="flex flex-col gap-1.5 px-4 pt-3.5 pb-4">
            <h3 className="flex items-baseline gap-2 text-base font-semibold">
              <span className="truncate">
                {preview.name || "Untitled project"}
              </span>
              <span className="shrink-0 font-mono text-xs font-normal text-ink-3">
                {project.taskKeyPrefix ?? preview.slug}
              </span>
            </h3>
            <p className="line-clamp-3 text-[13px] leading-5 text-ink-2">
              {preview.description || "No description provided."}
            </p>
            <p className="flex items-center gap-2 pt-2 text-[13px] text-ink-2">
              <span
                aria-hidden="true"
                className="size-2 rounded-[3px] border border-hairline bg-tint-teams"
              />
              {previewTeam?.name ??
                (preview.teamId ? project.teamName : null) ??
                "Workspace level"}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-5 text-ink-3">
          Created {formatDate(project.createdAt)} by {project.owner}.
        </p>
      </div>
    </aside>
  );
};
