"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@kyren/ui/shadcn/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@kyren/ui/shadcn/breadcrumb";
import { Button } from "@kyren/ui/shadcn/button";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Hash,
  Link2,
  Menu,
  Search,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { SiteShell } from "../shell/site-shell";
import { DocsBlocks } from "./docs-blocks";
import { DocsMediaStage } from "./docs-media-stage";
import { DocsSearchDialog } from "./docs-search-dialog";
import { DocsSidebar } from "./docs-sidebar";
import { DocsToc } from "./docs-toc";
import { getDocGroup, getDocNeighbors, getDocPage } from "./registry";

export function DocsArticlePage({ slug }: { slug: string }) {
  const page = getDocPage(slug);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"yes" | "no" | null>(null);

  if (!page) return null;

  const group = getDocGroup(page.group);
  const { prev, next } = getDocNeighbors(page.slug);

  const copyAnchor = (id?: string) => {
    const url = id
      ? `${window.location.origin}/documentation/${page.slug}#${id}`
      : `${window.location.origin}/documentation/${page.slug}`;
    void navigator.clipboard?.writeText(url).then(() => {
      const key = id ?? "__page__";
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    });
  };

  return (
    <SiteShell activeRoute="docs" showClose={false}>
      <DocsSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />

      <div className="border-b border-[var(--line)] bg-[var(--bg)] lg:hidden">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3 px-5 py-2.5 sm:px-8">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileNavOpen(true)}
            className="gap-2"
          >
            <Menu className="size-4" aria-hidden="true" />
            Docs menu
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSearchOpen(true)}
            className="gap-2"
          >
            <Search className="size-3.5" aria-hidden="true" />
            Search
          </Button>
        </div>
      </div>

      <div className="bg-[var(--bg)] py-10 sm:py-14">
        <div className="mx-auto grid max-w-[1360px] gap-10 px-5 sm:px-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:px-10 xl:grid-cols-[260px_minmax(0,1fr)_220px]">
          <DocsSidebar
            activeSlug={page.slug}
            onOpenSearch={() => setSearchOpen(true)}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
          />

          <article className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Breadcrumb>
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                      <Link href="/documentation">Docs</Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <span className="text-[var(--ink2)]">
                      {group?.title ?? page.group}
                    </span>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>
                      {page.shortTitle ?? page.title}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>

              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => copyAnchor()}
                className="gap-1.5 text-xs text-[var(--ink2)]"
              >
                {copiedId === "__page__" ? (
                  <>
                    <Check
                      className="size-3.5 text-[var(--green)]"
                      aria-hidden="true"
                    />
                    Copied link
                  </>
                ) : (
                  <>
                    <Link2 className="size-3.5" aria-hidden="true" />
                    Copy link
                  </>
                )}
              </Button>
            </div>

            <header className="mt-5 border-b border-[var(--line)] pb-7">
              <div className="flex flex-wrap items-center gap-2">
                {page.badge ? (
                  <Badge variant="outline">{page.badge}</Badge>
                ) : null}
                <span className="k-mono inline-flex items-center gap-1 text-xs text-[var(--ink3)]">
                  <Clock className="size-3" aria-hidden="true" />
                  {page.readingMinutes} min read
                </span>
                <span className="k-mono text-xs text-[var(--ink3)]">
                  · Updated {page.updatedAt}
                </span>
              </div>

              <h1 className="k-display mt-3 text-3xl font-bold tracking-[-0.04em] text-[var(--ink)] sm:text-4xl">
                {page.title}
              </h1>

              <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--ink2)] sm:text-lg">
                {page.summary}
              </p>

              {page.moduleId ? (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/modules/${page.moduleId}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] no-underline hover:underline"
                  >
                    View {page.shortTitle ?? page.title} product overview
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}
            </header>

            {page.atAGlance ? (
              <section
                aria-label="Summary at a glance"
                className="my-7 rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="k-display text-base font-bold tracking-[-0.02em] text-[var(--ink)]">
                    Summary — At a Glance
                  </h2>
                  <span className="k-mono text-xs text-[var(--ink3)]">
                    {page.atAGlance.routes.length}{" "}
                    {page.atAGlance.routes.length === 1 ? "route" : "routes"}{" "}
                    covered
                  </span>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-[var(--ink2)]">
                  {page.atAGlance.tldr}
                </p>

                <div className="mt-4 grid gap-4 border-t border-[var(--line)] pt-4 sm:grid-cols-2">
                  <div>
                    <div className="text-[11px] font-semibold tracking-wide text-[var(--ink3)] uppercase">
                      Who uses it
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink2)]">
                      {page.atAGlance.audience}
                    </p>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold tracking-wide text-[var(--ink3)] uppercase">
                      Key outcome
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink2)]">
                      {page.atAGlance.outcome}
                    </p>
                  </div>
                </div>

                {page.atAGlance.routes.length > 0 ? (
                  <div className="mt-4 border-t border-[var(--line)] pt-4">
                    <div className="text-[11px] font-semibold tracking-wide text-[var(--ink3)] uppercase">
                      Pages & routes covered
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {page.atAGlance.routes.map((r) => (
                        <span
                          key={r.path}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-xs"
                        >
                          <code className="k-mono text-[11px] text-[var(--accent)]">
                            {r.path}
                          </code>
                          <span className="text-[var(--ink2)]">
                            · {r.label}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {page.atAGlance.keyActions.length > 0 ? (
                  <div className="mt-4 border-t border-[var(--line)] pt-4">
                    <div className="text-[11px] font-semibold tracking-wide text-[var(--ink3)] uppercase">
                      Core actions
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {page.atAGlance.keyActions.map((act) => (
                        <Badge
                          key={act}
                          variant="outline"
                          className="bg-[var(--bg)] text-[11px] font-normal text-[var(--ink2)]"
                        >
                          {act}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}

            {page.video ? <DocsMediaStage video={page.video} /> : null}

            <div className="mt-8 space-y-12">
              {page.sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24"
                >
                  <div className="group flex items-center gap-2">
                    <h2 className="k-display text-2xl font-bold tracking-[-0.03em] text-[var(--ink)]">
                      {section.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyAnchor(section.id)}
                      aria-label={`Copy link to ${section.title}`}
                      className="rounded p-1 text-[var(--ink3)] opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--tile)] hover:text-[var(--ink)]"
                    >
                      {copiedId === section.id ? (
                        <Check
                          className="size-4 text-[var(--green)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Hash className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {section.summary ? (
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink2)]">
                      {section.summary}
                    </p>
                  ) : null}

                  <div className="mt-4">
                    <DocsBlocks blocks={section.blocks} />
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--tile)] px-5 py-4">
              <div className="text-sm font-medium text-[var(--ink)]">
                Was this page helpful?
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={feedback === "yes" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFeedback("yes")}
                  className="gap-1.5"
                >
                  <ThumbsUp className="size-3.5" aria-hidden="true" />
                  Yes
                </Button>
                <Button
                  type="button"
                  variant={feedback === "no" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFeedback("no")}
                  className="gap-1.5"
                >
                  <ThumbsDown className="size-3.5" aria-hidden="true" />
                  No
                </Button>
              </div>
            </div>

            <nav
              aria-label="Previous and next pages"
              className="mt-8 grid gap-4 border-t border-[var(--line)] pt-8 sm:grid-cols-2"
            >
              {prev ? (
                <Link
                  href={`/documentation/${prev.slug}`}
                  className="group rounded-xl border border-[var(--line)] bg-[var(--tile)] p-4 no-underline transition-colors hover:border-[var(--accent-border)]"
                >
                  <div className="flex items-center gap-1.5 text-xs text-[var(--ink3)]">
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    Previous
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                    {prev.shortTitle ?? prev.title}
                  </div>
                </Link>
              ) : (
                <div />
              )}

              {next ? (
                <Link
                  href={`/documentation/${next.slug}`}
                  className="group rounded-xl border border-[var(--line)] bg-[var(--tile)] p-4 text-right no-underline transition-colors hover:border-[var(--accent-border)]"
                >
                  <div className="flex items-center justify-end gap-1.5 text-xs text-[var(--ink3)]">
                    Next
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)]">
                    {next.shortTitle ?? next.title}
                  </div>
                </Link>
              ) : null}
            </nav>
          </article>

          <DocsToc sections={page.sections} />
        </div>
      </div>
    </SiteShell>
  );
}
