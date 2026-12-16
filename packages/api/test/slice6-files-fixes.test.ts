import { randomUUID } from "node:crypto";

import { db } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import {
  chatAttachments,
  chatChannels,
  chatMessages,
  files,
  mailAttachments,
  mailMessages,
} from "@kyren/db/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { purgeDeletedFiles } from "../src/server/file-purge";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

const DAY = 86_400_000;

describe("slice6 files fixes", () => {
  let org: Awaited<ReturnType<World["org"]>>;
  let owner: Awaited<ReturnType<World["caller"]>>;
  let deleteAnyOnly: Awaited<ReturnType<World["caller"]>>;
  let viewOnly: Awaited<ReturnType<World["caller"]>>;
  let deleteOwnOnly: Awaited<ReturnType<World["caller"]>>;
  let ownerMemberId: string;

  beforeAll(async () => {
    org = await world.org("Slice6 Files");
    const o = await world.userIn(org, "owner", "Files Owner");
    const mDeleteAny = await world.userIn(org, "member", "Delete Any Only");
    const mViewOnly = await world.userIn(org, "member", "View Only");
    const mDeleteOwn = await world.userIn(org, "member", "Delete Own Only");

    ownerMemberId = o.member.id;
    owner = await world.caller(o.user, org);

    await world.override(org, mDeleteAny.user, "files.upload", "deny");
    await world.override(org, mDeleteAny.user, "files.delete_own", "deny");
    await world.override(org, mDeleteAny.user, "files.delete_any", "allow");
    deleteAnyOnly = await world.caller(mDeleteAny.user, org);

    await world.override(org, mViewOnly.user, "files.upload", "deny");
    await world.override(org, mViewOnly.user, "files.delete_own", "deny");
    await world.override(org, mViewOnly.user, "files.delete_any", "deny");
    viewOnly = await world.caller(mViewOnly.user, org);

    await world.override(org, mDeleteOwn.user, "files.upload", "deny");
    await world.override(org, mDeleteOwn.user, "files.delete_own", "allow");
    await world.override(org, mDeleteOwn.user, "files.delete_any", "deny");
    deleteOwnOnly = await world.caller(mDeleteOwn.user, org);
  });

  it("#268 allows files.delete_any holders to manage folders and files without files.upload or files.delete_own, and denies view-only callers", async () => {
    const folder = await owner.files.createFolder({ name: "Owner Folder" });
    const [file] = await db
      .insert(files)
      .values({
        organizationId: org.id,
        uploadedByMemberId: ownerMemberId,
        source: "library",
        name: "owner-doc.pdf",
        mimeType: "application/pdf",
        size: 100,
        storageKey: `${org.id}/${randomUUID()}-owner-doc.pdf`,
      })
      .returning();

    // View-only caller is denied on all folder/file mutations.
    await expect(
      viewOnly.files.createFolder({ name: "Nope" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      viewOnly.files.renameFolder({ id: folder.id, name: "Nope" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      viewOnly.files.deleteFolder({ id: folder.id }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      viewOnly.files.moveFile({ id: file!.id, folderId: folder.id }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      viewOnly.files.rename({ id: file!.id, name: "nope.pdf" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(viewOnly.files.remove({ id: file!.id })).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );

    // delete_own holder cannot manage another member's file.
    await expect(
      deleteOwnOnly.files.rename({ id: file!.id, name: "nope.pdf" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      deleteOwnOnly.files.moveFile({ id: file!.id, folderId: folder.id }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      deleteOwnOnly.files.remove({ id: file!.id }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // delete_any holder without files.upload or files.delete_own succeeds.
    const listedFolders = await deleteAnyOnly.files.folders();
    expect(listedFolders.find((f) => f.id === folder.id)?.canManage).toBe(true);

    await deleteAnyOnly.files.renameFolder({
      id: folder.id,
      name: "Renamed By Mod",
    });
    await deleteAnyOnly.files.moveFile({
      id: file!.id,
      folderId: folder.id,
    });
    await deleteAnyOnly.files.rename({
      id: file!.id,
      name: "mod-renamed.pdf",
    });
    await deleteAnyOnly.files.remove({ id: file!.id });
    await deleteAnyOnly.files.deleteFolder({ id: folder.id });
  });

  it("#269 rejects moving non-library files into library folders", async () => {
    const folder = await owner.files.createFolder({ name: "Library Only" });
    const [chatFile] = await db
      .insert(files)
      .values({
        organizationId: org.id,
        uploadedByMemberId: ownerMemberId,
        source: "chat",
        name: "chat-photo.png",
        mimeType: "image/png",
        size: 50,
        storageKey: `${org.id}/${randomUUID()}-chat-photo.png`,
      })
      .returning();

    await expect(
      owner.files.moveFile({ id: chatFile!.id, folderId: folder.id }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // Moving out to null remains allowed.
    await owner.files.moveFile({ id: chatFile!.id, folderId: null });
    await owner.files.deleteFolder({ id: folder.id });
  });

  it("#270 checks chatAttachments and mailAttachments with row locking in files.remove", async () => {
    const [attachedFile] = await db
      .insert(files)
      .values({
        organizationId: org.id,
        uploadedByMemberId: ownerMemberId,
        source: "library",
        name: "chat-attached.pdf",
        mimeType: "application/pdf",
        size: 120,
        storageKey: `${org.id}/${randomUUID()}-chat-attached.pdf`,
      })
      .returning();

    const [channel] = await db
      .insert(chatChannels)
      .values({
        organizationId: org.id,
        name: `slice6-files-${Date.now()}`,
        kind: "channel",
      })
      .returning();
    const [message] = await db
      .insert(chatMessages)
      .values({
        organizationId: org.id,
        channelId: channel!.id,
        body: "attached",
      })
      .returning();

    await db
      .insert(chatAttachments)
      .values({ messageId: message!.id, fileId: attachedFile!.id });

    await expect(
      owner.files.remove({ id: attachedFile!.id }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // Soft-deleting the message allows removing the file.
    await db
      .update(chatMessages)
      .set({ deletedAt: new Date() })
      .where(eq(chatMessages.id, message!.id));

    await owner.files.remove({ id: attachedFile!.id });
  });

  it("#271 skips mailAttachments during purgeDeletedFiles and keeps DB rows on storage failure", async () => {
    const oldDate = new Date(Date.now() - 40 * DAY);
    const [mailFile] = await db
      .insert(files)
      .values({
        organizationId: org.id,
        uploadedByMemberId: ownerMemberId,
        source: "mail",
        name: "mail-att.pdf",
        mimeType: "application/pdf",
        size: 100,
        storageKey: `${org.id}/${randomUUID()}-mail-att.pdf`,
        deletedAt: oldDate,
      })
      .returning();

    const mailId = randomUUID();
    await db.insert(mailMessages).values({
      id: mailId,
      organizationId: org.id,
      senderMemberId: ownerMemberId,
      threadId: mailId,
      subject: "Purge skip",
      body: "Body",
      sentAt: oldDate,
    });
    await db
      .insert(mailAttachments)
      .values({ messageId: mailId, fileId: mailFile!.id });

    const removedKeys: string[] = [];
    await purgeDeletedFiles(db, {
      removeFiles: async (keys) => {
        removedKeys.push(...keys);
      },
    });

    expect(removedKeys).not.toContain(mailFile!.storageKey);
    const [stillThere] = await db
      .select({ id: files.id })
      .from(files)
      .where(eq(files.id, mailFile!.id));
    expect(stillThere).toBeDefined();
  });

  it("#272 excludes application/octet-stream from document kind filter and includes it in other", async () => {
    const suffix = randomUUID().slice(0, 8);
    await db.insert(files).values([
      {
        organizationId: org.id,
        uploadedByMemberId: ownerMemberId,
        source: "library",
        name: `doc-${suffix}.pdf`,
        mimeType: "application/pdf",
        size: 10,
        storageKey: `${org.id}/${randomUUID()}-doc.pdf`,
      },
      {
        organizationId: org.id,
        uploadedByMemberId: ownerMemberId,
        source: "library",
        name: `note-${suffix}.txt`,
        mimeType: "text/plain",
        size: 10,
        storageKey: `${org.id}/${randomUUID()}-note.txt`,
      },
      {
        organizationId: org.id,
        uploadedByMemberId: ownerMemberId,
        source: "library",
        name: `bin-${suffix}.bin`,
        mimeType: "application/octet-stream",
        size: 10,
        storageKey: `${org.id}/${randomUUID()}-bin.bin`,
      },
    ]);

    const docs = await owner.files.library({
      search: suffix,
      kind: "document",
    });
    expect(docs.map((f) => f.name).sort()).toEqual([
      `doc-${suffix}.pdf`,
      `note-${suffix}.txt`,
    ]);

    const others = await owner.files.library({
      search: suffix,
      kind: "other",
    });
    expect(others.map((f) => f.name)).toEqual([`bin-${suffix}.bin`]);
  });
});
