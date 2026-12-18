import { safeRedirectPath } from "./redirect";

const OTP_TYPES = ["signup", "email", "recovery", "invite", "magiclink", "email_change"] as const;
export type OtpType = (typeof OTP_TYPES)[number];

/** Whitelist the `type` query parameter on email links. */
export function parseOtpType(value: string | null | undefined): OtpType | null {
  return (OTP_TYPES as readonly string[]).includes(value ?? "") ? (value as OtpType) : null;
}

/** The code in a confirmation email: 6–8 digits; spaces from copy/paste are ignored. */
export function isOtpCode(value: string): boolean {
  return /^\d{6,8}$/.test(value.replace(/\s+/g, ""));
}

/** Where an email link lands after it has been verified. */
export function afterVerifyPath(type: OtpType, next: string | null | undefined): string {
  const safe = safeRedirectPath(next, "/");
  if (type === "recovery") return "/auth/reset-password";
  if (type === "signup" || type === "email") return `/auth/confirmed?next=${encodeURIComponent(safe)}`;
  return safe;
}
