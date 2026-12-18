import type { Ticket } from "@/lib/types";

/**
 * Tickets kept on-device so the QR works at a gate with no signal. Scoped to
 * the signed-in user and wiped on sign-out. Codes are HMAC-signed server-side,
 * so a copied/edited entry can't be forged into a valid ticket.
 */
const KEY = "vibepass:offline-tickets";
const MAX = 50;

interface Stored {
  userId: string;
  savedAt: string;
  tickets: Ticket[];
}

export function saveOfflineTickets(userId: string, tickets: Ticket[], now = new Date()) {
  try {
    const upcoming = tickets.filter((t) => !t.isPast && t.status !== "void").slice(0, MAX);
    const data: Stored = { userId, savedAt: now.toISOString(), tickets: upcoming };
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage full / disabled (private mode) — offline copy is best-effort */
  }
}

export function loadOfflineTickets(): Stored | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    if (typeof parsed.userId !== "string" || !Array.isArray(parsed.tickets)) return null;
    const tickets = parsed.tickets.filter(
      (t): t is Ticket => !!t && typeof t.id === "string" && typeof t.qrCode === "string" && typeof t.eventTitle === "string"
    );
    return { userId: parsed.userId, savedAt: String(parsed.savedAt ?? ""), tickets };
  } catch {
    return null;
  }
}

export function clearOfflineData() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_DATA" });
}
