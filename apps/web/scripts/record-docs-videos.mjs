import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const { Pool } = require(resolve(process.cwd(), "packages/db/node_modules/pg"));

const BASE_URL = process.env.DOCS_BASE_URL ?? "http://localhost:3103";
const OUT_DIR = resolve(process.cwd(), "apps/web/public/videos/modules");
const TMP_DIR = resolve(process.cwd(), ".tmp-video-rec");
const CHAPTERS_OUT = resolve(
  process.cwd(),
  "apps/web/scripts/video-chapters.json",
);

function loadEnvDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = resolve(process.cwd(), ".env");
  const lines = readFileSync(envPath, "utf8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (trimmed.startsWith("DATABASE_URL=")) {
      return trimmed.slice("DATABASE_URL=".length).replace(/^["']|["']$/g, "");
    }
  }
  throw new Error("DATABASE_URL not found in .env");
}

async function readOtp(pool, email) {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const res = await pool.query(
      `select value from verification where identifier = $1 order by "createdAt" desc limit 1`,
      [`email-verification-otp-${email}`],
    );
    if (res.rows[0]?.value) {
      return String(res.rows[0].value).split(":")[0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for OTP for ${email}`);
}

async function dwell(page, ms = 2400) {
  await page.waitForTimeout(ms);
}

async function smoothScroll(page, y = 360) {
  await page.evaluate((top) => {
    window.scrollTo({ top, behavior: "smooth" });
  }, y);
  await dwell(page, 1200);
}

async function visitStep(page, chapters, startMs, title, detail, fn) {
  const seconds = Math.max(0, Math.round((Date.now() - startMs) / 1000));
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  chapters.push({
    time: `${mins}:${secs.toString().padStart(2, "0")}`,
    seconds,
    title,
    detail,
  });
  try {
    await fn();
  } catch (err) {
    console.warn(`  [warn] step "${title}": ${err.message}`);
  }
}

async function gotoOk(page, path) {
  await page.goto(`${BASE_URL}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await dwell(page, 2200);
}

function formatDurationLabel(sec) {
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")} walkthrough`;
}

function transcodeToMp4AndPoster(webmPath, moduleId) {
  const mp4Path = resolve(OUT_DIR, `${moduleId}.mp4`);
  const posterPath = resolve(OUT_DIR, `${moduleId}.poster.webp`);

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      webmPath,
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "24",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-an",
      mp4Path,
    ],
    { stdio: "pipe" },
  );

  const rawDur = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      mp4Path,
    ],
    { encoding: "utf8" },
  ).trim();
  const durationSeconds = Number.parseFloat(rawDur) || 0;
  const posterSecond = Math.min(2, Math.max(0.5, durationSeconds / 3)).toFixed(
    2,
  );

  const tmpPng = resolve(TMP_DIR, `${moduleId}.poster.png`);
  execFileSync(
    "ffmpeg",
    ["-y", "-ss", posterSecond, "-i", mp4Path, "-vframes", "1", tmpPng],
    { stdio: "pipe" },
  );
  execFileSync("cwebp", ["-q", "82", tmpPng, "-o", posterPath], {
    stdio: "pipe",
  });

  return durationSeconds;
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  rmSync(TMP_DIR, { recursive: true, force: true });
  mkdirSync(TMP_DIR, { recursive: true });

  const pool = new Pool({ connectionString: loadEnvDatabaseUrl() });
  const browser = await chromium.launch({ headless: true });

  const tag = randomUUID().slice(0, 6);
  const email = `docs-demo-${tag}@example.test`;
  const password = "E2e-pass-12345";
  const storageStatePath = resolve(TMP_DIR, "auth.json");

  const refs = {
    projectSlug: "",
    taskKey: "",
    docSlug: "",
    chatChannel: "general",
    meetingId: "",
    whiteboardId: "",
    ticketId: "",
    payrollId: "",
  };

  try {
    console.log("1. Creating demo user & Northwind Labs organization...");
    const setupCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await setupCtx.newPage();

    await page.goto(`${BASE_URL}/auth/sign-up`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.getByLabel("Full name").fill("Northwind Admin");
    await page.getByLabel("Work email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel(/I agree to the Terms of Service/).check();
    await page.getByRole("button", { name: /create account/i }).click();
    await page.waitForURL(/\/auth\/verify-email/, { timeout: 20_000 });

    const otp = await readOtp(pool, email);
    await page.locator('input[autocomplete="one-time-code"]').fill(otp);
    await page.getByRole("button", { name: /verify email/i }).click();
    await page.waitForURL(/\/auth\/create-organization/, { timeout: 20_000 });

    await page.getByLabel("Workspace name").fill(`Northwind Labs ${tag}`);
    const continueBtn = page.getByRole("button", { name: "Continue" });
    await continueBtn.waitFor({ state: "visible" });
    await page.waitForFunction(
      () => {
        const btns = Array.from(document.querySelectorAll("button"));
        const c = btns.find((b) => b.textContent?.trim() === "Continue");
        return Boolean(c && !c.disabled);
      },
      { timeout: 10_000 },
    );
    await continueBtn.click();
    await page
      .getByRole("button", { name: "Skip for now" })
      .click({ timeout: 15_000 });
    await page
      .getByRole("button", { name: "Finish setup" })
      .click({ timeout: 15_000 });
    await page.waitForURL(/\/dashboard/, { timeout: 20_000 });

    console.log("2. Seeding sample workspace items for rich walkthroughs...");

    // Create a Project
    try {
      await gotoOk(page, "/projects");
      await page.getByRole("button", { name: "New project" }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Name").fill("Northwind Web");
      await dialog.getByRole("button", { name: "Create project" }).click();
      await dwell(page, 1500);
      const projLink = page.locator('a[href^="/projects/"]').first();
      if (await projLink.isVisible().catch(() => false)) {
        const href = await projLink.getAttribute("href");
        if (href) refs.projectSlug = href.replace("/projects/", "");
      }
    } catch (e) {
      console.warn("Project seed warning:", e.message);
    }

    // Create a Task
    try {
      await gotoOk(page, "/tasks");
      await page.getByRole("button", { name: "Create task" }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("combobox").first().click();
      await page.getByRole("option").first().click();
      await dialog
        .getByLabel("Task name")
        .fill("Session handling specification");
      await dialog.getByRole("button", { name: "Create task" }).click();
      await dwell(page, 1500);
      const taskLink = page
        .locator('a[href^="/tasks/"]')
        .filter({ hasNotText: /Goals|Timesheet|Import|Trash/i })
        .first();
      if (await taskLink.isVisible().catch(() => false)) {
        const href = await taskLink.getAttribute("href");
        if (href && href !== "/tasks")
          refs.taskKey = href.replace("/tasks/", "");
      }
    } catch (e) {
      console.warn("Task seed warning:", e.message);
    }

    // Create a Doc
    try {
      await gotoOk(page, "/docs");
      await page.getByRole("button", { name: "New doc" }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog
        .getByPlaceholder("Untitled product note")
        .fill("Session handling specification");
      await dialog.getByRole("button", { name: "Create doc" }).click();
      await page.waitForURL(/\/docs\/.+/, { timeout: 10_000 }).catch(() => {});
      const m = page.url().match(/\/docs\/([^/?#]+)/);
      if (
        m &&
        !["recent", "my-docs", "projects", "search", "trash"].includes(m[1])
      ) {
        refs.docSlug = m[1];
      }
    } catch (e) {
      console.warn("Doc seed warning:", e.message);
    }

    // Create a Whiteboard
    try {
      await gotoOk(page, "/whiteboards");
      const newWbBtn = page
        .getByRole("button", { name: /New whiteboard|New board/i })
        .first();
      if (await newWbBtn.isVisible().catch(() => false)) {
        await newWbBtn.click();
        await page
          .waitForURL(/\/whiteboards\/.+/, { timeout: 10_000 })
          .catch(() => {});
        const m = page.url().match(/\/whiteboards\/([^/?#]+)/);
        if (m) refs.whiteboardId = m[1];
      }
    } catch (e) {
      console.warn("Whiteboard seed warning:", e.message);
    }

    // Check first ticket or create one
    try {
      await gotoOk(page, "/tickets");
      const newTicketBtn = page
        .getByRole("button", { name: /New ticket/i })
        .first();
      if (await newTicketBtn.isVisible().catch(() => false)) {
        await newTicketBtn.click();
        await dwell(page, 500);
        const subj = page.getByLabel(/Subject|Title/i).first();
        if (await subj.isVisible().catch(() => false)) {
          await subj.fill("Custom domain redirect returns 502");
          await page
            .getByRole("button", { name: /Create ticket/i })
            .last()
            .click();
          await dwell(page, 1000);
        }
      }
      const tLink = page
        .locator('a[href^="/tickets/"]')
        .filter({ hasNotText: /Settings/i })
        .first();
      if (await tLink.isVisible().catch(() => false)) {
        const href = await tLink.getAttribute("href");
        if (href && href !== "/tickets")
          refs.ticketId = href.replace("/tickets/", "");
      }
    } catch (e) {
      console.warn("Ticket seed warning:", e.message);
    }

    await setupCtx.storageState({ path: storageStatePath });
    await setupCtx.close();

    console.log("Refs captured:", refs);

    const MODULES = [
      {
        id: "dashboard",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Today focus & active timer",
            "Open Today to see your pinned focus task, live timer, and day progress.",
            async () => {
              await gotoOk(p, "/dashboard");
              await dwell(p, 2600);
              await smoothScroll(p, 380);
              await dwell(p, 2000);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Team pulse & 7-day history",
            "Inspect recent work, upcoming items, and your 7-day completion trend.",
            async () => {
              await smoothScroll(p, 760);
              await dwell(p, 2500);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Organization Overview",
            "Switch to Overview for workspace-wide done, open, overdue, and per-project health metrics.",
            async () => {
              await gotoOk(p, "/overview");
              await dwell(p, 2800);
              await smoothScroll(p, 420);
              await dwell(p, 2400);
            },
          );
        },
      },
      {
        id: "settings",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Account profile & security",
            "Manage profile details, password, and email two-factor authentication.",
            async () => {
              await gotoOk(p, "/settings/account/profile");
              await dwell(p, 2200);
              await gotoOk(p, "/settings/account/security");
              await dwell(p, 2200);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Notifications & appearance",
            "Configure mention alerts and light/dark/system appearance.",
            async () => {
              await gotoOk(p, "/settings/account/notifications");
              await dwell(p, 2000);
              await gotoOk(p, "/settings/account/appearance");
              await dwell(p, 2000);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Members, teams & invitations",
            "Manage workspace members, out-of-office status, teams, and invitations.",
            async () => {
              await gotoOk(p, "/settings/organization/members");
              await dwell(p, 2200);
              await gotoOk(p, "/settings/organization/teams");
              await dwell(p, 2000);
              await gotoOk(p, "/settings/organization/invitations");
              await dwell(p, 2000);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Modules, roles & Access Check",
            "Toggle modules, edit custom roles, and test Access Check explanations.",
            async () => {
              await gotoOk(p, "/settings/organization/modules");
              await dwell(p, 2200);
              await gotoOk(p, "/settings/organization/roles");
              await dwell(p, 2000);
              await gotoOk(p, "/settings/organization/roles/access-check");
              await dwell(p, 2200);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Audit log, automations & danger zone",
            "Filter audit events, build automation rules, or manage org transfer.",
            async () => {
              await gotoOk(p, "/settings/organization/audit-log");
              await dwell(p, 2200);
              await gotoOk(p, "/settings/organization/automations");
              await dwell(p, 2200);
            },
          );
        },
      },
      {
        id: "projects",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Projects directory",
            "Browse active and archived projects with key prefixes, visibility badges, and owners.",
            async () => {
              await gotoOk(p, "/projects");
              await dwell(p, 2800);
              await smoothScroll(p, 300);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Project detail & tabs",
            "Open a project to inspect summary, tasks, linked docs, Gantt timeline, and critical path.",
            async () => {
              await gotoOk(
                p,
                refs.projectSlug
                  ? `/projects/${refs.projectSlug}`
                  : "/projects",
              );
              await dwell(p, 2800);
              for (const tabName of ["Tasks", "Timeline", "Docs"]) {
                const tab = p
                  .getByRole("tab", { name: new RegExp(tabName, "i") })
                  .first();
                if (await tab.isVisible().catch(() => false)) {
                  await tab.click();
                  await dwell(p, 2000);
                }
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Project settings & access",
            "Configure visibility (Everyone / Owning team / Added people) and project roles.",
            async () => {
              if (refs.projectSlug) {
                await gotoOk(
                  p,
                  `/projects/${refs.projectSlug}/settings/general`,
                );
                await dwell(p, 2200);
                await gotoOk(
                  p,
                  `/projects/${refs.projectSlug}/settings/access`,
                );
                await dwell(p, 2200);
              } else {
                await smoothScroll(p, 500);
                await dwell(p, 2500);
              }
            },
          );
        },
      },
      {
        id: "tasks",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "List, board & calendar views",
            "Switch between task list, Kanban board, and calendar views with saved filters.",
            async () => {
              await gotoOk(p, "/tasks");
              await dwell(p, 2600);
              for (const viewName of ["Board", "Calendar", "List"]) {
                const btn = p
                  .getByRole("tab", { name: new RegExp(viewName, "i") })
                  .or(
                    p.getByRole("button", {
                      name: new RegExp(`^${viewName}$`, "i"),
                    }),
                  )
                  .first();
                if (await btn.isVisible().catch(() => false)) {
                  await btn.click();
                  await dwell(p, 2000);
                }
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Task detail & properties",
            "Inspect subtasks, blockers, story points, timer, comments, and copy branch name.",
            async () => {
              if (refs.taskKey) {
                await gotoOk(p, `/tasks/${refs.taskKey}`);
                await dwell(p, 2800);
                await smoothScroll(p, 350);
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Goals (OKRs) & Timesheets",
            "Track Objectives and Key Results alongside weekly logged timesheets.",
            async () => {
              await gotoOk(p, "/tasks/goals");
              await dwell(p, 2400);
              await gotoOk(p, "/tasks/timesheet");
              await dwell(p, 2400);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "CSV Import & Trash",
            "Bulk-import tasks from CSV or restore deleted items from Trash.",
            async () => {
              await gotoOk(p, "/tasks/import");
              await dwell(p, 2200);
              await gotoOk(p, "/tasks/trash");
              await dwell(p, 2200);
            },
          );
        },
      },
      {
        id: "docs",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Docs home, Recent & My Docs",
            "Navigate workspace docs by All, Recent, My Docs, and Project Docs.",
            async () => {
              await gotoOk(p, "/docs");
              await dwell(p, 2400);
              await gotoOk(p, "/docs/recent");
              await dwell(p, 2000);
              await gotoOk(p, "/docs/my-docs");
              await dwell(p, 2000);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Rich TipTap editor & linked tasks",
            "Write specs with slash commands, @mentions, tables, comment threads, and version history.",
            async () => {
              if (refs.docSlug) {
                await gotoOk(p, `/docs/${refs.docSlug}`);
                await dwell(p, 2800);
                await smoothScroll(p, 320);
              } else {
                await gotoOk(p, "/docs/projects");
                await dwell(p, 2400);
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Search & Trash restore",
            "Search across document content and restore deleted documents from Trash.",
            async () => {
              await gotoOk(p, "/docs/search");
              await dwell(p, 2200);
              await gotoOk(p, "/docs/trash");
              await dwell(p, 2200);
            },
          );
        },
      },
      {
        id: "chat",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Channels & messaging",
            "Browse public, private, and project channels plus direct messages.",
            async () => {
              await gotoOk(p, "/chat");
              await dwell(p, 2600);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Threads & Mentions inbox",
            "Follow active threads and review unread @mentions in one place.",
            async () => {
              await gotoOk(p, "/chat/threads");
              await dwell(p, 2200);
              await gotoOk(p, "/chat/mentions");
              await dwell(p, 2200);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Saved messages & Drafts",
            "Review bookmarked messages with reminders and unsent drafts.",
            async () => {
              await gotoOk(p, "/chat/saved");
              await dwell(p, 2200);
              await gotoOk(p, "/chat/drafts");
              await dwell(p, 2200);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Catch-up digest & Search",
            "Catch up on missed channel activity and search messages with filters.",
            async () => {
              await gotoOk(p, "/chat/catch-up");
              await dwell(p, 2200);
              await gotoOk(p, "/chat/search");
              await dwell(p, 2200);
            },
          );
        },
      },
      {
        id: "files",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Files library & storage usage",
            "Browse workspace folders, storage quota bar, and file metadata.",
            async () => {
              await gotoOk(p, "/files");
              await dwell(p, 3000);
              await smoothScroll(p, 320);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Create folder & upload workflow",
            "Organize assets into nested folders with safe MIME/signature validation.",
            async () => {
              const folderBtn = p
                .getByRole("button", { name: /New folder/i })
                .first();
              if (await folderBtn.isVisible().catch(() => false)) {
                await folderBtn.click();
                await dwell(p, 2400);
                await p.keyboard.press("Escape");
              }
              await dwell(p, 2500);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "File previews & management",
            "Rename, move, download, or delete files shared across Tasks, Docs, and Chat.",
            async () => {
              await smoothScroll(p, 0);
              await dwell(p, 3000);
            },
          );
        },
      },
      {
        id: "calendar",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Month, Week & Day views",
            "Switch calendar granularity and view HR time-off overlays.",
            async () => {
              await gotoOk(p, "/calendar");
              await dwell(p, 2800);
              for (const v of ["Week", "Day", "Month"]) {
                const btn = p
                  .getByRole("button", { name: new RegExp(`^${v}$`, "i") })
                  .first();
                if (await btn.isVisible().catch(() => false)) {
                  await btn.click();
                  await dwell(p, 1800);
                }
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Create repeating event dialog",
            "Configure daily, weekly, or monthly DST-safe repeating schedules.",
            async () => {
              const newEvt = p
                .getByRole("button", { name: /New event|Create event/i })
                .first();
              if (await newEvt.isVisible().catch(() => false)) {
                await newEvt.click();
                await dwell(p, 2400);
                await p.keyboard.press("Escape");
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Meetings, RSVPs & action items",
            "Manage meeting agendas, Going/Maybe/Not going RSVPs, shared notes, and AI recaps.",
            async () => {
              await gotoOk(p, "/calendar/meetings");
              await dwell(p, 3000);
              await smoothScroll(p, 300);
              await dwell(p, 2200);
            },
          );
        },
      },
      {
        id: "whiteboards",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Whiteboards gallery & templates",
            "Browse team boards or start from retro, kanban, flowchart, or brainstorm templates.",
            async () => {
              await gotoOk(p, "/whiteboards");
              await dwell(p, 3000);
              await smoothScroll(p, 320);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "In-house collaborative canvas",
            "Draw shapes, attached arrows, sticky notes, frames, and embed live Task cards.",
            async () => {
              if (refs.whiteboardId) {
                await gotoOk(p, `/whiteboards/${refs.whiteboardId}`);
                await dwell(p, 3500);
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Tools, present mode & PNG/SVG export",
            "Use the bottom toolbar, frame presentation mode, and PNG/SVG export.",
            async () => {
              await dwell(p, 3500);
            },
          );
        },
      },
      {
        id: "mail",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Inbox & folder navigation",
            "Navigate Inbox, Sent, Drafts, Starred, and Trash for internal organization mail.",
            async () => {
              await gotoOk(p, "/mail");
              await dwell(p, 2800);
              for (const folder of ["Sent", "Drafts", "Starred", "Inbox"]) {
                const btn = p
                  .getByRole("button", { name: new RegExp(folder, "i") })
                  .or(p.getByRole("link", { name: new RegExp(folder, "i") }))
                  .first();
                if (await btn.isVisible().catch(() => false)) {
                  await btn.click();
                  await dwell(p, 1800);
                }
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Compose internal memo",
            "Address teammates with To/Cc, attach workspace files, and send internally.",
            async () => {
              const compose = p
                .getByRole("button", { name: /Compose|New mail/i })
                .first();
              if (await compose.isVisible().catch(() => false)) {
                await compose.click();
                await dwell(p, 2800);
                await p.keyboard.press("Escape");
              }
              await dwell(p, 2000);
            },
          );
        },
      },
      {
        id: "tickets",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Ticket queue & SLA tabs",
            "Triage Mine, Unassigned, Open, Pending, Resolved, and Spam queues with SLA timers.",
            async () => {
              await gotoOk(p, "/tickets");
              await dwell(p, 2800);
              for (const tab of ["Unassigned", "Open", "Resolved", "All"]) {
                const el = p
                  .getByRole("tab", { name: new RegExp(tab, "i") })
                  .or(
                    p.getByRole("button", {
                      name: new RegExp(`^${tab}$`, "i"),
                    }),
                  )
                  .first();
                if (await el.isVisible().catch(() => false)) {
                  await el.click();
                  await dwell(p, 1600);
                }
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Ticket detail, notes & task linking",
            "Reply to customers, post internal notes, and link tickets to engineering Tasks.",
            async () => {
              if (refs.ticketId) {
                await gotoOk(p, `/tickets/${refs.ticketId}`);
                await dwell(p, 3000);
                await smoothScroll(p, 320);
              }
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Help desk settings, SLAs & forms",
            "Configure priority SLA targets, round-robin rules, intake forms, and Help Centre.",
            async () => {
              await gotoOk(p, "/tickets/settings");
              await dwell(p, 3000);
              await smoothScroll(p, 360);
            },
          );
        },
      },
      {
        id: "hr",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "People directory",
            "View organization members, managers, departments, locations, and start dates.",
            async () => {
              await gotoOk(p, "/hr");
              await dwell(p, 3000);
              await smoothScroll(p, 320);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Organization chart",
            "Inspect reporting hierarchy across teams and departments.",
            async () => {
              await gotoOk(p, "/hr/org-chart");
              await dwell(p, 3000);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Time off, allowances & approvals",
            "Track annual allowances, monthly accruals, carry-over, and leave requests.",
            async () => {
              await gotoOk(p, "/hr/leave");
              await dwell(p, 3000);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "HR CSV import",
            "Bulk-import employee records from CSV.",
            async () => {
              await gotoOk(p, "/hr/import");
              await dwell(p, 2600);
            },
          );
        },
      },
      {
        id: "payroll",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Pay runs & salary ledger",
            "Review scheduled and off-cycle pay runs alongside salary history.",
            async () => {
              await gotoOk(p, "/payroll");
              await dwell(p, 3200);
              await smoothScroll(p, 360);
              await dwell(p, 2600);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Two-person approval & payslips",
            "Inspect run line items, bonuses, deductions, dual approval, and audited CSV export.",
            async () => {
              const runLink = p.locator('a[href^="/payroll/"]').first();
              if (await runLink.isVisible().catch(() => false)) {
                await runLink.click();
                await dwell(p, 3000);
              } else {
                await smoothScroll(p, 0);
                await dwell(p, 3500);
              }
            },
          );
        },
      },
      {
        id: "admin",
        run: async (p, ch, s) => {
          await visitStep(
            p,
            ch,
            s,
            "Admin overview & usage",
            "Inspect workspace seats, storage footprint, and security posture.",
            async () => {
              await gotoOk(p, "/admin");
              await dwell(p, 2200);
              await gotoOk(p, "/admin/usage");
              await dwell(p, 2200);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Security & IP allow-list",
            "Enforce 2FA policies and restrict access by CIDR network ranges.",
            async () => {
              await gotoOk(p, "/admin/security");
              await dwell(p, 2200);
              await gotoOk(p, "/admin/network");
              await dwell(p, 2200);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "API keys & outgoing webhooks",
            "Issue zk_live_ bearer keys and inspect webhook delivery logs.",
            async () => {
              await gotoOk(p, "/admin/api-keys");
              await dwell(p, 2200);
              await gotoOk(p, "/admin/webhooks");
              await dwell(p, 2200);
            },
          );
          await visitStep(
            p,
            ch,
            s,
            "Data retention, legal hold & custom fields",
            "Manage GDPR exports, legal hold locks, and custom task fields.",
            async () => {
              await gotoOk(p, "/admin/retention");
              await dwell(p, 2200);
              await gotoOk(p, "/admin/task-fields");
              await dwell(p, 2200);
            },
          );
        },
      },
    ];

    const manifest = {};

    for (const mod of MODULES) {
      console.log(`Recording module: ${mod.id}...`);
      const recCtx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        storageState: storageStatePath,
        recordVideo: { dir: TMP_DIR, size: { width: 1280, height: 800 } },
      });
      const recPage = await recCtx.newPage();
      const chapters = [];
      const startMs = Date.now();

      await mod.run(recPage, chapters, startMs);

      const videoObj = recPage.video();
      await recCtx.close();
      const webmPath = await videoObj.path();
      if (!existsSync(webmPath)) {
        throw new Error(`Missing recorded video for ${mod.id}`);
      }

      const durationSeconds = transcodeToMp4AndPoster(webmPath, mod.id);
      const durationLabel = formatDurationLabel(durationSeconds);
      manifest[mod.id] = {
        durationSeconds: Number(durationSeconds.toFixed(2)),
        durationLabel,
        chapters,
      };
      console.log(
        `  -> ${mod.id}.mp4 (${durationSeconds.toFixed(2)}s, ${chapters.length} chapters)`,
      );
    }

    writeFileSync(CHAPTERS_OUT, JSON.stringify(manifest, null, 2));
    console.log(`Wrote chapter manifest to ${CHAPTERS_OUT}`);
  } finally {
    await browser.close();
    await pool.end();
    rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
