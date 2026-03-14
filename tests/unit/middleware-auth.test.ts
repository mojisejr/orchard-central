import { describe, expect, it, vi } from "vitest";

const verifyAuthSessionTokenMock = vi.fn();

vi.mock("@/src/server/auth/session", () => ({
  AUTH_COOKIE_NAME: "orchard_auth",
  verifyAuthSessionToken: (token: string | undefined) => verifyAuthSessionTokenMock(token),
}));

import { middleware } from "@/middleware";
import { NextRequest } from "next/server";

describe("auth middleware", () => {
  it("redirects unauthenticated users to /login", async () => {
    verifyAuthSessionTokenMock.mockResolvedValueOnce(false);

    const request = new NextRequest("https://orchard.local/");
    const response = await middleware(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://orchard.local/login");
  });

  it("redirects authenticated users away from /login", async () => {
    verifyAuthSessionTokenMock.mockResolvedValueOnce(true);

    const request = new NextRequest("https://orchard.local/login");
    const response = await middleware(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://orchard.local/");
  });
});
