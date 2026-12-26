"use client";

import Link from "next/link";
import { KyrenMark, ThemeSwitcher } from "./site-header";
import { SiteContainer } from "./site-layout";
import type { ThemeMode } from "./site-shell";

const COLUMNS = [
  {
    heading: "Product",
    links: [
      { href: "/modules", label: "All 14 modules" },
      { href: "/documentation", label: "Documentation" },
      { href: "/pricing", label: "Pricing" },
      { href: "/changelog", label: "Changelog" },
      { href: "/roadmap", label: "Roadmap" },
    ],
  },
  {
    heading: "Trust & Security",
    links: [
      { href: "/security", label: "Security center" },
      { href: "/status", label: "System status" },
      { href: "/dpa", label: "Data processing agreement" },
      { href: "/subprocessors", label: "Subprocessors" },
    ],
  },
  {
    heading: "Company & Legal",
    links: [
      { href: "/about", label: "About & contact" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/cookies", label: "Cookie policy" },
    ],
  },
] as const;

export function SiteFooter({
  mode,
  onChooseMode,
}: {
  mode: ThemeMode;
  onChooseMode: (next: ThemeMode) => void;
}) {
  return (
    <footer className="k-no-print border-t border-[var(--line)] bg-[var(--bg)] py-14 sm:py-16">
      <SiteContainer>
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="flex flex-col justify-between gap-6">
            <div>
              <Link href="/" className="inline-block no-underline">
                <KyrenMark />
              </Link>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--ink2)]">
                Fourteen integrated modules for projects, tasks, docs, chat,
                tickets, HR, and payroll — under one workspace permission model.
              </p>
              <Link
                href="/status"
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--tile)] px-3 py-1 text-xs text-[var(--ink2)] no-underline transition-colors hover:border-[var(--accent-border)] hover:text-[var(--ink)]"
              >
                <span
                  aria-hidden="true"
                  className="k-live-dot size-2 bg-[var(--green)] text-[var(--green)]"
                />
                All systems operational
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <ThemeSwitcher mode={mode} onChooseMode={onChooseMode} />
            </div>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.heading}>
              <h3 className="k-mono text-xs font-semibold tracking-wide text-[var(--ink3)] uppercase">
                {col.heading}
              </h3>
              <ul className="mt-4 flex flex-col gap-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-[var(--ink2)] no-underline transition-colors hover:text-[var(--ink)]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-[var(--line)] pt-6 text-xs text-[var(--ink3)] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Kyren. All rights reserved.</p>
          <p className="k-mono">14 modules · $0/seat · Cloud or self-hosted</p>
        </div>
      </SiteContainer>
    </footer>
  );
}
