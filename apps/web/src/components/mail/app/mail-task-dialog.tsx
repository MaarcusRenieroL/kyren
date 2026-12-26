"use client";

import { useEffect, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kyren/ui/shadcn/dialog";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import { NativeSelect } from "@kyren/ui/shadcn/native-select";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { toastError, toastSuccess } from "@kyren/ui/index";

export function MailTaskDialog({
  open,
  onOpenChange,
  initialName,
  initialDescription,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialName: string;
  initialDescription: string;
}) {
  const trpc = useTrpcClient();
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [projectId, setProjectId] = useState("");
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setName(initialName.slice(0, 120));
    setDescription(initialDescription.slice(0, 5000));
    trpc.project.getProjectsByOrgId
      .query()
      .then((rows) => {
        if (cancelled) return;
        const active = rows.filter((p) => p.status !== "archived");
        setProjects(active);
        setProjectId((prev) =>
          prev && active.some((p) => p.id === prev)
            ? prev
            : (active[0]?.id ?? ""),
        );
      })
      .catch((error) => {
        if (!cancelled) {
          toastError(
            "Could not load projects",
            error instanceof Error ? error.message : undefined,
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, initialName, initialDescription, trpc]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!projectId || !name.trim() || busy) return;
    setBusy(true);
    try {
      const created = await trpc.task.createTask.mutate({
        projectId,
        name: name.trim(),
        description: description.trim() || undefined,
      });
      toastSuccess(`Created task ${created.key}`);
      onOpenChange(false);
    } catch (error) {
      toastError(
        "Could not create task",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create task from email</DialogTitle>
          <DialogDescription>
            Turn this message into an actionable task in a project.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mail-task-project">Project</Label>
            <NativeSelect
              id="mail-task-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.length === 0 ? (
                <option value="">No projects available</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mail-task-name">Task name</Label>
            <Input
              id="mail-task-name"
              maxLength={200}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mail-task-desc">Description</Label>
            <Textarea
              id="mail-task-desc"
              rows={4}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={busy}
              disabled={!projectId || !name.trim()}
            >
              Create task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
