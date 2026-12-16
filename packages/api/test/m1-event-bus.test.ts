import { describe, expect, it, vi } from "vitest";

import { publishOrgEvent, subscribeOrgEvents } from "../src/server/event-bus";

describe("M1 event-bus (in-process fallback)", () => {
  it("delivers org-scoped events and cleans up on unsubscribe", async () => {
    const orgA = "11111111-1111-4111-8111-111111111111";
    const orgB = "22222222-2222-4222-8222-222222222222";
    const listenerA = vi.fn();
    const listenerB = vi.fn();

    const unsubA = subscribeOrgEvents(orgA, listenerA);
    const unsubB = subscribeOrgEvents(orgB, listenerB);

    await publishOrgEvent(orgA, {
      type: "task.updated",
      projectId: "proj-1",
      taskKey: "KYR-1",
    });

    expect(listenerA).toHaveBeenCalledTimes(1);
    expect(listenerA).toHaveBeenCalledWith({
      type: "task.updated",
      projectId: "proj-1",
      taskKey: "KYR-1",
    });
    expect(listenerB).not.toHaveBeenCalled();

    unsubA();
    await publishOrgEvent(orgA, {
      type: "chat.message",
      channelId: "ch-1",
      messageId: "msg-1",
      parentId: null,
    });

    expect(listenerA).toHaveBeenCalledTimes(1);
    unsubB();
  });
});
