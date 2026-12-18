"use client";

import { relativeCountdown } from "@/lib/domain/event-dates";
import { useNow } from "@/hooks/useNow";

/** "Tomorrow", "In 12 days"… rendered after hydration so server/client agree. */
export function Countdown({ startsAt, className = "" }: { startsAt: string | null; className?: string }) {
  const now = useNow();
  if (!now || !startsAt) return null;
  return <span className={className}>{relativeCountdown(new Date(startsAt), now)}</span>;
}
