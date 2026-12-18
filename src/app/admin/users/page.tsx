import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser, getSupabaseServer } from "@/lib/supabase/server";
import { isSuperAdminRole } from "@/lib/domain/roles";
import { mapProfileRow, PROFILE_SELECT, type ProfileRow } from "@/lib/data/profile";
import { UserManager } from "@/components/admin/UserManager";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) redirect("/admin");
  const supabase = await getSupabaseServer();
  const { data } = supabase ? await supabase.from("profiles").select(PROFILE_SELECT).order("created_at", { ascending: false }).limit(500) : { data: [] };
  const users = ((data ?? []) as ProfileRow[]).map((p) => mapProfileRow(p));
  return (
    <>
      <h1 className="font-display text-2xl font-bold md:text-3xl">Users</h1>
      <p className="mb-6 mt-1 text-on-surface-variant">Create staff accounts and manage roles. Every change is audited.</p>
      <UserManager users={users} currentUserId={user.id} />
    </>
  );
}
