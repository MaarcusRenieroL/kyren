"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { moduleRegistry } from "@kyren/modules";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import { ArrowRight } from "lucide-react";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";
import { GROUPS } from "../../../landing-page/landing-groups";
import { MODULE_MONTHLY_RATES } from "../../workspace-pricing";

const FILTERS = [
  "All",
  "Core",
  "Work",
  "Knowledge",
  "Talk",
  "Company",
] as const;

const GROUP_DESCRIPTIONS: Record<string, string> = {
  Core: "Included in every workspace at $0/mo.",
  Work: "Plan projects, track tasks, and coordinate schedules.",
  Knowledge: "Specs, shared files, and open-canvas whiteboards.",
  Talk: "Team channels, internal messages, and customer support tickets.",
  Company: "People records, payroll runs, security, and organization settings.",
};

export function ModulesPage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");

  const groups = useMemo(() => {
    if (filter === "All") return GROUPS;
    if (filter === "Core") {
      return [
        [
          "Core",
          "",
          GROUPS.flatMap(([, , tiles]) => tiles).filter(([name]) => {
            const mod = moduleRegistry.find(
              (m) =>
                m.name === name ||
                (name === "Organization settings" && m.id === "settings"),
            );
            return mod?.core === true;
          }),
        ],
      ] as typeof GROUPS;
    }
    return GROUPS.filter(([name]) => name === filter);
  }, [filter]);

  return (
    <SiteShell
      activeRoute="modules"
      closeTitle="Start with Core + any 3 modules free."
      closeLead="Upgrade to Custom Workspace ($5–$89/mo flat) or Scale ($149/mo) whenever your team is ready."
    >
      <SitePageHero
        title="Fourteen modules, one shared workspace."
        lead="Every module is built in-house on the same people directory, permission model, command palette, and audit log. Inspect any module below to watch its walkthrough video and interactive screens."
        bottom={
          <Tabs
            value={filter}
            onValueChange={(v) => setFilter(v as (typeof FILTERS)[number])}
          >
            <TabsList className="h-auto flex-wrap rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1">
              {FILTERS.map((item) => (
                <TabsTrigger key={item} value={item} className="text-xs">
                  {item}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      <SiteSection tone="band" borderBottom={false}>
        <div className="space-y-14">
          {groups.map(([groupName, , tiles]) => (
            <div key={groupName}>
              <div className="flex flex-col justify-between gap-2 border-b border-[var(--line)] pb-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="k-display text-2xl font-bold tracking-[-0.03em] text-[var(--ink)]">
                    {groupName}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--ink2)]">
                    {GROUP_DESCRIPTIONS[groupName] ?? ""}
                  </p>
                </div>
                <span className="k-mono text-xs text-[var(--ink3)]">
                  {tiles.length} {tiles.length === 1 ? "module" : "modules"}
                </span>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tiles.map(([name, , description]) => {
                  const mod = moduleRegistry.find(
                    (m) =>
                      m.name === name ||
                      (name === "Messages" && m.id === "mail") ||
                      (name === "Administration" && m.id === "admin") ||
                      (name === "Settings" && m.id === "settings"),
                  );
                  const slug = mod?.id ?? name.toLowerCase();
                  const rate = mod ? MODULE_MONTHLY_RATES[mod.id] : 0;

                  return (
                    <Link
                      key={slug}
                      href={`/modules/${slug}`}
                      className="k-lift flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--tile)] p-5 no-underline"
                      style={{ boxShadow: "var(--shadow)" }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="k-display text-lg font-bold tracking-[-0.02em] text-[var(--ink)]">
                            {name}
                          </h3>
                          <Badge variant="secondary" className="k-mono">
                            {rate === 0 ? "Core · $0" : `$${rate}/mo`}
                          </Badge>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--ink2)]">
                          {description}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                        Watch walkthrough & explore
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </SiteSection>
    </SiteShell>
  );
}
