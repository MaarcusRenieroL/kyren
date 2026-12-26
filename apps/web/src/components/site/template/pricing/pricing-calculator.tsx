"use client";

import { useState } from "react";
import Link from "next/link";
import { moduleRegistry, type ModuleId } from "@kyren/modules";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Progress } from "@kyren/ui/shadcn/progress";
import { Switch } from "@kyren/ui/shadcn/switch";
import { ArrowRight, Lock } from "lucide-react";
import { GROUPS } from "../../../landing-page/landing-groups";
import {
  ANNUAL_MONTHS,
  CUSTOM_CAP_MONTHLY,
  MODULE_MONTHLY_RATES,
  annualMonthlyEquiv,
  dollars,
} from "../../workspace-pricing";

const NAME_TO_MOD = Object.fromEntries(
  moduleRegistry.map((entry) => [entry.name, entry]),
);

const LEAN_PRESET: ModuleId[] = ["projects", "tasks", "docs", "chat"];
const PRODUCT_SUPPORT_PRESET: ModuleId[] = [
  "projects",
  "tasks",
  "docs",
  "files",
  "chat",
  "calendar",
  "tickets",
];
const ALL_OPTIONAL: ModuleId[] = moduleRegistry
  .filter((m) => !m.core)
  .map((m) => m.id);

