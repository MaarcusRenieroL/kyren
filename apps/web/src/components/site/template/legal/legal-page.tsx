"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@kyren/ui/shadcn/collapsible";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@kyren/ui/shadcn/table";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import { Check, ChevronDown, Link2, Printer, Search } from "lucide-react";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";
import { LEGAL } from "../../site-data/site-data-legal-docs";

export type LegalDocKey =
  | "privacy"
  | "terms"
  | "cookies"
  | "dpa"
  | "subprocessors";

const LEGAL_TABS: Array<{ key: LegalDocKey; href: string; label: string }> = [
  { key: "privacy", href: "/privacy", label: "Privacy policy" },
  { key: "terms", href: "/terms", label: "Terms of service" },
  { key: "cookies", href: "/cookies", label: "Cookie policy" },
  { key: "dpa", href: "/dpa", label: "DPA" },
  { key: "subprocessors", href: "/subprocessors", label: "Subprocessors" },
];

const SUBPROCESSOR_ROWS = [
  {
    vendor: "Cloud VM Provider",
    category: "Infrastructure",
    purpose: "Runs the application server, Postgres database, and file storage",
    data: "All workspace data configured by your organization",
    safeguard: "HTTPS in transit, encrypted at rest, strict tenant isolation",
  },
  {
    vendor: "Resend",
    category: "Email",
    purpose:
      "Delivers sign-in codes, password resets, invitations, and notifications",
    data: "Recipient email addresses and transactional email content",
    safeguard: "TLS transport, scoped API credentials, suppression handling",
  },
  {
    vendor: "Object Storage Provider",
    category: "Backups",
    purpose: "Stores nightly encrypted off-machine backups (14-day retention)",
    data: "Pre-encrypted database and storage snapshots",
    safeguard: "Client-side encrypted before upload; provider cannot read data",
  },
  {
    vendor: "Anthropic (opt-in only)",
    category: "AI (optional)",
    purpose:
      "Powers optional semantic search, triage, meeting recaps, and summaries",
    data: "Only text needed for the active AI feature when admin-enabled",
    safeguard: "Disabled by default; not used to train foundation models",
  },
] as const;

