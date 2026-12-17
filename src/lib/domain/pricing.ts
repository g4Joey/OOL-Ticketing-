import { fromMinorUnits, toMinorUnits } from "./money";

/** Platform fee charged on the ticket subtotal. */
export const PLATFORM_FEE_RATE = 0.05;
/** Flat payment-processing fee per paid order (GHS). */
export const PROCESSING_FEE = 2.5;

export interface PricedLine {
  unitPrice: number;
  quantity: number;
}

export interface OrderTotals {
  ticketCount: number;
  subtotal: number;
  fees: number;
  processingFee: number;
  total: number;
}

/**
 * Single source of truth for order maths. Runs in the browser for display and
 * on the server (from DB prices) for the amount actually charged.
 */
export function calculateOrderTotals(lines: readonly PricedLine[]): OrderTotals {
  let ticketCount = 0;
  let subtotalMinor = 0;

  for (const line of lines) {
    const qty = Number.isInteger(line.quantity) && line.quantity > 0 ? line.quantity : 0;
    const price = Number.isFinite(line.unitPrice) && line.unitPrice > 0 ? line.unitPrice : 0;
    ticketCount += qty;
    subtotalMinor += toMinorUnits(price) * qty;
  }

  const feesMinor = Math.round(subtotalMinor * PLATFORM_FEE_RATE);
  const processingMinor = subtotalMinor > 0 ? toMinorUnits(PROCESSING_FEE) : 0;

  return {
    ticketCount,
    subtotal: fromMinorUnits(subtotalMinor),
    fees: fromMinorUnits(feesMinor),
    processingFee: fromMinorUnits(processingMinor),
    total: fromMinorUnits(subtotalMinor + feesMinor + processingMinor),
  };
}
