"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { EventItem } from "@/lib/types";
import { filterEvents, sortEvents, type DateRange, type SearchMode, type SortKey } from "@/lib/domain/search";
import { CATEGORY_META } from "@/lib/categories";
import { EVENT_CATEGORIES } from "@/lib/domain/validation";
import { useNow } from "@/hooks/useNow";
import { EventCard } from "@/components/ui/EventCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";

const selectCls =
  "min-h-11 w-full appearance-none rounded-2xl border border-outline-variant bg-surface-container-lowest bg-[length:20px] bg-[right_0.75rem_center] bg-no-repeat pl-4 pr-10 text-sm font-medium text-on-surface focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15";
const chevron = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%233a4a44'%3E%3Cpath d='M7 10l5 5 5-5z'/%3E%3C/svg%3E")`;

export function SearchView({ events, initialQuery, initialCategory }: { events: EventItem[]; initialQuery: string; initialCategory: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [mode, setMode] = useState<SearchMode>("all");
  const [category, setCategory] = useState(initialCategory);
  const [dateRange, setDateRange] = useState<DateRange>("any");
  const [sort, setSort] = useState<SortKey>("date");
  const [includePast, setIncludePast] = useState(false);
  const now = useNow();
  const ids = { q: useId(), mode: useId(), cat: useId(), date: useId(), sort: useId(), past: useId() };

  // Keep the URL shareable without adding history entries on every keystroke.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    if (category !== "all") url.searchParams.set("category", category);
    else url.searchParams.delete("category");
    window.history.replaceState(null, "", url);
  }, [query, category]);

  const results = useMemo(() => {
    const filtered = filterEvents(events, { query, mode, category, dateRange, includePast: includePast || !now, now: now ?? undefined });
    return sortEvents(filtered, sort);
  }, [events, query, mode, category, dateRange, includePast, sort, now]);

  const reset = () => {
    setQuery("");
    setMode("all");
    setCategory("all");
    setDateRange("any");
    setSort("date");
    setIncludePast(false);
  };

  return (
    <div className="px-4 py-6 md:px-6">
      <h1 className="mb-4 font-display text-2xl font-bold md:text-3xl">Search</h1>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="space-y-3">
        <div className="relative">
          <label htmlFor={ids.q} className="sr-only">
            Search
          </label>
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input
            id={ids.q}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === "venue" ? "Venue name" : mode === "city" ? "City" : "Events, artists, venues or cities"}
            enterKeyHint="search"
            autoComplete="off"
            className="h-14 w-full rounded-2xl border border-outline-variant bg-surface-container-lowest pl-12 pr-4 text-base shadow-(--shadow-card) focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(
            [
              [ids.mode, "Search in", mode, (v: string) => setMode(v as SearchMode), [["all", "Everything"], ["venue", "Venues"], ["city", "Cities"]]],
              [ids.cat, "Category", category, setCategory, [["all", "All categories"], ...EVENT_CATEGORIES.map((c) => [c, CATEGORY_META[c].label])]],
              [ids.date, "When", dateRange, (v: string) => setDateRange(v as DateRange), [["any", "Any time"], ["week", "Next 7 days"], ["month", "Next 30 days"]]],
              [ids.sort, "Sort by", sort, (v: string) => setSort(v as SortKey), [["date", "Soonest"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["popular", "Selling fast"]]],
            ] as const
          ).map(([id, label, value, onChange, options]) => (
            <div key={id}>
              <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                {label}
              </label>
              <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectCls} style={{ backgroundImage: chevron }}>
                {options.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <label htmlFor={ids.past} className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input id={ids.past} type="checkbox" checked={includePast} onChange={(e) => setIncludePast(e.target.checked)} className="size-5 accent-primary" />
          Include past events
        </label>
      </form>

      <p className="mb-4 mt-2 text-sm text-on-surface-variant" role="status" aria-live="polite">
        {results.length} {results.length === 1 ? "result" : "results"}
      </p>

      {results.length === 0 ? (
        <EmptyState icon="search_off" title="Nothing found" action={<button type="button" onClick={reset} className={buttonClass("secondary")}>Reset filters</button>}>
          Try fewer words, another city, or a wider date range.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      )}
    </div>
  );
}
