import type { DocPage } from "../types";

export const MODULES_CORE_WORK_PAGES: DocPage[] = [
  {
    slug: "modules/dashboard",
    group: "modules",
    moduleId: "dashboard",
    title: "Dashboard (Today & Overview)",
    shortTitle: "Dashboard",
    summary:
      "Your daily command center: focus task with a live timer, day progress, upcoming queue, team pulse, and permission-scoped organization Overview metrics.",
    badge: "Core",
    readingMinutes: 7,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Every member starts on Today (/dashboard) with one pinned focus task, a live start/pause/done timer, and their next 7 days of work. Owners and Admins also get Overview (/overview) for workspace-wide delivery metrics.",
      audience: "All workspace members (Today) and Owners / Admins (Overview).",
      routes: [
        { path: "/dashboard", label: "Personal Today view" },
        { path: "/overview", label: "Organization Overview (Admin)" },
      ],
      keyActions: [
        "Pin focus task",
        "Start / pause / complete timer",
        "Inspect what's next",
        "Check team pulse",
        "Review org health metrics",
      ],
      outcome:
        "Daily focus and time tracking for individuals, plus permission-safe health visibility for leadership.",
    },
    keywords: [
      "dashboard",
      "today",
      "overview",
      "focus timer",
      "team pulse",
      "metrics",
    ],
    video: {
      moduleSlug: "dashboard",
      title: "Dashboard: Today & Overview walkthrough",
      caption:
        "Switch between your personal Today focus view and the organization-wide Overview analytics.",
      durationLabel: "0:26 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Today focus & active timer",
          detail:
            "Open Today to see your pinned focus task, live timer, and day progress.",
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
            "Switch to Overview for workspace-wide done, open, overdue, and per-project health metrics.",
        },
      ],
    },
    sections: [
      {
        id: "pages-covered",
        title: "Page-by-Page Breakdown",
        summary: "Every route under Dashboard and what you can do on each.",
        blocks: [
          {
            type: "table",
            headers: ["Route", "Page", "What you see", "Primary actions"],
            rows: [
              [
                "/dashboard",
                "Today",
                "Pinned focus task card with live timer, day completion progress bar, What's Next queue, Recent Work list, Team Pulse, and 7-day completion chart.",
                "Pin/switch focus task, start/pause/done timer, jump to next task or recent doc.",
              ],
              [
                "/overview",
                "Overview",
                "Organization totals (done, open, overdue, docs edited, active people), tasks done per team per day, per-project health cards, and recent activity feed.",
                "Filter/inspect team velocity, drill into at-risk projects, audit recent workspace events.",
              ],
            ],
          },
        ],
      },
      {
        id: "today-view",
        title: "Today View & Focus Timer",
        summary:
          "Every member opens Today to see what needs attention right now without digging through project boards.",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "Focus task & live timer",
                body: "Pin one active task to the top of Today. Start, pause, or mark it Done; elapsed minutes are recorded automatically on the task's time log and weekly timesheet.",
              },
              {
                title: "Day's progress & last 7 days",
                body: "Visual progress bar of today's completed vs. remaining items alongside a 7-day personal completion sparkline.",
              },
              {
                title: "What's next & recent work",
                body: "Ordered queue of upcoming tasks by due date and priority (rendered in your local time zone), plus quick-jump links to recently touched docs and projects.",
              },
              {
                title: "Team pulse",
                body: "Lightweight visibility into who is currently out of office or focused on active sprints.",
              },
            ],
          },
        ],
      },
      {
        id: "overview-view",
        title: "Organization Overview",
        summary:
          "Available to Owners and Admins for workspace-wide health monitoring—strictly scoped to the viewer's permissions.",
        blocks: [
          {
            type: "paragraph",
            text: "Overview aggregates workspace numbers (completed, open, overdue tasks, docs edited, active people), tasks completed per team per day, per-project health status, and the recent activity stream. Private projects the viewer cannot access are never leaked in counts.",
          },
        ],
      },
      {
        id: "actions-reference",
        title: "Action-by-Action Reference",
        blocks: [
          {
            type: "table",
            headers: ["Action", "Where", "Side effects & audit"],
            rows: [
              [
                "Start / Pause Focus Timer",
                "/dashboard",
                "Persists running timer state server-side; writes time-log entry on pause or completion.",
              ],
              [
                "Mark Focus Task Done",
                "/dashboard",
                "Updates task status to Done, stops timer, increments day progress, writes to Audit Log.",
              ],
              [
                "Open Project Health Card",
                "/overview",
                "Navigates directly to /projects/[slug] for any project the viewer can access.",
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
              {
                action: "View personal Today",
                levels: [2, 2, 2, 1],
                note: "Guests see only shared items",
              },
              { action: "Use focus timer", levels: [2, 2, 2, 0] },
              { action: "View organization Overview", levels: [2, 2, 0, 0] },
              { action: "View team workload pulse", levels: [2, 2, 2, 0] },
            ],
          },
        ],
      },
      {
        id: "connected",
        title: "Connected Modules",
        blocks: [
          {
            type: "links",
            items: [
              {
                label: "Tasks",
                href: "/documentation/modules/tasks",
                description:
                  "Focus tasks and timers sync bidirectionally with Tasks.",
              },
              {
                label: "Projects",
                href: "/documentation/modules/projects",
                description:
                  "Overview health cards roll up directly from Projects.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/settings",
    group: "modules",
    moduleId: "settings",
    title: "Settings & Workspace Configuration",
    shortTitle: "Settings",
    summary:
      "Complete control over personal account security, notifications, appearance, organization members, teams, invitations, module toggles, custom roles, audit log, automations, and danger zone.",
    badge: "Core",
    readingMinutes: 10,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Settings splits cleanly into Personal Account (/settings/account/*) for every user and Organization Governance (/settings/organization/*) for Owners and Admins—covering 2FA, teams, invitations, module dependencies, RBAC + Access Check, audit logs, and automations.",
      audience:
        "Every user (Account settings) and Owners / Admins (Organization settings).",
      routes: [
        { path: "/settings", label: "Settings index" },
        { path: "/settings/account/profile", label: "Profile & GDPR export" },
        { path: "/settings/account/security", label: "Password & 2FA" },
        {
          path: "/settings/account/notifications",
          label: "Notification rules",
        },
        { path: "/settings/account/appearance", label: "Theme & density" },
        { path: "/settings/organization", label: "Org summary" },
        {
          path: "/settings/organization/general",
          label: "Org name, slug & AI",
        },
        { path: "/settings/organization/members", label: "Members & OOO" },
        { path: "/settings/organization/teams", label: "Teams & workload" },
        {
          path: "/settings/organization/invitations",
          label: "Single & bulk invites",
        },
        {
          path: "/settings/organization/modules",
          label: "14-module switchboard",
        },
        { path: "/settings/organization/roles", label: "Custom roles" },
        {
          path: "/settings/organization/roles/assignments",
          label: "Role assignments",
        },
        {
          path: "/settings/organization/roles/access-check",
          label: "Access Check",
        },
        { path: "/settings/organization/roles/log", label: "Permission log" },
        { path: "/settings/organization/audit-log", label: "Audit log & CSV" },
        {
          path: "/settings/organization/automations",
          label: "Automation rules",
        },
        {
          path: "/settings/organization/danger",
          label: "Transfer & delete org",
        },
      ],
      keyActions: [
        "Enable email 2FA",
        "Manage members & OOO",
        "Balance team workload",
        "Send bulk invitations",
        "Toggle modules",
        "Build custom roles & overrides",
        "Run Access Check",
        "Export Audit Log CSV",
      ],
      outcome:
        "Self-service account hygiene and auditable organization governance.",
    },
    keywords: [
      "settings",
      "profile",
      "teams",
      "workload balancer",
      "modules",
      "danger zone",
      "transfer ownership",
      "access check",
    ],
    video: {
      moduleSlug: "settings",
      title: "Settings & Workspace Admin walkthrough",
      caption:
        "Tour every personal and organization settings page: security, members, teams, modules, roles, Access Check, audit log, and automations.",
      durationLabel: "2:33 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Account profile & security",
          detail:
            "Manage profile details, password, and email two-factor authentication.",
        },
        {
          time: "0:19",
          seconds: 19,
          title: "Notifications & appearance",
          detail: "Configure mention alerts and light/dark/system appearance.",
        },
        {
          time: "0:35",
          seconds: 35,
          title: "Members, teams & invitations",
          detail:
            "Manage workspace members, out-of-office status, teams, and invitations.",
        },
        {
          time: "1:02",
          seconds: 62,
          title: "Modules, roles & Access Check",
          detail:
            "Toggle modules, edit custom roles, and test Access Check explanations.",
        },
        {
          time: "1:38",
          seconds: 98,
          title: "Audit log, automations & danger zone",
          detail:
            "Filter audit events, build automation rules, or manage org transfer.",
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
            headers: ["Route", "Purpose", "Key controls"],
            rows: [
              [
                "/settings/account/profile",
                "Personal profile",
                "Edit name/avatar, download personal GDPR data export, erase account.",
              ],
              [
                "/settings/account/security",
                "Account security",
                "Change password, toggle email 2FA, review active sessions.",
              ],
              [
                "/settings/account/notifications",
                "Notification rules",
                "Per-event toggles for in-app inbox vs. mention emails.",
              ],
              [
                "/settings/account/appearance",
                "Appearance",
                "Light, Dark, or System theme synced across workspace.",
              ],
              [
                "/settings/organization/general",
                "General org",
                "Organization name, URL slug, and optional AI opt-in toggle.",
              ],
              [
                "/settings/organization/members",
                "Members",
                "Change roles, set Out of Office, remove members (Owner required for Admins).",
              ],
              [
                "/settings/organization/teams",
                "Teams",
                "Create teams, manage /teams/[teamId] rosters, view Workload Balancer.",
              ],
              [
                "/settings/organization/invitations",
                "Invitations",
                "Send single or bulk invites, resend pending links, revoke tokens.",
              ],
              [
                "/settings/organization/modules",
                "Modules",
                "Enable/disable modules with dependency confirmation dialogs.",
              ],
              [
                "/settings/organization/roles",
                "Roles & Access",
                "Manage system + custom roles (/roles/[id]), assignments, Access Check, permission log.",
              ],
              [
                "/settings/organization/audit-log",
                "Audit Log",
                "Filterable workspace event stream with CSV export.",
              ],
              [
                "/settings/organization/automations",
                "Automations",
                "Create trigger-action rules and SLA escalations.",
              ],
              [
                "/settings/organization/danger",
                "Danger Zone",
                "Transfer ownership or permanently delete organization (recent sign-in required).",
              ],
            ],
          },
        ],
      },
      {
        id: "org-settings",
        title: "Key Workflows & Guardrails",
        blocks: [
          {
            type: "callout",
            variant: "security",
            title: "Recent sign-in & Admin-on-Admin guardrails",
            body: "Dangerous actions (transferring ownership, deleting the organization, changing security policies) require a fresh authentication check. Admins cannot modify or remove other Admins—only the Owner can.",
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
              { action: "Edit own profile & 2FA", levels: [2, 2, 2, 1] },
              {
                action: "Manage members & teams",
                levels: [2, 2, 0, 0],
                note: "Admins cannot act on other Admins",
              },
              { action: "Toggle modules & custom roles", levels: [2, 2, 0, 0] },
              {
                action: "Transfer ownership / delete org",
                levels: [2, 0, 0, 0],
                note: "Owner only",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/projects",
    group: "modules",
    moduleId: "projects",
    title: "Projects",
    shortTitle: "Projects",
    summary:
      "Organize delivery with custom key prefixes (KYR-1), team ownership, visibility scopes, Gantt timelines, critical path analysis, dependency graphs, linked docs, and project-level settings.",
    badge: "Work",
    readingMinutes: 8,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Projects group tasks, specs, and discussions under a short key prefix (e.g. KYR) and enforce visibility (Everyone, Owning team, or Only added people). Each project includes Gantt timelines, critical path, dependency graphs, and dedicated settings.",
      audience: "Project leads, Engineering/Product teams, and Admins.",
      routes: [
        { path: "/projects", label: "Projects directory" },
        { path: "/projects/[slug]", label: "Project workspace & tabs" },
        {
          path: "/projects/[slug]/settings/general",
          label: "Project general settings",
        },
        {
          path: "/projects/[slug]/settings/access",
          label: "Visibility & project roles",
        },
        { path: "/projects/[slug]/settings/danger", label: "Archive & delete" },
      ],
      keyActions: [
        "Create project with key prefix",
        "Set visibility scope",
        "Inspect Gantt & critical path",
        "View dependency graph",
        "Link docs & discussion thread",
        "Archive (read-only) or delete",
      ],
      outcome:
        "Clear ownership boundaries, schedule visibility, and automatic key numbering across all tasks.",
    },
    keywords: [
      "projects",
      "key prefix",
      "gantt",
      "critical path",
      "dependency graph",
      "visibility",
      "archive",
    ],
    video: {
      moduleSlug: "projects",
      title: "Projects: Timeline, critical path & visibility",
      caption:
        "Browse the projects directory, open project tabs (Summary, Tasks, Timeline, Docs), and configure project access.",
      durationLabel: "0:25 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Projects directory",
          detail:
            "Browse active and archived projects with key prefixes, visibility badges, and owners.",
        },
        {
          time: "0:11",
          seconds: 11,
          title: "Project detail & tabs",
          detail:
            "Open a project to inspect summary, tasks, linked docs, Gantt timeline, and critical path.",
        },
        {
          time: "0:18",
          seconds: 18,
          title: "Project settings & access",
          detail:
            "Configure visibility (Everyone / Owning team / Added people) and project roles.",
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
                "/projects",
                "Directory",
                "Filterable list of active/archived projects, favorites, key prefixes, and New Project dialog.",
              ],
              [
                "/projects/[slug]",
                "Project Detail",
                "Tabs for Summary, Brief, Contributors, Tasks, Linked Docs, Gantt Timeline, Critical Path, Dependency Graph, and Linked Thread.",
              ],
              [
                "/projects/[slug]/settings/general",
                "General",
                "Edit project name, description, key prefix, and owning team.",
              ],
              [
                "/projects/[slug]/settings/access",
                "Access",
                "Switch visibility (Everyone / Owning team / Added people) and manage project-level roles.",
              ],
              [
                "/projects/[slug]/settings/danger",
                "Danger Zone",
                "Archive project into read-only mode or permanently delete.",
              ],
            ],
          },
        ],
      },
      {
        id: "visibility-and-keys",
        title: "Key Prefixes & Visibility Scopes",
        blocks: [
          {
            type: "paragraph",
            text: "Each project has a unique uppercase prefix (for example KYR) so tasks receive readable identifiers like KYR-1, KYR-2. You control who can see the project using three visibility modes:",
          },
          {
            type: "table",
            headers: ["Visibility mode", "Who can view", "Typical use"],
            rows: [
              [
                "Everyone",
                "All organization members",
                "Company-wide initiatives and shared roadmaps.",
              ],
              [
                "Owning team",
                "Members of the assigned team",
                "Department or squad-specific delivery.",
              ],
              [
                "Only added people",
                "Explicit project contributors & Admins/Owner",
                "Confidential launches, security reviews, or M&A.",
              ],
            ],
          },
        ],
      },
      {
        id: "planning-views",
        title: "Gantt Timeline, Critical Path & Dependency Graph",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "Gantt Timeline",
                body: "Visualizes task start/due ranges across weeks and milestones.",
              },
              {
                title: "Critical Path",
                body: "Automatically highlights the longest chain of dependent tasks that determines the project's earliest finish date.",
              },
              {
                title: "Dependency Graph",
                body: "Interactive node-link view showing which tasks block or depend on others.",
              },
              {
                title: "Archive (Read-only)",
                body: "Completed projects can be archived into read-only mode to preserve history without cluttering active lists.",
              },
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
              { action: "View visible projects", levels: [2, 2, 2, 3] },
              { action: "Create project", levels: [2, 2, 2, 0] },
              {
                action: "Edit project settings & visibility",
                levels: [2, 2, 1, 0],
              },
              { action: "Archive or delete project", levels: [2, 2, 0, 0] },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/tasks",
    group: "modules",
    moduleId: "tasks",
    title: "Tasks, Sprints & OKRs",
    shortTitle: "Tasks",
    summary:
      "List, board, and calendar views; saved filters; subtasks and blockers; sprints with burndown and velocity; OKR goals; recurring tasks; timers & weekly timesheets; CSV import; and trash restore.",
    badge: "Work",
    readingMinutes: 10,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Tasks powers day-to-day execution across List, Board, and Calendar views with saved filters, subtasks, blockers, sprints (burndown & velocity), OKR goals, weekly timesheets, CSV import, and trash recovery.",
      audience: "Engineers, Designers, Product Managers, and Team Leads.",
      routes: [
        { path: "/tasks", label: "List, Board & Calendar views" },
        { path: "/tasks/[taskKey]", label: "Task detail & timer" },
        { path: "/tasks/goals", label: "Objectives & Key Results" },
        { path: "/tasks/timesheet", label: "Weekly timesheets" },
        { path: "/tasks/import", label: "CSV bulk import" },
        { path: "/tasks/trash", label: "Trash & restore" },
      ],
      keyActions: [
        "Switch List / Board / Calendar",
        "Save filtered views",
        "Run sprint burndown",
        "Track OKR check-ins",
        "Log time & weekly timesheet",
        "Copy git branch name",
        "Import CSV / Restore trash",
      ],
      outcome:
        "Full sprint-to-OKR execution with built-in time tracking and zero-effort git branch naming.",
    },
    keywords: [
      "tasks",
      "board",
      "kanban",
      "sprints",
      "burndown",
      "velocity",
      "okr",
      "goals",
      "subtasks",
      "timers",
      "timesheets",
    ],
    video: {
      moduleSlug: "tasks",
      title: "Tasks: Views, detail drawer, OKRs & timesheets",
      caption:
        "Switch between list, board, and calendar views, inspect task properties, track OKRs, log timesheets, and import CSVs.",
      durationLabel: "1:32 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "List, Board & Calendar views",
          detail:
            "Switch between task list, Kanban board, and calendar views with saved filters.",
        },
        {
          time: "0:14",
          seconds: 14,
          title: "Goals (OKRs) & Timesheets",
          detail:
            "Track Objectives and Key Results alongside weekly logged timesheets.",
        },
        {
          time: "0:48",
          seconds: 48,
          title: "CSV Import & Trash",
          detail:
            "Bulk-import tasks from CSV or restore deleted items from Trash.",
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
                "/tasks",
                "Workspace Tasks",
                "List, Board, and Calendar views; Saved Views; filter/group/sort; Overview & Completed tabs.",
              ],
              [
                "/tasks/[taskKey]",
                "Task Detail",
                "Subtasks, priority, due date (viewer's TZ), assignees, story points, custom fields, blockers, timer, comments, linked doc, Copy branch name.",
              ],
              [
                "/tasks/goals",
                "Goals (OKRs)",
                "Objectives and Key Results (numeric or rolled up from linked tasks) with confidence check-ins.",
              ],
              [
                "/tasks/timesheet",
                "Timesheets",
                "Weekly breakdown of logged time per task and person.",
              ],
              [
                "/tasks/import",
                "CSV Import",
                "Upload CSV, preview mapped columns, validate rows, and bulk-create tasks.",
              ],
              [
                "/tasks/trash",
                "Trash",
                "Recover soft-deleted tasks or permanently purge.",
              ],
            ],
          },
        ],
      },
      {
        id: "sprints-and-okrs",
        title: "Sprints, Recurring Tasks & OKRs",
        blocks: [
          {
            type: "paragraph",
            text: "Run time-boxed sprints with Start and Complete workflows, automatic burndown charts, and team velocity tracking across completed sprints. Use Task Templates and Recurring Tasks for repeatable operational work.",
          },
          {
            type: "paragraph",
            text: "Define Objectives and Key Results (OKRs) on /tasks/goals measured either by numeric targets or automatically rolled up from linked tasks, with periodic check-ins recording confidence level and notes.",
          },
        ],
      },
      {
        id: "shortcuts",
        title: "Keyboard Shortcuts",
        blocks: [
          {
            type: "shortcuts",
            items: [
              {
                keys: ["⌘", "K"],
                action: "Open global command palette",
                scope: "Everywhere",
              },
              { keys: ["C"], action: "Create a new task", scope: "Tasks" },
              {
                keys: ["J", "/", "K"],
                action: "Move selection down / up",
                scope: "Task list",
              },
              {
                keys: ["Enter"],
                action: "Open selected task detail",
                scope: "Task list",
              },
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
              {
                action: "View tasks in accessible projects",
                levels: [2, 2, 2, 3],
              },
              { action: "Create tasks", levels: [2, 2, 2, 0] },
              { action: "Edit own / any task", levels: [2, 2, 1, 0] },
              { action: "Assign others", levels: [2, 2, 2, 0] },
              { action: "Delete / restore from trash", levels: [2, 2, 1, 0] },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/calendar",
    group: "modules",
    moduleId: "calendar",
    title: "Calendar & Meetings",
    shortTitle: "Calendar",
    summary:
      "Month, week, and day views; DST-safe repeating events; HR time-off overlays; and structured meetings with agendas, RSVPs, shared notes, AI recaps, and one-click action-item tasks.",
    badge: "Work",
    readingMinutes: 6,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Schedule single or DST-safe repeating events across Month, Week, and Day views with live HR leave overlays, and run structured Meetings (/calendar/meetings) that turn action items straight into Kyren Tasks.",
      audience: "All workspace members and meeting organizers.",
      routes: [
        { path: "/calendar", label: "Month / Week / Day calendar" },
        { path: "/calendar/meetings", label: "Meetings directory" },
        { path: "/calendar/meetings/[id]", label: "Agenda, notes & AI recap" },
      ],
      keyActions: [
        "Switch Month / Week / Day",
        "Create DST-safe repeating event",
        "Edit one vs. following occurrences",
        "RSVP Going / Maybe / Not going",
        "Generate AI meeting recap",
        "Convert action item to Task",
      ],
      outcome:
        "Team availability, recurring ceremonies, and meeting action items all connected to Tasks.",
    },
    keywords: [
      "calendar",
      "meetings",
      "recurring events",
      "dst",
      "rsvp",
      "time off",
      "ai recap",
    ],
    video: {
      moduleSlug: "calendar",
      title: "Calendar & Meetings walkthrough",
      caption:
        "Switch views, create DST-safe repeating events, and open Meetings for agendas, RSVPs, and action items.",
      durationLabel: "0:45 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Month, Week & Day views",
          detail: "Switch calendar granularity and view HR time-off overlays.",
        },
        {
          time: "0:19",
          seconds: 19,
          title: "Create repeating event dialog",
          detail:
            "Configure daily, weekly, or monthly DST-safe repeating schedules.",
        },
        {
          time: "0:22",
          seconds: 22,
          title: "Meetings, RSVPs & action items",
          detail:
            "Manage meeting agendas, Going/Maybe/Not going RSVPs, shared notes, and AI recaps.",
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
                "/calendar",
                "Calendar Grid",
                "Month, Week, and Day views; color-coded events; approved HR time-off banners; create/edit event modal.",
              ],
              [
                "/calendar/meetings",
                "Meetings",
                "Upcoming and past meetings list with RSVP counts and quick creation.",
              ],
              [
                "/calendar/meetings/[id]",
                "Meeting Detail",
                "Agenda, invitee RSVP list, video link, shared collaborative notes, AI recap generator, and action-item-to-task converter.",
              ],
            ],
          },
        ],
      },
      {
        id: "events-and-recurrence",
        title: "Events, Recurrence & Time Off",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "DST-safe repeating events",
                body: "Repeating events (daily, weekly, monthly, with optional until date) stay pinned to the creator's local wall clock across daylight saving transitions.",
              },
              {
                title: "Granular series editing",
                body: "Edit or delete either a single occurrence or 'this and following' occurrences without breaking past history.",
              },
              {
                title: "HR Time-off overlay",
                body: "Approved leave from the HR module appears directly on the calendar so managers and teammates see availability at a glance.",
              },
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
              { action: "View calendar & time off", levels: [2, 2, 2, 3] },
              { action: "Create & edit own events", levels: [2, 2, 2, 0] },
              { action: "Manage any meeting", levels: [2, 2, 1, 0] },
              { action: "Cancel org-wide events", levels: [2, 2, 0, 0] },
            ],
          },
        ],
      },
    ],
  },
];
