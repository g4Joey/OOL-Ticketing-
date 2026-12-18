#!/usr/bin/env node
/**
 * One-off: move accounts from `public.legacy_profiles` (old plaintext-password
 * system) into Supabase Auth, preserving name, phone, role and loyalty points.
 *
 * Old passwords were world-readable and MUST be treated as compromised, so they
 * are not carried over. Each user is emailed a password-reset link instead.
 *
 * Usage (never commit the service role key):
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SITE_URL=https://vibepass-six.vercel.app \
 *     node scripts/migrate-legacy-users.mjs [--dry-run]
 */
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SITE_URL } = process.env;
const dryRun = process.argv.includes("--dry-run");

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SITE_URL) {
  console.error("Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SITE_URL.");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: legacy, error } = await db
  .from("legacy_profiles")
  .select("email, full_name, phone, role, loyalty_points, status");
if (error) throw error;

console.log(`${legacy.length} legacy account(s) found${dryRun ? " (dry run)" : ""}.`);
let migrated = 0;

for (const row of legacy) {
  const email = String(row.email).trim().toLowerCase();
  if (dryRun) {
    console.log(`would migrate ${email} as ${row.role}`);
    continue;
  }

  const { data: created, error: createError } = await db.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: row.full_name, phone: row.phone ?? undefined },
  });
  if (createError) {
    console.warn(`skip ${email}: ${createError.message}`);
    continue;
  }

  // Role is set with the service role only (users can never write it).
  const { error: profileError } = await db
    .from("profiles")
    .update({ role: row.role, loyalty_points: row.loyalty_points ?? 0, status: row.status ?? "member" })
    .eq("id", created.user.id);
  if (profileError) console.warn(`profile ${email}: ${profileError.message}`);

  const { error: resetError } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE_URL}/auth/reset-password`,
  });
  if (resetError) console.warn(`reset email ${email}: ${resetError.message}`);

  migrated++;
  console.log(`migrated ${email} (${row.role})`);
}

console.log(`Done: ${migrated}/${legacy.length} migrated. Drop public.legacy_profiles once confirmed.`);
