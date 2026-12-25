import type { Metadata } from "next";
import dynamic from "next/dynamic";

import { Skeleton } from "@kyren/ui/shadcn/skeleton";

const BoardEditor = dynamic(
  () =>
    import("~/src/components/whiteboards/board-editor").then(
      (mod) => mod.BoardEditor,
    ),
  {
    loading: () => (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-[70vh] w-full rounded-lg" />
      </div>
    ),
  },
);

export const metadata: Metadata = { title: "Whiteboard" };

export default async function WhiteboardPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;

  return <BoardEditor id={id} />;
}
