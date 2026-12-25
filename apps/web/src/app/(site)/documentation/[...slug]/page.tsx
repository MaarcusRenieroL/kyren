import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JSX } from "react";
import { DocsArticlePage } from "~/src/components/site/docs/docs-article-page";
import { DOC_PAGES, getDocPage } from "~/src/components/site/docs/registry";

type Params = { slug: string[] };

export function generateStaticParams(): Params[] {
  return DOC_PAGES.map((page) => ({
    slug: page.slug.split("/"),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = getDocPage(slug.join("/"));
  if (!page) return {};

  return {
    title: `${page.title} — Documentation`,
    description: page.summary,
  };
}

export default async function Page({
  params,
}: {
  params: Promise<Params>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const joined = slug.join("/");
  const page = getDocPage(joined);

  if (!page) notFound();

  return <DocsArticlePage slug={page.slug} />;
}
