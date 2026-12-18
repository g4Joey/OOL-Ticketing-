import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { getSessionUser } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { ToastProvider } from "@/components/ui/Toast";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { InstallHint } from "@/components/pwa/InstallHint";
import { IOS_SPLASH_DEVICES, splashMedia, splashName } from "@/lib/pwa/devices";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["600", "700", "800"], display: "swap" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Pinch-zoom stays enabled (WCAG 1.4.4). viewport-fit=cover lets the
  // standalone iOS app draw under the notch; safe-area padding handles insets.
  viewportFit: "cover",
  themeColor: "#006b57",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: publicEnv.siteUrl ? new URL(publicEnv.siteUrl) : undefined,
  title: { default: "VibePass — Event tickets in Ghana", template: "%s · VibePass" },
  description:
    "Discover concerts, sports, theatre and festivals across Ghana. Pay securely with MTN MoMo, Telecel Cash, AT Money or card, and keep your tickets on your phone.",
  applicationName: "VibePass",
  keywords: ["event tickets", "Ghana", "Accra", "concerts", "MoMo", "ticketing", "VibePass"],
  openGraph: { type: "website", locale: "en_GH", siteName: "VibePass", title: "VibePass — Event tickets in Ghana" },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "VibePass",
    // "default" keeps dark status-bar text readable over our light header.
    statusBarStyle: "default",
    startupImage: IOS_SPLASH_DEVICES.map((d) => ({ url: `/splash/${splashName(d)}`, media: splashMedia(d) })),
  },
  other: { "apple-mobile-web-app-capable": "yes" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading request headers opts every page into dynamic rendering, which the
  // per-request CSP nonce (set in proxy.ts) requires.
  await headers();
  const user = await getSessionUser();

  return (
    <html lang="en-GH" className={`${inter.variable} ${montserrat.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Icon font: display=block avoids flashing raw ligature names ("arrow_back") before it loads. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font, @next/next/google-font-display */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0&display=block"
        />
      </head>
      <body className="min-h-dvh bg-background font-sans text-[0.9375rem] leading-normal text-on-surface">
        <AuthProvider initialUser={user}>
          <ToastProvider>
            {children}
            <InstallHint />
          </ToastProvider>
        </AuthProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
