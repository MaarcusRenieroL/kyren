"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { Label } from "@kyren/ui/shadcn/label";
import { useCallback, useEffect, useState } from "react";
import { ClockIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";

import { priorityLabels } from "./labels";
import {
  EmbeddedCardHeader,
  PriorityBadge,
  SetupCardTrigger,
} from "./ticket-visuals";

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
export function SlaTargets({ embedded = false }: { embedded?: boolean } = {}) {
  const trpc = useTrpcClient();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const policies = await trpc.tickets.slaPolicy.query();

      setRows((current) => ({
        ...Object.fromEntries(
          policies.map((policy) => [
            policy.priority,
            {
              response: toHours(policy.firstResponseMinutes),
              resolution: toHours(policy.resolutionMinutes),
            },
          ]),
        ),
        ...current,
      }));
      setLoaded(true);
    } catch {
      setLoadFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    if (embedded && !loaded) void load();
  }, [embedded, loaded, load]);

  async function save(priority: (typeof priorities)[number]) {
    if (busy === priority) return;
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
      // Update only this priority so unsaved edits in other rows stay intact.
      setRows((current) => ({
        ...current,
        [priority]: {
          response: toHours(firstResponse.value),
          resolution: toHours(resolution.value),
        },
      }));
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

  const body = (
    <>
      <p className="text-sm text-ink-2">
        Hours from when a ticket arrives. Leave a box empty for no target.
      </p>
      {loadFailed ? (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 text-sm text-danger-text"
        >
          <span>Could not load response targets.</span>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-hairline overflow-hidden rounded-xl border border-hairline">
          {priorities.map((priority) => (
            <li
              key={priority}
              className="flex flex-wrap items-end gap-3 px-4 py-3 transition-colors hover:bg-sunken/40"
            >
              <span className="w-24 pb-1.5">
                <PriorityBadge priority={priority} />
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
      )}
    </>
  );

  if (embedded) {
    return (
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <EmbeddedCardHeader
          icon={ClockIcon}
          title="Response targets"
          description="Set first-reply and resolution hour goals per urgency level"
        />
        <div className="mt-4">{body}</div>
      </section>
    );
  }

  return (
    <Collapsible
      role="group"
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !loaded) void load();
      }}
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <SetupCardTrigger
          icon={ClockIcon}
          title="Response targets"
          description="Set first-reply and resolution hour goals per urgency level"
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        forceMount
        className="mt-4 border-t border-hairline pt-4 data-[state=closed]:hidden"
      >
        {body}
      </CollapsibleContent>
    </Collapsible>
  );
}
