import { z } from "zod";
import { MAX_PER_TIER } from "./cart";

export const EVENT_CATEGORIES = ["music", "sports", "arts", "festivals", "comedy"] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

/** Small deny-list of the most breached passwords (NIST 800-63B §5.1.1.2). */
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123",
  "qwertyuiop", "iloveyou", "11111111", "00000000", "abc12345", "letmein1", "welcome1",
  "admin123", "football", "vibepass", "vibepass1", "passw0rd", "sunshine",
]);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: "Enter a valid email address." }));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "Use 72 characters or fewer.")
  .refine((p) => !COMMON_PASSWORDS.has(p.toLowerCase()), "That password is too common. Choose something less guessable.");

/** Normalise Ghanaian numbers to E.164 (+233XXXXXXXXX). */
export function normalizeGhanaPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  let national: string | null = null;
  if (/^\+233\d{9}$/.test(digits)) national = digits.slice(4);
  else if (/^233\d{9}$/.test(digits)) national = digits.slice(3);
  else if (/^0\d{9}$/.test(digits)) national = digits.slice(1);
  if (!national || !/^[235]\d{8}$/.test(national)) return null;
  return `+233${national}`;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normalizeGhanaPhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a valid Ghana phone number, e.g. 024 123 4567." });
      return z.NEVER;
    }
    return n;
  });

const nameSchema = z.string().trim().min(2, "Enter your full name.").max(100);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(200),
});

export const signupSchema = z
  .object({
    fullName: nameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    // Privileged roles can never be self-assigned.
    accountType: z.enum(["attendee", "organizer"]),
    orgName: z.string().trim().max(120).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match." })
  .refine((d) => d.accountType !== "organizer" || (d.orgName && d.orgName.length >= 2), {
    path: ["orgName"],
    message: "Enter your organisation or production name.",
  });

export const profileUpdateSchema = z.object({
  fullName: nameSchema,
  phone: phoneSchema,
});

const httpsUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => {
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use a secure https:// image URL.");

export const tierInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Tier name is required.").max(80),
  tierLabel: z.string().trim().min(1, "Badge label is required.").max(40),
  description: z.string().trim().max(300).default(""),
  price: z.coerce.number().min(0, "Price can't be negative.").max(100_000),
  quantity: z.coerce.number().int().min(1, "At least 1 ticket.").max(100_000),
});

export const eventInputSchema = z.object({
  title: z.string().trim().min(3, "Title is too short.").max(120),
  description: z.string().trim().min(10, "Add a short description (10+ characters).").max(5000),
  venue: z.string().trim().min(2).max(120),
  venueAddress: z.string().trim().max(200).default(""),
  city: z.string().trim().min(2).max(80),
  /** `datetime-local` value, interpreted as Accra time (GMT). */
  startsAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z)?$/, "Pick a valid date and time."),
  doorsOpen: z.string().trim().max(20).default(""),
  category: z.enum(EVENT_CATEGORIES),
  imageUrl: httpsUrl,
  isSellingFast: z.boolean().default(false),
  isExternalListing: z.boolean().default(false),
  organizerName: z.string().trim().max(120).optional(),
  tiers: z.array(tierInputSchema).min(1, "Add at least one ticket tier.").max(10),
});
export type EventInput = z.infer<typeof eventInputSchema>;

const cartSchema = z
  .record(z.string().regex(/^[a-z0-9][a-z0-9_-]{0,99}$/i), z.number().int().min(1).max(MAX_PER_TIER))
  .refine((c) => Object.keys(c).length > 0 && Object.keys(c).length <= 20, "Select at least one ticket.");

const contactSchema = { email: emailSchema, phone: phoneSchema };

/**
 * What the browser may send to start checkout. Prices and totals are
 * deliberately absent: the server always re-prices from the database.
 */
export const checkoutRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("primary"), eventId: z.string().min(1).max(120), cart: cartSchema, ...contactSchema }),
  z.object({ kind: z.literal("resale"), listingId: z.uuid(), ...contactSchema }),
]);
export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;

export const resaleListingSchema = z.object({
  ticketId: z.uuid(),
  askingPrice: z.coerce.number().positive().max(100_000),
});

export const createUserSchema = z.object({
  fullName: nameSchema,
  email: emailSchema,
  phone: z.union([z.literal(""), phoneSchema]).optional(),
  password: passwordSchema,
  role: z.enum(["attendee", "organizer", "admin"]),
});

/** First human-readable message from a zod error, for form banners. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form and try again.";
}
