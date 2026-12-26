"use client";

import type { RefObject } from "react";
import { PaperclipIcon, SearchIcon, StarIcon } from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { Input } from "@kyren/ui/shadcn/input";

import { emptyCopy, stamp, type Folder, type Row } from "./mail-types";
import { MailMobileHeader } from "./mail-sidebar-nav";

export function MailListPanel({
  folder,
  setFolder,
  search,
  setSearch,
  searchRef,
  unreadOnly,
  setUnreadOnly,
  hasAttachments,
  setHasAttachments,
  selectedIds,
  setSelectedIds,
  canSend,
  rows,
  cursor,
  loadingOlder,
  failed,
  openId,
  onOpenRow,
  onLoadOlder,
  onRetry,
  onOpenSettings,
  onCompose,
  onBulkFlag,
  onBulkPurge,
  onEmptyTrash,
}: {
  folder: Folder;
  setFolder: (f: Folder) => void;
  search: string;
  setSearch: (s: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  unreadOnly: boolean;
  setUnreadOnly: (v: boolean) => void;
  hasAttachments: boolean;
  setHasAttachments: (v: boolean) => void;
  selectedIds: string[];
  setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>;
  canSend: boolean;
  rows: Row[] | null;
  cursor: string | null;
  loadingOlder: boolean;
  failed: boolean;
  openId: string | null;
  onOpenRow: (row: Row) => void;
  onLoadOlder: () => void;
  onRetry: () => void;
  onOpenSettings: () => void;
  onCompose: () => void;
  onBulkFlag: (
    ids: string[],
    change: { read?: boolean; archived?: boolean; trashed?: boolean },
  ) => void;
  onBulkPurge: (ids: string[]) => void;
  onEmptyTrash: () => void;
}) {
  const toggleOne = (id: string, checked: boolean) => {
    setSelectedIds((curr) =>
      checked
        ? [...new Set([...curr, id])]
        : curr.filter((item) => item !== id),
    );
  };

  return (
    <section
      aria-label="Messages"
      className={`min-w-0 flex-col border-r border-hairline md:flex md:w-80 md:shrink-0 lg:w-96 ${openId ? "hidden" : "flex w-full"}`}
    >
      <MailMobileHeader
        folder={folder}
        setFolder={setFolder}
        canSend={canSend}
        onOpenSettings={onOpenSettings}
        onCompose={onCompose}
      />
      <div className="flex flex-col gap-2 border-b border-hairline p-3">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
            aria-hidden
          />
          <Input
            ref={searchRef}
            value={search}
            maxLength={120}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search mail"
            aria-label="Search mail"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {rows && rows.length > 0 ? (
            <Checkbox
              aria-label="Select all messages"
              checked={
                rows.length > 0 && rows.every((r) => selectedIds.includes(r.id))
              }
              onCheckedChange={(checked) =>
                setSelectedIds(checked === true ? rows.map((r) => r.id) : [])
              }
              className="mr-1"
            />
          ) : null}
          <Button
            type="button"
            size="sm"
            variant={unreadOnly ? "secondary" : "outline"}
            aria-pressed={unreadOnly}
            onClick={() => setUnreadOnly(!unreadOnly)}
            className="h-7 px-2 text-xs"
          >
            Unread
          </Button>
          <Button
            type="button"
            size="sm"
            variant={hasAttachments ? "secondary" : "outline"}
            aria-pressed={hasAttachments}
            onClick={() => setHasAttachments(!hasAttachments)}
            className="h-7 px-2 text-xs"
          >
            Attachments
          </Button>
          {folder === "trash" && rows && rows.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onEmptyTrash}
              className="ml-auto h-7 px-2 text-xs text-danger-text"
            >
              Empty trash
            </Button>
          ) : null}
        </div>
      </div>

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-hairline bg-sunken px-3 py-2 text-xs">
          <span className="font-medium">{selectedIds.length} selected</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs"
            onClick={() => onBulkFlag(selectedIds, { read: true })}
          >
            Mark read
          </Button>
          {folder !== "archive" && folder !== "trash" ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => onBulkFlag(selectedIds, { archived: true })}
            >
              Archive
            </Button>
          ) : null}
          {folder === "trash" ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs text-danger-text"
              onClick={() => onBulkPurge(selectedIds)}
            >
              Delete forever
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => onBulkFlag(selectedIds, { trashed: true })}
            >
              Trash
            </Button>
          )}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {failed ? (
          <p role="alert" className="p-4 text-sm">
            Mail did not load.{" "}
            <Button variant="custom" className="underline" onClick={onRetry}>
              Retry
            </Button>
          </p>
        ) : rows === null ? (
          <p role="status" className="p-4 text-sm text-ink-2">
            Loading…
          </p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-2">
            {search || unreadOnly || hasAttachments
              ? "No messages match."
              : emptyCopy[folder]}
          </p>
        ) : (
          <ul>
            {rows.map((row) => (
              <li
                key={row.id}
                className={`flex items-start gap-2 border-b border-hairline px-3 py-3 hover:bg-sunken ${openId === row.id ? "bg-sunken" : ""}`}
              >
                <Checkbox
                  aria-label={`Select ${row.subject}`}
                  checked={selectedIds.includes(row.id)}
                  onCheckedChange={(checked) =>
                    toggleOne(row.id, checked === true)
                  }
                  className="mt-1 shrink-0"
                />
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => onOpenRow(row)}
                  aria-current={openId === row.id ? "true" : undefined}
                  className="flex min-w-0 flex-1 flex-col gap-0.5 text-left"
                >
                  <span className="flex items-center gap-2">
                    {row.unread ? (
                      <span
                        className="size-2 shrink-0 rounded-full bg-signal"
                        role="img"
                        aria-label="Unread"
                      />
                    ) : null}
                    <span
                      className={`truncate text-sm ${row.unread ? "font-semibold text-ink" : "text-ink-2"}`}
                    >
                      {folder === "sent" || folder === "drafts"
                        ? `To: ${row.to.join(", ") || "No recipient"}`
                        : row.from}
                    </span>
                    {row.threadCount > 1 ? (
                      <span className="rounded bg-sunken px-1 text-[10px] text-ink-3">
                        {row.threadCount}
                      </span>
                    ) : null}
                    {row.hasAttachments ? (
                      <PaperclipIcon
                        className="size-3 shrink-0 text-ink-3"
                        aria-label="Has attachments"
                      />
                    ) : null}
                    {row.starred ? (
                      <StarIcon
                        className="size-3.5 shrink-0 fill-warning text-warning"
                        aria-label="Starred"
                      />
                    ) : null}
                    <span className="ml-auto shrink-0 text-xs text-ink-3">
                      {stamp.format(new Date(row.at))}
                    </span>
                  </span>
                  <span
                    className={`truncate text-sm ${row.unread ? "font-medium" : ""}`}
                  >
                    {row.scheduledFor
                      ? `Scheduled · ${stamp.format(new Date(row.scheduledFor))} · `
                      : row.draft
                        ? "Draft · "
                        : ""}
                    {row.subject}
                  </span>
                  <span className="truncate text-xs text-ink-3">
                    {row.snippet}
                  </span>
                  {row.labels.length > 0 ? (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {row.labels.map((lbl) => (
                        <span
                          key={lbl.id}
                          className="rounded border border-hairline px-1.5 py-0.5 text-[10px] text-ink-2"
                        >
                          {lbl.name}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </Button>
              </li>
            ))}
            {cursor ? (
              <li className="p-3 text-center">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={loadingOlder}
                  onClick={onLoadOlder}
                >
                  {loadingOlder ? "Loading…" : "Load older messages"}
                </Button>
              </li>
            ) : null}
          </ul>
        )}
      </div>
    </section>
  );
}
