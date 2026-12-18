"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { describeCheckIn, type CheckInResult } from "@/lib/domain/check-in";
import { Icon } from "@/components/ui/Icon";
import { buttonClass, inputClass, labelClass } from "@/lib/ui";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

const TONE = {
  ok: "bg-primary text-on-primary",
  warn: "bg-warning-container text-on-warning-container",
  error: "bg-error text-on-error",
} as const;

/**
 * Camera scanning: native BarcodeDetector where available (Chrome/Android),
 * jsQR fallback on iOS Safari. Manual entry works with handheld scanners too.
 */
export function CheckInScanner() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const lastCode = useRef<{ code: string; at: number } | null>(null);
  const busyRef = useRef(false);
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<ReturnType<typeof describeCheckIn> | null>(null);
  const [count, setCount] = useState(0);

  const check = useCallback(async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed || busyRef.current) return;
    // Ignore the same code held in front of the camera for a few seconds.
    const now = Date.now();
    if (lastCode.current && lastCode.current.code === trimmed && now - lastCode.current.at < 4000) return;
    lastCode.current = { code: trimmed, at: now };
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    busyRef.current = true;
    const { data, error } = await supabase.rpc("check_in_ticket", { p_code: trimmed });
    busyRef.current = false;
    const described = error ? { tone: "error" as const, title: "Network error", detail: "Couldn't reach the server. Try again." } : describeCheckIn(data as CheckInResult);
    setResult(described);
    if (described.tone === "ok") setCount((c) => c + 1);
    try {
      navigator.vibrate?.(described.tone === "ok" ? 80 : [60, 60, 60]);
    } catch {
      /* unsupported */
    }
  }, []);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setScanning(false);
  }, []);

  const start = async () => {
    setCamError(null);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      if (video.current) {
        video.current.srcObject = stream.current;
        await video.current.play();
      }
      setScanning(true);
    } catch {
      setCamError("Camera unavailable. Allow camera access in your browser settings, or enter codes manually.");
    }
  };

  useEffect(() => {
    if (!scanning) return;
    let raf = 0;
    let cancelled = false;
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const native = BD ? new BD({ formats: ["qr_code"] }) : null;
    let jsQR: typeof import("jsqr").default | null = null;
    if (!native) import("jsqr").then((m) => (jsQR = m.default));

    const tick = async () => {
      if (cancelled) return;
      const v = video.current;
      if (v && v.readyState >= 2) {
        try {
          if (native) {
            const codes = await native.detect(v);
            if (codes[0]) await check(codes[0].rawValue);
          } else if (jsQR && canvas.current) {
            const c = canvas.current;
            const scale = Math.min(1, 640 / v.videoWidth);
            c.width = v.videoWidth * scale;
            c.height = v.videoHeight * scale;
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const img = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
              if (code?.data) await check(code.data);
            }
          }
        } catch {
          /* frame decode errors are expected */
        }
      }
      raf = window.setTimeout(() => requestAnimationFrame(tick), 150) as unknown as number;
    };
    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(raf);
    };
  }, [scanning, check]);

  useEffect(() => stop, [stop]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-inverse-surface">
          <video ref={video} playsInline muted className={`size-full object-cover ${scanning ? "" : "hidden"}`} aria-label="Camera preview" />
          <canvas ref={canvas} className="hidden" aria-hidden="true" />
          {scanning ? (
            <div className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-primary-container/90 shadow-[0_0_0_100vmax_rgb(0_0_0/0.35)]" aria-hidden="true" />
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-inverse-on-surface">
              <div>
                <Icon name="qr_code_scanner" size={56} className="mx-auto opacity-80" />
                <p className="mt-3 text-sm opacity-90">Point the camera at a ticket QR code.</p>
              </div>
            </div>
          )}
        </div>
        {camError && (
          <p role="alert" className="rounded-2xl bg-error-container px-4 py-3 text-sm text-on-error-container">
            {camError}
          </p>
        )}
        <button type="button" onClick={scanning ? stop : start} className={buttonClass(scanning ? "secondary" : "primary", "lg", "w-full")}>
          <Icon name={scanning ? "stop_circle" : "photo_camera"} /> {scanning ? "Stop camera" : "Start scanning"}
        </button>
      </div>

      <div className="space-y-4">
        <div aria-live="assertive" aria-atomic="true">
          {result ? (
            <div className={`rounded-[2rem] p-6 text-center ${TONE[result.tone]}`}>
              <Icon name={result.tone === "ok" ? "check_circle" : result.tone === "warn" ? "warning" : "cancel"} size={56} filled className="mx-auto" />
              <p className="mt-2 font-display text-3xl font-extrabold">{result.title}</p>
              <p className="mt-1 opacity-90">{result.detail}</p>
            </div>
          ) : (
            <div className="rounded-[2rem] border border-dashed border-outline-variant p-6 text-center text-on-surface-variant">Results appear here.</div>
          )}
        </div>
        <p className="text-center text-sm text-on-surface-variant">
          Admitted this session: <strong className="font-display text-lg text-on-surface tabular-nums">{count}</strong>
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lastCode.current = null;
            void check(manual);
            setManual("");
          }}
          className="space-y-2"
        >
          <label htmlFor="manual-code" className={labelClass}>
            Enter code manually
          </label>
          <div className="flex gap-2">
            <input
              id="manual-code"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="VP1.…"
              className={`${inputClass} font-mono`}
            />
            <button type="submit" className={buttonClass("primary", "md", "shrink-0")}>
              Check
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
