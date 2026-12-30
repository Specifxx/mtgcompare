import Link from "@/components/Link";
import { cardOpen } from "@/lib/compact";
import type { SetOfferGroup, UsMarketplaceOffer } from "@/lib/data";
import { money, msrpBadge, plural } from "@/lib/format";
import { thumb } from "@/lib/images";
import { packsForLabel, perPackCents } from "@/lib/packs";
import { cheapestStoreOffer, nameInSet, storeOffers } from "@/lib/preorder-copy";
import { guideShowsMsrp, type PreorderGuide } from "@/lib/preorder-guides";
import type { RegionInfo } from "@/lib/regions";
import { usMsrpCents } from "@/lib/rrp";
import { TYPE_BY_LABEL } from "@/lib/sealed-title";
import { PreorderMarketplaces } from "./Marketplaces";
import { Chevron } from "./OfferRows";
import { OfferTable } from "./OfferTable";
import { RowSummary } from "./RowSummary";

// The price list of a set's pre-order page (and of its launch board, lib/launch.ts): one short row a product with its photo, its
// lowest price (never whose it is: owner, 2026-12-30) and how many stores have it, and every store's price one tap away, in place.
//
// Until 2026-12-23 the page drew every product's whole table one after another, under a sign-up form, four tiles, a release card and a
// second table of the same prices: 64 phone screens for Nauctis' 20 products, the first price list on the third. A visitor from a link
// post comes for the prices, so they come first and the page is a list again. The tables are server-rendered inside <details>: closed,
// they cost no room, and every store's price stays in the page for the find-in-page, for search engines and for assistants.

/** Rows above the page's sign-up boxes: the boxes and bundles most people come for. */
export const LEAD_ROWS = 4;

/** The list in the order it is drawn: what can be bought, in the set's own order (split where the sign-up boxes stand), then what no store has. Pure. */
export function priceListParts(groups: readonly SetOfferGroup[], lead: number = LEAD_ROWS): { lead: SetOfferGroup[]; rest: SetOfferGroup[]; gone: SetOfferGroup[] } {
  const open = groups.filter((g) => cardOpen(g.product));
  return { lead: open.slice(0, lead), rest: open.slice(lead), gone: groups.filter((g) => !cardOpen(g.product)) };
}

/** Phone and tablet: photo, words, price. From lg one line of columns: photo, name, stock, per pack, price, stores. */
const COLS = "grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 lg:grid-cols-[3.5rem_minmax(0,1.4fr)_minmax(0,1fr)_10rem_6.5rem_6.5rem] lg:gap-x-5 xl:grid-cols-[3.5rem_minmax(0,1.4fr)_minmax(0,1fr)_13rem_6.5rem_6.5rem]";

export interface SetPriceListProps {
  groups: readonly SetOfferGroup[];
  setName: string;
  region: RegionInfo;
  guide: PreorderGuide;
  /** The set's TCGplayer offers in US$, for its marketplace row outside the US (setMarketplaceOffers). In the US it is one of the offers. */
  tcgOffers: ReadonlyMap<string, UsMarketplaceOffer>;
  preorder: boolean;
  now: number;
  /** The column names, on a computer: the first list of the page. */
  head?: boolean;
}

export function SetPriceList({ groups, head = false, ...row }: SetPriceListProps) {
  if (!groups.length) return null;
  return (
    // clip, not hidden: a hidden box is a scroll container, and an open product's row would stick to it instead of the screen.
    <div className="card divide-y divide-line overflow-clip">
      {head && (
        <div aria-hidden="true" className="hidden bg-raised px-5 py-2 text-xs font-semibold text-muted lg:block">
          <div className={COLS}>
            <span className="col-span-2">Product</span>
            <span>Stock</span>
            <span>Per pack</span>
            <span className="text-right">From</span>
            <span className="text-right">Every store</span>
          </div>
        </div>
      )}
      {groups.map((g) => (
        <ProductPrices key={g.product.slug} g={g} {...row} />
      ))}
    </div>
  );
}

/**
 * One product. The row: its photo, its name without the set's (the heading above names the set), the lowest open price
 * before shipping, per pack where the pack count is fixed, against the US MSRP where there is one. Opened: the pinned marketplace rows
 * (eBay's search, then TCGplayer: labelled, unnumbered, never compared), then the stores alone, numbered by price, sold out and not
 * checked last.
 */
