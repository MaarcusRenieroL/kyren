"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { moduleRegistry } from "@kyren/modules";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Switch } from "@kyren/ui/shadcn/switch";
import {
  animate,
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  Copy,
  FileText,
  Folder,
  HardDrive,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  Mail,
  MessageSquare,
  Pause,
  PenTool,
  Play,
  Plus,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Terminal,
  Users,
  Wallet,
} from "lucide-react";
import { SiteSection } from "../site/shell/site-layout";
import { SiteShell } from "../site/shell/site-shell";
import { AUDIT } from "../site/site-data/site-data-security";
import { MODULE_MONTHLY_RATES, dollars } from "../site/workspace-pricing";
import { GROUPS } from "./landing-groups";

/* ─── Pointer Spotlight Helper (Zero Re-renders) ─── */
function handlePointerGlow(e: PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

/* ─── Scroll-Illuminated Manifesto Phrase (Always opacity: 1) ─── */
function ManifestoPhrase({
  text,
  accent,
  progress,
  range,
  reduced,
}: {
  text: string;
  accent?: boolean;
  progress: MotionValue<number>;
  range: [number, number];
  reduced: boolean | null;
}) {
  const color = useTransform(
    progress,
    range,
    accent ? ["var(--ink3)", "var(--accent)"] : ["var(--ink3)", "var(--ink)"],
  );

  if (reduced) {
    return (
      <span className={accent ? "text-[var(--accent)]" : "text-[var(--ink)]"}>
        {text}{" "}
      </span>
    );
  }

  return <motion.span style={{ color }}>{text} </motion.span>;
}

const MANIFESTO_SEGMENTS: Array<{ text: string; accent?: boolean }> = [
  { text: "Most teams stitch together seven SaaS tools," },
  { text: "pay per seat seven times," },
  { text: "and pray webhook syncs never drop permissions." },
  {
    text: "Kyren runs all fourteen modules on one Postgres database,",
    accent: true,
  },
  { text: "one search index, one permission engine," },
  { text: "and one tamper-evident audit log.", accent: true },
];

/* ─── Hero 3-Pane Workspace Views ─── */
const HERO_VIEWS = [
  {
    id: "tasks",
    label: "Tasks & Focus",
    route: "tasks",
    Icon: CheckSquare,
    inspectorTitle: "NW-18 · Linked Context",
    inspectorScope: "Allowed · Engineering (Team role)",
  },
  {
    id: "docs",
    label: "Spec Docs",
    route: "docs/session-spec",
    Icon: FileText,
    inspectorTitle: "Spec · Backlinks (3)",
    inspectorScope: "Allowed · Shared with Growth",
  },
  {
    id: "chat",
    label: "Team Chat",
    route: "chat/engineering",
    Icon: MessageSquare,
    inspectorTitle: "#engineering · 18 members",
    inspectorScope: "Allowed · Org Member baseline",
  },
  {
    id: "tickets",
    label: "Support SLA",
    route: "tickets/SUP-412",
    Icon: LifeBuoy,
    inspectorTitle: "SUP-412 · Escalation Graph",
    inspectorScope: "Allowed · Support Lead (Custom)",
  },
  {
    id: "payroll",
    label: "HR & Payroll",
    route: "payroll/oct-2026",
    Icon: Wallet,
    inspectorTitle: "Vault · AES-256-GCM",
    inspectorScope: "Restricted · Explicit Deny on Guests",
  },
] as const;

type HeroViewId = (typeof HERO_VIEWS)[number]["id"];

const HERO_INITIAL_TASKS = [
  {
    key: "NW-18",
    title: "Audit session cookie rotation & SameSite flags",
    owner: "Mira O.",
    tag: "Focusing",
    tone: "text-[var(--accent)]",
    done: false,
  },
  {
    key: "NW-19",
    title: "Verify SAML assertion clock skew tolerance",
    owner: "Tomás R.",
    tag: "In progress",
    tone: "text-[var(--accent)]",
    done: false,
  },
  {
    key: "NW-21",
    title: "Publish Q4 self-hosted Docker upgrade guide",
    owner: "Priya S.",
    tag: "Review",
    tone: "text-[var(--amber)]",
    done: false,
  },
  {
    key: "NW-14",
    title: "Revoke legacy per-tool webhook signing keys",
    owner: "Jonas L.",
    tag: "Done",
    tone: "text-[var(--green)]",
    done: true,
  },
];

/* ─── Switchboard Data ─── */
const SWITCHBOARD_MODULES = [
  { id: "projects", name: "Projects", group: "Work", rate: 7, Icon: Folder },
  { id: "tasks", name: "Tasks", group: "Work", rate: 7, Icon: CheckSquare },
  { id: "docs", name: "Docs", group: "Knowledge", rate: 7, Icon: FileText },
  { id: "chat", name: "Chat", group: "Talk", rate: 7, Icon: MessageSquare },
  {
    id: "files",
    name: "Files",
    group: "Knowledge",
    rate: 5,
    Icon: HardDrive,
  },
  { id: "calendar", name: "Calendar", group: "Work", rate: 5, Icon: Calendar },
  {
    id: "whiteboards",
    name: "Whiteboards",
    group: "Knowledge",
    rate: 5,
    Icon: PenTool,
  },
  { id: "tickets", name: "Tickets", group: "Talk", rate: 12, Icon: LifeBuoy },
  { id: "hr", name: "HR", group: "Company", rate: 15, Icon: Users },
  { id: "payroll", name: "Payroll", group: "Company", rate: 19, Icon: Wallet },
] as const;

type PresetId = "starter" | "product" | "full";

const PRESETS: Array<{
  id: PresetId;
  label: string;
  enabled: Record<string, boolean>;
}> = [
  {
    id: "starter",
    label: "Starter · 5",
    enabled: {
      projects: true,
      tasks: true,
      docs: true,
      chat: false,
      files: false,
      calendar: false,
      whiteboards: false,
      tickets: false,
      hr: false,
      payroll: false,
    },
  },
  {
    id: "product",
    label: "Product Team · 8",
    enabled: {
      projects: true,
      tasks: true,
      docs: true,
      chat: true,
      files: true,
      calendar: false,
      whiteboards: false,
      tickets: true,
      hr: false,
      payroll: false,
    },
  },
  {
    id: "full",
    label: "Full Suite · 12",
    enabled: {
      projects: true,
      tasks: true,
      docs: true,
      chat: true,
      files: true,
      calendar: true,
      whiteboards: true,
      tickets: true,
      hr: true,
      payroll: true,
    },
  },
];

/* ─── Connected Work Flow Data ─── */
const CONNECTED_ITEMS = [
  {
    id: "project",
    label: "Project",
    title: "Northwind Web (NW)",
    meta: "Visibility: Engineering team",
    Icon: Folder,
    pathD: "M 118 46 C 175 46, 175 110, 226 110",
    dotY: 46,
  },
  {
    id: "doc",
    label: "Spec doc",
    title: "Session handling specification",
    meta: "Updated 14m ago · Linked to NW-18",
    Icon: FileText,
    pathD: "M 118 88 C 175 88, 175 110, 226 110",
    dotY: 88,
  },
  {
    id: "chat",
    label: "Thread",
    title: "#engineering · Cookie rotation note",
    meta: "4 replies · Mira Okafor",
    Icon: MessageSquare,
    pathD: "M 118 130 C 175 130, 175 110, 226 110",
    dotY: 130,
  },
  {
    id: "ticket",
    label: "Support ticket",
    title: "SUP-412 · Custom domain redirect",
    meta: "SLA: 2h remaining · High",
    Icon: LifeBuoy,
    pathD: "M 118 172 C 175 172, 175 110, 226 110",
    dotY: 172,
  },
] as const;

/* ─── Catalog Data ─── */
const GROUP_LABELS = [
  "All",
  "Core",
  "Work",
  "Knowledge",
  "Talk",
  "Company",
] as const;

const MODULE_ICONS: Record<string, typeof Folder> = {
  dashboard: LayoutDashboard,
  settings: Settings,
  projects: Folder,
  tasks: CheckSquare,
  docs: FileText,
  files: HardDrive,
  whiteboards: PenTool,
  chat: MessageSquare,
  mail: Mail,
  calendar: Calendar,
  tickets: LifeBuoy,
  hr: Users,
  payroll: Wallet,
  admin: ShieldCheck,
};

/* ─── Custom Roles Everywhere Data ─── */
type RoleScope = "Organization" | "Team" | "Project";
type PermLevel = 0 | 1 | 2 | 3 | 4;

interface RoleDefinition {
  id: string;
  name: string;
  kind: "Built-in" | "Custom";
  description: string;
  permissions: PermLevel[];
}

const ROLE_SCOPES: RoleScope[] = ["Organization", "Team", "Project"];

const PERM_ROWS = [
  { mod: "Projects", action: "view & manage" },
  { mod: "Tasks", action: "create & assign" },
  { mod: "Docs", action: "edit & share outside org" },
  { mod: "Tickets", action: "triage & close SLAs" },
  { mod: "Teams", action: "manage members" },
  { mod: "Roles", action: "create custom roles" },
  { mod: "Payroll", action: "approve pay runs" },
] as const;

const INITIAL_ROLES: RoleDefinition[] = [
  {
    id: "owner",
    name: "Owner",
    kind: "Built-in",
    description:
      "Full control across organization, billing, modules, and custom roles.",
    permissions: [2, 2, 2, 2, 2, 2, 2],
  },
  {
    id: "admin",
    name: "Admin",
    kind: "Built-in",
    description:
      "Manages members, teams, custom roles, and reads the workspace audit log.",
    permissions: [2, 2, 2, 2, 2, 2, 0],
  },
  {
    id: "member",
    name: "Member",
    kind: "Built-in",
    description:
      "Creates and edits work inside the teams and projects they belong to.",
    permissions: [2, 2, 1, 1, 0, 0, 0],
  },
  {
    id: "support-lead",
    name: "Support Lead",
    kind: "Custom",
    description:
      "Custom role scoped to Customer Support: full ticket triage, shared docs, explicit deny on payroll.",
    permissions: [3, 2, 3, 2, 1, 0, 4],
  },
];

const PERM_META: Record<
  PermLevel,
  { text: string; tone: string; pill: string }
> = {
  2: {
    text: "Full",
    tone: "text-[var(--green)]",
    pill: "bg-[var(--mint)] border-[var(--green)]/30",
  },
  1: {
    text: "Own",
    tone: "text-[var(--accent)]",
    pill: "bg-[var(--accent-soft)] border-[var(--accent-border)]",
  },
  3: {
    text: "Shared",
    tone: "text-[var(--amber)]",
    pill: "bg-[var(--peach)] border-[var(--amber)]/30",
  },
  4: {
    text: "Deny",
    tone: "text-[var(--rose)]",
    pill: "bg-[var(--rosep)] border-[var(--rose)]/30",
  },
  0: {
    text: "None",
    tone: "text-[var(--ink3)]",
    pill: "bg-[var(--tile2)] border-[var(--line)]",
  },
};

const CYCLE_ORDER: PermLevel[] = [2, 1, 3, 4, 0];

const SCOPE_NOTE: Record<RoleScope, string> = {
  Organization: "Baseline role evaluated across all 14 modules.",
  Team: "Overrides org baseline for members inside a specific team.",
  Project: "Tightens or grants access per project; explicit Deny always wins.",
};

const DOCKER_SNIPPET =
  "curl -fsSL https://kyren.app/self-host.sh | sh && docker compose up -d";

export function LandingPage() {
  const reduced = useReducedMotion();

  /* ── Scroll-Driven Hooks ── */
  const heroFrameRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroFrameRef,
    offset: ["start 0.95", "center 0.48"],
  });
  const heroSmooth = useSpring(heroScroll, { stiffness: 150, damping: 24 });
  const heroRotateX = useTransform(heroSmooth, [0, 1], [10, 0]);
  const heroScale = useTransform(heroSmooth, [0, 1], [0.94, 1]);
  const heroY = useTransform(heroSmooth, [0, 1], [28, 0]);

  const manifestoRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: manifestoScroll } = useScroll({
    target: manifestoRef,
    offset: ["start 0.85", "end 0.45"],
  });

  const bentoTopRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: bentoTopScroll } = useScroll({
    target: bentoTopRef,
    offset: ["start 0.92", "center 0.52"],
  });
  const bentoTopSmooth = useSpring(bentoTopScroll, {
    stiffness: 150,
    damping: 24,
  });
  const bentoLeftX = useTransform(bentoTopSmooth, [0, 1], [-28, 0]);
  const bentoRightX = useTransform(bentoTopSmooth, [0, 1], [28, 0]);
  const bentoTopScale = useTransform(bentoTopSmooth, [0, 1], [0.96, 1]);
  const flowPathLength = useTransform(bentoTopSmooth, [0, 0.85], [0.05, 1]);

  const bentoBottomRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: bentoBottomScroll } = useScroll({
    target: bentoBottomRef,
    offset: ["start 0.92", "center 0.5"],
  });
  const bentoBottomSmooth = useSpring(bentoBottomScroll, {
    stiffness: 150,
    damping: 24,
  });
  const bentoBottomLeftX = useTransform(bentoBottomSmooth, [0, 1], [-28, 0]);
  const bentoBottomRightX = useTransform(bentoBottomSmooth, [0, 1], [28, 0]);
  const bentoBottomScale = useTransform(bentoBottomSmooth, [0, 1], [0.96, 1]);
  const auditScaleY = useTransform(bentoBottomSmooth, [0, 1], [0.08, 1]);

  /* ── 1. Hero 3-Pane Workspace State ── */
  const [heroView, setHeroView] = useState<HeroViewId>("tasks");
  const [timerOn, setTimerOn] = useState(true);
  const [seconds, setSeconds] = useState(1 * 3600 + 24 * 60 + 36);
  const [heroTasks, setHeroTasks] = useState(HERO_INITIAL_TASKS);
  const activeHeroMeta =
    HERO_VIEWS.find((v) => v.id === heroView) ?? HERO_VIEWS[0];

  useEffect(() => {
    if (!timerOn) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerOn]);

  const formattedHeroTimer = useMemo(() => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
  }, [seconds]);

  const toggleHeroTask = (key: string) => {
    setHeroTasks((prev) =>
      prev.map((t) =>
        t.key === key
          ? {
              ...t,
              done: !t.done,
              tag: !t.done ? "Done" : "In progress",
              tone: !t.done ? "text-[var(--green)]" : "text-[var(--accent)]",
            }
          : t,
      ),
    );
  };

  /* ── 2. Switchboard State ── */
  const [activePreset, setActivePreset] = useState<PresetId | "custom">(
    "product",
  );
  const [enabledMods, setEnabledMods] = useState<Record<string, boolean>>(
    () => ({ ...PRESETS[1]!.enabled }),
  );
  const activeSwitchList = SWITCHBOARD_MODULES.filter((m) => enabledMods[m.id]);
  const switchMonthly = Math.min(
    89,
    activeSwitchList.reduce((acc, m) => acc + m.rate, 0),
  );
  const [displayPrice, setDisplayPrice] = useState(switchMonthly);

  useEffect(() => {
    if (reduced) {
      setDisplayPrice(switchMonthly);
      return;
    }
    const controls = animate(displayPrice, switchMonthly, {
      duration: 0.35,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (latest) => setDisplayPrice(Math.round(latest)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [switchMonthly, reduced]);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setActivePreset(preset.id);
    setEnabledMods({ ...preset.enabled });
  };

  const toggleModule = (id: string, nextVal?: boolean) => {
    setActivePreset("custom");
    setEnabledMods((prev) => ({
      ...prev,
      [id]: nextVal !== undefined ? nextVal : !prev[id],
    }));
  };

  /* ── 3. Connected Graph & Self-Host State ── */
  const [activeConnection, setActiveConnection] = useState<string>("project");
  const [autoFlow, setAutoFlow] = useState(true);
  const [copiedDocker, setCopiedDocker] = useState(false);

  useEffect(() => {
    if (!autoFlow || reduced) return;
    const id = setInterval(() => {
      setActiveConnection((prev) => {
        const idx = CONNECTED_ITEMS.findIndex((i) => i.id === prev);
        const next = CONNECTED_ITEMS[(idx + 1) % CONNECTED_ITEMS.length];
        return next ? next.id : "project";
      });
    }, 3200);
    return () => clearInterval(id);
  }, [autoFlow, reduced]);

  const handleSelectConnection = (id: string) => {
    setAutoFlow(false);
    setActiveConnection(id);
  };

  const activeConnectedItem =
    CONNECTED_ITEMS.find((i) => i.id === activeConnection) ??
    CONNECTED_ITEMS[0];

  const copyDocker = () => {
    void navigator.clipboard?.writeText(DOCKER_SNIPPET).then(() => {
      setCopiedDocker(true);
      setTimeout(() => setCopiedDocker(false), 1800);
    });
  };

  /* ── 4. Custom Roles State ── */
  const [roleScope, setRoleScope] = useState<RoleScope>("Organization");
  const [roles, setRoles] = useState<RoleDefinition[]>(INITIAL_ROLES);
  const [activeRoleId, setActiveRoleId] = useState<string>("support-lead");
  const [creatingRole, setCreatingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");

  const activeRole = roles.find((r) => r.id === activeRoleId) ?? roles[0]!;

  const handleCreateCustomRole = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRoleName.trim();
    if (!trimmed) return;
    const id = `custom-${Date.now()}`;
    const created: RoleDefinition = {
      id,
      name: trimmed,
      kind: "Custom",
      description: `Custom role scoped at ${roleScope} level — click any permission badge below to customize.`,
      permissions: [3, 2, 1, 1, 0, 0, 4],
    };
    setRoles((prev) => [...prev, created]);
    setActiveRoleId(id);
    setNewRoleName("");
    setCreatingRole(false);
  };

  const cyclePermission = (rowIdx: number) => {
    setRoles((prev) =>
      prev.map((role) => {
        if (role.id !== activeRole.id) return role;
        const current = role.permissions[rowIdx] ?? 0;
        const nextIdx = (CYCLE_ORDER.indexOf(current) + 1) % CYCLE_ORDER.length;
        const updated = [...role.permissions];
        updated[rowIdx] = CYCLE_ORDER[nextIdx] ?? 0;
        return { ...role, permissions: updated };
      }),
    );
  };

  /* ── 5. 14-Module Catalog State ── */
  const [activeGroup, setActiveGroup] =
    useState<(typeof GROUP_LABELS)[number]>("All");

  const visibleCatalog = useMemo(() => {
    if (activeGroup === "All") return GROUPS;
    if (activeGroup === "Core") {
      return [
        [
          "Core",
          "",
          GROUPS.flatMap(([, , tiles]) => tiles).filter(([name]) => {
            const mod = moduleRegistry.find(
              (m) =>
                m.name === name ||
                (name === "Organization settings" && m.id === "settings") ||
                (name === "Settings" && m.id === "settings"),
            );
            return mod?.core === true;
          }),
        ],
      ] as typeof GROUPS;
    }
    return GROUPS.filter(([group]) => group === activeGroup);
  }, [activeGroup]);

  return (
    <SiteShell activeRoute="home">
      {/* 1. HERO — Lit Studio Stage + Live 3-Pane Kyren Workspace */}
      <SiteSection
        tone="default"
        className="relative pt-14 pb-16 sm:pt-20 sm:pb-24"
      >
        <div
          aria-hidden="true"
          className="k-spotlight pointer-events-none absolute inset-x-0 top-0 h-[560px]"
        />
        <div
          aria-hidden="true"
          className="k-grid-bg pointer-events-none absolute inset-x-0 top-0 h-[620px] opacity-70"
        />

        <div className="relative">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={reduced ? false : { opacity: 0.01, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--tile)] px-3.5 py-1.5 text-xs text-[var(--ink2)]"
            >
              <span
                aria-hidden="true"
                className="k-live-dot size-1.5 bg-[var(--accent)] text-[var(--accent)]"
              />
              <span className="k-mono">
                14 native modules · $0 per seat · Cloud or 1-VM Docker
              </span>
            </motion.div>

            <motion.h1
              initial={reduced ? false : { opacity: 0.01, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: reduced ? 0 : 0.05,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="k-display mt-6 text-4xl font-bold tracking-[-0.04em] text-[var(--ink)] sm:text-5xl lg:text-[3.85rem] lg:leading-[1.03]"
            >
              One workspace for every team.{" "}
              <span className="text-[var(--accent)]">
                Pay for modules, never seats.
              </span>
            </motion.h1>

            <motion.p
              initial={reduced ? false : { opacity: 0.01, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: reduced ? 0 : 0.1,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink2)] sm:text-lg"
            >
              Projects, tasks, docs, chat, files, calendar, whiteboards,
              tickets, HR, and payroll run on one Postgres database, one
              permission engine, and one audit log.
            </motion.p>

            <motion.div
              initial={reduced ? false : { opacity: 0.01, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: reduced ? 0 : 0.15,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:items-center"
            >
              <Button
                variant="custom"
                asChild
                className="group inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-5 text-sm font-medium text-[var(--btn-ink)] no-underline transition-all duration-150 hover:opacity-90 active:scale-[0.98]"
              >
                <Link href="/auth/sign-up">
                  Start free workspace
                  <ArrowRight
                    className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-11 gap-2 rounded-lg px-5 text-sm font-medium transition-all duration-150 active:scale-[0.98]"
              >
                <Link href="/documentation">
                  <BookOpen
                    className="size-4 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  Explore documentation
                </Link>
              </Button>
              <Button
                variant="ghost"
                asChild
                className="h-11 rounded-lg px-4 text-sm font-medium text-[var(--ink2)] hover:text-[var(--ink)]"
              >
                <Link href="/pricing">Flat pricing ($89 cap) →</Link>
              </Button>
            </motion.div>

            {/* Docked 4-Fact Proof Ledger */}
            <motion.div
              initial={reduced ? false : { opacity: 0.01, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.42,
                delay: reduced ? 0 : 0.2,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="mx-auto mt-8 grid max-w-2xl grid-cols-2 gap-3 border-t border-[var(--line)] pt-5 text-left sm:grid-cols-4"
            >
              {[
                ["14 modules", "Toggle on or off anytime"],
                ["$0 / seat", "Unlimited team members"],
                ["$89 / mo cap", "Flat max for custom stack"],
                ["1-VM Docker", "Cloud or self-hosted"],
              ].map(([figure, sub]) => (
                <div key={figure}>
                  <div className="k-display text-sm font-bold text-[var(--ink)] sm:text-base">
                    {figure}
                  </div>
                  <div className="text-xs text-[var(--ink3)]">{sub}</div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Lit Studio Stage Holding Full 3-Pane Kyren Workspace */}
          <div
            ref={heroFrameRef}
            style={{ perspective: 1200 }}
            className="mt-12 w-full"
          >
            <motion.div
              onPointerMove={handlePointerGlow}
              style={
                reduced
                  ? undefined
                  : {
                      rotateX: heroRotateX,
                      scale: heroScale,
                      y: heroY,
                    }
              }
              className="k-studio-stage k-cursor-glow relative rounded-3xl border border-[var(--line)] p-2 sm:p-3.5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-12 top-0 z-20 h-px bg-gradient-to-r from-transparent via-[var(--accent-border)] to-transparent"
              />

              <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--frame)]">
                {/* Workspace Window Chrome */}
                <div className="flex h-11 items-center justify-between border-b border-[var(--line2)] bg-[var(--tile2)] px-4">
                  <div className="flex items-center gap-2">
                    <div
                      className="flex items-center gap-1.5"
                      aria-hidden="true"
                    >
                      <span className="size-2.5 rounded-full bg-[var(--line)]" />
                      <span className="size-2.5 rounded-full bg-[var(--line)]" />
                      <span className="size-2.5 rounded-full bg-[var(--line)]" />
                    </div>
                    <span className="k-mono ml-2 text-[11px] text-[var(--ink3)]">
                      northwind.kyren.app / {activeHeroMeta.route}
                    </span>
                  </div>

                  <div className="hidden items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--tile)] px-3 py-1 text-[11px] text-[var(--ink3)] md:inline-flex">
                    <Search className="size-3" aria-hidden="true" />
                    <span>Jump to task, spec, channel, or person…</span>
                    <kbd className="k-mono rounded border border-[var(--line)] bg-[var(--tile2)] px-1.5 text-[10px] text-[var(--ink2)]">
                      ⌘K
                    </kbd>
                  </div>

                  <span className="k-mono inline-flex items-center gap-1.5 text-[11px] text-[var(--green)]">
                    <span
                      aria-hidden="true"
                      className="k-live-dot size-1.5 bg-[var(--green)] text-[var(--green)]"
                    />
                    42 online · 0$/seat
                  </span>
                </div>

                {/* 3-Pane Application Frame: Left Rail + Center Stage + Right Inspector */}
                <div className="grid min-h-[372px] sm:grid-cols-[184px_minmax(0,1fr)] lg:grid-cols-[184px_minmax(0,1fr)_248px]">
                  {/* Left Module Rail */}
                  <div className="hidden flex-col justify-between border-r border-[var(--line2)] bg-[var(--tile2)] p-3.5 sm:flex">
                    <div>
                      <div className="mb-3.5 flex items-center justify-between px-2 py-1">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                          <span className="flex size-5 items-center justify-center rounded-md bg-[var(--accent)] text-[10px] font-bold text-[var(--accent-ink)]">
                            N
                          </span>
                          Northwind
                        </span>
                        <span className="k-mono rounded bg-[var(--tile)] px-1.5 py-0.5 text-[10px] text-[var(--ink3)]">
                          14/14
                        </span>
                      </div>

                      <div
                        role="tablist"
                        aria-label="Workspace module views"
                        className="space-y-1 text-xs"
                      >
                        {HERO_VIEWS.map(({ id, label, Icon }) => {
                          const active = heroView === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setHeroView(id)}
                              className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                                active
                                  ? "font-medium text-[var(--accent)]"
                                  : "text-[var(--ink2)] hover:text-[var(--ink)]"
                              }`}
                            >
                              {active ? (
                                <motion.span
                                  layoutId="hero-rail-pill"
                                  transition={
                                    reduced
                                      ? { duration: 0 }
                                      : {
                                          type: "spring",
                                          stiffness: 420,
                                          damping: 32,
                                        }
                                  }
                                  aria-hidden="true"
                                  className="absolute inset-0 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)]"
                                />
                              ) : null}
                              <Icon
                                className="relative z-10 size-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="relative z-10">{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[var(--line)] bg-[var(--tile)] p-2.5 text-[11px]">
                      <div className="flex items-center justify-between font-medium text-[var(--ink)]">
                        <span>Postgres + RBAC</span>
                        <span className="k-mono text-[10px] text-[var(--green)]">
                          Synced
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[var(--ink3)]">
                        Zero external webhooks
                      </div>
                    </div>
                  </div>

                  {/* Mobile Module Switcher */}
                  <div className="flex gap-1 overflow-x-auto border-b border-[var(--line2)] bg-[var(--tile2)] px-3 py-2 sm:hidden">
                    {HERO_VIEWS.map(({ id, label }) => {
                      const active = heroView === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setHeroView(id)}
                          className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                            active
                              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "text-[var(--ink2)]"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Center Active Module Stage */}
                  <div className="min-w-0 p-5 sm:p-6">
                    <AnimatePresence mode="wait">
                      {heroView === "tasks" ? (
                        <motion.div
                          key="pane-tasks"
                          initial={reduced ? false : { opacity: 0.01, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? undefined : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="k-mono text-[11px] text-[var(--accent)] uppercase">
                                  Sprint 14 · Active Focus
                                </span>
                                <Badge variant="secondary" className="k-mono">
                                  Northwind Web
                                </Badge>
                              </div>
                              <div className="mt-1 truncate text-sm font-semibold text-[var(--ink)] sm:text-base">
                                NW-18 · Audit session cookie rotation &amp;
                                SameSite flags
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setTimerOn((v) => !v)}
                              aria-label={
                                timerOn
                                  ? "Pause focus timer"
                                  : "Start focus timer"
                              }
                              className="shrink-0 gap-1.5 border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            >
                              {timerOn ? (
                                <Pause className="size-3" aria-hidden="true" />
                              ) : (
                                <Play className="size-3" aria-hidden="true" />
                              )}
                              <span className="k-mono">
                                {formattedHeroTimer}
                              </span>
                            </Button>
                          </div>

                          <div className="mt-5 space-y-2 border-t border-[var(--line2)] pt-4">
                            {heroTasks.map((row) => (
                              <button
                                key={row.key}
                                type="button"
                                onClick={() => toggleHeroTask(row.key)}
                                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--line2)] bg-[var(--tile2)] px-3.5 py-2.5 text-left text-xs transition-colors hover:border-[var(--accent-border)]"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span
                                    className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                      row.done
                                        ? "border-[var(--green)] bg-[var(--green)] text-[var(--on-success)]"
                                        : "border-[var(--line)] bg-[var(--tile)]"
                                    }`}
                                  >
                                    {row.done ? (
                                      <Check
                                        className="size-2.5"
                                        aria-hidden="true"
                                      />
                                    ) : null}
                                  </span>
                                  <span className="k-mono shrink-0 text-[var(--ink3)]">
                                    {row.key}
                                  </span>
                                  <span
                                    className={`truncate font-medium ${
                                      row.done
                                        ? "text-[var(--ink3)] line-through"
                                        : "text-[var(--ink)]"
                                    }`}
                                  >
                                    {row.title}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-2.5">
                                  <span className="hidden text-[11px] text-[var(--ink3)] md:inline">
                                    {row.owner}
                                  </span>
                                  <span
                                    className={`k-mono text-[11px] ${row.tone}`}
                                  >
                                    {row.tag}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      ) : null}

                      {heroView === "docs" ? (
                        <motion.div
                          key="pane-docs"
                          initial={reduced ? false : { opacity: 0.01, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? undefined : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                          className="space-y-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="k-mono text-[11px] text-[var(--ink3)] uppercase">
                              Northwind Web / Engineering Specs
                            </span>
                            <Badge variant="signal" className="k-mono">
                              2 collaborators live
                            </Badge>
                          </div>
                          <div className="rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-4">
                            <h3 className="k-display text-base font-bold text-[var(--ink)]">
                              Session handling &amp; key rotation specification
                            </h3>
                            <p className="mt-2 text-xs leading-relaxed text-[var(--ink2)]">
                              Every workspace session enforces{" "}
                              <code className="k-mono rounded border border-[var(--line)] bg-[var(--tile)] px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                                HttpOnly; Secure; SameSite=Lax
                              </code>{" "}
                              with automatic 24-hour rolling refresh and instant
                              revocation when a custom role or explicit deny
                              rule is updated.
                            </p>
                            <div className="mt-3.5 grid gap-2 border-t border-[var(--line2)] pt-3 sm:grid-cols-2">
                              <div className="rounded-lg border border-[var(--line)] bg-[var(--tile)] px-3 py-2 text-xs">
                                <span className="k-mono text-[10px] text-[var(--accent)]">
                                  LINKED TASK
                                </span>
                                <div className="mt-0.5 font-medium text-[var(--ink)]">
                                  NW-18 · Cookie rotation audit
                                </div>
                              </div>
                              <div className="rounded-lg border border-[var(--line)] bg-[var(--tile)] px-3 py-2 text-xs">
                                <span className="k-mono text-[10px] text-[var(--amber)]">
                                  LINKED TICKET
                                </span>
                                <div className="mt-0.5 font-medium text-[var(--ink)]">
                                  SUP-412 · Custom domain redirect
                                </div>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ) : null}

                      {heroView === "chat" ? (
                        <motion.div
                          key="pane-chat"
                          initial={reduced ? false : { opacity: 0.01, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? undefined : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="k-mono text-[11px] text-[var(--ink3)] uppercase">
                              #engineering · Thread on NW-18
                            </span>
                            <Badge variant="secondary" className="k-mono">
                              Realtime SSE
                            </Badge>
                          </div>
                          {[
                            {
                              who: "Mira Okafor",
                              time: "11:18",
                              msg: "Rotated staging signing secret and attached the updated spec directly to NW-18.",
                            },
                            {
                              who: "Tomás Reyes",
                              time: "11:20",
                              msg: "Confirmed SUP-412 customer portal redirect clears cleanly under the new cookie policy.",
                            },
                            {
                              who: "Priya Shah",
                              time: "11:22",
                              msg: "Audit log verified — zero guest visibility leaks across Northwind Web.",
                            },
                          ].map((m) => (
                            <div
                              key={m.time}
                              className="rounded-xl border border-[var(--line2)] bg-[var(--tile2)] p-3 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[var(--ink)]">
                                  {m.who}
                                </span>
                                <span className="k-mono text-[10px] text-[var(--ink3)]">
                                  {m.time}
                                </span>
                              </div>
                              <p className="mt-1 text-[var(--ink2)]">{m.msg}</p>
                            </div>
                          ))}
                        </motion.div>
                      ) : null}

                      {heroView === "tickets" ? (
                        <motion.div
                          key="pane-tickets"
                          initial={reduced ? false : { opacity: 0.01, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? undefined : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="k-mono text-[11px] text-[var(--ink3)] uppercase">
                              Customer Portal &amp; Inbound Email Queue
                            </span>
                            <Badge variant="signal" className="k-mono">
                              SLA · 1h 48m left
                            </Badge>
                          </div>
                          <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--tile2)] p-4 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="k-mono font-semibold text-[var(--accent)]">
                                SUP-412 · High Priority
                              </span>
                              <span className="k-mono text-[var(--green)]">
                                Fix in review (NW-18)
                              </span>
                            </div>
                            <div className="mt-1.5 text-sm font-semibold text-[var(--ink)]">
                              Custom domain SSO callback redirect loop
                            </div>
                            <p className="mt-1 leading-relaxed text-[var(--ink2)]">
                              Reported via tokenized customer portal — linked to
                              engineering task NW-18 without copying customer
                              PII to external trackers.
                            </p>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            {[
                              ["First response", "4m 12s"],
                              ["Assigned team", "Support + Eng"],
                              ["Portal token", "Scoped magic link"],
                            ].map(([k, v]) => (
                              <div
                                key={k}
                                className="rounded-lg border border-[var(--line2)] bg-[var(--tile2)] p-2.5"
                              >
                                <div className="text-[10px] text-[var(--ink3)]">
                                  {k}
                                </div>
                                <div className="k-mono mt-0.5 font-semibold text-[var(--ink)]">
                                  {v}
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      ) : null}

                      {heroView === "payroll" ? (
                        <motion.div
                          key="pane-payroll"
                          initial={reduced ? false : { opacity: 0.01, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? undefined : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.16 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="k-mono text-[11px] text-[var(--ink3)] uppercase">
                              Payroll Run · October 2026
                            </span>
                            <Badge variant="secondary" className="k-mono">
                              AES-256-GCM Encrypted
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-2.5 text-xs">
                            {[
                              ["Employees", "42 active"],
                              ["Leave synced", "6 approved days"],
                              ["Payslips", "Signed PDFs ready"],
                            ].map(([k, v]) => (
                              <div
                                key={k}
                                className="rounded-xl border border-[var(--line2)] bg-[var(--tile2)] p-3"
                              >
                                <div className="text-[11px] text-[var(--ink3)]">
                                  {k}
                                </div>
                                <div className="k-display mt-1 text-sm font-bold text-[var(--ink)]">
                                  {v}
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="rounded-xl border border-[var(--line2)] bg-[var(--tile2)] p-3.5 text-xs text-[var(--ink2)]">
                            <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                              <Lock
                                className="size-3.5 text-[var(--green)]"
                                aria-hidden="true"
                              />
                              Field-level encryption active
                            </div>
                            <p className="mt-1">
                              Bank routing numbers, tax IDs, and compensation
                              history are encrypted at rest and hidden from
                              non-HR custom roles.
                            </p>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>

                  {/* Right Connected Graph & Access Check Inspector */}
                  <div className="hidden flex-col justify-between border-l border-[var(--line2)] bg-[var(--tile2)] p-4 text-xs lg:flex">
                    <div>
                      <div className="k-mono text-[10px] font-semibold tracking-wider text-[var(--ink3)] uppercase">
                        {activeHeroMeta.inspectorTitle}
                      </div>
                      <div className="mt-3 space-y-2">
                        {[
                          ["Project", "Northwind Web (NW)"],
                          ["Spec Doc", "Session handling v2"],
                          ["Channel", "#engineering (4 replies)"],
                          ["Ticket", "SUP-412 · SLA 1h 48m"],
                        ].map(([kind, val]) => (
                          <div
                            key={kind}
                            className="rounded-lg border border-[var(--line)] bg-[var(--tile)] px-2.5 py-2"
                          >
                            <div className="k-mono text-[9px] text-[var(--ink3)] uppercase">
                              {kind}
                            </div>
                            <div className="mt-0.5 truncate font-medium text-[var(--ink)]">
                              {val}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                        <ShieldCheck className="size-3.5" aria-hidden="true" />
                        <span>Access Check</span>
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-[var(--ink)]">
                        {activeHeroMeta.inspectorScope}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </SiteSection>

      {/* 2. SCROLL MOMENT — Progressive Word-Highlight Architectural Statement */}
      <SiteSection tone="band" className="py-16 sm:py-24">
        <div ref={manifestoRef}>
          <div className="k-mono mb-4 text-xs font-medium tracking-wider text-[var(--accent)] uppercase">
            Why teams replace 7 tools with Kyren
          </div>
          <p className="k-display max-w-4xl text-2xl leading-[1.22] font-bold tracking-[-0.03em] sm:text-4xl lg:text-[2.65rem]">
            {MANIFESTO_SEGMENTS.map((seg, i) => {
              const start = i / MANIFESTO_SEGMENTS.length;
              const end = Math.min(1, start + 0.25);
              return (
                <ManifestoPhrase
                  key={seg.text}
                  text={seg.text}
                  accent={seg.accent}
                  progress={manifestoScroll}
                  range={[start, end]}
                  reduced={reduced}
                />
              );
            })}
          </p>
        </div>
      </SiteSection>

      {/* 3. ASYMMETRIC 2x2 LIT-PANEL BENTO ARCHITECTURE */}
      <SiteSection tone="default">
        <div className="max-w-2xl">
          <div className="k-mono text-xs font-medium tracking-wider text-[var(--accent)] uppercase">
            Unified architecture
          </div>
          <h2 className="k-display mt-2 text-3xl font-bold tracking-[-0.035em] text-[var(--ink)] sm:text-4xl">
            Modular pricing, native links, and custom roles down to every field.
          </h2>
        </div>

        {/* Row 1: 7-col Switchboard + 5-col Relational Flow */}
        <div
          ref={bentoTopRef}
          className="mt-10 grid gap-6 overflow-x-clip lg:grid-cols-12"
        >
          {/* Card 1 (7 cols): Interactive Module Switchboard */}
          <motion.div
            onPointerMove={handlePointerGlow}
            style={
              reduced ? undefined : { x: bentoLeftX, scale: bentoTopScale }
            }
            className="k-bento-card k-cursor-glow flex flex-col justify-between rounded-2xl p-6 lg:col-span-7"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="k-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                    Turn modules on as you grow — capped at $89/mo
                  </h3>
                  <p className="mt-1 text-sm text-[var(--ink2)]">
                    Dashboard &amp; Settings are free forever. Add optional
                    modules at a flat workspace rate for unlimited seats.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Workspace module presets"
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1"
                >
                  {PRESETS.map((preset) => {
                    const active = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`relative rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "text-[var(--ink)]"
                            : "text-[var(--ink2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {active ? (
                          <motion.span
                            layoutId="switchboard-preset"
                            transition={
                              reduced
                                ? { duration: 0 }
                                : {
                                    type: "spring",
                                    stiffness: 400,
                                    damping: 32,
                                  }
                            }
                            aria-hidden="true"
                            className="absolute inset-0 rounded-lg border border-[var(--line)] bg-[var(--tile)]"
                          />
                        ) : null}
                        <span className="relative z-10">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lit Panel Holding Module Switches */}
              <div className="k-panel-lit mt-5 p-3.5">
                <div className="grid gap-2 sm:grid-cols-2">
                  {SWITCHBOARD_MODULES.map((mod) => {
                    const on = Boolean(enabledMods[mod.id]);
                    const Icon = mod.Icon;
                    return (
                      <div
                        key={mod.id}
                        data-dim={on ? undefined : ""}
                        onClick={() => toggleModule(mod.id)}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 transition-colors ${
                          on
                            ? "border-[var(--accent-border)] bg-[var(--tile)]"
                            : "border-[var(--line)] bg-[var(--bg)] opacity-75 hover:opacity-100"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon
                            className={`size-4 shrink-0 ${
                              on ? "text-[var(--accent)]" : "text-[var(--ink3)]"
                            }`}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="text-xs font-semibold text-[var(--ink)]">
                              {mod.name}
                            </div>
                            <div className="k-mono text-[10px] text-[var(--ink3)]">
                              {mod.group} · ${mod.rate}/mo
                            </div>
                          </div>
                        </div>
                        <Switch
                          checked={on}
                          aria-label={`Toggle ${mod.name}`}
                          onClick={(e) => e.stopPropagation()}
                          onCheckedChange={(checked) =>
                            toggleModule(mod.id, checked)
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line2)] pt-4">
              <div className="flex items-baseline gap-2.5">
                <span className="k-display k-tabular text-3xl font-bold text-[var(--ink)]">
                  {dollars(displayPrice)}
                </span>
                <span className="text-xs text-[var(--ink2)]">
                  / month flat · {activeSwitchList.length + 2} of 14 modules ·
                  Unlimited members
                </span>
              </div>
              <Link
                href="/pricing#calculator"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] no-underline hover:underline"
              >
                Full pricing calculator
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>

          {/* Card 2 (5 cols): Single Relational Graph */}
          <motion.div
            onPointerMove={handlePointerGlow}
            style={
              reduced ? undefined : { x: bentoRightX, scale: bentoTopScale }
            }
            className="k-bento-card k-cursor-glow flex flex-col justify-between rounded-2xl p-6 lg:col-span-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="k-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                  Connected without webhooks
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAutoFlow((v) => !v)}
                  aria-label={
                    autoFlow ? "Pause flow animation" : "Play flow animation"
                  }
                  className="h-7 gap-1.5 rounded-full px-2.5 text-[11px]"
                >
                  {autoFlow ? (
                    <Pause className="size-3" aria-hidden="true" />
                  ) : (
                    <Play className="size-3" aria-hidden="true" />
                  )}
                  <span className="k-mono">{autoFlow ? "Live" : "Paused"}</span>
                </Button>
              </div>
              <p className="mt-1 text-sm text-[var(--ink2)]">
                Tasks, specs, threads, and tickets share foreign keys in one
                schema — permissions travel with every link.
              </p>

              {/* Lit Panel Holding SVG Flow Hub */}
              <div className="k-panel-lit mt-5 p-3">
                <svg
                  viewBox="0 0 430 215"
                  className="h-[195px] w-full"
                  role="img"
                  aria-label="Connected module flow diagram linking Project, Spec doc, Thread, and Support ticket to task NW-18"
                >
                  {CONNECTED_ITEMS.map((item) => {
                    const active = item.id === activeConnection;
                    return (
                      <g key={item.id}>
                        <motion.path
                          d={item.pathD}
                          fill="none"
                          stroke={active ? "var(--accent)" : "var(--line)"}
                          strokeWidth={active ? 2 : 1.25}
                          style={
                            reduced ? undefined : { pathLength: flowPathLength }
                          }
                          className={
                            active && !reduced ? "k-flow-line" : undefined
                          }
                        />
                        {active ? (
                          <circle
                            cx={118}
                            cy={item.dotY}
                            r={3.5}
                            fill="var(--accent)"
                          />
                        ) : null}
                      </g>
                    );
                  })}

                  <motion.path
                    d="M 320 110 L 358 110"
                    fill="none"
                    stroke="var(--green)"
                    strokeWidth={1.75}
                    style={reduced ? undefined : { pathLength: flowPathLength }}
                    className={!reduced ? "k-flow-line" : undefined}
                  />

                  {CONNECTED_ITEMS.map((item, idx) => {
                    const active = item.id === activeConnection;
                    const y = 30 + idx * 42;
                    return (
                      <g
                        key={item.id}
                        onClick={() => handleSelectConnection(item.id)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={8}
                          y={y}
                          width={110}
                          height={32}
                          rx={8}
                          fill={active ? "var(--accent-soft)" : "var(--tile)"}
                          stroke={active ? "var(--accent)" : "var(--line)"}
                          strokeWidth={active ? 1.5 : 1}
                        />
                        <text
                          x={18}
                          y={y + 20}
                          fontSize={10.5}
                          fontWeight={active ? 600 : 500}
                          fill={active ? "var(--accent)" : "var(--ink)"}
                          fontFamily="var(--font-geist), sans-serif"
                        >
                          {item.label}
                        </text>
                      </g>
                    );
                  })}

                  <rect
                    x={226}
                    y={78}
                    width={94}
                    height={64}
                    rx={11}
                    fill="var(--tile)"
                    stroke="var(--accent)"
                    strokeWidth={1.75}
                  />
                  <text
                    x={273}
                    y={107}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={700}
                    fill="var(--ink)"
                    fontFamily="var(--font-geist-mono), monospace"
                  >
                    NW-18
                  </text>
                  <text
                    x={273}
                    y={124}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill="var(--ink3)"
                    fontFamily="var(--font-geist), sans-serif"
                  >
                    Task Hub
                  </text>

                  <rect
                    x={358}
                    y={85}
                    width={64}
                    height={50}
                    rx={10}
                    fill="var(--mint)"
                    stroke="var(--green)"
                    strokeWidth={1.25}
                  />
                  <text
                    x={390}
                    y={108}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={700}
                    fill="var(--green)"
                    fontFamily="var(--font-geist-mono), monospace"
                  >
                    ACL
                  </text>
                  <text
                    x={390}
                    y={122}
                    textAnchor="middle"
                    fontSize={9}
                    fill="var(--green)"
                    fontFamily="var(--font-geist), sans-serif"
                  >
                    Synced
                  </text>
                </svg>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {CONNECTED_ITEMS.map((item) => {
                  const active = item.id === activeConnection;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectConnection(item.id)}
                      className={`truncate rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                        active
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                          : "border-[var(--line)] bg-[var(--tile2)] text-[var(--ink2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {item.title}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 border-t border-[var(--line2)] pt-3 text-xs text-[var(--ink2)]">
              <strong className="text-[var(--ink)]">
                {activeConnectedItem.title}
              </strong>{" "}
              · {activeConnectedItem.meta}
            </div>
          </motion.div>
        </div>

        {/* Row 2: 5-col Self-Host Docker + 7-col Custom Roles & Audit Trail */}
        <div
          ref={bentoBottomRef}
          className="mt-6 grid gap-6 overflow-x-clip lg:grid-cols-12"
        >
          {/* Card 3 (5 cols): Cloud or 1-VM Docker Self-Host */}
          <motion.div
            onPointerMove={handlePointerGlow}
            style={
              reduced
                ? undefined
                : { x: bentoBottomLeftX, scale: bentoBottomScale }
            }
            className="k-bento-card k-cursor-glow flex flex-col justify-between rounded-2xl p-6 lg:col-span-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                  <Server className="size-3.5" aria-hidden="true" />
                  Cloud or Self-Hosted
                </span>
                <Badge variant="outline" className="k-mono text-[11px]">
                  $29/mo self-host license
                </Badge>
              </div>
              <h3 className="k-display mt-2 text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                Deploy on our cloud or your own 1-VM Docker stack
              </h3>
              <p className="mt-1 text-sm text-[var(--ink2)]">
                Keep data residency on your VPC with automated S3 backups, Caddy
                TLS, and AES-256-GCM encrypted HR/Payroll fields.
              </p>

              {/* Lit Terminal Fragment */}
              <div className="k-panel-lit mt-5 p-3.5">
                <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3">
                  <div className="flex items-center justify-between border-b border-[var(--line2)] pb-2">
                    <span className="k-mono inline-flex items-center gap-1.5 text-[11px] text-[var(--ink3)]">
                      <Terminal
                        className="size-3.5 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      deploy/docker-compose.prod.yml
                    </span>
                    <button
                      type="button"
                      onClick={copyDocker}
                      aria-label="Copy self-host command"
                      className="k-mono inline-flex items-center gap-1 rounded border border-[var(--line)] bg-[var(--tile)] px-2 py-0.5 text-[10px] text-[var(--ink2)] transition-colors hover:text-[var(--ink)]"
                    >
                      {copiedDocker ? (
                        <>
                          <Check
                            className="size-3 text-[var(--green)]"
                            aria-hidden="true"
                          />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  <div className="k-mono mt-2.5 overflow-x-auto text-[11px] text-[var(--accent)]">
                    $ docker compose -f docker-compose.prod.yml up -d
                  </div>

                  <div className="k-mono mt-3 space-y-1.5 text-[11px]">
                    {[
                      ["kyren-postgres", "healthy · pg17"],
                      ["kyren-web", "listening :3000"],
                      ["kyren-cron", "sla + reminders active"],
                      ["kyren-backup", "nightly s3 snapshot"],
                    ].map(([svc, state]) => (
                      <div
                        key={svc}
                        className="flex items-center justify-between rounded bg-[var(--tile)] px-2 py-1"
                      >
                        <span className="text-[var(--ink)]">{svc}</span>
                        <span className="text-[var(--green)]">✓ {state}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-[var(--line2)] pt-4 text-xs">
              <span className="text-[var(--ink3)]">
                Zero external microservice sprawl
              </span>
              <Link
                href="/documentation/developers/self-hosting"
                className="inline-flex items-center gap-1 font-medium text-[var(--accent)] no-underline hover:underline"
              >
                Self-hosting guide
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>

          {/* Card 4 (7 cols): Custom Roles Everywhere & Scroll-Drawn Audit Trail */}
          <motion.div
            onPointerMove={handlePointerGlow}
            style={
              reduced
                ? undefined
                : { x: bentoBottomRightX, scale: bentoBottomScale }
            }
            className="k-bento-card k-cursor-glow rounded-2xl p-6 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="k-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                  Custom roles at every scope + live audit trail
                </h3>
                <p className="mt-1 text-sm text-[var(--ink2)]">
                  Create custom roles at Org, Team, or Project scope. Click any
                  badge below to test overrides — explicit Deny always wins.
                </p>
              </div>
              <Link
                href="/security"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] no-underline hover:underline"
              >
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Security center →
              </Link>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-[1.15fr_0.85fr]">
              {/* Left: Custom Role Matrix */}
              <div className="rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label="Permission scope"
                    className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-0.5"
                  >
                    {ROLE_SCOPES.map((scope) => {
                      const active = roleScope === scope;
                      return (
                        <button
                          key={scope}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setRoleScope(scope)}
                          className={`relative rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "text-[var(--ink)]"
                              : "text-[var(--ink3)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {active ? (
                            <motion.span
                              layoutId="role-scope-pill"
                              transition={
                                reduced
                                  ? { duration: 0 }
                                  : {
                                      type: "spring",
                                      stiffness: 400,
                                      damping: 32,
                                    }
                              }
                              aria-hidden="true"
                              className="absolute inset-0 rounded-md border border-[var(--line)] bg-[var(--tile)]"
                            />
                          ) : null}
                          <span className="relative z-10">{scope}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCreatingRole((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--tile)] px-2 py-1 text-[11px] font-medium text-[var(--ink)] hover:border-[var(--accent-border)]"
                  >
                    <Plus className="size-3" aria-hidden="true" />
                    Custom role
                  </button>
                </div>

                <AnimatePresence>
                  {creatingRole ? (
                    <motion.form
                      onSubmit={handleCreateCustomRole}
                      initial={reduced ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={reduced ? undefined : { opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-2">
                        <input
                          type="text"
                          value={newRoleName}
                          onChange={(e) => setNewRoleName(e.target.value)}
                          placeholder="e.g. Release Manager"
                          aria-label="Custom role name"
                          className="h-7 min-w-0 flex-1 rounded border border-[var(--line)] bg-[var(--tile)] px-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          className="h-7 px-2.5 text-[11px]"
                        >
                          Add
                        </Button>
                      </div>
                    </motion.form>
                  ) : null}
                </AnimatePresence>

                <div
                  role="tablist"
                  aria-label="Workspace roles"
                  className="mt-3 flex flex-wrap gap-1"
                >
                  {roles.map((role) => {
                    const active = activeRole.id === role.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveRoleId(role.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--line)] bg-[var(--tile)] text-[var(--ink2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        <span>{role.name}</span>
                        {role.kind === "Custom" ? (
                          <span className="k-mono text-[9px] uppercase">★</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-2 text-[11px] leading-snug text-[var(--ink3)]">
                  <span className="k-mono text-[var(--accent)]">
                    [{roleScope}]
                  </span>{" "}
                  {SCOPE_NOTE[roleScope]}
                </p>

                <div className="mt-2.5 divide-y divide-[var(--line2)] border-t border-[var(--line2)]">
                  {PERM_ROWS.map((row, idx) => {
                    const lvl = activeRole.permissions[idx] ?? 0;
                    const meta = PERM_META[lvl] ?? PERM_META[0];
                    return (
                      <div
                        key={row.mod}
                        className="flex items-center justify-between py-1.5 text-xs"
                      >
                        <span className="truncate text-[var(--ink)]">
                          <span className="font-medium">{row.mod}</span>
                          <span className="text-[var(--ink3)]">
                            {" "}
                            · {row.action}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => cyclePermission(idx)}
                          title="Click to cycle permission level"
                          className={`k-mono shrink-0 cursor-pointer rounded border px-1.5 py-0.5 text-[10px] font-medium transition-transform hover:scale-105 ${meta.pill} ${meta.tone}`}
                        >
                          {meta.text}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Scroll-Drawn Audit Stream */}
              <div className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-4">
                <div>
                  <div className="flex items-center justify-between border-b border-[var(--line2)] pb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                      <span
                        aria-hidden="true"
                        className="k-live-dot size-1.5 bg-[var(--green)] text-[var(--green)]"
                      />
                      Audit stream
                    </span>
                    <span className="k-mono text-[10px] text-[var(--ink3)]">
                      CSV export
                    </span>
                  </div>

                  <div className="relative mt-3 pl-4">
                    <div
                      aria-hidden="true"
                      className="absolute top-1.5 bottom-1.5 left-1 w-[2px] rounded-full bg-[var(--line2)]"
                    />
                    {!reduced ? (
                      <motion.div
                        aria-hidden="true"
                        style={{
                          scaleY: auditScaleY,
                          transformOrigin: "0% 0%",
                        }}
                        className="absolute top-1.5 bottom-1.5 left-1 w-[2px] rounded-full bg-[var(--accent)]"
                      />
                    ) : null}

                    <div className="space-y-2.5">
                      {AUDIT.slice(0, 5).map(
                        ([time, actor, action, modName], idx) => (
                          <div key={idx} className="relative text-[11px]">
                            <span
                              aria-hidden="true"
                              className="absolute top-1.5 -left-[15px] size-1.5 rounded-full bg-[var(--accent)]"
                            />
                            <div className="leading-snug">
                              <span className="font-semibold text-[var(--ink)]">
                                {actor}
                              </span>{" "}
                              <span className="text-[var(--ink2)]">
                                {action}
                              </span>
                            </div>
                            <div className="k-mono mt-0.5 text-[10px] text-[var(--ink3)]">
                              {time} · {modName}
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-3 border-t border-[var(--line2)] pt-2.5 text-[11px] text-[var(--ink2)]">
                  Every role edit, share, and login is logged immutably.
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </SiteSection>

      {/* 4. ALL 14 MODULES — Interactive Bento Catalog */}
      <SiteSection tone="band" borderBottom={false}>
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="k-mono text-xs font-medium tracking-wider text-[var(--accent)] uppercase">
              Complete suite
            </div>
            <h2 className="k-display mt-2 text-3xl font-bold tracking-[-0.035em] text-[var(--ink)] sm:text-4xl">
              Fourteen modules, ready today.
            </h2>
            <p className="mt-2.5 max-w-xl text-base text-[var(--ink2)]">
              Inspect every module’s interactive screens, walkthrough video,
              routes, and permission matrix.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" asChild>
              <Link href="/documentation">Browse 27 guides &amp; videos</Link>
            </Button>
            <Button variant="link" size="sm" asChild>
              <Link href="/modules">Compare all 14 modules →</Link>
            </Button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Filter modules by category"
          className="mt-8 inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--tile)] p-1"
        >
          {GROUP_LABELS.map((group) => {
            const active = activeGroup === group;
            return (
              <button
                key={group}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveGroup(group)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "text-[var(--ink)]"
                    : "text-[var(--ink2)] hover:text-[var(--ink)]"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="catalog-filter-pill"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 400, damping: 32 }
                    }
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg border border-[var(--line)] bg-[var(--tile2)]"
                  />
                ) : null}
                <span className="relative z-10">{group}</span>
              </button>
            );
          })}
        </div>

        <motion.div
          layout={!reduced}
          className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {visibleCatalog.flatMap(([groupName, , tiles]) =>
            tiles.map(([name, , description], idx) => {
              const mod = moduleRegistry.find(
                (m) =>
                  m.name === name ||
                  (name === "Messages" && m.id === "mail") ||
                  (name === "Administration" && m.id === "admin") ||
                  (name === "Settings" && m.id === "settings"),
              );
              const slug = mod?.id ?? name.toLowerCase();
              const rate = mod ? MODULE_MONTHLY_RATES[mod.id] : 0;
              const Icon = MODULE_ICONS[slug] ?? Folder;

              return (
                <motion.div
                  key={slug}
                  layout={!reduced}
                  initial={reduced ? false : { y: 32, scale: 0.95 }}
                  whileInView={{ y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    delay: reduced ? 0 : (idx % 3) * 0.06,
                    type: "spring",
                    stiffness: 250,
                    damping: 25,
                  }}
                >
                  <Link
                    href={`/modules/${slug}`}
                    onPointerMove={handlePointerGlow}
                    className="group k-bento-card k-cursor-glow flex h-full flex-col justify-between rounded-xl p-5 no-underline hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--tile2)] text-[var(--ink2)] transition-colors group-hover:border-[var(--accent-border)] group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent)]">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="k-mono text-[11px] text-[var(--ink3)] uppercase">
                            {groupName}
                          </span>
                        </div>
                        <Badge variant="secondary" className="k-mono">
                          {rate === 0 ? "Core · $0" : `$${rate}/mo`}
                        </Badge>
                      </div>
                      <h3 className="k-display mt-3.5 text-lg font-bold tracking-[-0.02em] text-[var(--ink)]">
                        {name}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink2)]">
                        {description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[var(--line2)] pt-3 text-xs">
                      <span className="k-mono text-[11px] text-[var(--ink3)]">
                        Video + guide included
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--accent)]">
                        <span>Inspect</span>
                        <ArrowRight
                          className="size-3.5 transition-transform duration-150 group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            }),
          )}
        </motion.div>
      </SiteSection>
    </SiteShell>
  );
}
