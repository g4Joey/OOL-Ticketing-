import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrder } from "@/lib/data/account";
import { formatCurrency } from "@/lib/domain/money";
import { PageShell } from "@/components/layout/PageShell";
import { StepIndicator } from "@/components/ui/StepIndicator";
import { Icon } from "@/components/ui/Icon";
import { Celebrate } from "@/components/confirmation/Celebrate";
import { RefreshWhilePending } from "@/components/confirmation/RefreshWhilePending";
import { PrintButton } from "@/components/confirmation/PrintButton";
import { buttonClass, cardClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };

const STATES = {
  paid: { icon: "check_circle", title: "You're going!", tone: "bg-(image:--gradient-brand) text-on-primary" },
  pending: { icon: "hourglass_top", title: "Confirming your payment…", tone: "bg-warning-container text-on-warning-container" },
  needs_refund: { icon: "currency_exchange", title: "Payment received — refund on the way", tone: "bg-warning-container text-on-warning-container" },
  failed: { icon: "error", title: "Payment not completed", tone: "bg-error-container text-on-error-container" },
  expired: { icon: "timer_off", title: "Your ticket hold expired", tone: "bg-surface-container-high text-on-surface" },
} as const;

export default async function ConfirmationPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const result = await getOrder(orderId);
  if (!result) notFound();
  const { order, tickets } = result;
  const state = STATES[order.status as keyof typeof STATES] ?? STATES.failed;

  return (
    <PageShell variant="task" title="Order" backHref="/tickets" hideBottomNav width="narrow">
      {order.status === "paid" && <Celebrate />}
      {order.status === "pending" && <RefreshWhilePending />}
      <div className="space-y-6 px-4 py-6">
        <div className="no-print">
          <StepIndicator current={order.status === "paid" ? 4 : 3} />
        </div>

        <section className={`rounded-[2rem] p-6 text-center ${state.tone}`} aria-live="polite">
          <Icon name={state.icon} size={48} filled className="mx-auto" />
          <h1 className="mt-3 font-display text-2xl font-extrabold">{state.title}</h1>
          <p className="mt-1 text-sm opacity-90">
            {order.status === "paid" && `${order.ticketCount} ticket${order.ticketCount === 1 ? "" : "s"} for ${order.eventTitle}. A receipt was sent to ${order.receiptEmail}.`}
            {order.status === "pending" && "This usually takes a few seconds. You can leave this page — your tickets will appear in My Tickets."}
            {order.status === "needs_refund" && "The tickets sold out while your payment was processing. You'll be refunded in full within 5–7 business days."}
            {order.status === "failed" && "You have not been charged. Your tickets have been released."}
            {order.status === "expired" && "You didn't complete payment within 15 minutes, so the tickets were released."}
          </p>
        </section>

        <section className={`${cardClass} overflow-hidden`} aria-labelledby="receipt-title">
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <h2 id="receipt-title" className="font-display text-base font-bold">
              Receipt
            </h2>
            <span className="font-mono text-sm text-on-surface-variant">{order.reference}</span>
          </div>
          <dl className="space-y-2 px-5 py-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">Event</dt>
              <dd className="text-right font-medium">{order.eventTitle}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">Tickets</dt>
              <dd className="text-right font-medium">{order.ticketSummary}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">Subtotal</dt>
              <dd>{formatCurrency(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">Fees</dt>
              <dd>{formatCurrency(order.fees + order.processingFee)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-outline-variant/60 pt-2 text-base font-bold">
              <dt>Total {order.status === "paid" ? "paid" : ""}</dt>
              <dd>{formatCurrency(order.total)}</dd>
            </div>
            {order.paymentMethod && (
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Paid with</dt>
                <dd className="capitalize">{order.paymentMethod.replace(/_/g, " ")}</dd>
              </div>
            )}
          </dl>
        </section>

        <div className="no-print flex flex-col gap-3 sm:flex-row">
          {order.status === "paid" ? (
            <>
              <Link href="/tickets" className={buttonClass("primary", "lg", "flex-1")}>
                <Icon name="qr_code_2" /> View my tickets
              </Link>
              {order.eventId && (
                <a href={`/events/${order.eventId}/calendar.ics`} className={buttonClass("secondary", "lg", "flex-1")}>
                  <Icon name="event" /> Add to calendar
                </a>
              )}
            </>
          ) : (
            <Link href={order.eventId ? `/events/${order.eventId}` : "/"} className={buttonClass("primary", "lg", "flex-1")}>
              {order.status === "pending" ? "Keep browsing" : "Try again"}
            </Link>
          )}
        </div>
        {order.status === "paid" && (
          <div className="no-print flex justify-center">
            <PrintButton />
          </div>
        )}
        {tickets.length > 0 && (
          <p className="text-center text-sm text-on-surface-variant">
            Tip: open My Tickets once while online — your QR codes are then saved for offline entry.
          </p>
        )}
      </div>
    </PageShell>
  );
}
