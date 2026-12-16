"use client";

import { useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleDotIcon,
  CircleIcon,
  FileTextIcon,
  LockIcon,
  MessageSquareIcon,
  MoonIcon,
  ServerIcon,
  ShieldCheckIcon,
  SunIcon,
  TerminalIcon,
} from "lucide-react";

import { listModules } from "@kyren/modules";
import { Logo, LogoMark } from "@kyren/ui/components/logo";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { cn } from "@kyren/ui/lib/utils";
import { paths } from "~/src/lib/paths";

type DemoTab = "tasks" | "docs" | "chat";

type DemoTask = {
  key: string;
  title: string;
  status: "todo" | "in_progress" | "done";
  priority: string;
};

const INITIAL_DEMO_TASKS: DemoTask[] = [
  {
    key: "KYR-104",
    title: "Add Redis Pub/Sub SSE stream for live workspace updates",
    status: "in_progress",
    priority: "High",
  },
  {
    key: "KYR-108",
    title: "Unify onboarding stepper with live workspace preview",
    status: "todo",
    priority: "Urgent",
  },
  {
    key: "KYR-97",
    title: "Ship GIN full-text search indexes across tasks and docs",
    status: "done",
    priority: "Normal",
  },
  {
    key: "KYR-112",
    title: "Configure internal IT & HR service desk approval rules",
    status: "todo",
    priority: "Normal",
  },
];

const CORE_IDS = new Set([
  "dashboard",
  "settings",
  "projects",
  "tasks",
  "docs",
  "chat",
]);

