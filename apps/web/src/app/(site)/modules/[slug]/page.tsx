import { moduleRegistry } from "@kyren/modules";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JSX } from "react";

import { SitePage } from "~/src/components/site/site-page";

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
  const mod = moduleRegistry.find((entry) => entry.id === slug);

  return mod ? { title: mod.name } : {};
}

export default async function Page({
  params,
}: {
  params: Promise<Params>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const mod = moduleRegistry.find((entry) => entry.id === slug);

  if (!mod) notFound();

  return <SitePage page="module" module={mod.id} />;
}
