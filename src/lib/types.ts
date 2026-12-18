import type { EventCategory } from "@/lib/domain/validation";

export type { EventCategory };

export interface TicketTier {
  id: string;
  name: string;
  tierLabel: string;
  description: string;
  price: number;
  currency: string;
  /** Total capacity. */
  quantity: number;
  /** Remaining inventory. */
  available: number;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  venue: string;
  venueAddress: string;
  city: string;
  /** Human display string, e.g. "Sat, Oct 24, 2026 • 8:00 PM". */
  date: string;
  /** ISO start time (Accra = UTC), or null when unknown. */
  startsAt: string | null;
  doorsOpen: string;
  category: EventCategory;
  imageUrl: string;
  isSellingFast: boolean;
  isVerifiedSeller: boolean;
  isExternalListing: boolean;
  organizerName: string;
  organizerId: string | null;
  isPublished: boolean;
  tiers: TicketTier[];
}

export type TicketStatus = "valid" | "listed" | "used" | "void";

export interface Ticket {
  id: string;
  eventId: string | null;
  eventTitle: string;
  date: string;
  startsAt: string | null;
  venue: string;
  tierLabel: string;
  tierName: string;
  qrCode: string;
  status: TicketStatus;
  faceValue: number;
  checkedInAt: string | null;
  isPast: boolean;
}

export type OrderStatus = "pending" | "paid" | "failed" | "expired" | "cancelled" | "refunded" | "needs_refund";

export interface Order {
  id: string;
  reference: string;
  eventId: string | null;
  eventTitle: string;
  ticketSummary: string;
  ticketCount: number;
  subtotal: number;
  fees: number;
  processingFee: number;
  total: number;
  status: OrderStatus;
  kind: "primary" | "resale";
  createdAt: string;
  paidAt: string | null;
  receiptEmail: string;
  paymentMethod: string | null;
}

export type ResaleStatus = "pending" | "approved" | "declined" | "sold" | "cancelled";

export interface ResaleListing {
  id: string;
  ticketId: string | null;
  eventId: string | null;
  eventTitle: string;
  eventDate: string;
  startsAt: string | null;
  venue: string;
  tierLabel: string;
  originalPrice: number;
  askingPrice: number;
  status: ResaleStatus;
  sellerName: string;
  sellerEmail?: string;
  adminNotes?: string | null;
  listedAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  role: import("@/lib/domain/roles").UserRole;
  organizationName: string;
  loyaltyPoints: number;
  status: "member" | "insider" | "vip";
}
