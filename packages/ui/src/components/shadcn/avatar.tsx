"use client";

import * as React from "react";

import { cn } from "@kyren/ui/lib/utils";
import { toneClass } from "@kyren/ui/lib/tone";

type ImageStatus = "idle" | "loading" | "loaded" | "error";

const AvatarContext = React.createContext<{
  status: ImageStatus;
  setStatus: React.Dispatch<React.SetStateAction<ImageStatus>>;
} | null>(null);

function Avatar({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"span"> & {
  size?: "default" | "sm" | "lg";
}) {
  const [status, setStatus] = React.useState<ImageStatus>("idle");

  return (
    <AvatarContext.Provider value={{ status, setStatus }}>
      <span
        data-slot="avatar"
        data-size={size}
        className={cn(
          "group/avatar relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:border-hairline data-[size=lg]:size-10 data-[size=sm]:size-6 ",
          className,
        )}
        {...props}
      />
    </AvatarContext.Provider>
  );
}

function AvatarImage({
  className,
  src,
  onLoad,
  onError,
  alt = "",
  ...props
}: React.ComponentProps<"img">) {
  const ctx = React.useContext(AvatarContext);
  const setStatus = ctx?.setStatus;

  React.useEffect(() => {
    if (!setStatus) return;
    if (!src) {
      setStatus("error");
      return;
    }
    setStatus("loading");
  }, [setStatus, src]);

  if (!src || ctx?.status === "error") {
    return null;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-slot="avatar-image"
      src={src}
      alt={alt}
      onLoad={(e) => {
        setStatus?.("loaded");
        onLoad?.(e);
      }}
      onError={(e) => {
        setStatus?.("error");
        onError?.(e);
      }}
      className={cn(
        "aspect-square size-full rounded-full object-cover",
        className,
      )}
      {...props}
    />
  );
}

function AvatarFallback({
  className,
  seed,
  ...props
}: React.ComponentProps<"span"> & {
  /** A user id or name: gives the avatar a stable tonal color. */
  seed?: string | null;
}) {
  const ctx = React.useContext(AvatarContext);

  if (ctx?.status === "loaded") {
    return null;
  }

  return (
    <span
      data-slot="avatar-fallback"
      className={cn(
        "flex size-full items-center justify-center rounded-full bg-sunken text-xs font-medium text-ink-2 group-data-[size=sm]/avatar:text-[0.625rem]",
        seed !== undefined &&
          `${toneClass(seed)} bg-(--cat-subtle) text-(--cat-text)`,
        className,
      )}
      {...props}
    />
  );
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "absolute right-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full bg-success text-on-success ring-2 ring-surface select-none",
        "group-data-[size=sm]/avatar:size-2 group-data-[size=sm]/avatar:[&>svg]:hidden",
        "group-data-[size=default]/avatar:size-2.5 group-data-[size=default]/avatar:[&>svg]:size-2",
        "group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2",
        className,
      )}
      {...props}
    />
  );
}

function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "group/avatar-group flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-surface",
        className,
      )}
      {...props}
    />
  );
}

function AvatarGroupCount({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "relative flex size-8 shrink-0 items-center justify-center rounded-full bg-sunken text-xs text-ink-2 ring-2 ring-surface group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6 [&>svg]:size-4 group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 group-has-data-[size=sm]/avatar-group:[&>svg]:size-3",
        className,
      )}
      {...props}
    />
  );
}

export {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarBadge,
};
