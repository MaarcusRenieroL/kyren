"use client";

import Link from "next/link";
import { moduleRegistry, type ModuleId } from "@kyren/modules";
import { Badge } from "@kyren/ui/shadcn/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@kyren/ui/shadcn/breadcrumb";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@kyren/ui/shadcn/table";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";
import { MD } from "../../site-data/site-data-modules";
import { MODULE_MONTHLY_RATES, dollars } from "../../workspace-pricing";
import { ModuleMediaStage } from "./module-media-stage";

const PERM_LABEL: Record<number, { label: string; tone: string }> = {
  2: { label: "Full", tone: "text-[var(--green)]" },
  1: { label: "Own", tone: "text-[var(--accent)]" },
  3: { label: "Shared", tone: "text-[var(--amber)]" },
  0: { label: "None", tone: "text-[var(--ink3)]" },
};

const ROLE_COLUMNS = ["Owner", "Admin", "Member", "Guest"] as const;

export function ModuleDetailPage({ slug }: { slug: string }) {
  const idx = moduleRegistry.findIndex((m) => m.id === slug);
  const mod = moduleRegistry[idx] ?? moduleRegistry[0]!;
  const md = MD[mod.id] ?? MD.tasks;
  const rate = MODULE_MONTHLY_RATES[mod.id as ModuleId] ?? 0;

  const prevMod =
    moduleRegistry[(idx - 1 + moduleRegistry.length) % moduleRegistry.length]!;
  const nextMod = moduleRegistry[(idx + 1) % moduleRegistry.length]!;

  const heading = `${md.h1a ?? ""}${md.h1em ?? ""}${md.h1b ?? ""}`;
  const links: Array<[string, number, string]> = md.links ?? [];
  const perms: Array<[string, number[]]> = md.perms ?? [];

  return (
    <SiteShell
      activeRoute="modules"
      closeTitle={`Start using ${md.n} today.`}
      closeLead={md.closeLead}
    >
      <SitePageHero
        title={heading}
        lead={md.lead}
        top={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href="/modules">Modules</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{md.n}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{md.group}</Badge>
              <Badge variant="signal" className="k-mono">
                {rate === 0
                  ? "Core · $0/mo included"
                  : `${dollars(rate)}/mo flat · $0/seat`}
              </Badge>
            </div>
          </div>
        }
        actions={
          <>
            <Button
              variant="custom"
              asChild
              className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-5 text-sm font-medium text-[var(--btn-ink)] no-underline hover:opacity-90"
            >
              <Link href="/auth/sign-up">
                Start free workspace
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              variant="outline"
              asChild
              className="h-11 rounded-lg px-4 text-sm font-medium"
            >
              <Link href={`/documentation/modules/${mod.id}`}>
                Read documentation
              </Link>
            </Button>
            <Button
              variant="outline"
              asChild
              className="h-11 rounded-lg px-4 text-sm font-medium"
            >
              <Link href="/pricing#calculator">Estimate cost</Link>
            </Button>
          </>
        }
        bottom={
          <div className="flex flex-wrap gap-1.5 border-t border-[var(--line2)] pt-5">
            {moduleRegistry.map((entry) => {
              const active = entry.id === mod.id;
              return (
                <Button
                  key={entry.id}
                  variant={active ? "default" : "ghost"}
                  size="xs"
                  asChild
                  className={
                    active
                      ? "bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--ink)]"
                      : "bg-[var(--tile)] text-[var(--ink2)]"
                  }
                >
                  <Link href={`/modules/${entry.id}`}>{entry.name}</Link>
                </Button>
              );
            })}
          </div>
        }
      />

      {/* Media stage: Recorded video walkthrough + interactive screens */}
      <SiteSection tone="band">
        <ModuleMediaStage
          slug={mod.id}
          moduleName={md.n}
          screens={[
            { title: md.s1t, desc: md.s1d },
            { title: md.s2t, desc: md.s2d },
            { title: md.s3t, desc: md.s3d },
          ]}
        />
      </SiteSection>

      {/* Connected Modules */}
      {links.length > 0 ? (
        <SiteSection tone="default">
          <h2 className="k-display text-2xl font-bold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
            How {md.n} connects across Kyren
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--ink2)] sm:text-base">
            Shared entities mean permissions, search, and audit trails work
            automatically across connected modules.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {links.map(([targetName, , reason]) => {
              const targetMod = moduleRegistry.find(
                (m) =>
                  m.name === targetName ||
                  (targetName === "Messages" && m.id === "mail") ||
                  (targetName === "Administration" && m.id === "admin"),
              );

              const content = (
                <>
                  <div className="text-sm font-semibold text-[var(--ink)]">
                    {targetName}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink2)]">
                    {reason}
                  </p>
                </>
              );

              return targetMod ? (
                <Link
                  key={targetName}
                  href={`/modules/${targetMod.id}`}
                  className="k-lift rounded-xl border border-[var(--line)] bg-[var(--tile)] p-5 no-underline"
                >
                  {content}
                </Link>
              ) : (
                <div
                  key={targetName}
                  className="rounded-xl border border-[var(--line)] bg-[var(--tile)] p-5"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </SiteSection>
      ) : null}

      {/* Permissions Matrix */}
      {perms.length > 0 ? (
        <SiteSection tone="band">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="k-display text-2xl font-bold tracking-[-0.03em] text-[var(--ink)] sm:text-3xl">
                Default role permissions
              </h2>
              <p className="mt-2 text-sm text-[var(--ink2)]">
                Every capability below can be customized per organization, team,
                or project.
              </p>
            </div>
            <div className="k-mono flex flex-wrap gap-3 text-xs">
              <span className="text-[var(--green)]">● Full</span>
              <span className="text-[var(--accent)]">● Own</span>
              <span className="text-[var(--amber)]">● Shared</span>
              <span className="text-[var(--ink3)]">● None</span>
            </div>
          </div>

          <div className="mt-6 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--tile)]">
            <Table className="min-w-[520px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4 py-3">Capability</TableHead>
                  {ROLE_COLUMNS.map((role) => (
                    <TableHead key={role} className="px-4 py-3 text-center">
                      {role}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {perms.map(([capability, levels]) => (
                  <TableRow key={capability}>
                    <TableCell className="px-4 py-3 font-medium capitalize text-[var(--ink)]">
                      {capability}
                    </TableCell>
                    {levels.map((lvl, i) => {
                      const meta = PERM_LABEL[lvl] ?? PERM_LABEL[0]!;
                      return (
                        <TableCell
                          key={ROLE_COLUMNS[i]}
                          className={`k-mono px-4 py-3 text-center text-xs font-medium ${meta.tone}`}
                        >
                          {meta.label}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SiteSection>
      ) : null}

      {/* Prev / Next Module Navigation */}
      <SiteSection
        tone="default"
        borderBottom={false}
        className="py-10 sm:py-10"
      >
        <div className="flex items-center justify-between gap-4">
          <Button variant="outline" asChild className="h-10 rounded-lg px-4">
            <Link href={`/modules/${prevMod.id}`}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>{prevMod.name}</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="h-10 rounded-lg px-4">
            <Link href={`/modules/${nextMod.id}`}>
              <span>{nextMod.name}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </SiteSection>
    </SiteShell>
  );
}
