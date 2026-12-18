"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { EventItem } from "@/lib/types";
import { filterEvents, sortEvents } from "@/lib/domain/search";
import { CATEGORY_META } from "@/lib/categories";
import { EVENT_CATEGORIES } from "@/lib/domain/validation";
import { HERO_IMAGE } from "@/lib/brand";
import { useFavorites } from "@/hooks/useFavorites";
import { useNow } from "@/hooks/useNow";
import { CategoryChip } from "@/components/ui/CategoryChip";
import { EventCard } from "@/components/ui/EventCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";

export function ExploreView({ events, notice }: { events: EventItem[]; notice: "denied" | "demo" | null }) {
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const now = useNow();
  const { favorites } = useFavorites();

  const visible = useMemo(() => {
    const filtered = filterEvents(events, { query, category, now: now ?? undefined, includePast: !now });
    return sortEvents(filtered, "date");
  }, [events, query, category, now]);

  const saved = useMemo(() => events.filter((e) => favorites.includes(e.id)), [events, favorites]);
  const heading = category === "all" ? "Upcoming events" : `${CATEGORY_META[category as keyof typeof CATEGORY_META].label} events`;

  return (
    <>
      {notice && (
        <div
          role="status"
          className={`mx-4 mt-4 flex items-start gap-2 rounded-2xl px-4 py-3 text-sm md:mx-6 ${
            notice === "denied" ? "bg-error-container text-on-error-container" : "bg-warning-container text-on-warning-container"
          }`}
        >
          <Icon name={notice === "denied" ? "block" : "science"} />
          {notice === "denied"
            ? "You don't have access to that page."
            : "Demo mode: showing sample events. Accounts and payments are disabled until Supabase and Paystack are configured."}
        </div>
      )}

      <section className="relative mx-0 mt-0 overflow-hidden md:mx-6 md:mt-6 md:rounded-[2rem]" aria-labelledby="hero-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 size-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 bg-(image:--gradient-scrim)" aria-hidden="true" />
        <div className="absolute inset-0 bg-(image:--gradient-glow) mix-blend-screen" aria-hidden="true" />
        <div className="relative flex min-h-[22rem] flex-col justify-end gap-4 px-5 pb-6 pt-24 md:min-h-[26rem] md:px-10 md:pb-10">
          <p className="flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur">
            <Icon name="verified" size={16} filled className="text-primary-container" /> Official, verified tickets
          </p>
          <h1 id="hero-title" className="max-w-xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white md:text-6xl">
            Your next night out,{" "}
            <span className="bg-(image:--gradient-accent) bg-clip-text text-transparent">sorted.</span>
          </h1>
          <form role="search" onSubmit={(e) => e.preventDefault()} className="relative max-w-xl">
            <label htmlFor="explore-search" className="sr-only">
              Search events, venues or cities
            </label>
            <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input
              id="explore-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search events, venues or cities"
              enterKeyHint="search"
              autoComplete="off"
              className="h-14 w-full rounded-2xl border-0 bg-surface-container-lowest pl-12 pr-4 text-base text-on-surface shadow-(--shadow-lift) placeholder:text-on-surface-variant focus:outline-none focus:ring-4 focus:ring-primary-container/60"
            />
          </form>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/90">
            <li className="flex items-center gap-1.5">
              <Icon name="smartphone" size={18} /> MoMo & card
            </li>
            <li className="flex items-center gap-1.5">
              <Icon name="qr_code_2" size={18} /> Tickets work offline
            </li>
            <li className="flex items-center gap-1.5">
              <Icon name="sync_alt" size={18} /> Fair-price resale
            </li>
          </ul>
        </div>
      </section>

      <div className="px-4 md:px-6">
        <div className="-mx-4 mt-5 flex snap-x gap-2 overflow-x-auto px-4 pb-1 hide-scrollbar md:mx-0 md:px-0" role="group" aria-label="Filter by category">
          <CategoryChip label="All" icon="apps" isActive={category === "all"} onClick={() => setCategory("all")} />
          {EVENT_CATEGORIES.map((c) => (
            <CategoryChip key={c} label={CATEGORY_META[c].label} icon={CATEGORY_META[c].icon} isActive={category === c} onClick={() => setCategory(c)} />
          ))}
        </div>

        {saved.length > 0 && category === "all" && !query && (
          <section className="mt-8" aria-labelledby="saved-title">
            <h2 id="saved-title" className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
              <Icon name="favorite" filled className="text-error" /> Saved for later
            </h2>
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 hide-scrollbar md:mx-0 md:px-0">
              {saved.map((e) => (
                <div key={e.id} className="w-64 shrink-0 snap-start">
                  <EventCard event={e} />
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mt-8" aria-labelledby="list-title">
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 id="list-title" className="font-display text-xl font-bold md:text-2xl">
              {heading}
            </h2>
            <p className="text-sm text-on-surface-variant" aria-live="polite">
              {visible.length} {visible.length === 1 ? "event" : "events"}
            </p>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              icon="event_busy"
              title="No events match"
              action={
                <button
                  type="button"
                  className={buttonClass("secondary")}
                  onClick={() => {
                    setCategory("all");
                    setQuery("");
                  }}
                >
                  Clear filters
                </button>
              }
            >
              Try a different keyword or category, or{" "}
              <Link href="/search" className="font-semibold text-primary underline underline-offset-2">
                use advanced search
              </Link>
              .
            </EmptyState>
          ) : (
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visible.map((e, i) => (
                <EventCard key={e.id} event={e} priority={i < 2} />
              ))}
            </div>
          )}
        </section>

        <section className="mt-10 overflow-hidden rounded-[2rem] bg-(image:--gradient-brand) p-6 text-on-primary md:p-10" aria-labelledby="org-title">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="org-title" className="font-display text-2xl font-bold">
                Hosting an event?
              </h2>
              <p className="mt-1 max-w-md text-white/85">Sell tickets with MoMo, scan them at the gate, and get paid out fast.</p>
            </div>
            <Link href="/auth/signup?type=organizer" className={buttonClass("accent", "lg", "w-fit")}>
              Start selling <Icon name="arrow_forward" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
