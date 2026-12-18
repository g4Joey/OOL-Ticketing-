import { Icon } from "./Icon";

const STEPS = ["Tickets", "Details", "Payment", "Done"] as const;

/** Progress for the purchase flow; current step is exposed with aria-current. */
export function StepIndicator({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Checkout progress">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={active ? "step" : undefined}>
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                done ? "bg-primary text-on-primary" : active ? "bg-primary-container text-on-primary-fixed ring-2 ring-primary" : "bg-surface-container-high text-on-surface-variant"
              }`}
            >
              {done ? <Icon name="check" size={16} /> : n}
            </span>
            <span className={`text-xs font-semibold ${active ? "text-on-surface" : "text-on-surface-variant"} ${active ? "" : "max-sm:sr-only"}`}>
              {label}
              {done && <span className="sr-only"> (completed)</span>}
            </span>
            {n < STEPS.length && <span className={`h-0.5 flex-1 rounded-full ${done ? "bg-primary" : "bg-surface-container-high"}`} aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
