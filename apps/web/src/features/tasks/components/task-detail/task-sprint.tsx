"use client";

import { useEffect, useState } from "react";
import { Label } from "@kyren/ui/shadcn/label";
import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";

import { usePermission } from "~/src/components/permissions/permission-provider";
import { useAsyncData } from "~/src/lib/use-async-data";

/** Which sprint a task is planned in, changeable in place. */
export function TaskSprint({
  taskKey,
  projectId,
  teamId,
  sprintId,
  onSprintChange,
}: {
  taskKey: string;
  projectId: string;
  teamId?: string | null;
  sprintId: string | null;
  onSprintChange?: (sprintId: string | null) => void;
}) {
  const trpc = useTrpcClient();
  const canPlanSprint = usePermission("tasks.update_any", {
    projectId,
    teamId: teamId ?? undefined,
  });
  const [selectedSprintId, setSelectedSprintId] = useState<string | null>(
    sprintId,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedSprintId(sprintId);
  }, [sprintId]);

  const sprints = useAsyncData(
    () => trpc.sprint.list.query({ projectId }),
    [trpc, projectId],
  );
  const open = (sprints.data ?? []).filter((s) => s.status !== "completed");
  const current = (sprints.data ?? []).find((s) => s.id === selectedSprintId);

  if (!sprints.data || (!open.length && !current)) return null;

  return (
    <section aria-label="Sprint" className="tile px-[22px] py-[18px]">
      <Label className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">Sprint</span>
        <Select
          aria-label="Sprint"
          disabled={!canPlanSprint || saving}
          value={selectedSprintId ?? "__none__"}
          onValueChange={(value) => {
            const nextSprintId = value === "__none__" ? null : value;
            const previousSprintId = selectedSprintId;
            setSelectedSprintId(nextSprintId);
            setSaving(true);
            trpc.sprint.assign
              .mutate({
                projectId,
                sprintId: nextSprintId,
                keys: [taskKey],
              })
              .then(async () => {
                onSprintChange?.(nextSprintId);
                await sprints.reload();
              })
              .catch((error: unknown) => {
                setSelectedSprintId(previousSprintId);
                onSprintChange?.(previousSprintId);
                toastError(error, "Could not change the sprint.");
              })
              .finally(() => setSaving(false));
          }}
        >
          <SelectTrigger aria-label="Sprint" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">Not planned</SelectItem>
            {current && current.status === "completed" ? (
              <SelectItem value={current.id}>
                {current.name} (completed)
              </SelectItem>
            ) : null}
            {open.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
                {s.status === "active" ? " (running)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Label>
    </section>
  );
}
