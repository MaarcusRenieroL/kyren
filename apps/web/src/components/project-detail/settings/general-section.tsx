"use client";

import { paths } from "~/src/lib/paths";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTrpcClient } from "@kyren/api/react";
import { Button } from "@kyren/ui/components/shadcn/button";
import { cn } from "@kyren/ui/lib/utils";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { CheckCircle2Icon, SettingsIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { FC, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  ProjectGeneralSectionFormValues,
  projectGeneralSectionSchema,
} from "~/src/lib/zod-schema";
import {
  getErrorMessage,
  type ProjectData,
  type TeamOption,
} from "./general/types";
import { usePermission } from "~/src/components/permissions/permission-provider";
import { ProjectPreviewCard } from "./general/project-preview-card";
import { GeneralFormFields } from "./general/general-form-fields";

type Props = {
  project: ProjectData;
};

export const GeneralSection: FC<Props> = ({ project }) => {
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [isLoadingTeams, setIsLoadingTeams] = useState(false);
  const saveTimerRef = useRef<number | null>(null);
  const trpc = useTrpcClient();

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);
  const router = useRouter();
  const canViewTeams = usePermission("teams.view");
  const canManageTeam = usePermission("projects.settings.manage", {
    projectId: project.id,
  });

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty, isSubmitting, dirtyFields },
  } = useForm<ProjectGeneralSectionFormValues>({
    resolver: zodResolver(projectGeneralSectionSchema),
    defaultValues: {
      name: project.name,
      slug: project.slug,
      description: project.description ?? "",
      teamId: project.teamId,
    },
    mode: "onTouched",
  });

  const resolvedTeams: TeamOption[] =
    project.teamId && !teams.some((team) => team.id === project.teamId)
      ? [
          {
            id: project.teamId,
            name: project.teamName ?? "Assigned team",
            color: project.teamColor ?? "var(--ink-3)",
          },
          ...teams,
        ]
      : teams;
  const preview = watch();
  const previewTeam = resolvedTeams.find((team) => team.id === preview.teamId);

  useEffect(() => {
    if (!canViewTeams) {
      setIsLoadingTeams(false);
      return;
    }

    let cancelled = false;

    async function loadTeams() {
      setIsLoadingTeams(true);
      try {
        const teamList = await trpc.team.getAll.query();
        if (!cancelled) {
          setTeams(teamList);
        }
      } catch (error) {
        if (!cancelled) {
          toastError("Failed to load teams", getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsLoadingTeams(false);
        }
      }
    }

    void loadTeams();
    return () => {
      cancelled = true;
    };
  }, [canViewTeams, trpc]);

  const handleCancel = () => {
    reset({
      name: project.name,
      slug: project.slug,
      description: project.description ?? "",
      teamId: project.teamId,
    });
    setSaveState("idle");
  };

  const handleSave = async (values: ProjectGeneralSectionFormValues) => {
    try {
      const updatedProject = await trpc.project.updateProjectBySlug.mutate({
        currentSlug: project.slug,
        name: values.name,
        slug: values.slug,
        description: values.description,
        teamId: values.teamId ?? null,
      });

      toastSuccess("Success", "Project updated successfully.");

      reset({
        name: updatedProject.name,
        slug: updatedProject.slug,
        description: updatedProject.description ?? "",
        teamId: updatedProject.teamId,
      });

      setSaveState("saved");

      if (updatedProject.slug !== project.slug) {
        router.replace(paths.projectGeneralSettings(updatedProject.slug));
        return;
      }

      router.refresh();

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        setSaveState("idle");
        saveTimerRef.current = null;
      }, 2500);
    } catch (error) {
      setSaveState("idle");
      toastError("Failed to update project", getErrorMessage(error));
    }
  };

  const changed = (
    [
      ["name", "the name"],
      ["slug", "the URL"],
      ["description", "the description"],
      ["teamId", "the team"],
    ] as const
  )
    .filter(([key]) => dirtyFields[key])
    .map(([, label]) => label);
  const changedText =
    changed.length > 1
      ? `${changed.slice(0, -1).join(", ")} and ${changed[changed.length - 1]}`
      : changed[0];
  const descriptionLength = (preview.description ?? "").length;

  return (
    <form
      noValidate
      className="flex flex-col gap-6 pb-6"
      onSubmit={handleSubmit(handleSave)}
    >
      {saveState === "saved" ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-success/30 bg-success-subtle px-4 py-3 text-sm text-success-text"
        >
          <CheckCircle2Icon className="size-4 text-success" />
          Project settings saved.
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="overflow-hidden rounded-xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center gap-3 border-b border-hairline/60 bg-sunken/35 px-6 py-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
              <SettingsIcon className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">
                General details
              </h2>
              <p className="text-xs text-ink-3">
                Name, URL slug, description, and owning team.
              </p>
            </div>
          </div>

          <div className="p-6">
            <GeneralFormFields
              control={control}
              errors={errors}
              project={project}
              teams={resolvedTeams}
              isLoadingTeams={isLoadingTeams}
              canManageTeam={canManageTeam}
              descriptionLength={descriptionLength}
              onFieldChange={() => setSaveState("idle")}
            />
          </div>

          <div
            role="status"
            className="flex flex-wrap items-center gap-3 border-t border-hairline/60 bg-sunken/50 px-6 py-3.5"
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                isDirty ? "bg-warning" : "bg-hairline-strong",
              )}
            />
            <span className="text-[13px] text-ink-3">
              {isDirty
                ? `You changed ${changedText ?? "this project"}.`
                : "No unsaved changes"}
            </span>
            <span className="flex-1" />
            {isDirty ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handleCancel}
                disabled={isSubmitting}
              >
                Discard
              </Button>
            ) : null}
            <Button
              type="submit"
              loading={isSubmitting}
              disabled={!isDirty || isSubmitting}
            >
              Save changes
            </Button>
          </div>
        </section>

        <ProjectPreviewCard
          project={project}
          preview={preview}
          previewTeam={previewTeam}
        />
      </div>
    </form>
  );
};
