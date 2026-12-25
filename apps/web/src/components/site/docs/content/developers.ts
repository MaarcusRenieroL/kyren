import type { DocPage } from "../types";

export const DEVELOPERS_PAGES: DocPage[] = [
  {
    slug: "developers/rest-api",
    group: "developers",
    title: "REST API Reference (/api/v1)",
    shortTitle: "REST API",
    summary:
      "Query visible projects and tasks programmatically using zk_live_ bearer API keys, pagination limits, OpenAPI 3.1 schema, and per-key rate limiting.",
    badge: "API v1",
    readingMinutes: 6,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Read-only REST endpoints at /api/v1/projects and /api/v1/tasks authenticated with zk_live_ Bearer keys, backed by an OpenAPI 3.1 spec and 120 req/min rate limiting.",
      audience: "Developers and integration engineers.",
      routes: [
        { path: "/admin/api-keys", label: "Issue & revoke keys" },
        { path: "/api/v1/projects", label: "List visible projects" },
        { path: "/api/v1/tasks", label: "List visible tasks" },
        { path: "/api/v1/openapi.json", label: "OpenAPI 3.1 schema" },
      ],
      keyActions: [
        "Create zk_live_ key",
        "Send Bearer request",
        "Paginate with ?limit=",
        "Handle 429 Retry-After",
      ],
      outcome:
        "Permission-scoped programmatic reads that inherit the key owner's exact access.",
    },
    keywords: [
      "rest api",
      "api/v1",
      "openapi",
      "bearer token",
      "zk_live",
      "rate limit",
      "projects",
      "tasks",
    ],
    sections: [
      {
        id: "authentication",
        title: "Authentication & Key Scoping",
        blocks: [
          {
            type: "paragraph",
            text: "Create API keys in Admin -> API Keys. Keys use the zk_live_ prefix and are passed as HTTP Bearer tokens. Every API key acts with the exact permissions of the user who created it—it can only read records that user is permitted to see.",
          },
          {
            type: "code",
            title: "Authenticate a request",
            tabs: [
              {
                label: "cURL",
                language: "bash",
                code: `curl -fsS https://your-domain.example/api/v1/tasks?limit=50 \\
  -H "Authorization: Bearer zk_live_your_api_key_here"`,
              },
              {
                label: "TypeScript",
                language: "ts",
                code: `const res = await fetch("https://your-domain.example/api/v1/tasks?limit=50", {
  headers: {
    Authorization: \`Bearer \${process.env.KYREN_API_KEY}\`,
  },
});

if (!res.ok) {
  throw new Error(\`Kyren API error: \${res.status}\`);
}

const { data } = (await res.json()) as { data: unknown[] };`,
              },
            ],
          },
        ],
      },
      {
        id: "endpoints-and-limits",
        title: "Endpoints, Pagination & Rate Limits",
        blocks: [
          {
            type: "table",
            headers: ["Endpoint", "Method", "Query params", "Notes"],
            rows: [
              [
                "/api/v1/projects",
                "GET",
                "limit (default 100, max 200)",
                "Returns visible projects for the key owner's organization.",
              ],
              [
                "/api/v1/tasks",
                "GET",
                "limit (default 100, max 200)",
                "Returns visible tasks for the key owner's organization.",
              ],
              [
                "/api/v1/openapi.json",
                "GET",
                "—",
                "Public OpenAPI 3.1.0 specification.",
              ],
            ],
          },
          {
            type: "callout",
            variant: "note",
            title: "Rate limit: 120 requests / minute per key",
            body: "Exceeding 120 requests in a 60-second window returns HTTP 429 Too Many Requests with a Retry-After header in seconds. Responses include Cache-Control: no-store.",
          },
        ],
      },
      {
        id: "error-codes",
        title: "HTTP Status Codes",
        blocks: [
          {
            type: "table",
            headers: ["Status", "Meaning"],
            rows: [
              ["200", 'Success — JSON body { "data": [...] }'],
              [
                "401",
                "Missing or invalid Bearer API key (includes WWW-Authenticate: Bearer)",
              ],
              ["403", "Key owner lacks permission for the requested resource"],
              ["404", "Unknown resource"],
              ["429", "Rate limit exceeded (read Retry-After header)"],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "developers/webhooks",
    group: "developers",
    title: "Webhooks & Signature Verification",
    shortTitle: "Webhooks",
    summary:
      "Configure outgoing workspace webhooks in Admin -> Webhooks, inspect delivery logs, and verify HMAC-SHA256 signatures using Svix-compatible headers.",
    badge: "Events",
    readingMinutes: 5,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Subscribe to workspace events in Admin -> Webhooks, inspect per-delivery logs, and verify Svix/Resend HMAC-SHA256 signatures with a 5-minute replay window.",
      audience: "Backend developers and automation builders.",
      routes: [
        { path: "/admin/webhooks", label: "Endpoints & delivery log" },
        { path: "/api/email/events", label: "Inbound Resend webhook" },
      ],
      keyActions: [
        "Register HTTPS endpoint",
        "Inspect delivery status",
        "Verify svix-signature HMAC",
        "Enforce 5-min replay window",
      ],
      outcome:
        "Cryptographically verified webhook integrations with full delivery observability.",
    },
    keywords: [
      "webhooks",
      "svix-signature",
      "hmac",
      "sha256",
      "delivery log",
      "resend",
    ],
    sections: [
      {
        id: "outgoing-webhooks",
        title: "Outgoing Webhooks & Delivery Logs",
        blocks: [
          {
            type: "paragraph",
            text: "Register HTTPS webhook endpoints in Admin -> Webhooks. Every delivery attempt is logged with timestamp, HTTP status code, and payload so administrators can inspect failures without guessing.",
          },
        ],
      },
      {
        id: "signature-verification",
        title: "Verifying Signed Webhook Payloads",
        summary:
          "Kyren verifies inbound Svix/Resend-format webhooks using HMAC-SHA256 over id.timestamp.body with a 5-minute replay tolerance.",
        blocks: [
          {
            type: "code",
            title: "HMAC-SHA256 verification (Node.js)",
            tabs: [
              {
                label: "TypeScript",
                language: "ts",
                code: `import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 5 * 60;

export function verifyWebhookSignature(
  secret: string,
  headers: Headers,
  rawBody: string,
): boolean {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signatures = headers.get("svix-signature");

  if (!id || !timestamp || !signatures) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) {
    return false;
  }

  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key)
    .update(\`\${id}.\${timestamp}.\${rawBody}\`)
    .digest();

  return signatures.split(" ").some((entry) => {
    const [version, value] = entry.split(",");
    if (version !== "v1" || !value) return false;
    const given = Buffer.from(value, "base64");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}`,
              },
            ],
          },
          {
            type: "callout",
            variant: "security",
            title: "Always read the raw request body",
            body: "Compute the HMAC over the exact raw UTF-8 request body string before JSON.parse(), and always compare digests with timingSafeEqual.",
          },
        ],
      },
    ],
  },
  {
    slug: "developers/self-hosting",
    group: "developers",
    title: "Self-Hosting with Docker Compose & Caddy",
    shortTitle: "Self-Hosting",
    summary:
      "Deploy Kyren on a single Linux VM with Docker Compose: Postgres (or external Neon), automatic migrations, background jobs, Caddy HTTPS, and encrypted age + rclone backups.",
    badge: "Deploy",
    readingMinutes: 8,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Deploy Kyren on one Ubuntu/Debian VM using Docker Compose, Caddy automatic HTTPS, bundled or external Postgres, S3/local file storage, and encrypted nightly age + rclone backups.",
      audience: "DevOps, Infrastructure engineers, and Self-hosters.",
      routes: [
        { path: "/api/health", label: "Liveness check" },
        { path: "/api/health/deep", label: "DB & Redis health" },
      ],
      keyActions: [
        "Configure deploy/.env",
        "Boot Docker Compose stack",
        "Verify SPF/DKIM/DMARC",
        "Configure age + rclone backups",
        "Run update.sh / rollback.sh",
      ],
      outcome:
        "Production-grade self-hosted Kyren with automatic TLS and encrypted off-site backups.",
    },
    keywords: [
      "self-hosting",
      "docker",
      "docker compose",
      "caddy",
      "env",
      "backups",
      "age",
      "rclone",
      "rollback",
    ],
    sections: [
      {
        id: "vm-requirements",
        title: "1. VM Requirements & Networking",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: "OS & Hardware",
                body: "Ubuntu 22.04+ or Debian 12 with at least 2 vCPU and 4 GB RAM (initial Docker build needs ~3 GB RAM).",
              },
              {
                title: "Docker",
                body: "Docker Engine + Compose plugin v2.20 or newer (docker compose version).",
              },
              {
                title: "DNS & Firewall",
                body: "Point your domain's A record to the VM's public IP and open ports 80 and 443 (plus 22 for SSH). Postgres and internal services stay on Docker's private network.",
              },
            ],
          },
        ],
      },
      {
        id: "env-configuration",
        title: "2. Configure deploy/.env",
        blocks: [
          {
            type: "table",
            caption: "Required and key optional environment variables",
            headers: ["Variable", "Purpose / Generation"],
            rows: [
              [
                "DOMAIN",
                "Public hostname without https://, e.g. kyren.example.com",
              ],
              [
                "POSTGRES_PASSWORD",
                "Random hex password (openssl rand -hex 24) for bundled Postgres",
              ],
              [
                "DATABASE_URL",
                "Optional — set only when using an external Postgres like Neon",
              ],
              [
                "BETTER_AUTH_SECRET",
                "Session signing key (openssl rand -base64 48)",
              ],
              [
                "FIELD_ENCRYPTION_KEY",
                "Exactly 32 bytes (openssl rand -base64 32). Keep safe—losing it makes encrypted fields unreadable.",
              ],
              ["CRON_SECRET", "Background job secret (openssl rand -hex 32)"],
              [
                "RESEND_API_KEY",
                "Resend key for verification, 2FA codes, and invites",
              ],
              [
                "FILE_STORAGE",
                "local (Docker volume, default) or s3 (with S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY)",
              ],
              ["ANTHROPIC_API_KEY", "Optional — enables opt-in AI features"],
            ],
          },
          {
            type: "callout",
            variant: "warning",
            title: "Never set E2E_SEED_SECRET in production",
            body: "E2E_SEED_SECRET enables a test-only account seeding endpoint. Leave it unset on any real deployment.",
          },
        ],
      },
      {
        id: "start-and-verify",
        title: "3. Start Stack & Verify Health",
        blocks: [
          {
            type: "code",
            title: "Start with bundled Postgres or external DB",
            tabs: [
              {
                label: "Bundled Postgres",
                language: "bash",
                code: `docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env --profile db up -d --build
curl -fsS https://$DOMAIN/api/health`,
              },
              {
                label: "External DB (Neon)",
                language: "bash",
                code: `docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
curl -fsS https://$DOMAIN/api/health`,
              },
            ],
          },
        ],
      },
      {
        id: "backups-and-updates",
        title: "4. Nightly Encrypted Backups, Updates & Rollbacks",
        blocks: [
          {
            type: "paragraph",
            text: "The bundled backup service dumps Postgres and uploaded files nightly at 02:30 UTC, encrypts them with age (keeping the private key off the VM), and syncs 14 days of archives to any rclone remote. Use deploy/update.sh to roll forward and deploy/rollback.sh to revert safely.",
          },
        ],
      },
    ],
  },
  {
    slug: "developers/platform-console",
    group: "developers",
    title: "Platform Console (Operator Guide)",
    shortTitle: "Platform Console",
    summary:
      "Operate a multi-tenant Kyren deployment at /platform: tenant directory, suspension, maintenance mode, seat limits, global announcements, and operator audit logs.",
    badge: "Operator",
    readingMinutes: 4,
    updatedAt: "2026-12-20",
    atAGlance: {
      tldr: "Instance-wide operator console at /platform behind its own role and 2FA: manage tenant directory, suspensions, maintenance mode, seat caps, announcements, and operator audit logs.",
      audience: "Platform operators hosting multi-tenant Kyren.",
      routes: [
        { path: "/platform", label: "Operator overview" },
        { path: "/platform/tenants", label: "Tenant directory" },
        { path: "/platform/flags", label: "Feature flags" },
        { path: "/platform/announcements", label: "Global banners" },
        { path: "/platform/health", label: "System health" },
        { path: "/platform/audit", label: "Operator audit trail" },
      ],
      keyActions: [
        "Suspend or unsuspend tenant",
        "Toggle maintenance mode",
        "Set tenant seat limits",
        "Publish global banner",
      ],
      outcome:
        "Clean fleet-wide operations without exposing private tenant workspace data.",
    },
    keywords: [
      "platform console",
      "operator",
      "tenants",
      "suspension",
      "maintenance mode",
      "seat limits",
      "announcements",
    ],
    sections: [
      {
        id: "operator-capabilities",
        title: "Operator Capabilities (/platform)",
        blocks: [
          {
            type: "paragraph",
            text: "The Platform Console is isolated behind its own operator role and two-factor authentication. It gives instance operators fleet-wide controls without exposing private tenant documents:",
          },
          {
            type: "list",
            items: [
              {
                title: "Tenant Directory & Seat Limits",
                body: "Inspect organizations, enforce per-tenant seat caps, or suspend abusive tenants.",
              },
              {
                title: "Maintenance Mode",
                body: "Temporarily route workspace traffic to /maintenance during major upgrades.",
              },
              {
                title: "Announcements Banner",
                body: "Publish scheduled maintenance or release notices across all active workspaces.",
              },
              {
                title: "Health & Operator Audit Trail",
                body: "Monitor database/queue health (/platform/health) and review every operator action in /platform/audit.",
              },
            ],
          },
        ],
      },
    ],
  },
];
