import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/domain/redirect";
import { afterVerifyPath, parseOtpType } from "@/lib/domain/auth-links";

/**
 * Landing point for email confirmation and password-reset links.
 *
 * Preferred: `?token_hash=…&type=…` (see supabase/templates). It works in
 * whatever browser the mail app opens, unlike `?code=` (PKCE), which only
 * works in the browser that started the sign-up.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = url.searchParams.get("next");
  const supabase = await getSupabaseServer();
  if (!supabase) return NextResponse.redirect(new URL("/", url));

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = parseOtpType(url.searchParams.get("type"));

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(afterVerifyPath(type, next), url));
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeRedirectPath(next, "/"), url));
  }
  return NextResponse.redirect(new URL("/auth/login?error=link", url));
}
