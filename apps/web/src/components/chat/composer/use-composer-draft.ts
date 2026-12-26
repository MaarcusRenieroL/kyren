"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import type { Person } from "./composer-types";

export interface UseComposerDraftProps {
  people: Person[];
  draftScope?: { channelId: string; key: string };
  text: string;
  setText: React.Dispatch<React.SetStateAction<string>>;
}

export interface UseComposerDraftReturn {
  chosen: React.RefObject<Map<string, string>>;
  toBody: (value: string) => string;
  fromBody: (body: string) => string;
  clearDraftRemote: () => void;
}

export function useComposerDraft({
  people,
  draftScope,
  text,
  setText,
}: UseComposerDraftProps): UseComposerDraftReturn {
  const trpc = useTrpcClient();
  const chosen = useRef(new Map<string, string>());
  const draftKey = draftScope?.key;
  const draftChannel = draftScope?.channelId;
  const restored = useRef<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const lastSaved = useRef("");

  const fromBody = useCallback(
    (body: string) =>
      body.replace(/<@([0-9a-f-]{36})>/g, (whole, id: string) => {
        const person = people.find((entry) => entry.memberId === id);
        if (!person) return whole;
        chosen.current.set(person.name, id);
        return `@${person.name}`;
      }),
    [people],
  );

  const toBody = useCallback((value: string) => {
    let body = value.trim();
    for (const [name, id] of [...chosen.current].sort(
      (a, b) => b[0].length - a[0].length,
    )) {
      body = body.split(`@${name}`).join(`<@${id}>`);
    }
    return body.replace(/@(channel|here)\b/g, "<!$1>");
  }, []);

  const fromBodyRef = useRef(fromBody);
  fromBodyRef.current = fromBody;

  useEffect(() => {
    if (!draftKey || !draftChannel) return;
    if (restored.current === draftKey) return;

    restored.current = draftKey;
    setLoadedKey(null);
    lastSaved.current = "";
    chosen.current.clear();
    setText("");
    let live = true;

    trpc.chat.draftGet
      .query({ scope: draftKey })
      .then((data) => {
        if (live && data.body) {
          lastSaved.current = data.body;
          setText((current) => current || fromBodyRef.current(data.body));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (live) setLoadedKey(draftKey);
      });

    return () => {
      live = false;
    };
  }, [draftKey, draftChannel, trpc, setText]);

  useEffect(() => {
    if (!people.length) return;
    setText((current) =>
      /<@[0-9a-f-]{36}>/.test(current) ? fromBody(current) : current,
    );
  }, [people, fromBody, setText]);

  useEffect(() => {
    if (!draftChannel || !draftKey || loadedKey !== draftKey) return;
    const body = toBody(text);
    if (body === lastSaved.current) return;

    const timer = setTimeout(() => {
      lastSaved.current = body;
      void trpc.chat.draftSet
        .mutate({ channelId: draftChannel, scope: draftKey, body })
        .catch(() => undefined);
    }, 900);

    return () => clearTimeout(timer);
  }, [text, draftChannel, draftKey, loadedKey, trpc, toBody]);

  const clearDraftRemote = useCallback(() => {
    if (draftChannel && draftKey) {
      lastSaved.current = "";
      void trpc.chat.draftSet
        .mutate({
          channelId: draftChannel,
          scope: draftKey,
          body: "",
        })
        .catch(() => undefined);
    }
  }, [draftChannel, draftKey, trpc]);

  return {
    chosen,
    toBody,
    fromBody,
    clearDraftRemote,
  };
}
