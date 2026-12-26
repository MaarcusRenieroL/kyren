import { useCallback, useEffect, useRef, useState } from "react";
import type { useTrpcClient } from "@kyren/api/react";
import type { Draft, Person } from "../composer";
import type {
  ChannelData,
  Outputs,
  UseChannelStateReturn,
} from "./channel-view-types";
import { useChannelMessages } from "./use-channel-messages";

export function useChannelState({
  id,
  name,
  anchor,
  online,
  trpc,
  sidebar,
  people,
}: {
  id?: string;
  name?: string;
  anchor: string | null;
  online: boolean;
  trpc: ReturnType<typeof useTrpcClient>;
  sidebar: { refresh: () => void };
  people: Person[];
}): UseChannelStateReturn {
  const [channel, setChannel] = useState<
    ChannelData | Extract<Outputs["chat"]["get"], { access: "none" }> | null
  >(null);
  const [error, setError] = useState<"missing" | "failed" | null>(null);
  const [typers, setTypers] = useState<string[]>([]);
  const [readers, setReaders] = useState<
    Array<{ memberId: string; name: string; lastReadAt: Date | string }>
  >([]);
  const [readMark, setReadMark] = useState<Date | null>(null);
  const [retryIn, setRetryIn] = useState(8);

  const readMarkFor = useRef<string | null>(null);
  const scrolledToUnread = useRef(false);
  const scrolledAnchor = useRef<string | null>(null);
  const markedUnread = useRef(false);
  const lastTyping = useRef(0);
  const list = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const lastCount = useRef(0);
  const lastNewestId = useRef<string | null>(null);
  const loadSeq = useRef(0);

  const channelId = channel?.id;
  const full = channel?.access === "full" ? channel : null;

  const msgs = useChannelMessages({
    channelId,
    full,
    anchor,
    online,
    trpc,
    sidebar,
    people,
  });
  const { setMessages, setLocal, loadError, refresh: refreshMessages } = msgs;

  const loadChannel = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      const data = await trpc.chat.get.query(id ? { id } : { name });
      if (seq !== loadSeq.current) return;
      setChannel(data);
      setError(null);
    } catch (caught) {
      if (seq !== loadSeq.current) return;
      const code = (caught as { data?: { code?: string } }).data?.code;
      setError(code === "NOT_FOUND" ? "missing" : "failed");
    }
  }, [trpc, id, name]);

  useEffect(() => {
    setChannel(null);
    setMessages(null);
    setLocal([]);
    setError(null);
    setReadMark(null);
    setTypers([]);
    setReaders([]);
    readMarkFor.current = null;
    scrolledToUnread.current = false;
    scrolledAnchor.current = null;
    markedUnread.current = false;
    lastCount.current = 0;
    lastNewestId.current = null;
    void loadChannel();
  }, [loadChannel, setMessages, setLocal]);

  useEffect(() => {
    if (!full || readMarkFor.current === full.id) return;
    readMarkFor.current = full.id;
    setReadMark(
      full.joined && full.lastReadAt ? new Date(full.lastReadAt) : null,
    );
  }, [full]);

  useEffect(() => {
    if (online && !loadError) return;
    let remaining = 8;
    setRetryIn(remaining);
    const intervalId = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        remaining = 8;
        setRetryIn(remaining);
        void refreshMessages();
      } else {
        setRetryIn(remaining);
      }
    }, 1000);
    return () => clearInterval(intervalId);
  }, [online, loadError, refreshMessages]);

  useEffect(() => {
    if (!channelId || !full?.joined) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible" || markedUnread.current) {
        return;
      }
      void trpc.chat.markRead
        .mutate({ channelId })
        .then(() => sidebar.refresh())
        .catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [channelId, full?.joined, trpc, sidebar]);

  useEffect(() => {
    if (!channelId || !msgs.messages || !full?.joined) return;
    const newestId = msgs.messages[msgs.messages.length - 1]?.id ?? null;
    if (markedUnread.current) return;
    if (
      msgs.messages.length === lastCount.current ||
      (newestId && newestId === lastNewestId.current)
    ) {
      lastCount.current = msgs.messages.length;
      return;
    }
    lastCount.current = msgs.messages.length;
    lastNewestId.current = newestId;

    if (document.visibilityState === "visible") {
      void trpc.chat.markRead
        .mutate({ channelId })
        .then(() => sidebar.refresh())
        .catch(() => undefined);
    }
  }, [msgs.messages, channelId, full?.joined, trpc, sidebar]);

  useEffect(() => {
    const el = list.current;
    if (!el || !msgs.messages) return;

    if (anchor) {
      if (scrolledAnchor.current !== anchor) {
        const target = document.getElementById(`message-${anchor}`);
        if (target) {
          scrolledAnchor.current = anchor;
          stickToBottom.current = false;
          target.scrollIntoView({ block: "center" });
        }
      }
      return;
    }

    const divider = document.getElementById("unread-divider");
    if (divider && !scrolledToUnread.current) {
      scrolledToUnread.current = true;
      stickToBottom.current = false;
      divider.scrollIntoView({ block: "start" });
      return;
    }

    if (stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [msgs.messages, msgs.local, anchor, readMark]);

  useEffect(() => {
    if (!channelId || !full) return;
    let live = true;
    const poll = () => {
      if (document.visibilityState !== "visible") return;
      trpc.chat.typingNow
        .query({ channelId })
        .then((names) => live && setTypers(names))
        .catch(() => undefined);
    };
    const pollId = setInterval(poll, 3000);
    return () => {
      live = false;
      clearInterval(pollId);
    };
  }, [trpc, channelId, full]);

  useEffect(() => {
    if (!channelId || !full) return;
    let live = true;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      trpc.chat.readState
        .query({ channelId })
        .then((rows) => live && setReaders(rows))
        .catch(() => undefined);
    };
    load();
    const intervalId = setInterval(load, 8000);
    return () => {
      live = false;
      clearInterval(intervalId);
    };
  }, [trpc, channelId, full]);

  const typed = () => {
    if (!channelId || Date.now() - lastTyping.current < 3000) return;
    lastTyping.current = Date.now();
    void trpc.chat.typing.mutate({ channelId }).catch(() => undefined);
  };

  return {
    channel,
    full,
    channelId,
    error,
    loadChannel,
    messages: msgs.messages,
    hasMore: msgs.hasMore,
    loadError: msgs.loadError,
    local: msgs.local,
    setLocal: msgs.setLocal,
    typers,
    readers,
    readMark,
    setReadMark: (value: React.SetStateAction<Date | null>) => {
      setReadMark((prev) => {
        const next = typeof value === "function" ? value(prev) : value;
        markedUnread.current = next !== null;
        return next;
      });
    },
    retryIn,
    list,
    stickToBottom,
    refresh: msgs.refresh,
    loadOlder: () => msgs.loadOlder(list.current),
    deliver: msgs.deliver,
    send: (draft: Draft) =>
      msgs.send(draft, () => {
        markedUnread.current = false;
        stickToBottom.current = true;
      }),
    typed,
    lastCount,
    scrolledToUnread,
  };
}
