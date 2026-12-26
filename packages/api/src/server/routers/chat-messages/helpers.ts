import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNull } from "@kyren/db/drizzle";
import { chatAttachments, chatMessages, files } from "@kyren/db/schema";

import { type OrganizationContext } from "../../trpc";

export async function loadMessage(ctx: OrganizationContext, messageId: string) {
  const [row] = await ctx.db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.id, messageId),
        eq(chatMessages.organizationId, ctx.activeOrganization.id),
      ),
    )
    .limit(1);

  if (!row) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Message not found." });
  }

  return row;
}

/** Files the caller uploaded and has not attached anywhere yet. */
export async function claimFiles(
  ctx: OrganizationContext,
  memberId: string,
  fileIds: string[],
  db: Pick<OrganizationContext["db"], "select"> = ctx.db,
) {
  const uniqueIds = [...new Set(fileIds)];

  if (!uniqueIds.length) return [];

  const lockedRows = await db
    .select({ id: files.id })
    .from(files)
    .where(
      and(
        inArray(files.id, uniqueIds),
        eq(files.organizationId, ctx.activeOrganization.id),
        eq(files.uploadedByMemberId, memberId),
        eq(files.source, "chat"),
        isNull(files.deletedAt),
      ),
    )
    .for("update");

  if (!lockedRows.length) return [];

  const lockedIds = lockedRows.map((row) => row.id);
  const alreadyAttached = await db
    .select({ fileId: chatAttachments.fileId })
    .from(chatAttachments)
    .where(inArray(chatAttachments.fileId, lockedIds));
  const attachedSet = new Set(alreadyAttached.map((row) => row.fileId));
  const available = new Set(lockedIds.filter((id) => !attachedSet.has(id)));

  return uniqueIds.filter((id) => available.has(id));
}
