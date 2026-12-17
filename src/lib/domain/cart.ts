/** Multi-tier cart: a map of tierId -> quantity. Immutable helpers only. */
export type Cart = Readonly<Record<string, number>>;

export const MAX_PER_TIER = 10;
const MAX_TIERS_IN_CART = 20;
const TIER_ID = /^[a-z0-9][a-z0-9_-]{0,99}$/i;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export interface CartTier {
  id: string;
  tierLabel: string;
  name: string;
  price: number;
  available: number;
}

export interface CartLine<T extends CartTier = CartTier> {
  tier: T;
  quantity: number;
  lineTotal: number;
}

function isValidTierId(id: string): boolean {
  return TIER_ID.test(id) && !FORBIDDEN_KEYS.has(id);
}

/** Change a tier's quantity by `delta`, clamped to [0, min(MAX_PER_TIER, available)]. */
export function changeQuantity(cart: Cart, tierId: string, delta: number, available: number): Cart {
  const current = cart[tierId] ?? 0;
  const ceiling = Math.max(0, Math.min(MAX_PER_TIER, Math.floor(available)));
  const next = Math.max(0, Math.min(ceiling, current + delta));
  const copy: Record<string, number> = { ...cart };
  if (next === 0) delete copy[tierId];
  else copy[tierId] = next;
  return copy;
}

export function cartTicketCount(cart: Cart): number {
  return Object.values(cart).reduce((sum, q) => sum + q, 0);
}

export function serializeCart(cart: Cart): string {
  return JSON.stringify(cart);
}

/**
 * Parse an untrusted cart (URL param or storage). Accepts raw JSON or the
 * legacy encodeURIComponent(JSON) format. Never throws.
 */
export function parseCart(raw: string | null | undefined): Cart {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    try {
      parsed = JSON.parse(decodeURIComponent(raw));
    } catch {
      return {};
    }
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};

  const out: Record<string, number> = Object.create(null);
  let count = 0;
  for (const key of Object.keys(parsed)) {
    if (count >= MAX_TIERS_IN_CART) break;
    const value = (parsed as Record<string, unknown>)[key];
    if (!isValidTierId(key)) continue;
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) continue;
    out[key] = Math.min(value, MAX_PER_TIER);
    count++;
  }
  // Return a normal object so equality checks and spreading behave as expected.
  return { ...out };
}

/** Join a cart to its tiers, preserving tier order and dropping unknown ids. */
export function cartLines<T extends CartTier>(cart: Cart, tiers: readonly T[]): CartLine<T>[] {
  return tiers
    .filter((t) => (cart[t.id] ?? 0) > 0)
    .map((tier) => {
      const quantity = cart[tier.id];
      return { tier, quantity, lineTotal: tier.price * quantity };
    });
}

export function summarizeCart(lines: readonly CartLine[]): string {
  return lines.map((l) => `${l.quantity}x ${l.tier.tierLabel}`).join(", ");
}
