import { BRAND } from "./devices";

/** Ticket glyph rendered with plain shapes (works inside ImageResponse/satori). */
export function BrandMark({ size }: { size: number }) {
  const w = size;
  const h = size * 0.62;
  const notch = size * 0.14;
  return (
    <div style={{ display: "flex", position: "relative", width: w, height: h }}>
      <div style={{ display: "flex", width: w, height: h, borderRadius: size * 0.12, background: BRAND.neon }} />
      <div style={{ position: "absolute", left: -notch / 2, top: h / 2 - notch / 2, width: notch, height: notch, borderRadius: notch, background: BRAND.primary }} />
      <div style={{ position: "absolute", right: -notch / 2, top: h / 2 - notch / 2, width: notch, height: notch, borderRadius: notch, background: BRAND.primary }} />
      <div
        style={{
          position: "absolute",
          left: w * 0.62,
          top: h * 0.14,
          width: 0,
          height: h * 0.72,
          borderLeft: `${Math.max(2, size * 0.025)}px dashed ${BRAND.primary}`,
        }}
      />
      <div style={{ position: "absolute", left: w * 0.14, top: h * 0.3, width: w * 0.36, height: h * 0.12, borderRadius: 99, background: BRAND.dark }} />
      <div style={{ position: "absolute", left: w * 0.14, top: h * 0.54, width: w * 0.24, height: h * 0.12, borderRadius: 99, background: BRAND.dark, opacity: 0.55 }} />
    </div>
  );
}