function ProductPrices({ g, setName, region: r, guide, tcgOffers, preorder, now }: { g: SetOfferGroup } & Omit<SetPriceListProps, "groups" | "head">) {
  const type = TYPE_BY_LABEL.get(g.product.productType);
  const packs = packsForLabel(g.product.productType, g.product.setCode, g.product.name);
  const msrp = r.market === "US" && type && guideShowsMsrp(guide, type.key) ? usMsrpCents(type.key, guide.setCode) : null;
  const stores = storeOffers(g.offers, now);
  const best = cheapestStoreOffer(g.offers, now);
  // In the US TCGplayer is one of the market's offers; elsewhere its US$ offer comes from the set's TCGplayer read (or none: a search).
  const tcg = r.market === "US" ? g.offers.find((o) => o.marketplace) ?? null : tcgOffers.get(g.product.slug) ?? null;
  const open = g.product.inStockStores;
  const perPack = best && packs && packs > 1 ? perPackCents(best.priceCents, packs) : null;
  const facts = [perPack != null ? `${money(perPack, r.market)} a pack` : null, msrpBadge(best?.priceCents, msrp)?.text ?? null].filter(Boolean).join(" · ");
  const img = thumb(g.product.imageUrl, 200);
  return (
    <details id={g.product.slug} className="group/prod">
      <RowSummary className="cursor-pointer list-none px-3 py-3 transition-colors hover:bg-raised focus-visible:-outline-offset-2 group-open/prod:sticky group-open/prod:top-[var(--hdr)] group-open/prod:z-10 group-open/prod:border-b group-open/prod:border-line group-open/prod:bg-raised sm:px-5 [&::-webkit-details-marker]:hidden">
        <div className={COLS}>
          <span className="plate flex h-14 w-14 items-center justify-center">
            {img && <img src={img} alt={g.product.name} width={56} height={56} loading="lazy" decoding="async" className="h-full w-full object-contain p-1 mix-blend-multiply" />}
          </span>
          <div className="min-w-0 lg:contents">
            <h3 className="text-[15px] font-semibold leading-snug">{nameInSet(g.product.name, setName)}</h3>
            <p className="mt-0.5 truncate text-[13px] leading-5 text-muted lg:mt-0 lg:text-sm">
              {best ? (preorder ? "Pre-order open" : "In stock") : tcg && g.product.marketplaceOpen ? "No store yet, TCGplayer only" : stores.length ? `${plural(stores.length, "store")} listed it` : `No ${r.adjective} store lists it yet`}
            </p>
            <p className="text-xs leading-4 text-muted lg:text-sm">{facts}</p>
          </div>
          <div className="text-right lg:contents">
            <p className="tabular font-display text-lg font-bold leading-6 lg:text-right">
              {best ? money(best.priceCents, r.market) : <span className="text-sm font-semibold text-muted">{g.product.marketplaceOpen ? "—" : "Sold out"}</span>}
            </p>
            <p className="mt-0.5 flex items-center justify-end gap-0.5 whitespace-nowrap text-[13px] font-semibold leading-5 text-brand-strong lg:mt-0">
              {open > 0 ? plural(open, "store") : "Details"}
              <Chevron className="group-open/prod:rotate-180" />
            </p>
          </div>
        </div>
      </RowSummary>
      {/* The table's own card runs to the list's edges here: no card inside a card, and a phone keeps the row's full width. */}
      <div className="pb-3 pt-3 [&>.card]:rounded-none [&>.card]:border-x-0 [&>.card]:shadow-none [&>:not(.card)]:px-4 sm:[&>:not(.card)]:px-5">
        <p className="mb-3 text-sm text-muted">
          <Link href={`/${r.region}/p/${g.product.slug}`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
            {g.product.name}
          </Link>
          {" · "}
          {open
            ? preorder
              ? `Pre-order open at ${plural(open, "store")}`
              : `In stock at ${plural(open, "store")}`
            : stores.length
              ? "Sold out at every store we track"
              : `No ${r.adjective} store we track lists it yet`}
          {msrp != null && ` · US MSRP ${money(msrp, "US")}`}
        </p>
        <OfferTable
          offers={stores}
          region={r.region}
          preorder={preorder}
          packs={packs}
          placement="preorders"
          numbered
          bestLabel={{ short: "Cheapest", full: "Cheapest" }}
          ranked={preorder ? "Stores only: open pre-orders first, cheapest first." : "Stores only: in stock first, cheapest first."}
          notes={["eBay and TCGplayer sit above the stores and are not ranked with them."]}
          top={
            <>
              <PreorderMarketplaces region={r.region} productName={g.product.name} tcgplayer={tcg} preorder={preorder} />
              <div className="flex items-center justify-between gap-3 border-b border-line bg-raised px-4 py-2 sm:px-5">
                <span className="eyebrow">Stores, cheapest first</span>
                <span className="text-[11px] text-muted">
                  {plural(stores.length, "store")} {stores.length === 1 ? "lists" : "list"} it
                </span>
              </div>
              {stores.length === 0 && <p className="border-b border-line px-4 py-3 text-sm text-muted sm:px-5">No {r.adjective} store we track lists it yet.</p>}
            </>
          }
        />
      </div>
    </details>
  );
}
