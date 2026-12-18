"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { TicketTier } from "@/lib/types";
import { useAuth } from "@/lib/auth-context";
import { cartLines, cartTicketCount, changeQuantity, MAX_PER_TIER, serializeCart, type Cart } from "@/lib/domain/cart";
import { calculateOrderTotals } from "@/lib/domain/pricing";
import { formatCurrency, formatPrice } from "@/lib/domain/money";
import { isPastEvent } from "@/lib/domain/event-dates";
import { useNow } from "@/hooks/useNow";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";

interface Props {
  event: { id: string; title: string; startsAt: string | null; tiers: TicketTier[]; isPublished: boolean };
  fromPrice: number | null;
  paymentsEnabled: boolean;
  manageHref: string | null;
}

const LOW_STOCK = 15;

export function TicketSelector({ event, fromPrice, paymentsEnabled, manageHref }: Props) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const now = useNow();
  const [cart, setCart] = useState<Cart>({});

  const lines = useMemo(() => cartLines(cart, event.tiers), [cart, event.tiers]);
  const totals = useMemo(() => calculateOrderTotals(lines.map((l) => ({ unitPrice: l.tier.price, quantity: l.quantity }))), [lines]);
  const count = cartTicketCount(cart);
  const ended = now ? isPastEvent(event.startsAt ? new Date(event.startsAt) : null, now) : false;
  const onSale = event.isPublished && !ended && event.tiers.some((t) => t.available > 0);

  const checkout = () => {
    if (count === 0) return;
    const url = `/checkout?event=${encodeURIComponent(event.id)}&cart=${encodeURIComponent(serializeCart(cart))}`;
    router.push(isAuthenticated ? url : `/auth/login?redirect=${encodeURIComponent(url)}&reason=checkout`);
  };

  return (
    <div className="px-4 pb-40 md:sticky md:top-24 md:px-0 md:pb-6">
      <section className="rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-5 shadow-(--shadow-card)" aria-labelledby="tickets-title">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 id="tickets-title" className="font-display text-lg font-bold">
            Tickets
          </h2>
          {fromPrice !== null && <p className="text-sm text-on-surface-variant">from {formatPrice(fromPrice)}</p>}
        </div>

        {ended && (
          <p className="mb-3 rounded-2xl bg-surface-container px-4 py-3 text-sm text-on-surface-variant">This event has ended. Sales are closed.</p>
        )}
        {!event.isPublished && (
          <p className="mb-3 rounded-2xl bg-warning-container px-4 py-3 text-sm text-on-warning-container">
            This event is a draft. An admin must publish it before tickets go on sale.
          </p>
        )}

        {event.tiers.length === 0 ? (
          <p className="text-sm text-on-surface-variant">Tickets haven&apos;t been released yet. Save this event to come back later.</p>
        ) : (
          <ul className="space-y-3">
            {event.tiers.map((tier) => {
              const qty = cart[tier.id] ?? 0;
              const soldOut = tier.available <= 0;
              return (
                <li
                  key={tier.id}
                  className={`rounded-2xl border p-4 transition ${
                    qty > 0 ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-outline-variant/70"
                  } ${soldOut ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-primary">{tier.tierLabel}</p>
                      <p className="font-semibold text-on-surface">{tier.name}</p>
                      {tier.description && <p className="mt-0.5 text-sm text-on-surface-variant">{tier.description}</p>}
                    </div>
                    <p className="shrink-0 font-display text-lg font-bold">{formatPrice(tier.price, tier.currency)}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className={`text-sm ${soldOut ? "font-semibold text-on-surface" : tier.available <= LOW_STOCK ? "font-semibold text-error" : "text-on-surface-variant"}`}>
                      {soldOut ? "Sold out" : tier.available <= LOW_STOCK ? `Only ${tier.available} left` : "Available"}
                    </p>
                    {!soldOut && onSale && (
                      <QuantityStepper
                        label={tier.name}
                        value={qty}
                        max={Math.min(MAX_PER_TIER, tier.available)}
                        onChange={(next) => setCart((c) => changeQuantity(c, tier.id, next - qty, tier.available))}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {count > 0 && (
          <dl className="mt-4 hidden space-y-1 border-t border-outline-variant/60 pt-4 text-sm md:block">
            <div className="flex justify-between text-on-surface-variant">
              <dt>Subtotal</dt>
              <dd>{formatCurrency(totals.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-on-surface-variant">
              <dt>Service & processing fees</dt>
              <dd>{formatCurrency(totals.fees + totals.processingFee)}</dd>
            </div>
            <div className="flex justify-between pt-1 font-semibold text-on-surface">
              <dt>Total</dt>
              <dd>{formatCurrency(totals.total)}</dd>
            </div>
          </dl>
        )}

        <div className="mt-4 hidden md:block">
          <button type="button" onClick={checkout} disabled={count === 0 || !paymentsEnabled} className={buttonClass("primary", "lg", "w-full")}>
            {count === 0 ? "Select tickets" : `Checkout · ${formatCurrency(totals.total)}`}
          </button>
        </div>
        {!paymentsEnabled && <p className="mt-2 text-center text-sm text-on-surface-variant">Checkout is disabled in demo mode.</p>}
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-on-surface-variant">
          <Icon name="lock" size={14} /> All-in pricing shown before you pay
        </p>

        {manageHref && (
          <Link href={manageHref} className={buttonClass("secondary", "md", "mt-4 w-full")}>
            <Icon name="tune" /> Manage this event
          </Link>
        )}
      </section>

      {/* Mobile sticky purchase bar (thumb zone) */}
      <div className="no-print glass fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant/60 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-on-surface-variant">{count === 0 ? "No tickets selected" : `${count} ticket${count === 1 ? "" : "s"} · incl. fees`}</p>
            <p className="font-display text-xl font-bold">{count === 0 ? (fromPrice !== null ? `From ${formatPrice(fromPrice)}` : "—") : formatCurrency(totals.total)}</p>
          </div>
          {count === 0 ? (
            <button
              type="button"
              onClick={() => document.getElementById("tickets-title")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              disabled={!onSale}
              className={buttonClass("primary", "lg", "shrink-0")}
            >
              {onSale ? "Choose tickets" : "Not on sale"}
            </button>
          ) : (
            <button type="button" onClick={checkout} disabled={!paymentsEnabled} className={buttonClass("primary", "lg", "shrink-0")}>
              Checkout <Icon name="arrow_forward" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
