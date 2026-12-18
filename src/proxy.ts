import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { buildCsp, generateNonce } from "@/lib/security/csp";
import { hasAuthCookie } from "@/lib/supabase/cookies";
import { isUserRole, requiredAccessFor, satisfiesAccess, type UserRole } from "@/lib/domain/roles";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/**
 * Runs before every page request:
 *  1. Per-request CSP nonce.
 *  2. Refreshes the Supabase session cookie.
 *  3. Server-side route guards (the old app only hid links client-side).
 */
export async function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const { protocol, hostname } = request.nextUrl;
  const isLocalHttp = protocol === "http:" && (hostname === "localhost" || hostname === "127.0.0.1");
  const csp = buildCsp({ nonce, supabaseUrl: SUPABASE_URL, isDev: process.env.NODE_ENV === "development", isLocalHttp });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  const withSecurityHeaders = (res: NextResponse) => {
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  const access = requiredAccessFor(request.nextUrl.pathname);
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    // Demo mode: no accounts exist, so protected areas are closed.
    if (access === "public") return withSecurityHeaders(response);
    return withSecurityHeaders(NextResponse.redirect(new URL("/?demo=1", request.url)));
  }

  const signedIn = hasAuthCookie(request.cookies.getAll().map((c) => c.name));
  // Anonymous visitor on a public page: nothing to refresh or verify, so skip
  // the round trip to Supabase Auth entirely (most traffic).
  if (access === "public" && !signedIn) return withSecurityHeaders(response);

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: requestHeaders } });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Refreshes an expiring session, then verifies the JWT signature (locally
  // via JWKS for asymmetric keys, otherwise with Supabase Auth).
  const { data } = signedIn ? await supabase.auth.getClaims() : { data: null };
  const user = data?.claims?.sub ? { id: data.claims.sub } : null;

  if (access === "public") return withSecurityHeaders(response);

  if (!user) {
    const login = new URL("/auth/login", request.url);
    login.searchParams.set("redirect", request.nextUrl.pathname + request.nextUrl.search);
    return withSecurityHeaders(NextResponse.redirect(login));
  }

  let role: UserRole = "attendee";
  if (access !== "authenticated") {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    role = isUserRole(profile?.role) ? profile.role : "attendee";
  }

  if (!satisfiesAccess(access, role)) {
    const denied = new URL("/", request.url);
    denied.searchParams.set("denied", "1");
    return withSecurityHeaders(NextResponse.redirect(denied));
  }

  response.headers.set("Cache-Control", "private, no-store");
  return withSecurityHeaders(response);
}

export const config = {
  // Pages only: skip API routes (they authorise themselves), Next internals,
  // PWA assets and static files. Prefetches are intentionally NOT skipped so a
  // router prefetch can never fetch a protected page's payload unguarded.
  matcher: [
    "/((?!api|_next/static|_next/image|sw.js|manifest.webmanifest|icons|splash|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|js|css|woff2?)$).*)",
  ],
};
