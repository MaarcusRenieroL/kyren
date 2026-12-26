"use client";

import { useState, type ReactNode } from "react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowLeftIcon,
  CheckSquareIcon,
  ClockIcon,
  DownloadIcon,
  ForwardIcon,
  MailOpenIcon,
  MoreHorizontalIcon,
  PaperclipIcon,
  PrinterIcon,
  ReplyAllIcon,
  ReplyIcon,
  SendIcon,
  StarIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@kyren/ui/shadcn/dropdown-menu";

import {
  useModuleEnabled,
  useReachable,
} from "~/src/components/permissions/permission-provider";
import { fileSize } from "~/src/components/chat/message-body";
import { apiPath } from "~/src/lib/paths";
import { MailTaskDialog } from "./mail-task-dialog";
import {
  stamp,
  type Conversation,
  type Folder,
  type LabelItem,
  type Row,
} from "./mail-types";

function renderFormattedLine(line: string, keyPrefix: string): ReactNode[] {
  const tokenRe =
    /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  const parts = line.split(tokenRe);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={key} className="rounded bg-sunken px-1 py-0.5 text-xs">
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part);
    if (linkMatch) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-signal underline"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return part;
  });
}

function SafeMailBody({ body }: { body: string }) {
  const lines = body.split("\n");
  return (
    <div className="flex flex-col gap-1 text-sm leading-relaxed">
      {lines.map((line, index) => {
        if (!line.trim()) return <div key={index} className="h-2" />;
        if (line.startsWith("> ")) {
          return (
            <blockquote
              key={index}
              className="border-l-2 border-hairline pl-3 text-ink-2"
            >
              {renderFormattedLine(line.slice(2), `q-${index}`)}
            </blockquote>
          );
        }
        return <p key={index}>{renderFormattedLine(line, `p-${index}`)}</p>;
      })}
    </div>
  );
}

