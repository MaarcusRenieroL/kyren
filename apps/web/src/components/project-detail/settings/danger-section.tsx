"use client";

import { paths } from "~/src/lib/paths";
import { useTrpcClient } from "@kyren/api/react";
import { Button } from "@kyren/ui/components/shadcn/button";
import { toastError, toastSuccess } from "@kyren/ui/index";
import {
  ArchiveIcon,
  CheckSquareIcon,
  CircleDotIcon,
  FileTextIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { FC, useEffect, useState } from "react";
import {
  ArchiveProjectDialog,
  DeleteProjectDialog,
} from "./project-danger-dialogs";

type ProjectStatus = "active" | "archived";

type Props = {
  project: {
    name: string;
    slug: string;
    status: ProjectStatus;
  };
  canArchive?: boolean;
  canDelete?: boolean;
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;

  return "Something went wrong. Please try again.";
};

const isProjectStatus = (status: string): status is ProjectStatus => {
  return status === "active" || status === "archived";
};

export const DangerSection: FC<Props> = ({
  project,
  canArchive = true,
  canDelete = true,
}) => {
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>(
    project.status,
  );

  useEffect(() => {
    setProjectStatus(project.status);
  }, [project.status]);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [typedConfirmation, setTypedConfirmation] = useState("");
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const trpc = useTrpcClient();
  const router = useRouter();
  const [counts, setCounts] = useState<{
    tasks: number;
    open: number;
    docs: number;
  } | null>(null);

  useEffect(() => {
    let live = true;

    trpc.project.getProjectBySlug
      .query({ slug: project.slug })
      .then((data) => {
        if (live) {
          setCounts({
            tasks: data.totalTasks,
            open: data.openTasks,
            docs: data.totalDocs,
          });
        }
      })
      .catch(() => undefined);

    return () => {
      live = false;
    };
  }, [project.slug, trpc]);

  const isArchived = projectStatus === "archived";

  const handleArchiveToggle = async () => {
    try {
      setIsArchiving(true);

      const updatedProject = await trpc.project.archiveProject.mutate({
        slug: project.slug,
      });

      if (!isProjectStatus(updatedProject.status)) {
        throw new Error("Invalid project status returned from server.");
      }

      setProjectStatus(updatedProject.status);

      toastSuccess(
        updatedProject.status === "archived"
          ? "Project archived"
          : "Project restored",
        updatedProject.status === "archived"
          ? "This project is now archived."
          : "This project is active again.",
      );

      setIsArchiveDialogOpen(false);
      router.refresh();
    } catch (error) {
      toastError(
        isArchived ? "Restore failed" : "Archive failed",
        getErrorMessage(error),
      );
    } finally {
      setIsArchiving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setIsDeleting(true);

      await trpc.project.deleteProject.mutate({
        slug: project.slug,
      });

      toastSuccess("Project deleted", "This project was permanently deleted.");

      setIsDeleteDialogOpen(false);
      setTypedConfirmation("");

      router.replace(paths.projects());
      router.refresh();
    } catch (error) {
      toastError("Delete failed", getErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  };

  const metrics = [
    {
      label: "Total tasks",
      value: counts?.tasks ?? "–",
      Icon: CheckSquareIcon,
    },
    { label: "Open tasks", value: counts?.open ?? "–", Icon: CircleDotIcon },
    { label: "Docs", value: counts?.docs ?? "–", Icon: FileTextIcon },
  ] as const;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {metrics.map(({ label, value, Icon }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-sunken text-ink-2">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-lg leading-none font-semibold text-ink tabular-nums">
                {value}
              </p>
              <p className="mt-1 font-mono text-[11px] tracking-[0.06em] text-ink-3 uppercase">
                {label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {canArchive ? (
        <section className="overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline/60 bg-sunken/35 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
                {isArchived ? (
                  <RotateCcwIcon className="size-4" aria-hidden="true" />
                ) : (
                  <ArchiveIcon className="size-4" aria-hidden="true" />
                )}
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  {isArchived ? "Restore project" : "Archive project"}
                </h2>
                <p className="text-xs text-ink-3">
                  {isArchived
                    ? `Brings ${project.name} back to Projects and makes its tasks editable again.`
                    : `Hides ${project.name} from active Projects. You can restore it any time.`}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-hairline bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-2">
              Reversible
            </span>
          </div>

          <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-ink-2">
              {isArchived
                ? "Restoring re-enables task creation and returns this project to the active list."
                : "Archiving keeps all tasks, docs, and history intact in read-only storage."}
            </p>
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={() => setIsArchiveDialogOpen(true)}
              disabled={isArchiving || isDeleting}
            >
              {isArchived ? (
                <RotateCcwIcon className="size-4" />
              ) : (
                <ArchiveIcon className="size-4" />
              )}
              {isArchived ? "Restore project" : "Archive project"}
            </Button>
          </div>
        </section>
      ) : null}

      {canDelete ? (
        <section
          aria-label="Delete project"
          className="overflow-hidden rounded-xl border border-danger/40 bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-danger/20 bg-danger-subtle/60 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-danger/30 bg-surface text-danger-text">
                <Trash2Icon className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-danger-text">
                  Delete project
                </h2>
                <p className="text-xs text-ink-2">
                  Permanently delete {project.name} and all of its contents.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-danger/30 bg-surface px-2.5 py-1 font-mono text-[11px] text-danger-text">
              Irreversible
            </span>
          </div>

          <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
            <ul className="list-disc space-y-1 pl-4 text-[13px] text-ink-2">
              <li>
                Deletes {project.name}
                {counts
                  ? `, its ${counts.tasks} ${counts.tasks === 1 ? "task" : "tasks"} and ${counts.docs} ${counts.docs === 1 ? "doc" : "docs"}`
                  : ""}{" "}
                for everyone.
              </li>
              <li>This action cannot be undone or recovered.</li>
            </ul>
            <Button
              type="button"
              variant="destructive"
              className="shrink-0"
              onClick={() => setIsDeleteDialogOpen(true)}
              disabled={isArchiving || isDeleting}
            >
              <Trash2Icon className="size-4" />
              Delete project
            </Button>
          </div>
        </section>
      ) : null}

      <ArchiveProjectDialog
        open={isArchiveDialogOpen}
        onOpenChange={setIsArchiveDialogOpen}
        projectName={project.name}
        isArchived={isArchived}
        isArchiving={isArchiving}
        onToggle={handleArchiveToggle}
      />

      <DeleteProjectDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        projectName={project.name}
        counts={counts}
        typedConfirmation={typedConfirmation}
        onTypedChange={setTypedConfirmation}
        isDeleting={isDeleting}
        onDelete={handleDelete}
      />
    </div>
  );
};
