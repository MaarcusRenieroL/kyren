import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { publicArticles } from "@kyren/api/server";
import { db } from "@kyren/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Help centre" };

export default async function HelpCentre({
  params,
}: Readonly<{ params: Promise<{ org: string }> }>) {
  const { org } = await params;
  const data = await publicArticles(db, org);

  if (!data) notFound();

  const { organization, articles } = data;

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <div className="mb-6">
        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">
          Knowledge base
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
          {organization} help centre
        </h1>
      </div>
      {articles.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-6 text-sm text-ink-2">
          No articles yet.
        </div>
      ) : (
        <ul className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-surface">
          {articles.map((article) => (
            <li key={article.slug}>
              <Link
                href={`/help/${org}/${article.slug}`}
                className="block px-5 py-3.5 text-sm font-medium text-ink transition-colors hover:bg-sunken/60"
              >
                {article.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
