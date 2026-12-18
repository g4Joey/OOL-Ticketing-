import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { getEvent } from "@/lib/data/events";
import { canManageEvent, isAdminRole } from "@/lib/domain/roles";
import { EventForm } from "@/components/admin/EventForm";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Manage event" };

export default async function ManageEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [user, event] = await Promise.all([getSessionUser(), getEvent(id)]);
  if (!event) notFound();
  if (!user || !canManageEvent({ role: user.role, userId: user.id }, { organizerId: event.organizerId })) redirect("/admin");
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">{event.isPublished ? "Live" : "Draft"}</p>
          <h1 className="font-display text-2xl font-bold md:text-3xl">{event.title}</h1>
        </div>
        <Link href={`/events/${event.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
          View public page <Icon name="open_in_new" size={18} />
        </Link>
      </div>
      <EventForm event={event} isAdmin={isAdminRole(user.role)} />
    </>
  );
}
