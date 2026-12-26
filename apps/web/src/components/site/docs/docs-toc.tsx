"use client";

import { useEffect, useState } from "react";
import { ArrowUp, ChevronDown, List } from "lucide-react";
import type { DocSection } from "./types";

function useActiveSection(sections: DocSection[]) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? "");

  useEffect(() => {
    setActiveId(sections[0]?.id ?? "");
    if (sections.length === 0) return;

    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: 0 },
    );

    for (const el of elements) observer.observe(el);

    const onScroll = () => {
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 48;
      if (nearBottom && sections.length > 0) {
        setActiveId(sections[sections.length - 1]!.id);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [sections]);

  return activeId;
}

export function DocsToc({ sections }: { sections: DocSection[] }) {
  const activeId = useActiveSection(sections);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 360);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (sections.length === 0) return null;

  const activeIdx = Math.max(
    0,
    sections.findIndex((s) => s.id === activeId),
  );

  return (
    <aside className="hidden xl:block">
      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pl-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold tracking-wide text-[var(--ink3)] uppercase">
            On this page
          </div>
          <span className="k-mono text-[11px] text-[var(--ink3)]">
            {activeIdx + 1}/{sections.length}
          </span>
        </div>

        <ul className="mt-3 space-y-1.5 border-l border-[var(--line)] pl-3">
          {sections.map((section) => {
            const active = activeId === section.id;
            return (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className={`block py-0.5 text-xs leading-snug no-underline transition-colors ${
                    active
                      ? "-ml-[13px] border-l-2 border-[var(--accent)] pl-[11px] font-semibold text-[var(--accent)]"
                      : "text-[var(--ink2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {section.title}
                </a>
              </li>
            );
          })}
        </ul>

        {showTop ? (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--tile)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink2)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--ink)]"
          >
            <ArrowUp className="size-3" aria-hidden="true" />
            Back to top
          </button>
        ) : null}
      </div>
    </aside>
  );
}

export function DocsMobileToc({ sections }: { sections: DocSection[] }) {
  const [open, setOpen] = useState(false);

  if (sections.length === 0) return null;

  return (
    <div className="relative xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--tile)] px-2.5 text-xs font-medium text-[var(--ink2)] hover:text-[var(--ink)]"
      >
        <List className="size-3.5" aria-hidden="true" />
        On this page
        <ChevronDown
          className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2 shadow-lg"
          style={{ boxShadow: "var(--frame-shadow)" }}
        >
          <ul className="max-h-72 space-y-0.5 overflow-y-auto">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-2.5 py-1.5 text-xs text-[var(--ink2)] no-underline hover:bg-[var(--tile)] hover:text-[var(--ink)]"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
