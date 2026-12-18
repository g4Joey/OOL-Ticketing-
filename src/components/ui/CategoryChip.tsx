"use client";

import { Icon } from "./Icon";

interface CategoryChipProps {
  label: string;
  icon: string;
  isActive?: boolean;
  onClick?: () => void;
}

/** Filter chip: a toggle button that exposes its state via aria-pressed. */
export function CategoryChip({ label, icon, isActive = false, onClick }: CategoryChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className={`flex min-h-11 shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition active:scale-95 ${
        isActive
          ? "bg-(image:--gradient-brand) text-on-primary shadow-(--shadow-card)"
          : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary"
      }`}
    >
      <Icon name={icon} filled={isActive} size={18} />
      {label}
    </button>
  );
}
