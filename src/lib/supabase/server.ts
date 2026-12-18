import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { mapProfileRow, PROFILE_SELECT, type ProfileRow } from "@/lib/data/profile";
import type { AuthUser } from "@/lib/types";
import { hasAuthCookie } from "./cookies";

/** Request-scoped client acting as the signed-in user (RLS applies). */
export async function getSupabaseServer(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return null;
  const cookieStore = await cookies();
  return createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/**
 * Service-role client — bypasses RLS. Only for trusted server code paths
 * (payment fulfilment, super-admin user creation). Never expose to clients.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured || !serverEnv.supabaseServiceKey) return null;
  return createClient(publicEnv.supabaseUrl, serverEnv.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Verified user + profile, cached per request. getClaims verifies the JWT
 * signature (locally against the project's JWKS when it uses asymmetric keys,
 * otherwise via Supabase Auth); never trust getSession on the server.
 * Anonymous visitors (no auth cookie) skip the network entirely.
 */
export const getSessionUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await getSupabaseServer();
  if (!supabase) return null;
  const cookieStore = await cookies();
  if (!hasAuthCookie(cookieStore.getAll().map((c) => c.name))) return null;
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const email = typeof claims.email === "string" ? claims.email : "";
  const { data: profile } = await supabase.from("profiles").select(PROFILE_SELECT).eq("id", claims.sub).maybeSingle();
  return mapProfileRow(
    (profile as ProfileRow | null) ?? {
      id: claims.sub,
      email,
      full_name: null,
      phone: null,
      avatar_url: null,
      role: "attendee",
      organization_name: null,
      loyalty_points: 0,
      status: "member",
    },
    email
  );
});
