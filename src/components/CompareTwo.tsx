"use client";
// Compare two products from the quick view (UI pass 2026-12-16; test m1 in lib/xp.ts, 17-30 Dec, arm "on" only). "Compare" in the
// quick view keeps this product in the visitor's own browser (localStorage, one product); opening another product's quick view then
// offers "Compare with <that product>", which draws both side by side: the photo, the lowest in-stock store price and its store,
// the price per pack when the pack count is known, how many stores have it, and a link to each full page. It reads the quick view's
// own CDN-cached /api/quick responses, adds no server route, and changes nothing in either product's price rows or their order.
// Nothing is sent but the `cmp` event {k: add|open|go} (Vercel Web Analytics), no data about the visitor.
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/track";
import { money } from "@/lib/format";
import { REGIONS, type Region } from "@/lib/regions";
import { xpArm, xpSeen } from "@/lib/xp";

export interface CompareItem {
  api: string;
  href: string;
  region: Region;
  name: string;
  img: string | null;
}
interface Row {
  cents: number;
  open: boolean;
  price: string;
  name: string;
}
interface Got {
  rows: Row[];
  inStock: number;
  stores: number;
  ebay?: { packs: number | null };
}

const KEY = "cmp-pick";

function saved(): CompareItem | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as CompareItem | null;
    return v && typeof v.api === "string" && typeof v.href === "string" && typeof v.name === "string" ? v : null;
  } catch {
    return null;
  }
}
function send(k: "add" | "open" | "go"): void {
  try {
    track("cmp", { k });
  } catch {
    /* analytics never gets in the way */
  }
}

/** The quick view's Compare button (arm "on" of m1 only). */
export function CompareButton({ item }: { item: CompareItem }) {
  const [on, setOn] = useState(false);
  const [pick, setPick] = useState<CompareItem | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // Exposure in both arms: the quick view's prices loaded, so this visitor could have compared.
    xpSeen("m1");
    setOn(xpArm("m1") === "on");
    setPick(saved());
  }, [item.api]);
  if (!on) return null;
  const other = pick && pick.api !== item.api && pick.region === item.region ? pick : null;
  const isPicked = pick?.api === item.api;
  const keep = () => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(item));
    } catch {
      /* no storage: nothing to keep */
    }
    setPick(item);
    send("add");
  };
  return (
    <div className="mt-2">
      {other ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            send("open");
          }}
          className="btn-soft min-h-11 max-w-full truncate px-3 text-sm"
        >
          Compare with {other.name}
        </button>
      ) : isPicked ? (
        <p className="text-xs text-muted">Kept to compare. Open another product and tap Compare.</p>
      ) : (
        <button type="button" onClick={keep} className="btn-soft min-h-11 px-3 text-sm">
          Compare with another product
        </button>
      )}
      {other && (
        <button type="button" onClick={keep} className="ml-2 text-xs text-muted underline">
          Keep this one instead
        </button>
      )}
      {open && other && <CompareSheet a={other} b={item} onClose={() => setOpen(false)} />}
    </div>
  );
}

function useGot(api: string): Got | null | "loading" {
  const [got, setGot] = useState<Got | null | "loading">("loading");
  useEffect(() => {
    let live = true;
    fetch(api)
      .then((r) => (r.ok ? (r.json() as Promise<Got>) : null))
      .catch(() => null)
      .then((d) => live && setGot(d));
    return () => {
      live = false;
    };
  }, [api]);
  return got;
}

function Column({ item }: { item: CompareItem }) {
  const got = useGot(item.api);
  const market = REGIONS[item.region].market;
  const low = got && got !== "loading" ? got.rows.filter((r) => r.open).sort((x, y) => x.cents - y.cents)[0] ?? null : null;
  const packs = got && got !== "loading" ? got.ebay?.packs ?? null : null;
  return (
    <div className="min-w-0 rounded-xl border border-line p-3">
      <div className="plate relative mx-auto aspect-square w-full max-w-[160px]">
        {item.img && <img src={item.img} alt={item.name} className="absolute inset-0 h-full w-full object-contain p-2 mix-blend-multiply" />}
      </div>
      <p className="mt-2 line-clamp-3 min-h-[3.75rem] text-sm font-bold leading-5">{item.name}</p>
      <dl className="mt-2 space-y-2 text-sm">
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Lowest store price</dt>
          <dd className="tabular text-xl font-extrabold">{got === "loading" ? "…" : low ? low.price : "Not in stock"}</dd>
          {low && <dd className="truncate text-xs text-muted">{low.name}</dd>}
        </div>
        {low && packs && packs > 1 && (
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Per pack</dt>
            <dd className="tabular font-semibold">{money(Math.round(low.cents / packs), market)}</dd>
          </div>
        )}
        {got && got !== "loading" && got.stores > 0 && (
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">In stock</dt>
            <dd className="text-xs">
              {got.inStock} of {got.stores} {got.stores === 1 ? "store" : "stores"}
            </dd>
          </div>
        )}
      </dl>
      <a href={item.href} onClick={() => send("go")} className="btn-primary mt-3 flex min-h-11 w-full justify-center px-3 text-sm">
        See every price
      </a>
    </div>
  );
}

function CompareSheet({ a, b, onClose }: { a: CompareItem; b: CompareItem; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Compare two products">
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-line bg-surface p-4 shadow-lift sm:rounded-2xl sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Compare</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Column item={a} />
          <Column item={b} />
        </div>
        <p className="mt-3 text-xs text-muted">Store prices before shipping, from today&apos;s check. Every store, eBay and TCGplayer price is on each product&apos;s page.</p>
      </div>
    </div>
  );
}
