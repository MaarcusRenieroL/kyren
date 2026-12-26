"use client";

import {
  usePermission,
  useReachable,
} from "~/src/components/permissions/permission-provider";
import { paths } from "~/src/lib/paths";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@kyren/ui/shadcn/dialog";
import { Field, FieldGroup, FieldLabel } from "@kyren/ui/shadcn/field";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ComponentProps, FormEvent } from "react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";

import { createDocSlug } from "../../../lib/docs";

type CreateDocModalProps = {
  triggerLabel?: string;
  triggerVariant?: ComponentProps<typeof Button>["variant"];
  /** Control the dialog from outside (the Create menu), with no trigger button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

function CreateDocModalInner({
  triggerLabel = "New doc",
  triggerVariant,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: CreateDocModalProps) {
  const router = useRouter();
  const trpc = useTrpcClient();
  const canCreateWorkspace = usePermission("docs.create");
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const resetForm = () => {
    setProjectId(canCreateWorkspace ? "workspace" : "");
    setTeamId("workspace");
    setTitle("");
    setContent("");
  };

  const setOpen = (value: boolean) => {
    setInternalOpen(value);
    if (!value) {
      resetForm();
    }
    onOpenChange?.(value);
  };
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>(
    [],
  );
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState(
    canCreateWorkspace ? "workspace" : "",
  );
  const [teamId, setTeamId] = useState("workspace");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    let isMounted = true;

    async function fetchOptions() {
      setOptionsLoading(true);
      try {
        const [projectList, teamList] = await Promise.all([
          trpc.project.getProjectsByOrgId.query().catch(() => []),
          trpc.team.getAll.query().catch(() => []),
        ]);

        if (isMounted) {
          const activeProjects = projectList.filter(
            (p) => p.status !== "archived" && !p.archivedAt,
          );
          setProjects(activeProjects);
          setTeams(teamList);
          if (!canCreateWorkspace && activeProjects.length > 0) {
            setProjectId((prev) =>
              prev && prev !== "workspace" ? prev : activeProjects[0]!.id,
            );
          }
        }
      } catch (error) {
        if (isMounted) {
          toastError(error, "Failed to load doc options");
        }
      } finally {
        if (isMounted) {
          setOptionsLoading(false);
        }
      }
    }

    void fetchOptions();

    return () => {
      isMounted = false;
    };
  }, [open, trpc, canCreateWorkspace]);

  async function handleCreateDoc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isCreating) {
      return;
    }

    try {
      setIsCreating(true);

      const docTitle = title.trim() || "Untitled";
      const slug = `${createDocSlug(docTitle)}-${Date.now().toString(36)}`;
      const doc = await trpc.docs.create.mutate({
        title: docTitle,
        content,
        projectId: projectId === "workspace" || !projectId ? null : projectId,
        teamId:
          projectId === "workspace" && teamId !== "workspace" ? teamId : null,
        slug,
      });

      toastSuccess("Doc created", doc.title);
      setOpen(false);
      router.push(paths.doc(doc.slug));
    } catch (error) {
      toastError(error, "Failed to create doc");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {hideTrigger ? null : (
        <DialogTrigger asChild>
          <Button variant={triggerVariant}>
            <PlusIcon className="size-4" />
            {triggerLabel}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create doc</DialogTitle>
          <DialogDescription>
            Start a workspace page and connect it to a project when needed.
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleCreateDoc}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-[1fr_12rem_12rem]">
              <Field>
                <FieldLabel>Title</FieldLabel>
                <Input
                  placeholder="Untitled product note"
                  aria-label="Doc title"
                  maxLength={160}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Project</FieldLabel>
                <Select
                  value={projectId}
                  disabled={optionsLoading}
                  onValueChange={(value) => {
                    setProjectId(value);
                    if (value !== "workspace") {
                      setTeamId("workspace");
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={
                        optionsLoading ? "Loading..." : "Select project"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {canCreateWorkspace ? (
                      <SelectItem value="workspace">Workspace</SelectItem>
                    ) : null}
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>Team</FieldLabel>
                <Select
                  value={teamId}
                  onValueChange={setTeamId}
                  disabled={optionsLoading || projectId !== "workspace"}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select team" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="workspace">Workspace</SelectItem>
                    {teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {projectId !== "workspace" ? (
                  <p className="text-xs text-muted-foreground">
                    Project docs inherit their project team.
                  </p>
                ) : null}
              </Field>
            </div>

            <Field>
              <FieldLabel>Initial content</FieldLabel>
              <Textarea
                className="min-h-28 resize-none"
                placeholder="Add the first paragraph, or leave it blank."
                aria-label="First paragraph"
                value={content}
                onChange={(event) => setContent(event.target.value)}
              />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating}>
              <PlusIcon className="size-4" />
              {isCreating ? "Creating..." : "Create doc"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CreateDocModal(props: CreateDocModalProps) {
  // A role on one project is enough; the server checks each project.
  const canCreate = useReachable("docs.create");

  return canCreate ? <CreateDocModalInner {...props} /> : null;
}
