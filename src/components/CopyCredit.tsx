"use client";

import { useState } from "react";

// The credit line of a page made to be quoted (/price-report, 2026-12-30): the words and the address in one tap, as text any editor takes.
// Nothing is asked for in return and nothing is counted. With no clipboard the line is there to select.
export function CopyCredit({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  return (
    <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
      <p className="select-all break-words text-sm leading-6 text-ink">{text}</p>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          className="btn-ghost"
          onClick={() =>
            Promise.resolve()
              .then(() => navigator.clipboard.writeText(text))
              .then(
                () => setSaid("Copied"),
                () => setSaid("Select the line above to copy it"),
              )
          }
        >
          Copy the credit
        </button>
        <span role="status" className="text-sm text-muted">
          {said}
        </span>
      </div>
    </div>
  );
}
