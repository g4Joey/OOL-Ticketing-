"use client";

import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/lib/ui";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("secondary", "md", "no-print")}>
      <Icon name="print" /> Print / save PDF
    </button>
  );
}
