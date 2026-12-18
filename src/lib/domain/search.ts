import { isPastEvent } from "./event-dates";

export type SearchMode = "all" | "venue" | "city";
export type DateRange = "any" | "week" | "month";
export type SortKey = "date" | "price-asc" | "price-desc" | "popular";

export interface SearchableEvent {
  id: string;
  title: string;
  venue: string;
  city: string;
  category: string;
  /** ISO timestamp, or null when unknown. */
  startsAt: string | null;
  isSellingFast: boolean;
  tiers: readonly { price: number }[];
}

export interface EventFilter {
  query?: string;
  mode?: SearchMode;
  category?: string;
  dateRange?: DateRange;
  includePast?: boolean;
  now?: Date;
}

const DAY_MS = 86_400_000;

function startOf(e: Pick<SearchableEvent, "startsAt">): Date | null {
  if (!e.startsAt) return null;
  const d = new Date(e.startsAt);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function lowestPrice(e: { tiers: readonly { price: number }[] }): number | null {
  if (e.tiers.length === 0) return null;
  return Math.min(...e.tiers.map((t) => t.price));
}

export function filterEvents<T extends SearchableEvent>(events: readonly T[], f: EventFilter = {}): T[] {
  const now = f.now ?? new Date();
  const q = (f.query ?? "").trim().toLowerCase();
  const mode = f.mode ?? "all";
  const windowMs = f.dateRange === "week" ? 7 * DAY_MS : f.dateRange === "month" ? 30 * DAY_MS : null;

  return events.filter((e) => {
    const start = startOf(e);
    if (!f.includePast && isPastEvent(start, now)) return false;
    if (f.category && f.category !== "all" && e.category !== f.category) return false;
    if (windowMs !== null) {
      if (!start) return false;
      const delta = start.getTime() - now.getTime();
      if (delta > windowMs) return false;
    }
    if (!q) return true;
    const fields = mode === "venue" ? [e.venue] : mode === "city" ? [e.city] : [e.title, e.venue, e.city];
    return fields.some((v) => v.toLowerCase().includes(q));
  });
}

export function sortEvents<T extends SearchableEvent>(events: readonly T[], by: SortKey): T[] {
  const copy = [...events];
  const time = (e: T) => startOf(e)?.getTime() ?? Number.POSITIVE_INFINITY;
  switch (by) {
    case "date":
      return copy.sort((a, b) => time(a) - time(b));
    case "price-asc":
    case "price-desc": {
      const dir = by === "price-asc" ? 1 : -1;
      return copy.sort((a, b) => {
        const pa = lowestPrice(a);
        const pb = lowestPrice(b);
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return (pa - pb) * dir;
      });
    }
    case "popular":
      return copy.sort((a, b) => Number(b.isSellingFast) - Number(a.isSellingFast) || time(a) - time(b));
  }
}
