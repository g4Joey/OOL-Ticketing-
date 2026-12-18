"use client";

import { useEffect, useState } from "react";

const COLORS = ["#00ffd1", "#6afe8f", "#006b57", "#ffb020", "#ffffff"];

/** Brief confetti + haptic tap; hidden entirely for reduced-motion users (CSS). */
export function Celebrate() {
  const [pieces, setPieces] = useState<{ left: number; delay: number; color: string; size: number }[]>([]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => {
      setPieces(
        Array.from({ length: 36 }, (_, i) => ({
          left: Math.random() * 100,
          delay: Math.random() * 0.8,
          color: COLORS[i % COLORS.length],
          size: 6 + Math.random() * 6,
        }))
      );
    }, 0);
    try {
      navigator.vibrate?.([60, 40, 120]);
    } catch {
      /* unsupported */
    }
    const clear = window.setTimeout(() => setPieces([]), 4000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(clear);
    };
  }, []);
  return (
    <div aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece rounded-sm"
          style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.6, background: p.color, animationDelay: `${p.delay}s` }}
        />
      ))}
    </div>
  );
}
