"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

const DISMISS_KEY = "vibepass:install-hint-dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIosSafari() {
  const ua = navigator.userAgent;
  const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const webkit = /WebKit/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return iOS && webkit;
}

/**
 * iOS has no install prompt: show a one-time, dismissible hint explaining
 * Share → Add to Home Screen. On Chromium, offer the native prompt instead.
 */
export function InstallHint() {
  const [mode, setMode] = useState<"ios" | "prompt" | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone() || localStorage.getItem(DISMISS_KEY)) return;
    const timer = window.setTimeout(() => {
      if (isIosSafari()) setMode("ios");
    }, 4000);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("prompt");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  if (!mode) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setMode(null);
  };

  return (
    <aside
      aria-label="Install VibePass"
      className="no-print fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[60] mx-auto max-w-md rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-4 shadow-(--shadow-lift) animate-fade-up md:bottom-6"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-(image:--gradient-brand) text-on-primary" aria-hidden="true">
          <Icon name="install_mobile" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-on-surface">Get the VibePass app</p>
          {mode === "ios" ? (
            <p className="mt-0.5 text-sm text-on-surface-variant">
              Tap <Icon name="ios_share" size={16} className="inline-block align-[-3px] text-primary" />{" "}
              <strong className="font-semibold">Share</strong>, then <strong className="font-semibold">Add to Home Screen</strong>. Your tickets
              will open full-screen — even offline.
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-on-surface-variant">Install for one-tap access to your tickets, even offline.</p>
          )}
          {mode === "prompt" && deferred && (
            <button
              type="button"
              className="mt-3 inline-flex min-h-10 items-center rounded-full bg-(image:--gradient-brand) px-4 text-sm font-semibold text-on-primary"
              onClick={async () => {
                await deferred.prompt();
                await deferred.userChoice;
                dismiss();
              }}
            >
              Install app
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install tip"
          className="-m-1.5 grid size-11 shrink-0 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container"
        >
          <Icon name="close" />
        </button>
      </div>
    </aside>
  );
}
