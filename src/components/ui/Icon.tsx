import type { CSSProperties } from "react";

interface IconProps {
  name: string;
  /** Provide only when the icon conveys meaning on its own (no visible text). */
  label?: string;
  filled?: boolean;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** Material Symbols ligature icon. Decorative (aria-hidden) by default. */
export function Icon({ name, label, filled, size = 20, className = "", style }: IconProps) {
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };
  return (
    <span
      {...a11y}
      translate="no"
      className={`material-symbols-outlined shrink-0 ${filled ? "fill" : ""} ${className}`}
      style={{ fontSize: size, width: size, height: size, overflow: "hidden", ...style }}
    >
      {name}
    </span>
  );
}
