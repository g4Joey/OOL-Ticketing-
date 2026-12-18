import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { isAdminRole, isStaffRole, isSuperAdminRole } from "@/lib/domain/roles";
import { PageShell } from "@/components/layout/PageShell";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Organizer portal", template: "%s · Organizer portal" }, robots: { index: false } };

/** Defence in depth: proxy.ts guards these routes too, and RLS guards the data. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/auth/login?redirect=/admin");
  if (!isStaffRole(user.role)) redirect("/?denied=1");
  return (
    <PageShell width="wide">
      <div className="px-4 py-6 md:px-6">
        <AdminNav isAdmin={isAdminRole(user.role)} isSuperAdmin={isSuperAdminRole(user.role)} />
        <div className="mt-6">{children}</div>
      </div>
    </PageShell>
  );
}