export function MailConversationView({
  openId,
  conversation,
  current,
  folder,
  canSend,
  labels,
  onClose,
  onFlag,
  onToggleLabel,
  onPurge,
  onCancelSchedule,
  onSendScheduledNow,
  onReply,
  onForward,
}: {
  openId: string | null;
  conversation: Conversation | null;
  current?: Row;
  folder: Folder;
  canSend: boolean;
  labels: LabelItem[];
  onClose: () => void;
  onFlag: (
    ids: string[],
    change: {
      read?: boolean;
      starred?: boolean;
      archived?: boolean;
      snoozedUntil?: Date | null;
      trashed?: boolean;
    },
  ) => void;
  onToggleLabel: (
    messageIds: string[],
    labelId: string,
    apply: boolean,
  ) => void;
  onPurge: (ids: string[]) => void;
  onCancelSchedule?: (id: string) => void;
  onSendScheduledNow?: (id: string) => void;
  onReply: (all: boolean) => void;
  onForward: () => void;
}) {
  const canCreateTasks = useReachable("tasks.create");
  const canViewProjects = useReachable("projects.view");
  const tasksEnabled = useModuleEnabled("tasks");
  const canCreateTask = tasksEnabled && canCreateTasks && canViewProjects;
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);

  const threadIds = conversation?.messages.length
    ? conversation.messages.map((message) => message.id)
    : openId
      ? [openId]
      : [];

  const appliedLabelIds = new Set(
    conversation?.messages.flatMap((m) => m.labels.map((l) => l.id)) ?? [],
  );

  const snoozeFor = (hours: number) => {
    const target = new Date(Date.now() + hours * 3_600_000);
    onFlag(threadIds, { snoozedUntil: target });
  };

  function downloadEml() {
    if (!conversation?.messages.length) return;
    const msg = conversation.messages[conversation.messages.length - 1]!;
    const toList = [
      ...msg.to.map((p) => p.email || p.name),
      ...msg.externalTo,
    ].join(", ");
    const ccList = [
      ...msg.cc.map((p) => p.email || p.name),
      ...msg.externalCc,
    ].join(", ");
    const eml = [
      `From: ${msg.from.name}${msg.from.email ? ` <${msg.from.email}>` : ""}`,
      `To: ${toList}`,
      ...(ccList ? [`Cc: ${ccList}`] : []),
      `Date: ${new Date(msg.at).toUTCString()}`,
      `Subject: ${msg.subject || "(no subject)"}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "",
      msg.body,
    ].join("\r\n");

    const blob = new Blob([eml], { type: "message/rfc822" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(msg.subject || "message").replace(/[^\w-]+/g, "-")}.eml`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const lastMessage = conversation?.messages.at(-1);

  return (
    <article
      aria-label="Message"
      className={`min-w-0 flex-1 flex-col overflow-y-auto ${openId ? "flex" : "hidden md:flex"}`}
    >
      {!openId || !conversation ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-ink-3">
          {openId ? "Opening…" : "Select a message to read it."}
        </div>
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-1.5 border-b border-hairline px-4 py-3">
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              aria-label="Back to messages"
              onClick={onClose}
            >
              <ArrowLeftIcon aria-hidden />
            </Button>
            <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">
              {conversation.subject}
            </h2>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={current?.starred ? "Remove star" : "Star"}
              aria-pressed={current?.starred ?? false}
              onClick={() => onFlag(threadIds, { starred: !current?.starred })}
            >
              <StarIcon
                className={current?.starred ? "fill-warning text-warning" : ""}
                aria-hidden
              />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Mark as unread"
              onClick={() => onFlag(threadIds, { read: false })}
            >
              <MailOpenIcon aria-hidden />
            </Button>
            {labels.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Labels">
                    <TagIcon aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {labels.map((lbl) => {
                    const checked = appliedLabelIds.has(lbl.id);
                    return (
                      <DropdownMenuCheckboxItem
                        key={lbl.id}
                        checked={checked}
                        onCheckedChange={(next) =>
                          onToggleLabel(threadIds, lbl.id, next === true)
                        }
                      >
                        {lbl.name}
                      </DropdownMenuCheckboxItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Snooze">
                  <ClockIcon aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => snoozeFor(3)}>
                  Later today (3h)
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => snoozeFor(24)}>
                  Tomorrow
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => snoozeFor(168)}>
                  Next week
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => onFlag(threadIds, { snoozedUntil: null })}
                >
                  Clear snooze
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {folder === "archive" ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Move to inbox"
                onClick={() => onFlag(threadIds, { archived: false })}
              >
                <ArchiveRestoreIcon aria-hidden />
              </Button>
            ) : folder !== "trash" ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Archive"
                onClick={() => onFlag(threadIds, { archived: true })}
              >
                <ArchiveIcon aria-hidden />
              </Button>
            ) : null}
            {folder === "scheduled" && openId ? (
              <>
                {onSendScheduledNow ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onSendScheduledNow(openId)}
                  >
                    <SendIcon className="size-3.5" aria-hidden />
                    Send now
                  </Button>
                ) : null}
                {onCancelSchedule ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onCancelSchedule(openId)}
                  >
                    Cancel schedule
                  </Button>
                ) : null}
              </>
            ) : null}
            {folder === "trash" ? (
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Restore"
                  onClick={() => onFlag(threadIds, { trashed: false })}
                >
                  <ArchiveRestoreIcon aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onPurge(threadIds)}
                >
                  Delete forever
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Move to trash"
                onClick={() => onFlag(threadIds, { trashed: true })}
              >
                <Trash2Icon aria-hidden />
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="More message actions"
                >
                  <MoreHorizontalIcon aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canCreateTask ? (
                  <DropdownMenuItem onSelect={() => setTaskDialogOpen(true)}>
                    <CheckSquareIcon className="size-4" aria-hidden />
                    Create task
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onSelect={downloadEml}>
                  <DownloadIcon className="size-4" aria-hidden />
                  Download .eml
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => window.print()}>
                  <PrinterIcon className="size-4" aria-hidden />
                  Print
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>

          <div className="flex flex-col gap-4 p-4">
            {conversation.messages.map((message) => {
              const toNames = [
                ...message.to.map((p) => p.name),
                ...message.externalTo,
              ];
              const ccNames = [
                ...message.cc.map((p) => p.name),
                ...message.externalCc,
              ];
              const bccNames = [
                ...message.bcc.map((p) => p.name),
                ...message.externalBcc,
              ];

              return (
                <section
                  key={message.id}
                  className="rounded-xl border border-hairline p-4"
                >
                  <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium">
                      {message.mine ? "Me" : message.from.name}
                    </span>
                    <span className="text-xs text-ink-3">
                      {message.from.email}
                    </span>
                    {message.isAutoReply ? (
                      <span className="rounded bg-sunken px-1.5 py-0.5 text-[10px] text-ink-2">
                        Auto-reply
                      </span>
                    ) : null}
                    {message.scheduledFor ? (
                      <span className="rounded bg-sunken px-1.5 py-0.5 text-[10px] text-ink-2">
                        Scheduled ·{" "}
                        {stamp.format(new Date(message.scheduledFor))}
                      </span>
                    ) : null}
                    <span className="ml-auto text-xs text-ink-3">
                      {stamp.format(new Date(message.at))}
                    </span>
                  </div>
                  <p className="mb-3 text-xs text-ink-3">
                    To {toNames.join(", ") || "—"}
                    {ccNames.length ? ` · Cc ${ccNames.join(", ")}` : ""}
                    {bccNames.length ? ` · Bcc ${bccNames.join(", ")}` : ""}
                  </p>
                  <SafeMailBody body={message.body} />
                  {message.attachments.length ? (
                    <ul
                      aria-label="Attachments"
                      className="mt-3 flex flex-wrap gap-2"
                    >
                      {message.attachments.map((file) => (
                        <li key={file.id}>
                          <a
                            href={apiPath(file.url)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 rounded-md border border-hairline px-2 py-1 text-xs hover:bg-sunken"
                          >
                            <PaperclipIcon className="size-3" aria-hidden />
                            <span className="max-w-56 truncate">
                              {file.name}
                            </span>
                            <span className="text-ink-3">
                              {fileSize(file.size)}
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              );
            })}

            {canSend &&
            folder !== "drafts" &&
            folder !== "scheduled" &&
            folder !== "trash" ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => onReply(false)}>
                  <ReplyIcon aria-hidden />
                  Reply
                </Button>
                <Button variant="outline" onClick={() => onReply(true)}>
                  <ReplyAllIcon aria-hidden />
                  Reply all
                </Button>
                <Button variant="outline" onClick={onForward}>
                  <ForwardIcon aria-hidden />
                  Forward
                </Button>
              </div>
            ) : null}
          </div>
          {canCreateTask && lastMessage ? (
            <MailTaskDialog
              open={taskDialogOpen}
              onOpenChange={setTaskDialogOpen}
              initialName={conversation.subject}
              initialDescription={`From email by ${lastMessage.from.name}:\n\n${lastMessage.body}`}
            />
          ) : null}
        </>
      )}
    </article>
  );
}
