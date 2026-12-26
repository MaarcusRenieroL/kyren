"use client";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@kyren/ui/shadcn/collapsible";
import { useCallback, useEffect, useState } from "react";
import { BookOpenIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@kyren/ui/shadcn/alert-dialog";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Textarea } from "@kyren/ui/shadcn/textarea";

import { Revisions, Trash } from "./kb-panels";
import { EmbeddedCardHeader, SetupCardTrigger } from "./ticket-visuals";

type Article = {
  id: string;
  title: string;
  slug: string;
  body: string;
  status: string;
  audience: string;
};

const blank = {
  id: undefined as string | undefined,
  title: "",
  body: "",
  status: "draft" as "draft" | "published",
  audience: "public" as "internal" | "public",
};

/** For people who manage help articles: write, publish and remove them. */
export function KnowledgeBase({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const trpc = useTrpcClient();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [articles, setArticles] = useState<Article[]>([]);
  const [draft, setDraft] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [pendingRestoreId, setPendingRestoreId] = useState<string | null>(null);
  // Bumped after every change, so the open history reloads.
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setArticles(await trpc.kb.list.query({}));
      setLoaded(true);
    } catch {
      setLoadFailed(true);
    }
  }, [trpc]);

  useEffect(() => {
    if (embedded && !loaded) void load();
  }, [embedded, loaded, load]);

  async function run(work: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);

    try {
      await work();
      toastSuccess(done);
      setVersion((v) => v + 1);
      await load();
    } catch (error) {
      toastError(error, "Could not save the article.");
    } finally {
      setBusy(false);
    }
  }

  const performRestore = (revisionId: string) => {
    void run(async () => {
      const restored = await trpc.kb.restoreRevision.mutate({
        revisionId,
      });

      setDraft({
        id: restored.id,
        title: restored.title,
        body: restored.body,
        status: restored.status as "draft",
        audience: restored.audience as "public",
      });
    }, "Earlier version restored");
  };

  const body = (
    <div
      className={
        embedded
          ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
          : "flex flex-col gap-3"
      }
    >
      <div>
        <p className="text-sm text-ink-2">
          Public, published articles appear on your organization&apos;s help
          centre. Internal ones are for your team to paste into replies.
        </p>

        {loadFailed ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 text-sm text-danger-text"
          >
            <span>Could not load help articles.</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-hairline overflow-hidden rounded-xl border border-hairline text-sm">
            {articles.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-ink-3">
                No articles yet.
              </li>
            ) : (
              articles.map((article) => (
                <li
                  key={article.id}
                  className={`flex items-center gap-2 px-3 py-2 transition-colors hover:bg-sunken/50 ${
                    draft.id === article.id ? "bg-sunken/70" : ""
                  }`}
                >
                  <Button
                    variant="custom"
                    type="button"
                    disabled={busy}
                    className="flex-1 truncate text-left font-medium text-ink hover:underline disabled:opacity-60"
                    onClick={() =>
                      setDraft({
                        id: article.id,
                        title: article.title,
                        body: article.body,
                        status: article.status as "draft",
                        audience: article.audience as "public",
                      })
                    }
                  >
                    {article.title}
                  </Button>
                  <span className="rounded-full bg-sunken px-2 py-0.5 text-[11px] text-ink-2">
                    {article.status} · {article.audience}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    aria-label={`Move ${article.title} to the trash`}
                    onClick={() =>
                      void run(async () => {
                        await trpc.kb.remove.mutate({ id: article.id });

                        if (draft.id === article.id) setDraft(blank);
                      }, "Moved to the trash")
                    }
                  >
                    Trash
                  </Button>
                </li>
              ))
            )}
          </ul>
        )}

        {embedded || open ? (
          <Trash key={version} busy={busy} run={run} />
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        <form
          className="flex flex-col gap-3 rounded-xl border border-hairline bg-sunken/30 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (busy || !draft.title.trim()) return;
            void run(async () => {
              await trpc.kb.save.mutate(draft);
              setDraft(blank);
            }, "Article saved");
          }}
        >
          <Input
            aria-label="Article title"
            placeholder="Article title"
            maxLength={150}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
          <Textarea
            aria-label="Article text"
            rows={6}
            maxLength={20000}
            placeholder="Plain text"
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Select
              aria-label="Audience"
              value={draft.audience}
              onValueChange={(value) =>
                setDraft({ ...draft, audience: value as "public" })
              }
            >
              <SelectTrigger
                aria-label="Audience"
                size="sm"
                className="w-28 capitalize"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="public">Public</SelectItem>
                <SelectItem value="internal">Internal</SelectItem>
              </SelectContent>
            </Select>
            <Select
              aria-label="Status"
              value={draft.status}
              onValueChange={(value) =>
                setDraft({ ...draft, status: value as "draft" })
              }
            >
              <SelectTrigger
                aria-label="Status"
                size="sm"
                className="w-28 capitalize"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={busy || !draft.title.trim()}
            >
              {draft.id ? "Save changes" : "Add article"}
            </Button>
            {draft.id ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setDraft(blank)}
              >
                New article
              </Button>
            ) : null}
          </div>
        </form>

        {draft.id ? (
          <Revisions
            key={`${draft.id}-${version}`}
            articleId={draft.id}
            busy={busy}
            onRestore={(revisionId) => {
              const saved = articles.find((article) => article.id === draft.id);
              const unsaved =
                !saved ||
                saved.title !== draft.title ||
                saved.body !== draft.body ||
                saved.status !== draft.status ||
                saved.audience !== draft.audience;

              if (unsaved) {
                setPendingRestoreId(revisionId);
                return;
              }

              performRestore(revisionId);
            }}
          />
        ) : null}
      </div>
    </div>
  );

  const restoreDialog = (
    <AlertDialog
      open={Boolean(pendingRestoreId)}
      onOpenChange={(next) => {
        if (!next) setPendingRestoreId(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Restore earlier version?</AlertDialogTitle>
          <AlertDialogDescription>
            Your unsaved changes will be lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            onClick={() => {
              const targetId = pendingRestoreId;
              if (!targetId) return;
              setPendingRestoreId(null);
              performRestore(targetId);
            }}
          >
            Restore
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  if (embedded) {
    return (
      <section className="rounded-xl border border-hairline bg-surface p-6">
        <EmbeddedCardHeader
          icon={BookOpenIcon}
          title="Help articles"
          description="Publish public guides or keep internal reference notes"
        />
        <div className="mt-4">{body}</div>
        {restoreDialog}
      </section>
    );
  }

  return (
    <Collapsible
      role="group"
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !loaded) void load();
      }}
      className="rounded-xl border border-hairline bg-surface p-4"
    >
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <SetupCardTrigger
          icon={BookOpenIcon}
          title="Help articles"
          description="Publish public guides or keep internal reference notes"
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        forceMount
        className="mt-4 border-t border-hairline pt-4 data-[state=closed]:hidden"
      >
        {body}
      </CollapsibleContent>
      {restoreDialog}
    </Collapsible>
  );
}
