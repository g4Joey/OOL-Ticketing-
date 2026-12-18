import type { EventCategory } from "@/lib/domain/validation";

export const CATEGORY_META: Record<EventCategory, { label: string; icon: string }> = {
  music: { label: "Music", icon: "music_note" },
  sports: { label: "Sports", icon: "sports_soccer" },
  arts: { label: "Arts & Theatre", icon: "theater_comedy" },
  festivals: { label: "Festivals", icon: "celebration" },
  comedy: { label: "Comedy", icon: "sentiment_very_satisfied" },
};

export const categoryLabel = (c: string) => CATEGORY_META[c as EventCategory]?.label ?? "Event";