const DPA_HIGHLIGHTS = [
  { label: "Roles", value: "Org = Controller · Kyren = Processor" },
  { label: "Field Encryption", value: "AES-256-GCM (separate key)" },
  { label: "Breach Notice", value: "Within 48 hours of awareness" },
  { label: "Backup Purge", value: "Within 14 days of deletion" },
  { label: "Subprocessor Notice", value: "30 days advance notice" },
] as const;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function LegalPage({ doc }: { doc: LegalDocKey }) {
  const entry = LEGAL[doc] ?? LEGAL.privacy!;
  const title = `${entry.pre}${entry.em}${entry.post}`;
  const [tocOpen, setTocOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vendorQuery, setVendorQuery] = useState("");
  const [vendorCat, setVendorCat] = useState<string>("All");

  const sections = useMemo(
    () =>
      entry.secs.map((sec, idx) => ({
        ...sec,
        id: slugify(sec.t) || `section-${idx + 1}`,
        num: idx + 1,
      })),
    [entry],
  );

  const filteredVendors = useMemo(() => {
    const q = vendorQuery.trim().toLowerCase();
    return SUBPROCESSOR_ROWS.filter((row) => {
      const catMatch = vendorCat === "All" || row.category === vendorCat;
      const textMatch =
        !q ||
        row.vendor.toLowerCase().includes(q) ||
        row.purpose.toLowerCase().includes(q) ||
        row.data.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [vendorQuery, vendorCat]);

  const copyAnchor = (id: string) => {
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    void navigator.clipboard?.writeText(url).catch(() => {});
    window.history.replaceState(null, "", `#${id}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  return (
    <SiteShell activeRoute="legal" showClose={false}>
      <SitePageHero
        title={title}
        lead="Trust & Legal Center · Updated November 2026"
        top={
          <div className="k-no-print flex flex-wrap gap-1.5 border-b border-[var(--line2)] pb-5">
            {LEGAL_TABS.map((tab) => {
              const active = tab.key === doc;
              return (
                <Button
                  key={tab.key}
                  variant={active ? "default" : "ghost"}
                  size="sm"
                  asChild
                  className={
                    active
                      ? "bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--ink)]"
                      : "bg-[var(--tile)] text-[var(--ink2)]"
                  }
                >
                  <Link href={tab.href}>{tab.label}</Link>
                </Button>
              );
            })}
          </div>
        }
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="k-no-print"
          >
            <Printer className="size-3.5" aria-hidden="true" />
            Print / Save PDF
          </Button>
        }
        bottom={
          doc === "dpa" ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {DPA_HIGHLIGHTS.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[var(--line)] bg-[var(--tile)] p-4"
                >
                  <div className="k-mono text-[11px] text-[var(--ink3)] uppercase">
                    {item.label}
                  </div>
                  <div className="mt-1.5 text-xs font-semibold text-[var(--ink)]">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          ) : doc === "subprocessors" ? (
            <div>
              <div className="k-no-print mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="relative w-full sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--ink3)]"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    value={vendorQuery}
                    onChange={(e) => setVendorQuery(e.target.value)}
                    placeholder="Filter subprocessors…"
                    aria-label="Filter subprocessors"
                    className="pl-8 text-xs"
                  />
                </div>

                <Tabs value={vendorCat} onValueChange={setVendorCat}>
                  <TabsList className="h-auto flex-wrap rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1">
                    {[
                      "All",
                      "Infrastructure",
                      "Email",
                      "Backups",
                      "AI (optional)",
                    ].map((cat) => (
                      <TabsTrigger key={cat} value={cat} className="text-xs">
                        {cat}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--tile)]">
                <Table className="min-w-[680px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4 py-3">Vendor</TableHead>
                      <TableHead className="px-4 py-3">Category</TableHead>
                      <TableHead className="px-4 py-3">Purpose</TableHead>
                      <TableHead className="px-4 py-3">
                        Data processed
                      </TableHead>
                      <TableHead className="px-4 py-3">Safeguards</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredVendors.map((row) => (
                      <TableRow key={row.vendor}>
                        <TableCell className="px-4 py-3.5 font-semibold text-[var(--ink)]">
                          {row.vendor}
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <Badge variant="secondary" className="k-mono">
                            {row.category}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-normal text-xs text-[var(--ink2)]">
                          {row.purpose}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-normal text-xs text-[var(--ink2)]">
                          {row.data}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-normal text-xs text-[var(--ink2)]">
                          {row.safeguard}
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredVendors.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="px-4 py-6 text-center text-xs text-[var(--ink3)]"
                        >
                          No subprocessors match that filter.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : undefined
        }
      />

      <SiteSection tone="band" borderBottom={false}>
        {/* Mobile Collapsible TOC */}
        <Collapsible
          open={tocOpen}
          onOpenChange={setTocOpen}
          className="k-no-print mb-6 lg:hidden"
        >
          <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--tile)] px-4 py-3 text-sm font-medium text-[var(--ink)]">
            <span>On this page ({sections.length} sections)</span>
            <ChevronDown
              className={`size-4 transition-transform ${tocOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <nav
              aria-label="Table of contents"
              className="mt-2 rounded-xl border border-[var(--line)] bg-[var(--tile)] p-3"
            >
              <ul className="space-y-1">
                {sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      onClick={() => setTocOpen(false)}
                      className="block rounded-md px-2.5 py-1.5 text-xs text-[var(--ink2)] no-underline hover:bg-[var(--tile2)] hover:text-[var(--ink)]"
                    >
                      {sec.num}. {sec.t}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </CollapsibleContent>
        </Collapsible>

        <div className="grid items-start gap-10 lg:grid-cols-[240px_1fr]">
          {/* Desktop Sticky TOC */}
          <aside className="k-no-print hidden lg:sticky lg:top-24 lg:block">
            <div className="k-mono mb-3 text-[11px] font-semibold tracking-wide text-[var(--ink3)] uppercase">
              Contents
            </div>
            <nav aria-label="Table of contents">
              <ul className="space-y-1 border-l border-[var(--line)]">
                {sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      className="block border-l-2 border-transparent py-1.5 pl-3.5 text-xs text-[var(--ink2)] no-underline transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
                    >
                      <span className="k-mono mr-1.5 text-[var(--ink3)]">
                        {String(sec.num).padStart(2, "0")}
                      </span>
                      {sec.t}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          {/* Legal Clauses (68ch reading measure) */}
          <div className="max-w-[68ch] space-y-10">
            {sections.map((sec) => (
              <article
                key={sec.id}
                id={sec.id}
                className="scroll-mt-24 border-b border-[var(--line)] pb-8 last:border-b-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="k-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)] sm:text-2xl">
                    <span className="k-mono mr-2 text-sm font-normal text-[var(--ink3)]">
                      {String(sec.num).padStart(2, "0")}.
                    </span>
                    {sec.t}
                  </h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => copyAnchor(sec.id)}
                    aria-label={`Copy link to ${sec.t}`}
                    className="k-no-print shrink-0"
                  >
                    {copiedId === sec.id ? (
                      <Check
                        className="size-3.5 text-[var(--green)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Link2 className="size-3.5" aria-hidden="true" />
                    )}
                  </Button>
                </div>

                <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--ink2)] sm:text-[15px]">
                  {sec.paras.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </SiteSection>
    </SiteShell>
  );
}
