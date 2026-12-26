import { appRouter } from "@kyren/api/server";
import { MAX_FILE_BYTES } from "@kyren/api/server";
import { TRPCError } from "@trpc/server";

import { createRequestContext } from "~/src/lib/request-context";
import { apiPath } from "~/src/lib/paths";
import { maintenanceResponse } from "~/src/lib/maintenance";
import { BodyTooLargeError, readLimited } from "~/src/lib/read-limited";
import { verifiedMimeType } from "~/src/lib/file-type";
import { newStorageKey, storage } from "~/src/lib/storage";
import { scanUpload } from "~/src/lib/virus-scan";

export const runtime = "nodejs";

// Only what a browser can show or a person would reasonably share; nothing
// is ever executed, and downloads are served with nosniff.
function imageSize(bytes: Buffer, mime: string) {
  let width: number | null = null;
  let height: number | null = null;

  try {
    if (mime === "image/png" && bytes.length > 24) {
      width = bytes.readUInt32BE(16);
      height = bytes.readUInt32BE(20);
    } else if (mime === "image/gif" && bytes.length > 10) {
      width = bytes.readUInt16LE(6);
      height = bytes.readUInt16LE(8);
    } else if (mime === "image/jpeg") {
      let offset = 2;

      while (offset + 9 < bytes.length) {
        if (bytes[offset] !== 0xff) break;

        const marker = bytes[offset + 1]!;

        if (marker >= 0xc0 && marker <= 0xc3) {
          height = bytes.readUInt16BE(offset + 5);
          width = bytes.readUInt16BE(offset + 7);
          break;
        }

        offset += 2 + bytes.readUInt16BE(offset + 2);
      }
    }
  } catch {
    // Layout hints are optional.
  }

  if (
    width !== null &&
    height !== null &&
    width > 0 &&
    width <= 100_000 &&
    height > 0 &&
    height <= 100_000
  ) {
    return { width, height };
  }

  return { width: null, height: null };
}

export async function POST(request: Request) {
  const paused = await maintenanceResponse();

  if (paused) return paused;

  const ctx = await createRequestContext(request);
  if (!ctx.user) {
    return Response.json({ error: "You must be logged in" }, { status: 401 });
  }

  if (!ctx.activeOrganization) {
    return Response.json(
      { error: "No active organization selected" },
      { status: 400 },
    );
  }

  const canAnyUpload = await Promise.all([
    ctx.permissions.can("files.upload"),
    ctx.permissions.can("chat.files.upload"),
    ctx.permissions.can("mail.send"),
  ]);

  if (!canAnyUpload.some(Boolean)) {
    return Response.json(
      { error: "You do not have permission to upload files." },
      { status: 403 },
    );
  }

  const caller = appRouter.createCaller(ctx);
  const declared = Number(request.headers.get("content-length") ?? 0);

  // Refuse oversized bodies before they are buffered into memory.
  if (declared > MAX_FILE_BYTES + 1024 * 1024) {
    return Response.json(
      { error: "Files can be up to 25 MB." },
      { status: 413 },
    );
  }

  // Count the bytes as they arrive; the header above is only a hint.
  let form: FormData | null = null;

  try {
    const bytes = await readLimited(request, MAX_FILE_BYTES + 1024 * 1024);

    form = await new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: Buffer.from(bytes),
    })
      .formData()
      .catch(() => null);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return Response.json(
        { error: "Files can be up to 25 MB." },
        { status: 413 },
      );
    }

    throw error;
  }

  const file = form?.get("file");
  // The Files library has its own permission and does not need Chat.
  const library = form?.get("library") === "1";
  // A mail attachment needs the right to send mail, and stays out of Files.
  const mail = !library && form?.get("mail") === "1";
  const folder = form?.get("folderId");
  const folderId =
    library && typeof folder === "string" && folder ? folder : null;

  if (!(file instanceof File)) {
    return Response.json(
      { error: "Choose a file to upload." },
      { status: 400 },
    );
  }

  const safeName = file.name.trim().slice(0, 255);

  if (!safeName) {
    return Response.json(
      { error: "Choose a valid file name." },
      { status: 400 },
    );
  }

  try {
    await (library
      ? caller.files.libraryAuthorize({ size: file.size || 1 })
      : mail
        ? caller.files.mailAuthorize({ size: file.size || 1 })
        : caller.files.authorizeUpload({ size: file.size || 1 }));

    const bytes = Buffer.from(await file.arrayBuffer());

    if (bytes.length === 0) {
      return Response.json(
        { error: "Empty files cannot be uploaded." },
        { status: 400 },
      );
    }

    if (bytes.length > MAX_FILE_BYTES) {
      return Response.json(
        { error: "Files can be up to 25 MB." },
        { status: 413 },
      );
    }

    // A claimed image or PDF must really be one before it is ever shown.
    const mimeType = verifiedMimeType(bytes, file.type);
    const key = newStorageKey(ctx.activeOrganization.id, safeName);
    const { width, height } = imageSize(bytes, mimeType);
    const scan = await scanUpload(bytes).catch((error: unknown) => {
      console.error("Virus scan failed", error);

      return "unavailable" as const;
    });

    if (scan === "unavailable") {
      return Response.json(
        {
          error:
            "Uploads are paused because the virus scanner is not answering. Try again in a minute.",
        },
        { status: 503 },
      );
    }

    if (scan && !scan.clean) {
      console.warn(
        `Upload refused: ${scan.signature} in "${safeName}" for organization ${ctx.activeOrganization.id}`,
      );

      return Response.json(
        { error: "This file contains malware, so it was not uploaded." },
        { status: 422 },
      );
    }

    await storage().put(key, bytes, mimeType);

    const register = library
      ? caller.files.libraryRegister
      : mail
        ? caller.files.mailRegister
        : caller.files.register;
    const saved = await register({
      name: safeName,
      mimeType,
      size: bytes.length,
      width,
      height,
      storageKey: key,
      folderId,
    }).catch(async (error: unknown) => {
      // Do not leave an unreferenced object behind.
      await storage()
        .remove(key)
        .catch(() => undefined);

      throw error;
    });

    return Response.json({
      id: saved.id,
      name: safeName,
      mimeType,
      size: bytes.length,
      width,
      height,
      url: apiPath(`/api/files/${saved.id}`),
    });
  } catch (error) {
    if (error instanceof TRPCError) {
      const status =
        error.code === "UNAUTHORIZED"
          ? 401
          : error.code === "FORBIDDEN"
            ? 403
            : error.code === "NOT_FOUND"
              ? 404
              : error.code === "CONFLICT"
                ? 409
                : error.code === "PAYLOAD_TOO_LARGE"
                  ? 413
                  : error.code === "TOO_MANY_REQUESTS"
                    ? 429
                    : error.code === "SERVICE_UNAVAILABLE"
                      ? 503
                      : error.code === "INTERNAL_SERVER_ERROR"
                        ? 500
                        : 400;

      return Response.json(
        {
          error: status === 500 ? "Could not upload the file." : error.message,
        },
        { status },
      );
    }

    console.error("File upload failed", error);

    return Response.json(
      { error: "Could not upload the file." },
      { status: 500 },
    );
  }
}
