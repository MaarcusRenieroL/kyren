import { Button } from "@kyren/ui/shadcn/button";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { apiPath } from "~/src/lib/paths";
import styles from "./product-information.module.css";

type TagTone = "shipped" | "progress" | "planned" | "neutral";

function tagClassName(tone: TagTone): string {
  switch (tone) {
    case "shipped":
      return `${styles.tag} ${styles.tagShipped}`;
    case "progress":
      return `${styles.tag} ${styles.tagProgress}`;
    case "planned":
      return `${styles.tag} ${styles.tagPlanned}`;
    default:
      return `${styles.tag} ${styles.tagNeutral}`;
  }
}

function Information({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow?: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.page}>
      {eyebrow ? <div className={styles.eyebrow}>{eyebrow}</div> : null}
      <h1>{title}</h1>
      <p className={styles.intro}>{intro}</p>
      <div className={styles.rows}>{children}</div>
    </section>
  );
}

function Row({
  id,
  title,
  tag,
  tagTone = "neutral",
  children,
}: {
  id?: string;
  title: string;
  tag?: string;
  tagTone?: TagTone;
  children: ReactNode;
}) {
  return (
    <section id={id} className={styles.row}>
      <div className={styles.rowMeta}>
        <h2>{title}</h2>
        {tag ? <span className={tagClassName(tagTone)}>{tag}</span> : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function RoadmapPage() {
  return (
    <Information
      eyebrow="Roadmap"
      title="Product roadmap"
      intro="Capabilities already shipped in Kyren, work currently in progress, and upcoming parity milestones. Planned work has no committed release date."
    >
      <Row
        tag="Shipped"
        tagTone="shipped"
        title="Real-time SSE, Redis EventBus & Ranked Search"
      >
        Org-scoped Server-Sent Events (/api/realtime/stream), Redis Pub/Sub with
        an in-process fallback when REDIS_URL is unset, PostgreSQL tsvector GIN
        full-text search across tasks, docs, chat, and tickets, and 30-second
        cached permission snapshots.
      </Row>
      <Row
        tag="Shipped"
        tagTone="shipped"
        title="Unified /dashboard, Split-Screen Onboarding & +Modules"
      >
        Combined My Home and Workspace views under /dashboard, 50/50
        split-screen workspace creation with live preview, and a 1-click
        +Modules catalog dialog in the sidebar for admins and members.
      </Row>
      <Row
        tag="Shipped"
        tagTone="shipped"
        title="Milestones, Docs JSON & HR/Payroll Foundations"
      >
        Dated project milestones and weekly status updates, canonical
        ProseMirror contentJson storage for Docs, cycle-safe HR org charts and
        onboarding checklists, and AES-256-GCM encrypted payroll bank details
        with audited reveal.
      </Row>
      <Row
        tag="Shipped"
        tagTone="shipped"
        title="OpenAPI 3.1, PWA & /platform Operator Console"
      >
        Bearer-authenticated REST OpenAPI spec (/api/v1/openapi.json),
        installable PWA manifest and mobile bottom navigation, and /platform
        executive summary, tenant directory, feature flags, email suppression
        manager, and product support queue.
      </Row>
      <Row
        tag="Shipped"
        tagTone="shipped"
        title="All 14 Module Pages & Flat Per-Module Pricing"
      >
        Dedicated Thread-styled /modules/[slug] pages with bespoke app figures,
        interactive module previews on /, and flat per-workspace modular pricing
        ($0 base, capped at $89/mo for all 14 modules).
      </Row>
      <Row tag="In progress" tagTone="progress" title="Flagship Core Polish">
        Cursor pagination for large task, project, and ticket lists; nested Docs
        wiki trees with backlinks and inline comments; single-mount Chat threads
        with optimistic updates; and a slide-over Task inspector with keyboard
        shortcuts.
      </Row>
      <Row
        tag="Planned"
        tagTone="planned"
        title="Collaboration, Service Desks & Zero Lock-In Export"
      >
        Nested Drive folders with file versioning and expiring share links,
        Calendar free/busy overlays and private .ics feeds, Whiteboards mind-map
        mode and workshop timers, domain-verified external shared inboxes, and
        1-click full workspace ZIP export.
      </Row>
    </Information>
  );
}

export function ChangelogPage() {
  return (
    <Information
      eyebrow="Changelog"
      title="Changelog"
      intro="Release highlights from Kyren’s commit history. Availability depends on the version and enabled modules your organization runs."
    >
      <Row
        tag="Dec 16, 2026"
        tagTone="shipped"
        title="Public Site, All 14 Module Pages & Modular Pricing"
      >
        Restored the scroll-driven Thread landing page with 14 bespoke module
        previews, shipped /modules/[slug] detail pages with 36 custom app
        figures, launched flat per-workspace modular pricing ($0 base, $5–$19/mo
        per module, capped at $89/mo), and unified header and footer chrome.
      </Row>
      <Row
        tag="Dec 16, 2026"
        tagTone="shipped"
        title="Unified Dashboard, +Modules Catalog & /platform Console"
      >
        Shipped the unified My Home / Workspace /dashboard, 50/50 split-screen
        onboarding with live workspace preview, the sidebar +Modules discovery
        dialog, and /platform super-admin views (executive summary, tenants,
        feature flags, email suppression, and support queue).
      </Row>
      <Row
        tag="Dec 16, 2026"
        tagTone="shipped"
        title="Real-Time SSE, Redis EventBus, OpenAPI 3.1 & PWA"
      >
        Added /api/realtime/stream backed by Redis Pub/Sub (with in-process
        fallback), unified /api/cron/tick, PostgreSQL tsvector GIN full-text
        search, /api/v1/openapi.json, installable PWA manifest and mobile bottom
        nav, and security header hardening.
      </Row>
      <Row
        tag="Dec 16, 2026"
        tagTone="shipped"
        title="Milestones, Docs JSON, HR Org Chart & Encrypted Payroll"
      >
        Added project milestones and weekly status updates, canonical
        contentJson storage for Docs, cycle-safe HR org charts and onboarding
        checklists, and AES-256-GCM encrypted payroll bank details.
      </Row>
      <Row
        tag="Nov 23, 2026"
        tagTone="neutral"
        title="Rebrand to Kyren & Connection Pool Hardening"
      >
        Rebranded the platform and workspace as Kyren (KYR), reorganized
        navigation across all 14 modules, and tuned database connection pooling
        for serverless deployments.
      </Row>
      <Row
        tag="Nov 20, 2026"
        tagTone="neutral"
        title="ClamAV Scanning, Self-Hosted Ops & Legal Policies"
      >
        Added optional ClamAV malware scanning, encrypted off-machine backups
        with one-command rollback, webhook health alerts, sign-up and invitation
        rate limits, Payroll off-by-default for new organizations, and Privacy,
        Terms, Cookies, DPA, and Subprocessors pages.
      </Row>
    </Information>
  );
}

export function AboutPage() {
  return (
    <Information
      eyebrow="About"
      title="About Kyren"
      intro="Kyren brings project work, team conversations and business operations into one organization workspace."
    >
      <Row title="From request to delivery">
        Connect a support ticket to a task, keep its specification in Docs and
        discuss the work in the project channel.
      </Row>
      <Row title="Built for organizations">
        People can belong to more than one organization. Each organization
        controls its own members, roles and enabled modules.
      </Row>
      <Row title="Workspace support">
        For invitations, permissions or deployment support, contact your
        workspace administrator.
      </Row>
      <Row id="contact" title="Operator & contact">
        Kyren is operated for your organization by your deployment operator. For
        privacy requests, data exports, or legal inquiries, contact your
        workspace administrator or the operator managing your Kyren deployment.
      </Row>
    </Information>
  );
}

export function SecurityPage() {
  return (
    <Information
      eyebrow="Security"
      title="Workspace security"
      intro="Defense-in-depth access control, strict tenant isolation, encryption at rest, and immutable audit trails across every module."
    >
      <Row
        tag="Access"
        tagTone="shipped"
        title="Tri-Scoped RBAC & Access Inspection"
      >
        Permissions are enforced across organization, team, and project scopes
        with Owner, Admin, Member, and Guest defaults, custom roles, live
        effective-permission inspection
        (/settings/organization/roles/access-check), and instant permission
        cache invalidation on role changes.
      </Row>
      <Row tag="Isolation" tagTone="shipped" title="Strict Tenant Isolation">
        Every database query, mutation, full-text search result, file download,
        and SSE real-time event is strictly scoped to the active
        organization—verified by cross-module tenant isolation regression tests.
      </Row>
      <Row tag="Auth" tagTone="shipped" title="Sign-In, 2FA & Network Controls">
        Administrators can require two-factor authentication (with operator
        recovery reset for locked-out accounts), restrict access by IP address,
        and rely on built-in sign-up rate limiting (20 per network per hour) and
        per-organization invitation caps.
      </Row>
      <Row
        tag="Encryption"
        tagTone="shipped"
        title="Field-Level Encryption (enc:v1:)"
      >
        Sensitive records such as employee payroll bank details are encrypted at
        rest using AES-256-GCM, masked to the last four digits by default, and
        require fresh authentication plus an audit log entry to reveal.
      </Row>
      <Row
        tag="Files"
        tagTone="shipped"
        title="Upload Scanning & Object Storage"
      >
        Self-hosted operators can enable ClamAV malware scanning for uploaded
        files, alongside strict file-type validation and S3-compatible object
        storage with configurable trash retention.
      </Row>
      <Row
        tag="Audit"
        tagTone="shipped"
        title="Immutable Audit Log & API Hardening"
      >
        Role changes, module toggles, invitations, and sensitive reveals are
        written to an immutable audit log with filtering and CSV export, paired
        with hardened HTTP security headers and scoped bearer API keys.
      </Row>
      <Row
        tag="Operations"
        tagTone="shipped"
        title="Self-Hosted Backups & Monitoring"
      >
        Includes encrypted off-machine backups, verified restore and one-command
        rollback tooling, bounce and complaint email suppression, and webhook
        alerts for database, job, uptime, and disk health.
      </Row>
    </Information>
  );
}

export function StatusPage() {
  const [state, setState] = useState<"checking" | "ok" | "unavailable">(
    "checking",
  );
  const [checked, setChecked] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch(apiPath("/api/health"), {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(10000),
          ]),
        });
        const data = await response.json();
        if (!controller.signal.aborted)
          setState(response.ok && data.status === "ok" ? "ok" : "unavailable");
      } catch {
        if (!controller.signal.aborted) setState("unavailable");
      } finally {
        if (!controller.signal.aborted)
          setChecked(new Date().toLocaleTimeString());
      }
    }
    void check();
    return () => controller.abort();
  }, [attempt]);
  return (
    <Information
      eyebrow="Status"
      title="Service status"
      intro="This check asks the running application to connect to its database."
    >
      <Row title="Application and database">
        <p role="status">
          {state === "checking"
            ? "Checking…"
            : state === "ok"
              ? "Operational"
              : "Unable to verify service health"}
          {checked && state !== "checking" ? ` · Checked at ${checked}` : ""}
        </p>
        <Button
          variant="custom"
          disabled={state === "checking"}
          onClick={() => {
            setState("checking");
            setAttempt((n) => n + 1);
          }}
        >
          Check again
        </Button>
      </Row>
    </Information>
  );
}
