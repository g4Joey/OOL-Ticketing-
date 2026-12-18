import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { listMyOrders } from "@/lib/data/account";
import { formatCurrency } from "@/lib/domain/money";
import { isStaffRole } from "@/lib/domain/roles";
import { PageShell } from "@/components/layout/PageShell";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProfileForm } from "@/components/dashboard/ProfileForm";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { buttonClass, cardClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Profile", robots: { index: false } };

const STATUS_LABEL: Record<string, string> = { member: "Member", insider: "Insider", vip: "VIP" };

const ORDER_BADGE: Record<string, string> = {
  paid: "bg-primary-container text-on-primary-fixed",
  pending: "bg-warning-container text-on-warning-container",
  needs_refund: "bg-warning-container text-on-warning-container",
  refunded: "bg-surface-container-high text-on-surface-variant",
  failed: "bg-error-container text-on-error-container",
  expired: "bg-surface-container-high text-on-surface-variant",
  cancelled: "bg-surface-container-high text-on-surface-variant",
};

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" });

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/auth/login?redirect=/dashboard");
  const [orders, sp] = await Promise.all([listMyOrders(user.id), searchParams]);
  const visibleOrders = orders.filter((o) => o.status !== "expired" || o.paidAt);

  return (
    <PageShell width="default">
      <div className="space-y-6 px-4 py-6 md:px-6">
        {sp.password === "updated" && (
          <p role="status" className="flex items-center gap-2 rounded-2xl bg-primary-container/40 px-4 py-3 text-sm text-on-primary-fixed">
            <Icon name="check_circle" /> Your password was updated.
          </p>
        )}

        <section className="overflow-hidden rounded-[2rem] bg-(image:--gradient-brand) p-6 text-on-primary" aria-labelledby="profile-title">
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white/15 font-display text-2xl font-bold" aria-hidden="true">
              {(user.fullName || user.email).charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 id="profile-title" className="truncate font-display text-2xl font-bold">
                {user.fullName || "Your profile"}
              </h1>
              <p className="truncate text-white/85">{user.email}</p>
            </div>
          </div>
          <div className="mt-6 rounded-3xl bg-white/10 p-4 backdrop-blur">
            <div className="flex items-baseline justify-between">
              <p className="font-semibold">{STATUS_LABEL[user.status] ?? "Member"} status</p>
              <p className="font-display text-xl font-bold">{user.loyaltyPoints.toLocaleString()} pts</p>
            </div>
            <p className="mt-1 text-sm text-white/85">You earn 1 loyalty point for every ₵10 you spend on VibePass.</p>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <section aria-labelledby="orders-title">
            <h2 id="orders-title" className="mb-3 font-display text-lg font-bold">
              Order history
            </h2>
            {visibleOrders.length === 0 ? (
              <EmptyState icon="receipt_long" title="No orders yet" action={<Link href="/" className={buttonClass("primary")}>Find events</Link>}>
                Your purchases and receipts will appear here.
              </EmptyState>
            ) : (
              <ul className={`${cardClass} divide-y divide-outline-variant/60`}>
                {visibleOrders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/confirmation/${o.id}`} className="flex items-center gap-4 p-4 hover:bg-surface-container-low">
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary" aria-hidden="true">
                        <Icon name={o.kind === "resale" ? "sync_alt" : "confirmation_number"} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{o.eventTitle}</p>
                        <p className="truncate text-sm text-on-surface-variant">
                          {dateFmt.format(new Date(o.createdAt))} · {o.ticketSummary}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-semibold">{formatCurrency(o.total)}</p>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${ORDER_BADGE[o.status] ?? ""}`}>
                          {o.status.replace("_", " ")}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="space-y-6">
            <section className={`${cardClass} p-5`} aria-labelledby="details-title">
              <h2 id="details-title" className="mb-4 font-display text-lg font-bold">
                Account details
              </h2>
              <ProfileForm initial={{ fullName: user.fullName, phone: user.phone }} />
            </section>

            <nav className={`${cardClass} p-2`} aria-label="Account shortcuts">
              {[
                ...(isStaffRole(user.role) ? [{ href: "/admin", icon: "admin_panel_settings", label: "Organizer portal" }] : []),
                { href: "/tickets", icon: "confirmation_number", label: "My tickets" },
                { href: "/auth/reset-password", icon: "password", label: "Change password" },
                { href: "/help", icon: "help", label: "Help & FAQ" },
                { href: "/privacy", icon: "shield", label: "Privacy" },
              ].map((item) => (
                <Link key={item.href} href={item.href} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 font-medium hover:bg-surface-container">
                  <Icon name={item.icon} className="text-primary" />
                  <span className="flex-1">{item.label}</span>
                  <Icon name="chevron_right" className="text-on-surface-variant" />
                </Link>
              ))}
              <SignOutButton />
            </nav>
          </aside>
        </div>
      </div>
    </PageShell>
  );
}
