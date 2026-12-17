import { describe, expect, it, vi } from "vitest";
import { changeUserRole, createStaffUser, type AdminUserDeps } from "./admin-users";

const SUPER = { id: "00000000-0000-4000-8000-000000000001", email: "boss@vibepass.com", role: "super_admin" as const };
const ADMIN = { ...SUPER, role: "admin" as const };
const TARGET = "00000000-0000-4000-8000-000000000002";

function deps(over: Partial<AdminUserDeps> = {}): AdminUserDeps {
  return {
    createAuthUser: vi.fn(async () => ({ id: TARGET, error: null })),
    setProfile: vi.fn(async () => null),
    getRole: vi.fn(async () => "attendee"),
    log: vi.fn(async () => undefined),
    ...over,
  };
}

const valid = { fullName: "Kofi Mensah", email: "kofi@example.com", phone: "0241234567", password: "a-Strong-pass-42", role: "admin" };

describe("createStaffUser", () => {
  it("requires super admin", async () => {
    const d = deps();
    expect(await createStaffUser(ADMIN, valid, d)).toMatchObject({ ok: false, status: 403 });
    expect(d.createAuthUser).not.toHaveBeenCalled();
  });

  it("refuses to mint super admins or accept weak passwords", async () => {
    const d = deps();
    expect(await createStaffUser(SUPER, { ...valid, role: "super_admin" }, d)).toMatchObject({ ok: false, status: 400 });
    expect(await createStaffUser(SUPER, { ...valid, password: "1234" }, d)).toMatchObject({ ok: false, status: 400 });
    expect(d.createAuthUser).not.toHaveBeenCalled();
  });

  it("creates the auth user, sets the role and writes an audit log", async () => {
    const d = deps();
    const r = await createStaffUser(SUPER, valid, d);
    expect(r).toEqual({ ok: true, id: TARGET });
    expect(d.createAuthUser).toHaveBeenCalledWith({
      email: "kofi@example.com",
      password: "a-Strong-pass-42",
      metadata: { full_name: "Kofi Mensah", phone: "+233241234567", account_type: "attendee" },
    });
    expect(d.setProfile).toHaveBeenCalledWith(TARGET, { role: "admin", full_name: "Kofi Mensah", phone: "+233241234567" });
    expect(d.log).toHaveBeenCalledWith(SUPER, "CREATE_USER", TARGET, { email: "kofi@example.com", role: "admin" });
  });

  it("reports duplicate emails clearly", async () => {
    const d = deps({ createAuthUser: vi.fn(async () => ({ id: null, error: "A user with this email address has already been registered" })) });
    expect(await createStaffUser(SUPER, valid, d)).toEqual({ ok: false, status: 409, error: "An account with that email already exists." });
  });
});

describe("changeUserRole", () => {
  it("cannot change your own role or anyone's to/from super admin", async () => {
    const d = deps();
    expect(await changeUserRole(SUPER, { userId: SUPER.id, role: "admin" }, d)).toMatchObject({ status: 400 });
    expect(await changeUserRole(SUPER, { userId: TARGET, role: "super_admin" }, d)).toMatchObject({ status: 400 });
    const d2 = deps({ getRole: vi.fn(async () => "super_admin") });
    expect(await changeUserRole(SUPER, { userId: TARGET, role: "attendee" }, d2)).toMatchObject({ status: 400 });
  });

  it("updates and audits role changes", async () => {
    const d = deps();
    expect(await changeUserRole(SUPER, { userId: TARGET, role: "organizer" }, d)).toEqual({ ok: true, id: TARGET });
    expect(d.setProfile).toHaveBeenCalledWith(TARGET, { role: "organizer" });
    expect(d.log).toHaveBeenCalledWith(SUPER, "CHANGE_ROLE", TARGET, { from: "attendee", to: "organizer" });
  });

  it("404s on unknown users", async () => {
    const d = deps({ getRole: vi.fn(async () => null) });
    expect(await changeUserRole(SUPER, { userId: TARGET, role: "organizer" }, d)).toMatchObject({ status: 404 });
  });
});
