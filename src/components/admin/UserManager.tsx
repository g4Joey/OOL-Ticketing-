"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { AuthUser } from "@/lib/types";
import type { UserRole } from "@/lib/domain/roles";
import { createUserSchema, firstError } from "@/lib/domain/validation";
import { useToast } from "@/components/ui/Toast";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { Field, FormAlert } from "@/components/auth/Field";
import { buttonClass, cardClass, inputClass, labelClass } from "@/lib/ui";

const ROLE_LABEL: Record<UserRole, string> = { attendee: "Attendee", organizer: "Organizer", admin: "Admin", super_admin: "Super admin" };
const ASSIGNABLE: UserRole[] = ["attendee", "organizer", "admin"];

async function call(method: "POST" | "PATCH", body: unknown) {
  const res = await fetch("/api/admin/users", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  return res.ok ? null : data.error ?? "Request failed.";
}

export function UserManager({ users, currentUserId }: { users: AuthUser[]; currentUserId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", role: "organizer" as UserRole });
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? users.filter((u) => `${u.fullName} ${u.email} ${u.role}`.toLowerCase().includes(s)) : users;
  }, [users, q]);

  const changeRole = async (u: AuthUser, role: UserRole) => {
    const err = await call("PATCH", { userId: u.id, role });
    if (err) toast.show(err, "error");
    else {
      toast.show(`${u.fullName || u.email} is now ${ROLE_LABEL[role]}`, "success");
      router.refresh();
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createUserSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(firstError(parsed.error));
      return;
    }
    setBusy(true);
    const err = await call("POST", form);
    setBusy(false);
    if (err) {
      setFormError(err);
      return;
    }
    toast.show("Account created", "success");
    setCreating(false);
    setForm({ fullName: "", email: "", phone: "", password: "", role: "organizer" });
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="min-w-60 flex-1">
          <label htmlFor="user-search" className="sr-only">
            Search users
          </label>
          <input id="user-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email or role" className={inputClass} />
        </div>
        <button type="button" onClick={() => setCreating(true)} className={buttonClass("primary", "lg")}>
          <Icon name="person_add" /> New account
        </button>
      </div>

      <ul className={`${cardClass} divide-y divide-outline-variant/60`}>
        {shown.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-4 p-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 font-display font-bold text-primary" aria-hidden="true">
              {(u.fullName || u.email).charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{u.fullName || "—"}</p>
              <p className="truncate text-sm text-on-surface-variant">{u.email}</p>
            </div>
            {u.role === "super_admin" || u.id === currentUserId ? (
              <span className="rounded-full bg-inverse-surface px-3 py-1 text-xs font-semibold text-inverse-on-surface">{ROLE_LABEL[u.role]}</span>
            ) : (
              <div>
                <label htmlFor={`role-${u.id}`} className="sr-only">
                  Role for {u.email}
                </label>
                <select id={`role-${u.id}`} value={u.role} onChange={(e) => changeRole(u, e.target.value as UserRole)} className={`${inputClass} min-h-11 w-40`}>
                  {ASSIGNABLE.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </li>
        ))}
      </ul>

      <Dialog open={creating} title="Create account" description="The user can sign in immediately and should change this password." onClose={() => setCreating(false)} size="md">
        <form onSubmit={create} noValidate className="space-y-4">
          {formError && <FormAlert>{formError}</FormAlert>}
          <Field label="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} autoComplete="off" />
          <Field label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="off" />
          <Field label="Phone (optional)" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="off" />
          <Field label="Temporary password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" hint="At least 8 characters." />
          <div>
            <label htmlFor="new-role" className={labelClass}>
              Role
            </label>
            <select id="new-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className={inputClass}>
              {ASSIGNABLE.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={busy} className={buttonClass("primary", "lg", "w-full")}>
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
      </Dialog>
    </div>
  );
}
