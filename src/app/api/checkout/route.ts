import { getSessionUser } from "@/lib/supabase/server";
import { startCheckout } from "@/lib/server/checkout";
import { checkoutDeps } from "@/lib/server/deps";
import { isSameOrigin, json, siteOrigin } from "@/lib/server/request";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Forbidden" }, 403);
  const user = await getSessionUser();
  if (!user) return json({ error: "Please sign in to continue." }, 401);

  const deps = checkoutDeps(siteOrigin(request));
  if (!deps) return json({ error: "Payments are not configured on this deployment." }, 503);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const result = await startCheckout(body, { id: user.id, email: user.email }, deps);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json({ authorizationUrl: result.authorizationUrl, reference: result.reference });
}
