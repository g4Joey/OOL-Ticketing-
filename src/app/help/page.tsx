import type { Metadata } from "next";
import { PageShell } from "@/components/layout/PageShell";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Help & FAQ", description: "Answers about buying, using, transferring and reselling VibePass tickets." };

const FAQ = [
  {
    q: "How do I pay?",
    a: "Checkout runs on Paystack. You can pay with MTN MoMo, Telecel Cash, AT Money, Visa/Mastercard/Verve, bank transfer or USSD. VibePass never sees your card number or MoMo PIN.",
  },
  {
    q: "Where are my tickets?",
    a: "In My Tickets, right after payment. Open My Tickets once while online and your QR codes are saved on your phone, so they work at the gate even without signal.",
  },
  {
    q: "How do I install the app on my iPhone?",
    a: "Open VibePass in Safari, tap the Share button, then “Add to Home Screen”. It opens full-screen like a regular app and keeps your tickets available offline.",
  },
  {
    q: "What do the fees cover?",
    a: "A 5% service fee plus a ₵2.50 processing fee per order. The full price, fees included, is shown before you pay — no surprises at the last step.",
  },
  {
    q: "Can I resell a ticket?",
    a: "Yes. From My Tickets choose Resell. Prices are capped at face value + 10% to keep things fair. Listings are reviewed, and when your ticket sells the buyer receives a new QR code — your old one stops working.",
  },
  {
    q: "My payment went through but I have no tickets",
    a: "Payments are confirmed by Paystack, usually within seconds. If the event sold out while you were paying, you'll be refunded in full automatically. Still stuck? Contact support with your order reference (VP-…).",
  },
  {
    q: "Is my ticket safe from screenshots?",
    a: "Each QR code carries a cryptographic signature and can be scanned once. Resold tickets get a new code, so old screenshots are rejected at the gate.",
  },
  {
    q: "I want to sell tickets for my event",
    a: "Create an organizer account. You can draft events and ticket tiers right away; our team reviews and publishes them, and you scan tickets at the gate with the built-in check-in tool.",
  },
];

export default function HelpPage() {
  return (
    <PageShell width="default">
      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <h1 className="font-display text-3xl font-bold">Help & FAQ</h1>
        <p className="mt-2 text-on-surface-variant">Quick answers about tickets, payments and resale.</p>
        <div className="mt-6 divide-y divide-outline-variant/60 rounded-3xl border border-outline-variant/70 bg-surface-container-lowest">
          {FAQ.map((item) => (
            <details key={item.q} className="group px-5">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <Icon name="expand_more" className="text-on-surface-variant transition group-open:rotate-180" />
              </summary>
              <p className="pb-5 text-on-surface-variant">{item.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-8 rounded-3xl bg-surface-container-low p-6">
          <h2 className="font-display text-lg font-bold">Still need help?</h2>
          <p className="mt-1 text-on-surface-variant">
            Email{" "}
            <a href="mailto:support@vibepass.app" className="font-semibold text-primary underline underline-offset-2">
              support@vibepass.app
            </a>{" "}
            with your order reference. We reply within one business day.
          </p>
        </div>
      </div>
    </PageShell>
  );
}
