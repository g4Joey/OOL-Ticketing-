import type { Metadata } from "next";
import Link from "next/link";
import { safeRedirectPath } from "@/lib/domain/redirect";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ redirect?: string; type?: string }> }) {
  const sp = await searchParams;
  const redirectTo = safeRedirectPath(sp.redirect, "/");
  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free, takes a minute, and keeps your tickets safe."
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/auth/login?redirect=${encodeURIComponent(redirectTo)}`} className="font-semibold text-primary underline-offset-2 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <SignupForm redirectTo={redirectTo} initialType={sp.type === "organizer" ? "organizer" : "attendee"} />
    </AuthLayout>
  );
}
