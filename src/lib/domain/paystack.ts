import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { fromMinorUnits, toMinorUnits } from "./money";

/**
 * Minimal Paystack server client. Card / MoMo details are entered on
 * Paystack's hosted checkout, so no cardholder data ever touches our servers
 * (keeps us in PCI-DSS SAQ-A scope).
 */
const API = "https://api.paystack.co";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
interface ClientOptions {
  secretKey: string;
  fetch?: FetchLike;
}

export function verifyPaystackSignature(rawBody: string, signature: string | null | undefined, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = Buffer.from(createHmac("sha512", secret).update(rawBody).digest("hex"));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** e.g. VP-20261024-K7Q2M9XRTA — cryptographically random, not sequential. */
export function createOrderReference(now: Date = new Date()): string {
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
  let suffix = "";
  for (let i = 0; i < 10; i++) suffix += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `VP-${ymd}-${suffix}`;
}

async function call<T>(path: string, init: RequestInit, opts: ClientOptions): Promise<T> {
  const doFetch = opts.fetch ?? fetch;
  const res = await doFetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${opts.secretKey}`,
      "Content-Type": "application/json",
      ...(init.headers as Record<string, string> | undefined),
    },
    cache: "no-store",
  });
  let body: { status?: boolean; message?: string; data?: T } = {};
  try {
    body = await res.json();
  } catch {
    // fall through to error below
  }
  if (!res.ok || !body.status || !body.data) {
    // Never leak provider internals (or keys) to the client; log server-side.
    console.error("[paystack]", path, res.status, body.message);
    throw new Error("Payment provider error. Please try again.");
  }
  return body.data;
}

export async function initializeTransaction(
  input: { email: string; amount: number; reference: string; callbackUrl: string; metadata?: Record<string, unknown> },
  opts: ClientOptions
): Promise<{ authorizationUrl: string; reference: string }> {
  const data = await call<{ authorization_url: string; reference: string }>(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: input.email,
        amount: toMinorUnits(input.amount),
        currency: "GHS",
        reference: input.reference,
        callback_url: input.callbackUrl,
        channels: ["card", "mobile_money", "bank_transfer", "ussd"],
        metadata: input.metadata ?? {},
      }),
    },
    opts
  );
  return { authorizationUrl: data.authorization_url, reference: data.reference };
}

export interface VerifiedTransaction {
  status: "success" | "failed" | "abandoned" | "pending" | string;
  amount: number;
  currency: string;
  reference: string;
  channel?: string;
}

export async function verifyTransaction(reference: string, opts: ClientOptions): Promise<VerifiedTransaction> {
  const data = await call<{ status: string; amount: number; currency: string; reference: string; channel?: string }>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
    { method: "GET" },
    opts
  );
  return {
    status: data.status,
    amount: fromMinorUnits(data.amount),
    currency: data.currency,
    reference: data.reference,
    ...(data.channel ? { channel: data.channel } : {}),
  };
}
