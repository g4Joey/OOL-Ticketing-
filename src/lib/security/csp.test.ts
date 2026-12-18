import { describe, expect, it } from "vitest";
import { buildCsp, generateNonce } from "./csp";

const directives = (csp: string) =>
  Object.fromEntries(csp.split(";").map((d) => d.trim()).filter(Boolean).map((d) => {
    const [name, ...values] = d.split(/\s+/);
    return [name, values];
  }));

describe("buildCsp", () => {
  const prod = directives(buildCsp({ nonce: "abc123", supabaseUrl: "https://proj.supabase.co", isDev: false }));

  it("uses a per-request nonce with strict-dynamic and no unsafe-inline/eval for scripts", () => {
    expect(prod["script-src"]).toEqual(["'self'", "'nonce-abc123'", "'strict-dynamic'"]);
  });

  it("forbids framing, plugins and base-tag hijacking", () => {
    expect(prod["frame-ancestors"]).toEqual(["'none'"]);
    expect(prod["object-src"]).toEqual(["'none'"]);
    expect(prod["base-uri"]).toEqual(["'self'"]);
    expect(prod["form-action"]).toEqual(["'self'"]);
  });

  it("allows Supabase REST + realtime only", () => {
    expect(prod["connect-src"]).toEqual(["'self'", "https://proj.supabase.co", "wss://proj.supabase.co"]);
  });

  it("allows the service worker and manifest from self", () => {
    expect(prod["worker-src"]).toEqual(["'self'"]);
    expect(prod["manifest-src"]).toEqual(["'self'"]);
  });

  it("upgrades insecure requests in production only", () => {
    expect("upgrade-insecure-requests" in prod).toBe(true);
    const dev = directives(buildCsp({ nonce: "n", supabaseUrl: "", isDev: true }));
    expect("upgrade-insecure-requests" in dev).toBe(false);
    expect(dev["script-src"]).toContain("'unsafe-eval'");
  });

  it("skips the https upgrade for plain-http local production runs", () => {
    const local = directives(buildCsp({ nonce: "n", supabaseUrl: "", isDev: false, isLocalHttp: true }));
    expect("upgrade-insecure-requests" in local).toBe(false);
  });

  it("ignores a malformed Supabase URL rather than injecting it", () => {
    const csp = directives(buildCsp({ nonce: "n", supabaseUrl: "https://x.co; script-src *", isDev: false }));
    expect(csp["connect-src"]).toEqual(["'self'"]);
  });
});

describe("generateNonce", () => {
  it("is base64 and unique per call", () => {
    const a = generateNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/=]{20,}$/);
    expect(generateNonce()).not.toBe(a);
  });
});
