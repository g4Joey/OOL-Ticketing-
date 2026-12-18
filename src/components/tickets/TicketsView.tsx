"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import type { ResaleListing, Ticket } from "@/lib/types";
import { saveOfflineTickets } from "@/lib/offline-tickets";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { maxResalePrice, validateAskingPrice } from "@/lib/domain/resale";
import { formatCurrency } from "@/lib/domain/money";
import { useToast } from "@/components/ui/Toast";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { buttonClass, inputClass, labelClass } from "@/lib/ui";
import { TicketPass } from "./TicketPass";
import { QRModal } from "./QRModal";

type Tab = "upcoming" | "past";

const RPC_ERRORS: Record<string, string> = {
  price_above_cap: "That's above the resale cap (face value + 10%).",
  ticket_not_available: "This ticket is already listed, used or no longer valid.",
  event_started: "Resale closes when the event starts.",
};

export function TicketsView({ userId, holderName, tickets, listings }: { userId: string; holderName: string; tickets: Ticket[]; listings: ResaleListing[] }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [qr, setQr] = useState<Ticket | null>(null);
  const [reselling, setReselling] = useState<Ticket | null>(null);
  const [price, setPrice] = useState("");
  const [priceError, setPriceError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const priceId = useId();

  // Keep an on-device copy so tickets open at the gate without signal.
  useEffect(() => saveOfflineTickets(userId, tickets), [userId, tickets]);

  const activeListing = useMemo(() => {
    const map = new Map<string, ResaleListing>();
    for (const l of listings) if (l.ticketId && (l.status === "pending" || l.status === "approved" || l.status === "declined") && !map.has(l.ticketId)) map.set(l.ticketId, l);
    return map;
  }, [listings]);

  const upcoming = tickets.filter((t) => !t.isPast && t.status !== "void");
  const past = tickets.filter((t) => t.isPast || t.status === "void");
  const shown = tab === "upcoming" ? upcoming : past;

  const openResale = (t: Ticket) => {
    setReselling(t);
    setPrice(String(t.faceValue));
    setPriceError(null);
  };

  const submitResale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reselling) return;
    const asking = Number(price);
    const check = validateAskingPrice(asking, reselling.faceValue);
    if (!check.ok) {
      setPriceError(check.error);
      return;
    }
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.rpc("create_resale_listing", { p_ticket_id: reselling.id, p_asking_price: asking });
    setBusy(false);
    if (error) {
      const key = Object.keys(RPC_ERRORS).find((k) => error.message.includes(k));
      setPriceError(key ? RPC_ERRORS[key] : "Couldn't list this ticket. Please try again.");
      return;
    }
    setReselling(null);
    toast.show("Submitted for review — we'll list it once approved.", "success");
    router.refresh();
  };

  const cancelListing = async (listing: ResaleListing) => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const { error } = await supabase.rpc("cancel_resale_listing", { p_listing_id: listing.id });
    if (error) toast.show("Couldn't cancel the listing.", "error");
    else {
      toast.show("Listing cancelled. Your ticket is valid again.", "success");
      router.refresh();
    }
  };

  const tabBtn = (id: Tab, label: string, count: number) => (
    <button
      type="button"
      role="tab"
      id={`tab-${id}`}
      aria-selected={tab === id}
      aria-controls={`panel-${id}`}
      onClick={() => setTab(id)}
      className={`min-h-11 flex-1 rounded-full px-4 text-sm font-semibold transition ${
        tab === id ? "bg-surface-container-lowest text-on-surface shadow-(--shadow-card)" : "text-on-surface-variant hover:text-on-surface"
      }`}
    >
      {label} <span className="ml-1 text-on-surface-variant">{count}</span>
    </button>
  );

  return (
    <div className="px-4 py-6 md:px-6">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold md:text-3xl">My tickets</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-on-surface-variant">
            <Icon name="offline_pin" size={18} className="text-primary" /> Saved on this device for offline entry
          </p>
        </div>
      </div>

      <div role="tablist" aria-label="Tickets" className="mb-5 flex gap-1 rounded-full bg-surface-container p-1">
        {tabBtn("upcoming", "Upcoming", upcoming.length)}
        {tabBtn("past", "Past", past.length)}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {shown.length === 0 ? (
          <EmptyState
            icon="confirmation_number"
            title={tab === "upcoming" ? "No upcoming tickets" : "No past tickets yet"}
            action={
              tab === "upcoming" && (
                <Link href="/" className={buttonClass("primary")}>
                  Find events
                </Link>
              )
            }
          >
            {tab === "upcoming" ? "Tickets you buy appear here instantly — and keep working offline." : "Events you've attended will show up here."}
          </EmptyState>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2">
            {shown.map((t) => {
              const listing = activeListing.get(t.id);
              const live = listing && (listing.status === "pending" || listing.status === "approved");
              return (
                <li key={t.id}>
                  <TicketPass
                    ticket={t}
                    listing={listing}
                    onShowQr={() => setQr(t)}
                    onResell={!t.isPast && t.status === "valid" && !live ? () => openResale(t) : undefined}
                    onCancelListing={live && listing ? () => cancelListing(listing) : undefined}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <QRModal ticket={qr} holderName={holderName} onClose={() => setQr(null)} />

      <Dialog
        open={!!reselling}
        title="Resell ticket"
        description={reselling ? `${reselling.eventTitle} · ${reselling.tierLabel}` : undefined}
        onClose={() => setReselling(null)}
      >
        {reselling && (
          <form onSubmit={submitResale} noValidate className="space-y-4">
            <div>
              <label htmlFor={priceId} className={labelClass}>
                Asking price (GHS)
              </label>
              <input
                id={priceId}
                type="number"
                inputMode="decimal"
                min={1}
                step="0.01"
                max={maxResalePrice(reselling.faceValue)}
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  setPriceError(null);
                }}
                aria-invalid={!!priceError}
                aria-describedby={`${priceId}-hint`}
                className={inputClass}
              />
              <p id={`${priceId}-hint`} className={`mt-1.5 text-sm ${priceError ? "text-error" : "text-on-surface-variant"}`} role={priceError ? "alert" : undefined}>
                {priceError ??
                  `Face value ${formatCurrency(reselling.faceValue)}. Max ${formatCurrency(maxResalePrice(reselling.faceValue))} — we cap resale at +10% to keep prices fair.`}
              </p>
            </div>
            <p className="rounded-2xl bg-surface-container-low p-3 text-sm text-on-surface-variant">
              Your QR code is paused while listed. When it sells, the buyer gets a fresh code and yours stops working.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setReselling(null)} className={buttonClass("secondary", "md", "flex-1")}>
                Cancel
              </button>
              <button type="submit" disabled={busy} className={buttonClass("primary", "md", "flex-1")}>
                {busy ? "Listing…" : "Submit listing"}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
