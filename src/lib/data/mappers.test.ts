import { describe, expect, it } from "vitest";
import { mapEventRow, mapTicketRow, mapOrderRow } from "./mappers";

describe("mapEventRow", () => {
  const row = {
    id: "neon",
    title: "Neon Nights",
    description: "desc",
    venue: "Arena",
    venue_address: null,
    city: null,
    date_display: "Fri, Oct 24, 2026 • 8:00 PM",
    starts_at: null,
    doors_open: null,
    category: "music",
    image_url: "https://img/x.png",
    is_selling_fast: null,
    is_verified_seller: true,
    is_external_listing: null,
    organizer_name: null,
    organizer_id: "u1",
    is_published: true,
    ticket_tiers: [
      { id: "b", name: "GA", tier_label: "General", description: null, price: "150.00", currency: "GHS", quantity: 300, available: 145 },
      { id: "a", name: "VIP", tier_label: "VIP", description: "perks", price: "850.00", currency: null, quantity: 50, available: null },
    ],
  };

  it("maps snake_case rows to the app model with safe defaults", () => {
    const e = mapEventRow(row);
    expect(e).toMatchObject({
      id: "neon",
      venueAddress: "",
      city: "Accra",
      doorsOpen: "",
      isSellingFast: false,
      isExternalListing: false,
      organizerId: "u1",
      isPublished: true,
    });
  });

  it("derives startsAt from the display date when the column is empty", () => {
    expect(mapEventRow(row).startsAt).toBe("2026-10-24T20:00:00.000Z");
  });

  it("formats the display date from startsAt so weekdays are always correct", () => {
    const e = mapEventRow({ ...row, starts_at: "2026-10-24T20:00:00+00:00" });
    expect(e.date).toBe("Sat, Oct 24, 2026 • 8:00 PM");
  });

  it("numeric strings become numbers; tiers sort by price descending", () => {
    const e = mapEventRow(row);
    expect(e.tiers.map((t) => [t.id, t.price, t.available, t.currency])).toEqual([
      ["a", 850, 50, "GHS"],
      ["b", 150, 145, "GHS"],
    ]);
  });

  it("rejects unknown categories by falling back to festivals", () => {
    expect(mapEventRow({ ...row, category: "rave" }).category).toBe("festivals");
  });
});

describe("mapTicketRow", () => {
  it("maps ticket rows and computes whether they are past", () => {
    const t = mapTicketRow(
      {
        id: "t1",
        event_id: "neon",
        event_title: "Neon",
        date_display: "x",
        venue: "Arena",
        section: "Front Row",
        tier_label: "VIP",
        qr_code_payload: "VP1.x",
        status: "valid",
        starts_at: "2026-01-01T20:00:00Z",
        face_value: "850.00",
        checked_in_at: null,
        transfer_version: 0,
      },
      new Date("2026-06-01T00:00:00Z")
    );
    expect(t).toMatchObject({ id: "t1", tierName: "Front Row", faceValue: 850, isPast: true, status: "valid" });
  });
});

describe("mapOrderRow", () => {
  it("maps totals to numbers", () => {
    const o = mapOrderRow({
      id: "o1",
      reference: "VP-1",
      event_id: "neon",
      event_title: "Neon",
      ticket_type: "1x VIP",
      ticket_count: 1,
      subtotal: "850.00",
      fees: "42.50",
      processing_fee: "2.50",
      total: "895.00",
      status: "paid",
      kind: "primary",
      created_at: "2026-10-01T00:00:00Z",
      paid_at: null,
      receipt_email: "a@b.co",
      payment_method: "card",
    });
    expect(o).toMatchObject({ reference: "VP-1", total: 895, fees: 42.5, status: "paid" });
  });
});
