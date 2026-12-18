export type ImageType = "image/jpeg" | "image/png" | "image/webp";

/** Upload ceiling. Below Vercel's 4.5 MB function body limit; the browser resizes first anyway. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Longest edge for cover images after client-side resizing. */
export const COVER_MAX_EDGE = 1920;

const starts = (b: Uint8Array, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);

/**
 * Identify an image from its first bytes. The browser-declared MIME type and
 * file name are attacker-controlled, so only content decides (no SVG/HTML).
 */
export function detectImageType(b: Uint8Array): ImageType | null {
  if (b.length < 12) return null;
  if (starts(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export function extensionFor(type: ImageType): string {
  return type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : "webp";
}

/** Scale (width, height) down so the longest edge is at most `max`. Never upscales. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
