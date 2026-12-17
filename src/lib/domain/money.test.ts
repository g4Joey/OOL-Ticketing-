import { describe, expect, it } from "vitest";
import { formatCurrency, formatPrice, roundMoney, toMinorUnits, fromMinorUnits } from "./money";

describe("formatCurrency", () => {
  it("formats cedis with two decimals and the ₵ symbol", () => {
    expect(formatCurrency(150)).toBe("₵150.00");
    expect(formatCurrency(2.5)).toBe("₵2.50");
  });

  it("groups thousands for readability", () => {
    expect(formatCurrency(1052.5)).toBe("₵1,052.50");
    expect(formatCurrency(48250)).toBe("₵48,250.00");
  });

  it("falls back to the $ symbol for USD", () => {
    expect(formatCurrency(10, "USD")).toBe("$10.00");
  });

  it("never renders NaN for bad input", () => {
    expect(formatCurrency(Number.NaN)).toBe("₵0.00");
  });
});

describe("formatPrice", () => {
  it("rounds to whole cedis for compact price tags", () => {
    expect(formatPrice(850)).toBe("₵850");
    expect(formatPrice(374.6)).toBe("₵375");
    expect(formatPrice(1200)).toBe("₵1,200");
  });
});

describe("minor units (pesewas)", () => {
  it("converts to integer pesewas without float drift", () => {
    expect(toMinorUnits(1052.5)).toBe(105250);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30);
    expect(toMinorUnits(19.99)).toBe(1999);
  });

  it("round-trips", () => {
    expect(fromMinorUnits(toMinorUnits(42.42))).toBe(42.42);
  });

  it("roundMoney keeps two decimals", () => {
    expect(roundMoney(1.005 + 0.001)).toBe(1.01);
    expect(roundMoney(42.5)).toBe(42.5);
  });
});
