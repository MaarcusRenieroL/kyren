"use client";

import { useMemo, useState } from "react";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";

interface ReleaseEntry {
  date: string;
  title: string;
  category: "Platform" | "Modules" | "Security" | "API";
  summary: string;
}

const RELEASES: ReleaseEntry[] = [
  {
    date: "Dec 16, 2026",
    title: "Public Site, All 14 Module Pages & Modular Pricing",
    category: "Modules",
    summary:
      "Shipped dedicated /modules/[slug] pages across all 14 modules, flat per-workspace modular pricing ($0 base, $5–$19/mo per module, capped at $89/mo), and unified Trust & Legal documentation.",
  },
  {
    date: "Dec 16, 2026",
    title: "Unified Dashboard, +Modules Catalog & /platform Console",
    category: "Platform",
    summary:
      "Combined My Home and Workspace views under /dashboard, added 50/50 split-screen onboarding with live workspace preview, the sidebar +Modules discovery dialog, and /platform operator views.",
  },
  {
    date: "Dec 16, 2026",
    title: "Real-Time SSE, Redis EventBus, OpenAPI 3.1 & PWA",
    category: "API",
    summary:
      "Added /api/realtime/stream backed by Redis Pub/Sub (with in-process fallback), unified /api/cron/tick, PostgreSQL tsvector GIN full-text search, /api/v1/openapi.json, installable PWA manifest, and mobile bottom nav.",
  },
  {
    date: "Dec 16, 2026",
    title: "Milestones, Docs JSON, HR Org Chart & Encrypted Payroll",
    category: "Security",
    summary:
      "Added project milestones and weekly status updates, canonical contentJson storage for Docs, cycle-safe HR org charts and onboarding checklists, and AES-256-GCM encrypted payroll bank details.",
  },
  {
    date: "Nov 23, 2026",
    title: "Rebrand to Kyren & Connection Pool Hardening",
    category: "Platform",
    summary:
      "Rebranded the platform and workspace as Kyren (KYR), reorganized navigation across all 14 modules, and tuned database connection pooling for serverless deployments.",
  },
  {
    date: "Nov 20, 2026",
    title: "ClamAV Scanning, Self-Hosted Ops & Legal Policies",
    category: "Security",
    summary:
      "Added optional ClamAV malware scanning, encrypted off-machine backups with one-command rollback, webhook health alerts, sign-up and invitation rate limits, and Privacy, Terms, Cookies, DPA, and Subprocessors pages.",
  },
  {
    date: "Oct 13, 2026",
    title: "Docs follow workspace roles",
    category: "Security",
    summary:
      "Viewing, editing, and sharing a doc now use the same roles as every other module. Only Owners and Admins can share a doc outside the org.",
  },
  {
    date: "Oct 8, 2026",
    title: "Focus timer on Today",
    category: "Modules",
    summary:
      "Start a timer on any task from Today. Tracked time shows on the task and on your day.",
  },
];

const CATEGORIES = ["All", "Platform", "Modules", "Security", "API"] as const;

export function ChangelogPage() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");

  const visible = useMemo(
    () =>
      category === "All"
        ? RELEASES
        : RELEASES.filter((r) => r.category === category),
    [category],
  );

  return (
    <SiteShell activeRoute="changelog">
      <SitePageHero
        title="Changelog"
        lead="Release highlights from Kyren’s commit history, newest first. Availability depends on the version and enabled modules your organization runs."
        bottom={
          <Tabs
            value={category}
            onValueChange={(v) => setCategory(v as (typeof CATEGORIES)[number])}
          >
            <TabsList className="h-auto flex-wrap rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1">
              {CATEGORIES.map((cat) => (
                <TabsTrigger key={cat} value={cat} className="text-xs">
                  {cat}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      <SiteSection tone="band" borderBottom={false}>
        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {visible.map((entry) => (
            <article
              key={`${entry.date}-${entry.title}`}
              className="grid gap-4 py-8 md:grid-cols-[200px_1fr] md:gap-8"
            >
              <div className="flex flex-row items-center gap-3 md:flex-col md:items-start md:gap-2">
                <time className="k-mono text-xs text-[var(--ink3)]">
                  {entry.date}
                </time>
                <Badge variant="outline" className="k-mono">
                  {entry.category}
                </Badge>
              </div>
              <div>
                <h2 className="k-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                  {entry.title}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--ink2)] sm:text-base">
                  {entry.summary}
                </p>
              </div>
            </article>
          ))}
        </div>
      </SiteSection>
    </SiteShell>
  );
}
