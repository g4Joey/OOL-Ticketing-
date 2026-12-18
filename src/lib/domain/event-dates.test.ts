import { describe, expect, it } from "vitest";
import {
  buildIcs,
  dateBadge,
  formatEventDate,
  googleCalendarUrl,
  isPastEvent,
  mapsUrl,
  parseEventDate,
  relativeCountdown,
} from "./event-dates";

describe("parseEventDate", () => {
  it("parses the legacy display format as Accra time (GMT, no DST)", () => {
    expect(parseEventDate("Fri, Oct 24, 2026 • 8:00 PM")?.toISOString()).toBe("2026-10-24T20:00:00.000Z");
    expect(parseEventDate("Sun, Dec 15, 2026 • 7:30 PM")?.toISOString()).toBe("2026-12-15T19:30:00.000Z");
    expect(parseEventDate("Sat, Nov 02, 2026 • 12:15 AM")?.toISOString()).toBe("2026-11-02T00:15:00.000Z");
    expect(parseEventDate("Mon, Oct 28, 2026 • 12:00 PM")?.toISOString()).toBe("2026-10-28T12:00:00.000Z");
  });

  it("tolerates missing weekday and time", () => {
    expect(parseEventDate("Oct 24, 2026")?.toISOString()).toBe("2026-10-24T00:00:00.000Z");
  });

  it("returns null for junk", () => {
    expect(parseEventDate("")).toBeNull();
    expect(parseEventDate("someday soon")).toBeNull();
    expect(parseEventDate("Foo 99, 2026")).toBeNull();
  });
});

describe("formatEventDate", () => {
  it("is the inverse of parseEventDate", () => {
    const d = new Date("2026-10-24T20:00:00.000Z");
    expect(formatEventDate(d)).toBe("Sat, Oct 24, 2026 • 8:00 PM");
    expect(parseEventDate(formatEventDate(d))?.getTime()).toBe(d.getTime());
  });
});

describe("dateBadge", () => {
  it("derives month/day from the real date instead of a lookup table", () => {
    expect(dateBadge(new Date("2026-11-02T19:00:00Z"))).toEqual({ month: "NOV", day: "02" });
  });

  it("returns a TBA badge when the date is unknown", () => {
    expect(dateBadge(null)).toEqual({ month: "TBA", day: "--" });
  });
});

describe("isPastEvent / relativeCountdown", () => {
  const now = new Date("2026-10-20T12:00:00Z");

  it("treats events that started more than 6h ago as past", () => {
    expect(isPastEvent(new Date("2026-10-20T05:00:00Z"), now)).toBe(true);
    expect(isPastEvent(new Date("2026-10-20T10:00:00Z"), now)).toBe(false);
    expect(isPastEvent(null, now)).toBe(false);
  });

  it("describes upcoming events humanely", () => {
    expect(relativeCountdown(new Date("2026-10-20T20:00:00Z"), now)).toBe("Today");
    expect(relativeCountdown(new Date("2026-10-21T20:00:00Z"), now)).toBe("Tomorrow");
    expect(relativeCountdown(new Date("2026-10-24T20:00:00Z"), now)).toBe("In 4 days");
    expect(relativeCountdown(new Date("2026-10-19T20:00:00Z"), now)).toBe("Ended");
    expect(relativeCountdown(null, now)).toBe("Date TBA");
  });
});

describe("calendar + maps links", () => {
  const event = {
    id: "neon-nights-2026",
    title: "Neon Nights, Festival; 2026",
    description: "Line one\nLine two",
    venue: "Downtown Arena",
    venueAddress: "12 Independence Ave, Accra",
    city: "Accra",
  };
  const start = new Date("2026-10-24T20:00:00Z");

  it("builds an RFC 5545 VEVENT with escaped text and CRLF line endings", () => {
    const ics = buildIcs(event, start, { now: new Date("2026-01-01T00:00:00Z"), url: "https://vibepass.app/events/x" });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261024T200000Z\r\n");
    expect(ics).toContain("DTEND:20261025T000000Z\r\n");
    expect(ics).toContain("SUMMARY:Neon Nights\\, Festival\\; 2026\r\n");
    expect(ics).toContain("DESCRIPTION:Line one\\nLine two");
    expect(ics).toContain("UID:neon-nights-2026@vibepass\r\n");
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(ics.split("\r\n").every((line) => line.length <= 75)).toBe(true);
  });

  it("builds a Google Calendar template link", () => {
    const url = new URL(googleCalendarUrl(event, start));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20261024T200000Z/20261025T000000Z");
    expect(url.searchParams.get("text")).toBe(event.title);
  });

  it("builds a Google Maps search link", () => {
    const url = new URL(mapsUrl(event));
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("query")).toBe("Downtown Arena, 12 Independence Ave, Accra");
  });
});
