"use client";

import { useFavorites } from "@/hooks/useFavorites";
import { Icon } from "./Icon";
import { useToast } from "./Toast";

export function FavoriteButton({ eventId, title, className = "" }: { eventId: string; title: string; className?: string }) {
  const { isFavorite, toggle } = useFavorites();
  const toast = useToast();
  const saved = isFavorite(eventId);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = toggle(eventId);
        toast.show(now ? "Saved to your list" : "Removed from saved", now ? "success" : "info");
      }}
      className={`grid size-11 place-items-center rounded-full bg-surface-container-lowest/90 text-on-surface shadow-(--shadow-card) backdrop-blur transition active:scale-90 ${className}`}
    >
      <Icon name="favorite" filled={saved} className={saved ? "text-error" : ""} />
    </button>
  );
}
