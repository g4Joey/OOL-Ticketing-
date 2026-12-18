import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser, getSupabaseServer } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/domain/roles";
import { mapListingRow, type ListingRow } from "@/lib/data/mappers";
import { ResaleReview } from "@/components/admin/ResaleReview";

export const metadata: Metadata = { title: "Resale review" };

export default async function ResaleReviewPage() {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) redirect("/admin");
  const supabase = await getSupabaseServer();
  const { data } = supabase
    ? await supabase
        .from("resale_listings")
        .select("id, ticket_id, event_id, event_title, event_date, venue, tier_label, original_price, asking_price, status, seller_name, seller_email, admin_notes, created_at")
        .order("created_at", { ascending: false })
        .limit(200)
    : { data: [] };
  const listings = ((data ?? []) as unknown as ListingRow[]).map(mapListingRow);
  return (
    <>
      <h1 className="font-display text-2xl font-bold md:text-3xl">Resale review</h1>
      <p className="mb-6 mt-1 text-on-surface-variant">Approve fair listings. Prices are already capped at face value + 10% by the database.</p>
      <ResaleReview listings={listings} />
    </>
  );
}
