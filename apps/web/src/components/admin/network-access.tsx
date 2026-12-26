"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { useTrpcClient } from "@kyren/api/react";
import type { AppRouter } from "@kyren/api/server";
import type { inferRouterOutputs } from "@trpc/server";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { Shell } from "./admin-console";

type State = inferRouterOutputs<AppRouter>["ipAccess"]["get"];

export function NetworkAccess() {
  const trpc = useTrpcClient();
  const [state, setState] = useState<State | null>(null);
  const [loadError, setLoadError] = useState<"forbidden" | "error" | null>(
    null,
  );
  const [cidr, setCidr] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const reqIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setLoadError(null);
    try {
      const next = await trpc.ipAccess.get.query();
      if (reqIdRef.current !== reqId) return;
      setState(next);
    } catch (error) {
      if (reqIdRef.current !== reqId) return;
      const code = (error as { data?: { code?: string } } | null)?.data?.code;
      setLoadError(code === "FORBIDDEN" ? "forbidden" : "error");
    }
  }, [trpc]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(work: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);

    try {
      await work();
      toastSuccess(done);
      await load();
    } catch (error) {
      toastError(error, "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <Shell>
        <div className="flex items-center gap-3">
          <p role="alert" className="text-sm text-ink-2">
            {loadError === "forbidden"
              ? "You need permission to manage network access."
              : "Could not load network access settings."}
          </p>
          {loadError === "error" ? (
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          ) : null}
        </div>
      </Shell>
    );
  }

  if (!state) {
    return (
      <Shell>
        <div
          role="status"
          aria-label="Loading network access"
          className="flex max-w-2xl flex-col gap-3"
        >
          <span className="sr-only">Loading network access…</span>
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <section
        aria-labelledby="network"
        className="flex max-w-2xl flex-col gap-4"
      >
        <div>
          <h2 id="network" className="text-sm font-semibold text-ink">
            Network access
          </h2>
          <p className="text-sm text-ink-2">
            Limit this organization to chosen IP addresses or ranges. Your
            current address is{" "}
            <span className="font-mono">{state.yourIp ?? "unknown"}</span>; it
            must stay allowed or you would be locked out.
          </p>
        </div>

        {state.entries.length > 0 ? (
          <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-surface text-sm">
            {state.entries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-2 px-4 py-2.5"
              >
                <span className="font-mono text-ink">{entry.cidr}</span>
                <span className="flex-1 truncate text-ink-2">
                  {entry.label}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  aria-label={`Remove ${entry.cidr}`}
                  onClick={() =>
                    void run(
                      () => trpc.ipAccess.remove.mutate({ id: entry.id }),
                      "Removed",
                    )
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        <form
          noValidate
          className="flex flex-wrap items-center gap-2 text-sm"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            const trimmedCidr = cidr.trim();
            if (!trimmedCidr || busy) return;
            void run(async () => {
              await trpc.ipAccess.add.mutate({
                cidr: trimmedCidr,
                label: label.trim(),
              });
              setCidr("");
              setLabel("");
            }, "Range added");
          }}
        >
          <Input
            aria-label="Address or range"
            placeholder="203.0.113.0/24"
            maxLength={60}
            className="w-full sm:w-48"
            value={cidr}
            onChange={(e) => setCidr(e.target.value)}
          />
          <Input
            aria-label="Label"
            placeholder="Label, e.g. Office"
            maxLength={80}
            className="w-full sm:w-48"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={busy || !cidr.trim()}>
            Add range
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3 text-sm">
          <p className="min-w-48 flex-1 text-ink">
            {state.enabled
              ? "Only the ranges above can use this organization."
              : "Off: anyone with an account can sign in from anywhere."}
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              void run(
                () =>
                  trpc.ipAccess.setEnabled.mutate({ enabled: !state.enabled }),
                state.enabled ? "Switched off" : "Switched on",
              )
            }
          >
            {state.enabled ? "Switch off" : "Switch on"}
          </Button>
        </div>
      </section>
    </Shell>
  );
}
