import "server-only";

/** Server-only secrets. Importing this from a client component fails the build. */
export const serverEnv = {
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? "",
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY ?? "",
};

export const isPaymentsConfigured = Boolean(serverEnv.paystackSecretKey && serverEnv.supabaseServiceKey);
