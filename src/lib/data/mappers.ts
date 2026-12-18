import { formatEventDate, isPastEvent, parseEventDate } from "@/lib/domain/event-dates";
import { EVENT_CATEGORIES, type EventCategory } from "@/lib/domain/validation";
import type { EventItem, Order, OrderStatus, ResaleListing, ResaleStatus, Ticket, TicketStatus, TicketTier } from "@/lib/types";

/* Row shapes as returned by PostgREST (numeric columns arrive as strings). */
type Num = number | string | null | undefined;
type Str = string | null | undefined;

export interface TierRow {
  id: string;
  name: string;
  tier_label: string;
  description: Str;
  price: Num;
  currency: Str;
  quantity: Num;
  available: Num;
}

export interface EventRow {
  id: string;
  title: string;
  description: Str;
  venue: Str;
  venue_address: Str;
  city: Str;
  date_display: Str;
  starts_at: Str;
  doors_open: Str;
  category: Str;
  image_url: Str;
  is_selling_fast: boolean | null;
  is_verified_seller: boolean | null;
  is_external_listing: boolean | null;
  organizer_name: Str;
  organizer_id: Str;
  is_published: boolean | null;
  ticket_tiers?: TierRow[] | null;
}

export const EVENT_SELECT =
  "id, title, description, venue, venue_address, city, date_display, starts_at, doors_open, category, image_url, is_selling_fast, is_verified_seller, is_external_listing, organizer_name, organizer_id, is_published, ticket_tiers(id, name, tier_label, description, price, currency, quantity, available)";

const num = (v: Num, fallback = 0) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : fallback;
};

export function mapTierRow(t: TierRow): TicketTier {
  const quantity = num(t.quantity, 0);
  return {
    id: t.id,
    name: t.name,
    tierLabel: t.tier_label,
    description: t.description ?? "",
    price: num(t.price),
    currency: t.currency || "GHS",
    quantity,
    available: t.available === null || t.available === undefined ? quantity : num(t.available),
  };
}

export function mapEventRow(e: EventRow): EventItem {
  const start = e.starts_at ? new Date(e.starts_at) : parseEventDate(e.date_display);
  const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
  const category = (EVENT_CATEGORIES as readonly string[]).includes(e.category ?? "")
    ? (e.category as EventCategory)
    : "festivals";

  return {
    id: e.id,
    title: e.title,
    description: e.description ?? "",
    venue: e.venue ?? "",
    venueAddress: e.venue_address ?? "",
    city: e.city || "Accra",
    date: validStart ? formatEventDate(validStart) : e.date_display || "Date to be announced",
    startsAt: validStart ? validStart.toISOString() : null,
    doorsOpen: e.doors_open ?? "",
    category,
    imageUrl: e.image_url ?? "",
    isSellingFast: Boolean(e.is_selling_fast),
    isVerifiedSeller: Boolean(e.is_verified_seller),
    isExternalListing: Boolean(e.is_external_listing),
    organizerName: e.organizer_name ?? "",
    organizerId: e.organizer_id ?? null,
    isPublished: e.is_published !== false,
    tiers: (e.ticket_tiers ?? []).map(mapTierRow).sort((a, b) => b.price - a.price),
  };
}

export interface TicketRow {
  id: string;
  event_id: Str;
  event_title: string;
  date_display: Str;
  venue: Str;
  section: Str;
  tier_label: string;
  qr_code_payload: string;
  status: Str;
  starts_at: Str;
  face_value: Num;
  checked_in_at: Str;
  transfer_version?: Num;
}

export const TICKET_SELECT =
  "id, event_id, event_title, date_display, venue, section, tier_label, qr_code_payload, status, starts_at, face_value, checked_in_at, transfer_version";

export function mapTicketRow(t: TicketRow, now: Date = new Date()): Ticket {
  const start = t.starts_at ? new Date(t.starts_at) : parseEventDate(t.date_display);
  return {
    id: t.id,
    eventId: t.event_id ?? null,
    eventTitle: t.event_title,
    date: start ? formatEventDate(start) : t.date_display ?? "",
    startsAt: start ? start.toISOString() : null,
    venue: t.venue ?? "",
    tierLabel: t.tier_label,
    tierName: t.section ?? t.tier_label,
    qrCode: t.qr_code_payload,
    status: (t.status as TicketStatus) ?? "valid",
    faceValue: num(t.face_value),
    checkedInAt: t.checked_in_at ?? null,
    isPast: isPastEvent(start, now),
  };
}

export interface OrderRow {
  id: string;
  reference: string;
  event_id: Str;
  event_title: string;
  ticket_type: string;
  ticket_count: Num;
  subtotal: Num;
  fees: Num;
  processing_fee: Num;
  total: Num;
  status: string;
  kind: Str;
  created_at: string;
  paid_at: Str;
  receipt_email: string;
  payment_method: Str;
}

export const ORDER_SELECT =
  "id, reference, event_id, event_title, ticket_type, ticket_count, subtotal, fees, processing_fee, total, status, kind, created_at, paid_at, receipt_email, payment_method";

export function mapOrderRow(o: OrderRow): Order {
  return {
    id: o.id,
    reference: o.reference,
    eventId: o.event_id ?? null,
    eventTitle: o.event_title,
    ticketSummary: o.ticket_type,
    ticketCount: num(o.ticket_count),
    subtotal: num(o.subtotal),
    fees: num(o.fees),
    processingFee: num(o.processing_fee),
    total: num(o.total),
    status: o.status as OrderStatus,
    kind: o.kind === "resale" ? "resale" : "primary",
    createdAt: o.created_at,
    paidAt: o.paid_at ?? null,
    receiptEmail: o.receipt_email,
    paymentMethod: o.payment_method ?? null,
  };
}

export interface ListingRow {
  id: string;
  ticket_id?: Str;
  event_id: Str;
  event_title: string;
  event_date: Str;
  starts_at?: Str;
  venue: Str;
  tier_label: string;
  original_price: Num;
  asking_price: Num;
  status?: Str;
  seller_name?: Str;
  seller_display_name?: Str;
  seller_email?: Str;
  admin_notes?: Str;
  created_at: string;
}

export function mapListingRow(l: ListingRow): ResaleListing {
  return {
    id: l.id,
    ticketId: l.ticket_id ?? null,
    eventId: l.event_id ?? null,
    eventTitle: l.event_title,
    eventDate: l.event_date ?? "",
    startsAt: l.starts_at ?? null,
    venue: l.venue ?? "",
    tierLabel: l.tier_label,
    originalPrice: num(l.original_price),
    askingPrice: num(l.asking_price),
    status: (l.status as ResaleStatus) ?? "approved",
    sellerName: l.seller_display_name ?? l.seller_name ?? "VibePass fan",
    ...(l.seller_email ? { sellerEmail: l.seller_email } : {}),
    adminNotes: l.admin_notes ?? null,
    listedAt: l.created_at,
  };
}
