import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PRESENCE_MS,
  clearBoardPresence,
  updatePresence,
} from "../src/server/routers/whiteboard/presence";
import {
  MAX_ALL,
  MAX_TOMBSTONES,
  boardElements,
  mergeBoard,
  type BoardElement,
} from "../src/server/routers/whiteboard/schema";
import {
  mergeIn,
  restore,
} from "../../../apps/web/src/components/whiteboards/canvas/sync";
import { wrap } from "../../../apps/web/src/components/whiteboards/canvas/wrap";
import type { El } from "../../../apps/web/src/components/whiteboards/canvas/model";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

type Caller = Awaited<ReturnType<World["caller"]>>;

const makeRect = (
  id: string,
  v = 1,
  extra: Partial<BoardElement> = {},
): BoardElement => ({
  id,
  type: "rect",
  x: 0,
  y: 0,
  w: 10,
  h: 10,
  color: "#112233",
  v,
  ...extra,
});

describe("whiteboard fixes (#173, #176, #177, #183) & permission denials", () => {
  describe("#173 shared presence store & TTL", () => {
    it("uses a tightened TTL between 5s and 8s", () => {
      expect(PRESENCE_MS).toBeGreaterThanOrEqual(5_000);
      expect(PRESENCE_MS).toBeLessThanOrEqual(8_000);
    });

    it("deduplicates by member, expires stale entries, and clears on board removal", () => {
      const boardId = "00000000-0000-0000-0000-000000000173";
      const t0 = 1_000_000;

      expect(
        updatePresence(boardId, "m1", "Alice", { x: 1, y: 2 }, t0),
      ).toEqual([]);
      // Updating same member deduplicates rather than duplicating.
      expect(
        updatePresence(boardId, "m1", "Alice", { x: 3, y: 4 }, t0 + 1000),
      ).toEqual([]);

      const others = updatePresence(
        boardId,
        "m2",
        "Bob",
        { x: 10, y: 20 },
        t0 + 2000,
      );
      expect(others).toEqual([
        { id: "m1", name: "Alice", cursor: { x: 3, y: 4 } },
      ]);

      // Past TTL, m1 has expired when m2 checks in again.
      const afterTtl = updatePresence(
        boardId,
        "m2",
        "Bob",
        null,
        t0 + 1000 + PRESENCE_MS + 1,
      );
      expect(afterTtl).toEqual([]);

      clearBoardPresence(boardId);
      expect(
        updatePresence(
          boardId,
          "m1",
          "Alice",
          null,
          t0 + 1000 + PRESENCE_MS + 2,
        ),
      ).toEqual([]);
      clearBoardPresence(boardId);
    });
  });

  describe("#177 tombstone pruning", () => {
    it("prunes oldest tombstones beyond MAX_TOMBSTONES so boards never lock at MAX_ALL", () => {
      const stored: BoardElement[] = [
        makeRect("live-1", 1),
        ...Array.from({ length: MAX_TOMBSTONES + 50 }, (_, i) =>
          makeRect(`del-${i}`, i + 1, { deleted: true }),
        ),
      ];
      const incoming: BoardElement[] = [
        makeRect("live-2", 1),
        makeRect("del-new", MAX_TOMBSTONES + 100, { deleted: true }),
      ];

      const merged = mergeBoard(stored, incoming);
      const live = merged.filter((el) => !el.deleted);
      const tombstones = merged.filter((el) => el.deleted);

      expect(live.map((el) => el.id)).toEqual(["live-1", "live-2"]);
      expect(tombstones.length).toBe(MAX_TOMBSTONES);
      expect(merged.length).toBeLessThanOrEqual(MAX_ALL);
      // Oldest tombstones were pruned, newest tombstone was kept.
      expect(tombstones.some((el) => el.id === "del-0")).toBe(false);
      expect(tombstones.some((el) => el.id === "del-new")).toBe(true);
      expect(boardElements.safeParse(merged).success).toBe(true);
    });
  });

  describe("#176 mergeIn & restore on version tie", () => {
    it("does not mark server-normalized local elements as remote on tie", () => {
      const snapshot: El[] = [];
      const localComment: El = {
        id: "c1",
        type: "comment",
        x: 10,
        y: 20,
        w: 28,
        h: 28,
        color: "#112233",
        text: "Hello",
        v: 1,
      };
      const serverNormalized: El = {
        ...localComment,
        author: "Ana",
      };
      const remote = new Map<string, number>();

      const afterMerge = mergeIn(
        [localComment],
        [serverNormalized],
        new Set(),
        remote,
      );

      expect(afterMerge[0]).toMatchObject({ id: "c1", author: "Ana" });
      expect(remote.has("c1")).toBe(false);

      const undone = restore(snapshot, afterMerge, remote);
      expect(undone[0]?.deleted).toBe(true);
    });

    it("marks genuinely newer remote elements as remote so restore leaves them alone", () => {
      const snapshot: El[] = [makeRect("r1", 1) as El];
      const local: El[] = [makeRect("r1", 1) as El];
      const incoming: El[] = [makeRect("r1", 2, { x: 99 }) as El];
      const remote = new Map<string, number>();

      const afterMerge = mergeIn(local, incoming, new Set(), remote);
      expect(remote.get("r1")).toBe(2);

      const undone = restore(snapshot, afterMerge, remote);
      expect(undone[0]?.x).toBe(99);
    });
  });

  describe("#183 wrap() breaks long tokens", () => {
    it("wraps a single long URL/token that exceeds width", () => {
      const url =
        "https://example.com/very/long/path/that/exceeds/the/container/width";
      const lines = wrap(url, 80, 14);
      expect(lines.length).toBeGreaterThan(1);
      expect(lines.join("")).toBe(url);
    });
  });

  describe("permission denials", () => {
    let org: Awaited<ReturnType<World["org"]>>;
    let owner: Caller;
    let memberUser: Awaited<ReturnType<World["userIn"]>>["user"];
    let boardId: string;
    let trashedId: string;

    beforeAll(async () => {
      org = await world.org("Whiteboard Fix Permissions");
      const a = await world.userIn(org, "owner", "Owner WB");
      const b = await world.userIn(org, "member", "Member WB");
      owner = await world.caller(a.user, org);
      memberUser = b.user;

      boardId = (await owner.whiteboard.create({ title: "Owner Board" })).id;
      trashedId = (await owner.whiteboard.create({ title: "Trashed Board" }))
        .id;
      await owner.whiteboard.remove({ id: trashedId });
    });

    it("denies view/list/get/version/presence when whiteboards.view is denied", async () => {
      const viewerless = await world.userIn(org, "member", "No View WB");
      await world.override(org, viewerless.user, "whiteboards.view", "deny");
      const denied = await world.caller(viewerless.user, org);

      await expect(denied.whiteboard.list()).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(
        denied.whiteboard.get({ id: boardId }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(
        denied.whiteboard.version({ id: boardId }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        denied.whiteboard.presence({ id: boardId }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("denies create and save when whiteboards.edit is denied", async () => {
      const editorless = await world.userIn(org, "member", "No Edit WB");
      await world.override(org, editorless.user, "whiteboards.edit", "deny");
      const denied = await world.caller(editorless.user, org);

      await expect(
        denied.whiteboard.create({ title: "Blocked" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        denied.whiteboard.save({ id: boardId, elements: [makeRect("x")] }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("denies rename/remove/restore on another member's board without delete_any", async () => {
      const member = await world.caller(memberUser, org);

      await expect(
        member.whiteboard.rename({ id: boardId, title: "Hijacked" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        member.whiteboard.remove({ id: boardId }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        member.whiteboard.restore({ id: trashedId }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });
  });
});
