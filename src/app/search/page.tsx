import type { Metadata } from "next";
import { listPublishedEvents } from "@/lib/data/events";
import { PageShell } from "@/components/layout/PageShell";
import { SearchView } from "@/components/search/SearchView";

export const metadata: Metadata = { title: "Search events" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const [events, sp] = await Promise.all([listPublishedEvents(), searchParams]);
  return (
    <PageShell>
      <SearchView events={events} initialQuery={sp.q ?? ""} initialCategory={sp.category ?? "all"} />
    </PageShell>
  );
}
