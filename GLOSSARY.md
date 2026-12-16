# Kyren — Codebase Architecture & Domain Glossary

## Platform Overview & Naming

- **Product & Repository**: **Kyren** (local folder `zentro`, GitHub `MaarcusRenieroL/kyren`; local Postgres test role/URL still uses `zentro` and historical migrations `0000`–`0085` are preserved).
- **Stack**: Turborepo monorepo with `apps/web` (Next.js App Router, React, Tailwind CSS v4) and workspace packages:
  - `packages/api` — tRPC v11 routers, server context, guard middlewares, automations, background jobs, mail/ICS/AI helpers.
  - `packages/db` — Drizzle ORM (`node-postgres` `Pool` + `@vercel/functions`), PostgreSQL schema (`packages/db/src/schema/*`), migrations, atomic fixed-window rate limiter (`rateLimit`), and seed scripts.
  - `packages/auth` — Better Auth + Drizzle integration, email/password, email OTP, TOTP/backup-code 2FA, HIBP breached-password checks, new-device alerts, and disabled Better Auth org HTTP routes.
  - `packages/permissions` — Tri-scoped RBAC evaluation engine (`organization`, `team`, `project`), `_own` vs `_any` escalation, and project visibility checks.
  - `packages/audit` — Typed `auditCatalog`, secret redaction (`redactSecrets`), and CSV formula-defusing formatter (`csvCell`).
  - `packages/modules` — Declarative registry of the **14** modules (`packages/modules/src/registry.ts`), dependency chains (`dependsOn`), and permission namespaces.
  - `packages/ui` — Semantic CSS custom properties (`tokens.css`, `theme.css`, `.light`/`.dark`, `data-density="comfortable"|"compact"`), Radix/shadcn primitives, `DataTable`, `RichTextEditor`, `Combobox`, `OrgSwitcher`.
  - `packages/utils` — Date formatting, AES-256-GCM field encryption (`enc:v1:`), HTML sanitization (`sanitize-html`), slug helpers.
  - `packages/test-utils`, `packages/eslint-config`, `packages/typescript-config`.

---

## Core Architectural Layers

### Authentication, Sessions & Edge Proxy

- **Better Auth (`packages/auth`)**: Handles sign-up, email verification, password reset, email OTP, TOTP/backup-code 2FA, and new-device sign-in emails. Better Auth's built-in organization HTTP endpoints and OTP sign-in/reset endpoints are disabled (`disabledPaths`) so organization mutations flow exclusively through audited tRPC procedures.
- **Edge Proxy & Security Headers (`apps/web/src/proxy.ts`, `apps/web/security-headers.ts`, `apps/web/next.config.ts`)**: `proxy()` gates `protectedPrefixes` on valid session + verified email, redirects onboarded users away from `/auth/join-organization`, and injects per-request nonces into `Content-Security-Policy`. `next.config.ts` applies global `securityHeaders` (`Permissions-Policy`, etc.), `basePath`, and legacy `/tasks/projects` redirects.

### Tri-Scoped RBAC & Guard Pipeline

- **Permission Snapshot (`packages/permissions`, `packages/api/src/server/permissions.ts`)**: Combines base org roles (`owner`, `admin`, `member`), system/custom roles (`organization`, `team`, `project` scopes), `user` and `team` `roleAssignments`, per-user `allow`/`deny` `permissionOverrides`, `_own` vs `_any` escalation, and project visibility (`organization`, `team`, `private`).
- **Anti-Escalation & Rank Guards (`packages/api/src/server/access.ts`, `routers/permissions/guards.ts`)**: Enforces `assertHoldsAll` (cannot delegate unheld permissions), `assertMayModifyUser` (rank protection), `assertOwnerForAdminRole`, and `assertTeamLeadBounds`.
- **tRPC Middleware Chain (`packages/api/src/server/trpc.ts`, `trpc-procedure-guards.ts`)**:
  - `burstLimit` (per-user in-memory rate limit)
  - `maintenanceGuard` (platform maintenance mode)
  - `conflictMapper` (Postgres unique violation → `CONFLICT`)
  - `auditGuard` (verifies mutating procedures declare and record expected `auditCatalog` events)
  - `protectedProcedure` (verified email, active org, org 2FA policy, suspension, org IP allowlist)
  - `moduleProcedure` (checks `organizationModule` enablement)
  - `permissionProcedure` (checks permission + optional `fresh: true` recent-sign-in gate)
  - `platformProcedure` (restricted to `platform_admin` with 2FA, fresh sign-in, and `platformIpAllowlist`)

