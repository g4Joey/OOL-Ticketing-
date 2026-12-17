import { z } from "zod";
import { createUserSchema, firstError } from "@/lib/domain/validation";
import { isSuperAdminRole, type UserRole } from "@/lib/domain/roles";

/** Privileged account management (super admin only), framework-free for tests. */

export interface Actor {
  id: string;
  email: string;
  role: UserRole;
}

export interface AdminUserDeps {
  createAuthUser: (input: {
    email: string;
    password: string;
    metadata: Record<string, string>;
  }) => Promise<{ id: string | null; error: string | null }>;
  setProfile: (id: string, patch: Record<string, string>) => Promise<string | null>;
  getRole: (id: string) => Promise<string | null>;
  log: (actor: Actor, action: string, targetId: string, details: Record<string, unknown>) => Promise<void>;
}

type Result = { ok: true; id: string } | { ok: false; status: number; error: string };

const forbidden: Result = { ok: false, status: 403, error: "Only the super administrator can manage accounts." };

export async function createStaffUser(actor: Actor, body: unknown, deps: AdminUserDeps): Promise<Result> {
  if (!isSuperAdminRole(actor.role)) return forbidden;
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) return { ok: false, status: 400, error: firstError(parsed.error) };
  const input = parsed.data;
  const phone = input.phone || "";

  const created = await deps.createAuthUser({
    email: input.email,
    password: input.password,
    // Signup trigger only grants attendee; the elevated role is set below.
    metadata: { full_name: input.fullName, phone, account_type: "attendee" },
  });
  if (created.error || !created.id) {
    const dup = created.error?.toLowerCase().includes("already");
    return { ok: false, status: dup ? 409 : 500, error: dup ? "An account with that email already exists." : "Could not create the account." };
  }

  const err = await deps.setProfile(created.id, { role: input.role, full_name: input.fullName, phone });
  if (err) return { ok: false, status: 500, error: "Account created, but assigning the role failed. Try changing it from the list." };
  await deps.log(actor, "CREATE_USER", created.id, { email: input.email, role: input.role });
  return { ok: true, id: created.id };
}

const roleChangeSchema = z.object({
  userId: z.uuid(),
  role: z.enum(["attendee", "organizer", "admin", "super_admin"]),
});

export async function changeUserRole(actor: Actor, body: unknown, deps: AdminUserDeps): Promise<Result> {
  if (!isSuperAdminRole(actor.role)) return forbidden;
  const parsed = roleChangeSchema.safeParse(body);
  if (!parsed.success) return { ok: false, status: 400, error: firstError(parsed.error) };
  const { userId, role } = parsed.data;

  if (userId === actor.id) return { ok: false, status: 400, error: "You can't change your own role." };
  if (role === "super_admin") return { ok: false, status: 400, error: "Super admin can only be granted directly in the database." };

  const current = await deps.getRole(userId);
  if (!current) return { ok: false, status: 404, error: "User not found." };
  if (current === "super_admin") return { ok: false, status: 400, error: "Super admin accounts can't be changed here." };
  if (current === role) return { ok: true, id: userId };

  const err = await deps.setProfile(userId, { role });
  if (err) return { ok: false, status: 500, error: "Could not update the role." };
  await deps.log(actor, "CHANGE_ROLE", userId, { from: current, to: role });
  return { ok: true, id: userId };
}
