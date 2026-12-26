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

type State = inferRouterOutputs<AppRouter>["retention"]["get"];

const kinds = [
  {
    type: "chat_messages",
    label: "Chat messages",
    note: "Pinned messages are kept.",
  },
  {
    type: "closed_tickets",
    label: "Closed tickets",
    note: "Resolved and spam tickets only.",
  },
] as const;

export function Retention() {
  const trpc = useTrpcClient();
  const [state, setState] = useState<State | null>(null);
  const [loadError, setLoadError] = useState<"forbidden" | "error" | null>(
    null,
  );
  const [days, setDays] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const reqIdRef = useRef(0);

  const load = useCallback(
    async (syncDays = true) => {
      const reqId = ++reqIdRef.current;
      setLoadError(null);
      try {
        const next = await trpc.retention.get.query();
        if (reqIdRef.current !== reqId) return;

        setState(next);
        if (syncDays) {
          setDays(
            Object.fromEntries(
              next.policies.map((p) => [p.dataType, String(p.days)]),
            ),
          );
        }
      } catch (error) {
        if (reqIdRef.current !== reqId) return;
        const code = (error as { data?: { code?: string } } | null)?.data?.code;
        setLoadError(code === "FORBIDDEN" ? "forbidden" : "error");
      }
    },
    [trpc],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  async function run(
    work: () => Promise<unknown>,
    done: string,
    syncDays = false,
  ) {
    if (busy) return;
    setBusy(true);

    try {
      await work();
      toastSuccess(done);
      await load(syncDays);
    } catch (error) {
      toastError(error, "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  function savePolicy(type: (typeof kinds)[number]["type"]) {
    return (event: FormEvent) => {
      event.preventDefault();
      if (busy) return;

      const value = (days[type] ?? "").trim();
      let parsedDays: number | null = null;
      if (value) {
        const num = Number(value);
        if (!Number.isInteger(num) || num < 30 || num > 3650) {
          toastError("Enter between 30 and 3650 days, or leave empty.");
          return;
        }
        parsedDays = num;
      }

      void run(
        () =>
          trpc.retention.setPolicy.mutate({
            dataType: type,
            days: parsedDays,
          }),
        parsedDays !== null ? "Retention saved" : "Kept forever",
        false,
      );
    };
  }

  if (loadError) {
    return (
      <Shell>
        <div className="flex items-center gap-3">
          <p role="alert" className="text-sm text-ink-2">
            {loadError === "forbidden"
              ? "You need permission to manage data retention."
              : "Could not load retention settings."}
          </p>
          {loadError === "error" ? (
            <Button size="sm" variant="outline" onClick={() => void load(true)}>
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
          aria-label="Loading retention settings"
          className="flex max-w-2xl flex-col gap-3"
        >
          <span className="sr-only">Loading retention settings…</span>
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <section
        aria-labelledby="retention"
        className="flex max-w-2xl flex-col gap-4"
      >
        <div>
          <h2 id="retention" className="text-sm font-semibold text-ink">
            Data retention
          </h2>
          <p className="text-sm text-ink-2">
            Delete old data automatically, once a day. Leave the days empty to
            keep it forever. Minimum 30 days.
          </p>
        </div>
        {kinds.map((kind) => (
          <form
            key={kind.type}
            noValidate
            className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-3 text-sm"
            onSubmit={savePolicy(kind.type)}
          >
            <div className="min-w-48 flex-1">
              <p className="font-medium text-ink">{kind.label}</p>
              <p className="text-xs text-ink-2">{kind.note}</p>
            </div>
            <Input
              aria-label={`${kind.label}: keep for days`}
              type="number"
              min={30}
              max={3650}
              placeholder="Forever"
              disabled={!state}
              className="w-28"
              value={days[kind.type] ?? ""}
              onChange={(e) =>
                setDays({ ...days, [kind.type]: e.target.value })
              }
            />
            <span className="text-ink-2">days</span>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={busy || !state}
            >
              Save
            </Button>
          </form>
        ))}

        <div className="rounded-xl border border-hairline bg-surface px-4 py-3 text-sm">
          <p className="font-medium text-ink">Legal hold</p>
          <p className="text-xs text-ink-2">
            While on, nothing is deleted by retention and nobody can be erased.
          </p>
          {state?.hold ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-ink">On: {state.hold.reason}</span>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => trpc.retention.setHold.mutate({ on: false }),
                    "Legal hold lifted",
                  )
                }
              >
                Lift hold
              </Button>
            </div>
          ) : (
            <form
              noValidate
              className="mt-3 flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (busy || !reason.trim()) return;
                const trimmedReason = reason.trim();
                void run(async () => {
                  await trpc.retention.setHold.mutate({
                    on: true,
                    reason: trimmedReason,
                  });
                  setReason("");
                }, "Legal hold placed");
              }}
            >
              <Input
                aria-label="Reason for the legal hold"
                placeholder="Reason, e.g. case number"
                maxLength={500}
                disabled={!state}
                className="w-full sm:w-72"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                disabled={busy || !state || !reason.trim()}
              >
                Place hold
              </Button>
            </form>
          )}
        </div>
      </section>
    </Shell>
  );
}
