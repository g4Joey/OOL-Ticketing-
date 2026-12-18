/**
 * Supabase stores the session in `sb-<project-ref>-auth-token` cookies, split
 * into `.0`, `.1`… chunks when large. No such cookie means no session, so the
 * server can skip verifying anything for anonymous visitors.
 */
export function hasAuthCookie(names: Iterable<string>): boolean {
  for (const n of names) if (/^sb-[a-z0-9]+-auth-token(\.\d+)?$/.test(n)) return true;
  return false;
}
