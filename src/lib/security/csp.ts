/** Content-Security-Policy builder (nonce-based, per request). */

export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

function originOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (url.includes(";") || /\s/.test(url)) return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function buildCsp(opts: { nonce: string; supabaseUrl: string; isDev: boolean; isLocalHttp?: boolean }): string {
  const supabase = originOf(opts.supabaseUrl);
  const connect = ["'self'"];
  if (supabase) connect.push(supabase, supabase.replace(/^http/, "ws"));

  const policy: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${opts.nonce}'`, "'strict-dynamic'", ...(opts.isDev ? ["'unsafe-eval'"] : [])],
    // Inline style attributes (React `style`, framer-motion) need 'unsafe-inline';
    // style injection is far lower risk than script injection.
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
    "connect-src": opts.isDev ? [...connect, "ws:"] : connect,
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "frame-src": ["'none'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };

  const parts = Object.entries(policy).map(([k, v]) => `${k} ${v.join(" ")}`);
  // Skipped on http://localhost so `next start` stays usable for local QA.
  if (!opts.isDev && !opts.isLocalHttp) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}
