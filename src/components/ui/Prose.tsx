import type { ReactNode } from "react";

/** Readable long-form text: ~70ch measure, comfortable leading. */
export function Prose({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-[70ch] px-4 py-8 md:px-6">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      {updated && <p className="mt-1 text-sm text-on-surface-variant">Last updated {updated}</p>}
      <div className="mt-6 space-y-4 leading-relaxed text-on-surface-variant [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-on-surface [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-on-surface">
        {children}
      </div>
    </article>
  );
}
