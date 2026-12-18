"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";

interface TopAppBarProps {
  variant?: "shell" | "task";
  title?: string;
  /** Where "back" goes when there is no history (deep link / PWA cold start). */
  backHref?: string;
  shareTitle?: string;
}

const NAV = [
  { href: "/", label: "Explore", match: (p: string) => p === "/" || p.startsWith("/events") },
  { href: "/search", label: "Search", match: (p: string) => p.startsWith("/search") },
  { href: "/marketplace", label: "Resale", match: (p: string) => p.startsWith("/marketplace") },
];

const ROLE_LABEL = { super_admin: "Super admin", admin: "Admin", organizer: "Organizer", attendee: "Member" } as const;

export function TopAppBar({ variant = "shell", title = "VibePass", backHref = "/", shareTitle }: TopAppBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const { user, isAuthenticated, isStaff, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const goBack = () => {
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else router.push(backHref);
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle ?? title, url });
      } catch {
        /* user cancelled */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.show("Link copied", "success");
    } catch {
      toast.show("Couldn't copy the link", "error");
    }
  };

  const handleSignOut = async () => {
    setOpen(false);
    await signOut();
    toast.show("Signed out", "info");
    router.push("/");
    router.refresh();
  };

  const itemCls = "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-on-surface hover:bg-surface-container";

  const accountMenu = (
    <div className="relative" ref={wrap}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={isAuthenticated ? `Account menu for ${user?.fullName || user?.email}` : "Account menu"}
        className="grid size-11 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container"
      >
        {isAuthenticated && user ? (
          <span className="grid size-8 place-items-center rounded-full bg-(image:--gradient-brand) font-display text-sm font-bold text-on-primary">
            {(user.fullName || user.email).charAt(0).toUpperCase()}
          </span>
        ) : (
          <Icon name="account_circle" size={26} />
        )}
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute right-0 top-13 w-72 rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-2 shadow-(--shadow-lift) animate-scale-in origin-top-right"
        >
          {isAuthenticated && user ? (
            <>
              <div className="border-b border-outline-variant/50 px-3 pb-3 pt-2">
                <p className="truncate font-semibold text-on-surface">{user.fullName || "Your account"}</p>
                <p className="truncate text-sm text-on-surface-variant">{user.email}</p>
                <span className="mt-2 inline-block rounded-full bg-secondary-container px-2.5 py-0.5 text-xs font-semibold text-on-secondary-container">
                  {ROLE_LABEL[user.role]}
                </span>
              </div>
              <nav className="flex flex-col gap-0.5 pt-2" aria-label="Account">
                <Link href="/tickets" className={itemCls} onClick={() => setOpen(false)}>
                  <Icon name="confirmation_number" className="text-primary" /> My tickets
                </Link>
                <Link href="/dashboard" className={itemCls} onClick={() => setOpen(false)}>
                  <Icon name="person" className="text-primary" /> Profile & orders
                </Link>
                {isStaff && (
                  <Link href="/admin" className={itemCls} onClick={() => setOpen(false)}>
                    <Icon name="admin_panel_settings" className="text-primary" /> Organizer portal
                  </Link>
                )}
                <Link href="/help" className={itemCls} onClick={() => setOpen(false)}>
                  <Icon name="help" className="text-primary" /> Help & FAQ
                </Link>
                <button type="button" onClick={handleSignOut} className={`${itemCls} text-error hover:bg-error/8`}>
                  <Icon name="logout" /> Sign out
                </button>
              </nav>
            </>
          ) : (
            <div className="flex flex-col gap-2 p-2">
              <p className="px-1 pb-1 text-sm text-on-surface-variant">Sign in to buy tickets and keep them on this device.</p>
              <Link
                href={`/auth/login?redirect=${encodeURIComponent(pathname)}`}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center justify-center rounded-full bg-(image:--gradient-brand) font-semibold text-on-primary"
              >
                Sign in
              </Link>
              <Link
                href="/auth/signup"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center justify-center rounded-full border border-outline-variant font-semibold text-on-surface hover:border-primary"
              >
                Create free account
              </Link>
              <Link href="/help" onClick={() => setOpen(false)} className={itemCls}>
                <Icon name="help" className="text-primary" /> Help & FAQ
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const barCls =
    "no-print glass fixed inset-x-0 top-0 z-50 border-b border-outline-variant/60 pt-safe pl-safe pr-safe";

  if (variant === "task") {
    return (
      <header className={barCls}>
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-2 md:px-4">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className="grid size-11 place-items-center rounded-full text-on-surface hover:bg-surface-container"
          >
            <Icon name="arrow_back" size={24} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-center font-display text-base font-bold text-on-surface">{title}</h1>
          {shareTitle ? (
            <button
              type="button"
              onClick={share}
              aria-label="Share"
              className="grid size-11 place-items-center rounded-full text-on-surface hover:bg-surface-container"
            >
              <Icon name="ios_share" size={22} />
            </button>
          ) : (
            accountMenu
          )}
        </div>
      </header>
    );
  }

  return (
    <header className={barCls}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-primary" aria-label="VibePass home">
          <span className="grid size-8 place-items-center rounded-xl bg-(image:--gradient-brand) text-on-primary" aria-hidden="true">
            <Icon name="confirmation_number" size={18} filled />
          </span>
          VibePass
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {[...NAV, ...(isAuthenticated ? [{ href: "/tickets", label: "My tickets", match: (p: string) => p.startsWith("/tickets") }] : [])].map(
            (item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    active ? "bg-primary/10 text-primary" : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  {item.label}
                </Link>
              );
            }
          )}
        </nav>

        {accountMenu}
      </div>
    </header>
  );
}
