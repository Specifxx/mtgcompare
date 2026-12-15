"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { money } from "@/lib/format";
import { pendingBasket } from "@/lib/basket-return";
import { lockedFrom, pressLocked } from "@/lib/feature-lock";
import { checkToken, readStored, trackPremium } from "@/lib/premium-member";
import { listKey, movement, pendingRelease, phase, readLists, RETURN_KEY, type Listing, type Release, type Snapshot } from "@/lib/release-watch";
import { usePremium } from "./usePremium";

function useLists() {
  const v = usePremium();
  const token = v.status === "member" || v.status === "free" ? v.info.t : "";
  const [data, setData] = useState<{ key: string; rows: Snapshot[]; token: string }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!token) return;
    let live = true;
    listKey(token).then(key => {
      if (live) setData({ key, rows: readLists(key), token });
    }).catch(() => { if (live) setError("Allow browser storage to use release watchlists."); });
    return () => { live = false; };
  }, [token]);
  const current = data && data.token === token ? data : null;
  async function update(path: string, add?: Snapshot) {
    if (!current || busy) return;
    setBusy(true);
    setError("");
    try {
      if (add) {
        const status = await checkToken(token);
        if (status.kind !== "ok" || !status.premium) {
          setError(status.kind === "error" ? "Couldn’t verify Premium. Please try again." : "Refresh and sign in with active Premium to save this set.");
          return;
        }
      }
      if (readStored()?.t !== token) { setError("Account changed. Refresh this page."); return; }
      const rows = readLists(current.key).filter(x => x.path !== path);
      if (add) rows.unshift(add);
      localStorage.setItem(current.key, JSON.stringify(rows));
      setData({ ...current, rows });
      trackPremium(add ? "release_watch_saved" : "release_watch_removed", { path });
      try { if (add && pendingRelease()?.path === path) sessionStorage.removeItem(RETURN_KEY); } catch { /* Already saved */ }
    } catch { setError("Couldn’t update this watchlist. Check browser storage and try again."); }
    finally { setBusy(false); }
  }
  return { rows: current?.rows, status: v.status, busy, update, error };
}

export function ReleaseWatch({ item, listings, launch }: { item: Release; listings: Listing[]; launch: boolean }) {
  const { rows, status, busy, update, error } = useLists();
  const saved = rows?.find(x => x.path === item.path);
  const market = item.path.split("/")[1].toUpperCase();
  if (!launch && (!saved || status !== "member")) return null;
  const changes = saved ? listings.flatMap(([slug, name, price]) => {
    const change = movement(saved.prices[slug], price);
    if (change === null) return [];
    const label = typeof change === "string" ? change : (change < 0 ? "Down " : "Up ") + money(Math.abs(change), market);
    return [<li key={slug} className="border-t border-line py-2">
      <Link href={`/${market.toLowerCase()}/p/${slug}`} prefetch={false} className="font-semibold underline">{name}</Link>
      <span className="block text-sm">{label}{price !== null && ` · ${money(price, market)}`}</span>
    </li>];
  }) : [];
  return (
    <section id="release-watch" aria-label="Release watchlist" className="card mt-6 scroll-mt-28 p-4 sm:p-5">
      <h2 className="text-lg font-bold">Release week watchlist</h2>
      <p className="mt-1 text-sm text-muted">Track {listings.length} sealed {listings.length === 1 ? "listing" : "listings"} in {market}. Reopen this set to see new listings, price changes and stock updates since you saved it.</p>
      <p className="mt-1 text-xs text-muted">Saved in this browser for this sign-in. No emails. Individual price alerts stay free.</p>
      {status === "member" && rows ? (
        <>
          {saved && <div className="mt-3" aria-live="polite">
            <p className="font-semibold">{changes.length ? `${changes.length} changed since ` : "No changes since "}{new Date(saved.saved).toLocaleDateString()}</p>
            <ul className="mt-2">{changes}</ul>
          </div>}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button type="button" disabled={busy} className={saved ? "btn-ghost min-h-11" : "btn-primary min-h-11"}
              onClick={() => update(item.path, saved ? undefined : { ...item, saved: Date.now(), prices: Object.fromEntries(listings.map(([slug,,price]) => [slug, price])) })}>
              {busy ? "Updating…" : saved ? "Stop watching" : "Watch this set"}
            </button>
            <Link className="text-sm underline" prefetch={false} href="/watches">My watches</Link>
          </div>
        </>
      ) : status === "out" || status === "free" ? (
        <div className="mt-3">
          <Link href="/premium?plan=passes&from=release_watch" prefetch={false} className="btn-primary min-h-11" onClick={() => {
            pressLocked("release_watch", status === "free");
            try { sessionStorage.setItem(RETURN_KEY, JSON.stringify({ ...item, expires: Date.now() + 86400000 })); } catch { /* Optional return link */ }
          }}>View Premium options</Link>
          <p className="mt-2 text-sm">Included with Premium. A US$2.99 Week Pass starts at purchase, lasts seven days and never renews. Release date {item.date}.</p>
        </div>
      ) : !error && <p role="status">Checking membership…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export function ReleaseLists() {
  const { rows, status, busy, update, error } = useLists();
  if (!rows?.length && !error) return null;
  return <section className="card mt-5 p-4" aria-label="Saved sets">
    <h2 className="text-lg font-bold">Release week watchlists</h2>
    {status === "free" && <p><Link href="/premium?plan=passes" className="underline">Renew Premium</Link> to compare changes. You can still remove saved sets.</p>}
    {rows?.map(x => <div key={x.path} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
      <Link href={x.path + "#release-watch"} prefetch={false} className="font-semibold underline" onClick={() => trackPremium("release_watch_return")}>
        {x.name} · {x.path.split("/")[1].toUpperCase()}
        <span className="block text-sm font-normal">{phase(x.date, Date.now())} · {x.date}</span>
      </Link>
      <button type="button" className="min-h-11 underline" disabled={busy} aria-label={`Remove ${x.name} ${x.path.split("/")[1]}`} onClick={() => update(x.path)}>Remove</button>
    </div>)}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function ReleaseReturn({ member = false }: { member?: boolean }) {
  const [item, setItem] = useState<Release | null>(null);
  const [basket, setBasket] = useState<ReturnType<typeof pendingBasket>>(null);
  useEffect(() => {
    if (lockedFrom() === "best_basket") setBasket(pendingBasket());
    else if (lockedFrom() === "release_watch") setItem(pendingRelease());
  }, []);
  if (basket) return member ? <a className="btn-primary" href={`/${basket.region}/best-basket`} onClick={() => trackPremium("basket_return")}>See my store plan</a> :
    <p className="mb-3 text-sm">Best Basket · {basket.region.toUpperCase()} · {basket.lines.length} {basket.lines.length === 1 ? "product" : "products"}. Any plan unlocks the store breakdown. Prices and shipping refresh when you return.</p>;
  if (!item) return null;
  return member ? <Link className="btn-primary" href={item.path + "#release-watch"} prefetch={false}>Watch {item.name}</Link> :
    <p className="mb-3 text-sm">Watch <strong>{item.name}</strong> with any Premium plan. Release date {item.date}. {Date.parse(item.date) >= Date.now() + 7 * 86400000
      ? "A Week Pass bought today ends before release. Wait until launch for the full week, or start now to track pre-orders."
      : "Passes start when you pay."}</p>;
}
