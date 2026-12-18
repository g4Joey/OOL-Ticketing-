import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { Order, ResaleListing, Ticket } from "@/lib/types";
import { mapListingRow, mapOrderRow, mapTicketRow, ORDER_SELECT, TICKET_SELECT, type ListingRow, type OrderRow, type TicketRow } from "./mappers";

/** Reads scoped to the signed-in user; RLS enforces ownership server-side too. */

export async function listMyTickets(userId: string): Promise<Ticket[]> {
  const supabase = await getSupabaseServer();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("tickets")
    .select(TICKET_SELECT)
    .eq("owner_id", userId)
    .order("starts_at", { ascending: true, nullsFirst: false });
  if (error) {
    console.error("[tickets] list failed", error.message);
    return [];
  }
  const now = new Date();
  return (data as unknown as TicketRow[]).map((t) => mapTicketRow(t, now));
}

export async function listMyOrders(userId: string, limit = 50): Promise<Order[]> {
  const supabase = await getSupabaseServer();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[orders] list failed", error.message);
    return [];
  }
  return (data as unknown as OrderRow[]).map(mapOrderRow);
}

export async function getOrder(id: string): Promise<{ order: Order; tickets: Ticket[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await getSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle();
  if (!data) return null;
  const { data: tickets } = await supabase.from("tickets").select(TICKET_SELECT).eq("order_id", id);
  return { order: mapOrderRow(data as unknown as OrderRow), tickets: ((tickets ?? []) as unknown as TicketRow[]).map((t) => mapTicketRow(t)) };
}

const LISTING_SELECT =
  "id, ticket_id, event_id, event_title, event_date, venue, tier_label, original_price, asking_price, status, seller_name, admin_notes, created_at";

export async function listMyListings(userId: string): Promise<ResaleListing[]> {
  const supabase = await getSupabaseServer();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("resale_listings")
    .select(LISTING_SELECT)
    .eq("seller_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[resale] list mine failed", error.message);
    return [];
  }
  return (data as unknown as ListingRow[]).map(mapListingRow);
}
