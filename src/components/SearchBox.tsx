"use client";

import { cardImage, usd } from "@/lib/cards-client";
import { track } from "@/lib/track";
import { gaEvent } from "@/lib/gtag";
import Link from "@/components/Link";
import { usePathname, useRouter } from "next/navigation";
import { bxArmNow } from "@/lib/bx";
import { boxFirstProducts } from "@/lib/search-box-first";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import type { ProductCardData } from "@/lib/data";
import { money, plural } from "@/lib/format";
import { thumb } from "@/lib/images";
import { BROWSE_QUERY_EVENT, cardSearchHref, isBrowsePath, loadIndex, peekIndex, searchHref, searchOptions, type CardHit, type CardSetHit, type LoadedIndex, type SearchOption } from "@/lib/index-client";
import { REGIONS, type Region } from "@/lib/regions";
import { ABROAD, useAbroad } from "@/lib/use-abroad";
import { Icon } from "./Icon";
import { StockPill } from "./StockPill";
import { missWords } from "@/lib/visit-signals";

// The site's search box: the header's (size "sm") and the region home hero's ("lg"). Props are unchanged from before the typeahead:
// { region, size = "sm", autoFocus = false }, so every existing mount keeps working.
//
// Typeahead. On the first focus or keystroke the box loads the region's browse index (lib/index-client.ts: one CDN-cached JSON per
// region, once per page session) and the ranking code (lib/search-index.ts, a chunk of its own, so a page that is never searched
// never parses it); from then on every keystroke is ranked in the browser (rankSearch): the database never sees a query. Up to 8
// products (photo, name, price, stock) and, last, "See all results for “…”", the browse page filtered by the same words. When none has
// every word: the single cards that match, else the closest products under a line that says so, and how many match in the United States.
//
// An ARIA 1.2 combobox: the input keeps focus (role=combobox, aria-activedescendant); ↑ ↓ move through the options, Home and End
// jump to the first and last once one is chosen, Enter opens the chosen one (or, with none chosen, the full results), Esc closes the
// list, then clears the box. Options are real links (middle-click opens a tab) that are not tab stops.
//
// No layout shift: the list is a fixed-position layer in a portal. Below lg the header's box opens it as a sheet across the screen
// just under the header (top: var(--hdr)); anywhere else it hangs under the box, as wide as the box (the header's, at least 420px).
//
// What leaves the browser: from three letters on, the words go to our own card search (/api/cards/search) for the single cards.
// Analytics: one search_select { kind } per choice, and the words of a search that found nothing or only with a typo put right, once
// they have stood still (search_zero, search_fixed; /privacy says so).

/** What the card search answered for the words `q`: single cards, how many there are, the sets the words name and a typo put right. */
interface CardsFound {
  q: string;
  hits: CardHit[];
  total: number;
  sets: CardSetHit[];
  fixed: string | null;
}
const NO_CARDS: CardsFound = { q: "", hits: [], total: 0, sets: [], fixed: null };
const LIMIT = 8;
/** How many of the closest products a search without a match lists. */
const CLOSEST = 5;
/** Fewest product rows the list drops to so that it fits the screen without scrolling (a scrolling list inside a page is a trap). */
const MIN_FIT = 3;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function trackSelect(kind: SearchOption["kind"]) {
  try {
    track("search_select", { kind });
  } catch {
    /* analytics never gets in the way of a search */
  }
}

function useDesktop(): boolean {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  return desktop;
}

type Engine = typeof import("@/lib/search-index");

/** The name with the query's words in bold where they start a word. */
function Highlighted({ text, q, engine }: { text: string; q: string; engine: Engine }) {
  const ranges = engine.highlightRanges(text, q);
  if (!ranges.length) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) parts.push(text.slice(at, a));
    parts.push(
      <mark key={i} className="bg-transparent font-bold text-ink">
        {text.slice(a, b)}
      </mark>,
    );
    at = b;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

