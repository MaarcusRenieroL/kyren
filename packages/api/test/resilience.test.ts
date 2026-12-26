import { describe, expect, it, vi } from "vitest";

import {
  CircuitBreaker,
  CircuitOpenError,
  runWithConcurrency,
  withRetry,
} from "../src/server/resilience";

describe("resilience primitives", () => {
  it("retries retryable errors up to maxAttempts and succeeds", async () => {
    let attempts = 0;

    const result = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw new Error("transient");
        }

        return "ok";
      },
      { maxAttempts: 3, baseDelayMs: 1, maxDelayMs: 2 },
    );

    expect(result).toBe("ok");
    expect(attempts).toBe(3);
  });

  it("stops immediately when shouldRetry returns false", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("fatal"));

    await expect(
      withRetry(fn, {
        maxAttempts: 4,
        baseDelayMs: 1,
        shouldRetry: () => false,
      }),
    ).rejects.toThrow("fatal");

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("opens circuit breaker after threshold and recovers via half-open", async () => {
    vi.useFakeTimers();
    try {
      const breaker = new CircuitBreaker("test-ai", {
        failureThreshold: 2,
        resetTimeoutMs: 1_000,
      });

      await expect(
        breaker.execute(async () => {
          throw new Error("down-1");
        }),
      ).rejects.toThrow("down-1");
      expect(breaker.getState()).toBe("closed");

      await expect(
        breaker.execute(async () => {
          throw new Error("down-2");
        }),
      ).rejects.toThrow("down-2");
      expect(breaker.getState()).toBe("open");

      await expect(breaker.execute(async () => "nope")).rejects.toThrow(
        CircuitOpenError,
      );

      vi.advanceTimersByTime(1_000);
      expect(breaker.getState()).toBe("half-open");

      const recovered = await breaker.execute(async () => "healthy");

      expect(recovered).toBe("healthy");
      expect(breaker.getState()).toBe("closed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("bounds concurrency and preserves result ordering", async () => {
    let active = 0;
    let peak = 0;
    const items = [10, 20, 30, 40, 50, 60];

    const settled = await runWithConcurrency(items, 2, async (item, index) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;

      if (index === 3) {
        throw new Error("boom");
      }

      return item * 2;
    });

    expect(peak).toBeLessThanOrEqual(2);
    expect(settled[0]).toEqual({ status: "fulfilled", value: 20 });
    expect(settled[3]?.status).toBe("rejected");
    expect(settled[5]).toEqual({ status: "fulfilled", value: 120 });
  });
});
