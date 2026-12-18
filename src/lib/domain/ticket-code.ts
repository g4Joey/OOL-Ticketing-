import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, scanner-verifiable ticket codes: `VP1.<ticketId>.<version>.<sig>`.
 * `version` increments on every transfer/resale so earlier QR codes stop
 * validating. Signing happens server-side only (secret never ships to clients).
 */
const PREFIX = "VP1";
const SIG_LEN = 22; // 132 bits of base64url HMAC-SHA256
const MIN_SECRET_LEN = 32;

function mac(ticketId: string, version: number, secret: string): string {
  return createHmac("sha256", secret).update(`${PREFIX}|${ticketId}|${version}`).digest("base64url").slice(0, SIG_LEN);
}

export function signTicketCode(ticketId: string, version: number, secret: string): string {
  if (!secret || secret.length < MIN_SECRET_LEN) {
    throw new Error("TICKET_SIGNING_SECRET must be at least 32 characters.");
  }
  if (!Number.isInteger(version) || version < 0) throw new Error("Invalid ticket version.");
  return `${PREFIX}.${ticketId}.${version}.${mac(ticketId, version, secret)}`;
}

export type TicketCodeCheck = { valid: true; ticketId: string; version: number } | { valid: false };

export function verifyTicketCode(code: string, secret: string): TicketCodeCheck {
  if (typeof code !== "string" || !secret || secret.length < MIN_SECRET_LEN) return { valid: false };
  const parts = code.trim().split(".");
  if (parts.length !== 4 || parts[0] !== PREFIX) return { valid: false };
  const [, ticketId, versionRaw, sig] = parts;
  if (!/^[0-9a-f-]{36}$/i.test(ticketId) || !/^\d{1,6}$/.test(versionRaw) || sig.length !== SIG_LEN) {
    return { valid: false };
  }
  const version = Number(versionRaw);
  const expected = Buffer.from(mac(ticketId, version, secret));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return { valid: false };
  return { valid: true, ticketId, version };
}
