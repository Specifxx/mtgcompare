"use client";

import { CartAddButton } from "./cart/CartAddButton";
import { useMemo, type ReactNode } from "react";
import { StoreVote } from "./StoreVote";
import { AmazonPrice, type AmazonLiveCell } from "./AmazonPrice";
import { moreClosedLabel, moreOpenLabel, splitRows } from "@/lib/ebay-offer-row";
import { useShipMode, setShipMode } from "@/lib/ship-mode";
import { rankRows, type ShipMode } from "@/lib/shipping-rank";
import { useAb } from "@/lib/ab-client";
import type { Placement } from "@/lib/affiliate";
import { offerStockLabel, type OfferStock } from "@/lib/sealed-offers";
import { isCheckoutLink } from "@/lib/checkout-link";
import { SHIP_UNKNOWN, type ShipCell } from "@/lib/shipping-quote";
import { Ago } from "./Ago";
import { OutboundLink } from "./OutboundLink";
import { StockPill } from "./StockPill";
import { BestHint, useBestHint } from "./BestHint";
import { isPlainBest } from "@/lib/best-tag";
import { TcgSaleChip } from "@/components/TcgSaleChip";

// The price table's rows (OfferTable.tsx decides them on the server, as data): a client module because the visitor's "Price + shipping"
// choice re-ranks them in the browser. Nothing here may import the stores' data or the shipping snapshot (they would join the bundle).

// The row's cells are short classes from globals.css (.or-*, site review X1 2026-11-10): an 80-row table repeated the utility lists.
export const ROW_GRID = "or-row";
export const ROW_BUTTON = "min-h-11 justify-self-end whitespace-nowrap [grid-area:2/2/4] sm:min-h-10 sm:[grid-area:1/4/3]";
/** The store row's button cell: its buy button and the cart list's add button side by side (components/cart). */
export const ROW_ACTIONS = "or-act";
export const ROW_BUTTON_LINK = "or-btn";
/**
 * The pinned rows' classes. Until 2026-11-12 each drew an outline (eBay green, Amazon amber, the best price sky blue; owner, 2026-11-06
 * and 11-07). The owner then found "all the colored rows" in the quick view "a bit much" and left the design to us (DECISIONS.md, "A
 * calmer palette"): the eBay and Amazon rows are plain rows again (their classes stay as hooks and draw nothing), and only the
 * best-price row is marked (.or-hl in globals.css: a raised ground and a green edge, with its "Best price" badge).
 */
export const PIN_OUTLINE = {
  ebay: "or-ebay",
  amazon: "or-amz",
  cheapest: "or-hl",
} as const;


/**
 * The rows as the visitor's "Price" / "Price + shipping" choice ranks them (lib/shipping-rank.ts), with the "Best price" badge, the red
 * button and the pre-order page's numbers following the new order. "price" is the server's order unchanged.
 */
export function useRankedRows(rows: StoreRowData[]): { mode: ShipMode; rows: StoreRowData[] } {
  const mode = useShipMode();
  const ranked = useMemo(() => {
    if (mode === "price") return rows;
    const badge = rows.find((r) => r.badge)?.badge;
    const numbered = rows.some((r) => r.rank != null);
    const order = rankRows(rows, mode);
    const best = order.find((r) => r.open);
    let n = 0;
    return order.map((r) => {
      const next: StoreRowData = { ...r, best: r === best };
      delete next.badge;
      delete next.rank;
      if (badge && r === best) next.badge = badge;
      if (numbered && r.open) next.rank = ++n;
      return next;
    });
  }, [rows, mode]);
  return { mode, rows: ranked };
}

/** The table without an eBay row (the eBay row's own list, EbayStrip.tsx OfferRowsWithEbay, is the same markup): eight rows, then the two groups. */
export function StoreRows({ rows: given, preorder }: { rows: StoreRowData[]; preorder: boolean }) {
  const { rows } = useRankedRows(given);
  const { shown, moreOpen, moreClosed } = splitRows(rows);
  const list = (part: StoreRowData[]) => part.map((d) => <StoreRow key={d.key} d={d} preorder={preorder} />);
  return (
    <div className="group/offers divide-y divide-line">
      <ul className="divide-y divide-line">{list(shown)}</ul>
      {moreOpen.length > 0 && <MoreRows label={moreOpenLabel(moreOpen, preorder)}>{list(moreOpen)}</MoreRows>}
      {moreClosed.length > 0 && <MoreRows label={moreClosedLabel(moreClosed.length, shown.some((r) => !r.open))}>{list(moreClosed)}</MoreRows>}
    </div>
  );
}

