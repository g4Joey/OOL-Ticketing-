"use client";

import { useEffect, useState } from "react";
import type { Ticket } from "@/lib/types";
import { loadOfflineTickets } from "@/lib/offline-tickets";
import { TicketPass } from "@/components/tickets/TicketPass";
import { QRModal } from "@/components/tickets/QRModal";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";

export function OfflineTickets() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [savedAt, setSavedAt] = useState<string>("");
  const [qr, setQr] = useState<Ticket | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const stored = loadOfflineTickets();
      setTickets(stored?.tickets ?? []);
      setSavedAt(stored?.savedAt ?? "");
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="space-y-6 px-4 py-8">
      <div className="text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-surface-container text-on-surface-variant" aria-hidden="true">
          <Icon name="wifi_off" size={32} />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold">You&apos;re offline</h1>
        <p className="mt-1 text-on-surface-variant">Your saved tickets still work — show the QR code at the gate.</p>
        <button type="button" onClick={() => window.location.reload()} className={buttonClass("secondary", "md", "mt-4")}>
          <Icon name="refresh" /> Try again
        </button>
      </div>

      {tickets && tickets.length > 0 && (
        <section aria-labelledby="saved-tickets">
          <h2 id="saved-tickets" className="mb-1 font-display text-lg font-bold">
            Saved tickets
          </h2>
          {savedAt && <p className="mb-3 text-sm text-on-surface-variant">Last synced {new Date(savedAt).toLocaleString("en-GB")}</p>}
          <ul className="space-y-4">
            {tickets.map((t) => (
              <li key={t.id}>
                <TicketPass ticket={t} onShowQr={() => setQr(t)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {tickets && tickets.length === 0 && (
        <p className="rounded-2xl bg-surface-container-low p-4 text-center text-sm text-on-surface-variant">
          No tickets saved on this device yet. Open My Tickets while online to save them for offline use.
        </p>
      )}
      <QRModal ticket={qr} onClose={() => setQr(null)} />
    </div>
  );
}
