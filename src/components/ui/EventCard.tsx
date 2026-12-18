import Link from "next/link";
import type { EventItem } from "@/lib/types";
import { dateBadge } from "@/lib/domain/event-dates";
import { lowestPrice } from "@/lib/domain/search";
import { formatPrice } from "@/lib/domain/money";
import { categoryLabel } from "@/lib/categories";
import { Icon } from "./Icon";
import { FavoriteButton } from "./FavoriteButton";

export function EventCard({ event, priority = false }: { event: EventItem; priority?: boolean }) {
  const from = lowestPrice(event);
  const badge = dateBadge(event.startsAt ? new Date(event.startsAt) : null);
  const soldOut = event.tiers.length > 0 && event.tiers.every((t) => t.available <= 0);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-outline-variant/70 bg-surface-container-lowest shadow-(--shadow-card) transition hover:-translate-y-0.5 hover:shadow-(--shadow-lift)">
      <div className="relative aspect-[4/3] overflow-hidden bg-surface-container">
        {event.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={event.imageUrl}
            alt=""
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="size-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-(image:--gradient-scrim) opacity-60" aria-hidden="true" />
        <div className="absolute left-3 top-3 flex flex-col items-center rounded-2xl bg-surface-container-lowest/95 px-2.5 py-1.5 leading-none shadow-(--shadow-card)">
          <span className="text-[0.7rem] font-bold tracking-wider text-error">{badge.month}</span>
          <span className="font-display text-lg font-bold text-on-surface">{badge.day}</span>
        </div>
        <FavoriteButton eventId={event.id} title={event.title} className="absolute right-3 top-3 z-10" />
        <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
          {soldOut ? (
            <span className="rounded-full bg-inverse-surface px-2.5 py-1 text-xs font-semibold text-inverse-on-surface">Sold out</span>
          ) : event.isSellingFast ? (
            <span className="flex items-center gap-1 rounded-full bg-error px-2.5 py-1 text-xs font-semibold text-on-error">
              <Icon name="local_fire_department" size={14} filled /> Selling fast
            </span>
          ) : null}
          {!event.isPublished && (
            <span className="rounded-full bg-warning-container px-2.5 py-1 text-xs font-semibold text-on-warning-container">Draft</span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">{categoryLabel(event.category)}</p>
        <h3 className="line-clamp-2 font-display text-base font-bold leading-snug text-on-surface">
          {/* Stretched link: the whole card is one target, with a single accessible name. */}
          <Link href={`/events/${event.id}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {event.title}
          </Link>
        </h3>
        <p className="flex items-center gap-1 truncate text-sm text-on-surface-variant">
          <Icon name="location_on" size={16} /> <span className="truncate">{event.venue || event.city}</span>
        </p>
        <div className="mt-auto flex items-end justify-between pt-3">
          <p className="text-sm text-on-surface-variant">
            {from === null ? (
              "Tickets soon"
            ) : (
              <>
                From <span className="font-display text-lg font-bold text-on-surface">{formatPrice(from)}</span>
              </>
            )}
          </p>
          <span className="grid size-9 place-items-center rounded-full bg-primary-container text-on-primary-fixed transition group-hover:translate-x-0.5" aria-hidden="true">
            <Icon name="arrow_forward" size={18} />
          </span>
        </div>
      </div>
      {/* Stretched-link focus ring */}
      <span className="pointer-events-none absolute inset-0 rounded-3xl ring-primary group-has-[a:focus-visible]:ring-3" aria-hidden="true" />
    </article>
  );
}
