import type { Metadata } from "next";
import { PageShell } from "@/components/layout/PageShell";
import { Prose } from "@/components/ui/Prose";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <PageShell width="default">
      <Prose title="Privacy policy" updated="December 2026">
        <p>
          This summary explains what VibePass collects and why. It is written to align with Ghana&apos;s Data Protection Act, 2012 (Act 843). It is a product
          template — have it reviewed by counsel before relying on it.
        </p>
        <h2>What we collect</h2>
        <ul>
          <li>Account details: name, email, phone number, and (for organizers) organisation name.</li>
          <li>Orders and tickets you buy, sell or are issued, including gate check-in times.</li>
          <li>Basic technical data needed to keep the service secure (e.g. IP address on admin actions).</li>
        </ul>
        <h2>What we never collect</h2>
        <p>
          Card numbers, CVVs and Mobile Money PINs. Payments are processed by Paystack on their PCI-DSS certified page; we only receive the payment
          result.
        </p>
        <h2>How we use it</h2>
        <ul>
          <li>To issue and verify your tickets and send receipts.</li>
          <li>To let event organizers see the attendees of their own events.</li>
          <li>To prevent fraud and enforce fair-price resale.</li>
        </ul>
        <h2>On your device</h2>
        <p>
          We store your upcoming tickets and saved events on your device so they work offline. Signing out removes the saved tickets. We don&apos;t use
          advertising trackers.
        </p>
        <h2>Your rights</h2>
        <p>
          You can view and edit your details in your profile, and ask us to export or delete your data by emailing{" "}
          <a href="mailto:privacy@vibepass.app">privacy@vibepass.app</a>.
        </p>
      </Prose>
    </PageShell>
  );
}
