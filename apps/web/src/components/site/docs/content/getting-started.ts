import type { DocPage } from "../types";

export const GETTING_STARTED_PAGES: DocPage[] = [
  {
    slug: "getting-started/quick-start",
    group: "getting-started",
    title: "Quick Start: From Sign-Up to First Shipping Cycle",
    shortTitle: "Quick Start",
    summary:
      "Create your Kyren organization, enable the modules your team needs, invite members, and link your first project, task, and spec doc in under five minutes.",
    badge: "Start here",
    readingMinutes: 5,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Go from sign-up to a working multi-module Kyren workspace: verify your email, create an organization, pick your active modules, invite teammates, and link your first project, spec doc, and task.",
      audience: "New workspace founders, team leads, and evaluators.",
      routes: [
        { path: "/auth/sign-up", label: "Account sign-up" },
        { path: "/auth/verify-email", label: "Email OTP verification" },
        { path: "/auth/create-organization", label: "3-step workspace wizard" },
        { path: "/dashboard", label: "Today & starter checklist" },
        { path: "/settings/organization/modules", label: "Module switchboard" },
      ],
      keyActions: [
        "Create & verify account",
        "Provision organization",
        "Toggle 14 modules",
        "Invite teammates",
        "Link Project -> Doc -> Task",
      ],
      outcome:
        "A live workspace with scoped permissions, active modules, and end-to-end work traceability.",
    },
    keywords: [
      "quick start",
      "setup",
      "getting started",
      "create organization",
      "first project",
      "first task",
      "onboarding",
    ],
    video: {
      moduleSlug: "dashboard",
      title: "Workspace orientation & Today view",
      caption:
        "See how Today, Overview, and the workspace sidebar tie all 14 modules together once you sign in.",
      durationLabel: "0:26 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Today focus & active timer",
          detail:
            "Every member lands on Today with one active focus task, start/pause/done controls, and their next queued items.",
        },
        {
          time: "0:11",
          seconds: 11,
          title: "Team pulse & 7-day history",
          detail:
            "Inspect recent work, upcoming items, and your 7-day completion trend.",
        },
        {
          time: "0:14",
          seconds: 14,
          title: "Organization Overview",
          detail:
            "Owners and admins get a live workspace health summary scoped strictly to what the viewer is permitted to see.",
        },
      ],
    },
    sections: [
      {
        id: "create-workspace",
        title: "1. Create your account and organization",
        summary:
          "Every Kyren workspace is an isolated multi-tenant organization with its own members, modules, roles, and audit log.",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Sign up and verify your email",
                body: "Open /auth/sign-up, enter your work email and password, and verify your address via the verification email. Unverified accounts are gated from workspace routes.",
              },
              {
                title: "Create your first organization",
                body: "Choose an organization name and URL slug. You automatically become the organization Owner—the only role that can transfer ownership or delete the organization.",
              },
              {
                title: "Complete the Workspace Starter Checklist",
                body: "New workspaces show a guided starter checklist covering team creation, module selection, inviting your first teammate, and creating your first project.",
              },
            ],
          },
          {
            type: "callout",
            variant: "tip",
            title: "Multiple organizations on one login",
            body: "One person can belong to up to 10 organizations by default (configurable via ORGANIZATIONS_PER_PERSON when self-hosting) and switch between them from the top-left workspace switcher.",
          },
        ],
      },
      {
        id: "choose-modules",
        title: "2. Enable only the modules you need",
        summary:
          "Kyren ships 14 integrated modules. Keep your sidebar focused by toggling unused modules off in Settings -> Modules.",
        blocks: [
          {
            type: "paragraph",
            text: "Core modules (Dashboard, Settings, Admin) are always available for workspace administration. Work, Knowledge, Talk, and Company modules can be toggled per organization with automatic dependency checks.",
          },
          {
            type: "table",
            caption: "Recommended starter bundle by team size",
            headers: ["Team profile", "Recommended modules", "Why"],
            rows: [
              [
                "Product & Engineering",
                "Projects, Tasks, Docs, Chat, Files",
                "Full spec-to-sprint traceability with key prefixes (e.g. KYR-18) and discussion threads.",
              ],
              [
                "Customer Support",
                "Tickets, Docs, Chat, Tasks",
                "Turn customer tickets into engineering tasks while keeping a public Help Centre.",
              ],
              [
                "Operations & People",
                "HR, Payroll, Calendar, Mail, Files",
                "Track leave allowances, sync time off to calendars, and run two-person approved payroll.",
              ],
            ],
          },
        ],
      },
      {
        id: "first-linked-flow",
        title: "3. Link a project, spec doc, and task",
        summary:
          "Kyren's core strength is shared entities: docs, tasks, threads, and tickets reference each other without copy-pasting links.",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Create a Project with a short key prefix",
                body: "Go to Projects -> New Project and set a prefix such as NW or KYR. Every task inside gets a sequential key like KYR-1, KYR-2.",
              },
              {
                title: "Draft a spec in Docs",
                body: "Create a doc inside the project. Use slash commands (/), @mentions, checklists, and tables. Share links and project visibility automatically follow the project's access rules.",
              },
              {
                title: "Create and link a Task",
                body: "Create a task in the project and attach the spec doc. Both the task detail drawer and the doc footer show the bidirectional link, and every state change writes to the Audit Log.",
              },
            ],
          },
        ],
      },
      {
        id: "next-steps",
        title: "Where to go next",
        blocks: [
          {
            type: "links",
            items: [
              {
                label: "Core Concepts & Architecture",
                href: "/documentation/getting-started/core-concepts",
                description:
                  "Understand multi-tenancy, module dependencies, and how unified permissions work.",
                badge: "Concepts",
              },
              {
                label: "Onboarding & Invitations",
                href: "/documentation/getting-started/onboarding",
                description:
                  "Invite teammates in bulk, configure teams, and manage organization switching.",
                badge: "Setup",
              },
              {
                label: "Tasks Module Guide",
                href: "/documentation/modules/tasks",
                description:
                  "Deep dive into views, sprints, OKRs, timers, and automations.",
                badge: "Module",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "getting-started/core-concepts",
    group: "getting-started",
    title: "Core Concepts & Architecture",
    shortTitle: "Core Concepts",
    summary:
      "How Kyren structures organizations, teams, modules, unified permissions, cross-module links, and audit trails under one shared data model.",
    badge: "Architecture",
    readingMinutes: 6,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Understand Kyren's shared data model: every record belongs to one organization tenant, modules share a single RBAC + override engine, and every mutation writes to an immutable audit log.",
      audience: "Architects, security reviewers, and workspace admins.",
      routes: [
        { path: "/settings/organization", label: "Org overview" },
        { path: "/settings/organization/teams", label: "Teams & workload" },
        { path: "/settings/organization/roles", label: "Roles & overrides" },
        { path: "/settings/organization/audit-log", label: "Audit log" },
      ],
      keyActions: [
        "Switch organizations",
        "Group members into teams",
        "Scope project visibility",
        "Inspect audit trail",
      ],
      outcome: "Zero permission drift or data silos across all 14 modules.",
    },
    keywords: [
      "architecture",
      "multi-tenant",
      "organization",
      "team",
      "module registry",
      "permissions",
      "audit log",
      "glossary",
    ],
    sections: [
      {
        id: "multi-tenant-orgs",
        title: "Organizations & Multi-Tenancy",
        summary:
          "An Organization is the hard tenant boundary for all data, files, search results, API keys, and billing.",
        blocks: [
          {
            type: "paragraph",
            text: "Every record in Kyren—projects, tasks, docs, chat channels, tickets, HR profiles, and payroll runs—is scoped to a single organizationId. Queries, ⌘K search, and API keys never cross organization boundaries.",
          },
          {
            type: "list",
            items: [
              {
                title: "Organization isolation",
                body: "IP allow-lists, 2FA enforcement policies, data retention rules, and module toggles are configured independently per organization.",
              },
              {
                title: "Teams inside an organization",
                body: "Teams group members for workload balancing, project ownership, and team-scoped visibility (e.g. Engineering-only projects).",
              },
              {
                title: "Suspension & legal hold",
                body: "Platform operators can suspend a tenant, and workspace admins can place records under Legal Hold to prevent deletion during audits.",
              },
            ],
          },
        ],
      },
      {
        id: "fourteen-modules",
        title: "The 14-Module Registry",
        summary:
          "Modules share one identity and permission layer, with explicit dependency checks when enabling or disabling.",
        blocks: [
          {
            type: "table",
            caption: "All 14 modules grouped by workspace domain",
            headers: ["Group", "Modules", "Primary purpose"],
            rows: [
              [
                "Core",
                "Dashboard, Settings, Admin",
                "Daily focus, workspace configuration, security, API keys, webhooks, retention.",
              ],
              [
                "Work",
                "Projects, Tasks, Calendar",
                "Delivery tracking, Gantt/critical path, sprints, OKRs, meetings, recurring schedules.",
              ],
              [
                "Knowledge",
                "Docs, Files, Whiteboards",
                "Living specs, versioned documents, safe file storage, real-time collaborative canvas.",
              ],
              [
                "Talk",
                "Chat, Mail, Tickets",
                "Channels & DMs, internal org mail, customer help desk with SLAs and public portal.",
              ],
              [
                "Company",
                "HR, Payroll",
                "People directory, leave accruals, salary history, and two-person approved pay runs.",
              ],
            ],
          },
        ],
      },
      {
        id: "unified-permissions",
        title: "Unified Permissions & Overrides",
        summary:
          "Every action across every module is checked against the same permission engine.",
        blocks: [
          {
            type: "paragraph",
            text: "Instead of separate ACLs per tool, Kyren evaluates organization roles (Owner, Admin, Member, or custom roles), team/project roles, and per-person allow/deny overrides. An explicit deny override always wins, and the built-in Access Check tool explains exactly why a person can or cannot perform an action.",
          },
          {
            type: "callout",
            variant: "security",
            title: "Admin-on-admin guardrail",
            body: "Admins cannot modify, demote, or remove other Admins. Only the Organization Owner can manage Admin-level members or transfer ownership.",
          },
        ],
      },
      {
        id: "shared-audit-trail",
        title: "Cross-Module Links & Immutable Audit Log",
        blocks: [
          {
            type: "paragraph",
            text: "Every state change—task reassignments, doc shares, permission edits, API key creation, or payroll approvals—writes a structured event to the Audit Log with actor, timestamp, target, and metadata. Admins can filter and export the log to CSV at any time.",
          },
          {
            type: "links",
            items: [
              {
                label: "Roles & Permissions Deep Dive",
                href: "/documentation/platform/roles-and-permissions",
                description:
                  "Learn how custom roles, project scoping, and Access Check work.",
              },
              {
                label: "Security & Compliance",
                href: "/documentation/platform/security-and-compliance",
                description:
                  "2FA policies, IP allow-lists, field-level encryption, and GDPR tools.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "getting-started/onboarding",
    group: "getting-started",
    title: "Workspace Onboarding & Invitations",
    shortTitle: "Onboarding & Invites",
    summary:
      "Invite teammates individually or in bulk, manage pending invitation expiry, run guided tours, and switch across multiple organizations.",
    badge: "Setup",
    readingMinutes: 4,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Invite teammates individually or in bulk, track pending token expiry, enforce anti-abuse rate limits, and guide new members with the Workspace Starter Checklist.",
      audience: "Owners, Admins, and People Ops.",
      routes: [
        {
          path: "/settings/organization/invitations",
          label: "Send & revoke invites",
        },
        { path: "/auth/invite/[token]", label: "Invite acceptance" },
        { path: "/auth/join-organization", label: "Onboarding join flow" },
      ],
      keyActions: [
        "Send single invite",
        "Bulk invite emails",
        "Resend or revoke token",
        "Enforce org 2FA on join",
      ],
      outcome:
        "Controlled, rate-limited team onboarding that respects org-wide 2FA policies.",
    },
    keywords: [
      "invite",
      "invitations",
      "bulk invite",
      "onboarding",
      "guided tour",
      "organization switcher",
      "rate limit",
    ],
    sections: [
      {
        id: "sending-invitations",
        title: "Sending Single & Bulk Invitations",
        blocks: [
          {
            type: "steps",
            items: [
              {
                title: "Open Settings -> Invitations",
                body: "Navigate to Settings in the workspace sidebar and choose Invitations.",
              },
              {
                title: "Enter one or multiple email addresses",
                body: "Add a single email with a starting role (Member, Admin, or a custom role), or paste a list of emails for bulk invitation.",
              },
              {
                title: "Track, resend, or revoke",
                body: "Pending invitations display their expiration timestamp. You can resend an invite email or revoke the token before it is accepted.",
              },
            ],
          },
          {
            type: "callout",
            variant: "warning",
            title: "Invitation anti-abuse rate limits",
            body: "To protect your domain's email reputation, Kyren caps invitations at 100 per organization per hour and 3 invitations per recipient email address per day.",
          },
        ],
      },
      {
        id: "accepting-invites",
        title: "How Invitees Join",
        blocks: [
          {
            type: "paragraph",
            text: "Clicking an invitation link routes the recipient to /auth/invite/[token]. If they are not signed in yet, Kyren preserves the redirectTo parameter across sign-up or sign-in and lands them directly on the organization acceptance screen.",
          },
          {
            type: "paragraph",
            text: "If the target organization enforces an organization-wide Two-Factor Authentication policy, newly joined members are prompted to enable email 2FA before entering workspace routes.",
          },
        ],
      },
      {
        id: "guided-tours",
        title: "Guided Tours & Starter Checklist",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "Workspace Starter Checklist",
                body: "Tracks key setup milestones (modules configured, team invited, first project, first doc) and dismisses cleanly once completed.",
              },
              {
                title: "Module Guided Tours",
                body: "First-time visitors in key modules see contextual callouts highlighting primary views, shortcuts, and where permissions live.",
              },
            ],
          },
        ],
      },
    ],
  },
];
