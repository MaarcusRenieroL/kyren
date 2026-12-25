import type { DocPage } from "../types";

export const MODULES_KNOWLEDGE_TALK_PAGES: DocPage[] = [
  {
    slug: "modules/docs",
    group: "modules",
    moduleId: "docs",
    title: "Docs (Living Specs & Knowledge Base)",
    shortTitle: "Docs",
    summary:
      "Rich collaborative editor with slash commands, @mentions, tables, autosave conflict detection, comment threads, version history, public share links, and living specs.",
    badge: "Knowledge",
    readingMinutes: 8,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Write specs, RFCs, and runbooks in a TipTap-powered editor that links bidirectionally to Tasks, inherits Project permissions, tracks version history, and supports revocable public share links.",
      audience: "Product, Engineering, Operations, and Documentation authors.",
      routes: [
        { path: "/docs", label: "All docs home" },
        { path: "/docs/recent", label: "Recently edited" },
        { path: "/docs/my-docs", label: "Authored by you" },
        { path: "/docs/projects", label: "Grouped by project" },
        { path: "/docs/[slug]", label: "Rich editor & versions" },
        { path: "/docs/search", label: "Full-text doc search" },
        { path: "/docs/trash", label: "Trash & restore" },
        { path: "/share/doc/[token]", label: "Public read-only share" },
      ],
      keyActions: [
        "Create from template",
        "Insert / slash blocks & tables",
        "Resolve comment threads",
        "Restore prior version",
        "Toggle public share link",
        "Generate AI Living Spec",
      ],
      outcome:
        "Specs and decisions stay permanently linked to the tasks they drive.",
    },
    keywords: [
      "docs",
      "editor",
      "tiptap",
      "slash commands",
      "version history",
      "share links",
      "living spec",
      "comments",
    ],
    video: {
      moduleSlug: "docs",
      title: "Docs: Home, rich editor, search & trash",
      caption:
        "Browse Recent, My Docs, and Project Docs, edit rich content with linked tasks, and search or restore from Trash.",
      durationLabel: "1:07 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Docs home, Recent & My Docs",
          detail:
            "Navigate workspace docs by All, Recent, My Docs, and Project Docs.",
        },
        {
          time: "0:32",
          seconds: 32,
          title: "Rich TipTap editor & linked tasks",
          detail:
            "Write specs with slash commands, @mentions, tables, comment threads, and version history.",
        },
        {
          time: "0:44",
          seconds: 44,
          title: "Search & Trash restore",
          detail:
            "Search across document content and restore deleted documents from Trash.",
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
                "/docs",
                "Docs Home",
                "All accessible documents, templates picker, and New Doc modal.",
              ],
              [
                "/docs/recent",
                "Recent",
                "Chronological list of recently viewed or edited docs.",
              ],
              ["/docs/my-docs", "My Docs", "Documents you authored or own."],
              [
                "/docs/projects",
                "Project Docs",
                "Documents organized under each parent Project.",
              ],
              [
                "/docs/[slug]",
                "Doc Editor",
                "TipTap editor, slash commands, @mentions, comment threads, version history, linked tasks, share toggle.",
              ],
              [
                "/docs/search",
                "Doc Search",
                "Permission-filtered full-text search across docs.",
              ],
              [
                "/docs/trash",
                "Trash",
                "Restore soft-deleted docs or purge permanently.",
              ],
            ],
          },
        ],
      },
      {
        id: "editor-and-safety",
        title: "Editor, Autosave & Conflict Detection",
        blocks: [
          {
            type: "paragraph",
            text: "Docs uses a TipTap-powered rich editor supporting @mentions, slash commands (/), task checklists, tables, links, and fenced code blocks. Changes autosave continuously with optimistic conflict detection so two editors never silently overwrite each other.",
          },
          {
            type: "callout",
            variant: "note",
            title: "Workspace Docs (/docs) vs. Public Docs (/documentation)",
            body: "Your team's internal Docs module lives at /docs inside the authenticated workspace. This public product documentation lives at /documentation.",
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
              { action: "View accessible docs", levels: [2, 2, 2, 3] },
              { action: "Create & edit docs", levels: [2, 2, 2, 0] },
              { action: "Share outside organization", levels: [2, 2, 0, 0] },
              { action: "Delete / restore docs", levels: [2, 2, 1, 0] },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/files",
    group: "modules",
    moduleId: "files",
    title: "Files",
    shortTitle: "Files",
    summary:
      "Centralized folder library with MIME and magic-byte safety checks, organization storage quotas, S3 or local volume backing, and image thumbnails.",
    badge: "Knowledge",
    readingMinutes: 5,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Store and organize workspace assets in nested folders (/files) with magic-byte content validation, image thumbnails, and per-organization storage meters—referenced across Tasks, Docs, Chat, and Mail without duplicating uploads.",
      audience: "All workspace members and Admins monitoring storage.",
      routes: [{ path: "/files", label: "Folder library & uploads" }],
      keyActions: [
        "Create nested folders",
        "Upload with size/type check",
        "Rename or move files",
        "Preview image thumbnails",
        "Monitor org storage quota",
      ],
      outcome: "Safe, deduplicated file storage backed by local disk or S3.",
    },
    keywords: [
      "files",
      "upload",
      "folders",
      "s3",
      "storage",
      "thumbnails",
      "security",
    ],
    video: {
      moduleSlug: "files",
      title: "Files: Folders, uploads & safe previews",
      caption:
        "Browse workspace folders, create nested directories, check storage usage, and manage shared assets.",
      durationLabel: "0:25 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Files library & storage usage",
          detail:
            "Browse workspace folders, storage quota bar, and file metadata.",
        },
        {
          time: "0:16",
          seconds: 16,
          title: "Create folder & upload workflow",
          detail:
            "Organize assets into nested folders with safe MIME/signature validation.",
        },
        {
          time: "0:18",
          seconds: 18,
          title: "File previews & management",
          detail:
            "Rename, move, download, or delete files shared across Tasks, Docs, and Chat.",
        },
      ],
    },
    sections: [
      {
        id: "library-and-security",
        title: "Folder Library & Upload Safety",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "Single source of truth",
                body: "Upload an asset once on /files and reference it across Tasks, Docs, Chat, and Mail without duplicating storage.",
              },
              {
                title: "Content-type verification",
                body: "Uploads are checked for size limits and real file signatures—spoofed images are served as downloads rather than rendered inline.",
              },
              {
                title: "Flexible storage backend",
                body: "Self-hosted deployments support local Docker volumes (FILE_STORAGE=local) or any S3-compatible bucket (FILE_STORAGE=s3).",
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
              { action: "Browse & download files", levels: [2, 2, 2, 3] },
              { action: "Upload, rename & move", levels: [2, 2, 2, 0] },
              { action: "Delete files", levels: [2, 2, 1, 0] },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/whiteboards",
    group: "modules",
    moduleId: "whiteboards",
    title: "Whiteboards",
    shortTitle: "Whiteboards",
    summary:
      "In-house collaborative canvas with shapes, attached arrows, sticky notes, frames, live task cards, templates, presentation mode, PNG/SVG export, and real-time multi-user sync.",
    badge: "Knowledge",
    readingMinutes: 7,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Diagram, brainstorm, and run retros on an in-house real-time canvas (/whiteboards/[id]) with smart attached connectors, live Kyren Task cards, frame presentation mode, and PNG/SVG export.",
      audience: "Engineering, Design, Product, and Workshop facilitators.",
      routes: [
        { path: "/whiteboards", label: "Gallery & templates" },
        { path: "/whiteboards/[id]", label: "Interactive canvas" },
      ],
      keyActions: [
        "Start from 5 templates",
        "Draw shapes & attached arrows",
        "Embed live Task cards",
        "Present by frames",
        "Export to PNG / SVG",
        "Collaborate with live cursors",
      ],
      outcome:
        "Zero third-party whiteboard lock-in with live task status right inside your diagrams.",
    },
    keywords: [
      "whiteboards",
      "canvas",
      "diagrams",
      "sticky notes",
      "frames",
      "live cursors",
      "svg export",
    ],
    video: {
      moduleSlug: "whiteboards",
      title: "Whiteboards: In-house collaborative canvas",
      caption:
        "Browse board templates, open the canvas, draw shapes and connectors, and export to PNG or SVG.",
      durationLabel: "0:17 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Whiteboards gallery & templates",
          detail:
            "Browse team boards or start from retro, kanban, flowchart, or brainstorm templates.",
        },
        {
          time: "0:10",
          seconds: 10,
          title: "In-house collaborative canvas & export",
          detail:
            "Draw shapes, attached arrows, sticky notes, frames, and export to PNG or SVG.",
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
                "/whiteboards",
                "Board Gallery",
                "Active boards, templates (Retro, Kanban, Flowchart, Brainstorm, Weekly), Trash restore.",
              ],
              [
                "/whiteboards/[id]",
                "Canvas Editor",
                "Shapes, pen, sticky notes, frames, comment pins, live Task cards, style inspector, minimap, Present Mode, PNG/SVG export.",
              ],
            ],
          },
        ],
      },
      {
        id: "realtime-collab",
        title: "Multi-User Collaboration",
        blocks: [
          {
            type: "paragraph",
            text: "Two or more teammates can edit at the same time: updates merge shape-by-shape alongside live cursor presence and an active-viewer list. Deleted boards go to Trash with one-click restore.",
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
              { action: "View boards", levels: [2, 2, 2, 3] },
              { action: "Create & draw on boards", levels: [2, 2, 2, 0] },
              { action: "Export PNG / SVG", levels: [2, 2, 2, 0] },
              { action: "Delete / restore boards", levels: [2, 2, 1, 0] },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/chat",
    group: "modules",
    moduleId: "chat",
    title: "Chat",
    shortTitle: "Chat",
    summary:
      "Public, private, and project channels; DMs; threaded replies; polls; scheduled messages; saved reminders; catch-up digests; channel canvas; and filtered search.",
    badge: "Talk",
    readingMinutes: 8,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Real-time team messaging across public, private, and project channels (/chat/[name]) and DMs (/chat/dm/[id]), complete with dedicated Threads, Mentions, Saved Reminders, Drafts, Catch-up Digests, and Search views.",
      audience: "All workspace members.",
      routes: [
        { path: "/chat", label: "Chat home" },
        { path: "/chat/[name]", label: "Channel view & canvas" },
        { path: "/chat/dm/[id]", label: "1:1 & group DMs" },
        { path: "/chat/threads", label: "Followed threads" },
        { path: "/chat/mentions", label: "Mentions inbox" },
        { path: "/chat/saved", label: "Saved & reminders" },
        { path: "/chat/drafts", label: "Synced drafts" },
        { path: "/chat/catch-up", label: "Catch-up digest" },
        { path: "/chat/search", label: "Filtered search" },
      ],
      keyActions: [
        "Post in channels & DMs",
        "Reply in threads",
        "Create inline polls",
        "Schedule message send",
        "Save with reminder",
        "Run Catch-up digest",
        "Configure channel retention",
      ],
      outcome:
        "Focused team communication with zero lost action items or missed mentions.",
    },
    keywords: [
      "chat",
      "channels",
      "dm",
      "threads",
      "polls",
      "scheduled messages",
      "catch-up",
      "mentions",
    ],
    video: {
      moduleSlug: "chat",
      title: "Chat: Channels, threads, mentions, saved & catch-up",
      caption:
        "Walk through channels, Threads, Mentions, Saved messages, Drafts, Catch-up digests, and Chat Search.",
      durationLabel: "1:24 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Channels & messaging",
          detail:
            "Browse public, private, and project channels plus direct messages.",
        },
        {
          time: "0:13",
          seconds: 13,
          title: "Threads & Mentions inbox",
          detail:
            "Follow active threads and review unread @mentions in one place.",
        },
        {
          time: "0:34",
          seconds: 34,
          title: "Saved messages & Drafts",
          detail:
            "Review bookmarked messages with reminders and unsent drafts.",
        },
        {
          time: "0:59",
          seconds: 59,
          title: "Catch-up digest & Search",
          detail:
            "Catch up on missed channel activity and search messages with filters.",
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
                "/chat",
                "Chat Home",
                "Channel directory, unread counts, and direct message switcher.",
              ],
              [
                "/chat/[name]",
                "Channel",
                "Messages, threads, reactions, custom emoji, pins, polls, channel canvas, bookmarks, retention settings.",
              ],
              [
                "/chat/dm/[id]",
                "Direct Message",
                "1:1 or group DM with typing indicators and file previews.",
              ],
              [
                "/chat/threads",
                "Threads",
                "All followed discussion threads across channels.",
              ],
              ["/chat/mentions", "Mentions", "Centralized @mentions inbox."],
              [
                "/chat/saved",
                "Saved",
                "Bookmarked messages with reminder timers.",
              ],
              ["/chat/drafts", "Drafts", "Unsent drafts and scheduled sends."],
              [
                "/chat/catch-up",
                "Catch-Up",
                "Summary of missed channel activity (with optional AI digest/translation).",
              ],
              [
                "/chat/search",
                "Chat Search",
                "Filter by channel, sender, date, and attachments.",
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
                action: "Read & post in joined channels",
                levels: [2, 2, 2, 3],
              },
              {
                action: "Create public / private channels",
                levels: [2, 2, 2, 0],
              },
              {
                action: "Pin messages & manage channel canvas",
                levels: [2, 2, 2, 0],
              },
              {
                action: "Export & configure channel retention",
                levels: [2, 2, 0, 0],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "modules/mail",
    group: "modules",
    moduleId: "mail",
    title: "Mail (Internal Organization Mail)",
    shortTitle: "Mail",
    summary:
      "Structured internal messaging with Inbox, Sent, Drafts, Starred, Trash, To/Cc addressing, attachments, and per-user permanent deletion.",
    badge: "Talk",
    readingMinutes: 5,
    updatedAt: "2026-12-25",
    atAGlance: {
      tldr: "Send formal internal memos, announcements, and cross-team updates inside your organization (/mail) with familiar Inbox, Sent, Drafts, Starred, and Trash folders—strictly scoped to org members.",
      audience: "All organization members.",
      routes: [{ path: "/mail", label: "Internal mailbox & compose" }],
      keyActions: [
        "Compose with To / Cc",
        "Attach workspace files",
        "Reply / Reply All / Forward",
        "Star & mark read/unread",
        "Delete forever (own copy)",
      ],
      outcome:
        "Structured long-form internal communication separate from fast-moving Chat.",
    },
    keywords: ["mail", "internal mail", "inbox", "drafts", "attachments"],
    video: {
      moduleSlug: "mail",
      title: "Mail: Internal organization inbox",
      caption:
        "Switch between Inbox, Sent, Drafts, Starred, and Trash, and open the internal compose modal.",
      durationLabel: "0:26 walkthrough",
      showInteractiveScreens: true,
      highlights: [
        {
          time: "0:00",
          seconds: 0,
          title: "Inbox & folder navigation",
          detail:
            "Navigate Inbox, Sent, Drafts, Starred, and Trash for internal organization mail.",
        },
        {
          time: "0:19",
          seconds: 19,
          title: "Compose internal memo",
          detail:
            "Address teammates with To/Cc, attach workspace files, and send internally.",
        },
      ],
    },
    sections: [
      {
        id: "internal-scope",
        title: "Internal-Only Scope & Folders",
        blocks: [
          {
            type: "callout",
            variant: "warning",
            title: "Organization-internal mail only",
            body: "Kyren Mail routes messages strictly between members inside your organization. It does not send or receive mail from external SMTP addresses.",
          },
          {
            type: "list",
            items: [
              {
                title: "Standard mailbox workflows",
                body: "Inbox, Sent, Drafts, Starred, and Trash folders with To/Cc, Reply, Reply All, Forward, and file attachments.",
              },
              {
                title: "Per-person delete forever",
                body: "Deleting a message forever removes it only from your own mailbox—other recipients retain their copy.",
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
              { action: "Read & send internal mail", levels: [2, 2, 2, 0] },
              { action: "Delete own mailbox copy", levels: [2, 2, 2, 0] },
            ],
          },
        ],
      },
    ],
  },
];
