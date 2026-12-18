import { describe, expect, it } from "vitest";
import {
  MAX_PER_TIER,
  changeQuantity,
  cartLines,
  cartTicketCount,
  parseCart,
  serializeCart,
  summarizeCart,
} from "./cart";

const tiers = [
  { id: "neon-vip", tierLabel: "VIP Pass", name: "Front Row", price: 850, available: 3 },
  { id: "neon-ga", tierLabel: "General", name: "GA", price: 150, available: 145 },
];

describe("changeQuantity", () => {
  it("increments and decrements independently per tier", () => {
    let cart = changeQuantity({}, "neon-vip", 1, 3);
    cart = changeQuantity(cart, "neon-ga", 2, 145);
    expect(cart).toEqual({ "neon-vip": 1, "neon-ga": 2 });
  });

  it("removes a tier when it reaches zero", () => {
    expect(changeQuantity({ "neon-vip": 1 }, "neon-vip", -1, 3)).toEqual({});
  });

  it("clamps to remaining inventory", () => {
    expect(changeQuantity({ "neon-vip": 3 }, "neon-vip", 1, 3)).toEqual({ "neon-vip": 3 });
  });

  it(`clamps to ${MAX_PER_TIER} per tier per order`, () => {
    expect(changeQuantity({ x: MAX_PER_TIER }, "x", 1, 999)).toEqual({ x: MAX_PER_TIER });
  });

  it("never goes negative", () => {
    expect(changeQuantity({}, "x", -5, 10)).toEqual({});
  });

  it("does not mutate the input", () => {
    const cart = { x: 1 };
    changeQuantity(cart, "x", 1, 10);
    expect(cart).toEqual({ x: 1 });
  });
});

describe("parseCart", () => {
  it("round-trips through serializeCart", () => {
    const cart = { "neon-vip": 1, "neon-ga": 2 };
    expect(parseCart(serializeCart(cart))).toEqual(cart);
  });

  it("accepts legacy encodeURIComponent(JSON) payloads", () => {
    expect(parseCart(encodeURIComponent(JSON.stringify({ "neon-ga": 2 })))).toEqual({ "neon-ga": 2 });
  });

  it("returns an empty cart for garbage", () => {
    expect(parseCart(null)).toEqual({});
    expect(parseCart("not json")).toEqual({});
    expect(parseCart("[1,2]")).toEqual({});
    expect(parseCart('"str"')).toEqual({});
  });

  it("drops invalid quantities and ids", () => {
    const raw = JSON.stringify({
      ok: 2,
      neg: -1,
      frac: 1.5,
      big: 1000,
      str: "2",
      "bad id!": 1,
    });
    expect(parseCart(raw)).toEqual({ ok: 2, big: MAX_PER_TIER });
  });

  it("is immune to prototype pollution keys", () => {
    const cart = parseCart('{"__proto__": 1, "constructor": 2, "ok": 1}');
    expect(cart).toEqual({ ok: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("cart lines and summaries", () => {
  it("joins the cart against tiers and ignores unknown tiers", () => {
    const lines = cartLines({ "neon-vip": 1, "neon-ga": 2, ghost: 4 }, tiers);
    expect(lines.map((l) => [l.tier.id, l.quantity, l.lineTotal])).toEqual([
      ["neon-vip", 1, 850],
      ["neon-ga", 2, 300],
    ]);
  });

  it("summarises lines in tier order", () => {
    expect(summarizeCart(cartLines({ "neon-ga": 2, "neon-vip": 1 }, tiers))).toBe("1x VIP Pass, 2x General");
  });

  it("counts tickets", () => {
    expect(cartTicketCount({ a: 2, b: 3 })).toBe(5);
  });
});
