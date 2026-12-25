"use client";

import Link from "next/link";
import { Button } from "@kyren/ui/shadcn/button";
import { Menu, Monitor, Moon, Sun, X } from "lucide-react";
import { SiteContainer } from "./site-layout";
import type { ThemeMode } from "./site-shell";

const NAV_ITEMS = [
  { href: "/modules", label: "Modules", key: "modules" },
  { href: "/documentation", label: "Docs", key: "docs" },
  { href: "/pricing", label: "Pricing", key: "pricing" },
  { href: "/security", label: "Security", key: "security" },
  { href: "/changelog", label: "Changelog", key: "changelog" },
  { href: "/roadmap", label: "Roadmap", key: "roadmap" },
  { href: "/about", label: "About", key: "about" },
] as const;

export function KyrenMark() {
  return (
    <span className="inline-flex items-center gap-2.5 text-[var(--ink)]">
      <span
        aria-hidden="true"
        className="flex size-6 items-center justify-center rounded-md bg-[var(--ink)] text-[var(--bg)]"
      >
        <svg width="14" height="14" viewBox="0 0 32 32" fill="none">
          <path
            d="M9 7.5v17M23.5 7.5 9 17l14.5 7.5"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9" cy="7.5" r="3.1" fill="var(--accent)" />
          <circle cx="23.5" cy="24.5" r="3.1" fill="var(--accent)" />
        </svg>
      </span>
      <span className="k-display text-[17px] font-bold tracking-[-0.03em]">
        Kyren
      </span>
    </span>
  );
}

export function ThemeSwitcher({
  mode,
  onChooseMode,
}: {
  mode: ThemeMode;
  onChooseMode: (next: ThemeMode) => void;
}) {
  const options: Array<{ value: ThemeMode; label: string; Icon: typeof Sun }> =
    [
      { value: "light", label: "Light theme", Icon: Sun },
      { value: "dark", label: "Dark theme", Icon: Moon },
      { value: "system", label: "System theme", Icon: Monitor },
    ];

  return (
    <div
      role="group"
      aria-label="Theme"
      className="inline-flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--tile)] p-0.5"
    >
      {options.map(({ value, label, Icon }) => {
        const active = mode === value;
        return (
          <Button
            key={value}
            type="button"
            variant="custom"
            size="icon-xs"
            aria-label={label}
            aria-pressed={active}
            onClick={() => onChooseMode(value)}
            className={`inline-flex size-7 items-center justify-center rounded-full transition-colors ${
              active
                ? "bg-[var(--ink)] text-[var(--bg)]"
                : "text-[var(--ink3)] hover:text-[var(--ink)]"
            }`}
          >
            <Icon className="size-3.5" aria-hidden="true" />
          </Button>
        );
      })}
    </div>
  );
}

export function SiteHeader({
  activeRoute,
  signedIn,
  menuOpen,
  onToggleMenu,
  mode,
  onChooseMode,
}: {
  activeRoute?: string;
  signedIn: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  mode: ThemeMode;
  onChooseMode: (next: ThemeMode) => void;
}) {
  return (
    <header className="k-no-print sticky top-0 z-50 border-b border-[var(--line)] bg-[var(--nav-bg)] backdrop-blur-md">
      <SiteContainer className="flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link href="/" className="shrink-0 no-underline">
            <KyrenMark />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeRoute === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`text-sm no-underline transition-colors ${
                    active
                      ? "font-medium text-[var(--ink)]"
                      : "text-[var(--ink2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 lg:flex">
          <ThemeSwitcher mode={mode} onChooseMode={onChooseMode} />
          {!signedIn ? (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/auth/sign-in">Sign in</Link>
            </Button>
          ) : null}
          <Button
            variant="custom"
            size="default"
            asChild
            className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-4 text-sm font-medium text-[var(--btn-ink)] no-underline hover:opacity-90"
          >
            <Link href={signedIn ? "/dashboard" : "/auth/sign-up"}>
              {signedIn ? "Open Kyren" : "Start free workspace"}
            </Link>
          </Button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onToggleMenu}
          aria-expanded={menuOpen}
          aria-controls="site-mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="lg:hidden"
        >
          {menuOpen ? (
            <X className="size-4" aria-hidden="true" />
          ) : (
            <Menu className="size-4" aria-hidden="true" />
          )}
        </Button>
      </SiteContainer>
    </header>
  );
}
