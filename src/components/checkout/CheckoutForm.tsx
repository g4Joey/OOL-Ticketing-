"use client";

import { useId, useMemo, useState } from "react";
import { calculateOrderTotals } from "@/lib/domain/pricing";
import { formatCurrency } from "@/lib/domain/money";
import { emailSchema, phoneSchema } from "@/lib/domain/validation";
import { StepIndicator } from "@/components/ui/StepIndicator";
import { Icon } from "@/components/ui/Icon";
import { buttonClass, cardClass, inputClass, labelClass } from "@/lib/ui";

interface Line {
  label: string;
  unitPrice: number;
  quantity: number;
}

export type CheckoutSummary =
  | { kind: "primary"; eventId: string; cart: Record<string, number>; eventTitle: string; eventDate: string; venue: string; imageUrl?: string; lines: Line[] }
  | { kind: "resale"; listingId: string; eventTitle: string; eventDate: string; venue: string; imageUrl?: string; lines: Line[] };

const METHODS = [
  { icon: "smartphone", label: "Mobile Money", detail: "MTN MoMo, Telecel Cash, AT Money" },
  { icon: "credit_card", label: "Card", detail: "Visa, Mastercard, Verve" },
  { icon: "account_balance", label: "Bank & USSD", detail: "Pay from your bank app or *dial code" },
];

export function CheckoutForm({
  summary,
  defaultEmail,
  defaultPhone,
  initialError,
}: {
  summary: CheckoutSummary;
  defaultEmail: string;
  defaultPhone: string;
  initialError: string | null;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState(defaultPhone);
  const [errors, setErrors] = useState<{ email?: string; phone?: string }>({});
  const [formError, setFormError] = useState<string | null>(initialError);
  const [submitting, setSubmitting] = useState(false);
  const ids = { email: useId(), phone: useId(), emailErr: useId(), phoneErr: useId() };

  const totals = useMemo(() => calculateOrderTotals(summary.lines), [summary.lines]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = emailSchema.safeParse(email);
    const ph = phoneSchema.safeParse(phone);
    const next = {
      email: em.success ? undefined : em.error.issues[0]?.message,
      phone: ph.success ? undefined : ph.error.issues[0]?.message,
    };
    setErrors(next);
    if (next.email || next.phone) {
      document.getElementById(next.email ? ids.email : ids.phone)?.focus();
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const body =
        summary.kind === "primary"
          ? { kind: "primary", eventId: summary.eventId, cart: summary.cart, email, phone }
          : { kind: "resale", listingId: summary.listingId, email, phone };
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { authorizationUrl?: string; error?: string };
      if (!res.ok || !data.authorizationUrl) {
        setFormError(data.error ?? "We couldn't start checkout. Please try again.");
        setSubmitting(false);
        return;
      }
      // Hand off to Paystack's hosted, PCI-DSS compliant payment page.
      window.location.assign(data.authorizationUrl);
    } catch {
      setFormError("You appear to be offline. Check your connection and try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <StepIndicator current={2} />

      {formError && (
        <div role="alert" className="flex gap-2 rounded-2xl bg-error-container px-4 py-3 text-sm text-on-error-container">
          <Icon name="error" /> <p>{formError}</p>
        </div>
      )}

      <section className={`${cardClass} overflow-hidden`} aria-labelledby="order-title">
        <div className="flex gap-4 p-5">
          {summary.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={summary.imageUrl} alt="" className="size-16 shrink-0 rounded-2xl object-cover" />
          )}
          <div className="min-w-0">
            <h2 id="order-title" className="font-display text-base font-bold leading-snug">
              {summary.eventTitle}
            </h2>
            <p className="text-sm text-on-surface-variant">{summary.eventDate}</p>
            <p className="text-sm text-on-surface-variant">{summary.venue}</p>
          </div>
        </div>
        <dl className="space-y-2 border-t border-dashed border-outline-variant bg-surface-container-low px-5 py-4 text-sm">
          {summary.lines.map((l) => (
            <div key={l.label} className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">
                {l.quantity} × {l.label}
              </dt>
              <dd className="font-medium">{formatCurrency(l.unitPrice * l.quantity)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">Service fee (5%)</dt>
            <dd>{formatCurrency(totals.fees)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">Processing fee</dt>
            <dd>{formatCurrency(totals.processingFee)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-outline-variant/60 pt-2 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatCurrency(totals.total)}</dd>
          </div>
        </dl>
      </section>

      <form onSubmit={submit} noValidate className="space-y-6">
        <fieldset className={`${cardClass} space-y-4 p-5`}>
          <legend className="sr-only">Contact details</legend>
          <h2 className="font-display text-base font-bold" aria-hidden="true">
            Where should we send your tickets?
          </h2>
          <div>
            <label htmlFor={ids.email} className={labelClass}>
              Email
            </label>
            <input
              id={ids.email}
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? ids.emailErr : undefined}
              className={inputClass}
            />
            {errors.email && (
              <p id={ids.emailErr} className="mt-1.5 text-sm text-error">
                {errors.email}
              </p>
            )}
          </div>
          <div>
            <label htmlFor={ids.phone} className={labelClass}>
              Phone number
            </label>
            <input
              id={ids.phone}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="024 123 4567"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? ids.phoneErr : `${ids.phone}-hint`}
              className={inputClass}
            />
            {errors.phone ? (
              <p id={ids.phoneErr} className="mt-1.5 text-sm text-error">
                {errors.phone}
              </p>
            ) : (
              <p id={`${ids.phone}-hint`} className="mt-1.5 text-sm text-on-surface-variant">
                For order updates. Use your MoMo number if paying by Mobile Money.
              </p>
            )}
          </div>
        </fieldset>

        <section className={`${cardClass} p-5`} aria-labelledby="pay-title">
          <h2 id="pay-title" className="mb-3 font-display text-base font-bold">
            Payment
          </h2>
          <p className="mb-3 text-sm text-on-surface-variant">You&apos;ll choose how to pay on Paystack&apos;s secure page:</p>
          <ul className="grid gap-2 sm:grid-cols-3">
            {METHODS.map((m) => (
              <li key={m.label} className="flex items-center gap-3 rounded-2xl bg-surface-container-low p-3 sm:flex-col sm:items-start">
                <Icon name={m.icon} className="text-primary" />
                <div>
                  <p className="text-sm font-semibold">{m.label}</p>
                  <p className="text-xs text-on-surface-variant">{m.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-3">
          <button type="submit" disabled={submitting} aria-busy={submitting} className={buttonClass("primary", "lg", "w-full")}>
            {submitting ? (
              <>
                <Icon name="progress_activity" className="animate-spin" /> Securing your tickets…
              </>
            ) : (
              <>
                <Icon name="lock" /> Pay {formatCurrency(totals.total)}
              </>
            )}
          </button>
          <p className="text-center text-xs text-on-surface-variant">
            Tickets are held for 15 minutes while you pay. Payments are processed by Paystack — VibePass never sees your card number or MoMo PIN. By
            paying you agree to our{" "}
            <a href="/terms" className="font-semibold text-primary underline underline-offset-2">
              terms
            </a>
            .
          </p>
        </div>
      </form>
    </div>
  );
}
