export const AUTH_COOKIE_NAME = "orchard_auth";
const SESSION_VERSION = "v1";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

function getAuthSecret() {
  const secret = process.env.ORCHARD_AUTH_SECRET?.trim() || process.env.APP_PASSCODE?.trim();
  return secret || null;
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function signPayload(payload: string, secret: string) {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${payload}.${secret}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}

export async function createAuthSessionToken(nowMs = Date.now()) {
  const secret = getAuthSecret();

  if (!secret) {
    return null;
  }

  const issuedAtSec = Math.floor(nowMs / 1000);
  const payload = `${SESSION_VERSION}.${issuedAtSec}`;
  const signature = await signPayload(payload, secret);
  return `${payload}.${signature}`;
}

export async function verifyAuthSessionToken(token: string | undefined, nowMs = Date.now()) {
  if (!token) {
    return false;
  }

  const secret = getAuthSecret();

  if (!secret) {
    return false;
  }

  const [version, issuedAtRaw, providedSignature] = token.split(".");

  if (!version || !issuedAtRaw || !providedSignature || version !== SESSION_VERSION) {
    return false;
  }

  const issuedAtSec = Number(issuedAtRaw);

  if (!Number.isFinite(issuedAtSec)) {
    return false;
  }

  const nowSec = Math.floor(nowMs / 1000);

  if (issuedAtSec > nowSec || nowSec - issuedAtSec > SESSION_MAX_AGE_SECONDS) {
    return false;
  }

  const expectedSignature = await signPayload(`${version}.${issuedAtRaw}`, secret);
  return expectedSignature === providedSignature;
}

export function getSessionMaxAgeSeconds() {
  return SESSION_MAX_AGE_SECONDS;
}
