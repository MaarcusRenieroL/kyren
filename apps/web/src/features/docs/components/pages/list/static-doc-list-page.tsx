"use client";

import { useEffect, useState } from "react";

import { useTrpcClient } from "@kyren/api/react";
import { EmptyState } from "@kyren/ui/components/empty-state";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { useCurrentUserId } from "~/src/components/permissions/permission-provider";
import { ModuleTabs } from "~/src/components/shell/module-section-nav";

import type { DocsListItem } from "../../../lib/docs";
import { DocTable } from "../../doc-rows";
import { CreateDocModal } from "../home/create-doc-modal";

type StaticDocListPageProps = {
  title: string;
  description: string;
  mode: "my-docs" | "recent";
};

export function StaticDocListPage({
  title,
  description,
  mode,
}: StaticDocListPageProps) {
  const trpc = useTrpcClient();
  const userId = useCurrentUserId();
  const [docs, setDocs] = useState<DocsListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function fetchDocs() {
      try {
        setIsLoading(true);
        setLoadError(null);
        const docsList = await trpc.docs.getAll.query({});

        if (isMounted) {
          setDocs(
            mode === "my-docs"
              ? docsList.filter((doc) => doc.createdByUserId === userId)
              : docsList.slice(0, 12),
          );
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(
            error instanceof Error ? error.message : "Failed to load docs",
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void fetchDocs();

    return () => {
      isMounted = false;
    };
  }, [mode, trpc, userId, reloadTick]);

  return (
    <section className="flex w-full flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[1.75rem] leading-8 sm:text-[length:var(--title-size)] sm:leading-9">
          {title}
        </h1>
        <span className="flex-1" />
        <CreateDocModal />
      </div>
      <ModuleTabs className="mt-4" />
      <p className="mt-3.5 mb-3 text-sm text-ink-2">{description}</p>

      {isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-12" />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border border-danger/30 bg-danger/5 px-6 py-10 text-center"
        >
          <p className="text-sm text-danger-text">{loadError}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadTick((tick) => tick + 1)}
          >
            Retry
          </Button>
        </div>
      ) : docs.length ? (
        <DocTable docs={docs} />
      ) : (
        <EmptyState
          title="No docs found."
          description="Create a doc and it will appear here."
          action={<CreateDocModal triggerVariant="outline" />}
        />
      )}
    </section>
  );
}
