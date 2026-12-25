import { db } from "@kyren/db";
import { and, eq } from "@kyren/db/drizzle";
import { roles } from "@kyren/db/schema";
import { getSystemRoleDefinitions } from "@kyren/permissions";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const { ensureSystemRolesSpy, redisStore } = vi.hoisted(() => ({
  ensureSystemRolesSpy: vi.fn(),
  redisStore: new Map<string, unknown>(),
}));

vi.mock("@kyren/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@kyren/auth")>();

  ensureSystemRolesSpy.mockImplementation(
    (...args: Parameters<typeof actual.ensureSystemRoles>) =>
      actual.ensureSystemRoles(...args),
  );

  return {
    ...actual,
    ensureSystemRoles: ensureSystemRolesSpy,
  };
});

vi.mock("../src/server/redis", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/server/redis")>();

  return {
    ...actual,
    cacheGet: vi.fn(
      async <T>(key: string) => (redisStore.get(key) as T | undefined) ?? null,
    ),
    cacheSet: vi.fn(async (key: string, value: unknown) => {
      redisStore.set(key, value);
    }),
    cacheDel: vi.fn(async (...keys: string[]) => {
      for (const key of keys) {
        redisStore.delete(key);
      }
    }),
  };
});

import {
  subscribeOrgEvents,
  type RealtimeEvent,
} from "../src/server/event-bus";
import {
  invalidatePermissionCache,
  loadPermissionSnapshot,
  systemRolesNeedSync,
} from "../src/server/permissions";
import {
  forgetMaintenance,
  maintenanceState,
} from "../src/server/platform-policy";
import { World } from "./helpers";

const world = new World();

afterAll(() => world.cleanup());

beforeEach(() => {
  ensureSystemRolesSpy.mockClear();
  redisStore.clear();
  forgetMaintenance();
});

describe("systemRolesNeedSync & loadPermissionSnapshot", () => {
  it("detects when system roles are synced vs missing", () => {
    const definitions = getSystemRoleDefinitions();
    const synced = definitions.map((def) => ({
      kind: "system",
      systemKey: def.systemKey,
      appliedDefaults: [...def.permissions],
    }));

    expect(systemRolesNeedSync(synced)).toBe(false);
    expect(systemRolesNeedSync(synced.slice(0, -1))).toBe(true);
    expect(
      systemRolesNeedSync(
        synced.map((row) =>
          row.systemKey === "member"
            ? { ...row, appliedDefaults: row.appliedDefaults.slice(1) }
            : row,
        ),
      ),
    ).toBe(true);
  });

  it("skips ensureSystemRoles on read when system roles are already synced", async () => {
    const org = await world.org("SyncedOrg");
    const owner = await world.user("Owner");
    await world.member(org, owner, "owner");

    // Seed once, then clear spy & cache.
    await ensureSystemRolesSpy(db, org.id);
    ensureSystemRolesSpy.mockClear();
    redisStore.clear();

    const snapshot = await loadPermissionSnapshot(db, org.id, owner.id);

    expect(snapshot.baseRole).toBe("owner");
    expect(ensureSystemRolesSpy).not.toHaveBeenCalled();
  });

  it("runs ensureSystemRoles on read when a system role is missing", async () => {
    const org = await world.org("UnsyncedOrg");
    const owner = await world.user("Owner");
    await world.member(org, owner, "owner");

    await db
      .delete(roles)
      .where(and(eq(roles.organizationId, org.id), eq(roles.kind, "system")));

    const snapshot = await loadPermissionSnapshot(db, org.id, owner.id);

    expect(snapshot.roles.some((role) => role.systemKey === "owner")).toBe(
      true,
    );
    expect(ensureSystemRolesSpy).toHaveBeenCalledTimes(1);
  });
});

describe("permission & maintenance cache invalidation", () => {
  it("publishes access.changed when permission cache is invalidated", async () => {
    const received: RealtimeEvent[] = [];
    const unsubscribe = subscribeOrgEvents("org-evt", (event) => {
      received.push(event);
    });

    await invalidatePermissionCache("org-evt", "user-1");
    await invalidatePermissionCache("org-evt");
    unsubscribe();

    expect(received).toEqual([
      { type: "access.changed", userId: "user-1" },
      { type: "access.changed" },
    ]);
  });

  it("caches maintenanceState in Redis and clears it on forgetMaintenance", async () => {
    redisStore.set("policy:maintenance", {
      enabled: true,
      message: "Upgrading",
    });

    const state = await maintenanceState(db);
    expect(state).toEqual({ enabled: true, message: "Upgrading" });

    forgetMaintenance();
    expect(redisStore.has("policy:maintenance")).toBe(false);
  });
});
