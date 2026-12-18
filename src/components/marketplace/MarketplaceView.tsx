"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { ResaleListing } from "@/lib/types";
import { useAuth } from "@/lib/auth-context";
import { formatCurrency } from "@/lib/domain/money";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { buttonClass, cardClass } from "@/lib/ui";

export function MarketplaceView({ listings }: { listings: ResaleListing[] }) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? listings.filter((l) => `${l.eventTitle} ${l.venue} ${l.tierLabel}`.toLowerCase().includes(q)) : listings;
  }, [listings, query]);

  const buy = (l: ResaleListing) => {
    const url = `/checkout?listing=${l.id}`;
    router.push(isAuthenticated ? url : `/auth/login?redirect=${encodeURIComponent(url)}&reason=checkout`);
  };

  return (
    <div className="px-4 py-6 md:px-6">
      <section className="mb-6 overflow-hidden rounded-[2rem] bg-(image:--gradient-brand) p-6 text-on-primary md:p-8" aria-labelledby="mk-title">
        <h1 id="mk-title" className="font-display text-2xl font-bold md:text-3xl">
          Fan-to-fan resale
        </h1>
        <p className="mt-1 max-w-xl text-white/85">Sold out? Buy verified tickets from other fans. Prices are capped at face value + 10%, and every ticket is reissued with a new QR code when you buy.</p>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm">
          {[
            ["verified_user", "Verified tickets"],
            ["price_check", "Price-capped"],
            ["autorenew", "Fresh QR on transfer"],
          ].map(([icon, text]) => (
            <li key={text} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
              <Icon name={icon} size={18} /> {text}
            </li>
          ))}
        </ul>
      </section>

      <div className="relative mb-5">
        <label htmlFor="mk-search" className="sr-only">
          Search resale tickets
        </label>
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
        <input
          id="mk-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by event or venue"
          className="h-12 w-full rounded-2xl border border-outline-variant bg-surface-container-lowest pl-12 pr-4 text-base focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
        />
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon="storefront"
          title={listings.length === 0 ? "No resale tickets right now" : "No matches"}
          action={
            <Link href="/tickets" className={buttonClass("secondary")}>
              Sell a ticket
            </Link>
          }
        >
          {listings.length === 0 ? "Check back closer to the event — fans list tickets when plans change." : "Try a different search."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((l) => {
            const markup = l.originalPrice > 0 ? Math.round(((l.askingPrice - l.originalPrice) / l.originalPrice) * 100) : 0;
            return (
              <li key={l.id} className={`${cardClass} flex flex-col p-5`}>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">{l.tierLabel}</p>
                <h2 className="mt-1 font-display text-base font-bold leading-snug">
                  {l.eventId ? (
                    <Link href={`/events/${l.eventId}`} className="hover:underline">
                      {l.eventTitle}
                    </Link>
                  ) : (
                    l.eventTitle
                  )}
                </h2>
                <p className="text-sm text-on-surface-variant">{l.eventDate}</p>
                <p className="text-sm text-on-surface-variant">{l.venue}</p>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="font-display text-2xl font-bold">{formatCurrency(l.askingPrice)}</p>
                    <p className="text-sm text-on-surface-variant">
                      Face value {formatCurrency(l.originalPrice)}
                      {markup !== 0 && <span className={markup < 0 ? " text-primary" : ""}> ({markup > 0 ? "+" : ""}{markup}%)</span>}
                    </p>
                  </div>
                  <button type="button" onClick={() => buy(l)} className={buttonClass("primary", "md")}>
                    Buy
                  </button>
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <Icon name="person" size={14} /> Sold by {l.sellerName}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
