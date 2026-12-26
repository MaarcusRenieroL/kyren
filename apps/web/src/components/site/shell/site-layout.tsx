import type { ReactNode } from "react";
import { cn } from "@kyren/ui/lib/utils";

export function SiteContainer({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-10", className)}
    >
      {children}
    </div>
  );
}

export function SiteSection({
  id,
  tone = "default",
  borderBottom = true,
  className,
  children,
}: {
  id?: string;
  tone?: "default" | "band";
  borderBottom?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "py-14 sm:py-20",
        tone === "band" ? "bg-[var(--band)]" : "bg-[var(--bg)]",
        borderBottom && "border-b border-[var(--line)]",
        id && "scroll-mt-20",
        className,
      )}
    >
      <SiteContainer>{children}</SiteContainer>
    </section>
  );
}

export function SitePageHero({
  title,
  lead,
  top,
  actions,
  bottom,
}: {
  title: string;
  lead?: string;
  top?: ReactNode;
  actions?: ReactNode;
  bottom?: ReactNode;
}) {
  return (
    <section className="border-b border-[var(--line)] bg-[var(--bg)] py-12 sm:py-16">
      <SiteContainer>
        {top ? <div className="mb-5">{top}</div> : null}

        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <h1 className="k-display text-4xl font-bold tracking-[-0.04em] text-[var(--ink)] sm:text-5xl">
              {title}
            </h1>
            {lead ? (
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--ink2)] sm:text-lg">
                {lead}
              </p>
            ) : null}
          </div>

          {actions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              {actions}
            </div>
          ) : null}
        </div>

        {bottom ? <div className="mt-8">{bottom}</div> : null}
      </SiteContainer>
    </section>
  );
}
