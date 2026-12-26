"use client";

import { Label } from "@kyren/ui/shadcn/label";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { useEffect, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { Button } from "@kyren/ui/shadcn/button";
import { NativeSelect } from "@kyren/ui/shadcn/native-select";
import { toastError, toastSuccess } from "@kyren/ui/index";
import {
  useModuleEnabled,
  useReachable,
} from "~/src/components/permissions/permission-provider";
import { useAsyncData } from "~/src/lib/use-async-data";

/** Action items from the AI recap, ready to become tasks in a chosen project. */
export function ActionItems({
  meetingId,
  items,
}: {
  meetingId: string;
  items: string[];
}) {
  const trpc = useTrpcClient();
  const canViewProjects = useReachable("projects.view");
  const canCreateTasks = useReachable("tasks.create");
  const tasksEnabled = useModuleEnabled("tasks");
  const canConvert =
    tasksEnabled && canViewProjects && canCreateTasks && items.length > 0;
  const projects = useAsyncData(
    () =>
      canConvert
        ? trpc.project.getProjectsByOrgId.query()
        : Promise.resolve([]),
    [trpc, canConvert],
  );
  const itemsKey = items.join("\n");
  const [pickedIndices, setPickedIndices] = useState<number[]>(() =>
    items.map((_, index) => index),
  );
  const [projectId, setProjectId] = useState("");
  const [made, setMade] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPickedIndices(items.map((_, index) => index));
    setMade([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  if (!canConvert) return null;

  async function create() {
    setBusy(true);

    try {
      const titles = items.filter((_, index) => pickedIndices.includes(index));
      const result = await trpc.meeting.createTasks.mutate({
        id: meetingId,
        projectId,
        titles,
      });

      setMade(result.keys);
      toastSuccess(
        `Created ${result.keys.length} ${result.keys.length === 1 ? "task" : "tasks"}`,
      );
    } catch (error) {
      toastError(error, "Could not create the tasks.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-hairline pt-3">
      <h3 className="text-xs font-semibold text-ink-2">Action items</h3>
      {items.map((item, index) => (
        <Label
          key={`${index}:${item}`}
          className="flex items-center gap-2 text-sm"
        >
          <Checkbox
            checked={pickedIndices.includes(index)}
            disabled={busy || made.length > 0}
            onCheckedChange={(checked) =>
              setPickedIndices((current) =>
                checked === true
                  ? [...current, index]
                  : current.filter((value) => value !== index),
              )
            }
          />
          {item}
        </Label>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label="Project for the tasks"
          size="sm"
          className="w-48 text-sm"
          disabled={projects.status !== "ready" || busy || made.length > 0}
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
        >
          <option value="">
            {projects.status === "loading"
              ? "Loading projects…"
              : "Choose a project"}
          </option>
          {(projects.data ?? [])
            .filter((project) => project.status !== "archived")
            .map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
        </NativeSelect>
        <Button
          size="sm"
          variant="outline"
          disabled={
            busy ||
            !projectId ||
            !pickedIndices.length ||
            made.length > 0 ||
            projects.status !== "ready"
          }
          onClick={() => void create()}
        >
          Create {pickedIndices.length}{" "}
          {pickedIndices.length === 1 ? "task" : "tasks"}
        </Button>
        {projects.status === "error" ? (
          <span role="alert" className="text-xs text-danger-text">
            Could not load projects.{" "}
            <Button
              variant="custom"
              className="underline"
              onClick={projects.reload}
            >
              Retry
            </Button>
          </span>
        ) : null}
        {made.length ? (
          <span className="text-xs text-ink-2">Created {made.join(", ")}</span>
        ) : null}
      </div>
    </div>
  );
}
