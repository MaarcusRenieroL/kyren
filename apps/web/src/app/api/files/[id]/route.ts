import { TRPCError } from "@trpc/server";
import { appRouter } from "@kyren/api/server";
import { db } from "@kyren/db";
import { and, eq, isNull } from "@kyren/db/drizzle";
import { files } from "@kyren/db/schema";
import { z } from "zod";

import { createRequestContext } from "~/src/lib/request-context";
import { storage } from "~/src/lib/storage";
import { INLINE_TYPES } from "~/src/lib/file-type";

export const runtime = "nodejs";

const uuidSchema = z.string().uuid();

function encodeRfc5987(value: string) {
  return encodeURIComponent(value).replace(
    /['()*!]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function asciiFilenameFallback(name: string) {
  return name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "file";
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!uuidSchema.safeParse(id).success) {
    return new Response("Invalid file ID", { status: 400 });
  }

  const ctx = await createRequestContext(request);

  if (!ctx.user) return new Response("Not signed in", { status: 401 });

  if (!ctx.activeOrganization) {
    return new Response("No active organization selected", { status: 400 });
  }

  try {
    // The caller can open it only when this resolves.
    await appRouter.createCaller(ctx).files.get({ id });
  } catch (error) {
    if (error instanceof TRPCError && error.code === "BAD_REQUEST") {
      return new Response("Invalid file ID", { status: 400 });
    }

    if (error instanceof TRPCError && error.code === "TOO_MANY_REQUESTS") {
      return new Response("Too many requests", { status: 429 });
    }

    // Hide files the caller may not see; surface real faults as errors.
    if (
      error instanceof TRPCError &&
      (error.code === "NOT_FOUND" || error.code === "FORBIDDEN")
    ) {
      return new Response("Not found", { status: 404 });
    }

    console.error("File lookup failed", { id, error });

    return new Response("Could not open the file", { status: 500 });
  }

  const [file] = await db
    .select({
      storageKey: files.storageKey,
      name: files.name,
      mimeType: files.mimeType,
    })
    .from(files)
    .where(
      and(
        eq(files.id, id),
        eq(files.organizationId, ctx.activeOrganization.id),
        isNull(files.deletedAt),
      ),
    )
    .limit(1);
  if (!file) return new Response("Not found", { status: 404 });

  let object: Awaited<ReturnType<ReturnType<typeof storage>["getStream"]>>;
  try {
    object = await storage().getStream(file.storageKey);
  } catch (error) {
    console.error("File stream failed", { id, error });
    return new Response("Could not open the file", { status: 500 });
  }

  if (!object) return new Response("Not found", { status: 404 });

  const url = new URL(request.url);
  const forceDownload = url.searchParams.get("download") === "1";

  // Shown inline; everything else (SVG, HTML, unknown) or ?download=1 downloads instead.
  const asInline = !forceDownload && INLINE_TYPES.has(file.mimeType);
  const fallbackName = asciiFilenameFallback(file.name);
  const encodedName = encodeRfc5987(file.name);

  return new Response(object.stream, {
    headers: {
      "Content-Type": asInline ? file.mimeType : "application/octet-stream",
      ...(object.contentLength !== undefined
        ? { "Content-Length": String(object.contentLength) }
        : {}),
      "Content-Disposition": `${asInline ? "inline" : "attachment"}; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