### Audit, Privacy, Integrations & Platform Console

- **Audit Trail**: Append-only `activity_events` (written inside mutating transactions; `auditOnly: false` powers activity feeds, full log requires `audit_logs.view`), `permission_change_log`, and `platform_audit_events`.
- **Privacy & Governance**: AES-256-GCM field encryption (`enc:v1:`) for sensitive text (leave reasons, etc.), org-wide `legalHold` blocking erasure/retention, GDPR `exportMemberData` / `eraseMember`, scheduled retention sweeps, and 14-day grace-period org purging (`platform-purge.ts`).
- **API Keys & Webhooks**: `zk_live_` SHA-256-hashed API keys executing via `apiKeyCaller` (`createdAt: new Date(0)` to block `fresh` actions) on `/api/v1/[resource]`; HMAC-SHA256-signed outgoing webhooks queued transactionally (`enqueueWebhooks`) with exponential-backoff retries.
- **Platform Console (`/platform`)**: Operator console for tenant directory, inspection, export, suspension, scheduled deletion, feature flags/limits, user session/2FA recovery, dead-job retries, announcements, and maintenance mode.
- **Public Surfaces**: `/api/v1/[resource]`, `/api/files` & `/api/files/[id]`, `/api/email/events` (Resend webhook), `/share/doc/[token]`, `/support/[token]` (`/api/portal/[token]`), `/forms/[token]` (`/api/forms/[token]`), `/help/[org]` (`/api/help/[org]`), `/api/inbound/tickets/[token]`, and the marketing site (`/`, `/modules`, `/pricing`, `/about`, `/roadmap`, `/security`, `/changelog`, `/status`, `/privacy`, `/terms`, `/cookies`, `/dpa`, `/subprocessors`).

---

## Canonical Domain Vocabulary (14 Modules)

Listed in dependency order per `packages/modules/src/registry.ts`:

1. **`dashboard`**
   - **Today (`/today`)**: Personal focus task with start/pause/done timer, daily progress, upcoming work, team pulse, and 7-day summary.
   - **Overview (`/overview`)**: Admin/owner analytics board (KPIs, 7-day completion heatmap, project/team breakdowns, `MostDiscussed`, `WorkspaceStarterChecklist`) scoped by viewer permissions.
2. **`settings`**
   - **Workspace Shell & Frames**: Persistent `AppShell`, `AppSidebar`, `TopBar`, `CommandPalette` (`⌘K`), `AiCopilotBubble`, and secondary `SettingsShell`, `TeamFrame`, `AdminFrame`.
   - **Scopes**: Account (profile, password, 2FA, notifications, appearance, data export/erasure), Organization (general, members, teams, invitations, modules, roles & access check, permission log, workload/away status, danger zone).
3. **`projects`**
   - **Project**: Container with org-unique `slug`, `taskKeyPrefix` (`PREFIX-N`), owning team, visibility (`organization`/`team`/`private`), `active`/`archived` lifecycle, and soft-delete (`deletedAt`).
   - **Visualizations**: `CriticalPathVisualizer` (topological phases, longest open blocker chain, bottlenecks) and `TimelineGanttVisualizer` (Gantt chart).
4. **`tasks`**
   - **Task & Subtask**: Advisory-locked sequential `taskNumber` (`PREFIX-N`), same-project `parentTaskId`, sanitized rich-text description, `estimatePoints`, `timeSpentMinutes`, `deletedAt` Trash/Restore, CSV import.
   - **Sprint**: `planned` → `active` → `completed` lifecycle, unfinished task carryover, timezone-aware `burndown` and `velocity`.
   - **Work Link (`workLinks`)**: Cross-module links (`blocks`, `relates`, `mentions`) between `task`, `doc`, and `message` with DAG acyclicity (`blocksReach`), mention syncing (`syncMentions`), and `task.unblocked` notifications.
   - **Goals (OKRs)**: `objectives` and `keyResults` (`metric` or `tasks`-backed) with `keyResultTasks` and `keyResultCheckIns` (`on_track`/`at_risk`/`off_track`).
   - **Automations & Recurrence**: Event/scheduled rules (`task-runner`, `message-runner`, `due-escalation`), `taskRecurrences` (`createDueRecurringTasks` / lazy sweep), `runningTimers` & `taskTimeLogs`, `customField`s, `taskTemplate`s, `taskView`s, and `ai` / `custodian` heuristics.
5. **`docs`**
   - **Doc**: Workspace-, team-, or project-scoped document edited in Tiptap and stored as Markdown in `docs.content`, with `expectedUpdatedAt` optimistic concurrency, `docVersions` (10-min debounce window, max 30 listed), single-level `docComments` (with thread resolution), public `shareToken` links, and `LivingSpecPanel`.
