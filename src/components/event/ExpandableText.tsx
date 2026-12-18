"use client";

import { useId, useState } from "react";

export function ExpandableText({ text, lines = 4 }: { text: string; lines?: number }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const long = text.length > 280;
  return (
    <div>
      <p id={id} className={`whitespace-pre-line text-on-surface-variant ${!open && long ? "line-clamp-4" : ""}`} style={{ WebkitLineClamp: !open && long ? lines : undefined }}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="mt-1 min-h-11 text-sm font-semibold text-primary"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}
