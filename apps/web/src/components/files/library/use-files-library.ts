"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrpcClient } from "@kyren/api/react";
import { toast, toastError } from "@kyren/ui/index";
import { apiPath } from "~/src/lib/paths";
import {
  emptyFileFilters,
  type FileFilters,
  type FileSort,
  type Folder,
  type Kind,
  type LibraryFile,
} from "./types";

function localDateBoundary(value: string, nextDay = false) {
  if (!value) return undefined;

  const date = new Date(`${value}T00:00:00`);
  if (nextDay) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

export function useFilesLibrary() {
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const trpc = useTrpcClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<LibraryFile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [filters, setFilters] = useState<FileFilters>(emptyFileFilters);
  const [sort, setSort] = useState<FileSort>({
    column: "createdAt",
    descending: true,
  });
  const [view, setView] = useState<"table" | "grid">("table");
  const [uploading, setUploading] = useState(0);
  const [loading, setLoading] = useState(true);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [savingRename, setSavingRename] = useState(false);
  const [savingFolder, setSavingFolder] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState("");
  const [folders, setFolders] = useState<Folder[]>([]);
  // The folder being looked at; null is the top of the library.
  const [folderId, setFolderId] = useState<string | null>(null);
  const [folderDraft, setFolderDraft] = useState<string | null>(null);
  const folder = folders.find((item) => item.id === folderId) ?? null;

  const uploadingRef = useRef(false);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const renamingRef = useRef(false);
  const savingFolderRef = useRef(false);
  const movingRef = useRef(false);
  const deletingRef = useRef(false);

  const [revision, setRevision] = useState(0);
  const load = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    return () => {
      uploadAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function fetchLibrary() {
      setLoading(true);
      try {
        const minBytes =
          filters.minSize === ""
            ? undefined
            : Math.floor(Number(filters.minSize) * 1024 ** 2);
        const maxBytes =
          filters.maxSize === ""
            ? undefined
            : Math.ceil(Number(filters.maxSize) * 1024 ** 2);
        const [nextFiles, nextFolders, nextUsage] = await Promise.all([
          trpc.files.library.query(
            {
              search: search.trim() || undefined,
              kind,
              uploaderId: filters.uploaderId || undefined,
              minBytes,
              maxBytes,
              uploadedFrom: localDateBoundary(filters.uploadedFrom),
              uploadedBefore: localDateBoundary(filters.uploadedThrough, true),
              sort,
              folderId:
                filters.folder === "all"
                  ? undefined
                  : filters.folder === "unfiled"
                    ? null
                    : filters.folder || folderId,
              searchWithinFolder: Boolean(filters.folder || folderId),
              offset: (page - 1) * pageSize,
              limit: pageSize + 1,
            },
            { signal: controller.signal },
          ),
          trpc.files.folders.query(undefined, { signal: controller.signal }),
          trpc.files.usage
            .query(undefined, { signal: controller.signal })
            .catch(() => null),
        ]);
        if (!active) return;
        if (page > 1 && nextFiles.length === 0) {
          setPage(1);
          return;
        }
        setHasNext(nextFiles.length > pageSize);
        setFiles(nextFiles.slice(0, pageSize));
        setFolders(nextFolders);
        if (folderId && !nextFolders.some((item) => item.id === folderId)) {
          setFolderId(null);
        }
        if (
          filters.folder &&
          filters.folder !== "all" &&
          filters.folder !== "unfiled" &&
          !nextFolders.some((item) => item.id === filters.folder)
        ) {
          setFilters((current) => ({ ...current, folder: "" }));
        }
        setUsage(nextUsage);
        setFailed(false);
      } catch {
        if (active && !controller.signal.aborted) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    const timer = setTimeout(() => void fetchLibrary(), search ? 200 : 0);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [trpc, search, kind, filters, sort, folderId, revision, page, pageSize]);

  async function upload(list: FileList | null) {
    if (!list?.length || uploadingRef.current) return;

    const batch = Array.from(list);
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    uploadingRef.current = true;
    setUploading(batch.length);

    try {
      for (const file of batch) {
        if (controller.signal.aborted) break;

        try {
          const body = new FormData();
          body.append("file", file);
          body.append("library", "1");
          // Uploaded inside a folder, it is filed there in the same step.
          if (folderId) body.append("folderId", folderId);
          const response = await fetch(apiPath("/api/files"), {
            method: "POST",
            body,
            signal: controller.signal,
          });

          if (!response.ok) {
            const data = (await response.json().catch(() => null)) as {
              error?: string;
            } | null;
            throw new Error(data?.error ?? "Could not upload the file.");
          }
        } catch (error) {
          if (
            controller.signal.aborted ||
            (error instanceof Error && error.name === "AbortError")
          ) {
            break;
          }
          toastError(
            `Could not upload ${file.name}`,
            error instanceof Error ? error.message : undefined,
          );
        } finally {
          if (!controller.signal.aborted) {
            setUploading((count) => Math.max(0, count - 1));
          }
        }
      }
    } finally {
      uploadingRef.current = false;
      if (uploadAbortRef.current === controller) {
        uploadAbortRef.current = null;
      }
      if (!controller.signal.aborted) {
        setUploading(0);
        if (inputRef.current) inputRef.current.value = "";
        load();
      }
    }
  }

  async function rename(file: LibraryFile) {
    if (renamingRef.current) return;
    const name = draft.trim();

    if (!name || name === file.name) {
      setRenaming(null);
      return;
    }

    renamingRef.current = true;
    setSavingRename(true);
    try {
      await trpc.files.rename.mutate({ id: file.id, name });
      setRenaming(null);
      load();
    } catch (error) {
      toastError(
        "Could not rename the file",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      renamingRef.current = false;
      setSavingRename(false);
    }
  }

  async function saveFolder() {
    if (savingFolderRef.current) return;
    const name = folderDraft?.trim();

    if (!name || (folder && name === folder.name)) {
      setFolderDraft(null);
      return;
    }

    savingFolderRef.current = true;
    setSavingFolder(true);
    try {
      if (folder) {
        await trpc.files.renameFolder.mutate({ id: folder.id, name });
        setFolderDraft(null);
        load();
      } else {
        const { id } = await trpc.files.createFolder.mutate({ name });
        setFolderDraft(null);
        setFolderId(id);
      }
    } catch (error) {
      toastError(
        "Could not save the folder",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      savingFolderRef.current = false;
      setSavingFolder(false);
    }
  }

  async function deleteFolder() {
    if (!folder || deletingRef.current) return false;

    deletingRef.current = true;
    setDeleting(true);
    try {
      await trpc.files.deleteFolder.mutate({ id: folder.id });
      setFolderId(null);
      setFolderDraft(null);
      setPage(1);
      setFilters((current) =>
        current.folder === folder.id ? { ...current, folder: "" } : current,
      );
      toast.success("Folder deleted");
      return true;
    } catch (error) {
      toastError(
        "Could not delete the folder",
        error instanceof Error ? error.message : undefined,
      );
      return false;
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  async function move(file: LibraryFile, target: string) {
    if (movingRef.current) return;
    movingRef.current = true;
    setMovingId(file.id);
    try {
      await trpc.files.moveFile.mutate({
        id: file.id,
        folderId: target || null,
      });
      load();
    } catch (error) {
      toastError(
        "Could not move the file",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      movingRef.current = false;
      setMovingId(null);
    }
  }

  async function remove(file: LibraryFile) {
    if (deletingRef.current) return false;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await trpc.files.remove.mutate({ id: file.id });
      toast.success("File deleted");
      load();
      return true;
    } catch (error) {
      toastError(
        "Could not delete the file",
        error instanceof Error ? error.message : undefined,
      );
      return false;
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  return {
    inputRef,
    files,
    loading,
    page,
    pageSize,
    setPageSize,
    setPage,
    hasNext,
    failed,
    usage,
    search,
    setSearch,
    kind,
    setKind,
    filters,
    setFilters,
    sort,
    setSort,
    view,
    setView,
    uploading,
    renaming,
    savingRename,
    savingFolder,
    movingId,
    deleting,
    setRenaming,
    draft,
    setDraft,
    folders,
    folderId,
    setFolderId,
    folderDraft,
    setFolderDraft,
    folder,
    load,
    upload,
    rename,
    saveFolder,
    deleteFolder,
    move,
    remove,
  };
}
