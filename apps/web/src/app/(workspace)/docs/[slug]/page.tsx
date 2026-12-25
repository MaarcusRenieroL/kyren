import dynamic from "next/dynamic";

import { Skeleton } from "@kyren/ui/shadcn/skeleton";

const NotionEditorPage = dynamic(
  () =>
    import("~/src/features/docs/components/pages/doc/notion-editor-page").then(
      (mod) => mod.NotionEditorPage,
    ),
  {
    loading: () => (
      <div className="mx-auto flex max-w-3xl flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-[55vh] w-full rounded-lg" />
      </div>
    ),
  },
);

type Props = {
  params: Promise<{
    slug: string;
  }>;
};

export default async function DocPage({ params }: Props) {
  const { slug } = await params;

  return <NotionEditorPage slug={slug} />;
}
