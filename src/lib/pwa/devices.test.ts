import { describe, expect, it } from "vitest";
import { IOS_SPLASH_DEVICES, splashMedia, splashName } from "./devices";

describe("iOS splash devices", () => {
  it("produce unique file names in physical pixels", () => {
    const names = IOS_SPLASH_DEVICES.map(splashName);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("1179x2556.png");
  });
  it("media queries target exact device metrics", () => {
    expect(splashMedia({ w: 393, h: 852, r: 3 })).toBe(
      "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)"
    );
  });
});
