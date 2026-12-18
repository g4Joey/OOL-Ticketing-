import { getSessionUser, getSupabaseAdmin } from "@/lib/supabase/server";
import { changeUserRole, createStaffUser, type AdminUserDeps } from "@/lib/server/admin-users";
import { isSameOrigin, json } from "@/lib/server/request";
import { isSuperAdminRole } from "@/lib/domain/roles";

function deps(request: Request): AdminUserDeps | null {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  return {
    createAuthUser: async ({ email, password, metadata }) => {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: metadata });
      return { id: data.user?.id ?? null, error: error?.message ?? null };
    },
    setProfile: async (id, patch) => {
      const { error } = await admin.from("profiles").update(patch).eq("id", id);
      return error?.message ?? null;
    },
    getRole: async (id) => {
      const { data } = await admin.from("profiles").select("role").eq("id", id).maybeSingle();
      return (data?.role as string | undefined) ?? null;
    },
    log: async (actor, action, targetId, details) => {
      await admin.from("admin_logs").insert({
        admin_email: actor.email,
        actor_id: actor.id,
        action,
        target_type: "USER",
        target_id: targetId,
        details,
        ip_address: ip,
      });
    },
  };
}

async function handle(request: Request, op: typeof createStaffUser) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden" }, 403);
  const user = await getSessionUser();
  if (!user) return json({ error: "Please sign in." }, 401);
  if (!isSuperAdminRole(user.role)) return json({ error: "Forbidden" }, 403);
  const d = deps(request);
  if (!d) return json({ error: "Account management is not configured on this deployment." }, 503);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const result = await op({ id: user.id, email: user.email, role: user.role }, body, d);
  return result.ok ? json({ id: result.id }) : json({ error: result.error }, result.status);
}

export const POST = (request: Request) => handle(request, createStaffUser);
export const PATCH = (request: Request) => handle(request, changeUserRole);
