"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { emailSchema, passwordSchema } from "@/lib/domain/validation";
import { buttonClass } from "@/lib/ui";
import { Field, FormAlert } from "./Field";

export function ForgotPasswordForm() {
  const { requestPasswordReset, isDemo } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    setBusy(true);
    const res = await requestPasswordReset(parsed.data);
    setBusy(false);
    setResult(res.ok ? { tone: "success", text: res.message ?? "Check your inbox." } : { tone: "error", text: res.error });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {result && <FormAlert tone={result.tone}>{result.text}</FormAlert>}
      <Field label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} required />
      <button type="submit" disabled={busy || isDemo} className={buttonClass("primary", "lg", "w-full")}>
        {busy ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const { updatePassword } = useAuth();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ pw?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(pw);
    const next = { pw: parsed.success ? undefined : parsed.error.issues[0]?.message, confirm: pw === confirm ? undefined : "Passwords do not match." };
    setErrors(next);
    if (next.pw || next.confirm) return;
    setBusy(true);
    const res = await updatePassword(pw);
    setBusy(false);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    router.replace("/dashboard?password=updated");
    router.refresh();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {formError && <FormAlert>{formError}</FormAlert>}
      <Field label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errors.pw} hint="At least 8 characters." />
      <Field label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
      <button type="submit" disabled={busy} className={buttonClass("primary", "lg", "w-full")}>
        {busy ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}
