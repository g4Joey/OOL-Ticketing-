import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEvent } from "@/lib/data/events";
import { getSessionUser } from "@/lib/supabase/server";
import { canManageEvent } from "@/lib/domain/roles";
import { googleCalendarUrl, mapsUrl } from "@/lib/domain/event-dates";
import { lowestPrice } from "@/lib/domain/search";
import { categoryLabel } from "@/lib/categories";
import { PageShell } from "@/components/layout/PageShell";
import { Icon } from "@/components/ui/Icon";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { Countdown } from "@/components/ui/Countdown";
import { TicketSelector } from "@/components/event/TicketSelector";
import { ExpandableText } from "@/components/event/ExpandableText";
import { isSupabaseConfigured } from "@/lib/env";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await getEvent((await params).id);
  if (!event) return { title: "Event not found" };
  const description = `${event.date} · ${event.venue}${event.city ? `, ${event.city}` : ""}. ${event.description}`.slice(0, 200);
  return {
    title: event.title,
    description,
    openGraph: { title: event.title, description, images: event.imageUrl ? [{ url: event.imageUrl }] : undefined },
  };
}

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  const [event, user] = await Promise.all([getEvent(id), getSessionUser()]);
  if (!event) notFound();

  const start = event.startsAt ? new Date(event.startsAt) : null;
  const canManage = user ? canManageEvent({ role: user.role, userId: user.id }, { organizerId: event.organizerId }) : false;
  const from = lowestPrice(event);
  const location =
    event.venueAddress && event.venueAddress.toLowerCase().includes(event.city.toLowerCase())
      ? event.venueAddress
      : [event.venueAddress, event.city].filter(Boolean).join(", ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.description,
    startDate: event.startsAt ?? undefined,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: event.imageUrl ? [event.imageUrl] : undefined,
    location: { "@type": "Place", name: event.venue, address: location || event.city },
    organizer: event.organizerName ? { "@type": "Organization", name: event.organizerName } : undefined,
    offers: event.tiers.map((t) => ({
      "@type": "Offer",
      name: t.name,
      price: t.price,
      priceCurrency: t.currency,
      availability: t.available > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
    })),
  };

  return (
    <PageShell variant="task" title={event.title} shareTitle={event.title} hideBottomNav width="default">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="md:grid md:grid-cols-[1fr_22rem] md:gap-8 md:px-6 md:pt-6 lg:grid-cols-[1fr_24rem]">
        <article>
          <div className="relative aspect-[16/10] overflow-hidden bg-surface-container md:rounded-[2rem]">
            {event.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.imageUrl} alt="" className="size-full object-cover" fetchPriority="high" />
            )}
            <div className="absolute inset-0 bg-(image:--gradient-scrim)" aria-hidden="true" />
            <FavoriteButton eventId={event.id} title={event.title} className="absolute right-4 top-4" />
            <div className="absolute inset-x-0 bottom-0 p-5 md:p-8">
              <div className="mb-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur">
                  {categoryLabel(event.category)}
                </span>
                <Countdown
                  startsAt={event.startsAt}
                  className="rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary-fixed"
                />
                {event.isSellingFast && (
                  <span className="flex items-center gap-1 rounded-full bg-error px-3 py-1 text-xs font-semibold text-on-error">
                    <Icon name="local_fire_department" size={14} filled /> Selling fast
                  </span>
                )}
                {!event.isPublished && (
                  <span className="rounded-full bg-warning-container px-3 py-1 text-xs font-semibold text-on-warning-container">
                    Draft — awaiting approval
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl font-extrabold leading-tight text-white md:text-4xl">{event.title}</h1>
              {event.organizerName && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-white/90">
                  {event.isVerifiedSeller && <Icon name="verified" size={18} filled className="text-primary-container" />}
                  by {event.organizerName}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-6 px-4 py-6 md:px-0">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="flex gap-3 rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
                  <Icon name="calendar_month" />
                </span>
                <div className="min-w-0">
                  <dt className="text-sm text-on-surface-variant">Date & time</dt>
                  <dd className="font-semibold text-on-surface">{event.date}</dd>
                  {event.doorsOpen && <dd className="text-sm text-on-surface-variant">Doors open {event.doorsOpen}</dd>}
                  {start && (
                    <dd className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold">
                      <a href={`/events/${event.id}/calendar.ics`} className="text-primary underline-offset-2 hover:underline">
                        Add to calendar
                      </a>
                      <a href={googleCalendarUrl(event, start)} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">
                        Google Calendar
                      </a>
                    </dd>
                  )}
                </div>
              </div>
              <div className="flex gap-3 rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
                  <Icon name="location_on" />
                </span>
                <div className="min-w-0">
                  <dt className="text-sm text-on-surface-variant">Venue</dt>
                  <dd className="font-semibold text-on-surface">{event.venue}</dd>
                  {location && <dd className="text-sm text-on-surface-variant">{location}</dd>}
                  <dd className="mt-2 text-sm font-semibold">
                    <a href={mapsUrl(event)} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">
                      Get directions
                    </a>
                  </dd>
                </div>
              </div>
            </dl>

            <section aria-labelledby="about-title">
              <h2 id="about-title" className="mb-2 font-display text-lg font-bold">
                About this event
              </h2>
              <ExpandableText text={event.description} />
            </section>

            <section aria-labelledby="policy-title" className="rounded-3xl bg-surface-container-low p-5">
              <h2 id="policy-title" className="mb-3 font-display text-base font-bold">
                Good to know
              </h2>
              <ul className="space-y-2 text-sm text-on-surface-variant">
                <li className="flex gap-2">
                  <Icon name="qr_code_2" className="text-primary" /> Mobile tickets with a unique, signed QR code — they work offline once saved.
                </li>
                <li className="flex gap-2">
                  <Icon name="sync_alt" className="text-primary" /> Can&apos;t make it? Resell on VibePass at up to 10% above face value.
                </li>
                <li className="flex gap-2">
                  <Icon name="lock" className="text-primary" /> Secure payment by Paystack. We never see your card or MoMo PIN.
                </li>
              </ul>
            </section>
          </div>
        </article>

        <aside className="md:pt-0" aria-label="Tickets">
          <TicketSelector
            event={{ id: event.id, title: event.title, startsAt: event.startsAt, tiers: event.tiers, isPublished: event.isPublished }}
            fromPrice={from}
            paymentsEnabled={isSupabaseConfigured}
            manageHref={canManage ? `/admin/events/${event.id}` : null}
          />
        </aside>
      </div>
    </PageShell>
  );
}
