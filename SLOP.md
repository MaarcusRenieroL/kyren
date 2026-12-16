# Slop candidates

`/harden` adds items here. Mark `[x]` to approve deletion, then run `/desloper`.
Nothing here is deleted without your `[x]`.

<!-- example
## tasks
- [ ] apps/web/src/components/tasks/branch-name-generator.tsx — no route renders it, no test
-->

## ai (cross-cutting assistant, added 2026-11-18)

- [ ] packages/api/src/server/routers/ai.ts `detectDuplicateTickets` — no UI caller; permission-scoped and tested, but
      nothing uses it
- [ ] packages/api/src/server/routers/ai.ts `generateLivingSpec` — no UI caller
- [ ] packages/api/src/server/routers/ai.ts `sprintBriefing` — no UI caller
- [ ] packages/api/src/server/routers/search.ts `searchById` — no UI caller (now permission-scoped and tested)

## dashboard (found 2026-11-18)

- [ ] apps/web/src/lib/dashboard-data.ts `getDashboardData` — no page calls it any more; its `workspaceStats`,
      `activityPills`, `tasks` and `modules` (11 count/list queries) were computed on every Today and Overview load and
      never shown. Tested only for permission scoping (`scoped-access`, `project-visibility`, `activity-feed`). Pages now
      use `getRecentWork` / `getRecentActivity`. Either delete it and move those tests onto the two lean functions, or give
      the stats a screen.
- [ ] apps/web/src/lib/dashboard-data.ts types `DashboardStat`, `DashboardActivityPill`, `DashboardTaskItem` — used
      only by `getDashboardData` above; they go with it (found 2026-11-19 by the dashboard harden pass)

## settings (found 2026-11-19)

- [ ] packages/api/src/server/routers/permissions.ts `permissions.me` — no caller in apps/web (grep `permissions.me` /
      `.me.query`: none); used only by tests. The page context already carries the viewer's permission snapshot.
- [ ] packages/api/src/server/routers/organization.ts `organization.flags` — no caller in apps/web (grep
      `organization.flags` / `flags.query`: none); tested only.
- [ ] packages/api/src/server/routers/team.ts `team.getById` — no caller in apps/web (grep `team.getById` /
      `getById.query`: none). The team page loads its team server-side.

## web assets (found 2026-11-20, UI audit)

- [ ] apps/web/public/file.svg, globe.svg, next.svg, vercel.svg, window.svg — the default `create-next-app` images;
      nothing references them (grep for each name in apps/web/src: no matches)

## marketing site orphans (found 2026-12-15, audit #366/#370)

- [ ] apps/web/src/components/site/page-builder/page-builder-pricing.ts, page-builder-roadmap-security.ts — unused builders
- [ ] apps/web/src/components/site/site-data/site-data-pricing.ts — used only by orphaned `page-builder-pricing.ts` (`[Plan A]`/`[Plan B]` placeholders)
- [ ] apps/web/src/components/site/template/pricing/{pricing-hero,pricing-cards,pricing-compare,pricing-addons,pricing-addons-calculator,pricing-faq}.tsx — unmounted pricing template components (`$00`, `href="#"` placeholders)
- [ ] apps/web/src/components/site/template/about/{about-page,about-hero,about-principles,about-contact,about-contact-form,contact-sent-card}.tsx — unmounted about template components
- [ ] apps/web/src/components/site/template/roadmap/{roadmap-page,roadmap-hero,roadmap-timeline,roadmap-row}.tsx — unmounted roadmap template components
- [ ] apps/web/src/components/site/template/security/{security-page,security-hero,security-scope,security-roles,security-permissions,security-audit}.tsx — unmounted security template components
- [ ] apps/web/src/components/site/template/changelog/{changelog-page,changelog-hero,changelog-list}.tsx — unmounted changelog template components (`href="#"` placeholder)
- [ ] apps/web/src/components/site/template/status/{status-page,status-hero,status-components,status-incident,status-past-incidents}.tsx — unmounted status template components (`href="#"` placeholder)
