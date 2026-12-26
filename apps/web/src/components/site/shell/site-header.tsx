"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@kyren/ui/shadcn/button";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import {
  ArrowRight,
  Calendar,
  CheckSquare,
  FileText,
  Folder,
  HardDrive,
  Layers,
  LifeBuoy,
  Mail,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  PenTool,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { SiteContainer } from "./site-layout";
import type { ThemeMode } from "./site-shell";

const MODULE_COLUMNS = [
  {
    heading: "Work",
    items: [
      { href: "/modules/projects", label: "Projects", Icon: Folder },
      { href: "/modules/tasks", label: "Tasks", Icon: CheckSquare },
      { href: "/modules/calendar", label: "Calendar", Icon: Calendar },
    ],
  },
  {
    heading: "Knowledge",
    items: [
      { href: "/modules/docs", label: "Docs", Icon: FileText },
      { href: "/modules/files", label: "Files", Icon: HardDrive },
      { href: "/modules/whiteboards", label: "Whiteboards", Icon: PenTool },
    ],
  },
  {
    heading: "Talk",
    items: [
      { href: "/modules/chat", label: "Chat", Icon: MessageSquare },
      { href: "/modules/mail", label: "Messages", Icon: Mail },
      { href: "/modules/tickets", label: "Tickets", Icon: LifeBuoy },
    ],
  },
  {
    heading: "Company",
    items: [
      { href: "/modules/hr", label: "HR", Icon: Users },
      { href: "/modules/payroll", label: "Payroll", Icon: Wallet },
      { href: "/modules/admin", label: "Admin", Icon: ShieldCheck },
    ],
  },
] as const;

const NAV_ITEMS = [
  { href: "/modules", label: "Modules", key: "modules" },
  { href: "/documentation", label: "Docs", key: "docs" },
  { href: "/pricing", label: "Pricing", key: "pricing" },
  { href: "/security", label: "Security", key: "security" },
  { href: "/changelog", label: "Changelog", key: "changelog" },
  { href: "/roadmap", label: "Roadmap", key: "roadmap" },
] as const;

export function KyrenMark() {
  return (
    <span className="group inline-flex items-center gap-2.5 text-[var(--ink)]">
      <span
        aria-hidden="true"
        className="flex size-7 items-center justify-center rounded-lg bg-[var(--ink)] text-[var(--bg)] transition-transform duration-200 group-hover:scale-105"
      >
        <svg width="15" height="15" viewBox="0 0 32 32" fill="none">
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
  const pillId = useId();
  const reduced = useReducedMotion();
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
            className={`relative inline-flex size-7 items-center justify-center rounded-full transition-colors ${
              active
                ? "text-[var(--bg)]"
                : "text-[var(--ink3)] hover:text-[var(--ink)]"
            }`}
          >
            {active ? (
              <motion.span
                layoutId={`theme-pill-${pillId}`}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 32 }
                }
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[var(--ink)]"
              />
            ) : null}
            <Icon className="relative z-10 size-3.5" aria-hidden="true" />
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
  const reduced = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    restDelta: 0.001,
  });

  const [scrolled, setScrolled] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [modulesOpen, setModulesOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 16);
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModulesOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openModules = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setModulesOpen(true);
  };

  const scheduleCloseModules = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setModulesOpen(false), 140);
  };

  return (
    <header
      className={`k-no-print sticky top-0 z-50 border-b border-[var(--line)] transition-[background-color,box-shadow,backdrop-filter] duration-200 ${
        scrolled
          ? "bg-[var(--nav-bg)] backdrop-blur-xl"
          : "bg-[var(--bg)]/95 backdrop-blur-md"
      }`}
      style={scrolled ? { boxShadow: "var(--shadow)" } : undefined}
    >
      <SiteContainer className="flex h-14 items-center justify-between gap-4">
        <Link href="/" className="shrink-0 no-underline">
          <KyrenMark />
        </Link>

        {/* Sleek Linear/Raycast top nav */}
        <div
          className="relative hidden lg:block"
          onMouseLeave={() => {
            setHoveredNav(null);
            scheduleCloseModules();
          }}
        >
          <nav
            aria-label="Primary"
            className="inline-flex items-center gap-0.5"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeRoute === item.key;
              const showPill =
                hoveredNav === item.key || (!hoveredNav && active);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onMouseEnter={() => {
                    setHoveredNav(item.key);
                    if (item.key === "modules") {
                      openModules();
                    } else {
                      setModulesOpen(false);
                    }
                  }}
                  onClick={() => setModulesOpen(false)}
                  className={`relative rounded-lg px-3 py-1.5 text-[13px] no-underline transition-colors ${
                    active || hoveredNav === item.key
                      ? "font-medium text-[var(--ink)]"
                      : "text-[var(--ink2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {showPill ? (
                    <motion.span
                      layoutId="site-nav-pill"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 32 }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[var(--tile2)]"
                    />
                  ) : null}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Modules 4-column quick-jump popover */}
          <AnimatePresence>
            {modulesOpen ? (
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 6, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? undefined : { opacity: 0, y: 4, scale: 0.985 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onMouseEnter={openModules}
                onMouseLeave={scheduleCloseModules}
                className="absolute top-full left-1/2 mt-2.5 w-[560px] -translate-x-1/2 rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-4"
                style={{ boxShadow: "var(--frame-shadow)" }}
              >
                <div className="grid grid-cols-4 gap-3">
                  {MODULE_COLUMNS.map((col) => (
                    <div key={col.heading}>
                      <div className="k-mono mb-2 px-2 text-[10px] font-medium tracking-wider text-[var(--ink3)] uppercase">
                        {col.heading}
                      </div>
                      <div className="space-y-0.5">
                        {col.items.map(({ href, label, Icon }) => (
                          <Link
                            key={href}
                            href={href}
                            onClick={() => setModulesOpen(false)}
                            className="group flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--ink2)] no-underline transition-colors hover:bg-[var(--tile2)] hover:text-[var(--ink)]"
                          >
                            <Icon
                              className="size-3.5 shrink-0 text-[var(--ink3)] transition-colors group-hover:text-[var(--accent)]"
                              aria-hidden="true"
                            />
                            <span>{label}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--line2)] pt-3">
                  <span className="text-xs text-[var(--ink3)]">
                    Dashboard & Settings included free in every workspace.
                  </span>
                  <Link
                    href="/modules"
                    onClick={() => setModulesOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[var(--accent)] no-underline transition-colors hover:bg-[var(--accent-soft)]"
                  >
                    <Layers className="size-3.5" aria-hidden="true" />
                    All 14 modules
                    <ArrowRight className="size-3" aria-hidden="true" />
                  </Link>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Right rail */}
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
            className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-4 text-sm font-medium text-[var(--btn-ink)] no-underline transition-all duration-150 hover:opacity-90 active:scale-[0.98]"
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

      {/* Ultra-subtle scroll progress hairline */}
      {!reduced ? (
        <motion.div
          aria-hidden="true"
          style={{ scaleX, transformOrigin: "0% 50%" }}
          className="pointer-events-none absolute right-0 bottom-0 left-0 h-px bg-[var(--accent)] opacity-50"
        />
      ) : null}
    </header>
  );
}
