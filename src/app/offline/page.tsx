import type { Metadata } from "next";
import { PageShell } from "@/components/layout/PageShell";
import { OfflineTickets } from "@/components/offline/OfflineTickets";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

/** Precached by the service worker; shown when a navigation fails offline. */
export default function OfflinePage() {
  return (
    <PageShell width="narrow">
      <OfflineTickets />
    </PageShell>
  );
}
