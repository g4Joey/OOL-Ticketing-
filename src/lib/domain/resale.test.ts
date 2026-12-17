import { describe, expect, it } from "vitest";
import { RESALE_MAX_MARKUP, maxResalePrice, validateAskingPrice } from "./resale";

describe("resale price cap (anti-scalping, face value + 10%)", () => {
  it("caps at 110% of face value", () => {
    expect(RESALE_MAX_MARKUP).toBe(0.1);
    expect(maxResalePrice(150)).toBe(165);
    expect(maxResalePrice(33.33)).toBe(36.66);
  });

  it("accepts prices up to the cap", () => {
    expect(validateAskingPrice(165, 150)).toEqual({ ok: true });
    expect(validateAskingPrice(100, 150)).toEqual({ ok: true });
  });

  it("rejects prices over the cap with a helpful message", () => {
    const r = validateAskingPrice(200, 150);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/₵165\.00/);
  });

  it("rejects zero, negative and non-finite prices", () => {
    expect(validateAskingPrice(0, 150).ok).toBe(false);
    expect(validateAskingPrice(-5, 150).ok).toBe(false);
    expect(validateAskingPrice(Number.NaN, 150).ok).toBe(false);
  });
});
