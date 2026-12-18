"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";

export function AdminNav({ isAdmin, isSuperAdmin }: { isAdmin: boolean; isSuperAdmin: boolean }) {
  const pathname = usePathname();
  const items = [
    { href: "/admin", label: "Overview", icon: "space_dashboard", exact: true },
    { href: "/admin/events/new", label: "New event", icon: "add_circle" },
    { href: "/admin/check-in", label: "Check-in", icon: "qr_code_scanner" },
    ...(isAdmin ? [{ href: "/admin/resale", label: "Resale review", icon: "sync_alt" }] : []),
    ...(isAdmin ? [{ href: "/admin/logs", label: "Audit log", icon: "history" }] : []),
    ...(isSuperAdmin ? [{ href: "/admin/users", label: "Users", icon: "group" }] : []),
  ];
  return (
    <nav aria-label="Organizer portal" className="-mx-4 overflow-x-auto px-4 hide-scrollbar md:mx-0 md:px-0">
      <ul className="flex gap-2">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition ${
                  active ? "bg-(image:--gradient-brand) text-on-primary" : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary"
                }`}
              >
                <Icon name={item.icon} size={18} filled={active} /> {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
