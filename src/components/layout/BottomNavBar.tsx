"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Icon } from "@/components/ui/Icon";

const TABS = [
  { href: "/", label: "Explore", icon: "explore", match: (p: string) => p === "/" || p.startsWith("/events") },
  { href: "/search", label: "Search", icon: "search", match: (p: string) => p.startsWith("/search") },
  { href: "/marketplace", label: "Resale", icon: "storefront", match: (p: string) => p.startsWith("/marketplace") },
  { href: "/tickets", label: "Tickets", icon: "confirmation_number", match: (p: string) => p.startsWith("/tickets") },
  { href: "/dashboard", label: "Profile", icon: "person", match: (p: string) => p.startsWith("/dashboard") || p.startsWith("/account") },
];

/** Thumb-reachable primary navigation for phones; respects the iOS home indicator. */
export function BottomNavBar() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const tabs = isAuthenticated
    ? TABS
    : [...TABS.slice(0, 3), { href: "/auth/login", label: "Sign in", icon: "login", match: (p: string) => p.startsWith("/auth") }];

  return (
    <nav aria-label="Main" className="no-print glass fixed inset-x-0 bottom-0 z-50 border-t border-outline-variant/60 pb-safe md:hidden">
      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-1">
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className="group flex min-h-14 flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-xs font-semibold"
              >
                <span
                  className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${
                    active ? "bg-primary-container text-on-primary-fixed" : "text-on-surface-variant group-hover:bg-surface-container"
                  }`}
                >
                  <Icon name={tab.icon} filled={active} size={22} />
                </span>
                <span className={active ? "text-on-surface" : "text-on-surface-variant"}>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
