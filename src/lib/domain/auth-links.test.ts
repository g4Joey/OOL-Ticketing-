import { describe, expect, it } from "vitest";
import { afterVerifyPath, isOtpCode, parseOtpType } from "./auth-links";

describe("parseOtpType", () => {
  it("accepts only the email link types Supabase sends", () => {
    for (const t of ["signup", "email", "recovery", "invite", "magiclink", "email_change"]) expect(parseOtpType(t)).toBe(t);
  });
  it("rejects anything else", () => {
    expect(parseOtpType(null)).toBeNull();
    expect(parseOtpType("sms")).toBeNull();
    expect(parseOtpType("recovery'--")).toBeNull();
  });
});

describe("isOtpCode", () => {
  it("accepts 6–8 digit codes, ignoring spaces people paste", () => {
    expect(isOtpCode("123456")).toBe(true);
    expect(isOtpCode(" 123 456 ")).toBe(true);
    expect(isOtpCode("12345678")).toBe(true);
  });
  it("rejects short or non-numeric codes", () => {
    expect(isOtpCode("12345")).toBe(false);
    expect(isOtpCode("12a456")).toBe(false);
    expect(isOtpCode("")).toBe(false);
  });
});

describe("afterVerifyPath", () => {
  it("sends new sign-ups to the welcome page, keeping a safe next path", () => {
    expect(afterVerifyPath("signup", "/events/x")).toBe("/auth/confirmed?next=%2Fevents%2Fx");
    expect(afterVerifyPath("email", "/")).toBe("/auth/confirmed?next=%2F");
  });
  it("sends password resets to the reset form", () => {
    expect(afterVerifyPath("recovery", "/")).toBe("/auth/reset-password");
  });
  it("never redirects off-site", () => {
    expect(afterVerifyPath("magiclink", "https://evil.example")).toBe("/");
    expect(afterVerifyPath("signup", "//evil.example")).toBe("/auth/confirmed?next=%2F");
  });
});
