import { describe, expect, it } from "vitest";
import {
  checkoutRequestSchema,
  eventInputSchema,
  normalizeGhanaPhone,
  passwordSchema,
  signupSchema,
} from "./validation";

describe("passwordSchema (NIST 800-63B aligned)", () => {
  it("requires at least 8 characters", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("longenough1").success).toBe(true);
  });

  it("rejects obviously common passwords", () => {
    expect(passwordSchema.safeParse("password123").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
  });

  it("caps length at 72 bytes (bcrypt limit)", () => {
    expect(passwordSchema.safeParse("a1".repeat(40)).success).toBe(false);
  });
});

describe("normalizeGhanaPhone", () => {
  it.each([
    ["024 123 4567", "+233241234567"],
    ["0241234567", "+233241234567"],
    ["+233 24 123 4567", "+233241234567"],
    ["233241234567", "+233241234567"],
  ])("%s -> %s", (input, out) => {
    expect(normalizeGhanaPhone(input)).toBe(out);
  });

  it("returns null for invalid numbers", () => {
    expect(normalizeGhanaPhone("12345")).toBeNull();
    expect(normalizeGhanaPhone("+1 415 555 0100")).toBeNull();
  });
});

describe("signupSchema", () => {
  const base = {
    fullName: "Ama Mensah",
    email: " Ama@Example.com ",
    phone: "024 123 4567",
    password: "correct-horse-9",
    confirmPassword: "correct-horse-9",
    accountType: "attendee",
  };

  it("normalises email and phone", () => {
    const parsed = signupSchema.parse(base);
    expect(parsed.email).toBe("ama@example.com");
    expect(parsed.phone).toBe("+233241234567");
  });

  it("requires matching passwords", () => {
    const r = signupSchema.safeParse({ ...base, confirmPassword: "nope-nope-9" });
    expect(r.success).toBe(false);
  });

  it("only allows self-service attendee/organizer accounts", () => {
    expect(signupSchema.safeParse({ ...base, accountType: "admin" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, accountType: "super_admin" }).success).toBe(false);
  });

  it("requires an organisation name for organizers", () => {
    expect(signupSchema.safeParse({ ...base, accountType: "organizer" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, accountType: "organizer", orgName: "Vibe Live" }).success).toBe(true);
  });
});

describe("eventInputSchema", () => {
  const valid = {
    title: "AfroFuture 2026",
    description: "A celebration of music and culture.",
    venue: "Black Star Square",
    venueAddress: "",
    city: "Accra",
    startsAt: "2026-12-21T20:00",
    doorsOpen: "6:30 PM",
    category: "music",
    imageUrl: "https://images.unsplash.com/photo-1",
    isSellingFast: false,
    tiers: [{ name: "GA", tierLabel: "General", description: "", price: 100, quantity: 50 }],
  };

  it("accepts a valid event", () => {
    expect(eventInputSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects non-https / javascript image URLs", () => {
    expect(eventInputSchema.safeParse({ ...valid, imageUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(eventInputSchema.safeParse({ ...valid, imageUrl: "http://insecure.example/x.png" }).success).toBe(false);
  });

  it("requires 1-10 tiers with sane prices and quantities", () => {
    expect(eventInputSchema.safeParse({ ...valid, tiers: [] }).success).toBe(false);
    expect(eventInputSchema.safeParse({ ...valid, tiers: [{ ...valid.tiers[0], price: -1 }] }).success).toBe(false);
    expect(eventInputSchema.safeParse({ ...valid, tiers: [{ ...valid.tiers[0], quantity: 0 }] }).success).toBe(false);
  });

  it("rejects unknown categories", () => {
    expect(eventInputSchema.safeParse({ ...valid, category: "rave" }).success).toBe(false);
  });
});

describe("checkoutRequestSchema", () => {
  it("accepts a primary-market cart", () => {
    const r = checkoutRequestSchema.safeParse({
      kind: "primary",
      eventId: "neon-nights-2026",
      cart: { "neon-vip": 1 },
      email: "a@b.co",
      phone: "0241234567",
    });
    expect(r.success).toBe(true);
  });

  it("accepts a resale purchase", () => {
    const r = checkoutRequestSchema.safeParse({
      kind: "resale",
      listingId: "6f9619ff-8b86-4d01-b42d-00cf4fc964ff",
      email: "a@b.co",
      phone: "0241234567",
    });
    expect(r.success).toBe(true);
  });

  it("never accepts client-supplied prices or totals", () => {
    const r = checkoutRequestSchema.safeParse({
      kind: "primary",
      eventId: "e",
      cart: { t: 1 },
      email: "a@b.co",
      phone: "0241234567",
      total: 0.01,
    });
    expect(r.success).toBe(true);
    expect(r.success && "total" in r.data).toBe(false);
  });

  it("rejects empty carts", () => {
    const r = checkoutRequestSchema.safeParse({ kind: "primary", eventId: "e", cart: {}, email: "a@b.co", phone: "0241234567" });
    expect(r.success).toBe(false);
  });
});