function MoreRows({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group/more px-4 py-1 sm:px-5">
      <summary className="btn-ghost min-h-11 w-full cursor-pointer list-none justify-center [&::-webkit-details-marker]:hidden">
        <span className="group-open/more:hidden">{label}</span>
        <span className="hidden group-open/more:inline">Show fewer</span>
        <Chevron className="group-open/more:rotate-180" />
      </summary>
      <ul className="-mx-4 -mb-1 mt-1 divide-y divide-line border-t border-line sm:-mx-5">{children}</ul>
    </details>
  );
}

/** "Price" | "Price + shipping": a two-button switch, the same size in either state (no layout shift). */
export function ShippingToggle() {
  const mode = useShipMode();
  const btn = (m: ShipMode, label: string) => (
    <button
      type="button"
      aria-pressed={mode === m}
      onClick={() => setShipMode(m)}
      className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${mode === m ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Rank by" className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-line bg-surface p-0.5">
      {btn("price", "Price")}
      {btn("total", "Price + shipping")}
    </div>
  );
}

export function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 transition-transform motion-reduce:transition-none ${className}`}>
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

/** A store row of the price table, as its data says (OfferTable builds it on the server). */
/** The store's country on an EU row ("DE", "Germany" for a screen reader and on hover): delivery and its cost depend on it. */
function FromTag({ from }: { from: { code: string; name: string } }) {
  return (
    <span className="or-from" title={`Store in ${from.name}`}>
      <span aria-hidden="true">{from.code}</span>
      <span className="sr-only">Store in {from.name}</span>
    </span>
  );
}

export interface StoreRowData {
  key: string;
  /** The row's price, in the region's currency, cents: what the best price is decided on (OfferRowsWithEbay). */
  cents: number;
  /** Buyable now (in stock or pre-order, checked recently). */
  open: boolean;
  state: OfferStock;
  /** The cheapest open row: the table's one red button and the "Best price" badge. */
  best: boolean;
  name: string;
  host: string;
  /** The store's own title for the listing (the host line's tooltip). */
  title: string;
  marketplace: boolean;
  href: string;
  rel: string;
  sponsored: boolean;
  retailer: string;
  /** The table's placement (product-table unless the page says otherwise). */
  placement?: Placement;
  /** Its place among the open rows, 1 = cheapest, when the table is numbered (the pre-order page). */
  rank?: number;
  /** The best row's badge in place of "Best price": `short` on a phone, `full` from sm (the pre-order page: "Cheapest" / "Cheapest store"). */
  badge?: { short: string; full: string };
  price: string;
  /** The cheapest delivered total (item price + cheapest measured shipping), formatted, when shipping was measured and is not
   *  free: the main price while the table ranks "Price + shipping" (mobile test report, 2026-12-02, BUG-05: the list is sorted
   *  by total but the big number was the item price, so it looked out of order). Null = no measurement, or free shipping (the
   *  price is the total). */
  totalPrice?: string | null;
  /** True when the delivered total is the cheapest end of a shipping range: the main price reads "from …". */
  totalFrom?: boolean;
  perPack: string | null;
  lastSeen: string;
  /** "3 hours ago" as the server rendered it (Ago corrects it in the browser). */
  ago: string;
  /** The store's measured shipping for one item at this price (lib/shipping.ts); null: "Shipping at checkout". */
  ship: ShipCell | null;
  /** The TCGplayer row pinned under eBay's (OfferTable `pinned`): the stores' own button (owner, 2026-11-01: "blend in"), never the red one. */
  kind?: "tcgplayer" | "amazon";
  /** No matched listing: the row is a search (no price). */
  search?: boolean;
  /** A search row's words where the price would be (TCGplayer: "TCGplayer sellers' prices"). */
  searchText?: string;
  /** The Amazon row's price from this build's Creators API fetch (lib/amazon-live.ts): with its time, hidden by the browser after 24 hours. */
  live?: AmazonLiveCell;
  /** The Amazon row (lib/amazon.ts): GA4's amazon_click on top of buy_click. */
  amazon?: { product: string; region: string; page: string };
  /** Where the store is, on a region that spans countries (the EU): a two-letter code beside the name, its country's name on hover. */
  from?: { code: string; name: string } | null;
  /** False when the price is in another currency than the region's (TCGplayer's US$ outside the US): shown, never the best price. */
  comparable?: boolean;
  /** A few words after the host line's "checked …" (TCGplayer outside the US: "US$, ships from the US"). */
  note?: string;
  /** The same in two or three words ("many sellers"): beside the name in a phone's quick view, where the host line is not drawn (2026-12-22). */
  noteShort?: string;
  /** The cart list (components/cart, owner 2026-11-06): a store row's own product URL and currency. TCGplayer and eBay rows too since 2026-11-16 (owner). */
  cart?: { productUrl: string; currency: string };
  /** Past FULL_ROWS in the server's order: drawn lean (store, stock, price, button), and its data carries no title, cart or shipping text. */
  lean?: boolean;
}

/**
 * The row's item price for the click log (OutboundLink `rowContext`): only an open row with a real price in the region's own
 * currency. A search row, a sold-out row and TCGplayer's US$ price outside the US carry none, so they never set a rank or a gap.
 */
function priceAttr(d: StoreRowData): number | undefined {
  return d.open && !d.search && d.comparable !== false && d.cents > 0 ? d.cents : undefined;
}

/**
 * One store row: a grid whose cells are placed by grid-area (short enough to repeat on 30 rows). On a phone, two columns: the store
 * and its stock pill [1/2]; the price [2/1]; the host line; the button [2/2/4], 44 px, beside the last two (88 px a row). From sm one
 * line: the store over the host line, then the pill, the price, the button. The store and host cells take the free cells in order (grid
 * auto-placement) and clip, so `1fr` columns cannot overflow. Rendered on the server (no eBay row) and in the browser (OfferRowsWithEbay).
 */
export function StoreRow({ d, preorder, top, hint }: { d: StoreRowData; preorder: boolean; top?: boolean; hint?: string | null }) {
  // `top` (the pinned table, OfferRowsWithEbay): the cheapest row of the whole table, eBay and TCGplayer included: the tint and "Best
  // price". The cheapest store (`d.best`) keeps the red button either way, and carries no badge when another row is cheaper (owner, 2026-11-13: no "Best store price").
  // Without `top` (the store-only table) the cheapest store is the best price, as before.
  const pinned = top !== undefined;
  const highlight = pinned ? top : d.best;
  const tcg = d.kind === "tcgplayer";
  // The quick view's `cta` test (lib/ab.ts): in arm b TCGplayer's priced, open row says "Buy now" where it says "View deal". No
  // longer than the control's words: a wider button squeezes the store's name off a phone's row (seen with "View on TCGplayer").
  const buyNow = useAb()?.cta === "b" && tcg && d.open && !d.search;
  // A plain store that is the cheapest (no affiliate link, not eBay/TCGplayer/Amazon) gets a small neutral chip, no marked row (owner,
  // 2026-11-18, lib/best-tag.ts); a paid row keeps the full treatment. `hint` (OfferRowsWithEbay: only where an eBay or TCGplayer row exists).
  const plain = highlight && isPlainBest(d);
  const badge = plain ? "or-tag" : "or-badge";
  const tip = useBestHint();
  const mode = useShipMode();
  if (d.lean && !highlight) return <LeanRow d={d} preorder={preorder} />;
  return (
    <li data-offer-row="" data-row={d.kind} data-search={d.search ? "" : undefined} data-live={d.live ? "" : undefined} data-note={d.note ? "" : undefined} data-cents={priceAttr(d)} className={highlight && !plain && !d.marketplace ? "or-row or-hl" : d.kind === "amazon" ? "or-row or-amz" : "or-row"}>
      <div className="or-top">
        {d.rank != null && (
          <span className="tabular -mr-0.5 shrink-0 text-sm font-bold text-muted" aria-label={`Number ${d.rank} by price`}>
            {d.rank}.
          </span>
        )}
        <span className="or-name">{d.name}</span>
        {/* On a phone and in the quick view this tag says it is an affiliate link; on a wide page the host line does. */}
        {d.sponsored && <span className="or-ad ad-pill sm:hidden">Ad</span>}
        {d.from && <FromTag from={d.from} />}
        {tcg && <TcgSaleChip />}
        {pinned ? (
          top && <span className={badge}>Best price</span>
        ) : (
          d.best &&
          (d.badge ? (
            <span className={badge}>
              <span className="sm:hidden">{d.badge.short}</span>
              <span className="hidden sm:inline">{d.badge.full}</span>
            </span>
          ) : (
            <span className={badge}>
              Best price
            </span>
          ))
        )}
        {plain && hint && <BestHint text={hint} open={tip.open} onToggle={tip.toggle} />}
        {d.noteShort && <span className="or-nn">{d.noteShort}</span>}
      </div>
      <div className="or-host" title={d.title || undefined}>
        {(!d.search || d.kind === "amazon" || d.kind === "tcgplayer") && d.host && <StoreVote url={d.host} name={d.name} className="-ml-1 mr-1 hidden text-muted sm:inline-flex" />}
        {d.host}
        {/* The stock pill already says "In stock as of 2 hours ago": the same time twice on one row was noise (and truncated the host on phones). */}
        {!d.search && !(d.open && d.lastSeen && d.ago) && (
          <>
            {" "}
            · checked <Ago iso={d.lastSeen} initial={d.ago} />
          </>
        )}
        {d.note && ` · ${d.note}`}
        {d.sponsored && <span className="text-muted"> · affiliate link</span>}
      </div>
      <div className="or-stock">
        {d.kind === "amazon" && d.live ? (
          <StockPill state="open" preorder={false}>
            In stock
          </StockPill>
        ) : d.search ? (
          <span className="block h-5 rounded-full border border-line bg-surface px-2.5 text-xs font-semibold leading-[18px] text-muted sm:h-6 sm:leading-[22px]">Search</span>
        ) : (
          <StockPill state={d.state} preorder={preorder}>
            {/* BUG-08: a price read 12 hours ago must not read as fresh stock. The pill carries its age: "In stock as of 9 hours ago". */}
            {d.open && d.lastSeen && d.ago ? (
              <span>
                {preorder ? "Pre-order" : "In stock"} as of <Ago iso={d.lastSeen} initial={d.ago} />
              </span>
            ) : (
              offerStockLabel(d.state, preorder)
            )}
          </StockPill>
        )}
      </div>
      <div className="or-pc">
        {d.search && d.live ? (
          <AmazonPrice live={d.live} fallback={d.searchText ?? "Amazon’s own price"} />
        ) : d.search ? (
          <span className="block truncate text-sm leading-6 text-muted sm:text-xs">{d.searchText ?? "TCGplayer sellers’ prices"}</span>
        ) : mode === "total" && d.open && d.totalPrice ? (
          <>
            {/* BUG-05: the list is sorted by delivered total, so the big number IS the total; the item price sits under it. */}
            <span className="or-price">{d.totalFrom ? `from ${d.totalPrice}` : d.totalPrice}</span>
            {d.perPack && <span className="or-sub text-muted">≈ {d.perPack} / pack</span>}
            <span className="or-sub text-muted">{d.ship ? `${d.price} · ${d.ship.text}` : d.price}</span>
          </>
        ) : (
          <>
            <span className={d.open ? "or-price" : "or-price text-faint line-through decoration-1"}>{d.price}</span>
            {d.perPack && <span className="or-sub text-muted">≈ {d.perPack} / pack</span>}
            <ShipLine ship={d.ship} />
          </>
        )}
      </div>
      {/* The row's button, and beside it the cart list's "Add to cart" (components/cart) on an open store row. */}
      <div className={ROW_ACTIONS}>
        {/* Every open row has one (owner, 2026-11-17), a search row too: its line opens the row's own tagged link and says "See today's price" (priceCents 0). */}
        {d.open && (
          <CartAddButton href={d.href} productUrl={d.cart?.productUrl ?? d.href} storeName={d.name} title={d.title} priceCents={d.search && !d.live ? 0 : d.cents} currency={d.cart?.currency ?? "USD"} className="text-muted" />
        )}
        <OutboundLink
          href={d.href}
          rel={d.rel}
          retailer={d.retailer}
          placement={d.placement ?? "product-table"}
          amazon={d.amazon}
          className={`${d.best ? "btn-primary" : d.open ? "btn-soft" : "btn-ghost"} ${ROW_BUTTON_LINK}`}
        >
          {/* BUG-01: a link that genuinely opens a checkout says so, instead of "View deal". offerLink no longer makes checkout links, so this only fires for a stored URL that already is one. */}
          {buyNow ? "Buy now" : d.kind === "amazon" ? (d.live ? "View deal" : "Check Amazon") : isCheckoutLink(d.href) ? "Go to checkout" : d.search ? "Search" : d.open ? "View deal" : "View"} <span aria-hidden="true">↗</span>
          {tcg && <span className="sr-only"> on TCGplayer</span>}
          {d.kind === "amazon" && <span className="sr-only"> on {d.name}</span>}
        </OutboundLink>
      </div>
      {plain && hint && tip.open && <p role="note" className="col-span-full mt-1 text-xs leading-4 text-muted">{hint}</p>}
    </li>
  );
}

/**
 * The row's shipping: always one line (known or not), so a row is the same height in either ranking. The full sentence is said once,
 * in "How these prices work", not on every row (site review X1, 2026-11-10).
 */
function ShipLine({ ship }: { ship: ShipCell | null }) {
  if (!ship) return <span className="or-sub text-faint">{SHIP_UNKNOWN}</span>;
  return (
    <>
      <span className={ship.max === 0 ? "or-sub font-semibold text-ink" : "or-sub text-muted"}>
        {ship.text}
        {ship.hint && <span className="hidden sm:inline">{ship.hint}</span>}
      </span>
      {/* Price + postage in words on every row that charges postage (Fiverr review F2, 2026-11-17): the shopper compares totals. */}
      {ship.total && <span className="or-sub font-semibold text-ink">{ship.total}</span>}
    </>
  );
}

/**
 * A row past FULL_ROWS (lib/ebay-offer-row.ts): the store, its stock, its price and its button, nothing else. Still a real row with its
 * link in the server HTML; the full row's grid, so the columns line up.
 */
function LeanRow({ d, preorder }: { d: StoreRowData; preorder: boolean }) {
  const mode = useShipMode();
  return (
    <li data-offer-row="" data-lean="" data-open={d.open ? "" : undefined} data-cents={priceAttr(d)} className="or-row or-lean">
      <span className="or-name">{d.name}</span>
        {d.from && <FromTag from={d.from} />}
      <div className="or-stock">
        <StockPill state={d.state} preorder={preorder}>
          {d.open && d.lastSeen && d.ago ? (
            <span>
              {preorder ? "Pre-order" : "In stock"} as of <Ago iso={d.lastSeen} initial={d.ago} />
            </span>
          ) : (
            offerStockLabel(d.state, preorder)
          )}
        </StockPill>
      </div>
      <div className="or-pc">
        <span className={d.open ? "or-price" : "or-price text-faint line-through decoration-1"}>{mode === "total" && d.open && d.totalPrice ? (d.totalFrom ? `from ${d.totalPrice}` : d.totalPrice) : d.price}</span>
      </div>
      <div className="or-act">
        <OutboundLink
          href={d.href}
          rel={d.rel}
          retailer={d.retailer}
          placement={d.placement ?? "product-table"}
          className={`${d.best ? "btn-primary" : d.open ? "btn-soft" : "btn-ghost"} or-btn`}
        >
          {isCheckoutLink(d.href) ? "Go to checkout" : d.open ? "View deal" : "View"} <span aria-hidden="true">↗</span>
        </OutboundLink>
      </div>
    </li>
  );
}