// The card's own stock line (ProductCard's words), from the index row alone: open = a store has it or TCGplayer does (compact.ts
// cardOpen); a pre-order is an open product of a set released after today (release.ts isPreorderSet, by the row's release date).
function stockLabel(p: ProductCardData, today: string): { state: "open" | "soldout"; pre: boolean; text: string } {
  const pre = !!p.releaseDate && p.releaseDate > today;
  if (p.inStockStores > 0 || p.marketplaceOpen) {
    const n = p.inStockStores;
    return { state: "open", pre, text: n ? `${pre ? "Pre-order" : "In stock"} · ${n}` : "On TCGplayer" };
  }
  return { state: "soldout", pre: false, text: p.listedStores ? plural(p.listedStores, "store") : "Sold out" };
}

export function SearchBox({ region, size = "sm", autoFocus = false }: { region: Region; size?: "sm" | "lg"; autoFocus?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const big = size === "lg";
  const desktop = useDesktop();
  const sheet = !big && !desktop; // the header's box below lg
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [ix, setIx] = useState<LoadedIndex | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [load, setLoad] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const [fit, setFit] = useState(LIMIT);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef(0);
  const regionRef = useRef(region);
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    regionRef.current = region;
    setIx(null);
    setLoad("idle");
  }, [region]);

  // Load the index and the ranking code on the first focus or keystroke (and again after a failure).
  const warm = useCallback(() => {
    if (load === "loading" || load === "ready") return;
    setLoad("loading");
    const have = peekIndex(region);
    Promise.all([import("@/lib/search-index"), have ?? loadIndex(region)]).then(
      ([mod, x]) => {
        if (regionRef.current !== x.region) return;
        setEngine(() => mod);
        setIx(x);
        setFit(LIMIT);
        setLoad("ready");
      },
      () => setLoad("error"),
    );
  }, [load, region]);

  const term = q.trim();
  const ranked = useMemo(() => {
    if (!(engine && ix && term)) return { products: [], total: 0, closest: [] };
    const r = engine.rankSearch(ix.cards, term, LIMIT);
    // Boxes and cases (lib/search-box-first.ts): a search about one set leads with its case and box; not for the holdout.
    if (!r.total || bxArmNow() !== "on") return r;
    return { ...r, products: boxFirstProducts(r.products, ix.cards, term, LIMIT).products };
  }, [engine, ix, term]);
  // Single cards (DECISIONS.md "Card prices: every card"): asked from three characters, 300 ms after the last keystroke, from the
  // CDN-cached /api/cards/search; up to four, under the products. A stale answer (the words changed since) is dropped, and a failed
  // one counts as none.
  const [cardHits, setCardHits] = useState<CardsFound>(NO_CARDS);
  useEffect(() => {
    if (!open || term.length < 3) return;
    const ctl = new AbortController();
    const answer = (j: Partial<CardsFound> | null) => {
      if (!ctl.signal.aborted) setCardHits(Array.isArray(j?.hits) ? { q: term, hits: j.hits.slice(0, 4), total: j.total ?? 0, sets: j.sets ?? [], fixed: j.fixed ?? null } : { ...NO_CARDS, q: term });
    };
    const t = setTimeout(() => {
      fetch(`/api/cards/search?q=${encodeURIComponent(term.toLowerCase())}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then(answer, () => answer(null));
    }, 300);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [open, term]);
  const found = cardHits.q === term ? cardHits : NO_CARDS;
  const cards = found.hits;
  const productRoom = Math.max(MIN_FIT, fit - cards.length - found.sets.length);
  // No sealed product matches. The card search is waited for before saying more: "sol ring" is four cards, not what is closest to them.
  const asking = term.length >= 3 && cardHits.q !== term;
  const miss = !!ix && !!term && ranked.total === 0 && !cards.length && !asking;
  const closest = miss && ranked.closest.length > 0;
  // Nothing close either: the most widely stocked products instead of a dead end (owner's UX review, 2026-11-23, P0 5 and P2 18).
  const popular = useMemo(
    () => (ix && miss && !closest ? [...ix.cards].filter((c) => c.inStockStores > 0).sort((a, b) => b.inStockStores - a.inStockStores).slice(0, 4) : []),
    [ix, miss, closest],
  );
  const abroad = useAbroad(region, term, miss);
  const options = useMemo(
    () =>
      searchOptions(
        region,
        term,
        { products: (ranked.total ? ranked.products : closest ? ranked.closest.slice(0, CLOSEST) : popular).slice(0, productRoom), total: ranked.total, more: closest && ranked.closest.length > CLOSEST },
        cards,
        { region: ABROAD, total: abroad },
        found.sets,
        found.total,
      ),
    [region, term, ranked, closest, popular, productRoom, cards, abroad, found],
  );
  // "Did you mean" (P0 5): the typo-tolerant search already ranked the corrected words; say so.
  const fixed = useMemo(() => (engine && ix && term ? engine.suggestQuery(ix.cards, term) : null), [engine, ix, term]);
  const visible = mounted && open && !!term;
  // The funnel (item 24), to GA4 (free; Vercel's custom events stay buy clicks only): once the words have stood for 1.5 s, a query
  // nothing matched, or one only the typo fallback matched, once per query, with the template it was typed on.
  const reported = useRef("");
  useEffect(() => {
    if (!ix || !term || term.length < 3) return;
    const miss = ranked.total === 0 && cards.length === 0;
    if (!miss && !fixed) return;
    const t = window.setTimeout(() => {
      const key = `${term}|${miss}`;
      if (reported.current === key) return;
      reported.current = key;
      const page = window.location.pathname.split("/").filter(Boolean)[1] ?? "home";
      const q = missWords(term);
      gaEvent(miss ? "search_zero" : "search_fixed", { q, page });
      // GA4 is read by nobody: the misses also go to Vercel, for the weekly signals (2026-12-22).
      if (miss && q) track("search_zero", { q, page });
    }, 1500);
    return () => window.clearTimeout(t);
  }, [ix, term, ranked.total, cards.length, fixed]);
  const act = active < options.length ? active : -1;

  const close = useCallback(() => {
    setOpen(false);
    setActive(-1);
  }, []);

  // Where the list goes and how tall it may be. The sheet (the header's box below lg) spans the screen under the header; otherwise
  // the list hangs under the box, follows it while the page scrolls, and closes once the box scrolls away. Heights come from the
  // VISUAL viewport, so with a phone's keyboard up the list ends above the keyboard.
  const place = useCallback(() => {
    const form = formRef.current;
    if (!form) return;
    const vv = window.visualViewport;
    const vh = vv ? vv.height + vv.offsetTop : window.innerHeight;
    const hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hdr")) || 60;
    let next: CSSProperties;
    if (sheet) {
      next = { maxHeight: Math.max(160, vh - hdr) };
    } else {
      const r = form.getBoundingClientRect();
      if (big && (r.top < hdr - 4 || r.top > vh)) return close();
      const vw = document.documentElement.clientWidth;
      const width = Math.min(vw - 16, big ? r.width : Math.max(r.width, 420));
      const left = Math.max(8, Math.min(big ? r.left : r.right - width, vw - width - 8));
      const top = r.bottom + 6;
      next = { top, left, width, maxHeight: Math.max(160, vh - top - 12) };
    }
    const room = next.maxHeight as number;
    if (room > roomRef.current) setFit(LIMIT); // more room: measure again (less room trims itself, below)
    roomRef.current = room;
    setPos(next);
  }, [big, sheet, close]);

  useIsoLayoutEffect(() => {
    if (!visible) return;
    place();
    let raf = 0;
    const onMove = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place);
    };
    const vv = window.visualViewport;
    if (!sheet) window.addEventListener("scroll", onMove, { passive: true, capture: true });
    window.addEventListener("resize", onMove);
    vv?.addEventListener("resize", onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onMove, { capture: true });
      window.removeEventListener("resize", onMove);
      vv?.removeEventListener("resize", onMove);
    };
  }, [visible, sheet, place]);

  // The list never scrolls inside the page: when it would overflow its room, it shows fewer products (at least MIN_FIT; "See all"
  // always stays). Measured before paint, so the visitor never sees the longer list.
  useIsoLayoutEffect(() => {
    const box = popRef.current;
    if (!visible || !box) return;
    const over = box.scrollHeight - box.clientHeight;
    if (over <= 1) return;
    const items = box.querySelectorAll<HTMLElement>("[data-option=product]");
    let n = items.length;
    let cut = 0;
    while (n > MIN_FIT && cut < over) cut += items[--n].offsetHeight;
    if (n < items.length) setFit(n);
  });

  // Keep the chosen option in view (the list scrolls only when even MIN_FIT rows don't fit).
  useEffect(() => {
    if (visible && act >= 0) document.getElementById(optionId(act))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, act]);

  /** The full results for `t`: the browse page, filtered. Already on it, the query goes to its grid instead (no navigation). */
  const goAll = (t: string) => {
    close();
    inputRef.current?.blur();
    // A pasted store link goes to the "Is this a good price?" checker, which looks it up (lib/link-check.ts). In the fragment, so
    // the CDN serves the one cached page whatever the link.
    if (/^\s*(https?:\/\/|[a-z0-9-]+(\.[a-z0-9-]+)+\/)/i.test(t)) {
      router.push(`/${region}/tools/is-this-a-good-price#link=${encodeURIComponent(t.trim())}`);
      return;
    }
    if (t && t === term && ranked.total === 0 && cards.length) {
      gaEvent("search", { region, how: "submit" });
      router.push(cardSearchHref(t));
      return;
    }
    if (t && isBrowsePath(pathname, region)) {
      window.dispatchEvent(new CustomEvent(BROWSE_QUERY_EVENT, { detail: t }));
      return;
    }
    gaEvent("search", { region, how: "submit" }); // never the words typed (see the header comment)
    router.push(searchHref(region, t));
  };

  const choose = (o: SearchOption, how: "key" | "click", e?: MouseEvent) => {
    trackSelect(o.kind);
    if (o.kind === "all") {
      e?.preventDefault();
      goAll(term);
      return;
    }
    close();
    inputRef.current?.blur();
    if (how === "key") router.push(o.href); // a click follows the link itself
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const n = options.length;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        if (!term) return;
        e.preventDefault();
        warm();
        if (!visible) {
          setOpen(true);
          return;
        }
        const down = e.key === "ArrowDown";
        setActive((a) => (a < 0 ? (down ? 0 : n - 1) : (a + (down ? 1 : -1) + n) % n));
        return;
      }
      case "Home":
      case "End":
        if (visible && act >= 0) {
          e.preventDefault();
          setActive(e.key === "Home" ? 0 : n - 1);
        }
        return;
      case "Escape":
        if (visible) {
          e.preventDefault();
          close();
        } else if (q) {
          e.preventDefault();
          setQ("");
        }
        return;
      case "Enter":
        if (visible && act >= 0) {
          e.preventDefault();
          choose(options[act], "key");
        }
        return;
    }
  };

  const status = !visible
    ? ""
    : load === "error"
      ? "Suggestions aren’t available right now. Press Enter to search."
      : load !== "ready"
        ? "Loading suggestions…"
        : ranked.total
          ? `${plural(ranked.total, "product")} found`
          : asking
            ? "Searching…"
            : cards.length
              ? `No sealed products. ${plural(cards.length, "single card")} listed.`
              : closest
                ? "No exact match. The closest products are listed."
                : "No products found";
  const market = REGIONS[region].market;
  const today = new Date().toISOString().slice(0, 10);

  const list = visible ? (
    <>
      {/* Phone sheet: the page under it dims; a tap there leaves the box (blur), which closes the list. */}
      {sheet && <div aria-hidden="true" className="fixed inset-x-0 bottom-0 top-[var(--hdr)] z-40 bg-black/30" />}
      <div
        onMouseDown={(e) => e.preventDefault() /* keep focus in the box */}
        ref={popRef}
        style={pos ?? (sheet ? undefined : { visibility: "hidden" })}
        className={
          sheet
            ? "fixed inset-x-0 top-[var(--hdr)] z-50 max-h-[calc(100dvh-var(--hdr))] overflow-y-auto overscroll-contain border-b border-line bg-surface shadow-lift"
            : "fixed z-50 overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface shadow-lift"
        }
      >
        {(load === "loading" || load === "idle") && (
          <p className="flex items-center gap-2 px-4 pt-3 text-xs text-muted">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-faint" aria-hidden="true" /> Loading {REGIONS[region].adjective} products…
          </p>
        )}
        {load === "error" && <p className="px-4 pt-3 text-xs text-muted">Suggestions aren&rsquo;t available right now. Press Enter to search.</p>}
        {load === "ready" && ranked.total > 0 && fixed && (
          <p className="px-4 pt-3 text-sm text-muted">
            Showing results for &ldquo;<b className="text-ink">{fixed}</b>&rdquo;
          </p>
        )}
        {load === "ready" && ranked.total === 0 && asking && (
          <p className="flex items-center gap-2 px-4 pt-3 text-xs text-muted">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-faint" aria-hidden="true" /> Searching…
          </p>
        )}
        {load === "ready" && ranked.total === 0 && cards.length > 0 && (
          <p className="break-words px-4 pt-3 text-sm text-muted">
            Single cards for &ldquo;<b className="text-ink">{found.fixed ?? term}</b>&rdquo;
          </p>
        )}
        {load === "ready" && closest && (
          <p className="break-words px-4 pt-3 text-sm text-muted">
            No exact match for &ldquo;<b className="text-ink">{term}</b>&rdquo; in {REGIONS[region].inName}. The closest:
          </p>
        )}
        {load === "ready" && miss && !closest && (
          <p className="break-words px-4 pt-3 text-sm text-muted">
            No product names match &ldquo;{term}&rdquo; in {REGIONS[region].inName}. Try a set name, or a type like &ldquo;bundle&rdquo;, or one of the popular products below.
          </p>
        )}
        <div role="listbox" id={listId} aria-label="Search suggestions" className="py-1.5">
          {options.map((o, i) => {
            const selected = i === act;
            if (o.kind === "abroad") {
              return (
                <Link
                  key={o.key}
                  href={o.href}
                  prefetch={false}
                  role="option"
                  id={optionId(i)}
                  aria-selected={selected}
                  tabIndex={-1}
                  data-option="abroad"
                  onClick={(e) => choose(o, "click", e)}
                  onMouseMove={() => setActive(i)}
                  className={`mt-1 flex min-h-12 items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-sm font-semibold text-brand-strong ${selected ? "bg-raised" : ""}`}
                >
                  <span className="min-w-0">
                    {o.total === 1 ? "1 product matches" : `${o.total.toLocaleString("en")} products match`} in {REGIONS[ABROAD].inName}
                  </span>
                  <Icon name="arrow-right" size={16} className="shrink-0 text-muted" />
                </Link>
              );
            }
            if (o.kind === "all" || o.kind === "cards") {
              return (
                <Link
                  key={o.key}
                  href={o.href}
                  prefetch={false}
                  role="option"
                  id={optionId(i)}
                  aria-selected={selected}
                  tabIndex={-1}
                  data-option={o.kind}
                  onClick={(e) => choose(o, "click", e)}
                  onMouseMove={() => setActive(i)}
                  className={`mt-1 flex min-h-12 items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-sm font-semibold text-brand-strong ${selected ? "bg-raised" : ""}`}
                >
                  <span className="min-w-0 truncate">{o.label}</span>
                  <span className="flex shrink-0 items-center gap-2 text-muted">
                    {o.kind === "all" && o.total > options.length - 1 && (
                      <span className="tabular text-xs font-medium" aria-hidden="true">
                        {o.total.toLocaleString("en")}
                      </span>
                    )}
                    <Icon name="arrow-right" size={16} />
                  </span>
                </Link>
              );
            }
            if (o.kind === "set") {
              const s = o.set;
              return (
                <Link
                  key={o.key}
                  href={o.href}
                  prefetch={false}
                  role="option"
                  id={optionId(i)}
                  aria-selected={selected}
                  tabIndex={-1}
                  data-option="set"
                  onClick={(e) => choose(o, "click", e)}
                  onMouseMove={() => setActive(i)}
                  className={`flex items-center gap-3 px-3 py-2 sm:px-4 ${selected ? "bg-raised" : ""}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-raised text-brand">
                    <Icon name="grid" size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-sm font-semibold leading-snug text-ink">{s.name}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      Set · {s.cards === 1 ? "1 card" : `all ${s.cards.toLocaleString("en")} cards`} with prices{s.released ? ` · ${s.released.slice(0, 4)}` : ""}
                    </span>
                  </span>
                  <Icon name="arrow-right" size={16} className="shrink-0 text-faint" />
                </Link>
              );
            }
            if (o.kind === "card") {
              const h = o.hit;
              return (
                <Link
                  key={o.key}
                  href={o.href}
                  prefetch={false}
                  role="option"
                  id={optionId(i)}
                  aria-selected={selected}
                  tabIndex={-1}
                  data-option="card"
                  onClick={(e) => choose(o, "click", e)}
                  onMouseMove={() => setActive(i)}
                  className={`flex items-center gap-3 px-3 py-2 sm:px-4 ${selected ? "bg-raised" : ""} ${i > 0 && options[i - 1].kind !== "card" ? "border-t border-line" : ""}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-raised">
                    <img src={cardImage(h.id)} alt={h.n} width={29} height={40} loading="lazy" decoding="async" className="h-10 w-auto object-contain" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-sm leading-snug text-ink">{h.n}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      Card · {h.setName}
                      {h.no ? ` #${h.no}` : ""}
                      {h.v > 0 ? ` · ${usd(h.v)}` : ""}
                    </span>
                  </span>
                </Link>
              );
            }
            const p = o.card;
            const img = thumb(p.imageUrl, 96);
            const s = stockLabel(p, today);
            return (
              <Link
                key={o.key}
                href={o.href}
                prefetch={false}
                role="option"
                id={optionId(i)}
                aria-selected={selected}
                tabIndex={-1}
                data-option="product"
                onClick={(e) => choose(o, "click", e)}
                onMouseMove={() => setActive(i)}
                className={`flex items-center gap-3 px-3 py-2 sm:px-4 ${selected ? "bg-raised" : ""}`}
              >
                <span className="plate flex h-10 w-10 shrink-0 items-center justify-center">
                  {img ? (
                    <img src={img} alt={p.name} width={40} height={40} loading="lazy" decoding="async" className="h-full w-full object-contain p-0.5" />
                  ) : (
                    <Icon name="tag" size={16} className="text-faint" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm leading-snug text-ink">
                    {engine ? <Highlighted text={p.name} q={term} engine={engine} /> : p.name}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="tabular text-xs text-muted">
                      {s.state === "open" ? (
                        <>
                          from <b className="font-semibold text-ink">{money(p.lowestPriceCents, market)}</b>
                        </>
                      ) : (
                        "Sold out"
                      )}
                    </span>
                    <StockPill state={s.state} preorder={s.pre}>
                      {s.text}
                    </StockPill>
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  ) : null;

  return (
    <form
      ref={formRef}
      // Before the script loads (or without it) this is a plain search form: /<region>/sealed?q=…
      action={`/${region}/sealed`}
      method="get"
      role="search"
      aria-label={big ? "Search cards, sets and sealed products" : "Header search"}
      onSubmit={(e) => {
        e.preventDefault();
        if (visible && act >= 0) return choose(options[act], "key");
        if (term) trackSelect("all");
        goAll(term);
      }}
      className={`relative flex w-full items-center gap-2 rounded-full bg-surface transition-shadow focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15 ${big ? "border-2 border-brand/50 p-1.5 pl-5 shadow-lift" : "h-11 border border-line px-3.5 lg:h-10"}`}
    >
      <Icon name="search" size={big ? 20 : 16} className="text-faint" />
      <input
        ref={inputRef}
        name="q"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(-1);
          setFit(LIMIT);
          setOpen(true);
          warm();
        }}
        onFocus={() => {
          warm();
          if (term) setOpen(true);
        }}
        onBlur={close}
        onKeyDown={onKeyDown}
        autoFocus={autoFocus}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? listId : undefined}
        aria-activedescendant={visible && act >= 0 ? optionId(act) : undefined}
        placeholder={big ? "Set, card or card number" : "Search"}
        aria-label="Search by set, card name, card number or product"
        className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint focus-visible:outline-none ${big ? "py-2 text-base" : "text-base lg:text-sm"}`}
      />
      {big && (
        <button type="submit" className="btn-primary px-5 py-2.5">
          Search
        </button>
      )}
      <span role="status" className="sr-only">
        {status}
      </span>
      {list && createPortal(list, document.body)}
    </form>
  );
}
