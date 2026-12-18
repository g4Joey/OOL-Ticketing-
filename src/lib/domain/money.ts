/**
 * Money helpers. All arithmetic that matters (fees, totals, Paystack amounts)
 * is done in integer minor units (pesewas) to avoid binary float drift.
 */

export type CurrencyCode = "GHS" | "USD";

const SYMBOLS: Record<CurrencyCode, string> = { GHS: "₵", USD: "$" };

function symbolFor(currency: string): string {
  return SYMBOLS[currency as CurrencyCode] ?? "₵";
}

const twoDp = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const zeroDp = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function safe(amount: number): number {
  return Number.isFinite(amount) ? amount : 0;
}

/** ₵1,052.50 — use for totals, receipts and line items. */
export function formatCurrency(amount: number, currency: string = "GHS"): string {
  return `${symbolFor(currency)}${twoDp.format(safe(amount))}`;
}

/** ₵850 — compact, whole-unit price tags on cards. */
export function formatPrice(amount: number, currency: string = "GHS"): string {
  return `${symbolFor(currency)}${zeroDp.format(Math.round(safe(amount)))}`;
}

/** Cedis -> pesewas (Paystack expects the smallest currency unit). */
export function toMinorUnits(amount: number): number {
  // toFixed(6) first collapses representation noise such as 0.30000000000000004.
  return Math.round(Number(safe(amount).toFixed(6)) * 100);
}

export function fromMinorUnits(minor: number): number {
  return Math.round(safe(minor)) / 100;
}

export function roundMoney(amount: number): number {
  return fromMinorUnits(toMinorUnits(amount));
}
