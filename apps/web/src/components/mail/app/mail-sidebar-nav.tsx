"use client";

import { useState } from "react";
import {
  PenSquareIcon,
  PlusIcon,
  SettingsIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { NativeSelect } from "@kyren/ui/shadcn/native-select";

import {
  folders,
  type Folder,
  type FolderCounts,
  type LabelItem,
} from "./mail-types";

export function MailSidebarNav({
  folder,
  setFolder,
  counts,
  canSend,
  labels,
  activeLabelId,
  onSelectLabel,
  onCreateLabel,
  onDeleteLabel,
  onOpenSettings,
  onCompose,
}: {
  folder: Folder;
  setFolder: (f: Folder) => void;
  counts: FolderCounts;
  canSend: boolean;
  labels: LabelItem[];
  activeLabelId: string | null;
  onSelectLabel: (id: string | null) => void;
  onCreateLabel: (
    name: string,
    color: "gray" | "blue" | "green" | "amber" | "red" | "violet",
  ) => Promise<void>;
  onDeleteLabel: (id: string) => Promise<void>;
  onOpenSettings: () => void;
  onCompose: () => void;
}) {
  const [addingLabel, setAddingLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");

  async function submitLabel(event: React.FormEvent) {
    event.preventDefault();
    const name = newLabelName.trim();
    if (!name) return;
    await onCreateLabel(name, "blue");
    setNewLabelName("");
    setAddingLabel(false);
  }

  return (
    <nav
      aria-label="Mail folders"
      className="hidden w-52 shrink-0 flex-col gap-1 border-r border-hairline p-3 lg:flex"
    >
      {canSend ? (
        <Button className="mb-2" onClick={onCompose}>
          <PenSquareIcon aria-hidden />
          Compose
        </Button>
      ) : null}
      {folders.map(({ id, label, icon: Icon }) => {
        const badge =
          id === "inbox"
            ? counts.inboxUnread
            : id === "drafts"
              ? counts.drafts
              : id === "scheduled"
                ? counts.scheduled
                : id === "snoozed"
                  ? counts.snoozed
                  : 0;
        return (
          <Button
            variant="custom"
            key={id}
            type="button"
            aria-current={folder === id && !activeLabelId ? "page" : undefined}
            onClick={() => {
              onSelectLabel(null);
              setFolder(id);
            }}
            className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${folder === id && !activeLabelId ? "bg-sunken font-medium text-ink" : "text-ink-2 hover:bg-sunken"}`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
            {badge > 0 ? (
              <span
                className={`ml-auto rounded-full px-1.5 text-xs ${id === "inbox" ? "bg-ink text-canvas" : "bg-sunken text-ink-2"}`}
              >
                {badge}
              </span>
            ) : null}
          </Button>
        );
      })}

      <div className="mt-4 flex items-center justify-between px-2">
        <span className="text-xs font-medium text-ink-3">Labels</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="New label"
          onClick={() => setAddingLabel((v) => !v)}
        >
          <PlusIcon className="size-3.5" aria-hidden />
        </Button>
      </div>

      {addingLabel ? (
        <form onSubmit={(e) => void submitLabel(e)} className="px-1 py-1">
          <Input
            autoFocus
            maxLength={40}
            aria-label="Label name"
            placeholder="Label name"
            value={newLabelName}
            onChange={(e) => setNewLabelName(e.target.value)}
            className="h-7 text-xs"
          />
        </form>
      ) : null}

      <div className="flex flex-col gap-0.5 overflow-y-auto">
        {labels.map((lbl) => (
          <div
            key={lbl.id}
            className={`group flex items-center gap-1 rounded-md pr-1 text-sm ${activeLabelId === lbl.id ? "bg-sunken font-medium text-ink" : "text-ink-2 hover:bg-sunken"}`}
          >
            <Button
              variant="custom"
              type="button"
              onClick={() =>
                onSelectLabel(activeLabelId === lbl.id ? null : lbl.id)
              }
              className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left"
            >
              <TagIcon className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{lbl.name}</span>
            </Button>
            <Button
              variant="custom"
              type="button"
              aria-label={`Delete label ${lbl.name}`}
              onClick={() => void onDeleteLabel(lbl.id)}
              className="hidden rounded p-1 text-ink-3 hover:text-ink group-hover:inline-flex"
            >
              <Trash2Icon className="size-3" aria-hidden />
            </Button>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-2">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-ink-2"
          onClick={onOpenSettings}
        >
          <SettingsIcon className="size-4" aria-hidden />
          Mail settings
        </Button>
      </div>
    </nav>
  );
}

export function MailMobileHeader({
  folder,
  setFolder,
  canSend,
  onOpenSettings,
  onCompose,
}: {
  folder: Folder;
  setFolder: (f: Folder) => void;
  canSend: boolean;
  onOpenSettings: () => void;
  onCompose: () => void;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-hairline p-3 lg:hidden">
      <NativeSelect
        aria-label="Folder"
        value={folder}
        onChange={(event) => setFolder(event.target.value as Folder)}
        className="flex-1 text-sm"
      >
        {folders.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </NativeSelect>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Mail settings"
        onClick={onOpenSettings}
      >
        <SettingsIcon className="size-4" aria-hidden />
      </Button>
      {canSend ? (
        <Button size="sm" onClick={onCompose}>
          Compose
        </Button>
      ) : null}
    </div>
  );
}
