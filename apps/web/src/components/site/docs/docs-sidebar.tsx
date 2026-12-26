"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search, Video, X } from "lucide-react";
import { DOC_GROUPS, getPagesByGroup } from "./registry";
import type { DocGroupId } from "./types";

function SidebarContent({
  activeSlug,
  onOpenSearch,
  onNavigate,
}: {
  activeSlug?: string;
  onOpenSearch: () => void;
  onNavigate?: () => void;
}) {
  const activeRef = useRef<HTMLAnchorElement>(null);
  const [collapsed, setCollapsed] = useState<Record<DocGroupId, boolean>>({
    "getting-started": false,
    modules: false,
    platform: false,
    developers: false,
  });

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeSlug]);

  const toggleGroup = (id: DocGroupId) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onOpenSearch}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--tile)] px-3 py-2 text-left text-xs text-[var(--ink2)] transition-colors hover:border-[var(--ink3)] hover:text-[var(--ink)]"
      >
        <span className="flex items-center gap-2">
          <Search className="size-3.5 text-[var(--ink3)]" aria-hidden="true" />
          Search docs…
        </span>
        <kbd className="k-mono rounded border border-[var(--line)] bg-[var(--tile2)] px-1.5 py-0.5 text-[10px] text-[var(--ink3)]">
          ⌘K
        </kbd>
      </button>

      <nav aria-label="Documentation navigation" className="space-y-4">
        {DOC_GROUPS.map((group) => {
          const pages = getPagesByGroup(group.id);
          const isCollapsed = collapsed[group.id];

          return (
            <div key={group.id}>
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={!isCollapsed}
                className="flex w-full items-center justify-between py-1 text-left text-xs font-semibold tracking-wide text-[var(--ink3)] uppercase hover:text-[var(--ink)]"
              >
                <span className="flex items-center gap-2">
                  <span>{group.title}</span>
                  <span className="k-mono rounded-full bg-[var(--tile2)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink3)]">
                    {pages.length}
                  </span>
                </span>
                <ChevronDown
                  className={`size-3.5 transition-transform ${
                    isCollapsed ? "-rotate-90" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {!isCollapsed ? (
                <ul className="mt-1.5 space-y-0.5 border-l border-[var(--line)] pl-2.5">
                  {pages.map((page) => {
                    const active = page.slug === activeSlug;
                    return (
                      <li key={page.slug}>
                        <Link
                          ref={active ? activeRef : undefined}
                          href={`/documentation/${page.slug}`}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] no-underline transition-colors ${
                            active
                              ? "-ml-[11px] rounded-l-none border-l-2 border-[var(--accent)] bg-[var(--accent-soft)] pl-[19px] font-semibold text-[var(--ink)]"
                              : "text-[var(--ink2)] hover:bg-[var(--tile)] hover:text-[var(--ink)]"
                          }`}
                        >
                          <span className="truncate">
                            {page.shortTitle ?? page.title}
                          </span>
                          {page.video ? (
                            <Video
                              className="size-3 shrink-0 text-[var(--ink3)]"
                              aria-label="Includes walkthrough video"
                            />
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
      </nav>
    </div>
  );
}

export function DocsSidebar({
  activeSlug,
  onOpenSearch,
  mobileOpen,
  onCloseMobile,
}: {
  activeSlug?: string;
  onOpenSearch: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <>
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
          <SidebarContent activeSlug={activeSlug} onOpenSearch={onOpenSearch} />
        </div>
      </aside>

      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Documentation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-ink/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-r border-[var(--line)] bg-[var(--bg)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--line)] pb-3">
              <span className="k-display text-sm font-semibold text-[var(--ink)]">
                Documentation
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close documentation menu"
                className="rounded-md p-1 text-[var(--ink2)] hover:bg-[var(--tile)]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <SidebarContent
                activeSlug={activeSlug}
                onOpenSearch={() => {
                  onCloseMobile();
                  onOpenSearch();
                }}
                onNavigate={onCloseMobile}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
