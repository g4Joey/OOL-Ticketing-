/**
 * Event date helpers. Ghana (Africa/Accra) is GMT year-round with no DST, so
 * wall-clock event times map 1:1 to UTC — we exploit that to stay timezone-safe
 * on servers and devices in other zones.
 */

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTHS_TITLE = MONTHS.map((m) => m[0] + m.slice(1).toLowerCase());
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 86_400_000;
/** After this long past start, an event counts as finished. */
const EVENT_GRACE_MS = 6 * 60 * 60 * 1000;
const DEFAULT_DURATION_HOURS = 4;

/** Parse "Fri, Oct 24, 2026 • 8:00 PM" (weekday optional, time optional). */
export function parseEventDate(display: string | null | undefined): Date | null {
  if (!display) return null;
  const m = display.match(
    /(?:^|[\s,])([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:\s*[•·,-]?\s*(\d{1,2}):(\d{2})\s*([AaPp][Mm])?)?/
  );
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].toUpperCase());
  if (month < 0) return null;
  const day = Number(m[2]);
  const year = Number(m[3]);
  let hour = m[4] ? Number(m[4]) : 0;
  const minute = m[5] ? Number(m[5]) : 0;
  const meridiem = m[6]?.toUpperCase();
  if (meridiem === "PM" && hour < 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;
  if (day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const date = new Date(Date.UTC(year, month, day, hour, minute));
  return date.getUTCDate() === day ? date : null;
}

/** Inverse of parseEventDate, used when saving events from a datetime picker. */
export function formatEventDate(date: Date): string {
  const h24 = date.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS_TITLE[date.getUTCMonth()]} ${dd}, ${date.getUTCFullYear()} • ${h12}:${mm} ${h24 < 12 ? "AM" : "PM"}`;
}

export function dateBadge(date: Date | null): { month: string; day: string } {
  if (!date) return { month: "TBA", day: "--" };
  return { month: MONTHS[date.getUTCMonth()], day: String(date.getUTCDate()).padStart(2, "0") };
}

export function isPastEvent(start: Date | null, now: Date = new Date()): boolean {
  if (!start) return false;
  return start.getTime() + EVENT_GRACE_MS < now.getTime();
}

function utcDayNumber(d: Date): number {
  return Math.floor(d.getTime() / DAY_MS);
}

export function relativeCountdown(start: Date | null, now: Date = new Date()): string {
  if (!start) return "Date TBA";
  if (isPastEvent(start, now)) return "Ended";
  if (start.getTime() <= now.getTime()) return "Happening now";
  const days = utcDayNumber(start) - utcDayNumber(now);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

// ─── Calendar & maps ──────────────────────────────────────────────────────────

export interface CalendarEventInfo {
  id: string;
  title: string;
  description: string;
  venue: string;
  venueAddress?: string;
  city: string;
}

function icsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** RFC 5545 line folding: max 75 octets, continuation lines start with a space. */
function foldLine(line: string): string[] {
  const out: string[] = [];
  let rest = line;
  let limit = 75;
  while (new TextEncoder().encode(rest).length > limit) {
    let cut = limit;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > limit) cut--;
    out.push(rest.slice(0, cut));
    rest = " " + rest.slice(cut);
    limit = 75;
  }
  out.push(rest);
  return out;
}

function locationOf(e: CalendarEventInfo): string {
  return [e.venue, e.venueAddress || e.city].filter(Boolean).join(", ");
}

export function buildIcs(
  event: CalendarEventInfo,
  start: Date,
  opts: { now?: Date; url?: string; durationHours?: number } = {}
): string {
  const end = new Date(start.getTime() + (opts.durationHours ?? DEFAULT_DURATION_HOURS) * 3_600_000);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//VibePass//Tickets//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@vibepass`,
    `DTSTAMP:${icsStamp(opts.now ?? new Date())}`,
    `DTSTART:${icsStamp(start)}`,
    `DTEND:${icsStamp(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `LOCATION:${escapeIcsText(locationOf(event))}`,
    ...(opts.url ? [`URL:${opts.url}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.flatMap(foldLine).join("\r\n") + "\r\n";
}

export function googleCalendarUrl(event: CalendarEventInfo, start: Date, durationHours = DEFAULT_DURATION_HOURS): string {
  const end = new Date(start.getTime() + durationHours * 3_600_000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${icsStamp(start)}/${icsStamp(end)}`,
    details: event.description,
    location: locationOf(event),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function mapsUrl(event: Pick<CalendarEventInfo, "venue" | "venueAddress" | "city">): string {
  const params = new URLSearchParams({ api: "1", query: locationOf(event as CalendarEventInfo) });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}
