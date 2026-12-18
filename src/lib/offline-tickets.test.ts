// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { clearOfflineData, loadOfflineTickets, saveOfflineTickets } from "./offline-tickets";
import type { Ticket } from "./types";

const t = (over: Partial<Ticket> = {}): Ticket => ({
  id: "t1",
  eventId: "e",
  eventTitle: "Neon",
  date: "",
  startsAt: null,
  venue: "",
  tierLabel: "VIP",
  tierName: "Front",
  qrCode: "VP1.x",
  status: "valid",
  faceValue: 1,
  checkedInAt: null,
  isPast: false,
  ...over,
});

describe("offline tickets", () => {
  beforeEach(() => localStorage.clear());

  it("stores only upcoming, non-void tickets for the user", () => {
    saveOfflineTickets("u1", [t(), t({ id: "past", isPast: true }), t({ id: "void", status: "void" })]);
    const s = loadOfflineTickets();
    expect(s?.userId).toBe("u1");
    expect(s?.tickets.map((x) => x.id)).toEqual(["t1"]);
  });

  it("ignores corrupted storage", () => {
    localStorage.setItem("vibepass:offline-tickets", "{nope");
    expect(loadOfflineTickets()).toBeNull();
    localStorage.setItem("vibepass:offline-tickets", JSON.stringify({ userId: "u", tickets: [{ id: 1 }] }));
    expect(loadOfflineTickets()?.tickets).toEqual([]);
  });

  it("clears on sign-out", () => {
    saveOfflineTickets("u1", [t()]);
    clearOfflineData();
    expect(loadOfflineTickets()).toBeNull();
  });
});
