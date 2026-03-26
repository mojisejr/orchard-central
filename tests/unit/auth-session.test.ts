import { describe, expect, it } from "vitest";

import { createAuthSessionToken, verifyAuthSessionToken } from "@/src/server/auth/session";

describe("passcode auth session token", () => {
  it("accepts valid signed token", async () => {
    const originalPasscode = process.env.APP_PASSCODE;
    const originalSecret = process.env.ORCHARD_AUTH_SECRET;

    process.env.APP_PASSCODE = "1234";
    process.env.ORCHARD_AUTH_SECRET = "secret-key";

    const now = Date.UTC(2026, 2, 14, 16, 0, 0);
    const token = await createAuthSessionToken(now);
    const valid = await verifyAuthSessionToken(token ?? undefined, now + 60_000);

    if (originalPasscode) {
      process.env.APP_PASSCODE = originalPasscode;
    } else {
      delete process.env.APP_PASSCODE;
    }

    if (originalSecret) {
      process.env.ORCHARD_AUTH_SECRET = originalSecret;
    } else {
      delete process.env.ORCHARD_AUTH_SECRET;
    }

    expect(token).toBeTruthy();
    expect(valid).toBe(true);
  });

  it("rejects tampered token", async () => {
    const originalPasscode = process.env.APP_PASSCODE;
    const originalSecret = process.env.ORCHARD_AUTH_SECRET;

    process.env.APP_PASSCODE = "1234";
    process.env.ORCHARD_AUTH_SECRET = "secret-key";

    const now = Date.UTC(2026, 2, 14, 16, 0, 0);
    const token = await createAuthSessionToken(now);
    const tampered = token ? `${token}x` : "";
    const valid = await verifyAuthSessionToken(tampered, now + 60_000);

    if (originalPasscode) {
      process.env.APP_PASSCODE = originalPasscode;
    } else {
      delete process.env.APP_PASSCODE;
    }

    if (originalSecret) {
      process.env.ORCHARD_AUTH_SECRET = originalSecret;
    } else {
      delete process.env.ORCHARD_AUTH_SECRET;
    }

    expect(valid).toBe(false);
  });
});
