"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ResaleListing } from "@/lib/types";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/domain/money";
import { useToast } from "@/components/ui/Toast";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass, cardClass } from "@/lib/ui";

const BADGE: Record<string, string> = {
  pending: "bg-warning-container text-on-warning-container",
  approved: "bg-primary-container text-on-primary-fixed",
  declined: "bg-error-container text-on-error-container",
  sold: "bg-secondary-container text-on-secondary-container",
  cancelled: "bg-surface-container-high text-on-surface-variant",
};

export function ResaleReview({ listings }: { listings: ResaleListing[] }) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const shown = filter === "pending" ? listings.filter((l) => l.status === "pending") : listings;

  const review = async (l: ResaleListing, approve: boolean) => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setBusyId(l.id);
    const { error } = await supabase.rpc("review_resale_listing", { p_listing_id: l.id, p_approve: approve, p_notes: approve ? null : "Declined by admin" });
    setBusyId(null);
    if (error) toast.show("Couldn't update the listing.", "error");
    else {
      toast.show(approve ? "Listing approved" : "Listing declined", "success");
      router.refresh();
    }
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filter listings" className="flex gap-2">
        {(["pending", "all"] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold ${filter === f ? "bg-inverse-surface text-inverse-on-surface" : "border border-outline-variant"}`}
          >
            {f === "pending" ? `Pending (${listings.filter((l) => l.status === "pending").length})` : "All"}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <EmptyState icon="task_alt" title="Nothing to review">
          New resale listings will appear here.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((l) => (
            <li key={l.id} className={`${cardClass} p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{l.eventTitle}</p>
                  <p className="text-sm text-on-surface-variant">
                    {l.tierLabel} · {l.eventDate}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${BADGE[l.status]}`}>{l.status}</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-on-surface-variant">Asking</dt>
                  <dd className="font-semibold">{formatCurrency(l.askingPrice)}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Face value</dt>
                  <dd>{formatCurrency(l.originalPrice)}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-on-surface-variant">Seller</dt>
                  <dd className="truncate">
                    {l.sellerName}
                    {l.sellerEmail ? ` · ${l.sellerEmail}` : ""}
                  </dd>
                </div>
              </dl>
              {l.status === "pending" && (
                <div className="mt-4 flex gap-2">
                  <button type="button" disabled={busyId === l.id} onClick={() => review(l, false)} className={buttonClass("secondary", "md", "flex-1")}>
                    Decline
                  </button>
                  <button type="button" disabled={busyId === l.id} onClick={() => review(l, true)} className={buttonClass("primary", "md", "flex-1")}>
                    Approve
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
