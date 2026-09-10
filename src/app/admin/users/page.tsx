"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { useAuth, AuthUser, UserRole } from "@/lib/auth-context";

const ROLE_OPTIONS: { value: UserRole; label: string; description: string; icon: string }[] = [
  { value: "admin", label: "Admin", description: "Full platform management access", icon: "shield_person" },
  { value: "organizer", label: "Event Organizer", description: "Can create and manage events", icon: "event_note" },
  { value: "attendee", label: "Ticket Buyer", description: "Standard attendee account", icon: "person" },
];

const ROLE_BADGE_STYLES: Record<string, string> = {
  super_admin: "bg-gradient-to-r from-amber-500 to-orange-500 text-white",
  admin: "bg-primary text-on-primary",
  organizer: "bg-tertiary text-on-tertiary",
  attendee: "bg-secondary-container text-on-secondary-container",
};

export default function AdminUsersPage() {
  const router = useRouter();
  const { user, isSuperAdmin, createUser, fetchAllUsers } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [formFullName, setFormFullName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formConfirmPassword, setFormConfirmPassword] = useState("");
  const [formRole, setFormRole] = useState<UserRole>("admin");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    const data = await fetchAllUsers();
    setUsers(data);
    setIsLoading(false);
  }, [fetchAllUsers]);

  useEffect(() => {
    if (mounted && isSuperAdmin) {
      loadUsers();
    }
  }, [mounted, isSuperAdmin, loadUsers]);

  // Guard: only super_admin
  if (mounted && (!user || !isSuperAdmin)) {
    return (
      <div className="bg-background text-on-background min-h-screen flex flex-col pt-16 pb-12">
        <TopAppBar variant="task" title="Access Denied" />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <span className="material-symbols-outlined text-[48px] text-error mb-3">lock</span>
          <h2 className="font-[family-name:var(--font-montserrat)] text-xl font-bold text-on-surface mb-1">
            Super Admin Only
          </h2>
          <p className="text-xs text-on-surface-variant max-w-xs mb-6">
            This page is restricted to the VibePass Super Administrator.
          </p>
          <Link
            href="/"
            className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-xs font-bold hover:bg-on-primary-fixed-variant transition-all"
          >
            Go to Explore
          </Link>
        </main>
      </div>
    );
  }

  const resetForm = () => {
    setFormFullName("");
    setFormEmail("");
    setFormPhone("");
    setFormPassword("");
    setFormConfirmPassword("");
    setFormRole("admin");
    setFormError("");
    setFormSuccess("");
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    // Validate
    if (!formFullName.trim()) {
      setFormError("Full name is required.");
      return;
    }
    if (!formEmail.trim()) {
      setFormError("Email is required.");
      return;
    }
    if (!formPassword || formPassword.length < 4) {
      setFormError("Password must be at least 4 characters.");
      return;
    }
    if (formPassword !== formConfirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    const result = await createUser(formEmail, formPassword, formFullName.trim(), formPhone.trim(), formRole);
    setIsSubmitting(false);

    if (!result.success) {
      setFormError(result.error || "Failed to create user.");
      return;
    }

    setFormSuccess(`${formRole.charAt(0).toUpperCase() + formRole.slice(1)} account created for ${formEmail.trim().toLowerCase()}. They can sign in immediately.`);
    // Refresh user list
    await loadUsers();
    // Reset form after short delay so the user sees the success message
    setTimeout(() => {
      resetForm();
      setShowForm(false);
    }, 3000);
  };

  return (
    <div className="bg-background text-on-background min-h-screen flex flex-col pt-16 pb-12 selection:bg-primary-container selection:text-on-primary-container">
      <TopAppBar variant="task" title="User Management" />

      <main className="flex-1 flex flex-col p-4 max-w-4xl mx-auto w-full gap-4">
        {/* Header */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-wider">
                SUPER ADMIN
              </span>
              <span className="text-xs text-on-surface-variant font-medium">
                Logged in as <strong className="text-on-surface">{user?.email}</strong>
              </span>
            </div>
            <h1 className="font-[family-name:var(--font-montserrat)] text-xl md:text-2xl font-black text-on-surface mt-1.5">
              User & Access Management
            </h1>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Create admin, organizer, and attendee accounts. All accounts are stored in the database and can sign in immediately.
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => { setShowForm(!showForm); setFormError(""); setFormSuccess(""); }}
              className="flex-1 sm:flex-none bg-primary text-on-primary font-[family-name:var(--font-montserrat)] text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-on-primary-fixed-variant transition-all active:scale-95 shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                {showForm ? "close" : "person_add"}
              </span>
              <span>{showForm ? "Cancel" : "Create Account"}</span>
            </button>

            <Link
              href="/admin"
              className="flex-1 sm:flex-none bg-surface-container text-on-surface font-[family-name:var(--font-montserrat)] text-xs font-bold px-4 py-2.5 rounded-xl border border-outline-variant hover:bg-surface-container-high transition-all active:scale-95 flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              <span>Admin Portal</span>
            </Link>
          </div>
        </section>

        {/* Create User Form */}
        {showForm && (
          <section className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
            <h2 className="font-[family-name:var(--font-montserrat)] text-base font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">person_add</span>
              Create New Account
            </h2>

            {formError && (
              <div className="mb-4 p-3 bg-error/10 border border-error/30 rounded-xl flex items-start gap-2">
                <span className="material-symbols-outlined text-error text-[18px] mt-0.5 shrink-0">error</span>
                <p className="text-xs text-error font-semibold">{formError}</p>
              </div>
            )}

            {formSuccess && (
              <div className="mb-4 p-3 bg-primary/10 border border-primary/30 rounded-xl flex items-start gap-2">
                <span className="material-symbols-outlined text-primary text-[18px] mt-0.5 shrink-0">check_circle</span>
                <p className="text-xs text-primary font-semibold">{formSuccess}</p>
              </div>
            )}

            <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Role Selector */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-on-surface-variant mb-2">
                  Account Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {ROLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFormRole(opt.value)}
                      className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                        formRole === opt.value
                          ? "border-primary bg-primary-container/30 shadow-sm"
                          : "border-outline-variant/50 hover:border-outline-variant"
                      }`}
                    >
                      <span className={`material-symbols-outlined text-[22px] ${formRole === opt.value ? "text-primary" : "text-on-surface-variant"}`}>
                        {opt.icon}
                      </span>
                      <span className={`text-xs font-bold ${formRole === opt.value ? "text-primary" : "text-on-surface"}`}>
                        {opt.label}
                      </span>
                      <span className="text-[10px] text-on-surface-variant text-center leading-tight">
                        {opt.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-on-surface-variant mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  placeholder="John Doe"
                  required
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-on-surface-variant mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="admin@company.com"
                  required
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Phone */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-on-surface-variant mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="+233 XX XXX XXXX"
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-on-surface-variant mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  required
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Confirm Password */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-on-surface-variant mb-1">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  value={formConfirmPassword}
                  onChange={(e) => setFormConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>

              {/* Submit */}
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-primary text-on-primary font-[family-name:var(--font-montserrat)] text-sm font-bold py-3.5 rounded-xl shadow-md hover:bg-on-primary-fixed-variant active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px]">person_add</span>
                      <span>Create {formRole.charAt(0).toUpperCase() + formRole.slice(1)} Account</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Stats bar */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm">
            <span className="text-[10px] uppercase font-bold text-on-surface-variant">Total Users</span>
            <p className="font-[family-name:var(--font-montserrat)] text-2xl font-black text-primary mt-0.5">{users.length}</p>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm">
            <span className="text-[10px] uppercase font-bold text-on-surface-variant">Admins</span>
            <p className="font-[family-name:var(--font-montserrat)] text-2xl font-black text-on-surface mt-0.5">
              {users.filter(u => u.role === "admin" || u.role === "super_admin").length}
            </p>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm">
            <span className="text-[10px] uppercase font-bold text-on-surface-variant">Organizers</span>
            <p className="font-[family-name:var(--font-montserrat)] text-2xl font-black text-on-surface mt-0.5">
              {users.filter(u => u.role === "organizer").length}
            </p>
          </div>
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm">
            <span className="text-[10px] uppercase font-bold text-on-surface-variant">Attendees</span>
            <p className="font-[family-name:var(--font-montserrat)] text-2xl font-black text-on-surface mt-0.5">
              {users.filter(u => u.role === "attendee").length}
            </p>
          </div>
        </section>

        {/* Users Table */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant shadow-sm flex flex-col gap-3">
          <div className="flex justify-between items-center border-b border-outline-variant/40 pb-3">
            <h2 className="font-[family-name:var(--font-montserrat)] text-base font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>group</span>
              Registered Users
            </h2>
            <button
              onClick={loadUsers}
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">refresh</span>
              Refresh
            </button>
          </div>

          {isLoading ? (
            <div className="py-8 text-center">
              <span className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin inline-block mb-2" />
              <p className="text-xs text-on-surface-variant">Loading users...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="py-8 text-center">
              <span className="material-symbols-outlined text-3xl text-on-surface-variant opacity-50 mb-1">group_off</span>
              <p className="text-xs text-on-surface-variant">No users found in the database.</p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-outline-variant/30">
              {users.map((u) => (
                <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0 border border-outline-variant/50">
                      {u.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={u.avatarUrl} alt={u.fullName} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <span className="material-symbols-outlined text-[20px] text-on-surface-variant">person</span>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-on-surface flex items-center gap-2">
                        {u.fullName}
                        {u.email === user?.email && (
                          <span className="text-[9px] font-bold uppercase text-primary bg-primary-container/40 px-1.5 py-0.5 rounded">You</span>
                        )}
                      </p>
                      <p className="text-xs text-on-surface-variant">{u.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-13 sm:pl-0">
                    <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-wider ${ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.attendee}`}>
                      {u.role === "super_admin" ? "Super Admin" : u.role}
                    </span>
                    <span className="text-[10px] text-on-surface-variant font-medium">
                      {u.loyaltyPoints} pts
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
