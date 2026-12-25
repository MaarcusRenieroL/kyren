"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@kyren/ui/shadcn/badge";
import { ArrowRight, Search, X } from "lucide-react";
import { searchDocs } from "./registry";

export function DocsSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchDocs(query, 10), [query]);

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
    }
  }, [open]);

  if (!open) return null;

  const navigateToResult = (idx: number) => {
    const item = results[idx];
    if (!item) return;
    const hash = item.sectionId ? `#${item.sectionId}` : "";
    onOpenChange(false);
    router.push(`/documentation/${item.slug}${hash}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
      className="fixed inset-0 z-[100] flex items-start justify-center bg-ink/55 px-4 pt-20 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)] shadow-2xl">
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

        <div className="max-h-[60vh] overflow-y-auto p-2">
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
                            {item.title}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.groupTitle}
                          </Badge>
                          {item.sectionTitle ? (
                            <span className="k-mono text-[11px] text-[var(--accent)]">
                              # {item.sectionTitle}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[var(--ink2)]">
                          {item.snippet}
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
          <span>Use ↑ ↓ to navigate, Enter to open</span>
          <span className="k-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
