import "server-only";
import { getSupabaseServer } from "@/lib/supabase/server";

export interface SalesStats {
  revenue: number;
  ticketsSold: number;
  paidOrders: number;
  byEvent: Record<string, { revenue: number; tickets: number }>;
}

/** Aggregates paid orders visible to the caller (RLS: admins see all, organizers their events). */
export async function getSalesStats(): Promise<SalesStats> {
  const empty: SalesStats = { revenue: 0, ticketsSold: 0, paidOrders: 0, byEvent: {} };
  const supabase = await getSupabaseServer();
  if (!supabase) return empty;
  const { data, error } = await supabase.from("orders").select("event_id, subtotal, ticket_count").eq("status", "paid").limit(10000);
  if (error || !data) return empty;
  for (const o of data as { event_id: string | null; subtotal: string | number; ticket_count: number }[]) {
    const revenue = Number(o.subtotal) || 0;
    empty.revenue += revenue;
    empty.ticketsSold += o.ticket_count;
    empty.paidOrders += 1;
    if (o.event_id) {
      const e = (empty.byEvent[o.event_id] ??= { revenue: 0, tickets: 0 });
      e.revenue += revenue;
      e.tickets += o.ticket_count;
    }
  }
  return empty;
}

export async function countPendingResale(): Promise<number> {
  const supabase = await getSupabaseServer();
  if (!supabase) return 0;
  const { count } = await supabase.from("resale_listings").select("id", { count: "exact", head: true }).eq("status", "pending");
  return count ?? 0;
}
