"use client";
// The sort and filter bar over a product grid (owner, 2026-11-23 UX review, P0 3; rules in lib/grid-sort.ts). Browser only:
// it reorders the grid's cards with CSS `order` and hides the ones a filter leaves out. Nothing moves until the visitor picks.
// `own` is the order the list arrives in (ownSort), `surface` the page it is on: what the Sort box says until the visitor picks.
import { useEffect, useMemo, useRef, useState } from "react";
import { usePremium } from "@/components/premium/usePremium";
import { LockedHint, LockGlyph } from "@/components/premium/LockedHint";
import { pressLocked, readViews, writeViews, type LockedFeature, type SavedView } from "@/lib/feature-lock";
import { GRID_SORTS, PRICE_BANDS, gridKeep, gridOrder, listedSort, type GridFilter, type GridItem, type GridSort } from "@/lib/grid-sort";

const num = (v: string | undefined) => (v == null || v === "" ? null : Number(v));

// `nested` (the browse page): the bar sits under that page's own search bar, which sorts the whole list and picks its set and price. It
// only adds what that bar lacks and leaves the order alone: a second Sort, and a price filter for the 48 cards on the page alone,
// stood there until 23 December 2026.
export function GridControls({ gridId, surface, own, sets, eras, langs, bandLabels }: { gridId: string; surface: string; own: GridSort; sets: string[]; eras: string[]; langs: string[]; bandLabels: string[] }) {
  const nested = surface === "browse";
  const [sort, setSort] = useState<GridSort>(own);
  const [f, setF] = useState<GridFilter>({});
  const [shown, setShown] = useState<number | null>(null);
  // Phones (below md): only Sort and a Filters toggle show, so the products start on the first screen (design pass 2026-12-16:
  // the open bar was six rows, 400px, above the first card). From md the bar is one open row, as before.
  const [more, setMore] = useState(false);
  // Premium (owner, 2026-12-03): "% under median" as a sort and as a floor, and saved views. Visible and padlocked for everyone else
  // (lib/feature-lock.ts); the effect below ignores them unless the browser's membership says Premium.
  const [minUnder, setMinUnder] = useState(0);
  const [hint, setHint] = useState<LockedFeature | null>(null);
  const [views, setViews] = useState<SavedView[]>([]);
  const pm = usePremium();
  const adv = pm.status === "member";
  const lockedUi = pm.status === "out" || pm.status === "free";
  useEffect(() => setViews(readViews(window.location.pathname)), []);
  const lock = (f: LockedFeature) => {
    pressLocked(f, pm.status === "free");
    setHint(f);
  };
  const items = useRef<{ el: HTMLElement; it: GridItem }[]>([]);
  const total = useRef(0);

  useEffect(() => {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    items.current = [...grid.querySelectorAll<HTMLElement>("[data-gp]")].map((el, i) => ({
      el,
      it: { i, price: num(el.dataset.gp), pack: num(el.dataset.gk), under: num(el.dataset.gu), date: el.dataset.gn || null, set: el.dataset.gs || "", era: el.dataset.ge || "", lang: el.dataset.gl || "" },
    }));
    total.current = items.current.length;
  }, [gridId]);

  const sortNow: GridSort = nested || (sort === "under" && !adv) ? own : sort;
  const floor = adv ? minUnder : 0;
  const active = sortNow !== own || !!(f.set || f.era || f.lang || f.band || floor);
  useEffect(() => {
    if (!items.current.length) return;
    const order = gridOrder(items.current.map((x) => x.it), sortNow);
    const pos = new Map(order.map((it, n) => [it.i, n]));
    let n = 0;
    for (const { el, it } of items.current) {
      const keep = gridKeep(it, f) && (!floor || (it.under ?? 0) >= floor);
      if (keep) n++;
      el.style.display = keep ? "" : "none"; // not `hidden`: the card's own `flex` class would win over it
      el.style.order = sortNow !== own ? String(pos.get(it.i)) : "";
    }
    setShown(active ? n : null);
  }, [gridId, own, sortNow, f, active, floor]);

  const sel = "min-h-10 rounded-lg border border-line bg-surface px-2 text-sm text-ink";
  const narrowed = Number(!!f.set) + Number(!!f.era) + Number(!!f.lang) + Number(!!f.band) + Number(!!floor);
  const sorts = own === "listed" ? [listedSort(surface), ...GRID_SORTS] : GRID_SORTS;
  const opts = useMemo(() => PRICE_BANDS.map((b, i) => ({ v: String(i), label: bandLabels[i] ?? "" })), [bandLabels]);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Sort and filter">
      {!nested && (
        <label className="flex items-center gap-1.5 text-sm text-muted">
          Sort
          <select className={sel} value={sortNow} onChange={(e) => (e.target.value === "under" && lockedUi ? lock("under_market") : e.target.value === "under" && !adv ? undefined : setSort(e.target.value as GridSort))}>
            {sorts.map((s) => (
              <option key={s.key} value={s.key}>
                {s.key === "under" && lockedUi ? `${s.label} · Premium` : s.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className={`chip min-h-10 whitespace-nowrap md:hidden ${more || narrowed ? "chip-on" : ""}`}
        aria-expanded={more}
        aria-controls={`${gridId}-more`}
        onClick={() => setMore(!more)}
      >
        {nested ? "More filters" : "Filters"}{narrowed ? ` · ${narrowed}` : ""}
      </button>
      <div id={`${gridId}-more`} className={`${more ? "flex" : "hidden"} w-full flex-wrap items-center gap-2 md:contents`}>
      {!nested && sets.length > 1 && (
        <select aria-label="Set" className={sel} value={f.set ?? ""} onChange={(e) => setF({ ...f, set: e.target.value || undefined })}>
          <option value="">All sets</option>
          {sets.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}
      {eras.length > 1 && (
        <select aria-label="Era" className={sel} value={f.era ?? ""} onChange={(e) => setF({ ...f, era: e.target.value || undefined })}>
          <option value="">All eras</option>
          {eras.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}
      {langs.length > 1 && (
        <select aria-label="Language" className={sel} value={f.lang ?? ""} onChange={(e) => setF({ ...f, lang: e.target.value || undefined })}>
          <option value="">All languages</option>
          {langs.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}
      {!nested && (
        <select
          aria-label="Price"
          className={sel}
          value={f.band ? String(PRICE_BANDS.findIndex((b) => b[0] === f.band![0])) : ""}
          onChange={(e) => setF({ ...f, band: e.target.value === "" ? null : PRICE_BANDS[Number(e.target.value)] })}
        >
          <option value="">Any price</option>
          {opts.map((o) => (
            <option key={o.v} value={o.v}>
              {o.label}
            </option>
          ))}
        </select>
      )}
      {/* Reserve room for the lock icons before membership loads, so the grid stays put. */}
      {[10, 20].map((n) => (
        <button
          key={`u${n}`}
          type="button"
          aria-pressed={adv && minUnder === n}
          aria-label={`${n}% or more under the median${lockedUi ? ", a Premium filter" : ""}`}
          onClick={() => (lockedUi ? lock("under_market") : adv ? setMinUnder(minUnder === n ? 0 : n) : undefined)}
          className={`chip min-h-10 min-w-[11.25rem] whitespace-nowrap ${adv && minUnder === n ? "chip-on" : ""}`}
        >
          {lockedUi && <LockGlyph />}{n}%+ under median
        </button>
      ))}
      <button
        type="button"
        className="chip min-h-10 min-w-[9rem] whitespace-nowrap"
        aria-label={`Save this view${lockedUi ? ", a Premium feature" : ""}`}
        onClick={() => {
          if (lockedUi) return lock("saved_views");
          if (!adv || !active) return;
          const hash = JSON.stringify({ s: sortNow, f, u: floor });
          if (views.some((v) => v.hash === hash)) return;
          const name = [sortNow !== own ? sorts.find((x) => x.key === sortNow)?.label : "", floor ? `${floor}%+ under` : "", f.set, f.era, f.band ? opts[PRICE_BANDS.findIndex((b) => b[0] === f.band![0])]?.label : ""].filter(Boolean).join(" · ") || "My view";
          const next = [{ name: name.slice(0, 48), hash }, ...views].slice(0, 8);
          setViews(next);
          writeViews(window.location.pathname, next);
        }}
      >
        {lockedUi && <LockGlyph />}Save this view
      </button>
      {adv && views.map((v) => (
        <span key={v.hash} className="inline-flex items-center">
          <button
            type="button"
            className="chip min-h-10 whitespace-nowrap"
            onClick={() => {
              try {
                const j = JSON.parse(v.hash) as { s?: GridSort; f?: GridFilter; u?: number };
                setSort(sorts.some((x) => x.key === j.s) ? (j.s as GridSort) : own);
                setF(j.f ?? {});
                setMinUnder(j.u === 10 || j.u === 20 ? j.u : 0);
              } catch {
                /* a saved view this version cannot read is just ignored */
              }
            }}
          >
            {v.name}
          </button>
          <button type="button" className="px-1 text-sm font-semibold text-muted hover:text-ink" aria-label={`Remove saved view ${v.name}`} onClick={() => { const next = views.filter((x) => x.hash !== v.hash); setViews(next); writeViews(window.location.pathname, next); }}>✕</button>
        </span>
      ))}
      </div>
      {hint && lockedUi && <div className="w-full"><LockedHint feature={hint} signedIn={pm.status === "free"} onClose={() => setHint(null)} /></div>}
      {active && (
        <>
          <span className="text-sm text-muted" aria-live="polite">
            {shown} of {total.current}
          </span>
          <button type="button" className="text-sm font-semibold text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => (setSort(own), setF({}), setMinUnder(0))}>
            Reset
          </button>
        </>
      )}
    </div>
  );
}
