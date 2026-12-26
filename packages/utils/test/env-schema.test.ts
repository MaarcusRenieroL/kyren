import { describe, expect, it } from "vitest";

import { validateServerEnv } from "../src/env-schema";

describe("validateServerEnv", () => {
  it("accepts a valid production configuration", () => {
    const result = validateServerEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgres://user:pass@localhost:5432/kyren",
      BETTER_AUTH_SECRET: "a".repeat(32),
      FIELD_ENCRYPTION_KEY: "0".repeat(64),
      FILE_STORAGE: "s3",
      S3_BUCKET: "kyren-uploads",
      REDIS_URL: "redis://localhost:6379",
      CRON_SECRET: "cron-secret",
    });

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("flags invalid FIELD_ENCRYPTION_KEY and missing S3_BUCKET", () => {
    const result = validateServerEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgres://user:pass@localhost:5432/kyren",
      BETTER_AUTH_SECRET: "a".repeat(32),
      FIELD_ENCRYPTION_KEY: "not-valid-key",
      FILE_STORAGE: "s3",
      VERCEL: "1",
    });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("FIELD_ENCRYPTION_KEY"))).toBe(
      true,
    );
    expect(result.errors.some((e) => e.includes("S3_BUCKET"))).toBe(true);
  });

  it("requires S3 storage when VERCEL=1", () => {
    const result = validateServerEnv({
      DATABASE_URL: "postgres://user:pass@localhost:5432/kyren",
      BETTER_AUTH_SECRET: "a".repeat(32),
      VERCEL: "1",
      FILE_STORAGE: "local",
    });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("Vercel"))).toBe(true);
  });
});
