export const USER_ROLES = ["attendee", "organizer", "admin", "super_admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export type Access = "public" | "authenticated" | "staff" | "admin" | "super_admin";

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export function isStaffRole(role: UserRole | null | undefined): boolean {
  return role === "organizer" || role === "admin" || role === "super_admin";
}

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export function isSuperAdminRole(role: UserRole | null | undefined): boolean {
  return role === "super_admin";
}

export function canManageEvent(
  actor: { role: UserRole | null | undefined; userId: string | null | undefined },
  event: { organizerId: string | null | undefined }
): boolean {
  if (isAdminRole(actor.role)) return true;
  return actor.role === "organizer" && !!actor.userId && actor.userId === event.organizerId;
}

/** Ordered most-specific first. Prefix match on path segments. */
const ROUTE_RULES: ReadonlyArray<[prefix: string, access: Access]> = [
  ["/admin/users", "super_admin"],
  ["/admin/logs", "admin"],
  ["/admin", "staff"],
  ["/tickets", "authenticated"],
  ["/dashboard", "authenticated"],
  ["/account", "authenticated"],
  ["/checkout", "authenticated"],
  ["/confirmation", "authenticated"],
];

export function requiredAccessFor(pathname: string): Access {
  for (const [prefix, access] of ROUTE_RULES) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) return access;
  }
  return "public";
}

export function satisfiesAccess(required: Access, role: UserRole | null | undefined): boolean {
  switch (required) {
    case "public":
      return true;
    case "authenticated":
      return isUserRole(role);
    case "staff":
      return isStaffRole(role);
    case "admin":
      return isAdminRole(role);
    case "super_admin":
      return isSuperAdminRole(role);
  }
}
