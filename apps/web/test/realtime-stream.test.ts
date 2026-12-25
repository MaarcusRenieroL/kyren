import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RealtimeEvent } from "@kyren/api/server";

type Listener = (event: RealtimeEvent) => void;

const listeners = new Set<Listener>();
let memberRows: Array<{ id: string }> = [{ id: "member-1" }];
let accessBlocked = false;
let viewableProjectIds = ["proj-1", "proj-2"];
let canWhiteboards = true;
let canMail = true;

vi.mock("@kyren/auth", () => ({
  auth: {
    api: {
      getSession: async () => ({
        user: {
          id: "user-1",
          emailVerified: true,
          twoFactorEnabled: true,
        },
        session: {
          activeOrganizationId: "org-1",
        },
      }),
    },
  },
}));

vi.mock("@kyren/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => memberRows,
        }),
      }),
    }),
  },
}));

vi.mock("@kyren/api/server", () => ({
  createPermissionContext: () => ({
    can: async (key: string) =>
      key === "whiteboards.view" ? canWhiteboards : canMail,
    viewableProjectIds: async () => viewableProjectIds,
  }),
  loadEnabledModules: async () => new Set(["tasks", "whiteboards", "mail"]),
  requiresTwoFactor: async () => false,
  workspaceAccessBlock: async () => (accessBlocked ? "blocked" : null),
  subscribeOrgEvents: (_orgId: string, listener: Listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
}));

const { GET } = await import("../src/app/api/realtime/stream/route");

const decoder = new TextDecoder();

function emitEvent(event: RealtimeEvent) {
  for (const listener of [...listeners]) {
    listener(event);
  }
}

describe("SSE realtime stream live access refresh", () => {
  beforeEach(() => {
    listeners.clear();
    memberRows = [{ id: "member-1" }];
    accessBlocked = false;
    viewableProjectIds = ["proj-1", "proj-2"];
    canWhiteboards = true;
    canMail = true;
  });

  it("never forwards access.changed and filters newly revoked projects", async () => {
    const controller = new AbortController();
    const response = await GET(
      new Request("http://localhost/api/realtime/stream", {
        signal: controller.signal,
      }),
    );

    expect(response.status).toBe(200);
    const reader = response.body!.getReader();

    const firstChunk = decoder.decode((await reader.read()).value);
    expect(firstChunk).toContain(": connected");

    emitEvent({ type: "task.updated", projectId: "proj-2", taskKey: "T-1" });
    const allowedChunk = decoder.decode((await reader.read()).value);
    expect(allowedChunk).toContain("proj-2");

    // Revoke proj-2 and emit access.changed; it must refresh without forwarding access.changed.
    viewableProjectIds = ["proj-1"];
    emitEvent({ type: "access.changed", userId: "user-1" });
    await new Promise((resolve) => setTimeout(resolve, 20));

    emitEvent({ type: "task.updated", projectId: "proj-2", taskKey: "T-2" });
    emitEvent({ type: "task.updated", projectId: "proj-1", taskKey: "T-3" });

    const nextChunk = decoder.decode((await reader.read()).value);
    expect(nextChunk).not.toContain("access.changed");
    expect(nextChunk).not.toContain("proj-2");
    expect(nextChunk).toContain("proj-1");

    controller.abort();
  });

  it("closes the stream when access is revoked on access.changed", async () => {
    const response = await GET(
      new Request("http://localhost/api/realtime/stream"),
    );

    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    await reader.read(); // : connected

    memberRows = [];
    emitEvent({ type: "access.changed" });

    const next = await reader.read();
    expect(next.done).toBe(true);
    expect(listeners.size).toBe(0);
  });
});
