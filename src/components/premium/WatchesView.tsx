"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GiveawayWatchPicks } from "@/components/giveaway/GiveawayWatchPicks";
import { loadWatches, PREMIUM_SIGN_IN, readStored, writeStored, type Watch } from "@/lib/premium-member";

const SYMBOL: Record<string, string> = { US: "US$", CA: "CA$", AU: "A$", NZ: "NZ$", SG: "S$", UK: "£", EU: "€" };
const money = (c: number, region: string) => `${SYMBOL[region] ?? ""}${(c / 100).toFixed(2)}`;

/** The badge on a watch (UI pass 2026-12-16): has it reached the member's price, how far off is it, is it in stock? From the
 *  service's own fields only (the lowest in-stock price now and the alert's price); hits are listed first. */
function badge(w: Watch): { tone: "hit" | "near" | "far" | "out"; label: string } | null {
  if (w.kind === "restock") return w.priceCents ? { tone: "hit", label: "In stock now" } : w.name ? { tone: "out", label: "Sold out" } : null;
  if (!w.priceCents) return w.name ? { tone: "out", label: "Sold out" } : null;
  if (!w.targetCents) return null;
  if (w.priceCents <= w.targetCents) return { tone: "hit", label: "At your price" };
  const gap = Math.max(1, Math.round(((w.priceCents - w.targetCents) / w.targetCents) * 100));
  return { tone: gap <= 10 ? "near" : "far", label: `${gap}% above your price` };
}
const TONE: Record<string, string> = {
  hit: "bg-[#e3f4e9] text-[#0d6b3a]",
  near: "bg-[#fff3d6] text-[#7a4b00]",
  far: "bg-raised text-muted",
  out: "bg-raised text-muted",
};
const isHit = (w: Watch) => badge(w)?.tone === "hit";
const hrefOf = (w: Watch) => (w.path && w.path.startsWith("/") ? w.path.replace("{r}", w.region.toLowerCase()) : null);

/** /watches: the member's price and back-in-stock watches, with stop buttons. Browser-only. */
export function WatchesView() {
  const [state, setState] = useState<{ s: "loading" } | { s: "out" } | { s: "error" } | { s: "ok"; premium: boolean; watches: Watch[] }>({ s: "loading" });

  async function load(remove?: string) {
    const cur = readStored();
    if (!cur) return setState({ s: "out" });
    const r = await loadWatches(cur.t, remove);
    if (r.kind === "invalid") {
      writeStored(null);
      return setState({ s: "out" });
    }
    setState(r.kind === "ok" ? { s: "ok", premium: r.premium, watches: r.watches } : { s: "error" });
  }
  useEffect(() => {
    void load();
  }, []);

  if (state.s === "loading") return <p className="text-muted" aria-live="polite">Loading your watches…</p>;
  if (state.s === "out") {
    return (
      <p>
        Sign in to see your watches. <a className="underline" href={PREMIUM_SIGN_IN}>Sign in</a> or <Link className="underline" href="/premium">see Premium</Link>.
      </p>
    );
  }
  if (state.s === "error") return <p>Couldn&rsquo;t load your watches. Try again in a minute.</p>;
  const { watches, premium } = state;
  return (
    <div>
      {!premium && (
        <p className="card mb-4 p-4 text-sm">
          Every price alert you set with this email is listed here, on any device. <Link className="underline" href="/premium">Premium</Link> raises the limit to 200 alerts.
        </p>
      )}
      {watches.length === 0 ? (
        <>
          <p className="text-muted">No individual email alerts yet. On any product page, tap &ldquo;Email me when the price drops&rdquo; and it shows up here.</p>
          <GiveawayWatchPicks surface="watches" />
        </>
      ) : (
        <ul className="grid gap-3">
          {[...watches].sort((x, y) => Number(isHit(y)) - Number(isHit(x))).map((w) => (
            <li key={w.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                {badge(w) && <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[badge(w)!.tone]}`}>{badge(w)!.label}</span>}
                <p className="font-semibold">
                  {w.path ? <a className="hover:underline" href={w.path.startsWith("/") ? w.path.replace("{r}", w.region.toLowerCase()) : "#"}>{w.name || "Product"}</a> : w.name || "New watch (first check runs on the next daily update)"}
                </p>
                <p className="text-sm text-muted">
                  {w.kind === "restock" ? "Back-in-stock watch" : `Price alert at ${w.targetCents ? money(w.targetCents, w.region) : ""} or less`} · {w.region}
                  {w.priceCents ? ` · lowest in-stock price now ${money(w.priceCents, w.region)}` : w.name ? " · sold out right now" : ""}
                  {w.notifiedAt ? ` · last emailed ${new Date(w.notifiedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}
                </p>
              </div>
              <span className="flex flex-wrap items-center gap-2">
                {isHit(w) && hrefOf(w) && (
                  <a className="btn-primary" href={hrefOf(w)!}>
                    See prices
                  </a>
                )}
                <button type="button" className="btn-ghost" onClick={() => void load(w.id)}>Stop watching</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-muted">Emails come from our shared alert service, checked once a day after the price update. Prices are the lowest in-stock store price, before postage.</p>
    </div>
  );
}
