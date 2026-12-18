import { formatEventDate } from "@/lib/domain/event-dates";
import type { EventInput } from "@/lib/domain/validation";

/** Pure mapping from admin form input to DB rows (no I/O, unit-tested). */

export function toEventRow(input: Omit<EventInput, "tiers">) {
  // datetime-local has no zone; Accra is UTC+0 year-round, so append Z.
  const start = new Date(`${input.startsAt.length === 16 ? `${input.startsAt}:00` : input.startsAt.replace(/Z$/, "")}Z`);
  return {
    title: input.title,
    description: input.description,
    venue: input.venue,
    venue_address: input.venueAddress || null,
    city: input.city,
    starts_at: start.toISOString(),
    date_display: formatEventDate(start),
    doors_open: input.doorsOpen || "",
    category: input.category,
    image_url: input.imageUrl,
    is_selling_fast: input.isSellingFast,
    is_external_listing: input.isExternalListing,
    organizer_name: input.organizerName || null,
  };
}

export function toLocalInput(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 16) : "";
}

export function makeEventId(title: string, suffix: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return `${slug || "event"}-${suffix}`;
}

export interface ExistingTier {
  id: string;
  name: string;
  tierLabel: string;
  description: string;
  price: number;
  quantity: number;
  available: number;
}

export interface TierDraft {
  id?: string;
  name: string;
  tierLabel: string;
  description: string;
  price: number;
  quantity: number;
}

export function planTierChanges(eventId: string, existing: readonly ExistingTier[], drafts: readonly TierDraft[], newSuffix: () => string) {
  const byId = new Map(existing.map((t) => [t.id, t]));
  const keep = new Set(drafts.map((d) => d.id).filter(Boolean));
  const insert = [];
  const update: { id: string; patch: Record<string, string | number> }[] = [];

  for (const d of drafts) {
    const current = d.id ? byId.get(d.id) : undefined;
    if (!current) {
      insert.push({
        id: `${eventId}-${newSuffix()}`,
        event_id: eventId,
        name: d.name,
        tier_label: d.tierLabel,
        description: d.description,
        price: d.price,
        currency: "GHS",
        quantity: d.quantity,
      });
      continue;
    }
    const patch: Record<string, string | number> = {};
    if (d.name !== current.name) patch.name = d.name;
    if (d.tierLabel !== current.tierLabel) patch.tier_label = d.tierLabel;
    if (d.description !== current.description) patch.description = d.description;
    if (d.price !== current.price) patch.price = d.price;
    if (d.quantity !== current.quantity) patch.quantity = d.quantity;
    if (Object.keys(patch).length) update.push({ id: current.id, patch });
  }

  const removed = existing.filter((t) => !keep.has(t.id));
  const blocked = removed.filter((t) => t.quantity - t.available > 0).map((t) => t.name);
  const remove = removed.filter((t) => t.quantity - t.available <= 0).map((t) => t.id);
  return { insert, update, remove, blocked };
}

export function randomSuffix(len = 6): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
