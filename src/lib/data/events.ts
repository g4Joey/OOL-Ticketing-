import "server-only";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import type { EventItem } from "@/lib/types";
import { demoEvents } from "./demo-data";
import { EVENT_SELECT, mapEventRow, type EventRow } from "./mappers";

/**
 * Server-side event reads. RLS decides visibility: anonymous visitors see
 * published events; organizers additionally see their own drafts; admins see all.
 */
export const listEvents = cache(async (): Promise<EventItem[]> => {
  if (!isSupabaseConfigured) return demoEvents;
  const supabase = await getSupabaseServer();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_SELECT)
    .order("starts_at", { ascending: true, nullsFirst: false });
  if (error) {
    console.error("[events] list failed", error.message);
    return [];
  }
  return (data as unknown as EventRow[]).map(mapEventRow);
});

/** Public catalogue: only published events. */
export async function listPublishedEvents(): Promise<EventItem[]> {
  return (await listEvents()).filter((e) => e.isPublished);
}

export const getEvent = cache(async (id: string): Promise<EventItem | null> => {
  if (!isSupabaseConfigured) return demoEvents.find((e) => e.id === id) ?? null;
  const supabase = await getSupabaseServer();
  if (!supabase) return null;
  const { data, error } = await supabase.from("events").select(EVENT_SELECT).eq("id", id).maybeSingle();
  if (error) {
    console.error("[events] get failed", error.message);
    return null;
  }
  return data ? mapEventRow(data as unknown as EventRow) : null;
});
