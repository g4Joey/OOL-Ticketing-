import { describe, expect, it } from "vitest";
import { filterEvents, lowestPrice, sortEvents, type SearchableEvent } from "./search";

const mk = (over: Partial<SearchableEvent>): SearchableEvent => ({
  id: "x",
  title: "Untitled",
  venue: "Somewhere",
  city: "Accra",
  category: "music",
  startsAt: "2026-10-24T20:00:00Z",
  isSellingFast: false,
  tiers: [{ price: 100 }],
  ...over,
});

const events = [
  mk({ id: "neon", title: "Neon Nights", venue: "Downtown Arena", startsAt: "2026-10-24T20:00:00Z", tiers: [{ price: 850 }, { price: 150 }] }),
  mk({ id: "vipers", title: "City Vipers", venue: "Grand Stadium", category: "sports", city: "Kumasi", startsAt: "2026-11-02T19:00:00Z", tiers: [{ price: 80 }], isSellingFast: true }),
  mk({ id: "glass", title: "Glass Menagerie", venue: "Civic Playhouse", category: "arts", startsAt: "2026-12-15T19:30:00Z", tiers: [{ price: 200 }] }),
  mk({ id: "old", title: "Old Show", startsAt: "2026-01-01T19:00:00Z", tiers: [] }),
];

const now = new Date("2026-10-20T12:00:00Z");

describe("filterEvents", () => {
  it("matches title, venue and city case-insensitively in 'all' mode", () => {
    expect(filterEvents(events, { query: "arena", now }).map((e) => e.id)).toEqual(["neon"]);
    expect(filterEvents(events, { query: "KUMASI", now }).map((e) => e.id)).toEqual(["vipers"]);
  });

  it("restricts to a field in venue/city modes", () => {
    expect(filterEvents(events, { query: "neon", mode: "venue", now })).toEqual([]);
    expect(filterEvents(events, { query: "kumasi", mode: "city", now }).map((e) => e.id)).toEqual(["vipers"]);
  });

  it("filters by category", () => {
    expect(filterEvents(events, { category: "arts", now }).map((e) => e.id)).toEqual(["glass"]);
  });

  it("hides past events by default", () => {
    expect(filterEvents(events, { now }).map((e) => e.id)).not.toContain("old");
    expect(filterEvents(events, { now, includePast: true }).map((e) => e.id)).toContain("old");
  });

  it("supports a 'this week' date window", () => {
    expect(filterEvents(events, { dateRange: "week", now }).map((e) => e.id)).toEqual(["neon"]);
    expect(filterEvents(events, { dateRange: "month", now }).map((e) => e.id)).toEqual(["neon", "vipers"]);
  });

  it("trims whitespace-only queries", () => {
    expect(filterEvents(events, { query: "   ", now })).toHaveLength(3);
  });
});

describe("sortEvents", () => {
  it("sorts by soonest date", () => {
    expect(sortEvents(events, "date").map((e) => e.id)).toEqual(["old", "neon", "vipers", "glass"]);
  });

  it("sorts by lowest price and puts events without tiers last", () => {
    expect(sortEvents(events, "price-asc").map((e) => e.id)).toEqual(["vipers", "neon", "glass", "old"]);
    expect(sortEvents(events, "price-desc").map((e) => e.id)).toEqual(["glass", "neon", "vipers", "old"]);
  });

  it("puts selling-fast events first for 'popular'", () => {
    expect(sortEvents(events, "popular")[0].id).toBe("vipers");
  });

  it("does not mutate the input", () => {
    const copy = [...events];
    sortEvents(events, "price-asc");
    expect(events).toEqual(copy);
  });
});

describe("lowestPrice", () => {
  it("returns null rather than Infinity when there are no tiers", () => {
    expect(lowestPrice({ tiers: [] })).toBeNull();
    expect(lowestPrice({ tiers: [{ price: 850 }, { price: 150 }] })).toBe(150);
  });
});
