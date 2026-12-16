# Kyren — Company OS Master Blueprint & TODO

> **Issue Tracker**: Local Markdown (`TODO.md` + `.scratch/<feature-slug>/`).
> **Product Identity**: **Kyren** (`kyren` / `KYR`) — self-hosted, modular all-in-one Company OS (replacing Linear/Jira/Notion, Google/Apple/Teams Calendar, Excalidraw/Miro/Draw.io, Slack/Teams, Internal Service Desks/Zendesk, Workday/HR, and Payroll).
> **Design Decisions**: All 66 architectural, UX, and module decisions settled across Rounds 1–14.

---

## M1 — Performance, Redis, SSE & Ranked Search Foundation

Status: `in-progress` (core Redis/EventBus, SSE, permission caching, FTS GIN indexes, CommandPalette React Query shipped; remaining: cursor pagination & full flagship React Query migration)

- [x] **Primary Runtime**: Standardize on long-lived Node + Docker Compose (**Postgres + Redis**), with graceful fallback when `REDIS_URL` is unset (`docker-compose.yml`, `.env.example`, `packages/api/src/server/redis.ts`).
- [x] **Kill DB Waterfalls (Phase 1a)**: Parallelize `loadPermissionSnapshot` queries, skip `ensureSystemRoles` when roles exist, add 30s Redis snapshot cache (`packages/api/src/server/permissions.ts`), and add unified `/api/cron/tick` route (`apps/web/src/app/api/cron/tick/route.ts`).
- [ ] **Kill DB Waterfalls (Phase 1b)**: Move remaining lazy crons off read paths and add `React.cache()` around session/org lookups.
- [x] **DB Indexes (FTS)**: Shipped `0087_search_tsvector.sql` GIN indexes on `task`, `doc`, `chatMessage`, and `ticket`, plus ranked `tsvector` + `ILIKE` prefix fallback in `search.query`.
- [ ] **Cursor Pagination**: Add cursor pagination to unbounded endpoints (`getTasksByOrgId`, `getProjectsByOrgId`, project task lists, `tickets.list`).
- [ ] **Client Speed (React Query + RSC)**: Command Palette migrated to TanStack React Query (`use-command-palette-search.ts`); next migrate Shell, Notifications, Dashboard, Projects, Tasks, Docs, and Chat to React Query + RSC `HydrationBoundary`.
- [x] **Redis + EventBus**: Added `redis.ts` + `event-bus.ts` (Redis Pub/Sub with in-process EventEmitter fallback when `REDIS_URL` is unset).
- [x] **Real-Time SSE**: Implemented `/api/realtime/stream` + `apps/web/src/lib/use-realtime.ts`, wired into `AppShell`, and wired `publishOrgEvent` in `chat-post.ts`, `task/create.ts`, `task/update.ts`, and `whiteboard/mutations.ts`.
- [x] **Permission Cache Invalidation**: Wired `invalidatePermissionCache` into `member/mutations.ts` and `permissions/{roles-mutations,assignments-mutations,overrides}.ts`.

---

## M2 — Unified Design System, `K` Brand Mark & 5-Section Landing Page

Status: `done`

- [x] **Unified Brand & Tokens**: Monochrome-first surfaces, 1px borders, tight typographic hierarchy, single signature accent, and unified geometric `K` mark (`@kyren/ui/components/logo`) across `apps/web`, `next-themes` light/dark parity.
- [x] **5-Section Landing Page**: Rebuilt `apps/web/src/components/landing-page/landing-page.tsx` with interactive Hero preview (Tasks/Docs/Chat), Modularity Switchboard, Flagship 3-card Bento, Architecture & Security, and CTA + unified footer.
- [x] **Registry-Driven `/modules/[slug]`**: Updated `apps/web/src/app/(site)/modules/[slug]/page.tsx` so all 14 live modules in `moduleRegistry` render cleanly without 404s.

---

## M3 — Detailed Split-Screen Onboarding & Unified `/dashboard`

Status: `in-progress` (50/50 split-screen onboarding, sidebar `+ Modules` catalog & unified `My Home` | `Workspace` `/dashboard` shipped; remaining: Track B invited-member flow & DB-persisted `user_onboarding` table)

- [x] **Sidebar `+ Modules` Discovery**: Added `+ Modules` footer trigger & `ModulesCatalogDialog` (`apps/web/src/components/shell/modules-catalog-dialog.tsx`) for 1-click admin toggling and read-only member status.
- [x] **50/50 Split-Screen Live-Preview Onboarding**: Upgraded `apps/web/src/app/(onboarding)/auth/create-organization/page.tsx` with a real-time workspace preview panel on desktop.
- [x] **DB-Persisted Onboarding Schema**: Added `userOnboarding` table (`0089_v2_company_os_foundations.sql`); next wire Track B (3-step invited member) + 1-click "Clear sample data".
- [x] **Unified `/dashboard` (`My Home` | `Workspace`)**: Added `DashboardTabs` (`apps/web/src/components/workspace/dashboard-tabs.tsx`) and unified `TodayView` + `OverviewBoard` under `/dashboard`.

---

