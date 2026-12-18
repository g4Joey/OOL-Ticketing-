import { describe, expect, it } from "vitest";
import { makeEventId, planTierChanges, toEventRow, toLocalInput } from "./event-writes";

const input = {
  title: "Afro Nation Accra",
  description: "Big show on the beach.",
  venue: "Labadi Beach",
  venueAddress: "La, Accra",
  city: "Accra",
  startsAt: "2027-03-19T20:00",
  doorsOpen: "6:00 PM",
  category: "music" as const,
  imageUrl: "https://img.example/x.jpg",
  isSellingFast: false,
  isExternalListing: false,
  organizerName: "Afro Co",
  tiers: [],
};

describe("toEventRow", () => {
  it("treats datetime-local as Accra time (UTC) and derives the display date", () => {
    const row = toEventRow(input);
    expect(row.starts_at).toBe("2027-03-19T20:00:00.000Z");
    expect(row.date_display).toBe("Fri, Mar 19, 2027 • 8:00 PM");
    expect(row).toMatchObject({ title: "Afro Nation Accra", venue_address: "La, Accra", category: "music", organizer_name: "Afro Co" });
  });

  it("round-trips to a datetime-local value", () => {
    expect(toLocalInput("2027-03-19T20:00:00.000Z")).toBe("2027-03-19T20:00");
    expect(toLocalInput(null)).toBe("");
  });
});

describe("makeEventId", () => {
  it("slugifies safely with a random suffix", () => {
    expect(makeEventId("Afro Nation: Accra 2027!", "x7k2")).toBe("afro-nation-accra-2027-x7k2");
    expect(makeEventId("¡¡¡", "ab12")).toBe("event-ab12");
    expect(makeEventId("a".repeat(200), "ab12").length).toBeLessThanOrEqual(65);
  });
});

describe("planTierChanges", () => {
  const existing = [
    { id: "t-vip", name: "VIP", tierLabel: "VIP", description: "", price: 500, quantity: 50, available: 40 },
    { id: "t-ga", name: "GA", tierLabel: "General", description: "", price: 100, quantity: 300, available: 300 },
  ];

  it("splits into inserts, updates (only changed) and removals", () => {
    const plan = planTierChanges(
      "evt",
      existing,
      [
        { id: "t-vip", name: "VIP", tierLabel: "VIP", description: "", price: 550, quantity: 50 },
        { name: "Early bird", tierLabel: "Early", description: "", price: 80, quantity: 100 },
      ],
      () => "new1"
    );
    expect(plan.update).toEqual([{ id: "t-vip", patch: { price: 550 } }]);
    expect(plan.insert).toEqual([
      { id: "evt-new1", event_id: "evt", name: "Early bird", tier_label: "Early", description: "", price: 80, currency: "GHS", quantity: 100 },
    ]);
    expect(plan.remove).toEqual(["t-ga"]);
  });

  it("refuses to remove tiers that have sales", () => {
    const plan = planTierChanges("evt", existing, [], () => "x");
    expect(plan.blocked).toEqual(["VIP"]);
    expect(plan.remove).toEqual(["t-ga"]);
  });
});
