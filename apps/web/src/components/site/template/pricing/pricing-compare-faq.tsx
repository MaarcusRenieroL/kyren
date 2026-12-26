"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@kyren/ui/shadcn/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@kyren/ui/shadcn/table";
import { Check, ChevronDown, Minus } from "lucide-react";
import { SiteSection } from "../../shell/site-layout";

const COMPARE_ROWS = [
  {
    feature: "Core modules (Dashboard & Settings)",
    values: ["Included", "Included", "Included"],
  },
  {
    feature: "Optional modules",
    values: ["Up to 3", "Choose any ($5–$19)", "All 14 included"],
  },
  {
    feature: "Members",
    values: ["Up to 5", "Up to 25 ($0/seat)", "Unlimited ($0/seat)"],
  },
  {
    feature: "External guests",
    values: ["Up to 2", "Up to 10", "Unlimited"],
  },
  {
    feature: "File storage",
    values: ["1 GB", "50 GB", "500 GB"],
  },
  {
    feature: "Audit log retention",
    values: ["7 days", "1 year", "Unlimited"],
  },
  {
    feature: "Custom roles & overrides",
    values: [false, true, true],
  },
  {
    feature: "REST API keys & webhooks",
    values: [false, true, true],
  },
  {
    feature: "SAML SSO & IP allowlists",
    values: [false, false, true],
  },
] as const;

const FAQS = [
  {
    q: "Why do you charge per module instead of per seat?",
    a: "Every person you invite — whether full-time, contractor, or guest — makes the workspace more accurate. Flat per-module pricing ($0 per seat) means you never hesitate to add teammates.",
  },
  {
    q: "How does the $89/mo cap on Custom Workspace work?",
    a: "Each optional module has a flat monthly rate between $5 and $19. Once your enabled modules exceed $89/mo, your workspace bill is automatically capped at $89/mo.",
  },
  {
    q: "Can I turn modules on or off at any time?",
    a: "Yes. Owners can enable or disable modules in Settings → Organization → Modules. If another module depends on one you are turning off (for example, Tasks depends on Projects), Kyren asks before disabling it.",
  },
  {
    q: "What happens to my data if I disable a module?",
    a: "Your data stays safely stored in Postgres while the module is hidden from navigation. Re-enabling the module restores everything as you left it.",
  },
  {
    q: "What is included in Self-Hosted ($29/mo)?",
    a: "The complete 14-module platform packaged as a single-VM Docker Compose stack (Postgres, migrations, background jobs, Caddy HTTPS, and documented nightly backups).",
  },
] as const;

function Cell({ value }: { value: string | boolean }) {
  if (typeof value === "boolean") {
    return value ? (
      <Check
        className="mx-auto size-4 text-[var(--green)]"
        aria-label="Included"
      />
    ) : (
      <Minus
        className="mx-auto size-4 text-[var(--ink3)]"
        aria-label="Not included"
      />
    );
  }
  return <span className="text-xs font-medium text-[var(--ink)]">{value}</span>;
}

export function PricingCompareAndFaq() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      <SiteSection tone="default">
        <h2 className="k-display text-3xl font-bold tracking-[-0.035em] text-[var(--ink)]">
          Compare plans
        </h2>

        <div className="mt-8 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--tile)]">
          <Table className="min-w-[600px]">
            <TableHeader>
              <TableRow>
                <TableHead className="px-5 py-4">Capability</TableHead>
                <TableHead className="px-5 py-4 text-center">Starter</TableHead>
                <TableHead className="px-5 py-4 text-center text-[var(--accent)]">
                  Custom Workspace
                </TableHead>
                <TableHead className="px-5 py-4 text-center">Scale</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {COMPARE_ROWS.map((row) => (
                <TableRow key={row.feature}>
                  <TableCell className="px-5 py-3.5 font-medium text-[var(--ink)]">
                    {row.feature}
                  </TableCell>
                  {row.values.map((val, idx) => (
                    <TableCell key={idx} className="px-5 py-3.5 text-center">
                      <Cell value={val} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SiteSection>

      <SiteSection tone="default" borderBottom={false}>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="k-display text-3xl font-bold tracking-[-0.035em] text-[var(--ink)]">
              Pricing questions
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink2)] sm:text-base">
              Need a custom deployment or procurement review? Reach out via{" "}
              <Link
                href="/about#contact"
                className="font-medium text-[var(--accent)] underline underline-offset-2"
              >
                About & Contact
              </Link>
              .
            </p>
          </div>

          <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <Collapsible
                  key={item.q}
                  open={open}
                  onOpenChange={(next) => setOpenFaq(next ? idx : null)}
                >
                  <CollapsibleTrigger className="flex w-full items-center justify-between gap-4 py-5 text-left">
                    <span className="text-base font-semibold text-[var(--ink)]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-[var(--ink3)] transition-transform ${
                        open ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <p className="pb-5 text-sm leading-relaxed text-[var(--ink2)]">
                      {item.a}
                    </p>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </div>
        </div>
      </SiteSection>
    </>
  );
}
