import type { Metadata } from "next";
import { PageShell } from "@/components/layout/PageShell";
import { Prose } from "@/components/ui/Prose";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <PageShell width="default">
      <Prose title="Terms of use" updated="December 2026">
        <p>These terms are a product template — have them reviewed by counsel before launch.</p>
        <h2>Tickets</h2>
        <ul>
          <li>A ticket admits one person once. Each QR code is cryptographically signed and becomes invalid after it is scanned or resold.</li>
          <li>Tickets are held for 15 minutes during checkout and released if payment isn&apos;t completed.</li>
          <li>Event details are set by organizers. If an event is cancelled, refunds follow the organizer&apos;s policy and are paid to your original payment method.</li>
        </ul>
        <h2>Prices and fees</h2>
        <p>All prices are in Ghana cedis (GHS). A 5% service fee and ₵2.50 processing fee apply per order and are shown before you pay.</p>
        <h2>Resale</h2>
        <ul>
          <li>Resale is only permitted through VibePass, at no more than face value + 10%.</li>
          <li>Listings are reviewed. Once a resale completes, the buyer receives a new ticket code and the seller&apos;s code is cancelled.</li>
        </ul>
        <h2>Organizers</h2>
        <p>Organizer events are reviewed before publication. Organizers are responsible for the accuracy of their listings and for honouring tickets sold.</p>
        <h2>Acceptable use</h2>
        <p>Don&apos;t attempt to forge tickets, scrape the service, or interfere with its security. We may suspend accounts that do.</p>
      </Prose>
    </PageShell>
  );
}
