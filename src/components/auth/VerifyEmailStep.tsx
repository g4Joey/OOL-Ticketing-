"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { isOtpCode } from "@/lib/domain/auth-links";
import { useToast } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";
import { Field, FormAlert } from "./Field";

const RESEND_SECONDS = 60;

/**
 * Shown after sign-up (and when signing in to an unconfirmed account).
 * The code path matters on iPhone: the email link opens in Safari or the mail
 * app's browser, never inside the Home Screen app, so typing the code here
 * is the only way to confirm without leaving the installed app.
 */
export function VerifyEmailStep({
  email,
  redirectTo,
  onStartOver,
  resendNow = false,
}: {
  email: string;
  redirectTo: string;
  onStartOver: () => void;
  /** Allow an immediate resend (the original email may be long gone). */
  resendNow?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const { verifyEmailCode, resendConfirmation } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(resendNow ? 0 : RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOtpCode(code)) {
      setError("Enter the code from the email. It's 6 or more digits.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await verifyEmailCode(email, code);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.show("Welcome to VibePass!", "success");
    router.replace(redirectTo);
    router.refresh();
  };

  const resend = async () => {
    setNotice(null);
    setError(null);
    const res = await resendConfirmation(email);
    if (!res.ok) setError(res.error);
    else {
      setNotice(res.message ?? "Sent.");
      setWait(RESEND_SECONDS);
    }
  };

  return (
    <form onSubmit={verify} noValidate className="space-y-5">
      <span className="grid size-16 place-items-center rounded-full bg-primary-container text-on-primary-fixed" aria-hidden="true">
        <Icon name="mark_email_read" size={32} />
      </span>
      <div className="space-y-1">
        <h2 className="font-display text-xl font-bold">Check your email</h2>
        <p className="text-on-surface-variant">
          We sent a confirmation email to <strong className="break-all text-on-surface">{email}</strong>. Tap the button in it, or enter
          the code from the email here.
        </p>
      </div>

      {error && <FormAlert>{error}</FormAlert>}
      {notice && <FormAlert tone="success">{notice}</FormAlert>}

      <Field
        label="Confirmation code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        maxLength={10}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className="tracking-[0.3em]"
        autoFocus
      />
      <button type="submit" disabled={busy} aria-busy={busy} className={buttonClass("primary", "lg", "w-full")}>
        {busy ? "Checking…" : "Confirm email"}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={resend}
          disabled={wait > 0}
          className="min-h-11 font-semibold text-primary underline-offset-2 hover:underline disabled:text-on-surface-variant disabled:no-underline"
        >
          {wait > 0 ? `Send a new email in ${wait}s` : "Send a new email"}
        </button>
        <button type="button" onClick={onStartOver} className="min-h-11 font-semibold text-on-surface-variant underline-offset-2 hover:underline">
          Use a different email
        </button>
      </div>
      <p className="text-sm text-on-surface-variant">Can&apos;t find it? Check your spam or junk folder.</p>
    </form>
  );
}
