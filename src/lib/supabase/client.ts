"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";

let browserClient: SupabaseClient | null = null;

/**
 * Browser Supabase client. Sessions live in cookies managed by @supabase/ssr
 * (not localStorage JSON), so the server and proxy can authorise requests.
 * Returns null in demo mode.
 */
export function getSupabaseBrowser(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  browserClient ??= createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey);
  return browserClient;
}
