"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BoldIcon,
  CalendarClockIcon,
  CodeIcon,
  FileTextIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  PaperclipIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kyren/ui/shadcn/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { fileSize } from "~/src/components/chat/message-body";
import type { TemplateItem } from "../app/mail-types";
import {
  type Attachment,
  type ComposeDraft,
  type Person,
  MAX_FILES,
  uploadAttachment,
} from "./types";
import { Recipients } from "./recipients-input";

export function ComposeForm({
  draft,
  people,
  templates = [],
  signature,
  onSend,
  onScheduleSend,
  onCreateTemplate,
  onDeleteTemplate,
  onKeep,
  onAutosave,
  onDiscard,
}: {
  draft: ComposeDraft;
  people: Person[];
  templates?: TemplateItem[];
  signature?: { content: string; enabled: boolean };
  onSend: (draft: ComposeDraft) => Promise<void>;
  onScheduleSend?: (draft: ComposeDraft, when: Date) => Promise<void>;
  onCreateTemplate?: (
    name: string,
    subject: string,
    body: string,
  ) => Promise<void>;
  onDeleteTemplate?: (id: string) => Promise<void>;
  onKeep: (draft: ComposeDraft) => Promise<void>;
  onAutosave?: (draft: ComposeDraft) => Promise<string | undefined>;
  onDiscard: () => void;
}) {
  const [draftId, setDraftId] = useState<string | undefined>(draft.id);
  const [to, setTo] = useState(draft.to);
  const [cc, setCc] = useState(draft.cc);
  const [bcc, setBcc] = useState(draft.bcc ?? []);
  const [externalTo, setExternalTo] = useState(draft.externalTo ?? []);
  const [externalCc, setExternalCc] = useState(draft.externalCc ?? []);
  const [externalBcc, setExternalBcc] = useState(draft.externalBcc ?? []);
  const [showCc, setShowCc] = useState(
    draft.cc.length > 0 || (draft.externalCc?.length ?? 0) > 0,
  );
  const [showBcc, setShowBcc] = useState(
    (draft.bcc?.length ?? 0) > 0 || (draft.externalBcc?.length ?? 0) > 0,
  );
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(() => {
    if (
      !draft.id &&
      signature?.enabled &&
      signature.content.trim() &&
      !draft.body.includes(signature.content.trim())
    ) {
      return draft.body
        ? `${draft.body}\n\n--\n${signature.content.trim()}`
        : `\n\n--\n${signature.content.trim()}`;
    }
    return draft.body;
  });
  const [files, setFiles] = useState<Attachment[]>(draft.files ?? []);
  const [uploading, setUploading] = useState(0);
  const [autosaveStatus, setAutosaveStatus] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [customScheduleOpen, setCustomScheduleOpen] = useState(false);
  const [customScheduleValue, setCustomScheduleValue] = useState("");
  const mounted = useRef(true);
  const isFirstRender = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const current = (): ComposeDraft => ({
    id: draftId,
    replyToId: draft.replyToId,
    to,
    cc,
    bcc,
    externalTo,
    externalCc,
    externalBcc,
    subject,
    body,
    files,
  });

  const hasContent = Boolean(
    to.length ||
    cc.length ||
    bcc.length ||
    externalTo.length ||
    externalCc.length ||
    externalBcc.length ||
    subject.trim() ||
    body.trim() ||
    files.length,
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!onAutosave || !hasContent || busy || uploading > 0) return;

    const snapshot = current();
    const timer = setTimeout(() => {
      void onAutosave(snapshot)
        .then((savedId) => {
          if (!mounted.current) return;
          if (savedId && !draftId) setDraftId(savedId);
          setAutosaveStatus("Draft saved");
        })
        .catch(() => undefined);
    }, 2500);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    to,
    cc,
    bcc,
    externalTo,
    externalCc,
    externalBcc,
    subject,
    body,
    files,
    busy,
    uploading,
  ]);

  function wrapSelection(
    prefix: string,
    suffix = prefix,
    placeholder = "text",
  ) {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end) || placeholder;
    const next = `${body.slice(0, start)}${prefix}${selected}${suffix}${body.slice(end)}`;
    setBody(next.slice(0, 50_000));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selected.length,
      );
    });
  }

  async function attach(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    if (picker.current) picker.current.value = "";
    if (!chosen.length) return;
    if (files.length + uploading + chosen.length > MAX_FILES) {
      setError(`A message can carry at most ${MAX_FILES} files.`);
      return;
    }

    setError(null);
    setUploading((n) => n + chosen.length);

    for (const file of chosen) {
      try {
        const saved = await uploadAttachment(file);
        if (mounted.current) setFiles((curr) => [...curr, saved]);
      } catch (err) {
        if (mounted.current) {
          setError(
            err instanceof Error
              ? err.message
              : `Could not upload ${file.name}.`,
          );
        }
      } finally {
        if (mounted.current) setUploading((n) => n - 1);
      }
    }
  }

  async function scheduleAt(when: Date) {
    if (!onScheduleSend || busy || uploading > 0) return;
    setBusy(true);
    setError(null);
    try {
      await onScheduleSend(current(), when);
    } catch (err) {
      if (mounted.current) {
        setError(
          err instanceof Error ? err.message : "Could not schedule message.",
        );
        setBusy(false);
      }
    }
  }

  function nextMorning(daysAhead: number) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    d.setHours(9, 0, 0, 0);
    return d;
  }

  function nextMonday() {
    const d = new Date();
    const diff = (8 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + diff);
    d.setHours(9, 0, 0, 0);
    return d;
  }

  async function saveAsTemplate() {
    if (!onCreateTemplate) return;
    const name = window.prompt(
      "Template name:",
      subject.trim() || "Quick reply",
    );
    if (!name?.trim()) return;
    await onCreateTemplate(name.trim(), subject, body);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || uploading > 0) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(current());
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : "Could not send.");
        setBusy(false);
      }
    }
  }

  async function close() {
    if (busy || uploading > 0) return;
    setBusy(true);
    try {
      if (hasContent) await onKeep(current());
      else onDiscard();
    } catch (err) {
      if (mounted.current) {
        setError(
          err instanceof Error ? err.message : "Could not save the draft.",
        );
        setBusy(false);
      }
    }
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-3">
      <DialogHeader>
        <div className="flex items-center justify-between gap-2">
          <DialogTitle>{draft.replyToId ? "Reply" : "New message"}</DialogTitle>
          {autosaveStatus ? (
            <span className="text-xs text-ink-3">{autosaveStatus}</span>
          ) : null}
        </div>
        <DialogDescription>
          Send to workspace members or external email addresses.
        </DialogDescription>
      </DialogHeader>

      <Recipients
        label="To"
        value={to}
        externalValue={externalTo}
        people={people}
        onChange={setTo}
        onExternalChange={setExternalTo}
      />
      {showCc ? (
        <Recipients
          label="Cc"
          value={cc}
          externalValue={externalCc}
          people={people}
          onChange={setCc}
          onExternalChange={setExternalCc}
        />
      ) : null}
      {showBcc ? (
        <Recipients
          label="Bcc"
          value={bcc}
          externalValue={externalBcc}
          people={people}
          onChange={setBcc}
          onExternalChange={setExternalBcc}
        />
      ) : null}
      {!showCc || !showBcc ? (
        <div className="flex gap-3">
          {!showCc ? (
            <Button
              variant="custom"
              type="button"
              className="self-start text-xs text-ink-2 underline"
              onClick={() => setShowCc(true)}
            >
              Add Cc
            </Button>
          ) : null}
          {!showBcc ? (
            <Button
              variant="custom"
              type="button"
              className="self-start text-xs text-ink-2 underline"
              onClick={() => setShowBcc(true)}
            >
              Add Bcc
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="mail-subject">Subject</Label>
        <Input
          id="mail-subject"
          maxLength={300}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="mail-body">Message</Label>
          <div
            className="flex items-center gap-0.5"
            role="toolbar"
            aria-label="Formatting"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Bold"
              onClick={() => wrapSelection("**")}
            >
              <BoldIcon className="size-3.5" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Italic"
              onClick={() => wrapSelection("*")}
            >
              <ItalicIcon className="size-3.5" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Code"
              onClick={() => wrapSelection("`")}
            >
              <CodeIcon className="size-3.5" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Bullet list"
              onClick={() => wrapSelection("- ", "", "item")}
            >
              <ListIcon className="size-3.5" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Link"
              onClick={() => wrapSelection("[", "](https://)", "link text")}
            >
              <LinkIcon className="size-3.5" aria-hidden />
            </Button>
            {onCreateTemplate ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                  >
                    <FileTextIcon className="size-3.5" aria-hidden />
                    Templates
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {templates.map((tpl) => (
                    <DropdownMenuItem
                      key={tpl.id}
                      onSelect={() => {
                        if (tpl.subject && !subject.trim()) {
                          setSubject(tpl.subject);
                        }
                        setBody((curr) =>
                          curr.trim() ? `${tpl.body}\n\n${curr}` : tpl.body,
                        );
                      }}
                    >
                      <span className="flex-1 truncate">{tpl.name}</span>
                      {onDeleteTemplate ? (
                        <Button
                          variant="custom"
                          type="button"
                          aria-label={`Delete template ${tpl.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void onDeleteTemplate(tpl.id);
                          }}
                          className="ml-2 text-ink-3 hover:text-ink"
                        >
                          <Trash2Icon className="size-3" aria-hidden />
                        </Button>
                      ) : null}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem onSelect={() => void saveAsTemplate()}>
                    + Save current as template
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </div>
        <Textarea
          ref={bodyRef}
          id="mail-body"
          rows={10}
          maxLength={50_000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Input
          appearance="native"
          ref={picker}
          type="file"
          multiple
          hidden
          aria-label="Files to attach"
          onChange={(event) => void attach(event.target.files)}
        />
        {files.length ? (
          <ul aria-label="Attachments" className="flex flex-wrap gap-1.5">
            {files.map((file) => (
              <li
                key={file.id}
                className="flex items-center gap-1.5 rounded-md border border-hairline px-2 py-1 text-xs"
              >
                <PaperclipIcon className="size-3" aria-hidden />
                <span className="max-w-48 truncate">{file.name}</span>
                <span className="text-ink-3">{fileSize(file.size)}</span>
                <Button
                  variant="custom"
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() =>
                    setFiles((curr) =>
                      curr.filter((item) => item.id !== file.id),
                    )
                  }
                  className="rounded-full p-0.5 text-ink-3 hover:text-ink"
                >
                  <XIcon className="size-3" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={
            busy || uploading > 0 || files.length + uploading >= MAX_FILES
          }
          onClick={() => picker.current?.click()}
        >
          <PaperclipIcon aria-hidden />
          {uploading ? "Uploading…" : "Attach files"}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      ) : null}

      {customScheduleOpen ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-hairline p-2 text-xs">
          <Label htmlFor="mail-schedule-at">Send at</Label>
          <Input
            id="mail-schedule-at"
            type="datetime-local"
            value={customScheduleValue}
            onChange={(e) => setCustomScheduleValue(e.target.value)}
            className="h-8 w-auto text-xs"
          />
          <Button
            type="button"
            size="sm"
            disabled={!customScheduleValue || busy}
            onClick={() => {
              const parsed = new Date(customScheduleValue);
              if (!Number.isNaN(parsed.getTime())) void scheduleAt(parsed);
            }}
          >
            Schedule
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setCustomScheduleOpen(false)}
          >
            Cancel
          </Button>
        </div>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          className="mr-auto"
          disabled={busy}
          onClick={onDiscard}
        >
          Discard
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || uploading > 0}
          onClick={() => void close()}
        >
          {hasContent ? "Save draft" : "Close"}
        </Button>
        {onScheduleSend ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                disabled={busy || uploading > 0}
                aria-label="Schedule delivery"
              >
                <CalendarClockIcon className="size-4" aria-hidden />
                Schedule
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => void scheduleAt(nextMorning(1))}
              >
                Tomorrow 9:00 AM
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void scheduleAt(nextMonday())}>
                Next Monday 9:00 AM
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setCustomScheduleOpen(true)}>
                Pick date & time…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        <Button type="submit" disabled={busy || uploading > 0}>
          {busy ? "Sending…" : "Send"}
        </Button>
      </DialogFooter>
    </form>
  );
}