export function LandingPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<DemoTab>("tasks");
  const [demoTasks, setDemoTasks] = useState<DemoTask[]>(INITIAL_DEMO_TASKS);

  const allModules = listModules();
  const optionalModules = allModules.filter((m) => !CORE_IDS.has(m.id));
  const [enabledOptional, setEnabledOptional] = useState<Set<string>>(
    () => new Set(["files", "calendar", "tickets"]),
  );

  const toggleDemoTask = (key: string) => {
    const order: DemoTask["status"][] = ["todo", "in_progress", "done"];

    setDemoTasks((prev) =>
      prev.map((task) => {
        if (task.key !== key) return task;
        const next = order[(order.indexOf(task.status) + 1) % order.length]!;

        return { ...task, status: next };
      }),
    );
  };

  const toggleOptional = (id: string) => {
    setEnabledOptional((prev) => {
      const next = new Set(prev);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  };

  const previewSidebarModules = [
    ...allModules.filter((m) =>
      ["dashboard", "projects", "tasks", "docs", "chat"].includes(m.id),
    ),
    ...optionalModules.filter((m) => enabledOptional.has(m.id)),
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink antialiased">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href={paths.home()} aria-label="Kyren home" className="w-fit">
            <Logo />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm text-ink-2 md:flex"
          >
            <Link href="/modules" className="transition-colors hover:text-ink">
              Modules
            </Link>
            <Link href="/security" className="transition-colors hover:text-ink">
              Security
            </Link>
            <Link href="/pricing" className="transition-colors hover:text-ink">
              Pricing
            </Link>
            <Link href="/status" className="transition-colors hover:text-ink">
              Status
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Toggle color theme"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
              className="size-8 text-ink-2 hover:text-ink"
            >
              <SunIcon className="hidden size-4 dark:block" />
              <MoonIcon className="block size-4 dark:hidden" />
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={paths.auth.signIn()}>Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href={paths.auth.signUp()}>Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Section 1: Hero + Interactive Live Product Preview */}
        <section className="mx-auto max-w-6xl px-5 pt-14 pb-20 sm:px-8 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <Badge
              variant="secondary"
              className="mb-5 border border-hairline bg-surface font-mono text-[11px] font-medium text-ink-2"
            >
              Self-hosted · Modular Company OS
            </Badge>
            <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-6xl">
              One self-hosted workspace. Start small, turn on what you need.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">
              Begin with Projects, Tasks, Docs, and Chat. Enable Calendar,
              Whiteboards, Files, Service Desks, HR, and Payroll as your
              organization grows—all sharing one identity, one search, and one
              audit log.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="gap-2">
                <Link href={paths.auth.signUp()}>
                  Start free workspace
                  <ArrowRightIcon className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="gap-2">
                <Link href="/pricing">
                  <TerminalIcon className="size-4" />
                  Self-host with Docker
                </Link>
              </Button>
            </div>
          </div>

          {/* Interactive Preview Window */}
          <div className="mt-14 overflow-hidden rounded-xl border border-hairline bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-surface-2 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <LogoMark className="size-4 text-signal" />
                <span className="text-xs font-medium text-ink">
                  Acme Engineering
                </span>
                <span className="text-xs text-ink-3">/</span>
                <span className="font-mono text-[11px] text-ink-3">
                  Interactive preview
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Preview module"
                className="flex items-center gap-1 rounded-md border border-hairline bg-canvas p-0.5"
              >
                {(
                  [
                    { id: "tasks", label: "Tasks", icon: CheckCircle2Icon },
                    { id: "docs", label: "Docs", icon: FileTextIcon },
                    { id: "chat", label: "Chat", icon: MessageSquareIcon },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === id}
                    onClick={() => setActiveTab(id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                      activeTab === id
                        ? "bg-surface text-ink shadow-2xs"
                        : "text-ink-3 hover:text-ink",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {activeTab === "tasks" ? (
                <div className="space-y-2">
                  <div className="mb-3 flex items-center justify-between text-xs text-ink-3">
                    <span>Click any status icon to cycle task state</span>
                    <span className="font-mono">
                      {demoTasks.filter((t) => t.status === "done").length}/
                      {demoTasks.length} completed
                    </span>
                  </div>
                  <div className="divide-y divide-hairline rounded-lg border border-hairline bg-canvas">
                    {demoTasks.map((task) => (
                      <div
                        key={task.key}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleDemoTask(task.key)}
                            aria-label={`Toggle status for ${task.key}`}
                            className="shrink-0 text-ink-2 transition-colors hover:text-signal"
                          >
                            {task.status === "done" ? (
                              <CheckCircle2Icon className="size-4 text-success" />
                            ) : task.status === "in_progress" ? (
                              <CircleDotIcon className="size-4 text-signal" />
                            ) : (
                              <CircleIcon className="size-4 text-ink-3" />
                            )}
                          </button>
                          <span className="shrink-0 font-mono text-xs text-ink-3">
                            {task.key}
                          </span>
                          <span
                            className={cn(
                              "truncate font-medium",
                              task.status === "done"
                                ? "text-ink-3 line-through"
                                : "text-ink",
                            )}
                          >
                            {task.title}
                          </span>
                        </div>
                        <Badge
                          variant="secondary"
                          className="shrink-0 font-mono text-[11px]"
                        >
                          {task.priority}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {activeTab === "docs" ? (
                <div className="grid gap-6 md:grid-cols-[1fr_240px]">
                  <div className="space-y-3 rounded-lg border border-hairline bg-canvas p-5">
                    <div className="font-mono text-[11px] text-ink-3">
                      Docs / Architecture / Realtime Sync
                    </div>
                    <h3 className="text-lg font-semibold text-ink">
                      Realtime EventBus & SSE Spec
                    </h3>
                    <p className="text-sm leading-relaxed text-ink-2">
                      Every task mutation, chat message, and notification
                      publishes an org-scoped event through Redis Pub/Sub to
                      connected workspace tabs with automatic fallback.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge variant="secondary" className="font-mono text-xs">
                        Linked: KYR-104
                      </Badge>
                      <Badge variant="secondary" className="font-mono text-xs">
                        Linked: KYR-97
                      </Badge>
                    </div>
                  </div>
                  <div className="space-y-2 rounded-lg border border-hairline bg-canvas p-4 text-xs">
                    <div className="font-medium text-ink">Living Spec</div>
                    <div className="text-ink-3">
                      2 linked tasks · 50% complete
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full w-1/2 bg-signal" />
                    </div>
                  </div>
                </div>
              ) : null}

              {activeTab === "chat" ? (
                <div className="space-y-3 rounded-lg border border-hairline bg-canvas p-4">
                  <div className="flex items-center justify-between border-b border-hairline pb-2 text-xs">
                    <span className="font-medium text-ink"># engineering</span>
                    <span className="font-mono text-ink-3">
                      Live SSE connected
                    </span>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div>
                      <span className="font-medium text-ink">Priya</span>{" "}
                      <span className="font-mono text-[11px] text-ink-3">
                        09:42
                      </span>
                      <p className="mt-0.5 text-ink-2">
                        Shipped GIN search indexes on{" "}
                        <span className="rounded bg-surface-2 px-1 font-mono text-xs text-signal">
                          KYR-97
                        </span>
                        . Command palette latency is down to 18ms.
                      </p>
                    </div>
                    <div>
                      <span className="font-medium text-ink">Daniel</span>{" "}
                      <span className="font-mono text-[11px] text-ink-3">
                        09:44
                      </span>
                      <p className="mt-0.5 text-ink-2">
                        Nice — wiring the SSE invalidation hook into the board
                        now.
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Section 2: Modularity Switchboard */}
        <section className="border-t border-hairline bg-surface-2/40 py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                Every module your company needs, only when you turn it on.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-2 sm:text-base">
                New workspaces start focused with Projects, Tasks, Docs, and
                Chat. Toggle optional modules below to see how your sidebar
                adapts.
              </p>
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_280px]">
              <div className="grid gap-2.5 sm:grid-cols-2">
                {optionalModules.map((mod) => {
                  const active = enabledOptional.has(mod.id);

                  return (
                    <button
                      key={mod.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleOptional(mod.id)}
                      className={cn(
                        "flex items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors",
                        active
                          ? "border-signal/40 bg-surface"
                          : "border-hairline bg-canvas hover:bg-surface",
                      )}
                    >
                      <div>
                        <div className="text-sm font-medium text-ink">
                          {mod.name}
                        </div>
                        <div className="mt-1 text-xs leading-relaxed text-ink-3">
                          {mod.description}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border text-xs",
                          active
                            ? "border-signal bg-signal text-ink-inverse"
                            : "border-hairline bg-canvas",
                        )}
                      >
                        {active ? <CheckIcon className="size-3" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-hairline bg-surface p-4">
                <div className="mb-3 flex items-center gap-2 border-b border-hairline pb-2.5">
                  <LogoMark className="size-4 text-signal" />
                  <span className="text-xs font-semibold text-ink">
                    Live Sidebar Preview
                  </span>
                </div>
                <ul className="space-y-1 text-xs">
                  {previewSidebarModules.map((mod) => (
                    <li
                      key={mod.id}
                      className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-ink-2"
                    >
                      <span>{mod.name}</span>
                      {CORE_IDS.has(mod.id) ? (
                        <span className="font-mono text-[10px] text-ink-3">
                          core
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-signal">
                          on
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Flagship 3-Card Bento */}
        <section className="border-t border-hairline py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
              Built around the daily core.
            </h2>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {[
                {
                  title: "Projects & Tasks",
                  body: "Sprints, critical path DAGs, Gantt timelines, recurring tasks, and keyboard-first list & board views.",
                  href: "/modules/tasks",
                },
                {
                  title: "Docs & Living Specs",
                  body: "Nested team wiki, version history, comment threads, public shares, and bidirectional task linking.",
                  href: "/modules/docs",
                },
                {
                  title: "Chat & Discussions",
                  body: "Channels, DMs, threads, polls, scheduled messages, and embedded discussions on every task and doc.",
                  href: "/modules/chat",
                },
              ].map((card) => (
                <Link
                  key={card.title}
                  href={card.href}
                  className="group flex flex-col justify-between rounded-xl border border-hairline bg-surface p-6 transition-colors hover:border-hairline-strong"
                >
                  <div>
                    <h3 className="text-base font-semibold text-ink">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-2">
                      {card.body}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-signal">
                    Explore module
                    <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Architecture & Security */}
        <section className="border-t border-hairline bg-surface-2/40 py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
              Engineered for control, security, and self-hosting.
            </h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: ServerIcon,
                  title: "Docker + Postgres + Redis",
                  body: "Run on a single VM or container cluster with SSE real-time updates and full-text search.",
                },
                {
                  icon: LockIcon,
                  title: "Tri-Scoped RBAC",
                  body: "Organization, team, and project roles with per-person allow/deny overrides and IP allowlists.",
                },
                {
                  icon: ShieldCheckIcon,
                  title: "Immutable Audit & GDPR",
                  body: "Every mutation is transactionally audited, exportable to CSV, with legal holds and erasure.",
                },
                {
                  icon: TerminalIcon,
                  title: "Optional BYO-Key AI",
                  body: "Off by default. Connect your own API key or local model when your team wants AI workflows.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-hairline bg-surface p-5"
                >
                  <item.icon className="size-5 text-signal" />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-2">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 5: CTA + Unified Footer */}
        <section className="border-t border-hairline py-20 text-center">
          <div className="mx-auto max-w-2xl px-5 sm:px-8">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">
              Ready to run your company on one calm system?
            </h2>
            <p className="mt-3 text-sm text-ink-2 sm:text-base">
              Create a workspace in under a minute or deploy Kyren on your own
              infrastructure.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href={paths.auth.signUp()}>Create workspace</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/modules">Browse all 14 modules</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline bg-surface py-12">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:grid-cols-2 sm:px-8 md:grid-cols-4">
          <div className="space-y-3">
            <Logo />
            <p className="text-xs leading-relaxed text-ink-3">
              Self-hosted, modular work platform for teams who want one coherent
              system.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold text-ink">Modules</div>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-ink-2">
              {allModules.map((m) => (
                <li key={m.id}>
                  <Link href={`/modules/${m.id}`} className="hover:text-ink">
                    {m.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold text-ink">Company</div>
            <ul className="mt-3 space-y-1.5 text-xs text-ink-2">
              <li>
                <Link href="/about" className="hover:text-ink">
                  About
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-ink">
                  Security
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-ink">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/status" className="hover:text-ink">
                  Status
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold text-ink">Legal</div>
            <ul className="mt-3 space-y-1.5 text-xs text-ink-2">
              <li>
                <Link href="/privacy" className="hover:text-ink">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-ink">
                  Terms
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="hover:text-ink">
                  Cookies
                </Link>
              </li>
              <li>
                <Link href="/dpa" className="hover:text-ink">
                  DPA
                </Link>
              </li>
              <li>
                <Link href="/subprocessors" className="hover:text-ink">
                  Subprocessors
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
