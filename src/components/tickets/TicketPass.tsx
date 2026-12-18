import type { ResaleListing, Ticket } from "@/lib/types";
import { dateBadge } from "@/lib/domain/event-dates";
import { formatCurrency } from "@/lib/domain/money";
import { Icon } from "@/components/ui/Icon";
import { Countdown } from "@/components/ui/Countdown";

interface Props {
  ticket: Ticket;
  listing?: ResaleListing;
  onShowQr: () => void;
  onResell?: () => void;
  onCancelListing?: () => void;
}

const STATUS = {
  valid: { label: "Valid", cls: "bg-primary-container text-on-primary-fixed" },
  listed: { label: "Listed for resale", cls: "bg-warning-container text-on-warning-container" },
  used: { label: "Checked in", cls: "bg-surface-container-high text-on-surface-variant" },
  void: { label: "Void", cls: "bg-error-container text-on-error-container" },
} as const;

/** A ticket "stub" with perforation, status and actions. */
export function TicketPass({ ticket, listing, onShowQr, onResell, onCancelListing }: Props) {
  const badge = dateBadge(ticket.startsAt ? new Date(ticket.startsAt) : null);
  const status = STATUS[ticket.status] ?? STATUS.valid;
  const canShow = ticket.status === "valid" && !ticket.isPast;

  return (
    <article className="overflow-hidden rounded-3xl bg-surface-container-lowest shadow-(--shadow-card) ring-1 ring-outline-variant/60" aria-label={`${ticket.eventTitle}, ${ticket.tierLabel}`}>
      <div className="flex gap-4 bg-(image:--gradient-brand) p-5 text-on-primary">
        <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-white/15 leading-none backdrop-blur">
          <span className="text-[0.7rem] font-bold tracking-wider text-primary-container">{badge.month}</span>
          <span className="font-display text-xl font-bold">{badge.day}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-display text-base font-bold leading-snug">{ticket.eventTitle}</h3>
          <p className="mt-0.5 truncate text-sm text-white/85">{ticket.venue}</p>
          {!ticket.isPast && <Countdown startsAt={ticket.startsAt} className="mt-1 inline-block text-sm font-semibold text-primary-container" />}
        </div>
      </div>

      <div className="perforation mx-5" style={{ ["--perforation-bg" as string]: "var(--color-background)" }} aria-hidden="true" />

      <div className="space-y-4 p-5 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">{ticket.tierLabel}</p>
            <p className="font-semibold">{ticket.tierName}</p>
            <p className="text-sm text-on-surface-variant">{ticket.date}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${status.cls}`}>{status.label}</span>
        </div>

        {listing && (
          <p className="rounded-2xl bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
            {listing.status === "pending" && <>Resale listing at {formatCurrency(listing.askingPrice)} is awaiting review.</>}
            {listing.status === "approved" && <>Listed on the marketplace at {formatCurrency(listing.askingPrice)}.</>}
            {listing.status === "declined" && <>Listing declined{listing.adminNotes ? `: ${listing.adminNotes}` : "."}</>}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {canShow && (
            <button
              type="button"
              onClick={onShowQr}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-(image:--gradient-brand) px-5 text-sm font-semibold text-on-primary"
            >
              <Icon name="qr_code_2" /> Show QR code
            </button>
          )}
          {onResell && (
            <button
              type="button"
              onClick={onResell}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-outline-variant px-4 text-sm font-semibold hover:border-primary hover:text-primary"
            >
              <Icon name="sell" /> Resell
            </button>
          )}
          {onCancelListing && (
            <button
              type="button"
              onClick={onCancelListing}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-outline-variant px-4 text-sm font-semibold hover:border-error hover:text-error"
            >
              <Icon name="undo" /> Cancel listing
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
