import { describe, expect, it } from "vitest";
import { canManageEvent, isAdminRole, isStaffRole, isSuperAdminRole, requiredAccessFor, satisfiesAccess } from "./roles";

describe("role predicates", () => {
  it("staff = organizer, admin, super_admin", () => {
    expect(isStaffRole("attendee")).toBe(false);
    expect(isStaffRole("organizer")).toBe(true);
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("super_admin")).toBe(true);
    expect(isStaffRole(undefined)).toBe(false);
  });

  it("admin = admin, super_admin", () => {
    expect(isAdminRole("organizer")).toBe(false);
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("super_admin")).toBe(true);
  });

  it("super admin only", () => {
    expect(isSuperAdminRole("admin")).toBe(false);
    expect(isSuperAdminRole("super_admin")).toBe(true);
  });

  it("rejects unknown role strings (e.g. tampered values)", () => {
    expect(isStaffRole("root" as never)).toBe(false);
    expect(isAdminRole("ADMIN" as never)).toBe(false);
  });
});

describe("canManageEvent", () => {
  it("lets admins manage any event and organizers only their own", () => {
    expect(canManageEvent({ role: "admin", userId: "u1" }, { organizerId: "u2" })).toBe(true);
    expect(canManageEvent({ role: "organizer", userId: "u1" }, { organizerId: "u1" })).toBe(true);
    expect(canManageEvent({ role: "organizer", userId: "u1" }, { organizerId: "u2" })).toBe(false);
    expect(canManageEvent({ role: "organizer", userId: "u1" }, { organizerId: null })).toBe(false);
    expect(canManageEvent({ role: "attendee", userId: "u1" }, { organizerId: "u1" })).toBe(false);
  });
});

describe("route access map (used by proxy.ts)", () => {
  it.each([
    ["/", "public"],
    ["/events/neon", "public"],
    ["/search", "public"],
    ["/marketplace", "public"],
    ["/auth/login", "public"],
    ["/tickets", "authenticated"],
    ["/dashboard", "authenticated"],
    ["/account", "authenticated"],
    ["/checkout", "authenticated"],
    ["/confirmation/VP-1", "authenticated"],
    ["/admin", "staff"],
    ["/admin/events/new", "staff"],
    ["/admin/check-in", "staff"],
    ["/admin/logs", "admin"],
    ["/admin/users", "super_admin"],
    ["/administrator", "public"],
  ])("%s requires %s", (path, access) => {
    expect(requiredAccessFor(path)).toBe(access);
  });

  it("evaluates access for a role", () => {
    expect(satisfiesAccess("public", null)).toBe(true);
    expect(satisfiesAccess("authenticated", null)).toBe(false);
    expect(satisfiesAccess("authenticated", "attendee")).toBe(true);
    expect(satisfiesAccess("staff", "attendee")).toBe(false);
    expect(satisfiesAccess("staff", "organizer")).toBe(true);
    expect(satisfiesAccess("admin", "organizer")).toBe(false);
    expect(satisfiesAccess("super_admin", "admin")).toBe(false);
    expect(satisfiesAccess("super_admin", "super_admin")).toBe(true);
  });
});
