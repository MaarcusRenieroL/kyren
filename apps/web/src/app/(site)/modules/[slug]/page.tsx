import Link from "next/link";
import { ArrowLeftIcon, ArrowRightIcon, CheckCircle2Icon } from "lucide-react";
import { moduleRegistry } from "@kyren/modules";
import { Logo } from "@kyren/ui/components/logo";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JSX } from "react";

import { SitePage } from "~/src/components/site/site-page";
import { paths } from "~/src/lib/paths";

const detailModules = {
  tasks: "Tasks",
  docs: "Docs",
} as const;

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return moduleRegistry.map((entry) => ({ slug: entry.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const detailName = detailModules[slug as keyof typeof detailModules];

  if (detailName) return { title: detailName };

  const liveMod = moduleRegistry.find((entry) => entry.id === slug);

  return liveMod ? { title: liveMod.name } : {};
}

export default async function Page({
  params,
}: {
  params: Promise<Params>;
}): Promise<JSX.Element> {
  const { slug } = await params;

  if (slug in detailModules) {
    return (
      <SitePage page="module" module={slug as keyof typeof detailModules} />
    );
  }

  const mod = moduleRegistry.find((entry) => entry.id === slug);

  if (!mod) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 sm:px-8">
          <Link href={paths.home()} aria-label="Kyren home">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href={paths.auth.signIn()}>Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href={paths.auth.signUp()}>Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
        <Link
          href="/modules"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3 hover:text-ink"
        >
          <ArrowLeftIcon className="size-3.5" />
          All modules
        </Link>

        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">
              {mod.name}
            </h1>
            <Badge variant="secondary" className="font-mono text-xs">
              {mod.core ? "Core module" : "Optional add-on"}
            </Badge>
          </div>

          <p className="max-w-2xl text-base leading-relaxed text-ink-2">
            {mod.description}
          </p>

          <div className="mt-8 rounded-xl border border-hairline bg-surface p-6">
            <h2 className="text-sm font-semibold text-ink">
              Included in this module
            </h2>
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {mod.nav.map((navItem) => (
                <li
                  key={navItem.id}
                  className="flex items-center gap-2 text-sm text-ink-2"
                >
                  <CheckCircle2Icon className="size-4 shrink-0 text-signal" />
                  <span>{navItem.label}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-hairline pt-5">
              <Button asChild size="sm" className="gap-1.5">
                <Link href={paths.auth.signUp()}>
                  Enable {mod.name} in Kyren
                  <ArrowRightIcon className="size-3.5" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/modules">Browse all 14 modules</Link>
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
