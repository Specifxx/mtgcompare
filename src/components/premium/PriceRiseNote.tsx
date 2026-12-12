"use client";

import { useEffect, useState } from "react";

// Premium's price rise (owner, 8 Dec 2026, RiftCompare DECISIONS.md "Premium rises to $5.99 a month or $49.99 a year from
// 1 January 2027"): the shared Premium service charges every site's new subscribers the same Prices, so the note is true here
// too. Shown at the top of the plan card (owner, 2026-12-11: "the note that premium is increasing is at the very top"), never
// to a member (the card shows it only to a visitor who has not bought), and gone by itself at the cutover: midnight Sydney,
// 31 Dec 2026 13:00 UTC, the same instant as RiftCompare's PREMIUM_RISE_CUTOVER_MS.
export const PREMIUM_RISE_CUTOVER_MS = Date.UTC(2026, 11, 31, 13, 0, 0);

/**
 * True from the cutover on. False on the server and the first paint (the page is cached, so the HTML must not depend on the
 * clock), then the visitor's own clock decides. The plan card reads it too: from that instant it shows the new prices, the ones
 * the shared Premium service charges a new subscriber, never the old ones beside a button that now costs more.
 */
export function usePremiumRisen(): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => setOver(Date.now() >= PREMIUM_RISE_CUTOVER_MS), []);
  return over;
}

export function PriceRiseNote() {
  const over = usePremiumRisen();
  if (over) return null;
  return (
    <div className="mb-4 rounded-lg border border-stale/40 bg-stale-soft px-3 py-2 text-[11px] leading-snug text-ink" data-price-rise>
      <p className="text-sm font-bold text-stale">Price increasing soon — lock in US$4.99/month now</p>
      <p className="mt-0.5">
        Premium&apos;s price rises on 1 January 2027, to US$5.99/month or US$49.99/year. Subscribe before then to keep US$4.99/month
        for as long as you stay subscribed. Existing subscribers are never re-priced.
      </p>
    </div>
  );
}
