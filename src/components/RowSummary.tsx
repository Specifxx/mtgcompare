"use client";

import type { ReactNode } from "react";

/**
 * The row of a <details> that stays under the header while its long contents scroll by (SetPriceList). Closed from down there, the page
 * goes back to the row: left alone, the reader would be wherever the suddenly shorter page puts them.
 */
export function RowSummary({ className, children }: { className: string; children: ReactNode }) {
  return (
    <summary
      className={className}
      onClick={(e) => {
        const row = e.currentTarget.parentElement as HTMLDetailsElement;
        const stuck = e.currentTarget.getBoundingClientRect().top > row.getBoundingClientRect().top + 1;
        if (!row.open || !stuck) return;
        e.preventDefault();
        row.open = false;
        row.scrollIntoView();
      }}
    >
      {children}
    </summary>
  );
}
