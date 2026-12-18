"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { signupSchema } from "@/lib/domain/validation";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";
import { Field, FormAlert } from "./Field";

type Values = { fullName: string; email: string; phone: string; password: string; confirmPassword: string; orgName: string };
type Errors = Partial<Record<keyof Values, string>>;

const TYPES = [
  { id: "attendee", icon: "confirmation_number", title: "Going to events", detail: "Buy, store and resell tickets" },
  { id: "organizer", icon: "campaign", title: "Hosting events", detail: "Sell tickets and scan at the gate" },
] as const;

export function SignupForm({ redirectTo, initialType }: { redirectTo: string; initialType: "attendee" | "organizer" }) {
  const router = useRouter();
  const { signUp, isDemo } = useAuth();
  const [accountType, setAccountType] = useState<"attendee" | "organizer">(initialType);
  const [v, setV] = useState<Values>({ fullName: "", email: "", phone: "", password: "", confirmPassword: "", orgName: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signupSchema.safeParse({ ...v, accountType, orgName: accountType === "organizer" ? v.orgName : undefined });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof Values] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError(null);
    setBusy(true);
    const d = parsed.data;
    const res = await signUp({ email: d.email, password: d.password, fullName: d.fullName, phone: d.phone, accountType: d.accountType, orgName: d.orgName });
    setBusy(false);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    if (res.message) {
      setDone(res.message);
      return;
    }
    router.replace(redirectTo);
    router.refresh();
  };

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary-container text-on-primary-fixed" aria-hidden="true">
          <Icon name="mark_email_read" size={32} />
        </span>
        <FormAlert tone="success">{done}</FormAlert>
        <Link href="/auth/login" className={buttonClass("secondary", "lg", "w-full")}>
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {isDemo && <FormAlert tone="info">Demo mode — account creation is disabled until Supabase is configured.</FormAlert>}
      {formError && <FormAlert>{formError}</FormAlert>}

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">I&apos;m mainly…</legend>
        <div className="grid grid-cols-2 gap-3">
          {TYPES.map((t) => (
            <label
              key={t.id}
              className={`relative flex cursor-pointer flex-col gap-1 rounded-2xl border p-4 transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary ${
                accountType === t.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-outline-variant hover:border-primary"
              }`}
            >
              <input type="radio" name="accountType" value={t.id} checked={accountType === t.id} onChange={() => setAccountType(t.id)} className="sr-only" />
              <Icon name={t.icon} className="text-primary" filled={accountType === t.id} />
              <span className="font-semibold">{t.title}</span>
              <span className="text-sm text-on-surface-variant">{t.detail}</span>
            </label>
          ))}
        </div>
        {accountType === "organizer" && (
          <p className="mt-2 text-sm text-on-surface-variant">Organizer events are reviewed by our team before they go live.</p>
        )}
      </fieldset>

      <Field label="Full name" autoComplete="name" value={v.fullName} onChange={set("fullName")} error={errors.fullName} required />
      {accountType === "organizer" && (
        <Field label="Organisation or brand name" autoComplete="organization" value={v.orgName} onChange={set("orgName")} error={errors.orgName} required />
      )}
      <Field
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        value={v.email}
        onChange={set("email")}
        error={errors.email}
        required
      />
      <Field
        label="Phone number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="024 123 4567"
        value={v.phone}
        onChange={set("phone")}
        error={errors.phone}
        hint="Ghana number, used for order updates."
        required
      />
      <Field
        label="Password"
        type="password"
        autoComplete="new-password"
        value={v.password}
        onChange={set("password")}
        error={errors.password}
        hint="At least 8 characters. Avoid common passwords."
        required
      />
      <Field
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        value={v.confirmPassword}
        onChange={set("confirmPassword")}
        error={errors.confirmPassword}
        required
      />

      <button type="submit" disabled={busy || isDemo} aria-busy={busy} className={buttonClass("primary", "lg", "w-full")}>
        {busy ? "Creating account…" : "Create account"}
      </button>
      <p className="text-center text-xs text-on-surface-variant">
        By continuing you agree to our{" "}
        <Link href="/terms" className="font-semibold text-primary underline underline-offset-2">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-semibold text-primary underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  );
}
