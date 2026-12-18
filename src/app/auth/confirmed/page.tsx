import type { Metadata } from "next";
import Link from "next/link";
import { safeRedirectPath } from "@/lib/domain/redirect";
import { getSessionUser } from "@/lib/supabase/server";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Email confirmed", robots: { index: false } };

export default async function ConfirmedPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const destination = safeRedirectPath(next, "/");
  const user = await getSessionUser();
  const firstName = user?.fullName.split(" ")[0];

  return (
    <AuthLayout title={firstName ? `You're in, ${firstName}!` : "Email confirmed"} subtitle="Your VibePass account is ready.">
      <div className="space-y-6">
        <span className="grid size-16 place-items-center rounded-full bg-primary-container text-on-primary-fixed" aria-hidden="true">
          <Icon name="check_circle" size={32} filled />
        </span>
        <Link href={destination} className={buttonClass("primary", "lg", "w-full")}>
          {destination === "/" ? "Explore events" : "Continue"} <Icon name="arrow_forward" />
        </Link>
        {/* iOS keeps Home Screen apps' storage separate from Safari, so a
            session created here doesn't reach the installed app. */}
        <div className="flex gap-3 rounded-2xl bg-surface-container px-4 py-3 text-sm text-on-surface-variant">
          <Icon name="install_mobile" className="mt-0.5 text-primary" />
          <p>
            Using VibePass from your Home Screen? Open it there and sign in with the same email and password. iPhone keeps
            Home Screen apps separate from Safari.
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