export function PricingCalculator({ annual }: { annual: boolean }) {
  const [selected, setSelected] = useState<Set<ModuleId>>(
    () => new Set(LEAN_PRESET),
  );

  const toggleModule = (id: ModuleId, core: boolean) => {
    if (core) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        if (id === "projects") next.delete("tasks");
      } else {
        next.add(id);
        if (id === "tasks") next.add("projects");
      }
      return next;
    });
  };

  const enabledOptional = moduleRegistry.filter(
    (m) => !m.core && selected.has(m.id),
  );
  const rawMonthly = enabledOptional.reduce(
    (sum, mod) => sum + MODULE_MONTHLY_RATES[mod.id],
    0,
  );
  const cappedMonthly = Math.min(rawMonthly, CUSTOM_CAP_MONTHLY);
  const isCapped = rawMonthly > CUSTOM_CAP_MONTHLY;
  const displayMonthly = annual
    ? annualMonthlyEquiv(cappedMonthly)
    : cappedMonthly;
  const savingsMonthly = isCapped ? rawMonthly - CUSTOM_CAP_MONTHLY : 0;
  const capPct = Math.min(
    100,
    Math.round((rawMonthly / CUSTOM_CAP_MONTHLY) * 100),
  );

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="k-display text-3xl font-bold tracking-[-0.035em] text-[var(--ink)] sm:text-4xl">
            Build your Custom Workspace
          </h2>
          <p className="mt-2 max-w-xl text-sm text-[var(--ink2)] sm:text-base">
            Toggle the modules your team needs. Totals are capped at{" "}
            {dollars(CUSTOM_CAP_MONTHLY)}/mo no matter how many you enable.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelected(new Set(LEAN_PRESET))}
          >
            Lean team
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelected(new Set(PRODUCT_SUPPORT_PRESET))}
          >
            Product + Support
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelected(new Set(ALL_OPTIONAL))}
          >
            All 14 modules
          </Button>
        </div>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.35fr_0.85fr]">
        {/* Left: Grouped Module Toggles */}
        <div className="space-y-8">
          {GROUPS.map(([groupName, , tiles]) => (
            <div key={groupName}>
              <h3 className="k-mono mb-3 text-xs font-semibold tracking-wide text-[var(--ink3)] uppercase">
                {groupName}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {tiles.map(([name, , description]) => {
                  const mod =
                    NAME_TO_MOD[name] ??
                    moduleRegistry.find(
                      (m) =>
                        (name === "Messages" && m.id === "mail") ||
                        (name === "Administration" && m.id === "admin") ||
                        (name === "Settings" && m.id === "settings"),
                    );
                  if (!mod) return null;

                  const isCore = mod.core;
                  const active = isCore || selected.has(mod.id);
                  const rate = MODULE_MONTHLY_RATES[mod.id];

                  return (
                    <div
                      key={mod.id}
                      onClick={() => toggleModule(mod.id, isCore)}
                      className={`flex items-start justify-between gap-3 rounded-xl border p-4 transition-colors ${
                        active
                          ? "border-[var(--accent-border)] bg-[var(--tile)]"
                          : "border-[var(--line)] bg-[var(--tile2)] opacity-75 hover:opacity-100"
                      } ${isCore ? "cursor-default" : "cursor-pointer"}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--ink)]">
                            {name}
                          </span>
                          {isCore ? (
                            <Badge variant="secondary" className="k-mono">
                              <Lock className="size-2.5" aria-hidden="true" />
                              Core
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink2)]">
                          {description}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="k-mono text-xs font-medium text-[var(--ink)]">
                          {isCore ? "$0" : `$${rate}/mo`}
                        </span>
                        <Switch
                          checked={active}
                          disabled={isCore}
                          aria-label={`Toggle ${name}`}
                          onClick={(e) => e.stopPropagation()}
                          onCheckedChange={() => toggleModule(mod.id, isCore)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Right: Sticky Live Receipt */}
        <div
          className="rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6 lg:sticky lg:top-24"
          style={{ boxShadow: "var(--shadow)" }}
        >
          <div className="flex items-center justify-between border-b border-[var(--line2)] pb-4">
            <span className="k-display text-lg font-bold text-[var(--ink)]">
              Workspace estimate
            </span>
            <Badge variant="signal" className="k-mono">
              $0 / seat
            </Badge>
          </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-[var(--ink2)]">
                Progress to {dollars(CUSTOM_CAP_MONTHLY)}/mo cap
              </span>
              <span className="k-mono font-medium text-[var(--ink)]">
                {dollars(rawMonthly)} / {dollars(CUSTOM_CAP_MONTHLY)}
              </span>
            </div>
            <Progress value={capPct} tone="accent" />
            {isCapped ? (
              <p className="mt-2 text-xs font-medium text-[var(--green)]">
                Monthly cap reached — saving {dollars(savingsMonthly)}/mo
                automatically.
              </p>
            ) : null}
          </div>

          <div className="mt-5 max-h-60 space-y-2 overflow-y-auto border-t border-[var(--line2)] pt-4">
            <div className="flex items-center justify-between text-xs text-[var(--ink2)]">
              <span>Dashboard & Settings (Core)</span>
              <span className="k-mono">$0</span>
            </div>
            {enabledOptional.map((mod) => (
              <div
                key={mod.id}
                className="flex items-center justify-between text-xs text-[var(--ink)]"
              >
                <span>{mod.name}</span>
                <span className="k-mono">
                  ${MODULE_MONTHLY_RATES[mod.id]}/mo
                </span>
              </div>
            ))}
            {enabledOptional.length === 0 ? (
              <p className="text-xs text-[var(--ink3)]">
                Select one or more modules on the left.
              </p>
            ) : null}
          </div>

          <div className="mt-6 border-t border-[var(--line2)] pt-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-[var(--ink2)]">
                {annual ? "Annual equivalent" : "Monthly total"}
              </span>
              <div className="text-right">
                <span className="k-display k-tabular text-3xl font-bold text-[var(--ink)]">
                  {dollars(displayMonthly)}
                </span>
                <span className="text-xs text-[var(--ink3)]"> / mo</span>
              </div>
            </div>
            {annual ? (
              <div className="k-mono mt-1 text-right text-xs text-[var(--ink3)]">
                Billed {dollars(cappedMonthly * ANNUAL_MONTHS)}/yr (2 months
                free)
              </div>
            ) : null}

            <Button
              variant="custom"
              asChild
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-4 text-sm font-medium text-[var(--btn-ink)] no-underline hover:opacity-90"
            >
              <Link href="/auth/sign-up">
                Start with these modules
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
