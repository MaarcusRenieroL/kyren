import { describe, expect, it } from "vitest";

import { twoFactorChallenge } from "../src/lib/two-factor-challenge";

describe("twoFactorChallenge", () => {
  it("returns null when no two-factor cookie is present", () => {
    expect(twoFactorChallenge(null)).toBeNull();
    expect(twoFactorChallenge("session=abc; a_two_factor=1")).toBeNull();
  });

  it("ignores prepended decoy cookies ending in two_factor", () => {
    const clean = twoFactorChallenge("better-auth.two_factor=real-token");
    const spoofed = twoFactorChallenge(
      "a_two_factor=decoy-1; better-auth.two_factor=real-token",
    );
    const rotated = twoFactorChallenge(
      "a_two_factor=decoy-2; better-auth.two_factor=real-token",
    );

    expect(clean).toBeTruthy();
    expect(spoofed).toBe(clean);
    expect(rotated).toBe(clean);
  });

  it("handles __Secure- prefix", () => {
    expect(
      twoFactorChallenge("__Secure-better-auth.two_factor=secret-token"),
    ).toBeTruthy();
  });
});
