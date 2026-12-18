import type { Metadata } from "next";
import { getSupabaseServer } from "@/lib/supabase/server";
import { AuditLogTable, type AuditLog } from "@/components/admin/AuditLogTable";

export const metadata: Metadata = { title: "Audit log" };

export default async function LogsPage() {
  const supabase = await getSupabaseServer();
  const { data } = supabase
    ? await supabase.from("admin_logs").select("id, admin_email, action, target_type, target_id, details, ip_address, created_at").order("created_at", { ascending: false }).limit(300)
    : { data: [] };
  return (
    <>
      <h1 className="font-display text-2xl font-bold md:text-3xl">Audit log</h1>
      <p className="mb-6 mt-1 text-on-surface-variant">Written by the database on every change — it can&apos;t be edited from the app.</p>
      <AuditLogTable logs={(data ?? []) as AuditLog[]} />
    </>
  );
}
