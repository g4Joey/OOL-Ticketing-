import { serverEnv } from "@/lib/env.server";
import { handlePaystackWebhook } from "@/lib/server/checkout";
import { checkoutDeps } from "@/lib/server/deps";
import { siteOrigin } from "@/lib/server/request";

/**
 * Paystack → server notification. Authenticated by HMAC-SHA512 of the raw
 * body; the charge is then re-verified via the API before fulfilment.
 * Configure in Paystack dashboard: <site>/api/webhooks/paystack
 */
export async function POST(request: Request) {
  const deps = checkoutDeps(siteOrigin(request));
  if (!deps) return new Response(null, { status: 503 });
  const raw = await request.text();
  if (raw.length > 64_000) return new Response(null, { status: 413 });
  const status = await handlePaystackWebhook(raw, request.headers.get("x-paystack-signature"), serverEnv.paystackSecretKey, deps);
  return new Response(null, { status });
}
