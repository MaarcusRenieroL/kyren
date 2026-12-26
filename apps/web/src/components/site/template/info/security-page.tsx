"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import {
  ArrowRight,
  FileCheck2,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
} from "lucide-react";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";
import {
  AUDIT,
  CHAIN,
  MATRIX,
  ROLES,
} from "../../site-data/site-data-security";

const PILLARS = [
  {
    title: "Tri-scoped RBAC",
    body: "Owner, Admin, Member, and Guest roles enforced across organization, team, and project boundaries with per-person allow/deny overrides and live access inspection.",
    Icon: KeyRound,
  },
  {
    title: "Field-level encryption",
    body: "Private HR leave reasons and payroll bank details are encrypted at rest with AES-256-GCM (enc:v1:), masked by default, and audited on reveal.",
    Icon: Lock,
  },
  {
    title: "Immutable audit log",
    body: "Role changes, module toggles, invitations, shares, and sensitive reveals are logged with actor, timestamp, and CSV export.",
    Icon: FileCheck2,
  },
  {
    title: "One-VM self-hosting",
    body: "Deploy the complete stack on your own VM via Docker Compose with Caddy HTTPS, ClamAV upload scanning, and encrypted off-machine backups.",
    Icon: Server,
  },
] as const;

const PERM_LABEL: Record<number, { label: string; tone: string }> = {
  2: { label: "Full", tone: "text-[var(--green)]" },
  1: { label: "Own", tone: "text-[var(--accent)]" },
  3: { label: "Shared", tone: "text-[var(--amber)]" },
  0: { label: "None", tone: "text-[var(--ink3)]" },
};

export function SecurityPage() {
  const [roleIdx, setRoleIdx] = useState(0);

  return (
    <SiteShell
      activeRoute="security"
      closeTitle="Review our Data Processing Agreement or deploy on your own VM."
      closeLead="Full tenant isolation, GDPR export/erase controls, and transparent subprocessors."
    >
      <SitePageHero
        title="Workspace security & data isolation"
        lead="Defense-in-depth access control, strict organization isolation, field-level encryption at rest, and immutable audit trails across all 14 modules."
        actions={
          <>
            <Button variant="outline" asChild className="h-10 rounded-lg px-4">
              <Link href="/dpa">Read DPA</Link>
            </Button>
            <Button variant="outline" asChild className="h-10 rounded-lg px-4">
              <Link href="/subprocessors">Subprocessors</Link>
            </Button>
          </>
        }
        bottom={
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map(({ title, body, Icon }) => (
              <div
                key={title}
                className="rounded-xl border border-[var(--line)] bg-[var(--tile)] p-5"
                style={{ boxShadow: "var(--shadow)" }}
              >
                <Icon
                  className="size-5 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <h2 className="k-display mt-3 text-base font-bold text-[var(--ink)]">
                  {title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink2)]">
                  {body}
                </p>
              </div>
            ))}
          </div>
        }
      />

      <SiteSection tone="band">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div
            className="rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6"
            style={{ boxShadow: "var(--shadow)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line2)] pb-4">
              <h2 className="k-display text-xl font-bold text-[var(--ink)]">
                Role permission matrix
              </h2>
              <Tabs
                value={String(roleIdx)}
                onValueChange={(v) => setRoleIdx(Number(v))}
              >
                <TabsList className="h-auto flex-wrap rounded-xl bg-[var(--tile2)] p-1">
                  {ROLES.map(([name], i) => (
                    <TabsTrigger
                      key={name}
                      value={String(i)}
                      className="text-xs"
                    >
                      {name}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
            <p className="mt-3 text-sm text-[var(--ink2)]">
              {ROLES[roleIdx]?.[1]}
            </p>

            <div className="mt-4 divide-y divide-[var(--line2)] border-t border-[var(--line2)]">
              {MATRIX.map(([mod, action, levels]) => {
                const lvl = (levels as number[])[roleIdx] ?? 0;
                const meta = PERM_LABEL[lvl] ?? PERM_LABEL[0]!;
                return (
                  <div
                    key={`${mod}-${action}`}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="text-[var(--ink)]">
                      <span className="font-medium">{mod}</span>
                      <span className="text-[var(--ink3)]"> · {action}</span>
                    </span>
                    <span className={`k-mono font-medium ${meta.tone}`}>
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div
              className="rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6"
              style={{ boxShadow: "var(--shadow)" }}
            >
              <h2 className="k-display text-xl font-bold text-[var(--ink)]">
                How access resolves
              </h2>
              <div className="mt-4 space-y-4">
                {CHAIN.map(([step, desc], i) => (
                  <div key={step} className="flex gap-3">
                    <span className="k-mono mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-medium text-[var(--accent)]">
                      {i + 1}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[var(--ink)]">
                        {step}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink2)]">
                        {desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                <ShieldCheck
                  className="size-4 text-[var(--green)]"
                  aria-hidden="true"
                />
                GDPR & Privacy controls built in
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink2)]">
                Members can export or erase their account data from Settings.
                Admins can configure per-channel retention, legal holds, IP
                allowlists, and organization-wide mandatory two-factor sign-in.
              </p>
              <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium">
                <Button variant="link" asChild>
                  <Link href="/dpa" className="inline-flex items-center gap-1">
                    Data Processing Agreement
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="link" asChild>
                  <Link
                    href="/subprocessors"
                    className="inline-flex items-center gap-1"
                  >
                    Subprocessor list
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </SiteSection>

      <SiteSection tone="default" borderBottom={false}>
        <h2 className="k-display text-2xl font-bold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
          Every sensitive change is recorded
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[var(--ink2)] sm:text-base">
          Filterable by person, module, and date range, with one-click CSV
          export for compliance reviews.
        </p>

        <div className="mt-6 divide-y divide-[var(--line2)] rounded-2xl border border-[var(--line)] bg-[var(--tile)] px-5">
          {AUDIT.map(([time, actor, detail, mod], idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between gap-2 py-3.5 text-sm sm:flex-row sm:items-center"
            >
              <div>
                <span className="font-medium text-[var(--ink)]">{actor}</span>{" "}
                <span className="text-[var(--ink2)]">{detail}</span>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="secondary" className="k-mono">
                  {mod}
                </Badge>
                <span className="k-mono text-xs text-[var(--ink3)]">
                  {time}
                </span>
              </div>
            </div>
          ))}
        </div>
      </SiteSection>
    </SiteShell>
  );
}