## M4 — Flagship Core Polish: Projects, Tasks, Docs & Chat

Status: `in-progress` (Docs `contentJson` schema + `0088_docs_content_json.sql` + `updateDocContent` support shipped)

- [x] **Docs `contentJson` Foundation**: Added `contentJson` (`jsonb`), `parentDocId`, and `shareExpiresAt` to `docs` and `docVersions` (`0088_docs_content_json.sql`, `0089_v2_company_os_foundations.sql`) and wired `updateDocContent`.
- [x] **Projects Milestones & Weekly Status Updates**: Added `projectMilestone` & `projectStatusUpdate` tables (`0089`) and `milestonesList`/`milestoneCreate`/`milestoneUpdate`/`milestoneDelete`/`statusUpdatesList`/`statusUpdateCreate` procedures.

- [ ] **Projects**: Per-project custom statuses backed by 4 semantic categories (`backlog`, `unstarted`, `started`, `completed`); Portfolio Table view; Save/Create from Template; opt-in Project Budgets; dated Milestones on Gantt + Weekly Status Updates (`on-track`/`at-risk`/`off-track`).
- [ ] **Tasks**: Cap subtasks at 1 level (Task → Subtask); Automation run log (last 50), dry-run test, and max cascade depth = 3; unified composable filter bar across List/Board/Calendar/Workload + multi-select bulk bar with 5s Undo toast; opt-in Goals (OKRs) & Timesheets; slide-over Task Inspector drawer + keyboard-first shortcuts (`C`, `J`/`K`, `X`, `S`, `P`, `A`); cross-project Workload view; wire `ai.sprintBriefing` & `ai.generateLivingSpec`.
- [ ] **Docs**: Dual-write canonical ProseMirror `contentJson` (`jsonb`) + searchable `content` on `docs` / `docVersions` with lazy migration; nested Wiki Tree (`parentDocId`, max depth 4) + Backlinks + PDF/Markdown export; hardened public shares (expiry, passcode, `noindex`, revoke); inline text-anchored comments; SSE live presence + conflict-diff merge; proper HTML rendering on `/share/doc/[token]`; caret-positioned `/` and `@` menus; flush-on-unmount autosave.
- [ ] **Chat**: 4-section sidebar (`Starred`, `Channels`, `Direct Messages`, `Work Discussions` collapsed by default); single-mount Thread drawer; optimistic send/edit/delete + fixed scroll anchoring & unread divider; live SSE delivery; keep configurable Jitsi/external huddle URLs and polish inline Chat ↔ Tasks/Docs actions.

---

## M5 — Super Admin / Product Owner Console (`/platform`)

Status: `in-progress` (Owner Executive Dashboard, `/platform/tenants`, and `/platform/email` Email Suppression Manager shipped)

- [x] **Owner Executive Dashboard (`/platform`)**: Added `platform.health.executiveSummary` + `ExecutiveDashboard` (growth, 24h active users, storage footprint, top tenants, system health, recent operator events) and moved Tenants directory to `/platform/tenants`.
- [x] **Email Suppression Manager (`/platform/email`)**: Added `platform.email.list` / `platform.email.remove` and `/platform/email` UI to inspect and clear bounced/complained addresses.
- [x] **Typed Global Feature Flag Registry (`/platform/flags`)**: Added `platformFeatureFlag` table, `platform.flags` router, and `/platform/flags` UI.
- [x] **Kyren Product Support Queue (`/platform/support`)**: Added `platformSupportTicket` table, `user.reportPlatformIssue`, `platform.support` router, `/platform/support` UI, and sidebar `"Report Kyren issue"` bridge.

- [ ] **Operator Model**: Multi-tenant SaaS controls (plans, 14-day Pro trials, usage/AI quotas, Stripe billing hooks) that gracefully hide billing in self-hosted mode.
- [ ] **Owner Executive Dashboard (`/platform`)**: 4-panel home (Growth & Activation + onboarding funnel, Resource & Cost Burn, System Health / Redis / BullMQ, Recent Critical Events); move Tenants directory to `/platform/tenants`.
- [ ] **Full Tenant Control Plane & Data Explorer (`/platform/tenants/[id]`)**: Direct operator controls for every org action + Tenant Data Explorer to browse/search/delete/restore any tenant's records; `enc:v1:` encrypted fields masked by default with audited **"Reveal"** button (`platform.sensitive_field_viewed`).
- [ ] **Two-Tier Support Impersonation**: Time-limited (15-min) Read-Only by default with written reason + audit log + bright exit banner, plus 1-click **"Unlock Write Mode (15 min)"** step-up 2FA stamping `actorPlatformAdminId` on audits.
- [ ] **Typed Global Feature Flag Registry (`/platform/flags`)**: Replace raw JSON text flags with typed boolean/% rollout flags, global defaults, kill switches, and per-tenant overrides.
- [ ] **3-Tier Plans & Comp Overrides**: Free / Pro / Enterprise entitlements layer + 1-click Super Admin comp/custom quota overrides.
- [ ] **Ops, Email & Isolation**: Queue & Cron Inspector (`/platform/jobs`), Email Suppression Manager (`/platform/email`), optional `PLATFORM_ADMIN_HOST` isolation, Zero-SQL `INITIAL_PLATFORM_ADMIN_EMAIL` + self-locking `/platform/bootstrap`, and Kyren Platform Support queue.

