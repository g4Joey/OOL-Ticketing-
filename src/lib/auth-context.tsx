"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isAdminRole, isStaffRole, isSuperAdminRole } from "@/lib/domain/roles";
import { mapProfileRow, PROFILE_SELECT, type ProfileRow } from "@/lib/data/profile";
import type { AuthUser } from "@/lib/types";
import { clearOfflineData } from "@/lib/offline-tickets";
import { publicEnv } from "@/lib/env";

type Result = { ok: true; message?: string; needsConfirmation?: boolean } | { ok: false; error: string; unconfirmed?: boolean };

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  accountType: "attendee" | "organizer";
  orgName?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  /** True while the browser re-validates the session after hydration. */
  loading: boolean;
  /** No Supabase configured: accounts are disabled. */
  isDemo: boolean;
  isAuthenticated: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (input: SignUpInput) => Promise<Result>;
  /** Confirm a new account with the code from the confirmation email (works inside the installed app). */
  verifyEmailCode: (email: string, code: string) => Promise<Result>;
  resendConfirmation: (email: string) => Promise<Result>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<Result>;
  updatePassword: (password: string) => Promise<Result>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_ERROR = "Accounts are unavailable in demo mode.";

/** Map Supabase auth errors to friendly copy without leaking account existence. */
function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "Email or password is incorrect.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the link.";
  if (m.includes("expired") || (m.includes("invalid") && m.includes("token"))) return "That code is wrong or has expired. Check the latest email or send a new code.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("pwned") || m.includes("weak")) return "That password is too easy to guess. Please choose another.";
  return "Something went wrong. Please try again.";
}

export function AuthProvider({ initialUser, children }: { initialUser: AuthUser | null; children: ReactNode }) {
  const supabase = getSupabaseBrowser();
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [loading, setLoading] = useState(Boolean(supabase));

  const loadProfile = useCallback(
    async (id: string, email: string) => {
      if (!supabase) return;
      const { data } = await supabase.from("profiles").select(PROFILE_SELECT).eq("id", id).maybeSingle();
      if (data) setUser(mapProfileRow(data as ProfileRow, email));
    },
    [supabase]
  );

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (!data.user) setUser(null);
      else void loadProfile(data.user.id, data.user.email ?? "");
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        setUser(null);
        if (event === "SIGNED_OUT") clearOfflineData();
      }
      else if (event === "SIGNED_IN" || event === "USER_UPDATED") void loadProfile(session.user.id, session.user.email ?? "");
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase, loadProfile]);

  const signIn = useCallback<AuthContextValue["signIn"]>(
    async (email, password) => {
      if (!supabase) return { ok: false, error: DEMO_ERROR };
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        const unconfirmed = error.message.toLowerCase().includes("email not confirmed");
        return { ok: false, error: friendlyAuthError(error.message), unconfirmed };
      }
      await loadProfile(data.user.id, data.user.email ?? "");
      return { ok: true };
    },
    [supabase, loadProfile]
  );

  const signUp = useCallback<AuthContextValue["signUp"]>(
    async (input) => {
      if (!supabase) return { ok: false, error: DEMO_ERROR };
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          // Always the canonical site: preview deployments sit behind Vercel's login wall.
          emailRedirectTo: `${publicEnv.siteUrl || window.location.origin}/auth/callback?next=/`,
          // The DB trigger only honours attendee/organizer — never a privileged role.
          data: {
            full_name: input.fullName,
            phone: input.phone,
            account_type: input.accountType,
            org_name: input.orgName ?? "",
          },
        },
      });
      if (error) return { ok: false, error: friendlyAuthError(error.message) };
      if (!data.session) return { ok: true, needsConfirmation: true };
      await loadProfile(data.session.user.id, data.session.user.email ?? "");
      return { ok: true };
    },
    [supabase, loadProfile]
  );

  const verifyEmailCode = useCallback<AuthContextValue["verifyEmailCode"]>(
    async (email, code) => {
      if (!supabase) return { ok: false, error: DEMO_ERROR };
      const { data, error } = await supabase.auth.verifyOtp({ email, token: code.replace(/\s+/g, ""), type: "email" });
      if (error || !data.session) return { ok: false, error: friendlyAuthError(error?.message ?? "invalid token") };
      await loadProfile(data.session.user.id, data.session.user.email ?? "");
      return { ok: true };
    },
    [supabase, loadProfile]
  );

  const resendConfirmation = useCallback<AuthContextValue["resendConfirmation"]>(
    async (email) => {
      if (!supabase) return { ok: false, error: DEMO_ERROR };
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${publicEnv.siteUrl || window.location.origin}/auth/callback?next=/` },
      });
      if (error) return { ok: false, error: friendlyAuthError(error.message) };
      return { ok: true, message: "We've sent a new email." };
    },
    [supabase]
  );

  const signOut = useCallback(async () => {
    setUser(null);
    clearOfflineData();
    if (supabase) await supabase.auth.signOut();
  }, [supabase]);

  const requestPasswordReset = useCallback<AuthContextValue["requestPasswordReset"]>(
    async (email) => {
      if (!supabase) return { ok: false, error: DEMO_ERROR };
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${publicEnv.siteUrl || window.location.origin}/auth/callback?next=/auth/reset-password`,
      });
      // Same response whether or not the account exists (no user enumeration).
      if (error && !error.message.toLowerCase().includes("not found")) {
        return { ok: false, error: friendlyAuthError(error.message) };
      }
      return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
    },
    [supabase]
  );

  const updatePassword = useCallback<AuthContextValue["updatePassword"]>(
    async (password) => {
      if (!supabase) return { ok: false, error: DEMO_ERROR };
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return { ok: false, error: friendlyAuthError(error.message) };
      return { ok: true };
    },
    [supabase]
  );

  const refreshProfile = useCallback(async () => {
    if (user) await loadProfile(user.id, user.email);
  }, [user, loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isDemo: !supabase,
      isAuthenticated: Boolean(user),
      isStaff: isStaffRole(user?.role),
      isAdmin: isAdminRole(user?.role),
      isSuperAdmin: isSuperAdminRole(user?.role),
      signIn,
      signUp,
      verifyEmailCode,
      resendConfirmation,
      signOut,
      requestPasswordReset,
      updatePassword,
      refreshProfile,
    }),
    [user, loading, supabase, signIn, signUp, verifyEmailCode, resendConfirmation, signOut, requestPasswordReset, updatePassword, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
