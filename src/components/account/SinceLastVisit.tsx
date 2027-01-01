"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/track";
import { money, timeAgo } from "@/lib/format";
import { REGIONS } from "@/lib/regions";
import { collectChanges, productRef, seenKey, type Change, type Seen } from "@/lib/since-visit";
import type { Watch } from "@/lib/premium-member";
import type { VaultItem } from "@/lib/vault";

// "Since you last looked", at the top of the profile page (lib/since-visit.ts, 2026-12-28): price falls, returns to stock and rises on
// what this member opened, watches or owns. It is the reason behind the small number on the header's account button. Read in the browser
// from the region's cached price list; it opens nothing, asks nothing and is not there at all until something is being followed.
// Event `since_visit` {k: shown|click, n}.

const FIRST = 5;

type Tracked = Omit<Seen, "c" | "t">;

/** Watched and owned products with a page of ours (a single card has none in the sealed price list). */
export function trackedOf(items: readonly VaultItem[], watches: readonly Watch[]): Tracked[] {
  const out = new Map<string, Tracked>();
  const add = (path: string | null | undefined, id: string, n: string | null, img: string | null) => {
    const ref = productRef(path);
    if (ref && n && !out.has(seenKey(ref))) out.set(seenKey(ref), { ...ref, id, n, img });
  };
  for (const i of items) add(i.href, i.id, i.name, i.image ?? null);
  for (const w of watches) add(w.path?.replace("{r}", w.region.toLowerCase()), "", w.name, null);
  return [...out.values()];
}

const dayOf = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function Move({ c }: { c: Change }) {
  const pct = c.from ? Math.round((Math.abs(c.to - c.from) / c.from) * 100) : 0;
  if (c.kind === "back") return <span className="text-xs font-semibold text-open">Back in stock</span>;
  return (
    <span className={`text-xs font-semibold tabular-nums ${c.kind === "drop" ? "text-open" : "text-muted"}`}>
      <span aria-hidden="true">{c.kind === "drop" ? "▼" : "▲"}</span> {c.kind === "drop" ? "down" : "up"} {pct}%
    </span>
  );
}

/** One product that moved: photo, name, then and now. Shared with the home page's short list (SinceHome.tsx). */
export function ChangeLink({ c, why, onClick }: { c: Change; why: string; onClick: () => void }) {
  const market = REGIONS[c.r].market;
  return (
    <a href={`/${c.r}/p/${c.slug}`} onClick={onClick} className="group flex items-center gap-3 py-3">
      {c.img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.img} alt={c.n} width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-line" />
      ) : (
        <span aria-hidden="true" className="h-12 w-12 shrink-0 rounded-lg bg-raised" />
      )}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold leading-snug group-hover:underline">{c.n}</span>
        <span className="block text-xs text-muted">
          {why} · {c.from ? `${money(c.from, market)} on ${dayOf(c.t)}` : `sold out on ${dayOf(c.t)}`}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-semibold tabular-nums">{money(c.to, market)}</span>
        <Move c={c} />
      </span>
    </a>
  );
}

export function SinceLastVisit({ items, watches }: { items: readonly VaultItem[]; watches: readonly Watch[] }) {
  const [v, setV] = useState<{ list: Change[]; following: number; checkedAt: string | null } | null>(null);
  const [all, setAll] = useState(false);

  // Once per visit to the page: showing the list makes today's prices the new starting point.
  useEffect(() => {
    let live = true;
    collectChanges(trackedOf(items, watches)).then(
      (r) => {
        if (!live) return;
        setV(r);
        if (r.list.length) track("since_visit", { k: "shown", n: r.list.length });
      },
      () => {
        /* no price list, no claim */
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!v || !v.following) return null;
  const read = v.checkedAt ? ` Prices read ${timeAgo(v.checkedAt)}.` : "";
  if (!v.list.length)
    return (
      <p className="mb-4 px-1 text-sm text-muted" data-testid="since-visit-quiet">
        No price has moved on the {v.following === 1 ? "product" : `${v.following} products`} you opened, watch or own since you last looked.{read}
      </p>
    );
  const own = new Set(items.map((i) => productRef(i.href)).flatMap((r) => (r ? [seenKey(r)] : [])));
  const watched = new Set(watches.map((w) => productRef(w.path?.replace("{r}", w.region.toLowerCase()))).flatMap((r) => (r ? [seenKey(r)] : [])));
  const why = (c: Change) => (own.has(seenKey(c)) ? "You own this" : watched.has(seenKey(c)) ? "You're watching this" : "You looked at this");
  const rows = all ? v.list : v.list.slice(0, FIRST);

  return (
    <section className="card mb-4 p-5 sm:p-6" aria-labelledby="since-h" data-testid="since-visit">
      <h2 id="since-h" className="font-display text-lg font-bold">Since you last looked</h2>
      <ul className="mt-2 divide-y divide-line">
        {rows.map((c) => (
          <li key={seenKey(c)}>
            <ChangeLink c={c} why={why(c)} onClick={() => track("since_visit", { k: "click", n: v.list.length })} />
          </li>
        ))}
      </ul>
      {v.list.length > FIRST && !all && (
        <button type="button" onClick={() => setAll(true)} className="btn-ghost mt-2 min-h-10 text-sm">
          Show all {v.list.length}
        </button>
      )}
      <p className="mt-2 text-xs text-muted">Cheapest price in stock then and now.{read}</p>
    </section>
  );
}
