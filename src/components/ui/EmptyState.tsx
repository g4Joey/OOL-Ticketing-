import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function EmptyState({ icon, title, children, action }: { icon: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-12 text-center">
      <span className="mb-4 grid size-16 place-items-center rounded-full bg-(image:--gradient-glow) bg-primary/5 text-primary" aria-hidden="true">
        <Icon name={icon} size={32} />
      </span>
      <h2 className="font-display text-lg font-bold text-on-surface">{title}</h2>
      {children && <div className="mt-1 max-w-sm text-sm text-on-surface-variant">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
