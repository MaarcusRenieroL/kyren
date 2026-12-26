"use client";

import { useMemo, useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { moduleRegistry } from "@kyren/modules";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Cloud,
  Code2,
  PlayCircle,
  Search,
  Server,
  Sparkles,
  Webhook,
} from "lucide-react";
import { SiteContainer, SiteSection } from "../shell/site-layout";
import { SiteShell } from "../shell/site-shell";
import { DocsSearchDialog } from "./docs-search-dialog";
import { DOC_PAGES, getPagesByGroup } from "./registry";

const GROUP_FILTERS = [
  "All",
  "Core",
  "Work",
  "Knowledge",
  "Talk",
  "Company",
] as const;

const GROUP_BADGE_TONE: Record<string, string> = {
  Core: "border-[var(--accent-border)] bg-[var(--sky)] text-[var(--accent)]",
  Work: "border-[var(--green)]/30 bg-[var(--mint)] text-[var(--green)]",
  Knowledge: "border-[var(--amber)]/30 bg-[var(--peach)] text-[var(--amber)]",
  Talk: "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]",
  Company: "border-[var(--rose)]/30 bg-[var(--rosep)] text-[var(--rose)]",
};

const QUICK_START_MODES = [
  {
    mode: "Mode 01 · Cloud",
    title: "Launch a Cloud Workspace",
    desc: "Create an organization, enable modules, and invite members in 60 seconds.",
    href: "/documentation/getting-started/quick-start",
    cta: "5-min Quick Start",
    Icon: Cloud,
  },
  {
    mode: "Mode 02 · Self-Hosted",
    title: "Deploy 1-VM Docker Stack",
    desc: "Run Postgres, Kyren Web, Cron, and S3 backups inside your own VPC.",
    href: "/documentation/developers/self-hosting",
    cta: "Docker Compose Guide",
    Icon: Server,
  },
  {
    mode: "Mode 03 · API & Events",
    title: "Integrate REST API & Webhooks",
    desc: "Authenticate with scoped API keys and verify HMAC-SHA256 webhook payloads.",
    href: "/documentation/developers/rest-api",
    cta: "API Reference",
    Icon: Webhook,
  },
] as const;

