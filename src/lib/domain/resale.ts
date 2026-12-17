import { formatCurrency, fromMinorUnits, toMinorUnits } from "./money";

/** Fan-to-fan resale may not exceed face value + 10% (anti-scalping). */
export const RESALE_MAX_MARKUP = 0.1;

export function maxResalePrice(faceValue: number): number {
  return fromMinorUnits(Math.floor(toMinorUnits(faceValue) * (1 + RESALE_MAX_MARKUP)));
}

export type PriceCheck = { ok: true } | { ok: false; error: string };

export function validateAskingPrice(asking: number, faceValue: number): PriceCheck {
  if (!Number.isFinite(asking) || asking <= 0) {
    return { ok: false, error: "Enter a price greater than zero." };
  }
  const cap = maxResalePrice(faceValue);
  if (toMinorUnits(asking) > toMinorUnits(cap)) {
    return { ok: false, error: `Resale price can't exceed ${formatCurrency(cap)} (face value + 10%).` };
  }
  return { ok: true };
}
