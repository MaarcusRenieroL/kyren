"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@kyren/ui/shadcn/badge";
import { ArrowRight, Clock, Search, X } from "lucide-react";
import { searchDocs } from "./registry";
import type { DocGroupId } from "./types";

const RECENT_STORAGE_KEY = "kyren-docs-recent-searches";
const MAX_RECENT = 5;

const SEARCH_GROUPS: Array<{ id: "all" | DocGroupId; label: string }> = [
  { id: "all", label: "All" },
  { id: "getting-started", label: "Getting Started" },
  { id: "modules", label: "Modules" },
  { id: "platform", label: "Platform" },
  { id: "developers", label: "Developers" },
];

function highlightMatches(text: string, query: string) {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (terms.length === 0) return text;

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);

  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="rounded bg-[var(--accent-soft)] px-0.5 font-medium text-[var(--accent)]"
      >
        {part}
      </mark>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    ),
  );
}

export function DocsSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<"all" | DocGroupId>("all");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const raw = searchDocs(query, 26);
    const filtered =
      groupFilter === "all" ? raw : raw.filter((r) => r.group === groupFilter);
    return filtered.slice(0, 10);
  }, [query, groupFilter]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(RECENT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setRecent(
            parsed
              .filter((v): v is string => typeof v === "string")
              .slice(0, MAX_RECENT),
          );
        }
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (
        e.key === "/" &&
        !open &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        onOpenChange(true);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    } else {
      setQuery("");
      setGroupFilter("all");
    }
  }, [open]);

  if (!open) return null;

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    const next = [clean, ...recent.filter((r) => r !== clean)].slice(
      0,
      MAX_RECENT,
    );
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const clearRecent = () => {
    setRecent([]);
    try {
      window.localStorage.removeItem(RECENT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const navigateToResult = (idx: number) => {
    const item = results[idx];
    if (!item) return;
    saveRecent(query);
    const hash = item.sectionId ? `#${item.sectionId}` : "";
    onOpenChange(false);
    router.push(`/documentation/${item.slug}${hash}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
      className="fixed inset-0 z-[100] flex items-start justify-center bg-ink/55 px-4 pt-16 backdrop-blur-xs sm:pt-20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)] shadow-2xl"
        style={{ boxShadow: "var(--frame-shadow)" }}
      >
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3">
          <Search
            className="size-4 shrink-0 text-[var(--ink3)]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  Math.min(prev + 1, Math.max(results.length - 1, 0)),
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.max(prev - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                navigateToResult(selectedIndex);
              }
            }}
            placeholder="Search guides, modules, permissions, API, self-hosting..."
            aria-label="Search documentation"
            className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink3)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close search"
            className="rounded-md p-1 text-[var(--ink3)] hover:bg-[var(--tile)] hover:text-[var(--ink)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--line)] bg-[var(--tile)] px-4 py-2">
          {SEARCH_GROUPS.map((g) => {
            const active = groupFilter === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setGroupFilter(g.id);
                  setSelectedIndex(0);
                }}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                    : "border-[var(--line)] bg-[var(--bg)] text-[var(--ink2)] hover:text-[var(--ink)]"
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>

        {!query.trim() && recent.length > 0 ? (
          <div className="border-b border-[var(--line)] bg-[var(--bg)] px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink3)]">
                <Clock className="size-3" aria-hidden="true" />
                Recent searches
              </span>
              <button
                type="button"
                onClick={clearRecent}
                className="text-[11px] text-[var(--ink3)] hover:text-[var(--ink)]"
              >
                Clear
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {recent.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    setSelectedIndex(0);
                  }}
                  className="rounded-lg border border-[var(--line)] bg-[var(--tile)] px-2.5 py-1 text-xs text-[var(--ink2)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--ink)]"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[var(--ink3)]">
              No documentation pages matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item, idx) => {
                const active = idx === selectedIndex;
                return (
                  <li key={`${item.slug}-${item.sectionId ?? "top"}`}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => navigateToResult(idx)}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                        active ? "bg-[var(--tile2)]" : "hover:bg-[var(--tile)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--ink)]">
                            {highlightMatches(item.title, query)}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.groupTitle}
                          </Badge>
                          {item.sectionTitle ? (
                            <span className="k-mono text-[11px] text-[var(--accent)]">
                              # {highlightMatches(item.sectionTitle, query)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[var(--ink2)]">
                          {highlightMatches(item.snippet, query)}
                        </p>
                      </div>
                      <ArrowRight
                        className="mt-1 size-3.5 shrink-0 text-[var(--ink3)]"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--line)] bg-[var(--tile)] px-4 py-2 text-[11px] text-[var(--ink3)]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="k-mono rounded border border-[var(--line)] bg-[var(--bg)] px-1 py-0.5 text-[10px]">
                ↑↓
              </kbd>{" "}
              navigate
            </span>
            <span>
              <kbd className="k-mono rounded border border-[var(--line)] bg-[var(--bg)] px-1 py-0.5 text-[10px]">
                ↵
              </kbd>{" "}
              open
            </span>
          </div>
          <span className="k-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
