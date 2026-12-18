"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-error-container text-on-error-container" aria-hidden="true">
          <Icon name="error" size={32} />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold">Something went wrong</h1>
        <p className="mt-1 text-on-surface-variant">Please try again. If it keeps happening, contact support{error.digest ? ` with code ${error.digest}` : ""}.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" onClick={reset} className={buttonClass("primary")}>
            Try again
          </button>
          <Link href="/" className={buttonClass("secondary")}>
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
