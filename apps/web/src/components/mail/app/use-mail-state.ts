"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { toast, toastError } from "@kyren/ui/index";

import type { ComposeDraft, Person } from "../compose-dialog";
import { everyWhileVisible } from "~/src/lib/poll";
import { useRealtimeEvent } from "~/src/lib/use-realtime";
import {
  quote,
  reason,
  stamp,
  type Conversation,
  type Folder,
  type FolderCounts,
  type LabelItem,
  type Row,
  type TemplateItem,
} from "./mail-types";

export function useMailState() {
  const trpc = useTrpcClient();
  const [folder, setFolder] = useState<Folder>("inbox");
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [hasAttachments, setHasAttachments] = useState(false);
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const pagesRef = useRef(1);
  const loadSeqRef = useRef(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [counts, setCounts] = useState<FolderCounts>({
    inboxUnread: 0,
    drafts: 0,
    scheduled: 0,
    snoozed: 0,
  });
  const [people, setPeople] = useState<Person[]>([]);
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [signature, setSignature] = useState<{
    content: string;
    enabled: boolean;
  }>({ content: "", enabled: false });
  const [compose, setCompose] = useState<ComposeDraft | null>(null);

  const fetchPages = useCallback(
    async (count: number) => {
      const items: Row[] = [];
      let next: string | null = null;

      for (let page = 0; page < count; page += 1) {
        const result = await trpc.mail.list.query({
          folder,
          search: search || undefined,
          labelId: activeLabelId ?? undefined,
          unreadOnly: unreadOnly || undefined,
          hasAttachments: hasAttachments || undefined,
          grouped: true,
          cursor: next ?? undefined,
        });

        items.push(...result.items);
        next = result.nextCursor;
        if (!next) break;
      }

      return { items, next };
    },
    [trpc, folder, search, activeLabelId, unreadOnly, hasAttachments],
  );

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    try {
      const [list, count] = await Promise.all([
        fetchPages(pagesRef.current),
        trpc.mail.counts.query(),
      ]);

      if (seq !== loadSeqRef.current) return;
      setRows(list.items);
      setCursor(list.next);
      setCounts(count);
      setFailed(false);
    } catch {
      if (seq !== loadSeqRef.current) return;
      setFailed(true);
    }
  }, [trpc, fetchPages]);

  const loadRef = useRef(load);
  loadRef.current = load;

  useRealtimeEvent(["mail.received"], () => {
    void loadRef.current();
  });

  useEffect(() => {
    pagesRef.current = 1;
    setSelectedIds([]);
  }, [folder, search, activeLabelId, unreadOnly, hasAttachments]);

  async function loadOlder() {
    if (!cursor) return;

    setLoadingOlder(true);
    try {
      const page = await trpc.mail.list.query({
        folder,
        search: search || undefined,
        labelId: activeLabelId ?? undefined,
        unreadOnly: unreadOnly || undefined,
        hasAttachments: hasAttachments || undefined,
        grouped: true,
        cursor,
      });

      setRows((current) => [...(current ?? []), ...page.items]);
      setCursor(page.nextCursor);
      pagesRef.current += 1;
    } catch {
      toastError("Could not load older messages");
    } finally {
      setLoadingOlder(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => void load(), search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  useEffect(() => {
    return everyWhileVisible(load, 30_000);
  }, [load]);

  useEffect(() => {
    trpc.mail.people
      .query()
      .then(setPeople)
      .catch(() => undefined);
    trpc.mail.listLabels
      .query()
      .then(setLabels)
      .catch(() => undefined);
    trpc.mail.listTemplates
      .query()
      .then(setTemplates)
      .catch(() => undefined);
    trpc.mail.getSignature
      .query()
      .then(setSignature)
      .catch(() => undefined);
  }, [trpc]);

  useEffect(() => {
    if (!openId) {
      setConversation(null);
      return;
    }

    let cancelled = false;
    trpc.mail.get
      .query({ id: openId })
      .then((data) => {
        if (cancelled) return;
        setConversation(data);
        void loadRef.current();
      })
      .catch(() => {
        if (cancelled) return;
        toastError("Could not open the message");
        setOpenId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [trpc, openId]);

  async function flag(
    ids: string[],
    change: {
      read?: boolean;
      starred?: boolean;
      archived?: boolean;
      snoozedUntil?: Date | null;
      trashed?: boolean;
    },
  ) {
    try {
      await trpc.mail.update.mutate({ ids, ...change });
      if (
        change.trashed !== undefined ||
        change.archived !== undefined ||
        change.snoozedUntil !== undefined
      ) {
        setOpenId(null);
      }
      setSelectedIds([]);
      await load();
    } catch (error) {
      toastError("Could not update the message", reason(error));
    }
  }

  async function purge(ids: string[]) {
    if (!window.confirm("Delete for good? This cannot be undone.")) return;

    try {
      await trpc.mail.purge.mutate({ ids });
      setOpenId(null);
      setSelectedIds([]);
      await load();
    } catch (error) {
      toastError("Could not delete the message", reason(error));
    }
  }

  async function emptyTrash() {
    if (
      !window.confirm(
        "Empty trash? Every message in Trash will be deleted permanently.",
      )
    ) {
      return;
    }
    try {
      await trpc.mail.emptyTrash.mutate();
      setOpenId(null);
      setSelectedIds([]);
      toast.success("Trash emptied");
      await load();
    } catch (error) {
      toastError("Could not empty trash", reason(error));
    }
  }

  async function createLabel(
    name: string,
    color: "gray" | "blue" | "green" | "amber" | "red" | "violet",
  ) {
    try {
      const created = await trpc.mail.createLabel.mutate({ name, color });
      setLabels((curr) =>
        [...curr, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast.success(`Label “${created.name}” created`);
    } catch (error) {
      toastError("Could not create label", reason(error));
    }
  }

  async function deleteLabel(id: string) {
    try {
      await trpc.mail.deleteLabel.mutate({ id });
      setLabels((curr) => curr.filter((l) => l.id !== id));
      if (activeLabelId === id) setActiveLabelId(null);
      await load();
    } catch (error) {
      toastError("Could not delete label", reason(error));
    }
  }

  async function toggleLabel(
    messageIds: string[],
    labelId: string,
    apply: boolean,
  ) {
    try {
      await trpc.mail.toggleLabel.mutate({ messageIds, labelId, apply });
      await load();
      if (openId) {
        const data = await trpc.mail.get.query({ id: openId });
        setConversation(data);
      }
    } catch (error) {
      toastError("Could not update label", reason(error));
    }
  }

  async function saveSignature(next: { content: string; enabled: boolean }) {
    await trpc.mail.saveSignature.mutate(next);
    setSignature(next);
  }

  async function createTemplate(name: string, subject: string, body: string) {
    try {
      const created = await trpc.mail.createTemplate.mutate({
        name,
        subject,
        body,
      });
      setTemplates((curr) =>
        [...curr, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      toast.success(`Template “${created.name}” saved`);
    } catch (error) {
      toastError("Could not save template", reason(error));
    }
  }

  async function deleteTemplate(id: string) {
    try {
      await trpc.mail.deleteTemplate.mutate({ id });
      setTemplates((curr) => curr.filter((t) => t.id !== id));
    } catch (error) {
      toastError("Could not delete template", reason(error));
    }
  }

  async function scheduleSend(draft: ComposeDraft, when: Date) {
    await trpc.mail.saveDraft.mutate({
      ...outgoing(draft),
      scheduledFor: when,
    });
    setCompose(null);
    toast.success(`Scheduled for ${stamp.format(when)}`);
    await load();
  }

  async function cancelSchedule(id: string) {
    try {
      await trpc.mail.cancelSchedule.mutate({ id });
      setOpenId(null);
      toast.success("Moved back to drafts");
      await load();
    } catch (error) {
      toastError("Could not cancel schedule", reason(error));
    }
  }

  async function sendScheduledNow(id: string) {
    try {
      const data = await trpc.mail.get.query({ id });
      const msg = data.messages.find((m) => m.id === id);
      if (!msg) return;
      await trpc.mail.send.mutate({
        id: msg.id,
        to: msg.to.map((p) => p.id),
        cc: msg.cc.map((p) => p.id),
        bcc: msg.bcc.map((p) => p.id),
        externalTo: msg.externalTo,
        externalCc: msg.externalCc,
        externalBcc: msg.externalBcc,
        subject: msg.subject,
        body: msg.body,
        fileIds: msg.attachments.map((f) => f.id),
      });
      setOpenId(null);
      toast.success("Message sent");
      await load();
    } catch (error) {
      toastError("Could not send message", reason(error));
    }
  }

  const outgoing = ({ files, ...draft }: ComposeDraft) => ({
    ...draft,
    bcc: draft.bcc ?? [],
    externalTo: draft.externalTo ?? [],
    externalCc: draft.externalCc ?? [],
    externalBcc: draft.externalBcc ?? [],
    fileIds: (files ?? []).map((file) => file.id),
  });

  async function send(draft: ComposeDraft) {
    await trpc.mail.send.mutate(outgoing(draft));
    setCompose(null);
    toast.success("Message sent");
    await load();
    if (openId) {
      try {
        const data = await trpc.mail.get.query({ id: openId });
        setConversation(data);
      } catch {
        // Ignored
      }
    }
  }

  async function keep(draft: ComposeDraft) {
    await trpc.mail.saveDraft.mutate(outgoing(draft));
    setCompose(null);
    toast.success("Draft saved");
    await load();
  }

  async function autosaveDraft(draft: ComposeDraft) {
    const res = await trpc.mail.saveDraft.mutate(outgoing(draft));
    return res.id;
  }

  async function discard() {
    const id = compose?.id;
    setCompose(null);

    if (id) {
      try {
        await trpc.mail.purge.mutate({ ids: [id] });
        await load();
      } catch {
        // Ignored
      }
    }
  }

  function reply(all: boolean) {
    const last = conversation?.messages.filter((m) => !m.draft).at(-1);
    if (!last) return;

    const me = people.find((person) => person.isMe)?.id;
    const isExternal = !last.from.id && Boolean(last.from.email);
    const others = last.mine
      ? last.to.map((p) => p.id)
      : last.from.id
        ? [last.from.id]
        : [];
    const to = (
      all ? [...new Set([...others, ...last.to.map((p) => p.id)])] : others
    ).filter(Boolean);
    const cc = (all ? last.cc.map((p) => p.id) : []).filter(Boolean);

    const externalTo = isExternal
      ? [last.from.email]
      : all
        ? last.externalTo
        : [];
    const externalCc = all ? last.externalCc : [];

    setCompose({
      to: to.filter((id) => id !== me || to.length === 1),
      cc: cc.filter((id) => id !== me),
      externalTo,
      externalCc,
      subject: /^re:/i.test(last.subject)
        ? last.subject
        : `Re: ${last.subject}`,
      body: quote(last.from.name, last.at, last.body),
      replyToId: last.id,
    });
  }

  function forward() {
    const last = conversation?.messages.filter((m) => !m.draft).at(-1);
    if (!last) return;

    setCompose({
      to: [],
      cc: [],
      subject: /^fwd:/i.test(last.subject)
        ? last.subject
        : `Fwd: ${last.subject}`,
      body: `\n\n---------- Forwarded message ----------\nFrom: ${last.from.name}\nDate: ${stamp.format(new Date(last.at))}\n\n${last.body}`,
    });
  }

  async function openRow(row: Row) {
    if (row.draft && folder !== "trash") {
      try {
        const data = await trpc.mail.get.query({ id: row.id });
        const draft = data.messages.find((message) => message.id === row.id);

        if (draft)
          setCompose({
            id: draft.id,
            to: draft.to.map((p) => p.id),
            cc: draft.cc.map((p) => p.id),
            bcc: draft.bcc.map((p) => p.id),
            externalTo: draft.externalTo,
            externalCc: draft.externalCc,
            externalBcc: draft.externalBcc,
            subject: draft.subject,
            body: draft.body,
            files: draft.attachments,
          });
      } catch (error) {
        toastError("Could not open the draft", reason(error));
      }
      return;
    }

    setOpenId(row.id);
  }

  return {
    folder,
    setFolder,
    search,
    setSearch,
    unreadOnly,
    setUnreadOnly,
    hasAttachments,
    setHasAttachments,
    activeLabelId,
    setActiveLabelId,
    selectedIds,
    setSelectedIds,
    rows,
    setRows,
    cursor,
    loadingOlder,
    failed,
    load,
    loadOlder,
    openId,
    setOpenId,
    conversation,
    counts,
    people,
    labels,
    templates,
    signature,
    saveSignature,
    compose,
    setCompose,
    flag,
    purge,
    emptyTrash,
    createLabel,
    deleteLabel,
    toggleLabel,
    createTemplate,
    deleteTemplate,
    send,
    scheduleSend,
    cancelSchedule,
    sendScheduledNow,
    keep,
    autosaveDraft,
    discard,
    reply,
    forward,
    openRow,
  };
}
