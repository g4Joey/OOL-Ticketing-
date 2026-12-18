import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { HERO_IMAGE } from "@/lib/brand";

/** Split layout: brand panel on desktop, compact header on phones. */
export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-background md:grid-cols-2">
      <aside className="relative hidden overflow-hidden md:block" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-(image:--gradient-scrim)" />
        <div className="absolute inset-0 bg-(image:--gradient-glow) mix-blend-screen" />
        <div className="absolute inset-x-10 bottom-12 text-white">
          <p className="font-display text-4xl font-extrabold leading-tight">
            Every ticket verified.
            <br />
            <span className="bg-(image:--gradient-accent) bg-clip-text text-transparent">Every entry instant.</span>
          </p>
          <p className="mt-3 max-w-sm text-white/85">Pay with MoMo or card. Your tickets live on your phone and work even without signal.</p>
        </div>
      </aside>

      <main id="main" className="flex flex-col px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] md:justify-center md:px-12">
        <div className="mx-auto w-full max-w-md">
          <Link href="/" className="mb-8 inline-flex items-center gap-2 font-display text-xl font-bold text-primary" aria-label="VibePass home">
            <span className="grid size-9 place-items-center rounded-xl bg-(image:--gradient-brand) text-on-primary" aria-hidden="true">
              <Icon name="confirmation_number" size={20} filled />
            </span>
            VibePass
          </Link>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-on-surface">{title}</h1>
          {subtitle && <p className="mt-2 text-on-surface-variant">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-on-surface-variant">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