6. **`chat`**
   - **Conversations (`chatChannels`, `chatMembers`)**: Public/private `channel`s, linked `discussion` channels (for tasks/docs/projects), and deduplicated 2–9 member `dm`s; archived channels (`archivedAt`) are read-only.
   - **Unified Post Pipeline (`postChatMessage`)**: Handles top-level posts, single-level threads (`parentId`), `poll`s, `event`s, `huddle`s, idempotent `clientId`, `<@memberId>` / `<!channel>` / `<!here>` mentions, `chatLinkPreviews` (SSRF-guarded unfurling), `chatSaved` reminders, `chatDrafts`, `chatScheduled`, `chatBookmarks`, `chatEmojis`, and `askClaude` summaries/translations.
7. **`files`**
   - **Library & Folders**: Single-level `fileFolder`s plus org `"library"` files and readable `"chat"` attachments (excluding `"mail"` attachments).
   - **Quotas & Security**: Per-org advisory-locked storage ceiling (25 MB/file, 1 GB default), streaming byte limits, magic-byte `verifiedMimeType`, optional ClamAV scan, local/S3 storage, and 30-day `purgeDeletedFiles`.
8. **`calendar`**
   - **Calendar Event & Recurrence**: Org-wide events; timed repeats (`daily`/`weekly`/`monthly`) run on the creator's IANA `timeZone` wall clock, `allDay` events store UTC midnight. Single-occurrence edits/deletes use `skipped[]` + `detachOccurrence`; "this and following" uses `splitSeries`/`endSeries` (`repeatUntil`).
   - **Meeting**: Private to organizer + invitees, with Jitsi `roomSlug`, RSVP (`invited`/`yes`/`no`/`maybe`), `.ics` invites, 15-min reminders, shared `notes`, AI recaps, and action-item-to-task creation.
9. **`whiteboards`**
   - **In-House SVG Canvas**: 12 element types (`pen`, `rect`, `ellipse`, `diamond`, `line`, `arrow`, `text`, `sticky`, `task`, `frame`, `image`, `comment`), connectors, frame-based Present mode, SVG/PNG export.
   - **Sync & Presence**: Per-element LWW merge using monotonic version `v` + `deleted: true` tombstones (`mergeBoard`), 3s version polling, 600ms dirty flush, and 1.5s cursor/viewer heartbeats.
10. **`mail`**
    - **Internal Mail**: Org-scoped threaded messaging (`mailMessages`, `mailRecipients`, `mailAttachments`) with `to`/`cc`, drafts, replies/forwards (`threadId`), folders (`inbox`, `starred`, `sent`, `drafts`, `trash`), and independent sender/recipient soft-trash and purge flags. No external SMTP.
11. **`tickets`**
    - **Support Queue**: Sequentially numbered (`SUP-N`) tickets (`open`, `pending`, `resolved`, `spam`; `low`/`normal`/`high`/`urgent`), internal `note`s vs requester `reply` messages, `linkedTaskId`, and wall-clock `slaState` (`firstResponseMinutes`, `resolutionMinutes`).
    - **Public Desk & Routing**: `ticketsOpenToPublic`-gated customer portal (`/support/[token]`), inbound email (`/api/inbound/tickets/[token]`), public intake forms (`/forms/[token]`), `FOR UPDATE` `round_robin`/`least_open` auto-assignment skipping away/on-leave agents, `kbArticles` + revisions + `/help/[org]`, and `cannedReplies`.
12. **`hr`**
    - **Directory & Leave**: `employee` records (1:1 optional `memberId`, `managerId` hierarchy, CSV import), weekday-counted `leaveRequest`s with encrypted notes (`enc:v1:`), overlap & self-approval guards, calendar-year `annualLeaveBalance` (`upfront` vs `monthly` accrual, 1-year capped carry-over), and `awayUntilByMember`.
13. **`payroll`**
    - **Compensation & Pay Runs**: Integer minor-unit `annualSalary` + immutable `compensationChanges`, single-currency `regular` and `off_cycle` `payRuns` (`draft` → `approved` → `paid`), calendar-month-weighted `proratedBase`, basis-point `computePay`, dual-control approval (`createdByMemberId` and `bonusSetByMemberId` cannot approve), CSV export, and printable `/payslip/[id]`.
14. **`admin`**
    - **Org Administration**: Usage/security overviews, API keys, webhooks, retention policies, legal holds, IP allowlists, custom task fields, and setup checklist.
