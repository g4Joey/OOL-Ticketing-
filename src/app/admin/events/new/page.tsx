import type { Metadata } from "next";
import { getSessionUser } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/domain/roles";
import { EventForm } from "@/components/admin/EventForm";

export const metadata: Metadata = { title: "New event" };

export default async function NewEventPage() {
  const user = (await getSessionUser())!;
  return (
    <>
      <h1 className="mb-6 font-display text-2xl font-bold md:text-3xl">Create event</h1>
      <EventForm isAdmin={isAdminRole(user.role)} />
    </>
  );
}
