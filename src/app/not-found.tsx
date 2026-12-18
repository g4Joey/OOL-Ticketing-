import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/lib/ui";

export default function NotFound() {
  return (
    <PageShell width="narrow">
      <div className="px-4 py-12">
        <h1 className="sr-only">Page not found</h1>
        <EmptyState
          icon="explore_off"
          title="We couldn't find that page"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/" className={buttonClass("primary")}>
                Explore events
              </Link>
              <Link href="/search" className={buttonClass("secondary")}>
                Search
              </Link>
            </div>
          }
        >
          The event may have ended or the link might be mistyped.
        </EmptyState>
      </div>
    </PageShell>
  );
}
