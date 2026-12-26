"use client";

import { useMemo, useState } from "react";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";

type RoadmapStatus = "Shipped" | "In Progress" | "Planned";

interface RoadmapItem {
  title: string;
  status: RoadmapStatus;
  modules: string[];
  summary: string;
}

const ITEMS: RoadmapItem[] = [
  {
    title: "Real-time SSE, Redis EventBus & Ranked Search",
    status: "Shipped",
    modules: ["Platform", "Tasks", "Docs", "Chat", "Tickets"],
    summary:
      "Org-scoped Server-Sent Events (/api/realtime/stream), Redis Pub/Sub with in-process fallback, PostgreSQL tsvector GIN full-text search, and 30-second cached permission snapshots.",
  },
  {
    title: "Unified /dashboard, Split-Screen Onboarding & +Modules",
    status: "Shipped",
    modules: ["Dashboard", "Settings"],
    summary:
      "Combined My Home and Workspace views under /dashboard, 50/50 split-screen workspace creation with live preview, and a 1-click +Modules catalog dialog in the sidebar.",
  },
  {
    title: "Milestones, Docs JSON & HR/Payroll Foundations",
    status: "Shipped",
    modules: ["Projects", "Docs", "HR", "Payroll"],
    summary:
      "Dated project milestones and weekly status updates, canonical ProseMirror contentJson storage for Docs, cycle-safe HR org charts, and AES-256-GCM encrypted payroll bank details with audited reveal.",
  },
  {
    title: "OpenAPI 3.1, PWA & /platform Operator Console",
    status: "Shipped",
    modules: ["Administration", "Platform"],
    summary:
      "Bearer-authenticated REST OpenAPI spec (/api/v1/openapi.json), installable PWA manifest and mobile bottom navigation, and /platform tenant directory, feature flags, email suppression, and support queue.",
  },
  {
    title: "All 14 Module Pages & Flat Per-Module Pricing",
    status: "Shipped",
    modules: ["Pricing", "Modules"],
    summary:
      "Dedicated /modules/[slug] pages with live walkthrough recordings, interactive module previews, and flat per-workspace modular pricing ($0 base, capped at $89/mo).",
  },
  {
    title: "Flagship Core Polish",
    status: "In Progress",
    modules: ["Tasks", "Docs", "Chat"],
    summary:
      "Cursor pagination for large task, project, and ticket lists; nested Docs wiki trees with backlinks and inline comments; single-mount Chat threads with optimistic updates; and a slide-over Task inspector with keyboard shortcuts.",
  },
  {
    title: "Collaboration, Service Desks & Zero Lock-In Export",
    status: "Planned",
    modules: ["Files", "Calendar", "Whiteboards", "Tickets"],
    summary:
      "Nested Drive folders with file versioning and expiring share links, Calendar free/busy overlays and private .ics feeds, Whiteboards mind-map mode and workshop timers, domain-verified external shared inboxes, and 1-click full workspace ZIP export.",
  },
];

const FILTERS: Array<"All" | RoadmapStatus> = [
  "All",
  "Shipped",
  "In Progress",
  "Planned",
];

function statusVariant(status: RoadmapStatus) {
  switch (status) {
    case "Shipped":
      return "success" as const;
    case "In Progress":
      return "signal" as const;
    case "Planned":
      return "warning" as const;
  }
}

export function RoadmapPage() {
  const [filter, setFilter] = useState<"All" | RoadmapStatus>("All");

  const counts = useMemo(
    () => ({
      All: ITEMS.length,
      Shipped: ITEMS.filter((i) => i.status === "Shipped").length,
      "In Progress": ITEMS.filter((i) => i.status === "In Progress").length,
      Planned: ITEMS.filter((i) => i.status === "Planned").length,
    }),
    [],
  );

  const visible = useMemo(
    () => (filter === "All" ? ITEMS : ITEMS.filter((i) => i.status === filter)),
    [filter],
  );

  return (
    <SiteShell activeRoute="roadmap">
      <SitePageHero
        title="Product roadmap"
        lead="Capabilities already shipped in Kyren, work currently in progress, and upcoming milestones. Planned work has no committed release date."
        bottom={
          <Tabs
            value={filter}
            onValueChange={(v) => setFilter(v as "All" | RoadmapStatus)}
          >
            <TabsList className="h-auto flex-wrap rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1">
              {FILTERS.map((item) => (
                <TabsTrigger
                  key={item}
                  value={item}
                  className="gap-1.5 text-xs"
                >
                  <span>{item}</span>
                  <span className="k-mono opacity-70">{counts[item]}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      <SiteSection tone="band" borderBottom={false}>
        <div className="space-y-4">
          {visible.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6"
              style={{ boxShadow: "var(--shadow)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="k-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                  {item.title}
                </h2>
                <Badge variant={statusVariant(item.status)} className="k-mono">
                  {item.status}
                </Badge>
              </div>
              <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[var(--ink2)] sm:text-base">
                {item.summary}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {item.modules.map((mod) => (
                  <Badge key={mod} variant="outline" className="k-mono">
                    {mod}
                  </Badge>
                ))}
              </div>
            </article>
          ))}
        </div>
      </SiteSection>
    </SiteShell>
  );
}
