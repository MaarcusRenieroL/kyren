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
      <h1 className="text-2xl font-semibold text-ink">
        {organization} help centre
      </h1>
      {articles.length === 0 ? (
        <p className="mt-6 text-sm text-ink-2">No articles yet.</p>
      ) : (
        <ul className="mt-6 divide-y divide-hairline rounded-xl border border-hairline">
          {articles.map((article) => (
            <li key={article.slug}>
              <Link
                href={`/help/${org}/${article.slug}`}
                className="block px-4 py-3 text-sm text-ink hover:bg-sunken"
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
