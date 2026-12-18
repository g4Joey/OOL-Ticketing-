import Link from "next/link";
import { getSessionUser } from "@/lib/supabase/server";
import { listEvents } from "@/lib/data/events";
import { countPendingResale, getSalesStats } from "@/lib/data/admin";
import { canManageEvent, isAdminRole } from "@/lib/domain/roles";
import { formatCurrency } from "@/lib/domain/money";
import { isPastEvent } from "@/lib/domain/event-dates";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/EmptyState";
import { PublishToggle } from "@/components/admin/PublishToggle";
import { buttonClass, cardClass } from "@/lib/ui";

export default async function AdminOverview() {
  const user = (await getSessionUser())!;
  const admin = isAdminRole(user.role);
  const [events, stats, pendingResale] = await Promise.all([listEvents(), getSalesStats(), admin ? countPendingResale() : Promise.resolve(0)]);
  const mine = events.filter((e) => canManageEvent({ role: user.role, userId: user.id }, { organizerId: e.organizerId }));
  const now = new Date();
  const upcoming = mine.filter((e) => !isPastEvent(e.startsAt ? new Date(e.startsAt) : null, now));
  const drafts = mine.filter((e) => !e.isPublished);

  const cards = [
    { label: "Ticket revenue", value: formatCurrency(stats.revenue), icon: "payments", hint: `${stats.paidOrders} paid orders` },
    { label: "Tickets sold", value: stats.ticketsSold.toLocaleString(), icon: "confirmation_number", hint: "All time" },
    { label: "Upcoming events", value: String(upcoming.length), icon: "event_upcoming", hint: `${mine.length} total` },
    admin
      ? { label: "Resale to review", value: String(pendingResale), icon: "sync_alt", hint: "Pending approval", href: "/admin/resale" }
      : { label: "Awaiting approval", value: String(drafts.length), icon: "pending", hint: "Draft events" },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold md:text-3xl">Welcome, {user.fullName.split(" ")[0] || "there"}</h1>
          <p className="text-on-surface-variant">{admin ? "Platform overview — all events." : "Your events and sales."}</p>
        </div>
        <Link href="/admin/events/new" className={buttonClass("primary")}>
          <Icon name="add" /> Create event
        </Link>
      </header>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <li key={c.label} className={`${cardClass} p-4`}>
            <div className="flex items-center justify-between text-on-surface-variant">
              <p className="text-sm font-medium">{c.label}</p>
              <Icon name={c.icon} className="text-primary" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">{c.value}</p>
            {"href" in c && c.href ? (
              <Link href={c.href} className="text-sm font-semibold text-primary underline-offset-2 hover:underline">
                Review now
              </Link>
            ) : (
              <p className="text-sm text-on-surface-variant">{c.hint}</p>
            )}
          </li>
        ))}
      </ul>

      <section aria-labelledby="events-title">
        <h2 id="events-title" className="mb-3 font-display text-lg font-bold">
          {admin ? "All events" : "Your events"}
        </h2>
        {mine.length === 0 ? (
          <EmptyState icon="event" title="No events yet" action={<Link href="/admin/events/new" className={buttonClass("primary")}>Create your first event</Link>}>
            Draft an event with ticket tiers. {admin ? "" : "Our team reviews it before it goes live."}
          </EmptyState>
        ) : (
          <div className={`${cardClass} overflow-x-auto`}>
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Events with sales and status</caption>
              <thead className="border-b border-outline-variant/60 text-on-surface-variant">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Event</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Sold</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Revenue</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {mine.map((e) => {
                  const capacity = e.tiers.reduce((s, t) => s + t.quantity, 0);
                  const sold = e.tiers.reduce((s, t) => s + (t.quantity - t.available), 0);
                  const past = isPastEvent(e.startsAt ? new Date(e.startsAt) : null, now);
                  return (
                    <tr key={e.id} className="align-middle">
                      <th scope="row" className="max-w-64 px-4 py-3 font-semibold">
                        <Link href={`/events/${e.id}`} className="line-clamp-2 hover:underline">
                          {e.title}
                        </Link>
                      </th>
                      <td className="whitespace-nowrap px-4 py-3 text-on-surface-variant">{e.date}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {sold}/{capacity}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(stats.byEvent[e.id]?.revenue ?? 0)}</td>
                      <td className="px-4 py-3">
                        {admin ? (
                          <PublishToggle eventId={e.id} published={e.isPublished} />
                        ) : (
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${e.isPublished ? "bg-primary-container text-on-primary-fixed" : "bg-warning-container text-on-warning-container"}`}>
                            {past ? "Ended" : e.isPublished ? "Live" : "In review"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/admin/events/${e.id}`} className={buttonClass("ghost", "sm")}>
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
