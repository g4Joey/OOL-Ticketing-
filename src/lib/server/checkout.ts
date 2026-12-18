import { checkoutRequestSchema, firstError } from "@/lib/domain/validation";
import { verifyPaystackSignature, type VerifiedTransaction } from "@/lib/domain/paystack";

/**
 * Checkout orchestration, independent of Next.js/Supabase so it can be unit
 * tested. Invariants:
 *  - the browser never supplies prices; `create_order` prices from the DB
 *  - an order is only fulfilled after Paystack's verify API confirms the
 *    charge in GHS; the amount charged is passed to the DB, which rejects
 *    underpayment
 *  - fulfilment is idempotent (redirect verifier and webhook may both run)
 */

type RpcResult = { data: unknown; error: { message: string } | null };

export interface CheckoutDeps {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<RpcResult>;
  initialize: (input: {
    email: string;
    amount: number;
    reference: string;
    callbackUrl: string;
    metadata?: Record<string, unknown>;
  }) => Promise<{ authorizationUrl: string; reference: string }>;
  verify: (reference: string) => Promise<VerifiedTransaction>;
  makeReference: () => string;
  siteUrl: string;
}

interface OrderRowLite {
  id: string;
  reference: string;
  total: number | string;
  status: string;
}

export type StartResult =
  | { ok: true; authorizationUrl: string; reference: string }
  | { ok: false; status: number; error: string };

const DB_ERRORS: Array<[RegExp, string]> = [
  [/^sold_out/, "Sorry — one of your tiers just sold out. Please adjust your selection."],
  [/^event_unavailable/, "This event is no longer on sale."],
  [/^event_started/, "This event has already started, so sales are closed."],
  [/^listing_unavailable/, "This resale ticket is no longer available."],
  [/^listing_reserved/, "Someone is checking out this ticket right now. Try again in a few minutes."],
  [/^own_listing/, "You can't buy your own listing."],
  [/^(empty_cart|invalid_quantity)/, "Please select between 1 and 10 tickets per tier."],
];

function friendlyDbError(message: string): string | null {
  for (const [re, text] of DB_ERRORS) if (re.test(message)) return text;
  return null;
}

export async function startCheckout(
  body: unknown,
  user: { id: string; email: string },
  deps: CheckoutDeps
): Promise<StartResult> {
  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) return { ok: false, status: 400, error: firstError(parsed.error) };
  const req = parsed.data;

  const reference = deps.makeReference();
  const { data, error } = await deps.rpc("create_order", {
    p_user_id: user.id,
    p_reference: reference,
    p_email: req.email,
    p_phone: req.phone,
    p_event_id: req.kind === "primary" ? req.eventId : null,
    p_items: req.kind === "primary" ? Object.entries(req.cart).map(([tier_id, quantity]) => ({ tier_id, quantity })) : [],
    p_listing_id: req.kind === "resale" ? req.listingId : null,
  });
  if (error || !data) {
    const friendly = error ? friendlyDbError(error.message) : null;
    if (!friendly) console.error("[checkout] create_order failed", error?.message);
    return { ok: false, status: friendly ? 409 : 500, error: friendly ?? "We couldn't start checkout. Please try again." };
  }
  const order = data as OrderRowLite;

  try {
    const init = await deps.initialize({
      email: req.email,
      amount: Number(order.total),
      reference: order.reference,
      callbackUrl: `${deps.siteUrl}/checkout/verify`,
      metadata: { order_id: order.id, user_id: user.id },
    });
    return { ok: true, authorizationUrl: init.authorizationUrl, reference: order.reference };
  } catch (e) {
    console.error("[checkout] paystack initialize failed", e instanceof Error ? e.message : e);
    await deps.rpc("fail_order", { p_reference: order.reference });
    return { ok: false, status: 502, error: "Our payment provider is unavailable right now. You have not been charged." };
  }
}

const REFERENCE_RE = /^VP-\d{8}-[A-Z0-9]{10}$/;

export type CompleteResult = {
  status: "paid" | "failed" | "pending" | "needs_refund" | "invalid" | "error";
  orderId?: string;
};

export async function completeCheckout(reference: string, deps: Pick<CheckoutDeps, "rpc" | "verify">): Promise<CompleteResult> {
  if (!REFERENCE_RE.test(reference)) return { status: "invalid" };

  let tx: VerifiedTransaction;
  try {
    tx = await deps.verify(reference);
  } catch (e) {
    console.error("[checkout] verify failed", e instanceof Error ? e.message : e);
    return { status: "error" };
  }

  if (tx.status === "success" && tx.currency === "GHS") {
    const { data, error } = await deps.rpc("fulfill_order", {
      p_reference: reference,
      p_amount_paid: tx.amount,
      p_channel: tx.channel ?? null,
    });
    if (error || !data) {
      console.error("[checkout] fulfill_order failed", error?.message);
      return { status: "error" };
    }
    const o = data as OrderRowLite;
    const status = o.status === "paid" || o.status === "needs_refund" ? o.status : "failed";
    return { status, orderId: o.id };
  }

  if (tx.status === "success" || tx.status === "failed" || tx.status === "abandoned" || tx.status === "reversed") {
    const { data } = await deps.rpc("fail_order", { p_reference: reference });
    return { status: "failed", orderId: (data as OrderRowLite | null)?.id };
  }
  return { status: "pending" };
}

/** Returns the HTTP status to answer Paystack with. */
export async function handlePaystackWebhook(
  rawBody: string,
  signature: string | null,
  secret: string,
  deps: Pick<CheckoutDeps, "rpc" | "verify">
): Promise<number> {
  if (!verifyPaystackSignature(rawBody, signature, secret)) return 401;
  let event: { event?: string; data?: { reference?: unknown } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return 400;
  }
  if (event.event !== "charge.success" || typeof event.data?.reference !== "string") return 200;
  // Never trust the webhook payload's amount: re-verify with the API.
  const result = await completeCheckout(event.data.reference, deps);
  return result.status === "error" ? 500 : 200;
}
