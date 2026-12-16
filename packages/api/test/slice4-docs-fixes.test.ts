import { afterAll, describe, expect, it } from "vitest";

import { db } from "@kyren/db";
import { eq } from "@kyren/db/drizzle";
import { projects } from "@kyren/db/schema";
import { markdownToHtml, renderInlineMarkdown } from "@kyren/utils";

import { sharedDoc } from "../src/server/doc-share";
import { World } from "./helpers";
import { setupDocTest } from "./helpers/doc-setup";

const world = new World();

afterAll(() => world.cleanup());

describe("slice4 docs fixes", () => {
  it("#149 sharedDoc renders Markdown to sanitized HTML", async () => {
    const { org, owner } = await setupDocTest(world, "Slice4 Share MD");
    const doc = await world.doc(org, {
      title: "Markdown Share",
      content: [
        "# Heading One",
        "",
        "Paragraph with **bold** and [Wiki](https://en.wikipedia.org/wiki/Foo_(bar)).",
        "",
        "- bullet one",
        "",
        "1. ordered one",
        "",
        "---",
      ].join("\n"),
    });

    const { token } = await owner.docs.setShare({ id: doc.id, enabled: true });
    const shared = await sharedDoc(db, token!);

    expect(shared).not.toBeNull();
    expect(shared!.html).toContain("<h1>Heading One</h1>");
    expect(shared!.html).toContain("<strong>bold</strong>");
    expect(shared!.html).toContain(
      'href="https://en.wikipedia.org/wiki/Foo_(bar)"',
    );
    expect(shared!.html).toContain("<ul><li><p>bullet one</p></li></ul>");
    expect(shared!.html).toContain("<ol><li><p>ordered one</p></li></ol>");
    expect(shared!.html).toContain("<hr />");
  });

  it("#150 & #151 enforce optimistic concurrency and permissions on updateDocContent & updateDocTitle", async () => {
    const { org, doc, owner, admin, member, users } = await setupDocTest(
      world,
      "Slice4 OCC",
    );

    await expect(
      owner.docs.updateDocContent({
        id: doc.id,
        content: "missing guard",
      } as Parameters<typeof owner.docs.updateDocContent>[0]),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const updated = await owner.docs.updateDocTitle({
      id: doc.id,
      title: "Title v2",
      expectedUpdatedAt: new Date(doc.updatedAt),
    });

    expect(updated.title).toBe("Title v2");

    await expect(
      admin.docs.updateDocTitle({
        id: doc.id,
        title: "Stale title",
        expectedUpdatedAt: new Date(doc.updatedAt),
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    await world.override(org, users.member, "docs.update_own", "deny");
    await world.override(org, users.member, "docs.update_any", "deny");

    await expect(
      member.docs.updateDocTitle({
        id: doc.id,
        title: "Denied",
        expectedUpdatedAt: new Date(updated.updatedAt),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      member.docs.updateDocContent({
        id: doc.id,
        content: "Denied",
        expectedUpdatedAt: new Date(updated.updatedAt),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("#152 setShare refuses trashed docs and enforces permissions", async () => {
    const { org, doc, owner, member, users } = await setupDocTest(
      world,
      "Slice4 Share Lock",
    );

    await world.override(org, users.member, "docs.update_own", "deny");
    await world.override(org, users.member, "docs.update_any", "deny");

    await expect(
      member.docs.setShare({ id: doc.id, enabled: true }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await owner.docs.delete({ id: doc.id });

    await expect(
      owner.docs.setShare({ id: doc.id, enabled: true }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("#153 & #154 editComment and deleteComment sync mentions, check deletedAt, and enforce permissions", async () => {
    const { org, doc, owner, admin, member, users } = await setupDocTest(
      world,
      "Slice4 Comments",
    );
    const project = await world.project(org, {
      name: "MentionsProj",
      taskKeyPrefix: "MNT",
    });
    const t1 = await world.task(org, project, {
      name: "First task",
      taskNumber: 1,
    });
    const t2 = await world.task(org, project, {
      name: "Second task",
      taskNumber: 2,
    });
    const t3 = await world.task(org, project, {
      name: "Third task",
      taskNumber: 3,
    });

    const c1 = await owner.docs.createComment({
      docId: doc.id,
      body: `Check ${t1.key} and ${t2.key}`,
    });
    const c2 = await admin.docs.createComment({
      docId: doc.id,
      body: `Also ${t3.key}`,
    });

    // Editing c1 to remove t2.key removes t2's mention link while keeping t1 and t3.
    await owner.docs.editComment({
      id: c1.id,
      body: `Only ${t1.key} now`,
    });

    expect(
      (await owner.link.forTask({ taskKey: t2.key })).filter(
        (l) => l.relation === "mentioned_in",
      ),
    ).toEqual([]);
    expect(
      (await owner.link.forTask({ taskKey: t1.key })).filter(
        (l) => l.relation === "mentioned_in",
      ),
    ).toHaveLength(1);
    expect(
      (await owner.link.forTask({ taskKey: t3.key })).filter(
        (l) => l.relation === "mentioned_in",
      ),
    ).toHaveLength(1);

    // Non-author cannot edit another user's comment.
    await expect(
      admin.docs.editComment({ id: c1.id, body: "Hijack" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Deleting c2 removes t3's mention link while keeping t1.
    await admin.docs.deleteComment({ id: c2.id });
    expect(
      (await owner.link.forTask({ taskKey: t3.key })).filter(
        (l) => l.relation === "mentioned_in",
      ),
    ).toEqual([]);

    // Editing a deleted comment is rejected.
    await expect(
      admin.docs.editComment({ id: c2.id, body: "After delete" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Permission denial for docs.comment.
    await world.override(org, users.member, "docs.comment", "deny");
    await expect(
      member.docs.createComment({ docId: doc.id, body: "Denied" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("#155 search snippet does not fall back on title/metadata match and handles snake_case", async () => {
    const { org, owner } = await setupDocTest(world, "Slice4 Search");
    const longPrefix = "alpha ".repeat(40);
    await world.doc(org, {
      title: "UniqueTitleKeyword",
      content: `${longPrefix}middle user_session_token and flag--name end`,
    });

    const titleOnly = await owner.docs.search({ query: "UniqueTitleKeyword" });
    expect(titleOnly).toHaveLength(1);
    expect(titleOnly[0]!.snippet).toBe("");

    const snake = await owner.docs.search({ query: "user_session_token" });
    expect(snake).toHaveLength(1);
    expect(snake[0]!.snippet).toContain("user session token");

    const dashed = await owner.docs.search({ query: "flag--name" });
    expect(dashed).toHaveLength(1);
    expect(dashed[0]!.snippet).toContain("flag name");
  });

  it("#156 restore clears projectId when the project was soft-deleted and enforces permission", async () => {
    const { org, owner, member, users } = await setupDocTest(
      world,
      "Slice4 Restore",
    );
    const project = await world.project(org, {
      name: "Doomed",
      taskKeyPrefix: "DMD",
    });
    const doc = await world.doc(org, {
      title: "Project Doc",
      projectId: project.id,
    });

    await owner.docs.delete({ id: doc.id });

    await world.override(org, users.member, "docs.restore", "deny");
    await expect(member.docs.restore({ id: doc.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await db
      .update(projects)
      .set({ deletedAt: new Date() })
      .where(eq(projects.id, project.id));

    await owner.docs.restore({ id: doc.id });
    const restored = await owner.docs.getById({ id: doc.id });
    expect(restored.projectId).toBeNull();
  });

  it("#157, #158, #159 markdownToHtml & renderInlineMarkdown handle lists, hr, headings, tables, and URLs", () => {
    const mixedLists = markdownToHtml("- bullet\n- [ ] task");
    expect(mixedLists).toContain("<ul><li><p>bullet</p></li></ul>");
    expect(mixedLists).toContain('<ul data-type="taskList">');
    expect(mixedLists).not.toContain("<ul><li><p>bullet</p></li><li data-type");

    const blocks = markdownToHtml(
      [
        "# **Bold** Heading",
        "1. First",
        "2. Second",
        "---",
        "| *Col* | [Link](https://example.com) |",
        "| --- | --- |",
        "| **Val** | `code` |",
      ].join("\n"),
    );
    expect(blocks).toContain("<h1><strong>Bold</strong> Heading</h1>");
    expect(blocks).toContain(
      "<ol><li><p>First</p></li><li><p>Second</p></li></ol>",
    );
    expect(blocks).toContain("<hr />");
    expect(blocks).toContain("<th><em>Col</em></th>");
    expect(blocks).toContain("<td><strong>Val</strong></td>");
    expect(blocks).toContain("<td><code>code</code></td>");

    const wiki = renderInlineMarkdown(
      "See [Wiki](https://en.wikipedia.org/wiki/Foo_(bar)) and [Wild](https://example.com/*a*/*b*)",
    );
    expect(wiki).toContain('href="https://en.wikipedia.org/wiki/Foo_(bar)"');
    expect(wiki).toContain('href="https://example.com/*a*/*b*"');
    expect(wiki).not.toContain('href="https://example.com/<em>a</em>');
  });
});
