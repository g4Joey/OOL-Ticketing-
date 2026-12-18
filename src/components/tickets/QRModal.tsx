"use client";

import { useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Ticket } from "@/lib/types";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";

/**
 * Shows the server-signed ticket code (VP1.<id>.<version>.<sig>) as a QR.
 * Keeps the screen awake while open so it doesn't dim in the queue.
 */
export function QRModal({ ticket, holderName, onClose }: { ticket: Ticket | null; holderName?: string; onClose: () => void }) {
  useEffect(() => {
    if (!ticket || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock
      .request("screen")
      .then((l) => (lock = l))
      .catch(() => undefined);
    return () => {
      lock?.release().catch(() => undefined);
    };
  }, [ticket]);

  return (
    <Dialog open={!!ticket} title={ticket?.eventTitle ?? "Ticket"} description={ticket?.date} onClose={onClose}>
      {ticket && (
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-3xl bg-white p-4 shadow-(--shadow-card) ring-1 ring-outline-variant/60">
            <QRCodeSVG value={ticket.qrCode} size={232} level="M" marginSize={2} title={`Entry code for ${ticket.eventTitle}`} />
          </div>
          <dl className="grid w-full grid-cols-2 gap-3 rounded-2xl bg-surface-container-low p-4 text-sm">
            <div>
              <dt className="text-on-surface-variant">Ticket</dt>
              <dd className="font-semibold">{ticket.tierLabel}</dd>
            </div>
            <div>
              <dt className="text-on-surface-variant">Admission</dt>
              <dd className="font-semibold">{ticket.tierName}</dd>
            </div>
            {holderName && (
              <div className="col-span-2">
                <dt className="text-on-surface-variant">Holder</dt>
                <dd className="font-semibold">{holderName}</dd>
              </div>
            )}
            <div className="col-span-2">
              <dt className="text-on-surface-variant">Ticket ID</dt>
              <dd className="break-all font-mono text-xs">{ticket.id}</dd>
            </div>
          </dl>
          <p className="flex items-center gap-2 text-center text-sm text-on-surface-variant">
            <Icon name="light_mode" className="text-primary" /> Turn your brightness up at the gate. Screenshots of resold tickets stop working.
          </p>
        </div>
      )}
    </Dialog>
  );
}
