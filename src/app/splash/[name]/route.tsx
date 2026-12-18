import { ImageResponse } from "next/og";
import { BRAND, IOS_SPLASH_DEVICES, splashName } from "@/lib/pwa/devices";
import { BrandMark } from "@/lib/pwa/BrandMark";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return IOS_SPLASH_DEVICES.map((d) => ({ name: splashName(d) }));
}

/** iOS shows this while the home-screen app boots (no manifest splash on iOS). */
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const d = IOS_SPLASH_DEVICES.find((x) => splashName(x) === name);
  if (!d) return new Response(null, { status: 404 });
  const width = d.w * d.r;
  const height = d.h * d.r;
  const unit = width / 10;
  return new ImageResponse(
    (
      <div
        style={{
          width,
          height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(160deg, ${BRAND.dark} 0%, ${BRAND.primary} 60%, ${BRAND.mid} 100%)`,
        }}
      >
        <BrandMark size={unit * 3} />
        <div style={{ marginTop: unit * 0.9, fontSize: unit * 0.9, fontWeight: 700, color: "#ffffff", letterSpacing: -1 }}>VibePass</div>
      </div>
    ),
    { width, height }
  );
}
