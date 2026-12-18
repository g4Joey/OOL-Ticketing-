import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { listMyListings, listMyTickets } from "@/lib/data/account";
import { PageShell } from "@/components/layout/PageShell";
import { TicketsView } from "@/components/tickets/TicketsView";

export const metadata: Metadata = { title: "My tickets", robots: { index: false } };

export default async function TicketsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/auth/login?redirect=/tickets");
  const [tickets, listings] = await Promise.all([listMyTickets(user.id), listMyListings(user.id)]);
  return (
    <PageShell width="default">
      <TicketsView userId={user.id} holderName={user.fullName} tickets={tickets} listings={listings} />
    </PageShell>
  );
}
