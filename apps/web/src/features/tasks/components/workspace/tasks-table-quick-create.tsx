"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon, XIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { TableCell, TableRow } from "@kyren/ui/shadcn/table";

type ProjectOption = { id: string; name: string };

/** Inline quick-create row rendered at the bottom of the Tasks data table. */
export function TasksTableQuickCreateRow({
  colSpan,
  defaultProjectId,
  active,
  onActiveChange,
  onTaskCreated,
}: {
  colSpan: number;
  defaultProjectId?: string;
  active: boolean;
  onActiveChange: (active: boolean) => void;
  onTaskCreated?: () => void | Promise<void>;
}) {
  const trpc = useTrpcClient();
  const [title, setTitle] = useState("");
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState(defaultProjectId ?? "");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (defaultProjectId) {
      setProjectId(defaultProjectId);
    }
  }, [defaultProjectId]);

  useEffect(() => {
    if (!active) return;
    inputRef.current?.focus();
    if (defaultProjectId || projects.length > 0) return;

    let cancelled = false;
    void trpc.project.getProjectsByOrgId
      .query()
      .then((rows) => {
        if (cancelled) return;
        const list = (
          rows as Array<{ id: string; name: string; status?: string }>
        )
          .filter((p) => p.status !== "archived")
          .map((p) => ({ id: p.id, name: p.name }));
        setProjects(list);
        setProjectId((prev) => prev || list[0]?.id || "");
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [active, defaultProjectId, projects.length, trpc]);

  async function submit() {
    const trimmed = title.trim();
    const resolvedProjectId = defaultProjectId || projectId;
    if (!trimmed || !resolvedProjectId || submitting) return;

    setSubmitting(true);
    try {
      await trpc.task.createTask.mutate({
        projectId: resolvedProjectId,
        name: trimmed,
        description: "",
        status: "todo",
        priority: "medium",
        assignedToMemberId: null,
        dueAt: null,
      });
      setTitle("");
      toastSuccess("Task created");
      await onTaskCreated?.();
      inputRef.current?.focus();
    } catch (error) {
      toastError(error, "Could not create task.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!active) {
    return (
      <TableRow className="hover:bg-sunken/35">
        <TableCell colSpan={colSpan} className="py-1.5">
          <button
            type="button"
            onClick={() => onActiveChange(true)}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs text-ink-3 transition-colors hover:text-ink"
          >
            <PlusIcon className="size-3.5" aria-hidden="true" />
            <span>Add task…</span>
            <kbd
              aria-hidden="true"
              className="ml-auto rounded border border-hairline bg-sunken px-1 font-mono text-[10px] text-ink-3"
            >
              C
            </kbd>
          </button>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow className="bg-sunken/35">
      <TableCell colSpan={colSpan} className="py-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <Input
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setTitle("");
                onActiveChange(false);
              }
            }}
            placeholder="Task title (press Enter to add)..."
            aria-label="Quick create task title"
            className="h-8 min-w-52 flex-1 bg-surface text-xs"
            disabled={submitting}
          />
          {!defaultProjectId ? (
            <Select
              aria-label="Quick create project"
              value={projectId}
              onValueChange={setProjectId}
              disabled={projects.length === 0 || submitting}
            >
              <SelectTrigger
                aria-label="Quick create project"
                size="sm"
                className="h-8 w-40 text-xs"
              >
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <Button
            type="submit"
            size="sm"
            disabled={
              submitting || !title.trim() || !(defaultProjectId || projectId)
            }
            className="h-8 text-xs"
          >
            Add
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Cancel quick create"
            onClick={() => {
              setTitle("");
              onActiveChange(false);
            }}
            className="size-8 text-ink-3 hover:text-ink"
          >
            <XIcon className="size-3.5" />
          </Button>
        </form>
      </TableCell>
    </TableRow>
  );
}
