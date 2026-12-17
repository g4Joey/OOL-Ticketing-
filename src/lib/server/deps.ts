import "server-only";
import { createOrderReference, initializeTransaction, verifyTransaction } from "@/lib/domain/paystack";
import { serverEnv } from "@/lib/env.server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { CheckoutDeps } from "./checkout";

/** Wires the checkout service to the service-role client and Paystack. */
export function checkoutDeps(siteUrl: string): CheckoutDeps | null {
  const admin = getSupabaseAdmin();
  if (!admin || !serverEnv.paystackSecretKey) return null;
  const opts = { secretKey: serverEnv.paystackSecretKey };
  return {
    rpc: async (fn, args) => {
      const { data, error } = await admin.rpc(fn, args);
      return { data, error: error ? { message: error.message } : null };
    },
    initialize: (input) => initializeTransaction(input, opts),
    verify: (reference) => verifyTransaction(reference, opts),
    makeReference: () => createOrderReference(),
    siteUrl,
  };
}
