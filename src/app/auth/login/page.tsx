import type { Metadata } from "next";
import Link from "next/link";
import { safeRedirectPath } from "@/lib/domain/redirect";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ redirect?: string; reason?: string; error?: string }> }) {
  const sp = await searchParams;
  const redirectTo = safeRedirectPath(sp.redirect, "/");
  return (
    <AuthLayout
      title="Welcome back"
      subtitle={sp.reason === "checkout" ? "Sign in to finish buying your tickets." : "Sign in to see your tickets and orders."}
      footer={
        <>
          New to VibePass?{" "}
          <Link href={`/auth/signup?redirect=${encodeURIComponent(redirectTo)}`} className="font-semibold text-primary underline-offset-2 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm redirectTo={redirectTo} linkError={sp.error === "link"} />
    </AuthLayout>
  );
}
