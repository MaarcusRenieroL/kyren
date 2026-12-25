"use client";

import { useState } from "react";
import { PlusIcon, RepeatIcon, Trash2Icon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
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
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Switch } from "@kyren/ui/shadcn/switch";

import { usePermission } from "~/src/components/permissions/permission-provider";
import { useAsyncData } from "~/src/lib/use-async-data";
import { getDateInputValue } from "../task-detail/task-detail-utils";

const cadenceWords = {
  daily: "Every day",
  weekly: "Every week",
  monthly: "Every month",
};

/** Tasks that come back on a schedule, for one project. */
export function RecurringTasksPanel({ projectId }: { projectId: string }) {
  const trpc = useTrpcClient();
  const canManageRecurrence = usePermission("tasks.create", { projectId });
  const [version, setVersion] = useState(0);
  const rules = useAsyncData(
    () =>
      canManageRecurrence
        ? trpc.recurrence.list.query({ projectId })
        : Promise.resolve([]),
    [trpc, projectId, version, canManageRecurrence],
    { keepPreviousData: true },
  );
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [cadence, setCadence] = useState<"daily" | "weekly" | "monthly">(
    "weekly",
  );
  const [startsOn, setStartsOn] = useState(() => getDateInputValue(new Date()));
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
      toastError(error, "Could not change the repeating task.");
    } finally {
      setBusy(false);
    }
  }

  if (!canManageRecurrence) {
    return (
      <Card size="sm" className="items-center p-6 text-center">
        <RepeatIcon className="size-6 text-ink-3" aria-hidden="true" />
        <p className="text-sm font-medium text-ink">
          No permission to manage schedules
        </p>
        <p className="text-xs text-ink-3">
          Ask a project manager for task creation access.
        </p>
      </Card>
    );
  }

  const list = rules.data ?? [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ink-3">
          Automatically spawn tasks on a daily, weekly, or monthly cadence.
        </p>
        <Button
          type="button"
          size="sm"
          variant={formOpen ? "ghost" : "outline"}
          className="h-7 gap-1 text-xs"
          onClick={() => setFormOpen((open) => !open)}
        >
          {formOpen ? (
            "Cancel"
          ) : (
            <>
              <PlusIcon className="size-3.5" aria-hidden="true" />
              New schedule
            </>
          )}
        </Button>
      </div>

      {formOpen ? (
        <Card size="sm" className="p-3.5">
          <form
            className="flex flex-col gap-2.5 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                await trpc.recurrence.create.mutate({
                  projectId,
                  name,
                  cadence,
                  startsOn,
                });
                setName("");
                setFormOpen(false);
              }, "Repeating task added");
            }}
          >
            <div className="flex flex-col gap-1">
              <Label
                htmlFor="recurring-name-input"
                className="text-xs text-ink-2"
              >
                Task name
              </Label>
              <Input
                id="recurring-name-input"
                aria-label="Repeating task name"
                placeholder="Task name, e.g. Weekly triage"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Select
                aria-label="Repeats"
                value={cadence}
                onValueChange={(v) =>
                  setCadence(v as "daily" | "weekly" | "monthly")
                }
              >
                <SelectTrigger aria-label="Repeats" size="sm" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Every day</SelectItem>
                  <SelectItem value="weekly">Every week</SelectItem>
                  <SelectItem value="monthly">Every month</SelectItem>
                </SelectContent>
              </Select>
              <Input
                aria-label="First task on"
                type="date"
                className="w-40"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                className="ml-auto"
                disabled={busy || !name.trim()}
              >
                Add repeating task
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {rules.error && !rules.data ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-sunken/40 px-3 py-2 text-xs text-ink-2">
          <span>Could not load repeating tasks.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void rules.reload()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {list.length === 0 ? (
        <Card size="sm" className="items-center p-6 text-center">
          <RepeatIcon className="size-6 text-ink-3" aria-hidden="true" />
          <p className="text-sm font-medium text-ink">No repeating tasks yet</p>
          <p className="text-xs text-ink-3">
            Set up a schedule to generate recurring work automatically.
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((rule) => (
            <li key={rule.id}>
              <Card
                size="sm"
                className="flex-row items-center justify-between gap-3 p-3"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="truncate text-sm font-medium text-ink">
                    {rule.name}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">
                      {cadenceWords[rule.cadence as keyof typeof cadenceWords]}
                    </Badge>
                    <Badge variant={rule.enabled ? "success" : "outline"}>
                      {rule.enabled ? "Active" : "Paused"}
                    </Badge>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Switch
                    checked={rule.enabled}
                    disabled={busy}
                    aria-label={`${rule.enabled ? "Pause" : "Resume"} ${rule.name}`}
                    onCheckedChange={(checked) =>
                      void run(
                        () =>
                          trpc.recurrence.setEnabled.mutate({
                            projectId,
                            id: rule.id,
                            enabled: checked,
                          }),
                        checked ? "Resumed" : "Paused",
                      )
                    }
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    disabled={busy}
                    aria-label={`Remove ${rule.name}`}
                    className="size-8 text-ink-3 hover:text-danger"
                    onClick={() =>
                      setPendingDelete({ id: rule.id, name: rule.name })
                    }
                  >
                    <Trash2Icon className="size-3.5" />
                  </Button>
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
            <AlertDialogTitle>Remove repeating task?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `“${pendingDelete.name}” will stop creating future tasks. Existing tasks are kept.`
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
                  () =>
                    trpc.recurrence.remove.mutate({
                      projectId,
                      id: target.id,
                    }),
                  "Removed",
                );
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
