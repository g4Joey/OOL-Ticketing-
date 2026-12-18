import type { EventItem } from "@/lib/types";
import { mapEventRow, type EventRow } from "./mappers";

/**
 * Sample catalogue used only in demo mode (no Supabase env vars), e.g. local UI
 * work and previews. Mirrors supabase/seed.sql so the two never drift far.
 */
const base = {
  description: "",
  venue_address: "",
  city: "Accra",
  date_display: null,
  is_verified_seller: true,
  is_external_listing: false,
  organizer_name: "VibePass Live",
  organizer_id: null,
  is_published: true,
} satisfies Partial<EventRow>;

const rows: EventRow[] = [
  {
    ...base,
    id: "neon-nights-2026",
    title: "Neon Nights Festival 2027",
    description:
      "Experience the electrifying soundscape of the Neon Nights Festival. Immersive visuals, thumping bass and a state-of-the-art light show as we take over Downtown Arena, with special guest appearances all night.",
    venue: "Downtown Arena",
    venue_address: "12 Independence Ave, Accra",
    starts_at: "2027-03-19T20:00:00Z",
    doors_open: "6:30 PM",
    category: "music",
    image_url: "https://lh3.googleusercontent.com/aida-public/AB6AXuDLEOpLAUDmn7d6JmXVyv-Dg1H5CdocS9OuT4k7q7OAxKoA3nmjPQe7ekeCm8IoY_roaEjudpICmYMNxDNiln626__Zjij3MXu2X7jjKF4y9JzmJNauWyi6VyU_2e_PNV94nxJsD0nVUVp3uC2UzwmIUA1KcAx3MYaUU3kRveRA6N3nbHQcFxhlFuv4ul5YHdmAcFN9kEeskXNLYSNrW6yVOSrCUGMWzkcfsXQOkLXfoEmEm9H6_MNi_Q",
    is_selling_fast: false,
    ticket_tiers: [
      { id: "neon-vip", name: "Front Row Access", tier_label: "VIP Pass", description: "Early entry, exclusive merch bundle and VIP lounge access.", price: 850, currency: "GHS", quantity: 50, available: 12 },
      { id: "neon-ga", name: "General Admission", tier_label: "General", description: "Entry to the festival grounds with access to all stages.", price: 150, currency: "GHS", quantity: 300, available: 145 },
    ],
  },
  {
    ...base,
    id: "city-vipers-metro-stars",
    title: "City Vipers vs. Metro Stars 2027",
    description:
      "The rivalry continues! Watch the City Vipers take on the Metro Stars in this high-stakes championship showdown at Grand Stadium.",
    venue: "Grand Stadium",
    venue_address: "Accra Sports Complex",
    starts_at: "2027-04-03T19:00:00Z",
    doors_open: "5:30 PM",
    category: "sports",
    image_url: "https://lh3.googleusercontent.com/aida-public/AB6AXuBlDtpC2aki20xzBcTY81dwuMqcf55ehrSqBwwVKSY690g0EDWA7ro47MBzlAVK6jQtuupwAdQR1HVaYb3tQAfyHF5Og8c39LFxEm66OtCrVxqhWqhkoQVVEXtK1tWwmhLVSxi8bbaNnbDNkpIgP-sR-D-BL3hrdoI6K6w_U_c1qJHBOHTfARHj7WsyUgXtpxy-FrH9B_6Q-jNXvoSOaxkMukwrP2l1UENJUxiWKooe8tEr1bNj8vK9Kw",
    is_selling_fast: true,
    ticket_tiers: [
      { id: "vipers-vip", name: "VIP Box", tier_label: "VIP", description: "Premium box seating with complimentary refreshments.", price: 500, currency: "GHS", quantity: 20, available: 4 },
      { id: "vipers-ga", name: "Standard Seat", tier_label: "General", description: "Standard stadium seating.", price: 80, currency: "GHS", quantity: 400, available: 88 },
    ],
  },
  {
    ...base,
    id: "glass-menagerie",
    title: "The Glass Menagerie Revival 2027",
    description:
      "A breathtaking modern revival of Tennessee Williams' classic, featuring an award-winning cast in an intimate theatre setting.",
    venue: "Civic Playhouse",
    venue_address: "Ring Road, Accra",
    starts_at: "2027-05-16T19:30:00Z",
    doors_open: "7:00 PM",
    category: "arts",
    image_url: "https://lh3.googleusercontent.com/aida-public/AB6AXuADo6vT-pUdDQ8jGcKsYvhDuYAOnMEdc33zxRhm8sMQVqS1g55nszkPDv9ceucB7bZCLcEQxLxBH76N_7ZnG9tB90djtBltF6yk8podgy8pnQAuBn9CGZO5BG2a059n1n_hbDMyLM4JuYa1r-7Y9_yEIVDbhDcAku13_Tn01ZcpVLK62FpSkg2nz33L_3I-Xhwk4SadqAjbPS0FWTDFwm3Lwa8rgd51lGIFg5gd0VchbEEB7-P-vFJzCg",
    is_selling_fast: false,
    ticket_tiers: [
      { id: "glass-premium", name: "Premium Orchestra", tier_label: "Premium", description: "Front orchestra seating with a post-show meet & greet.", price: 600, currency: "GHS", quantity: 40, available: 8 },
      { id: "glass-standard", name: "Standard Seat", tier_label: "Standard", description: "Balcony and rear orchestra seating.", price: 200, currency: "GHS", quantity: 120, available: 42 },
    ],
  },
  {
    ...base,
    id: "laugh-out-loud-gala",
    title: "Laugh Out Loud Gala 2027",
    description:
      "An evening of non-stop laughter featuring Ghana's top comedians and special international guests. Food and drinks available.",
    venue: "The Comedy Cellar",
    venue_address: "Osu, Accra",
    starts_at: "2027-02-26T20:00:00Z",
    doors_open: "7:30 PM",
    category: "comedy",
    image_url: "https://lh3.googleusercontent.com/aida-public/AB6AXuBkHjCvuJPkO5zROBj54Kdi_AUgKQrrIWJ4Th6RaUTYLqd7YdaUOj9bCY6HsPFr1Bq-6yG1i8_TdbX8Y2_uICbgDy9SXsZTQcAb_pK6EBLW-P8Qs24gSYK08okIlpx_JSWq8UoOUPH6bYuZ-RW4pD0-SzxhIfl4xNU9l7pxk9EAiePuQQDNCEW7LgPGQUfEAujHuw4Zllhr_QFdMIhlIBMIVmLNPwpfrp4ZSFv4bMMH1q8tK6FNH6M5AA",
    is_selling_fast: false,
    ticket_tiers: [
      { id: "laugh-vip", name: "Front Row Table", tier_label: "VIP", description: "Table for two with bottle service in the front row.", price: 400, currency: "GHS", quantity: 10, available: 3 },
      { id: "laugh-ga", name: "General Entry", tier_label: "General", description: "Standard seating in the comedy hall.", price: 60, currency: "GHS", quantity: 150, available: 65 },
    ],
  },
];

export const demoEvents: EventItem[] = rows.map(mapEventRow);
