import { createHash } from "node:crypto";

/**
 * A short fingerprint of the pending two-factor challenge in a request's
 * cookies, or null when there is none. Only the hash is ever stored.
 *
 * Matches Better Auth's exact `two_factor` cookie names (`better-auth.two_factor`
 * or `__Secure-better-auth.two_factor`) and hashes all matching values if
 * multiple are present, preventing cookie-prepending rate-limit bypasses.
 */
export function twoFactorChallenge(cookieHeader: string | null | undefined) {
  if (!cookieHeader) return null;

  const matches = Array.from(
    cookieHeader.matchAll(
      /(?:^|;\s*)(?:__Secure-)?better-auth\.two_factor=([^;]+)/g,
    ),
    (match) => match[1]!.trim(),
  ).filter(Boolean);

  if (!matches.length) return null;

  return createHash("sha256")
    .update(matches.join("\0"))
    .digest("hex")
    .slice(0, 32);
}
