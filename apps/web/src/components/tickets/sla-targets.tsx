"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { Label } from "@kyren/ui/shadcn/label";
import { useCallback, useEffect, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

import { priorityLabels } from "./labels";

const priorities = ["urgent", "high", "normal", "low"] as const;

type Row = { response: string; resolution: string };

const toHours = (minutes: number | null) =>
  minutes === null ? "" : String(Math.round((minutes / 60) * 100) / 100);

const toMinutes = (
  hours: string,
): { ok: true; value: number | null } | { ok: false; error: string } => {
  const trimmed = hours.trim();
  if (!trimmed) return { ok: true, value: null };

  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) {
    return {
      ok: false,
      error: "Enter a positive number of hours, or leave blank.",
    };
  }

  const minutes = Math.round(value * 60);
  if (minutes < 1) {
    return {
      ok: false,
      error: "Target must be at least 1 minute (0.02 hours).",
    };
  }

  return { ok: true, value: minutes };
};

/** For people who manage tickets: how fast each priority must be answered and resolved. */
export function SlaTargets() {
  const trpc = useTrpcClient();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const policies = await trpc.tickets.slaPolicy.query();

      setRows(
        Object.fromEntries(
          policies.map((policy) => [
            policy.priority,
            {
              response: toHours(policy.firstResponseMinutes),
              resolution: toHours(policy.resolutionMinutes),
            },
          ]),
        ),
      );
    } catch {
      // Targets are optional; the queue works without them.
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(priority: (typeof priorities)[number]) {
    const row = rows[priority] ?? { response: "", resolution: "" };
    const firstResponse = toMinutes(row.response);
    if (!firstResponse.ok) {
      toastError(firstResponse.error);
      return;
    }
    const resolution = toMinutes(row.resolution);
    if (!resolution.ok) {
      toastError(resolution.error);
      return;
    }

    setBusy(priority);

    try {
      await trpc.tickets.setSla.mutate({
        priority,
        firstResponseMinutes: firstResponse.value,
        resolutionMinutes: resolution.value,
      });
      toastSuccess(`${priorityLabels[priority]} targets saved`);
      await load();
    } catch (error) {
      toastError(error, "Could not save the targets.");
    } finally {
      setBusy(null);
    }
  }

  const set = (priority: string, key: keyof Row, value: string) =>
    setRows((current) => ({
      ...current,
      [priority]: {
        response: "",
        resolution: "",
        ...current[priority],
        [key]: value,
      },
    }));

  return (
    <Collapsible
      role="group"
      className="rounded-xl border border-hairline px-4 py-3"
    >
      <CollapsibleTrigger className="w-full text-left before:mr-2 before:inline-block before:content-['▸'] data-[state=open]:before:rotate-90 cursor-pointer text-sm font-medium text-ink">
        Response targets
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
        <p className="mt-2 text-sm text-ink-2">
          Hours from when a ticket arrives. Leave a box empty for no target.
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {priorities.map((priority) => (
            <li key={priority} className="flex flex-wrap items-end gap-2">
              <span className="w-20 pb-2 text-sm text-ink">
                {priorityLabels[priority]}
              </span>
              <Label className="flex flex-col items-stretch gap-1 text-xs text-ink-3">
                First answer
                <Input
                  type="number"
                  min="0"
                  step="any"
                  className="h-9 w-28"
                  aria-label={`${priorityLabels[priority]} first answer, hours`}
                  value={rows[priority]?.response ?? ""}
                  onChange={(event) =>
                    set(priority, "response", event.target.value)
                  }
                />
              </Label>
              <Label className="flex flex-col items-stretch gap-1 text-xs text-ink-3">
                Resolved
                <Input
                  type="number"
                  min="0"
                  step="any"
                  className="h-9 w-28"
                  aria-label={`${priorityLabels[priority]} resolved, hours`}
                  value={rows[priority]?.resolution ?? ""}
                  onChange={(event) =>
                    set(priority, "resolution", event.target.value)
                  }
                />
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy === priority}
                aria-label={`Save ${priorityLabels[priority]} targets`}
                onClick={() => void save(priority)}
              >
                Save
              </Button>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
