import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./redirect";

describe("safeRedirectPath (open-redirect guard)", () => {
  it("allows same-origin relative paths with query strings", () => {
    expect(safeRedirectPath("/tickets")).toBe("/tickets");
    expect(safeRedirectPath("/checkout?eventId=neon&cart=%7B%7D")).toBe("/checkout?eventId=neon&cart=%7B%7D");
  });

  it.each([
    ["https://evil.example"],
    ["//evil.example"],
    ["/\\evil.example"],
    ["\\\\evil.example"],
    ["javascript:alert(1)"],
    ["/%2F%2Fevil.example"],
    ["/\tevil"],
    ["tickets"],
    [""],
    [null],
    [undefined],
  ])("rejects %s", (input) => {
    expect(safeRedirectPath(input as string | null | undefined)).toBe("/");
  });

  it("uses a custom fallback", () => {
    expect(safeRedirectPath("https://x.y", "/dashboard")).toBe("/dashboard");
  });

  it("rejects overly long values", () => {
    expect(safeRedirectPath("/" + "a".repeat(3000))).toBe("/");
  });
});
