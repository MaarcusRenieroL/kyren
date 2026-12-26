"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { moduleRegistry } from "@kyren/modules";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import {
  ArrowRight,
  BookOpen,
  Code2,
  PlayCircle,
  Search,
  Sparkles,
} from "lucide-react";
import { SitePageHero, SiteSection } from "../shell/site-layout";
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

export function DocsHomePage() {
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
      closeLead="Start free with all 14 modules, or self-host on a single VM."
    >
      <DocsSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />

      <SitePageHero
        title="Kyren Documentation"
        lead="Everything you need to run your workspace, master all 14 modules with embedded walkthrough videos, enforce enterprise permissions, integrate the REST API, and self-host."
        top={
          <Badge variant="signal" className="k-mono">
            27 Guides · 14 Module Videos · API & Self-Hosting
          </Badge>
        }
        actions={
          <>
            <Button
              variant="custom"
              asChild
              className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-5 text-sm font-medium text-[var(--btn-ink)] no-underline hover:opacity-90"
            >
              <Link href="/documentation/getting-started/quick-start">
                Quick Start
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              variant="outline"
              asChild
              className="h-11 rounded-lg px-4 text-sm font-medium"
            >
              <Link href="/documentation/developers/rest-api">REST API</Link>
            </Button>
          </>
        }
        bottom={
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex w-full max-w-2xl items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--tile)] px-4 py-3 text-left text-sm text-[var(--ink2)] shadow-[var(--shadow)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--ink)]"
            >
              <span className="flex items-center gap-2.5">
                <Search
                  className="size-4 text-[var(--ink3)]"
                  aria-hidden="true"
                />
                Search documentation, modules, permissions, API, self-hosting…
              </span>
              <kbd className="k-mono rounded border border-[var(--line)] bg-[var(--tile2)] px-2 py-0.5 text-xs text-[var(--ink3)]">
                ⌘K
              </kbd>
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
        }
      />

      <SiteSection tone="band">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="k-display text-2xl font-bold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
              Getting Started
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink2)] sm:text-base">
              Create your organization, learn the multi-tenant model, and invite
              your team.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {gettingStartedPages.map((page) => (
            <Link
              key={page.slug}
              href={`/documentation/${page.slug}`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 no-underline transition-all hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)]"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                  {page.shortTitle ?? page.title}
                </div>
                <div className="mt-0.5 truncate text-xs text-[var(--ink2)]">
                  {page.summary}
                </div>
              </div>
              <ArrowRight
                className="size-4 shrink-0 text-[var(--ink3)] transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </SiteSection>

      <SiteSection tone="default">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="k-display text-2xl font-bold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
              All 14 modules — guides & walkthrough videos
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--ink2)] sm:text-base">
              Every module guide includes an embedded walkthrough video,
              interactive UI screens, permission matrices, and workflow steps.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div
              role="group"
              aria-label="Filter modules by group"
              className="flex flex-wrap gap-1.5"
            >
              {GROUP_FILTERS.map((filter) => {
                const active = groupFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setGroupFilter(filter)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                        : "border-[var(--line)] bg-[var(--tile)] text-[var(--ink2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {filter}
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
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--tile)] no-underline transition-all hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)]"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--line)] bg-[var(--tile2)]">
                  <Image
                    src={`/videos/modules/${page.moduleId}.poster.webp`}
                    alt={`${mod?.name ?? page.shortTitle} walkthrough preview`}
                    width={640}
                    height={360}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/20 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                  >
                    <span className="flex size-11 items-center justify-center rounded-full bg-ink/80 text-ink-inverse backdrop-blur-xs">
                      <PlayCircle className="size-5" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="k-mono absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-medium text-ink-inverse backdrop-blur-xs">
                    <PlayCircle className="size-3.5" aria-hidden="true" />
                    {page.video?.durationLabel ?? "Video + Guide"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="k-display text-base font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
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

                  <div className="mt-4 flex items-center justify-between text-xs text-[var(--ink3)]">
                    <span className="k-mono">
                      {page.atAGlance
                        ? `${page.atAGlance.routes.length} pages · ${page.readingMinutes} min`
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

      <SiteSection tone="band" borderBottom={false}>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--ink3)] uppercase">
              <BookOpen className="size-3.5" aria-hidden="true" />
              Platform & Security
            </div>
            <div className="mt-4 space-y-3">
              {platformPages.map((page) => (
                <Link
                  key={page.slug}
                  href={`/documentation/${page.slug}`}
                  className="group block rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 no-underline transition-all hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)]"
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
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--ink3)] uppercase">
              <Code2 className="size-3.5" aria-hidden="true" />
              Developers & Self-Hosting
            </div>
            <div className="mt-4 space-y-3">
              {developerPages.map((page) => (
                <Link
                  key={page.slug}
                  href={`/documentation/${page.slug}`}
                  className="group block rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 no-underline transition-all hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)]"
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
