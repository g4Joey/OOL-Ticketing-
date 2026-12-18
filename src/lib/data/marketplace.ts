import "server-only";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { ResaleListing } from "@/lib/types";
import { mapListingRow, type ListingRow } from "./mappers";

const PUBLIC_SELECT =
  "id, event_id, event_title, event_date, starts_at, venue, tier_label, original_price, asking_price, created_at, seller_display_name";

/** Approved, unreserved listings for upcoming events (via the privacy-safe view). */
export async function listMarketplace(): Promise<ResaleListing[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await getSupabaseServer();
  if (!supabase) return [];
  const { data, error } = await supabase.from("marketplace_listings").select(PUBLIC_SELECT).order("created_at", { ascending: false }).limit(200);
  if (error) {
    console.error("[marketplace] list failed", error.message);
    return [];
  }
  return (data as unknown as ListingRow[]).map(mapListingRow);
}

export async function getMarketplaceListing(id: string): Promise<ResaleListing | null> {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await getSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.from("marketplace_listings").select(PUBLIC_SELECT).eq("id", id).maybeSingle();
  return data ? mapListingRow(data as unknown as ListingRow) : null;
}
