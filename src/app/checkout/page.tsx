import type { Metadata } from "next";
import Link from "next/link";
import { getEvent } from "@/lib/data/events";
import { getMarketplaceListing } from "@/lib/data/marketplace";
import { getSessionUser } from "@/lib/supabase/server";
import { cartLines, parseCart } from "@/lib/domain/cart";
import { PageShell } from "@/components/layout/PageShell";
import { CheckoutForm, type CheckoutSummary } from "@/components/checkout/CheckoutForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

type SP = Promise<{ event?: string; eventId?: string; cart?: string; listing?: string; error?: string }>;

const ERRORS: Record<string, string> = {
  failed: "Your payment didn't go through and you have not been charged. Please try again.",
  pending: "Your payment is still processing. We'll email your tickets as soon as it's confirmed.",
  unavailable: "Payments are temporarily unavailable. Please try again shortly.",
  error: "We couldn't confirm your payment. If you were charged, your tickets will appear in My Tickets within a few minutes.",
};

export default async function CheckoutPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const user = await getSessionUser();
  const error = sp.error ? ERRORS[sp.error] ?? ERRORS.error : null;

  let summary: CheckoutSummary | null = null;
  if (sp.listing) {
    const listing = await getMarketplaceListing(sp.listing);
    if (listing) {
      summary = {
        kind: "resale",
        listingId: listing.id,
        eventTitle: listing.eventTitle,
        eventDate: listing.eventDate,
        venue: listing.venue,
        lines: [{ label: `${listing.tierLabel} (resale)`, unitPrice: listing.askingPrice, quantity: 1 }],
      };
    }
  } else {
    const eventId = sp.event ?? sp.eventId;
    const event = eventId ? await getEvent(eventId) : null;
    const cart = parseCart(sp.cart);
    const lines = event ? cartLines(cart, event.tiers) : [];
    if (event && lines.length > 0) {
      summary = {
        kind: "primary",
        eventId: event.id,
        cart: Object.fromEntries(lines.map((l) => [l.tier.id, l.quantity])),
        eventTitle: event.title,
        eventDate: event.date,
        venue: event.venue,
        imageUrl: event.imageUrl,
        lines: lines.map((l) => ({ label: `${l.tier.tierLabel} · ${l.tier.name}`, unitPrice: l.tier.price, quantity: l.quantity })),
      };
    }
  }

  return (
    <PageShell variant="task" title="Checkout" hideBottomNav width="narrow">
      <div className="px-4 py-6">
        {summary ? (
          <CheckoutForm summary={summary} defaultEmail={user?.email ?? ""} defaultPhone={user?.phone ?? ""} initialError={error} />
        ) : (
          <EmptyState
            icon={error ? "error" : "shopping_cart"}
            title={error ? "Payment not completed" : "Your selection has expired"}
            action={
              <Link href="/" className={buttonClass("primary")}>
                Browse events
              </Link>
            }
          >
            {error ?? "Pick your tickets again from the event page to continue."}
          </EmptyState>
        )}
      </div>
    </PageShell>
  );
}
