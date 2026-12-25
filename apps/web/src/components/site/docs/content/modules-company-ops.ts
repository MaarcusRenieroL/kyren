import type { DocPage } from "../types";

export const MODULES_COMPANY_OPS_PAGES: DocPage[] = [
  {
    slug: "modules/tickets",
    group: "modules",
    moduleId: "tickets",
    title: "Tickets & Public Help Centre",
    shortTitle: "Tickets",
    summary:
      "Customer help desk with SLA targets, round-robin assignment, email-to-ticket, passwordless customer portal, public intake forms, and a versioned Help Centre.",
    badge: "Talk",
    readingMinutes: 8,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Triage customer issues in /tickets with priority SLA timers, out-of-office-aware round-robin assignment, internal notes, Task linking, passwordless Customer Portal (/support/[token]), Intake Forms (/forms/[token]), and a versioned Help Centre (/help/[org]).",
      audience: "Support teams, Customer Success, and Engineering escalation.",
      routes: [
        { path: "/tickets", label: "Queue tabs & SLA flags" },
        { path: "/tickets/[id]", label: "Replies, internal notes & Tasks" },
        { path: "/tickets/settings", label: "SLAs, round-robin & forms" },
        { path: "/support/[token]", label: "Passwordless Customer Portal" },
        { path: "/forms/[token]", label: "Public Intake Forms" },
        { path: "/help/[org]", label: "Public Help Centre" },
      ],
      keyActions: [
        "Triage queue tabs",
        "Auto-assign via round-robin",
        "Post internal note",
        "Link ticket to Task",
        "Configure priority SLAs",
        "Publish Help Centre articles",
      ],
      outcome:
        "Zero missed SLAs and seamless customer-to-engineering escalation.",
    },
    keywords: [
      "tickets",
      "help desk",
      "sla",
      "round-robin",
      "customer portal",
      "intake forms",
      "help centre",
      "email to ticket",
    ],
    video: {
      moduleSlug: "tickets",
      title: "Tickets: Queue, detail, SLAs & Help Centre",
      caption:
        "Triage queue tabs, inspect ticket details and internal notes, and configure SLAs, intake forms, and Help Centre settings.",
      durationLabel: "0:28 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Ticket queue & SLA tabs",
          detail:
            "Triage Mine, Unassigned, Open, Pending, Resolved, and Spam queues with SLA timers.",
        },
        {
          time: "0:16",
          seconds: 16,
          title: "Help desk settings, SLAs & forms",
          detail:
            "Configure priority SLA targets, round-robin rules, intake forms, and Help Centre.",
        },
      ],
    },
    sections: [
      {
        id: "pages-covered",
        title: "Page-by-Page Breakdown",
        blocks: [
          {
            type: "table",
            headers: ["Route", "Surface", "What you see & do"],
            rows: [
              [
                "/tickets",
                "Agent Queue",
                "Tabs for Mine, Unassigned, Open, Pending, Resolved, Spam; priority & SLA overdue indicators.",
              ],
              [
                "/tickets/[id]",
                "Ticket Detail",
                "Customer thread, private internal notes, assignee, linked Tasks, AI summary.",
              ],
              [
                "/tickets/settings",
                "Help Desk Settings",
                "SLA targets per priority, round-robin rules (skips OOO), intake forms, Help Centre articles.",
              ],
              [
                "/support/[token]",
                "Customer Portal",
                "Private tokenized link where customers track & reply without creating an account.",
              ],
              [
                "/forms/[token]",
                "Intake Form",
                "Public submission form creating structured tickets directly in the queue.",
              ],
              [
                "/help/[org]",
                "Help Centre",
                "Public knowledge base with article version history and restore.",
              ],
            ],
          },
        ],
      },
      {
        id: "permissions",
        title: "Roles & Permissions",
        blocks: [
          {
            type: "permissions",
            rows: [
              { action: "View & reply to tickets", levels: [2, 2, 2, 0] },
              {
                action: "Write internal notes & link tasks",
                levels: [2, 2, 2, 0],
              },
              { action: "Configure SLAs & intake forms", levels: [2, 2, 0, 0] },
              {
                action: "Publish / restore Help Centre articles",
                levels: [2, 2, 2, 0],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/hr",
    group: "modules",
    moduleId: "hr",
    title: "HR (People Directory & Time Off)",
    shortTitle: "HR",
    summary:
      "People directory with reporting lines, org chart, departments, CSV import, and automated time-off allowances, monthly accruals, carry-over, approvals, and calendar sync.",
    badge: "Company",
    readingMinutes: 6,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Maintain your People Directory (/hr) and Org Chart (/hr/org-chart), bulk-import staff via CSV (/hr/import), and run encrypted Time Off requests & accruals (/hr/leave) that sync straight to Calendar and Ticket round-robin.",
      audience: "People Ops, Managers, and all employees.",
      routes: [
        { path: "/hr", label: "People directory" },
        { path: "/hr/org-chart", label: "Reporting org chart" },
        { path: "/hr/leave", label: "Time off & balances" },
        { path: "/hr/import", label: "CSV employee import" },
      ],
      keyActions: [
        "Browse people & managers",
        "Inspect org chart",
        "Request time off",
        "Approve / reject leave",
        "Configure annual accrual",
        "Bulk import CSV",
      ],
      outcome:
        "Accurate reporting lines, live leave balances, and automatic Calendar/Ticket availability sync.",
    },
    keywords: [
      "hr",
      "people directory",
      "org chart",
      "time off",
      "leave",
      "accrual",
      "carry-over",
      "managers",
      "csv import",
    ],
    video: {
      moduleSlug: "hr",
      title: "HR: Directory, org chart, leave & CSV import",
      caption:
        "Walk through the People directory, interactive Org Chart, Time Off balances/approvals, and CSV import.",
      durationLabel: "0:52 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "People directory",
          detail:
            "View organization members, managers, departments, locations, and start dates.",
        },
        {
          time: "0:12",
          seconds: 12,
          title: "Organization chart",
          detail: "Inspect reporting hierarchy across teams and departments.",
        },
        {
          time: "0:26",
          seconds: 26,
          title: "Time off, allowances & approvals",
          detail:
            "Track annual allowances, monthly accruals, carry-over, and leave requests.",
        },
        {
          time: "0:38",
          seconds: 38,
          title: "HR CSV import",
          detail: "Bulk-import employee records from CSV.",
        },
      ],
    },
    sections: [
      {
        id: "pages-covered",
        title: "Page-by-Page Breakdown",
        blocks: [
          {
            type: "table",
            headers: ["Route", "Page", "What you see & do"],
            rows: [
              [
                "/hr",
                "People Directory",
                "Filterable directory with manager, department, location, and start/end dates.",
              ],
              [
                "/hr/org-chart",
                "Org Chart",
                "Visual reporting hierarchy across the organization.",
              ],
              [
                "/hr/leave",
                "Time Off",
                "Personal allowance/accrual/carry-over balance, leave request form, manager approval queue.",
              ],
              [
                "/hr/import",
                "CSV Import",
                "Upload & validate employee directory CSV rows.",
              ],
            ],
          },
        ],
      },
      {
        id: "time-off",
        title: "Field-Level Encryption & Calendar Sync",
        blocks: [
          {
            type: "callout",
            variant: "security",
            title: "Field-level encryption",
            body: "Sensitive leave reasons are encrypted at rest using AES-256-GCM (FIELD_ENCRYPTION_KEY) before being written to Postgres. Approved leave automatically appears on Calendar and marks the person away for Ticket round-robin.",
          },
        ],
      },
      {
        id: "permissions",
        title: "Roles & Permissions",
        blocks: [
          {
            type: "permissions",
            rows: [
              { action: "View people directory", levels: [2, 2, 2, 0] },
              { action: "Request own time off", levels: [2, 2, 2, 0] },
              {
                action: "Approve / reject leave",
                levels: [2, 2, 1, 0],
                note: "Managers for direct reports",
              },
              {
                action: "Manage allowances & CSV import",
                levels: [2, 2, 0, 0],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/payroll",
    group: "modules",
    moduleId: "payroll",
    title: "Payroll",
    shortTitle: "Payroll",
    summary:
      "Salary change history, scheduled and off-cycle pay runs, bonuses and deductions, mandatory two-person approval, employee payslips, and audited CSV exports.",
    badge: "Company",
    readingMinutes: 7,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Manage salary ledgers, assemble scheduled or off-cycle pay runs (/payroll, /payroll/[id]) with bonuses and deductions, enforce two-person approval before marking paid, and issue employee payslips (/payslip/[id]).",
      audience:
        "Finance, Payroll Admins, Approvers, and Employees (own payslips).",
      routes: [
        { path: "/payroll", label: "Pay runs & salary ledger" },
        { path: "/payroll/[id]", label: "Run detail, approval & CSV" },
        { path: "/payslip/[id]", label: "Employee printable payslip" },
      ],
      keyActions: [
        "Record salary change",
        "Create regular / off-cycle run",
        "Add bonuses & deductions",
        "Complete two-person approval",
        "Mark paid & issue payslips",
        "Export audited CSV",
      ],
      outcome:
        "Dual-controlled payroll execution with encrypted bank details and full auditability.",
    },
    keywords: [
      "payroll",
      "pay run",
      "salary",
      "two-person approval",
      "payslips",
      "csv export",
      "encryption",
    ],
    video: {
      moduleSlug: "payroll",
      title: "Payroll: Pay runs, dual approval & payslips",
      caption:
        "Review salary ledgers, assemble pay runs, enforce two-person approval, and inspect employee payslips.",
      durationLabel: "0:25 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Pay runs & salary ledger",
          detail:
            "Review scheduled and off-cycle pay runs alongside salary history.",
        },
        {
          time: "0:17",
          seconds: 17,
          title: "Two-person approval & payslips",
          detail:
            "Inspect run line items, bonuses, deductions, dual approval, and audited CSV export.",
        },
      ],
    },
    sections: [
      {
        id: "pages-covered",
        title: "Page-by-Page Breakdown",
        blocks: [
          {
            type: "table",
            headers: ["Route", "Page", "What you see & do"],
            rows: [
              [
                "/payroll",
                "Payroll Home",
                "Salary change history, regular & off-cycle pay runs, launch new run.",
              ],
              [
                "/payroll/[id]",
                "Pay Run Detail",
                "Per-employee line items, bonuses, deductions, two-person approval sign-off, Mark Paid, audited CSV export.",
              ],
              [
                "/payslip/[id]",
                "Employee Payslip",
                "Individual printable payslip for the signed-in employee.",
              ],
            ],
          },
        ],
      },
      {
        id: "pay-runs",
        title: "Two-Person Approval & Encryption",
        blocks: [
          {
            type: "callout",
            variant: "security",
            title: "Dual control & encrypted bank details",
            body: "The person who prepares a pay run cannot be its sole approver. Employee bank details use AES-256-GCM field encryption at rest, and every payroll CSV export writes an entry to the Audit Log.",
          },
        ],
      },
      {
        id: "permissions",
        title: "Roles & Permissions",
        blocks: [
          {
            type: "permissions",
            rows: [
              {
                action: "View own payslips",
                levels: [2, 2, 1, 0],
                note: "Own payslips only",
              },
              { action: "Prepare pay runs & salaries", levels: [2, 2, 0, 0] },
              {
                action: "Second-person approve & mark paid",
                levels: [2, 2, 0, 0],
              },
              { action: "Export payroll CSV", levels: [2, 2, 0, 0] },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/admin",
    group: "modules",
    moduleId: "admin",
    title: "Admin (Security, API Keys, Webhooks & Retention)",
    shortTitle: "Admin",
    summary:
      "Workspace-level governance across 8 dedicated routes: overview, usage metrics, security posture, API keys, webhooks with delivery logs, IP allow-lists, data retention, legal hold, and custom task fields.",
    badge: "Core",
    readingMinutes: 8,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Admin (/admin/*) centralizes organization-wide security, network IP allow-lists, zk_live_ API keys, outgoing webhooks, GDPR retention & legal hold, usage metrics, and custom task fields.",
      audience: "Organization Owners and Admins.",
      routes: [
        { path: "/admin", label: "Admin overview" },
        { path: "/admin/usage", label: "Seats & storage usage" },
        { path: "/admin/security", label: "2FA & security posture" },
        { path: "/admin/api-keys", label: "zk_live_ API keys" },
        { path: "/admin/webhooks", label: "Webhooks & delivery logs" },
        { path: "/admin/network", label: "IP allow-list (CIDR)" },
        { path: "/admin/retention", label: "GDPR & Legal Hold" },
        { path: "/admin/task-fields", label: "Custom task fields" },
      ],
      keyActions: [
        "Enforce org-wide 2FA",
        "Issue & revoke zk_live_ keys",
        "Register webhooks & inspect logs",
        "Restrict access by IP CIDR",
        "Configure retention & Legal Hold",
        "Add custom task fields",
      ],
      outcome:
        "Enterprise-grade governance, programmatic integrations, and compliance controls in one console.",
    },
    keywords: [
      "admin",
      "api keys",
      "webhooks",
      "ip allow-list",
      "data retention",
      "legal hold",
      "custom fields",
      "usage",
    ],
    video: {
      moduleSlug: "admin",
      title: "Admin: Overview, security, API keys, webhooks & retention",
      caption:
        "Tour all 8 Admin routes: overview, usage, security, network IP allow-list, API keys, webhooks, retention, and custom task fields.",
      durationLabel: "1:29 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Admin overview & usage",
          detail:
            "Inspect workspace seats, storage footprint, and security posture.",
        },
        {
          time: "0:22",
          seconds: 22,
          title: "Security & IP allow-list",
          detail:
            "Enforce 2FA policies and restrict access by CIDR network ranges.",
        },
        {
          time: "0:44",
          seconds: 44,
          title: "API keys & outgoing webhooks",
          detail:
            "Issue zk_live_ bearer keys and inspect webhook delivery logs.",
        },
        {
          time: "1:04",
          seconds: 64,
          title: "Data retention, legal hold & custom fields",
          detail:
            "Manage GDPR exports, legal hold locks, and custom task fields.",
        },
      ],
    },
    sections: [
      {
        id: "admin-tabs",
        title: "Page-by-Page Breakdown",
        blocks: [
          {
            type: "table",
            headers: ["Route", "Section", "What you configure"],
            rows: [
              [
                "/admin",
                "Overview",
                "Setup checklist, security summary, and quick links.",
              ],
              [
                "/admin/usage",
                "Usage",
                "Workspace seat counts, storage footprint, and active module adoption.",
              ],
              [
                "/admin/security",
                "Security",
                "Organization-wide 2FA policy, recent sign-in enforcement, and audit log exports.",
              ],
              [
                "/admin/api-keys",
                "API Keys",
                "Create, scope, and revoke zk_live_... bearer tokens for /api/v1.",
              ],
              [
                "/admin/webhooks",
                "Webhooks",
                "Register outgoing HTTPS endpoints and inspect per-delivery payloads and response codes.",
              ],
              [
                "/admin/network",
                "Network",
                "Configure an organization IP allow-list (CIDR ranges) enforced on workspace requests.",
              ],
              [
                "/admin/retention",
                "Data Retention & Legal Hold",
                "Automated retention windows, GDPR export/erase, and legal hold locks.",
              ],
              [
                "/admin/task-fields",
                "Task Fields",
                "Add custom typed fields (text, number, select, date) available across Tasks.",
              ],
            ],
          },
        ],
      },
      {
        id: "permissions",
        title: "Roles & Permissions",
        blocks: [
          {
            type: "permissions",
            rows: [
              { action: "View Admin console", levels: [2, 2, 0, 0] },
              { action: "Manage API keys & webhooks", levels: [2, 2, 0, 0] },
              {
                action: "Configure IP allow-list & legal hold",
                levels: [2, 2, 0, 0],
              },
            ],
          },
        ],
      },
      {
        id: "links",
        title: "Related Developer & Security Guides",
        blocks: [
          {
            type: "links",
            items: [
              {
                label: "REST API Reference",
                href: "/documentation/developers/rest-api",
                description:
                  "Authenticate with zk_live_ keys and query /api/v1 endpoints.",
              },
              {
                label: "Webhooks & Signature Verification",
                href: "/documentation/developers/webhooks",
                description: "Verify webhook signatures and debug deliveries.",
              },
              {
                label: "Security & Compliance",
                href: "/documentation/platform/security-and-compliance",
                description: "Deep dive into 2FA, encryption, GDPR, and CSP.",
              },
            ],
          },
        ],
      },
    ],
  },
];
