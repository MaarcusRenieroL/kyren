"use client";

import { useEffect, useState } from "react";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { RefreshCw } from "lucide-react";
import { apiPath } from "~/src/lib/paths";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";
import { COMP, INC } from "../../site-data/site-data-security";

export function StatusPage() {
  const [state, setState] = useState<"checking" | "ok" | "unavailable">(
    "checking",
  );
  const [checked, setChecked] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch(apiPath("/api/health"), {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(10000),
          ]),
        });
        const data = await response.json();
        if (!controller.signal.aborted) {
          setState(response.ok && data.status === "ok" ? "ok" : "unavailable");
        }
      } catch {
        if (!controller.signal.aborted) setState("unavailable");
      } finally {
        if (!controller.signal.aborted) {
          setChecked(new Date().toLocaleTimeString());
        }
      }
    }
    void check();
    return () => controller.abort();
  }, [attempt]);

  return (
    <SiteShell activeRoute="status" showClose={false}>
      <SitePageHero
        title="System status"
        lead="Live health check against the running application and Postgres database."
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={state === "checking"}
            onClick={() => {
              setState("checking");
              setAttempt((n) => n + 1);
            }}
          >
            <RefreshCw
              className={`size-3.5 ${state === "checking" ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Check again
          </Button>
        }
        bottom={
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6"
            style={{ boxShadow: "var(--shadow)" }}
          >
            <div className="flex items-center gap-3">
              <span
                className={`size-3 rounded-full ${
                  state === "ok"
                    ? "bg-[var(--green)]"
                    : state === "checking"
                      ? "bg-[var(--amber)]"
                      : "bg-[var(--rose)]"
                }`}
              />
              <span className="k-display text-lg font-bold text-[var(--ink)]">
                {state === "checking"
                  ? "Checking service health…"
                  : state === "ok"
                    ? "All systems operational"
                    : "Unable to verify service health"}
              </span>
            </div>
            {checked && state !== "checking" ? (
              <span className="k-mono text-xs text-[var(--ink3)]">
                Checked at {checked}
              </span>
            ) : null}
          </div>
        }
      />

      <SiteSection tone="band">
        <h2 className="k-display text-2xl font-bold text-[var(--ink)]">
          Service components
        </h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COMP.map((name) => (
            <div
              key={name}
              className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--tile)] px-4 py-3.5"
            >
              <span className="text-sm font-medium text-[var(--ink)]">
                {name}
              </span>
              <Badge variant="success" className="k-mono">
                Operational
              </Badge>
            </div>
          ))}
        </div>
      </SiteSection>

      <SiteSection tone="default" borderBottom={false}>
        <h2 className="k-display text-2xl font-bold text-[var(--ink)]">
          Incident log sample
        </h2>
        <div className="mt-6 divide-y divide-[var(--line2)] rounded-2xl border border-[var(--line)] bg-[var(--tile)] px-5">
          {INC.map(([time, status, message]) => (
            <div
              key={`${time}-${status}`}
              className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-center sm:gap-6"
            >
              <span className="k-mono w-16 shrink-0 text-xs text-[var(--ink3)]">
                {time}
              </span>
              <Badge variant="signal" className="k-mono w-fit shrink-0">
                {status}
              </Badge>
              <p className="text-sm text-[var(--ink2)]">{message}</p>
            </div>
          ))}
        </div>
      </SiteSection>
    </SiteShell>
  );
}
