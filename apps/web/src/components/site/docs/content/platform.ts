import type { DocPage } from "../types";

export const PLATFORM_PAGES: DocPage[] = [
  {
    slug: "platform/roles-and-permissions",
    group: "platform",
    title: "Roles, Custom Permissions & Access Check",
    shortTitle: "Roles & Permissions",
    summary:
      "How Kyren evaluates organization roles, custom roles, team/project scopes, per-person allow/deny overrides, and the Access Check explainer.",
    badge: "Governance",
    readingMinutes: 6,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Kyren evaluates access in three layers: Org/Custom Roles -> Team/Project Scope -> Per-Person Allow/Deny Overrides, with an Access Check debugger and permission change log.",
      audience: "Owners, Admins, and Security teams.",
      routes: [
        { path: "/settings/organization/roles", label: "Role definitions" },
        {
          path: "/settings/organization/roles/assignments",
          label: "Role assignments",
        },
        {
          path: "/settings/organization/roles/access-check",
          label: "Access Check tool",
        },
        {
          path: "/settings/organization/roles/log",
          label: "Permission change log",
        },
      ],
      keyActions: [
        "Create custom role",
        "Assign org/team/project roles",
        "Apply allow/deny override",
        "Run Access Check",
      ],
      outcome:
        "Deterministic, explainable access control across every tRPC procedure and REST endpoint.",
    },
    keywords: [
      "roles",
      "permissions",
      "custom roles",
      "overrides",
      "access check",
      "owner",
      "admin",
      "member",
    ],
    sections: [
      {
        id: "evaluation-model",
        title: "How Permission Evaluation Works",
        blocks: [
          {
            type: "paragraph",
            text: "Every tRPC procedure and REST API call passes through Kyren's shared permission engine (@kyren/permissions). Access is evaluated across three layers:",
          },
          {
            type: "steps",
            items: [
              {
                title: "Organization & Custom Roles",
                body: "Built-in roles (Owner, Admin, Member) plus custom roles created in Settings -> Roles & Access define baseline capabilities across modules.",
              },
              {
                title: "Team & Project Scoping",
                body: "Project visibility (Everyone, Owning team, Only added people) and project-level roles further constrain who can view or mutate records.",
              },
              {
                title: "Per-Person Allow / Deny Overrides",
                body: "Grant or explicitly deny a specific capability for an individual person. An explicit Deny override always takes precedence over role grants.",
              },
            ],
          },
          {
            type: "callout",
            variant: "security",
            title: "Admin-on-Admin protection",
            body: "Admins cannot edit roles, apply overrides, or remove other Admins. Only the Organization Owner can modify Admin accounts or transfer ownership.",
          },
        ],
      },
      {
        id: "access-check",
        title: "Using Access Check & Permission Change Log",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "Access Check explainer",
                body: "Pick any member and any capability in Settings -> Roles & Access to see a step-by-step trace explaining why the action is allowed or denied.",
              },
              {
                title: "Permission change log",
                body: "Every role edit, assignment, and override is recorded in a dedicated permission change log alongside the workspace Audit Log.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "platform/security-and-compliance",
    group: "platform",
    title: "Security, Encryption, GDPR & Audit Log",
    shortTitle: "Security & Compliance",
    summary:
      "Email two-factor authentication, organization-wide 2FA policy, IP allow-lists, per-request CSP nonces, field-level encryption, GDPR export/erase, and legal hold.",
    badge: "Security",
    readingMinutes: 7,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Defense-in-depth across auth, network, and storage: email 2FA policies, recent-sign-in re-auth, CIDR IP allow-lists, per-request CSP nonces, AES-256-GCM field encryption, GDPR export/erase, and Legal Hold.",
      audience: "Security officers, Compliance leads, and Admins.",
      routes: [
        {
          path: "/settings/account/security",
          label: "Personal 2FA & sessions",
        },
        { path: "/admin/security", label: "Org 2FA & security posture" },
        { path: "/admin/network", label: "IP allow-list (CIDR)" },
        { path: "/admin/retention", label: "GDPR, retention & legal hold" },
        {
          path: "/settings/organization/audit-log",
          label: "Audit log & CSV export",
        },
      ],
      keyActions: [
        "Require org-wide 2FA",
        "Configure IP allow-list",
        "Place Legal Hold",
        "Export/erase GDPR data",
        "Export Audit Log CSV",
      ],
      outcome:
        "Audit-ready tenant security with zero plaintext storage of sensitive HR/Payroll secrets.",
    },
    keywords: [
      "security",
      "2fa",
      "two-factor",
      "ip allow-list",
      "csp",
      "encryption",
      "gdpr",
      "legal hold",
      "audit log",
    ],
    sections: [
      {
        id: "auth-and-network",
        title: "Authentication & Network Controls",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "Email Two-Factor Authentication",
                body: "Members can enable 2FA personally, or Admins can enforce an organization-wide 'Require two-factor' policy.",
              },
              {
                title: "Recent-sign-in verification",
                body: "High-risk operations (deleting an organization, transferring ownership, changing security settings) require a recent sign-in.",
              },
              {
                title: "IP Allow-List",
                body: "Restrict workspace access to approved CIDR ranges in Admin -> Network.",
              },
              {
                title: "Strict CSP & Rate Limits",
                body: "Every page response receives a fresh cryptographic nonce in Content-Security-Policy, paired with database-backed rate limiting on auth and API endpoints.",
              },
            ],
          },
        ],
      },
      {
        id: "encryption-and-gdpr",
        title: "Field-Level Encryption, GDPR & Legal Hold",
        blocks: [
          {
            type: "paragraph",
            text: "Highly sensitive fields—such as HR leave reasons and Payroll bank details—are encrypted at the application layer with FIELD_ENCRYPTION_KEY (32 bytes) before persistence.",
          },
          {
            type: "table",
            headers: ["Control", "Where", "Behavior"],
            rows: [
              [
                "Personal data export / erase",
                "Settings -> Profile",
                "Members can export or request erasure of their own personal data.",
              ],
              [
                "Admin GDPR export / erase",
                "Admin -> Retention",
                "Admins can export or erase a specific person's data across the org.",
              ],
              [
                "Data retention policies",
                "Admin -> Retention",
                "Automatically purge expired records on schedule.",
              ],
              [
                "Legal hold",
                "Admin -> Retention",
                "Freezes matching records so neither users nor retention jobs can delete them.",
              ],
              [
                "Audit Log CSV export",
                "Settings / Admin -> Audit Log",
                "Filterable, immutable trail exportable to CSV.",
              ],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "platform/search-and-notifications",
    group: "platform",
    title: "Command Palette Search (⌘K) & Notifications",
    shortTitle: "Search & Notifications",
    summary:
      "Permission-aware global search across projects, tasks, docs, people, and pages, paired with an in-app notification inbox and mention emails.",
    badge: "Platform",
    readingMinutes: 4,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Jump to any project, task, doc, person, or page via ⌘K (strictly permission-filtered) and triage @mentions, assignments, and unblocked tasks in your Inbox.",
      audience: "All workspace members.",
      routes: [
        { path: "/inbox", label: "Notification inbox" },
        {
          path: "/settings/account/notifications",
          label: "Delivery preferences",
        },
      ],
      keyActions: [
        "Open ⌘K command palette",
        "Filter search by entity",
        "Mark notifications read",
        "Toggle mention emails",
      ],
      outcome:
        "Fast keyboard-first navigation without leaking private project records in search.",
    },
    keywords: [
      "search",
      "command palette",
      "cmd+k",
      "notifications",
      "inbox",
      "mentions",
    ],
    sections: [
      {
        id: "command-palette",
        title: "Global Command Palette (⌘K)",
        blocks: [
          {
            type: "paragraph",
            text: "Press ⌘K (Mac) or Ctrl+K (Windows/Linux) anywhere inside the workspace to jump to projects, tasks, docs, people, or module pages. Results are filtered in real time by the signed-in user's permissions.",
          },
          {
            type: "shortcuts",
            items: [
              {
                keys: ["⌘", "K"],
                action: "Open workspace command palette",
                scope: "Workspace",
              },
              {
                keys: ["Ctrl", "K"],
                action: "Open workspace command palette (Windows/Linux)",
                scope: "Workspace",
              },
              { keys: ["Esc"], action: "Close palette", scope: "Modal" },
            ],
          },
        ],
      },
      {
        id: "notifications",
        title: "In-App Inbox & Email Preferences",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "In-app inbox (/inbox)",
                body: "Aggregates @mentions, task assignments, comment replies, and newly unblocked tasks.",
              },
              {
                title: "Per-person preferences",
                body: "Tune which event categories trigger in-app alerts or email notifications (such as mention emails).",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "platform/automations",
    group: "platform",
    title: "Automations & SLA Escalation",
    shortTitle: "Automations",
    summary:
      "Build no-code workspace rules that react to task, subtask, blocker, due-date, and chat events to update state, assign people, or notify channels.",
    badge: "Platform",
    readingMinutes: 5,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Automate repetitive triage and handoffs using event triggers (task status, subtasks done, blockers resolved, due dates, chat keywords) paired with instant workspace actions.",
      audience: "Project leads, Support managers, and Admins.",
      routes: [
        {
          path: "/settings/organization/automations",
          label: "Automation rules builder",
        },
      ],
      keyActions: [
        "Create trigger-action rule",
        "Auto-assign or change status",
        "Post alert to Chat channel",
        "Escalate SLA breaches",
      ],
      outcome:
        "Consistent handoffs and proactive SLA escalation without custom scripts.",
    },
    keywords: [
      "automations",
      "triggers",
      "actions",
      "sla",
      "escalation",
      "rules",
    ],
    sections: [
      {
        id: "triggers-and-actions",
        title: "Supported Triggers & Actions",
        blocks: [
          {
            type: "table",
            headers: ["Triggers", "Actions"],
            rows: [
              ["Task status changed", "Change task status"],
              ["All subtasks completed", "Assign task to person or team"],
              ["All blockers resolved", "Set task priority"],
              ["Task created", "Post a message to a Chat channel"],
              ["Due date approaching", "Create a follow-up task"],
              ["Chat message contains keyword", "Trigger SLA escalation"],
            ],
          },
          {
            type: "callout",
            variant: "tip",
            title: "Combine with Tickets SLAs",
            body: "Use Ticket SLA due times alongside task automations to alert an escalation channel before a high-priority customer issue breaches its target.",
          },
        ],
      },
    ],
  },
  {
    slug: "platform/ai",
    group: "platform",
    title: "Optional AI Features (Anthropic)",
    shortTitle: "Optional AI",
    summary:
      "Privacy-first AI capabilities powered by an optional Anthropic API key: off by default until an admin enables them.",
    badge: "Optional",
    readingMinutes: 4,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Anthropic-powered semantic search, story-point estimates, ticket triage/summaries, chat catch-up/translation, meeting recaps, and living specs—strictly off unless configured and enabled by an Admin.",
      audience: "Admins and self-hosters evaluating AI privacy.",
      routes: [
        { path: "/settings/organization/general", label: "Admin AI toggle" },
      ],
      keyActions: [
        "Set ANTHROPIC_API_KEY",
        "Enable AI per org",
        "Generate Living Spec",
        "Summarize chat/tickets/meetings",
      ],
      outcome:
        "Zero external AI calls by default; full admin opt-in control when enabled.",
    },
    keywords: [
      "ai",
      "anthropic",
      "semantic search",
      "story points",
      "ticket triage",
      "catch-up",
      "living spec",
    ],
    sections: [
      {
        id: "opt-in-model",
        title: "Opt-In Architecture",
        blocks: [
          {
            type: "callout",
            variant: "note",
            title: "Off by default",
            body: "AI features are completely disabled unless ANTHROPIC_API_KEY is configured on the server AND an organization Admin explicitly turns AI on in workspace settings.",
          },
          {
            type: "table",
            caption: "Capabilities enabled when AI is turned on",
            headers: ["Module", "AI Capability"],
            rows: [
              ["Search", "Semantic search across workspace knowledge."],
              [
                "Tasks",
                "Story-point estimation suggestions from task context.",
              ],
              [
                "Tickets",
                "Automated ticket triage and concise ticket summaries.",
              ],
              ["Chat", "Channel catch-up digests and message translation."],
              [
                "Calendar / Meetings",
                "Structured meeting recaps from shared notes.",
              ],
              ["Docs", "Living Spec generator linked to active tasks."],
            ],
          },
        ],
      },
    ],
  },
];
