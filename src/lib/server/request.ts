import "server-only";
import { publicEnv } from "@/lib/env";

/** Canonical site origin: configured URL in production, request origin otherwise. */
export function siteOrigin(request: Request): string {
  if (publicEnv.siteUrl) return publicEnv.siteUrl.replace(/\/+$/, "");
  return new URL(request.url).origin;
}

/**
 * CSRF defence for cookie-authenticated JSON endpoints: browsers always send
 * Origin on cross-site POSTs, so require it to match this site.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = new Set([new URL(request.url).origin]);
  if (publicEnv.siteUrl) allowed.add(new URL(publicEnv.siteUrl).origin);
  return allowed.has(origin);
}

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
