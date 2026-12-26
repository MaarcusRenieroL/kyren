export type EnvValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

const HEX_64 = /^[0-9a-fA-F]{64}$/;

function isValidEncryptionKey(raw: string): boolean {
  const trimmed = raw.trim();

  if (HEX_64.test(trimmed)) {
    return true;
  }

  try {
    return Buffer.from(trimmed, "base64").length === 32;
  } catch {
    return false;
  }
}

/**
 * Validates critical runtime environment configuration at server boot without
 * throwing during module import or Next.js build phases.
 */
export function validateServerEnv(
  env: Record<string, string | undefined> = process.env,
): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isProd = env.NODE_ENV === "production";

  if (!env.DATABASE_URL?.trim()) {
    errors.push("DATABASE_URL is not set.");
  }

  if (!env.BETTER_AUTH_SECRET?.trim()) {
    errors.push("BETTER_AUTH_SECRET is not set.");
  } else if (isProd && env.BETTER_AUTH_SECRET.trim().length < 32) {
    warnings.push(
      "BETTER_AUTH_SECRET should be at least 32 characters in production.",
    );
  }

  if (env.FIELD_ENCRYPTION_KEY?.trim()) {
    if (!isValidEncryptionKey(env.FIELD_ENCRYPTION_KEY)) {
      errors.push(
        "FIELD_ENCRYPTION_KEY must be a 64-character hex string or 32-byte base64 key.",
      );
    }
  } else if (isProd) {
    warnings.push(
      "FIELD_ENCRYPTION_KEY is not set; encrypted fields (e.g. bank details) will fail at write time.",
    );
  }

  if (env.FILE_STORAGE === "s3" && !env.S3_BUCKET?.trim()) {
    errors.push("FILE_STORAGE=s3 requires S3_BUCKET to be set.");
  }

  if (env.VERCEL === "1" && env.FILE_STORAGE !== "s3") {
    errors.push("FILE_STORAGE=s3 is required when running on Vercel.");
  }

  if (isProd && !env.REDIS_URL?.trim()) {
    warnings.push(
      "REDIS_URL is not set; permission caching, rate limits, and SSE fall back to single-process memory.",
    );
  }

  if (isProd && !env.CRON_SECRET?.trim()) {
    warnings.push(
      "CRON_SECRET is not set; /api/cron/* endpoints will reject requests.",
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}
