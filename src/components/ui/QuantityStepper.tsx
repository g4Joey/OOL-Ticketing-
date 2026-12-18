"use client";

import { Icon } from "./Icon";

interface Props {
  label: string;
  value: number;
  max: number;
  min?: number;
  onChange: (next: number) => void;
}

/** 44×44px targets (WCAG 2.5.5/2.5.8), labelled buttons, live value. */
export function QuantityStepper({ label, value, max, min = 0, onChange }: Props) {
  const btn =
    "grid size-11 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface transition active:scale-95 enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <div className="flex items-center gap-1" role="group" aria-label={`${label} quantity`}>
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Remove one ${label}`}>
        <Icon name="remove" />
      </button>
      <span role="status" aria-live="polite" className="w-8 text-center font-display text-base font-bold tabular-nums">
        {value}
      </span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`Add one ${label}`}>
        <Icon name="add" />
      </button>
    </div>
  );
}
