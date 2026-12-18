"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { loginSchema } from "@/lib/domain/validation";
import { buttonClass } from "@/lib/ui";
import { Field, FormAlert } from "./Field";
import { VerifyEmailStep } from "./VerifyEmailStep";

export function LoginForm({ redirectTo, linkError }: { redirectTo: string; linkError: boolean }) {
  const router = useRouter();
  const { signIn, isDemo } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(linkError ? "That link is invalid or has expired. Please request a new one." : null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const fieldErrors: typeof errors = {};
      for (const issue of parsed.error.issues) fieldErrors[issue.path[0] as "email" | "password"] ??= issue.message;
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setBusy(true);
    const res = await signIn(parsed.data.email, parsed.data.password);
    if (!res.ok) {
      setBusy(false);
      if (res.unconfirmed) {
        setFormError(null);
        setUnconfirmed(parsed.data.email);
        return;
      }
      setFormError(res.error);
      return;
    }
    // Full refresh of server components so guards and headers see the new session.
    router.replace(redirectTo);
    router.refresh();
  };

  if (unconfirmed) {
    return <VerifyEmailStep email={unconfirmed} redirectTo={redirectTo} onStartOver={() => setUnconfirmed(null)} resendNow />;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {isDemo && <FormAlert tone="info">Demo mode — sign-in is disabled until Supabase is configured.</FormAlert>}
      {formError && <FormAlert>{formError}</FormAlert>}
      <Field
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
        required
      />
      <div>
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          required
        />
        <div className="mt-2 text-right">
          <Link href="/auth/forgot-password" className="inline-block min-h-11 py-3 text-sm font-semibold text-primary underline-offset-2 hover:underline">
            Forgot password?
          </Link>
        </div>
      </div>
      <button type="submit" disabled={busy || isDemo} aria-busy={busy} className={buttonClass("primary", "lg", "w-full")}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
