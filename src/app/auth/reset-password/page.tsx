import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { ResetPasswordForm } from "@/components/auth/PasswordForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

/** Reached from the emailed link (via /auth/callback, which signs the user in). */
export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/auth/login?error=link");
  return (
    <AuthLayout title="Choose a new password" subtitle={`For ${user.email}`}>
      <ResetPasswordForm />
    </AuthLayout>
  );
}
