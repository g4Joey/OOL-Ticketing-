/** iPhone portrait launch-screen sizes (CSS px × device pixel ratio). */
export const IOS_SPLASH_DEVICES = [
  { w: 440, h: 956, r: 3 }, // 16 Pro Max
  { w: 402, h: 874, r: 3 }, // 16 Pro
  { w: 430, h: 932, r: 3 }, // 14/15 Pro Max, 15/16 Plus
  { w: 393, h: 852, r: 3 }, // 14 Pro, 15, 15 Pro, 16
  { w: 428, h: 926, r: 3 }, // 12/13 Pro Max, 14 Plus
  { w: 390, h: 844, r: 3 }, // 12, 13, 14
  { w: 375, h: 812, r: 3 }, // X, XS, 11 Pro, 12/13 mini
  { w: 414, h: 896, r: 3 }, // XS Max, 11 Pro Max
  { w: 414, h: 896, r: 2 }, // XR, 11
  { w: 414, h: 736, r: 3 }, // 8 Plus
  { w: 375, h: 667, r: 2 }, // 8, SE 2/3
  { w: 320, h: 568, r: 2 }, // SE 1
] as const;

export function splashName(d: { w: number; h: number; r: number }) {
  return `${d.w * d.r}x${d.h * d.r}.png`;
}

export function splashMedia(d: { w: number; h: number; r: number }) {
  return `(device-width: ${d.w}px) and (device-height: ${d.h}px) and (-webkit-device-pixel-ratio: ${d.r}) and (orientation: portrait)`;
}

export const ICONS = {
  "icon-192.png": { size: 192, maskable: false },
  "icon-512.png": { size: 512, maskable: false },
  "maskable-512.png": { size: 512, maskable: true },
  "apple-touch-icon.png": { size: 180, maskable: true },
} as const;

export const BRAND = { dark: "#00382e", primary: "#006b57", mid: "#00806a", neon: "#00ffd1", surface: "#f7f9fb" };
