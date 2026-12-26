"use client";

import type { FC } from "react";
import { DownloadIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@kyren/ui/shadcn/select";
import { apiPath } from "~/src/lib/paths";
import type { Folder, LibraryFile } from "./types";

type FileActionsProps = {
  file: LibraryFile;
  folders: Folder[];
  busy?: boolean;
  onMove: (file: LibraryFile, target: string) => void;
  onStartRename: (file: LibraryFile) => void;
  onRemove: (file: LibraryFile) => void;
};

export const FileActions: FC<FileActionsProps> = ({
  file,
  folders,
  busy = false,
  onMove,
  onStartRename,
  onRemove,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button variant="ghost" size="icon-sm" asChild>
        <a
          href={apiPath(`${file.url}?download=1`)}
          download={file.name}
          aria-label={`Download ${file.name}`}
        >
          <DownloadIcon aria-hidden />
        </a>
      </Button>
      {file.canMove && folders.length ? (
        <Select
          value={file.folderId ?? "root"}
          disabled={busy}
          onValueChange={(value) => onMove(file, value === "root" ? "" : value)}
        >
          <SelectTrigger
            aria-label={`Move ${file.name}`}
            className="h-8 min-w-20 max-w-36 flex-1 text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="root">No folder</SelectItem>
            {folders.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      {file.canManage ? (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={busy}
            aria-label={`Rename ${file.name}`}
            onClick={() => onStartRename(file)}
          >
            <PencilIcon aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={busy}
            aria-label={`Delete ${file.name}`}
            onClick={() => onRemove(file)}
          >
            <Trash2Icon aria-hidden />
          </Button>
        </>
      ) : null}
    </div>
  );
};

type FileNameProps = {
  file: LibraryFile;
  isRenaming: boolean;
  savingRename?: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  onSaveRename: (file: LibraryFile) => void;
  onCancelRename: () => void;
};

export const FileName: FC<FileNameProps> = ({
  file,
  isRenaming,
  savingRename = false,
  draft,
  onDraftChange,
  onSaveRename,
  onCancelRename,
}) => {
  if (isRenaming) {
    return (
      <Input
        autoFocus
        disabled={savingRename}
        maxLength={255}
        value={draft}
        aria-label="File name"
        onChange={(event) => onDraftChange(event.target.value)}
        onBlur={() => {
          if (!savingRename) onSaveRename(file);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onSaveRename(file);
          }
          if (event.key === "Escape") onCancelRename();
        }}
      />
    );
  }

  return (
    <a
      href={apiPath(file.url)}
      target="_blank"
      rel="noreferrer"
      className="line-clamp-2 text-sm font-medium break-all text-ink hover:underline sm:line-clamp-1"
    >
      {file.name}
    </a>
  );
};
