"use client";

import Link from "next/link";
import { Button } from "@kyren/ui/shadcn/button";
import { ArrowRight } from "lucide-react";
import { SiteContainer } from "./site-layout";

export function SiteClosingCta({
  signedIn,
  title = "Start with the modules your team needs today.",
  lead = "Free for up to 5 members with Core + 3 modules, flat per-workspace pricing as you grow, or self-host on one VM.",
}: {
  signedIn: boolean;
  title?: string;
  lead?: string;
}) {
  return (
    <section className="k-no-print border-t border-[var(--line)] bg-[var(--band)] py-14 sm:py-20">
      <SiteContainer>
        <div
          className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-7 sm:p-10 lg:p-12"
          style={{ boxShadow: "var(--frame-shadow)" }}
        >
          {/* Subtle architectural dot backdrop */}
          <div
            aria-hidden="true"
            className="k-grid-bg pointer-events-none absolute inset-0 opacity-60"
          />
          {/* Cobalt top accent hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent opacity-70"
          />

          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="k-mono mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--tile2)] px-3 py-1 text-[11px] text-[var(--ink2)]">
                <span
                  aria-hidden="true"
                  className="k-live-dot size-1.5 bg-[var(--green)] text-[var(--green)]"
                />
                Ready in 60 seconds · No credit card required
              </div>
              <h2 className="k-display text-3xl font-bold tracking-[-0.035em] text-[var(--ink)] sm:text-4xl">
                {title}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[var(--ink2)] sm:text-lg">
                {lead}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                variant="custom"
                asChild
                className="group inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-5 text-sm font-medium text-[var(--btn-ink)] no-underline transition-all duration-150 hover:opacity-90 active:scale-[0.98]"
              >
                <Link href={signedIn ? "/dashboard" : "/auth/sign-up"}>
                  {signedIn ? "Open Kyren" : "Start free workspace"}
                  <ArrowRight
                    className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-11 rounded-lg px-5 text-sm font-medium transition-all duration-150 active:scale-[0.98]"
              >
                <Link href="/pricing">Compare pricing</Link>
              </Button>
            </div>
          </div>
        </div>
      </SiteContainer>
    </section>
  );
}