---

## M6 — Collaboration Suite Parity: Files, Calendar/Meetings & Whiteboards

Status: `ready-for-agent`

- [ ] **Files (Drive Parity)**: Nested folders (`parentFolderId`, max depth 6) + breadcrumbs + drag-to-move; File Versioning + restore; working in-browser previews (images, PDF, video, audio, code/markdown); expiring/revocable external share links (with optional passcode); reference-counted cross-module attachments; storage quota per team.
- [ ] **Calendar & Meetings (Google/Apple/Teams Parity)**: Side-by-side overlap layout + drag-to-move/resize + DST-safe grid; Colleague Free/Busy overlay, Rooms & Resources with clash checks, and Public Booking Links; rich recurrence rules & N-minute reminders; private `.ics` subscribe feed.
- [ ] **Whiteboards (Excalidraw/Miro/Draw.io Parity)**: Shape rotation, smart alignment/snap guides, labeled orthogonal/curved connectors, Mind-Map mode (`Tab`/`Enter` + auto-layout), Diagram Shape Library (flowchart, architecture, ERD, swimlanes); Miro workshop tools (shared countdown timer, dot-voting, laser pointer, follow-me presenter); Redis/SSE live multiplayer.
- [ ] **Cross-Module Bridges**: Whiteboard stickies → Tasks (`Convert to Tasks`); Meeting → linked Notes Doc + extracted Tasks + Chat summary; universal `@`/`#` permission-checked preview cards.

---

## M7 — Communication & Internal Service Desks (PSD): Mail & Tickets/KB

Status: `ready-for-agent`

- [ ] **Mail (Front / Help Scout Parity)**: Keep zero-config internal mail as default; add domain-verified External Email (`Message-ID`/`In-Reply-To` threading, sanitized HTML, attachments) and Shared Team Inboxes (`hello@`, `sales@`, `billing@`) with assignee, status, side-notes, and escalate-to-ticket/task.
- [ ] **Internal Team Service Desks (PSD) & Kyren Bridge**: Structure Tickets around Team Service Desks (IT, HR/People, Finance/Ops + custom desks) with an Internal Service Catalog, optional Manager Approval step (`employees.managerId`), and a built-in **"Report Kyren Issue"** workspace footer bridge into `/platform`.
- [ ] **Tickets & Reporting**: Pausing/business-hour SLAs; category/team routing + 1-click Macros; live SSE collision detection; N-to-1 Ticket→Task linking with affected-ticket badges and auto-note/notify when Task hits `done`; Portal CSAT ratings & Support Reporting tab; wire `ai.detectDuplicateTickets`.
- [ ] **Help Centre & Widget**: Rich `contentJson` categorized KB articles with `tsvector` search + `"Was this helpful?"` feedback; embeddable `<script>` website support widget.

---

## M8 — HR & Payroll (Workday / Rippling Parity)

Status: `ready-for-agent`

- [x] **HR Core (Org Chart & Checklists)**: Added `hr.orgChart` (cycle-safe reporting tree), `hrChecklist` table (`0089`), and `hr.checklistList`/`checklistAdd`/`checklistToggle` procedures.
- [x] **Payroll (Encrypted Bank Details)**: Added `employeeBankDetails` table (`0089`) and `payroll.bankDetailsGet`/`bankDetailsUpsert`/`bankDetailsReveal` using `enc:v1:` AES-256-GCM encryption + fresh sign-in & audit logs.
- [ ] **HR Opt-In Sub-Modules**: 1:1s & Performance Review Cycles (linked to Calendar 1:1s); Lightweight ATS (job postings, `/careers/[org]`, pipeline stages, scorecards, 1-click Hire → Create Employee).
- [ ] **Payroll**: 64-bit `bigint` minor-unit math + full ISO-4217 multi-currency selector; configurable org/employee tax, deduction & allowance rules + reimbursements; server-generated immutable PDF payslips & year-end summaries; opt-in encrypted bank details (last-4 masked, 2FA self-service, audited reveal) + NACHA / SEPA XML / configurable CSV-NEFT exports.

---

## M9 — Cross-Cutting Platform Polish

Status: `ready-for-agent`

- [x] **Native Inline AI Adapter**: Retired floating `<AiCopilotBubble />` from `TopBar` and added provider-agnostic `ai-provider.ts` (`anthropic`, `openai`, `openrouter`, `ollama`).
- [x] **Mobile & PWA Foundation**: Added PWA `manifest.ts` and `<MobileBottomNav />` (`Home`, `Tasks`, `Chat`, `Inbox`) in `AppShell`.
- [x] **OpenAPI 3.1 Spec**: Added `/api/v1/openapi.json` endpoint documenting bearer-authenticated REST routes.
- [ ] **Import & Zero Lock-In Export**: Markdown/ZIP Docs importer, interactive column-mapping CSV importers for Projects & Tickets, and 1-click Full Workspace ZIP Export.
