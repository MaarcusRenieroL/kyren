import { TRPCError } from "@trpc/server";
import { and, eq, isNull, sql } from "@kyren/db/drizzle";
import {
  chatAttachments,
  chatEmojis,
  chatMessages,
  fileFolders,
  files,
  mailAttachments,
} from "@kyren/db/schema";
import { z } from "zod";

import { currentMemberId } from "../../chat";
import { filesAnyProcedure, filesProcedure, uuid } from "./access";
import {
  folderName,
  folderNameTaken,
  lockedFolder,
  manageableFile,
  manageableFolder,
} from "./helpers";

export const filesFoldersProcedures = {
  /** The library's folders, by name, with how many live files each holds. */
  folders: filesProcedure("files.view").query(async ({ ctx }) => {
    const memberId = await currentMemberId(ctx);
    const canManageAny = await ctx.permissions.can("files.delete_any");
    const canUpload = await ctx.permissions.can("files.upload");
    const rows = await ctx.db
      .select({
        id: fileFolders.id,
        name: fileFolders.name,
        createdByMemberId: fileFolders.createdByMemberId,
        files: sql<number>`count(${files.id})`.mapWith(Number),
      })
      .from(fileFolders)
      // Counts library uploads only: a private chat file someone filed here
      // stays private, and so does its existence.
      .leftJoin(
        files,
        and(
          eq(files.folderId, fileFolders.id),
          isNull(files.deletedAt),
          eq(files.source, "library"),
        ),
      )
      .where(eq(fileFolders.organizationId, ctx.activeOrganization.id))
      .groupBy(fileFolders.id)
      .orderBy(sql`lower(${fileFolders.name})`)
      .limit(500);

    return rows.map(({ createdByMemberId, ...row }) => ({
      ...row,
      canManage: canManageAny || (canUpload && createdByMemberId === memberId),
    }));
  }),

  createFolder: filesProcedure("files.upload", ["files.folder_created"])
    .input(z.object({ name: folderName }))
    .mutation(async ({ ctx, input }) => {
      const memberId = await currentMemberId(ctx);

      return ctx.db
        .transaction(async (tx) => {
          const [folder] = await tx
            .insert(fileFolders)
            .values({
              organizationId: ctx.activeOrganization.id,
              name: input.name,
              createdByMemberId: memberId,
            })
            .returning({ id: fileFolders.id });

          await ctx.audit.record(tx, {
            action: "files.folder_created",
            target: { id: folder!.id, label: input.name },
          });

          return { id: folder!.id };
        })
        .catch(folderNameTaken);
    }),

  renameFolder: filesAnyProcedure(
    ["files.upload", "files.delete_any"],
    ["files.folder_renamed"],
  )
    .input(z.object({ id: uuid, name: folderName }))
    .mutation(async ({ ctx, input }) => {
      const folder = await manageableFolder(ctx, input.id);

      await ctx.db
        .transaction(async (tx) => {
          const updated = await tx
            .update(fileFolders)
            .set({ name: input.name })
            .where(eq(fileFolders.id, folder.id))
            .returning({ id: fileFolders.id });

          if (!updated.length) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Folder not found.",
            });
          }

          await ctx.audit.record(tx, {
            action: "files.folder_renamed",
            target: { id: folder.id, label: input.name },
            metadata: { from: folder.name },
          });
        })
        .catch(folderNameTaken);

      return { id: folder.id };
    }),

  /** Deletes a folder; its files move to the top of the library, not away. */
  deleteFolder: filesAnyProcedure(
    ["files.upload", "files.delete_any"],
    ["files.folder_deleted"],
  )
    .input(z.object({ id: uuid }))
    .mutation(async ({ ctx, input }) => {
      const folder = await manageableFolder(ctx, input.id);

      await ctx.db.transaction(async (tx) => {
        // The files' foreign key moves them to the top (ON DELETE SET NULL).
        const deleted = await tx
          .delete(fileFolders)
          .where(eq(fileFolders.id, folder.id))
          .returning({ id: fileFolders.id });

        if (!deleted.length) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Folder not found.",
          });
        }

        await ctx.audit.record(tx, {
          action: "files.folder_deleted",
          target: { id: folder.id, label: folder.name },
        });
      });

      return { id: folder.id };
    }),

  /** Moves a file the caller may manage into a folder, or out (null). */
  moveFile: filesAnyProcedure(
    ["files.upload", "files.delete_any"],
    ["files.file_moved"],
  )
    .input(z.object({ id: uuid, folderId: uuid.nullable() }))
    .mutation(async ({ ctx, input }) => {
      const file = await manageableFile(ctx, input.id);

      if (file.source !== "library" && input.folderId !== null) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only library files can be moved into folders.",
        });
      }

      await ctx.db.transaction(async (tx) => {
        // Checked and held inside the move, so a folder deleted at the same
        // moment is a plain "not found", not a broken reference.
        const folder = input.folderId
          ? await lockedFolder(tx, ctx.activeOrganization.id, input.folderId)
          : null;

        const updated = await tx
          .update(files)
          .set({ folderId: folder?.id ?? null })
          .where(and(eq(files.id, file.id), isNull(files.deletedAt)))
          .returning({ id: files.id });

        if (!updated.length) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "File not found.",
          });
        }

        await ctx.audit.record(tx, {
          action: "files.file_moved",
          target: { id: file.id, label: file.name },
          metadata: { folder: folder?.name ?? null },
        });
      });

      return { id: file.id };
    }),

  /** Renames a file the caller owns or may manage. */
  rename: filesAnyProcedure(
    ["files.delete_own", "files.delete_any"],
    ["files.file_renamed"],
  )
    .input(z.object({ id: uuid, name: z.string().trim().min(1).max(255) }))
    .mutation(async ({ ctx, input }) => {
      const file = await manageableFile(ctx, input.id);

      await ctx.db.transaction(async (tx) => {
        const updated = await tx
          .update(files)
          .set({ name: input.name })
          .where(and(eq(files.id, file.id), isNull(files.deletedAt)))
          .returning({ id: files.id });

        if (!updated.length) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "File not found.",
          });
        }

        await ctx.audit.record(tx, {
          action: "files.file_renamed",
          target: { id: file.id, label: input.name },
        });
      });

      return { id: file.id };
    }),

  /**
   * Removes a file. One that live messages still carry is refused: deleting
   * it would leave those messages pointing at nothing.
   */
  remove: filesAnyProcedure(
    ["files.delete_own", "files.delete_any"],
    ["files.file_deleted"],
  )
    .input(z.object({ id: uuid }))
    .mutation(async ({ ctx, input }) => {
      const file = await manageableFile(ctx, input.id);

      await ctx.db.transaction(async (tx) => {
        const [locked] = await tx
          .select({ id: files.id })
          .from(files)
          .where(and(eq(files.id, file.id), isNull(files.deletedAt)))
          .limit(1)
          .for("update");

        if (!locked) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "File not found.",
          });
        }

        const liveAttachments = await tx
          .select({ id: chatAttachments.id })
          .from(chatAttachments)
          .innerJoin(
            chatMessages,
            eq(chatMessages.id, chatAttachments.messageId),
          )
          .where(
            and(
              eq(chatAttachments.fileId, file.id),
              isNull(chatMessages.deletedAt),
            ),
          )
          .for("update");

        if (liveAttachments.length) {
          throw new TRPCError({
            code: "CONFLICT",
            message: `This file is shared in ${liveAttachments.length} ${liveAttachments.length === 1 ? "message" : "messages"}. Delete ${liveAttachments.length === 1 ? "it" : "them"} in Chat first.`,
          });
        }

        const mailRefs = await tx
          .select({ id: mailAttachments.id })
          .from(mailAttachments)
          .where(eq(mailAttachments.fileId, file.id))
          .for("update");

        if (mailRefs.length) {
          throw new TRPCError({
            code: "CONFLICT",
            message:
              "This file is attached to mail and cannot be deleted here.",
          });
        }

        const emojiRefs = await tx
          .select({ id: chatEmojis.id })
          .from(chatEmojis)
          .where(eq(chatEmojis.fileId, file.id))
          .for("update");

        if (emojiRefs.length) {
          throw new TRPCError({
            code: "CONFLICT",
            message:
              "This file is used as a custom emoji. Remove the emoji in Chat first.",
          });
        }

        await tx
          .update(files)
          .set({ deletedAt: new Date() })
          .where(eq(files.id, file.id));
        await ctx.audit.record(tx, {
          action: "files.file_deleted",
          target: { id: file.id, label: file.name },
        });
      });

      return { id: file.id };
    }),
};
