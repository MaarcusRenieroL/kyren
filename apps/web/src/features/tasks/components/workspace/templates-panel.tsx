"use client";

import { useState } from "react";
import {
  LayoutTemplateIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { PriorityMeter } from "@kyren/ui/components/status-glyph";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kyren/ui/shadcn/alert-dialog";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Card } from "@kyren/ui/shadcn/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Textarea } from "@kyren/ui/shadcn/textarea";

import { usePermission } from "~/src/components/permissions/permission-provider";
import { useAsyncData } from "~/src/lib/use-async-data";

type Priority = "low" | "medium" | "high";

type Draft = {
  id?: string;
  name: string;
  taskDescription: string;
  priority: Priority;
  estimatePoints: string;
  dueInDays: string;
  subtasks: string;
};

const blank: Draft = {
  name: "",
  taskDescription: "",
  priority: "medium",
  estimatePoints: "",
  dueInDays: "",
  subtasks: "",
};

const toNumber = (value: string) => (value.trim() ? Number(value) : null);

/** Start a task, with its usual steps, from a template. Managers edit the templates. */
export function TemplatesPanel({
  projectId,
  onCreated,
}: {
  projectId: string;
  onCreated: () => void;
}) {
  const trpc = useTrpcClient();
  const canCreate = usePermission("tasks.create", { projectId });
  const canManage = usePermission("tasks.manage_templates");
  const [version, setVersion] = useState(0);
  const templates = useAsyncData(
    () => trpc.taskTemplate.list.query(),
    [trpc, version],
    { keepPreviousData: true },
  );
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(blank);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);

  async function run(work: () => Promise<unknown>, done: string) {
    setBusy(true);

    try {
      await work();
      toastSuccess(done);
      setVersion((v) => v + 1);
    } catch (error) {
      toastError(error, "Could not complete that.");
    } finally {
      setBusy(false);
    }
  }

  const list = templates.data ?? [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ink-3">
          Reusable checklists for one-click task creation.
        </p>
        {canManage ? (
          <Button
            type="button"
            size="sm"
            variant={formOpen ? "ghost" : "outline"}
            className="h-7 gap-1 text-xs"
            onClick={() => {
              if (formOpen) {
                setFormOpen(false);
                setDraft(blank);
              } else {
                setDraft(blank);
                setFormOpen(true);
              }
            }}
          >
            {formOpen ? (
              "Cancel"
            ) : (
              <>
                <PlusIcon className="size-3.5" aria-hidden="true" />
                New template
              </>
            )}
          </Button>
        ) : null}
      </div>

      {canManage && formOpen ? (
        <Card size="sm" className="p-3.5">
          <form
            className="flex flex-col gap-2.5 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                await trpc.taskTemplate.save.mutate({
                  id: draft.id,
                  name: draft.name,
                  taskDescription: draft.taskDescription || null,
                  priority: draft.priority,
                  estimatePoints: toNumber(draft.estimatePoints),
                  dueInDays: toNumber(draft.dueInDays),
                  subtasks: draft.subtasks
                    .split("\n")
                    .map((line) => line.trim())
                    .filter(Boolean),
                });
                setDraft(blank);
                setFormOpen(false);
              }, "Template saved");
            }}
          >
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="template-name-input"
                className="text-xs text-ink-2"
              >
                Name
              </Label>
              <Input
                id="template-name-input"
                aria-label="Template name"
                placeholder="Template name, e.g. Onboard a customer"
                maxLength={120}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label
                htmlFor="template-desc-input"
                className="text-xs text-ink-2"
              >
                Description
              </Label>
              <Textarea
                id="template-desc-input"
                aria-label="Template description"
                placeholder="Task description (optional)"
                rows={2}
                value={draft.taskDescription}
                onChange={(e) =>
                  setDraft({ ...draft, taskDescription: e.target.value })
                }
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label
                htmlFor="template-steps-input"
                className="text-xs text-ink-2"
              >
                Steps
              </Label>
              <Textarea
                id="template-steps-input"
                aria-label="Template steps"
                placeholder="Steps, one per line (each becomes a sub-task)"
                rows={3}
                value={draft.subtasks}
                onChange={(e) =>
                  setDraft({ ...draft, subtasks: e.target.value })
                }
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Select
                aria-label="Template priority"
                value={draft.priority}
                onValueChange={(v) =>
                  setDraft({ ...draft, priority: v as Priority })
                }
              >
                <SelectTrigger
                  aria-label="Template priority"
                  size="sm"
                  className="w-28 capitalize"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
              <Input
                aria-label="Template points"
                type="number"
                min={0}
                max={100}
                placeholder="Points"
                className="w-24"
                value={draft.estimatePoints}
                onChange={(e) =>
                  setDraft({ ...draft, estimatePoints: e.target.value })
                }
              />
              <Input
                aria-label="Template due in days"
                type="number"
                min={0}
                placeholder="Due in days"
                className="w-28"
                value={draft.dueInDays}
                onChange={(e) =>
                  setDraft({ ...draft, dueInDays: e.target.value })
                }
              />
              <Button
                type="submit"
                size="sm"
                className="ml-auto"
                disabled={busy || !draft.name.trim()}
              >
                {draft.id ? "Save changes" : "Add template"}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {templates.error && !templates.data ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-sunken/40 px-3 py-2 text-xs text-ink-2">
          <span>Could not load templates.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void templates.reload()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {list.length === 0 ? (
        <Card size="sm" className="items-center p-6 text-center">
          <LayoutTemplateIcon
            className="size-6 text-ink-3"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-ink">No templates yet</p>
          <p className="text-xs text-ink-3">
            Save common checklists here to spin up tasks in one click.
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((template) => (
            <li key={template.id}>
              <Card
                size="sm"
                className="flex-row items-center justify-between gap-3 p-3"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="truncate text-sm font-medium text-ink">
                    {template.name}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="gap-1 capitalize">
                      <PriorityMeter priority={template.priority as Priority} />
                      {template.priority}
                    </Badge>
                    {template.subtasks.length > 0 ? (
                      <Badge variant="outline">
                        {template.subtasks.length}{" "}
                        {template.subtasks.length === 1 ? "step" : "steps"}
                      </Badge>
                    ) : null}
                    {template.estimatePoints !== null ? (
                      <Badge variant="outline">
                        {template.estimatePoints} pts
                      </Badge>
                    ) : null}
                    {template.dueInDays !== null ? (
                      <Badge variant="outline">
                        Due +{template.dueInDays}d
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {canCreate ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await trpc.taskTemplate.createFrom.mutate({
                            templateId: template.id,
                            projectId,
                          });
                          onCreated();
                        }, "Task created from template")
                      }
                    >
                      Use
                    </Button>
                  ) : null}
                  {canManage ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Actions for ${template.name}`}
                          className="size-8 text-ink-3 hover:text-ink"
                        >
                          <MoreHorizontalIcon className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-36">
                        <DropdownMenuItem
                          onSelect={() => {
                            setDraft({
                              id: template.id,
                              name: template.name,
                              taskDescription: template.taskDescription ?? "",
                              priority: template.priority as Priority,
                              estimatePoints:
                                template.estimatePoints === null
                                  ? ""
                                  : String(template.estimatePoints),
                              dueInDays:
                                template.dueInDays === null
                                  ? ""
                                  : String(template.dueInDays),
                              subtasks: template.subtasks.join("\n"),
                            });
                            setFormOpen(true);
                          }}
                        >
                          <PencilIcon className="size-3.5" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-danger focus:text-danger"
                          onSelect={() =>
                            setPendingDelete({
                              id: template.id,
                              name: template.name,
                            })
                          }
                        >
                          <Trash2Icon className="size-3.5" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete template?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `“${pendingDelete.name}” will be permanently removed. Tasks already created from it stay.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (!pendingDelete) return;
                const target = pendingDelete;
                setPendingDelete(null);
                void run(
                  () => trpc.taskTemplate.remove.mutate({ id: target.id }),
                  "Template deleted",
                );
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
