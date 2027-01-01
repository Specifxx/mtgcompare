"use client";
import { useCallback, useState } from "react";
import { pressLocked } from "@/lib/feature-lock";
import { isFreeRange, type HistoryRange } from "@/lib/history-access";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";
import { SaleTail } from "@/components/plans/sale";
import { TrialStart, TrialWords } from "@/components/plans/trial-start";
import { usePremium } from "./usePremium";

// The price chart's Premium half (owner, 2026-12-30): 30D, 3M and All carry a padlock for a visitor without Premium. Pressing one says
// what Premium adds, in place, with one button straight to /premium; nothing opens by itself. A member's press fetches the full series
// (`src`), which the page itself never carries (lib/history-access.ts).

export interface HistoryGate<T> {
  /** The visitor is a member: no padlocks. */
  member: boolean;
  /** The full series, once a member has asked for it. */
  full: T | null;
  busy: boolean;
  failed: boolean;
  /** The locked range a visitor pressed, while its offer is open. */
  asked: HistoryRange | null;
  /** A range was pressed: true when the chart may show it now or as soon as `full` arrives. */
  press: (key: HistoryRange) => boolean;
  close: () => void;
}

export function useHistoryGate<T>(src: string | null | undefined): HistoryGate<T> {
  const pm = usePremium();
  const [full, setFull] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState<HistoryRange | null>(null);
  const member = pm.status === "member";
  const press = useCallback(
    (key: HistoryRange) => {
      setFailed(false);
      if (isFreeRange(key)) {
        setAsked(null);
        return true;
      }
      if (!member || !src) {
        setAsked(key);
        pressLocked("price_history", pm.status === "free");
        return false;
      }
      if (!full && !busy) {
        setBusy(true);
        fetch(src)
          .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))))
          .then(setFull)
          .catch(() => setFailed(true))
          .finally(() => setBusy(false));
      }
      return true;
    },
    [member, src, full, busy, pm.status],
  );
  return { member, full, busy, failed, asked, press, close: () => setAsked(null) };
}

/** The offer a padlocked range opens under the chart's buttons: subtle, in place, only after a press. */
export function HistoryOffer({ since, onClose }: { since?: string | null; onClose: () => void }) {
  return (
    <div role="status" data-history-offer="" className="mb-3 flex w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line px-3 py-2.5 text-sm">
      <span className="min-w-0 flex-1 basis-56">
        <strong className="font-semibold">See the full price history{since ? ` since ${since}` : ""}.</strong> <span className="text-muted">Part of Premium: <TrialWords line={PREMIUM_PRICE_LINE} />.<SaleTail /></span>
      </span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <TrialStart surface="gate:price-history" href="/premium?from=price_history" className="btn-primary min-h-10 px-4" />
        <button type="button" className="min-h-10 font-semibold text-muted underline-offset-2 hover:underline" onClick={onClose}>
          Not now
        </button>
      </span>
    </div>
  );
}

/** The small padlock on a locked range (decorative: the button's own label says it). */
export function RangeLock() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="ml-1 inline h-2.5 w-2.5 shrink-0 opacity-70" fill="currentColor">
      <path d="M11 6V4.5a3 3 0 0 0-6 0V6H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1Zm-4.5 0V4.5a1.5 1.5 0 0 1 3 0V6h-3Z" />
    </svg>
  );
}
