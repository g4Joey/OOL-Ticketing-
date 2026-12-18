import { NextResponse, type NextRequest } from "next/server";
import { completeCheckout } from "@/lib/server/checkout";
import { checkoutDeps } from "@/lib/server/deps";
import { siteOrigin } from "@/lib/server/request";

/** Paystack redirects the buyer here after payment (callback_url). */
export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const reference = request.nextUrl.searchParams.get("reference") ?? request.nextUrl.searchParams.get("trxref") ?? "";
  const deps = checkoutDeps(origin);
  if (!deps) return NextResponse.redirect(new URL("/checkout?error=unavailable", origin));

  const result = await completeCheckout(reference, deps);
  if ((result.status === "paid" || result.status === "needs_refund") && result.orderId) {
    return NextResponse.redirect(new URL(`/confirmation/${result.orderId}`, origin));
  }
  if (result.status === "pending" && result.orderId) {
    return NextResponse.redirect(new URL(`/confirmation/${result.orderId}`, origin));
  }
  const reason = result.status === "pending" ? "pending" : result.status === "failed" ? "failed" : "error";
  return NextResponse.redirect(new URL(`/checkout?error=${reason}`, origin));
}