function handlePointerGlow(e: PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

export function DocsHomePage() {
  const reduced = useReducedMotion();
  const [searchOpen, setSearchOpen] = useState(false);
  const [groupFilter, setGroupFilter] =
    useState<(typeof GROUP_FILTERS)[number]>("All");

  const modulePages = getPagesByGroup("modules");
  const platformPages = getPagesByGroup("platform");
  const developerPages = getPagesByGroup("developers");
  const gettingStartedPages = getPagesByGroup("getting-started");

  const filteredModules = modulePages.filter((page) =>
    groupFilter === "All" ? true : page.badge === groupFilter,
  );

  const recentlyUpdated = useMemo(
    () =>
      [...DOC_PAGES]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 3),
    [],
  );

  return (
    <SiteShell
      activeRoute="docs"
      closeTitle="Ready to launch your workspace?"
      closeLead="Start free with Core + 3 modules, or self-host all 14 modules on a single VM."
    >
      <DocsSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />

      {/* Atmospheric Perfect-Docs Hero */}
      <section className="relative overflow-hidden border-b border-[var(--line)] bg-[var(--bg)] py-14 sm:py-18">
        <div
          aria-hidden="true"
          className="k-spotlight pointer-events-none absolute inset-x-0 top-0 h-[440px]"
        />
        <div
          aria-hidden="true"
          className="k-grid-bg pointer-events-none absolute inset-0 opacity-65"
        />

        <SiteContainer className="relative">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--tile)] px-3 py-1 text-xs text-[var(--ink2)]">
                <span
                  aria-hidden="true"
                  className="k-live-dot size-1.5 bg-[var(--accent)] text-[var(--accent)]"
                />
                <span className="k-mono">
                  27 Guides · 14 Module Videos · REST API &amp; Self-Hosting
                </span>
              </div>

              <h1 className="k-display mt-4 text-4xl font-bold tracking-[-0.04em] text-[var(--ink)] sm:text-5xl">
                Kyren Documentation
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--ink2)] sm:text-lg">
                Quick starts for every deployment mode, concepts taught in
                learning-graph order, walkthrough videos for all 14 modules, and
                hand-checked API &amp; permission references.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Button
                variant="custom"
                asChild
                className="group inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-5 text-sm font-medium text-[var(--btn-ink)] no-underline transition-all duration-150 hover:opacity-90 active:scale-[0.98]"
              >
                <Link href="/documentation/getting-started/quick-start">
                  Quick Start
                  <ArrowRight
                    className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-11 rounded-lg px-4 text-sm font-medium"
              >
                <Link href="/documentation/developers/rest-api">REST API</Link>
              </Button>
            </div>
          </div>

          {/* Command Search Trigger + Recently Updated */}
          <div className="mt-8 space-y-4">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="k-bento-card flex w-full max-w-2xl items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm text-[var(--ink2)] hover:text-[var(--ink)]"
            >
              <span className="flex items-center gap-2.5">
                <Search
                  className="size-4 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>
                  Search docs, modules, custom roles, REST API, self-hosting…
                </span>
              </span>
              <span className="flex items-center gap-1">
                <kbd className="k-mono rounded border border-[var(--line)] bg-[var(--tile2)] px-2 py-0.5 text-xs text-[var(--ink3)]">
                  ⌘K
                </kbd>
                <kbd className="k-mono hidden rounded border border-[var(--line)] bg-[var(--tile2)] px-1.5 py-0.5 text-xs text-[var(--ink3)] sm:inline-block">
                  /
                </kbd>
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink3)]">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--ink2)]">
                <Sparkles
                  className="size-3.5 text-[var(--accent)]"
                  aria-hidden="true"
                />
                Recently updated:
              </span>
              {recentlyUpdated.map((page) => (
                <Link
                  key={page.slug}
                  href={`/documentation/${page.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--tile)] px-2.5 py-0.5 text-xs text-[var(--ink2)] no-underline transition-colors hover:border-[var(--accent-border)] hover:text-[var(--ink)]"
                >
                  <span>{page.shortTitle ?? page.title}</span>
                  <span className="k-mono text-[10px] text-[var(--ink3)]">
                    {page.updatedAt}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Perfect-Docs: 3 Quick Starts by Mode of Use */}
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {QUICK_START_MODES.map(({ mode, title, desc, href, cta, Icon }) => (
              <Link
                key={href}
                href={href}
                onPointerMove={handlePointerGlow}
                className="group k-bento-card k-cursor-glow flex flex-col justify-between rounded-2xl p-5 no-underline hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="k-mono text-[11px] font-medium text-[var(--accent)] uppercase">
                      {mode}
                    </span>
                    <span className="flex size-7 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--tile2)] text-[var(--ink2)] transition-colors group-hover:border-[var(--accent-border)] group-hover:text-[var(--accent)]">
                      <Icon className="size-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <h2 className="k-display mt-3 text-base font-bold tracking-[-0.02em] text-[var(--ink)]">
                    {title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink2)]">
                    {desc}
                  </p>
                </div>

                <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                  <span>{cta}</span>
                  <ArrowRight
                    className="size-3.5 transition-transform duration-150 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        </SiteContainer>
      </section>

      {/* Learn Path: Concepts in Learning-Graph Order */}
      <SiteSection tone="band">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="k-mono text-xs font-medium tracking-wider text-[var(--accent)] uppercase">
              Learn · Concept Path
            </div>
            <h2 className="k-display mt-1.5 text-2xl font-bold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
              Getting Started
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink2)] sm:text-base">
              Follow the foundational concepts in order: workspace setup,
              multi-tenant permissions, and team onboarding.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {gettingStartedPages.map((page, idx) => (
            <Link
              key={page.slug}
              href={`/documentation/${page.slug}`}
              onPointerMove={handlePointerGlow}
              className="group k-bento-card k-cursor-glow flex flex-col justify-between rounded-xl p-4 no-underline hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="k-mono inline-flex size-6 items-center justify-center rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent)]">
                    0{idx + 1}
                  </span>
                  <span className="k-mono text-[11px] text-[var(--ink3)]">
                    {page.readingMinutes} min read
                  </span>
                </div>
                <div className="mt-3 text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                  {page.shortTitle ?? page.title}
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink2)]">
                  {page.summary}
                </p>
              </div>
              <div className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                <span>Read concept</span>
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      </SiteSection>

      {/* All 14 Modules — Guides & Walkthrough Videos */}
      <SiteSection tone="default">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="k-mono text-xs font-medium tracking-wider text-[var(--accent)] uppercase">
              Guides &amp; Video Walkthroughs
            </div>
            <h2 className="k-display mt-1.5 text-2xl font-bold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
              All 14 modules — guides &amp; walkthrough videos
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--ink2)] sm:text-base">
              Every module guide includes an embedded walkthrough video,
              interactive UI screens, route reference tables, and permission
              matrices.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div
              role="group"
              aria-label="Filter modules by group"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--tile)] p-1"
            >
              {GROUP_FILTERS.map((filter) => {
                const active = groupFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setGroupFilter(filter)}
                    className={`relative rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "text-[var(--ink)]"
                        : "text-[var(--ink2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="docs-module-filter-pill"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 400, damping: 32 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg border border-[var(--line)] bg-[var(--tile2)]"
                      />
                    ) : null}
                    <span className="relative z-10">{filter}</span>
                  </button>
                );
              })}
            </div>
            <span className="k-mono text-[11px] text-[var(--ink3)]">
              Showing {filteredModules.length} of {modulePages.length} modules
            </span>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredModules.map((page) => {
            const mod = moduleRegistry.find((m) => m.id === page.moduleId);
            const badgeTone =
              (page.badge && GROUP_BADGE_TONE[page.badge]) || "";
            return (
              <Link
                key={page.slug}
                href={`/documentation/${page.slug}`}
                onPointerMove={handlePointerGlow}
                className="group k-bento-card k-cursor-glow flex flex-col overflow-hidden rounded-2xl no-underline hover:-translate-y-0.5"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--line)] bg-[var(--tile2)]">
                  <Image
                    src={`/videos/modules/${page.moduleId}.poster.webp`}
                    alt={`${mod?.name ?? page.shortTitle} walkthrough preview`}
                    width={640}
                    height={400}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center bg-scrim opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                  >
                    <span className="flex size-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--nav-bg)] text-[var(--ink)] backdrop-blur-md">
                      <PlayCircle className="size-5" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="k-mono absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--nav-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] backdrop-blur-md">
                    <PlayCircle
                      className="size-3.5 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    {page.video?.durationLabel ?? "Video + Guide"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="k-display text-base font-bold text-[var(--ink)] group-hover:text-[var(--accent)]">
                        {mod?.name ?? page.shortTitle}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[11px] ${badgeTone}`}
                      >
                        {page.badge}
                      </Badge>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--ink2)]">
                      {page.atAGlance?.tldr ?? page.summary}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--line2)] pt-3 text-xs text-[var(--ink3)]">
                    <span className="k-mono">
                      {page.atAGlance
                        ? `${page.atAGlance.routes.length} routes · ${page.readingMinutes} min`
                        : `${page.readingMinutes} min read`}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--accent)]">
                      Read docs
                      <ArrowRight
                        className="size-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </SiteSection>

      {/* Reference: Platform & Security + Developers & Self-Hosting */}
      <SiteSection tone="band" borderBottom={false}>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <div className="k-mono flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--accent)] uppercase">
              <BookOpen className="size-3.5" aria-hidden="true" />
              Platform &amp; Security Reference
            </div>
            <div className="mt-4 space-y-3">
              {platformPages.map((page) => (
                <Link
                  key={page.slug}
                  href={`/documentation/${page.slug}`}
                  onPointerMove={handlePointerGlow}
                  className="group k-bento-card k-cursor-glow block rounded-xl p-4 no-underline hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                      {page.shortTitle ?? page.title}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="k-mono text-[11px] text-[var(--ink3)]">
                        {page.readingMinutes} min
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {page.badge}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink2)]">
                    {page.summary}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          <div>
            <div className="k-mono flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--accent)] uppercase">
              <Code2 className="size-3.5" aria-hidden="true" />
              Developers &amp; Self-Hosting Reference
            </div>
            <div className="mt-4 space-y-3">
              {developerPages.map((page) => (
                <Link
                  key={page.slug}
                  href={`/documentation/${page.slug}`}
                  onPointerMove={handlePointerGlow}
                  className="group k-bento-card k-cursor-glow block rounded-xl p-4 no-underline hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                      {page.shortTitle ?? page.title}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="k-mono text-[11px] text-[var(--ink3)]">
                        {page.readingMinutes} min
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {page.badge}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink2)]">
                    {page.summary}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </SiteSection>
    </SiteShell>
  );
}
