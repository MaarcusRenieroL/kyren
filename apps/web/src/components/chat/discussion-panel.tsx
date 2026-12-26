"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLinkIcon, FileIcon, MessageSquareIcon } from "lucide-react";

import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@kyren/api/server";
import { useTrpcClient } from "@kyren/api/react";
import { toastError } from "@kyren/ui/index";
import { cn } from "@kyren/ui/lib/utils";
import { Button } from "@kyren/ui/shadcn/button";
import { Skeleton } from "@kyren/ui/shadcn/skeleton";

import { useReachable } from "~/src/components/permissions/permission-provider";

import { ChannelView, usePeople } from "./channel-view";
import { Composer, type Draft } from "./composer";
import { CustomEmojiProvider } from "./custom-emoji";
import {
  fileSize,
  MessageBody,
  messageTime,
  relativeAgo,
} from "./message-body";
import { Avatar, type MessageView } from "./message-item";

type Outputs = inferRouterOutputs<AppRouter>["chat"];
type Summary = Extract<Outputs["discussion"], { exists: true }>;

/**
 * The conversation about a task, doc or project, on its own page: who is in
 * it, what was said last, files shared there, and a box to reply. It is made
 * the first time someone starts it.
 */
export function DiscussionPanel({
  type,
  id,
  variant = "compact",
  className,
}: {
  type: "task" | "doc" | "project";
  id: string;
  variant?: "compact" | "full";
  className?: string;
}) {
  const canView = useReachable("chat.view");
  const canPost = useReachable("chat.post");
  const canAttach = useReachable("chat.files.upload");

  if (!canView) return null;

  return (
    <CustomEmojiProvider>
      <Panel
        type={type}
        id={id}
        variant={variant}
        canPost={canPost}
        canAttach={canAttach}
        className={className}
      />
    </CustomEmojiProvider>
  );
}

