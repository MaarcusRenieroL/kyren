import { describe, expect, it } from "vitest";

import {
  getRequestContext,
  runWithRequestContext,
} from "../src/server/telemetry";

describe("request telemetry context", () => {
  it("propagates across async boundaries and isolates concurrent requests", async () => {
    expect(getRequestContext()).toBeUndefined();

    const [a, b] = await Promise.all([
      runWithRequestContext(
        { requestId: "req-a", organizationId: "org-1", userId: "u-1" },
        async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));

          return getRequestContext();
        },
      ),
      runWithRequestContext(
        { requestId: "req-b", organizationId: "org-2", userId: "u-2" },
        async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));

          return getRequestContext();
        },
      ),
    ]);

    expect(a?.requestId).toBe("req-a");
    expect(a?.organizationId).toBe("org-1");
    expect(b?.requestId).toBe("req-b");
    expect(b?.organizationId).toBe("org-2");
    expect(getRequestContext()).toBeUndefined();
  });
});
