import { ImageResponse } from "next/og";
import { BRAND, ICONS } from "@/lib/pwa/devices";
import { BrandMark } from "@/lib/pwa/BrandMark";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const spec = ICONS[name as keyof typeof ICONS];
  if (!spec) return new Response(null, { status: 404 });
  const { size, maskable } = spec;
  // Maskable icons keep the glyph inside the 80% safe zone.
  const glyph = Math.round(size * (maskable ? 0.52 : 0.62));
  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(135deg, ${BRAND.dark} 0%, ${BRAND.primary} 55%, ${BRAND.mid} 100%)`,
          borderRadius: maskable ? 0 : size * 0.22,
        }}
      >
        <BrandMark size={glyph} />
      </div>
    ),
    { width: size, height: size }
  );
}
