import { describe, expect, it } from "vitest";
import { hasAuthCookie } from "./cookies";

describe("hasAuthCookie", () => {
  it("detects whole and chunked Supabase session cookies", () => {
    expect(hasAuthCookie(["sb-rlobdam-auth-token"])).toBe(true);
    expect(hasAuthCookie(["theme", "sb-abc123-auth-token.0", "sb-abc123-auth-token.1"])).toBe(true);
  });
  it("ignores other cookies, including the PKCE verifier on its own", () => {
    expect(hasAuthCookie([])).toBe(false);
    expect(hasAuthCookie(["vp_install_hint", "sb-abc123-auth-token-code-verifier"])).toBe(false);
  });
});
