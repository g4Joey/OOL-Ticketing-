import type { Metadata } from "next";
import { listMarketplace } from "@/lib/data/marketplace";
import { PageShell } from "@/components/layout/PageShell";
import { MarketplaceView } from "@/components/marketplace/MarketplaceView";

export const metadata: Metadata = { title: "Fan-to-fan resale", description: "Verified resale tickets, capped at face value + 10%." };

export default async function MarketplacePage() {
  const listings = await listMarketplace();
  return (
    <PageShell>
      <MarketplaceView listings={listings} />
    </PageShell>
  );
}
