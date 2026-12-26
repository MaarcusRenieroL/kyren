"use client";

import { useEffect, useState } from "react";
import { FileIcon } from "lucide-react";
import { apiPath } from "~/src/lib/paths";
import type { LibraryFile } from "./types";

const INLINE_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

export function FileThumb({
  file,
  large,
  compact,
}: {
  file: LibraryFile;
  large?: boolean;
  compact?: boolean;
}) {
  // A picture that can't be loaded (gone from storage) shows the plain
  // file icon instead of a broken image.
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [file.url]);

  const isImage =
    INLINE_IMAGE_TYPES.has(file.mimeType.toLowerCase()) && !failed;

  if (isImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={apiPath(file.url)}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={
          large
            ? "size-full object-cover"
            : compact
              ? "size-7 shrink-0 rounded-md border border-hairline object-cover"
              : "size-10 rounded-md border border-hairline object-cover"
        }
      />
    );
  }

  return (
    <span
      className={
        large
          ? "flex size-full items-center justify-center bg-sunken text-ink-2"
          : compact
            ? "flex size-7 shrink-0 items-center justify-center rounded-md border border-hairline bg-sunken text-ink-2"
            : "flex size-10 items-center justify-center rounded-md border border-hairline bg-sunken text-ink-2"
      }
    >
      <FileIcon className={large ? "size-8" : "size-4"} aria-hidden />
    </span>
  );
}
