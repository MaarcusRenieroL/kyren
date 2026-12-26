"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import { toastError } from "@kyren/ui/index";
import { uploadFile } from "./composer-upload";
import type { PendingFile } from "./composer-types";

export interface UseComposerFilesProps {
  canAttach?: boolean;
}

export interface UseComposerFilesReturn {
  pending: PendingFile[];
  setPending: React.Dispatch<React.SetStateAction<PendingFile[]>>;
  dragging: boolean;
  setDragging: (dragging: boolean) => void;
  reading: boolean;
  ready: PendingFile[];
  addFiles: (list: FileList | File[]) => void;
  removeFile: (key: string) => void;
  clearPending: () => void;
  onPaste: (event: ClipboardEvent) => void;
  onDrop: (event: DragEvent) => void;
}

export function useComposerFiles({
  canAttach = true,
}: UseComposerFilesProps): UseComposerFilesReturn {
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const previewUrls = useRef(new Set<string>());
  const controllers = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const urls = previewUrls.current;
    const active = controllers.current;
    return () => {
      for (const controller of active.values()) {
        controller.abort();
      }
      active.clear();
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const addFiles = useCallback((list: FileList | File[]) => {
    for (const file of Array.from(list)) {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
      const previewUrl = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : undefined;
      if (previewUrl) previewUrls.current.add(previewUrl);
      const controller = new AbortController();
      controllers.current.set(key, controller);

      setPending((current) => [
        ...current,
        {
          key,
          name: file.name,
          size: file.size,
          mimeType: file.type,
          progress: 0,
          previewUrl,
        },
      ]);
      uploadFile(
        file,
        (progress) =>
          setPending((current) =>
            current.map((item) =>
              item.key === key ? { ...item, progress } : item,
            ),
          ),
        controller.signal,
      )
        .then(({ id }) => {
          controllers.current.delete(key);
          setPending((current) =>
            current.map((item) =>
              item.key === key ? { ...item, id, progress: 1 } : item,
            ),
          );
        })
        .catch((error: Error) => {
          controllers.current.delete(key);
          if (error.name === "AbortError") return;
          setPending((current) =>
            current.map((item) =>
              item.key === key ? { ...item, error: error.message } : item,
            ),
          );
          toastError("Upload failed", error.message);
        });
    }
  }, []);

  const removeFile = useCallback((key: string) => {
    controllers.current.get(key)?.abort();
    controllers.current.delete(key);
    setPending((current) => {
      const target = current.find((item) => item.key === key);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrls.current.delete(target.previewUrl);
      }
      return current.filter((item) => item.key !== key);
    });
  }, []);

  const clearPending = useCallback(() => {
    for (const controller of controllers.current.values()) {
      controller.abort();
    }
    controllers.current.clear();
    for (const url of previewUrls.current) {
      URL.revokeObjectURL(url);
    }
    previewUrls.current.clear();
    setPending([]);
  }, []);

  const onPaste = (event: ClipboardEvent) => {
    const pasted = Array.from(event.clipboardData.files);
    if (pasted.length && canAttach) {
      event.preventDefault();
      addFiles(pasted);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (canAttach && event.dataTransfer.files.length) {
      addFiles(event.dataTransfer.files);
    }
  };

  const reading = pending.some((file) => !file.id && !file.error);
  const ready = pending.filter((file) => file.id);

  return {
    pending,
    setPending,
    dragging,
    setDragging,
    reading,
    ready,
    addFiles,
    removeFile,
    clearPending,
    onPaste,
    onDrop,
  };
}
