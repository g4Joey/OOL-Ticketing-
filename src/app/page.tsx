import { listPublishedEvents } from "@/lib/data/events";
import { PageShell } from "@/components/layout/PageShell";
import { ExploreView } from "@/components/explore/ExploreView";
import { isSupabaseConfigured } from "@/lib/env";

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ denied?: string; demo?: string }> }) {
  const [events, sp] = await Promise.all([listPublishedEvents(), searchParams]);
  return (
    <PageShell>
      <ExploreView events={events} notice={sp.denied ? "denied" : sp.demo || !isSupabaseConfigured ? "demo" : null} />
    </PageShell>
  );
}
