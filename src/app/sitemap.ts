import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { demoEvents } from "@/lib/data/demo-data";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (publicEnv.siteUrl || "https://vibepass-six.vercel.app").replace(/\/+$/, "");
  let ids: string[] = demoEvents.map((e) => e.id);
  if (isSupabaseConfigured) {
    // Anonymous client: sitemap only ever lists what the public can see.
    const supabase = createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, { auth: { persistSession: false } });
    const { data } = await supabase.from("events").select("id").eq("is_published", true).limit(1000);
    ids = (data ?? []).map((r) => r.id as string);
  }
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/search`, changeFrequency: "daily" },
    { url: `${base}/marketplace`, changeFrequency: "hourly" },
    { url: `${base}/help` },
    { url: `${base}/privacy` },
    { url: `${base}/terms` },
    ...ids.map((id) => ({ url: `${base}/events/${id}`, changeFrequency: "daily" as const, priority: 0.8 })),
  ];
}
