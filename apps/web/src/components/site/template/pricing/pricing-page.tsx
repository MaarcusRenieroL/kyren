"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import { ArrowRight, Check, Server } from "lucide-react";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";
import {
  ANNUAL_MONTHS,
  CUSTOM_CAP_MONTHLY,
  SCALE_MONTHLY,
  annualMonthlyEquiv,
  dollars,
  workspaceAnnualRate,
  workspaceRate,
} from "../../workspace-pricing";
import { PricingCalculator } from "./pricing-calculator";
import { PricingCompareAndFaq } from "./pricing-compare-faq";

export function PricingPage() {
  const [annual, setAnnual] = useState(false);

  const scalePrice = annual ? annualMonthlyEquiv(SCALE_MONTHLY) : SCALE_MONTHLY;
  const customMin = annual ? annualMonthlyEquiv(5) : 5;
  const customMax = annual
    ? annualMonthlyEquiv(CUSTOM_CAP_MONTHLY)
    : CUSTOM_CAP_MONTHLY;
  const selfHostedMonthly = annual
    ? annualMonthlyEquiv(workspaceRate)
    : workspaceRate;

  const plans = [
    {
      name: "Starter",
      badge: "Free forever",
      price: "$0",
      unit: "/ mo",
      sub: "For small teams trying Kyren for the first time.",
      features: [
        "Core + up to 3 Work or Utility modules",
        "Up to 5 members & 2 guests",
        "1 GB file storage",
        "7-day audit log history",
      ],
      cta: "Start free workspace",
      href: "/auth/sign-up",
      highlighted: false,
    },
    {
      name: "Custom Workspace",
      badge: "Pay per module",
      price: `${dollars(customMin)}–${dollars(customMax)}`,
      unit: "/ mo",
      sub: annual
        ? `$0 base · Capped at $${CUSTOM_CAP_MONTHLY * ANNUAL_MONTHS}/yr for all 14.`
        : `$0 base · Pay only for modules enabled, capped at $${CUSTOM_CAP_MONTHLY}/mo.`,
      features: [
        "Choose any optional modules ($5–$19/mo)",
        "Up to 25 members & 10 guests ($0/seat)",
        "50 GB file storage & 1-year audit log",
        "Custom roles, API keys & webhooks",
      ],
      cta: "Build your workspace",
      href: "#calculator",
      highlighted: true,
    },
    {
      name: "Scale",
      badge: "All 14 included",
      price: dollars(scalePrice),
      unit: "/ mo",
      sub: annual
        ? `Billed ${dollars(SCALE_MONTHLY * ANNUAL_MONTHS)}/yr · 2 months free.`
        : "For larger companies needing unlimited scale and SSO.",
      features: [
        "All 14 workspace modules included",
        "Unlimited members & external guests",
        "500 GB storage & unlimited audit log",
        "SAML SSO, IP allowlists & priority support",
      ],
      cta: "Get started",
      href: "/auth/sign-up",
      highlighted: false,
    },
  ] as const;

  return (
    <SiteShell
      activeRoute="pricing"
      closeTitle="Start free, then turn on modules as you grow."
      closeLead="No per-seat tax. Move between Starter, Custom Workspace, Scale, or Self-Hosted at any time."
    >
      <SitePageHero
        title="Flat per-workspace pricing. Zero per-seat fees."
        lead={`Pay only for the modules your organization turns on — capped at ${dollars(CUSTOM_CAP_MONTHLY)}/mo on Custom Workspace, or self-host on your own VM for ${dollars(workspaceRate)}/mo.`}
        actions={
          <Tabs
            value={annual ? "annual" : "monthly"}
            onValueChange={(v) => setAnnual(v === "annual")}
          >
            <TabsList className="h-auto rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1">
              <TabsTrigger value="monthly" className="text-xs">
                Monthly
              </TabsTrigger>
              <TabsTrigger value="annual" className="gap-2 text-xs">
                Annual
                <Badge
                  variant="signal"
                  className="k-mono h-4 px-1.5 text-[10px]"
                >
                  2 mo free
                </Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        }
        bottom={
          <div className="space-y-8">
            <div className="grid gap-5 lg:grid-cols-3">
              {plans.map((plan) => (
                <div
                  key={plan.name}
                  className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                    plan.highlighted
                      ? "border-[var(--accent)] bg-[var(--tile)]"
                      : "border-[var(--line)] bg-[var(--tile)]"
                  }`}
                  style={{ boxShadow: "var(--shadow)" }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="k-display text-xl font-bold text-[var(--ink)]">
                        {plan.name}
                      </h2>
                      <Badge
                        variant={plan.highlighted ? "signal" : "secondary"}
                        className="k-mono shrink-0"
                      >
                        {plan.badge}
                      </Badge>
                    </div>

                    <div className="mt-5 flex items-baseline gap-1.5">
                      <span className="k-display k-tabular text-4xl font-bold tracking-[-0.03em] text-[var(--ink)]">
                        {plan.price}
                      </span>
                      <span className="text-sm text-[var(--ink3)]">
                        {plan.unit}
                      </span>
                    </div>

                    <p className="mt-2.5 min-h-[2.75rem] text-sm leading-relaxed text-[var(--ink2)]">
                      {plan.sub}
                    </p>

                    <ul className="mt-6 space-y-2.5 border-t border-[var(--line2)] pt-5">
                      {plan.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2.5 text-sm text-[var(--ink2)]"
                        >
                          <Check
                            className="mt-0.5 size-4 shrink-0 text-[var(--green)]"
                            aria-hidden="true"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    variant={plan.highlighted ? "default" : "outline"}
                    asChild
                    className="mt-8 h-11 w-full rounded-lg text-sm font-medium"
                  >
                    <Link href={plan.href}>
                      {plan.cta}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>

            {/* Self-hosted Docker Compose band */}
            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[var(--line)] bg-[var(--band)] p-6 sm:p-7 lg:flex-row lg:items-center">
              <div className="flex items-start gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--tile)] text-[var(--accent)]">
                  <Server className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="k-display text-lg font-bold text-[var(--ink)]">
                      Self-Hosted (One-VM Docker Compose)
                    </h3>
                    <Badge variant="secondary" className="k-mono">
                      {dollars(selfHostedMonthly)}/mo ·{" "}
                      {annual
                        ? `${dollars(workspaceAnnualRate)}/yr`
                        : "All 14 modules"}
                    </Badge>
                  </div>
                  <p className="mt-1 max-w-2xl text-sm text-[var(--ink2)]">
                    Run Kyren on your own infrastructure with Postgres,
                    migrations, background jobs, and Caddy HTTPS in one Compose
                    stack. Your data never leaves your network.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                asChild
                className="h-10 shrink-0 rounded-lg"
              >
                <Link href="/security">Read deployment & security →</Link>
              </Button>
            </div>
          </div>
        }
      />

      <SiteSection id="calculator" tone="band">
        <PricingCalculator annual={annual} />
      </SiteSection>

      <PricingCompareAndFaq />
    </SiteShell>
  );
}
