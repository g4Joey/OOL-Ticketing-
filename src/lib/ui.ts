/** Shared class recipes so buttons/inputs look and behave the same everywhere. */
const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,box-shadow,transform,color] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 select-none";

const sizes = {
  sm: "min-h-9 px-3.5 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-base",
} as const;

const variants = {
  /** Deep-teal brand gradient, white text (≥6:1). */
  primary: "bg-(image:--gradient-brand) text-on-primary shadow-(--shadow-card) hover:brightness-110",
  /** Neon accent with dark text — never white text on neon. */
  accent: "bg-(image:--gradient-accent) text-on-primary-fixed shadow-(--shadow-card) hover:brightness-105",
  secondary: "bg-surface-container-lowest text-on-surface border border-outline-variant hover:border-primary hover:text-primary",
  tonal: "bg-secondary-container text-on-secondary-container hover:brightness-95",
  ghost: "text-primary hover:bg-primary/8",
  danger: "bg-error text-on-error hover:brightness-110",
} as const;

export function buttonClass(variant: keyof typeof variants = "primary", size: keyof typeof sizes = "md", extra = "") {
  return `${base} ${sizes[size]} ${variants[variant]} ${extra}`;
}

export const inputClass =
  "w-full min-h-12 rounded-2xl border border-outline-variant bg-surface-container-lowest px-4 text-base text-on-surface placeholder:text-on-surface-variant/70 transition focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 aria-[invalid=true]:border-error aria-[invalid=true]:ring-error/15";

export const labelClass = "mb-1.5 block text-sm font-semibold text-on-surface";

export const cardClass = "rounded-3xl border border-outline-variant/70 bg-surface-container-lowest shadow-(--shadow-card)";
