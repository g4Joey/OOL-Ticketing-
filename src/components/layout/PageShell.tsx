import type { ReactNode } from "react";
import { TopAppBar } from "./TopAppBar";
import { BottomNavBar } from "./BottomNavBar";

interface PageShellProps {
  children: ReactNode;
  /** "shell" = top-level tab page; "task" = focused flow with a back button. */
  variant?: "shell" | "task";
  title?: string;
  backHref?: string;
  shareTitle?: string;
  hideBottomNav?: boolean;
  width?: "narrow" | "default" | "wide";
}

const WIDTHS = { narrow: "max-w-xl", default: "max-w-5xl", wide: "max-w-6xl" };

export function PageShell({ children, variant = "shell", title, backHref, shareTitle, hideBottomNav, width = "wide" }: PageShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-on-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        Skip to content
      </a>
      <TopAppBar variant={variant} title={title} backHref={backHref} shareTitle={shareTitle} />
      <main id="main" className={`page-top ${hideBottomNav ? "pb-10" : "page-bottom"} mx-auto w-full flex-1 pl-safe pr-safe ${WIDTHS[width]}`}>
        {children}
      </main>
      {!hideBottomNav && <BottomNavBar />}
    </div>
  );
}
