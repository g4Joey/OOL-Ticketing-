import { describe, expect, it } from "vitest";
import { calculateOrderTotals, PLATFORM_FEE_RATE, PROCESSING_FEE } from "./pricing";

describe("calculateOrderTotals", () => {
  it("matches the legacy checkout maths (5% platform fee + ₵2.50 processing)", () => {
    // Legacy sample order: 1x VIP ₵850 + 1x GA ₵150 => 1000 + 50 + 2.50
    const totals = calculateOrderTotals([
      { unitPrice: 850, quantity: 1 },
      { unitPrice: 150, quantity: 1 },
    ]);
    expect(totals).toEqual({
      ticketCount: 2,
      subtotal: 1000,
      fees: 50,
      processingFee: 2.5,
      total: 1052.5,
    });
    expect(PLATFORM_FEE_RATE).toBe(0.05);
    expect(PROCESSING_FEE).toBe(2.5);
  });

  it("rounds fees to the pesewa", () => {
    const totals = calculateOrderTotals([{ unitPrice: 33.33, quantity: 3 }]);
    expect(totals.subtotal).toBe(99.99);
    expect(totals.fees).toBe(5); // 4.9995 -> 5.00
    expect(totals.total).toBe(107.49);
  });

  it("charges nothing for an empty cart", () => {
    expect(calculateOrderTotals([])).toEqual({
      ticketCount: 0,
      subtotal: 0,
      fees: 0,
      processingFee: 0,
      total: 0,
    });
  });

  it("ignores zero/negative quantities instead of producing refunds", () => {
    const totals = calculateOrderTotals([
      { unitPrice: 100, quantity: -2 },
      { unitPrice: 100, quantity: 0 },
      { unitPrice: 100, quantity: 1 },
    ]);
    expect(totals.ticketCount).toBe(1);
    expect(totals.subtotal).toBe(100);
  });

  it("does not charge platform fees on free tickets but keeps a zero total", () => {
    const totals = calculateOrderTotals([{ unitPrice: 0, quantity: 2 }]);
    expect(totals.total).toBe(0);
    expect(totals.processingFee).toBe(0);
  });
});
