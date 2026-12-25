"use client";

import Link from "next/link";
import { Button } from "@kyren/ui/shadcn/button";
import { ThemeSwitcher } from "./site-header";
import type { ThemeMode } from "./site-shell";

const MOBILE_LINKS = [
  { href: "/modules", label: "Modules", key: "modules" },
  { href: "/documentation", label: "Docs", key: "docs" },
  { href: "/pricing", label: "Pricing", key: "pricing" },
  { href: "/security", label: "Security", key: "security" },
  { href: "/changelog", label: "Changelog", key: "changelog" },
  { href: "/roadmap", label: "Roadmap", key: "roadmap" },
  { href: "/about", label: "About & Contact", key: "about" },
  { href: "/dpa", label: "DPA & Legal", key: "legal" },
  { href: "/status", label: "System Status", key: "status" },
];

export function SiteMobileMenu({
  open,
  onClose,
  activeRoute,
  signedIn,
  mode,
  onChooseMode,
}: {
  open: boolean;
  onClose: () => void;
  activeRoute?: string;
  signedIn: boolean;
  mode: ThemeMode;
  onChooseMode: (next: ThemeMode) => void;
}) {
  if (!open) return null;

  return (
    <div
      id="site-mobile-menu"
      className="k-no-print fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto border-t border-[var(--line)] bg-[var(--bg)] px-5 py-6 lg:hidden"
    >
      <nav aria-label="Mobile" className="flex flex-col gap-1">
        {MOBILE_LINKS.map((item) => {
          const active = activeRoute === item.key;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`flex min-h-11 items-center rounded-lg px-3 text-base no-underline transition-colors ${
                active
                  ? "bg-[var(--tile)] font-medium text-[var(--ink)]"
                  : "text-[var(--ink2)] hover:bg-[var(--tile)] hover:text-[var(--ink)]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 flex flex-col gap-3 border-t border-[var(--line)] pt-6">
        <div className="flex items-center justify-between">
          <span className="text-sm text-[var(--ink2)]">Appearance</span>
          <ThemeSwitcher mode={mode} onChooseMode={onChooseMode} />
        </div>

        <Button
          variant="custom"
          asChild
          className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] text-sm font-medium text-[var(--btn-ink)] no-underline"
        >
          <Link
            href={signedIn ? "/dashboard" : "/auth/sign-up"}
            onClick={onClose}
          >
            {signedIn ? "Open Kyren" : "Start free workspace"}
          </Link>
        </Button>

        {!signedIn ? (
          <Button variant="outline" asChild className="h-11 w-full rounded-lg">
            <Link href="/auth/sign-in" onClick={onClose}>
              Sign in
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