function Panel({
  type,
  id,
  variant = "compact",
  canPost = true,
  canAttach = true,
  className,
}: {
  type: "task" | "doc" | "project";
  id: string;
  variant?: "compact" | "full";
  canPost?: boolean;
  canAttach?: boolean;
  className?: string;
}) {
  const trpc = useTrpcClient();
  const people = usePeople();
  const [summary, setSummary] = useState<
    Summary | { exists: false } | "failed" | null
  >(null);
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [starting, setStarting] = useState(false);
  const channelId =
    summary && summary !== "failed" && summary.exists
      ? summary.channelId
      : null;
  const scroller = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const loadSeq = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      const data = await trpc.chat.discussion.query({ type, id });
      if (!mountedRef.current || seq !== loadSeq.current) return;

      setSummary(data.exists ? data : { exists: false });

      if (data.exists && variant === "compact") {
        const page = await trpc.chat.messages.query({
          channelId: data.channelId,
        });
        if (!mountedRef.current || seq !== loadSeq.current) return;

        setMessages(page.messages.slice(-5));
      } else {
        setMessages([]);
      }
    } catch {
      if (mountedRef.current && seq === loadSeq.current) {
        setSummary("failed");
      }
    }
  }, [trpc, type, id, variant]);

  useEffect(() => {
    setSummary(null);
    setMessages([]);
    void load();

    if (variant === "full") return;

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 10_000);

    return () => clearInterval(timer);
  }, [load, variant]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length]);

  const start = async () => {
    setStarting(true);

    try {
      await trpc.chat.discuss.mutate({ type, id });
      await load();
    } catch (error) {
      toastError(error, "Could not start the discussion");
    } finally {
      setStarting(false);
    }
  };

  const send = async (draft: Draft) => {
    if (!channelId) {
      throw new Error("Discussion is still loading.");
    }

    await trpc.chat.send.mutate({
      channelId,
      body: draft.body,
      fileIds: draft.fileIds,
      clientId: crypto.randomUUID(),
    });
    await load();
  };

  if (summary === "failed") {
    if (variant === "full") {
      return (
        <section
          aria-label="Discussion"
          className={cn(
            "flex flex-col items-start justify-between gap-3 rounded-2xl border border-hairline bg-surface p-6 sm:flex-row sm:items-center",
            className,
          )}
        >
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Couldn’t load discussion
            </h2>
            <p className="mt-1 text-[13px] text-ink-3">
              The project discussion could not be loaded right now.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSummary(null);
              void load();
            }}
          >
            Try again
          </Button>
        </section>
      );
    }
    return null;
  }

  if (variant === "full" && summary && summary.exists) {
    return (
      <div
        className={cn(
          "flex h-[min(70vh,720px)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
          className,
        )}
      >
        <ChannelView
          id={summary.channelId}
          openInChatHref={`/chat/${summary.name}`}
        />
      </div>
    );
  }

  return (
    <section
      aria-label="Discussion"
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/60 bg-sunken/35 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-2">
            <MessageSquareIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">Discussion</h2>
            {summary && summary.exists && summary.unread ? (
              <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[11px] text-ink-inverse">
                {summary.unread} new
              </span>
            ) : null}
          </div>
        </div>
        {summary && summary.exists ? (
          <Link
            href={`/chat/${summary.name}`}
            className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink"
          >
            Open in chat
            <ExternalLinkIcon className="size-3" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      {summary === null ? (
        <div className="flex flex-col gap-3 p-5" aria-busy="true">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-6 rounded-full" />
            <Skeleton className="h-4 w-44" />
          </div>
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
      ) : !summary.exists ? (
        <div className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-[13px] leading-5 text-ink-2">
            Talk this through with the people who can see it. Messages stay
            attached here, and task keys, docs and files you mention link both
            ways.
          </p>
          {canPost ? (
            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              loading={starting}
              onClick={() => void start()}
            >
              <MessageSquareIcon />
              Start a discussion
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4 p-5">
            <div className="flex items-center gap-2 text-[13px] text-ink-2">
              <span className="flex">
                {summary.people.slice(0, 4).map((name, idx) => (
                  <span
                    key={`${name}-${idx}`}
                    title={name}
                    className="-ml-1.5 rounded-full ring-2 ring-surface first:ml-0"
                  >
                    <Avatar name={name} size={20} />
                  </span>
                ))}
              </span>
              <span>
                {summary.messages}{" "}
                {summary.messages === 1 ? "message" : "messages"}
                {summary.lastAt ? ` · ${relativeAgo(summary.lastAt)}` : ""}
              </span>
            </div>

            {messages.length ? (
              <div
                ref={scroller}
                className="flex max-h-[420px] flex-col gap-2.5 overflow-y-auto"
              >
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className="flex gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-sunken/35"
                  >
                    <Avatar
                      name={message.author?.name ?? "Someone"}
                      size={24}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px]">
                        <span className="font-semibold text-ink">
                          {message.author?.name ?? "Someone"}
                        </span>{" "}
                        <span className="font-mono text-[11px] text-ink-3">
                          {messageTime(message.createdAt)}
                        </span>
                      </p>
                      <div className="text-[14px] leading-5">
                        <MessageBody
                          body={
                            message.deleted
                              ? "Message deleted."
                              : message.body || "Attachment"
                          }
                          names={message.names}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-ink-3">
                No messages yet. Say something below.
              </p>
            )}

            {summary.files.length ? (
              <ul className="flex flex-col gap-1 border-t border-hairline/60 pt-3">
                {summary.files.map((file) => (
                  <li key={file.id}>
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] transition-colors hover:bg-hover"
                    >
                      <FileIcon
                        className="size-3.5 text-ink-3"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {file.name}
                      </span>
                      <span className="font-mono text-[11px] text-ink-3">
                        {fileSize(file.size)}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {canPost ? (
            <div className="border-t border-hairline/60 bg-sunken/30 p-3.5">
              <Composer
                compact
                placeholder="Add to the discussion…"
                people={people}
                canAttach={canAttach}
                onSend={send}
                draftScope={
                  channelId ? { channelId, key: channelId } : undefined
                }
              />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
