"use client";
// A row of filter or list pills that is wider than the screen. A phone showed the first two or three of them and nothing said there were
// more (a visitor, 2026-12-28: "il est plutôt difficile d'accéder aux différents filtres"). Now a "More" button stands at the end of any row
// that does not fit and opens all of it, wrapped; a row that fits has no button. The row still scrolls sideways, every pill stays in the
// HTML, and nothing moves on load: the button is beside the row, never under it.
import { useEffect, useRef, useState } from "react";

export function MoreRow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [fit, setFit] = useState<"over" | "fit" | undefined>();

  useEffect(() => {
    const row = box.current?.firstElementChild as HTMLElement | null | undefined;
    if (!row || open) return;
    const measure = () => {
      const beside = btn.current?.offsetWidth ?? 0;
      setFit(row.scrollWidth > row.clientWidth + beside + 4 ? "over" : "fit");
    };
    measure();
    // The one that is on is in view, whatever its place in the row.
    const on = row.querySelector<HTMLElement>('[aria-current="page"],[aria-current="true"],[aria-pressed="true"]');
    if (on) {
      const past = on.getBoundingClientRect().right - row.getBoundingClientRect().right;
      if (past > 0) row.scrollLeft += past + 24;
    }
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(measure);
    seen.observe(row);
    return () => seen.disconnect();
  }, [open]);

  return (
    <div ref={box} className={`more-row ${className}`} data-open={open || undefined} data-fit={fit}>
      {children}
      <button ref={btn} type="button" className="more-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Less" : "More"}
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </div>
  );
}
