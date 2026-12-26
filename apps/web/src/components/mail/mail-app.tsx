"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@kyren/ui/shadcn/dialog";
import { usePermission } from "~/src/components/permissions/permission-provider";
import { ComposeDialog } from "./compose-dialog";
import { MailConversationView } from "./app/mail-conversation-view";
import { MailListPanel } from "./app/mail-list-panel";
import { MailSettingsDialog } from "./app/mail-settings-dialog";
import { MailSidebarNav } from "./app/mail-sidebar-nav";
import { useMailState } from "./app/use-mail-state";

const SHORTCUTS: [string, string][] = [
  ["c", "Compose new message"],
  ["/", "Focus search"],
  ["j / k", "Next / previous message"],
  ["r / a", "Reply / Reply all"],
  ["e", "Archive conversation"],
  ["#", "Move to trash"],
  ["u", "Mark as unread"],
  ["?", "Show keyboard shortcuts"],
];

export function MailApp() {
  const canSend = usePermission("mail.send");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const {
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
  } = useMailState();

  const current = rows?.find((row) => row.id === openId);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (compose || settingsOpen) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog]",
        )
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key;
      if (key === "?") {
        event.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (key === "c" && canSend) {
        event.preventDefault();
        setCompose({ to: [], cc: [], subject: "", body: "" });
      } else if (key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (
        key === "r" &&
        canSend &&
        openId &&
        folder !== "drafts" &&
        folder !== "trash"
      ) {
        event.preventDefault();
        reply(false);
      } else if (
        key === "a" &&
        canSend &&
        openId &&
        folder !== "drafts" &&
        folder !== "trash"
      ) {
        event.preventDefault();
        reply(true);
      } else if (
        key === "e" &&
        openId &&
        folder !== "archive" &&
        folder !== "trash"
      ) {
        event.preventDefault();
        const ids = conversation?.messages.map((m) => m.id) ?? [openId];
        void flag(ids, { archived: true });
      } else if (key === "#" && openId && folder !== "trash") {
        event.preventDefault();
        const ids = conversation?.messages.map((m) => m.id) ?? [openId];
        void flag(ids, { trashed: true });
      } else if (key === "u" && openId) {
        event.preventDefault();
        const ids = conversation?.messages.map((m) => m.id) ?? [openId];
        void flag(ids, { read: false });
      } else if ((key === "j" || key === "k") && rows && rows.length > 0) {
        event.preventDefault();
        const idx = openId ? rows.findIndex((r) => r.id === openId) : -1;
        const nextIdx =
          key === "j"
            ? Math.min(rows.length - 1, idx + 1)
            : Math.max(0, idx <= 0 ? 0 : idx - 1);
        const targetRow = rows[nextIdx];
        if (targetRow) void openRow(targetRow);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="-mx-4 -mt-5 -mb-12 flex h-[calc(100svh-3.5rem)] min-h-[480px] overflow-hidden border-t border-hairline md:-mx-(--gutter) md:-mt-7 md:-mb-16">
      <h1 className="sr-only">Messages</h1>
      <MailSidebarNav
        folder={folder}
        setFolder={(f) => {
          setFolder(f);
          setOpenId(null);
          setRows(null);
        }}
        counts={counts}
        canSend={canSend}
        labels={labels}
        activeLabelId={activeLabelId}
        onSelectLabel={(id) => {
          setActiveLabelId(id);
          setOpenId(null);
          setRows(null);
        }}
        onCreateLabel={createLabel}
        onDeleteLabel={deleteLabel}
        onOpenSettings={() => setSettingsOpen(true)}
        onCompose={() => setCompose({ to: [], cc: [], subject: "", body: "" })}
      />

      <MailListPanel
        folder={folder}
        setFolder={(f) => {
          setFolder(f);
          setRows(null);
        }}
        search={search}
        setSearch={setSearch}
        searchRef={searchRef}
        unreadOnly={unreadOnly}
        setUnreadOnly={setUnreadOnly}
        hasAttachments={hasAttachments}
        setHasAttachments={setHasAttachments}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        canSend={canSend}
        rows={rows}
        cursor={cursor}
        loadingOlder={loadingOlder}
        failed={failed}
        openId={openId}
        onOpenRow={openRow}
        onLoadOlder={() => void loadOlder()}
        onRetry={() => void load()}
        onOpenSettings={() => setSettingsOpen(true)}
        onCompose={() => setCompose({ to: [], cc: [], subject: "", body: "" })}
        onBulkFlag={(ids, change) => void flag(ids, change)}
        onBulkPurge={(ids) => void purge(ids)}
        onEmptyTrash={() => void emptyTrash()}
      />

      <MailConversationView
        openId={openId}
        conversation={conversation}
        current={current}
        folder={folder}
        canSend={canSend}
        labels={labels}
        onClose={() => setOpenId(null)}
        onFlag={flag}
        onToggleLabel={(ids, labelId, apply) =>
          void toggleLabel(ids, labelId, apply)
        }
        onPurge={purge}
        onCancelSchedule={(id) => void cancelSchedule(id)}
        onSendScheduledNow={(id) => void sendScheduledNow(id)}
        onReply={reply}
        onForward={forward}
      />

      <ComposeDialog
        draft={compose}
        people={people}
        templates={templates}
        signature={signature}
        onSend={send}
        onScheduleSend={scheduleSend}
        onCreateTemplate={createTemplate}
        onDeleteTemplate={deleteTemplate}
        onKeep={keep}
        onAutosave={autosaveDraft}
        onDiscard={() => void discard()}
      />

      <MailSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        people={people}
        signature={signature}
        onSaveSignature={saveSignature}
      />

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>
              Navigate and act on messages faster.
            </DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {SHORTCUTS.map(([keys, desc]) => (
              <div key={keys} className="contents">
                <dt className="font-mono text-xs text-ink-2">{keys}</dt>
                <dd>{desc}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </div>
  );
}
