"use client";
// "Buy the case" (owner, 2026-12-31; lib/case-buy.ts): one slim band between a box's price history and its price rows, on its page and in
// its quick view, for everyone. Its name opens our case page, where every store is listed; TCGplayer then eBay (owner, 2027-01-02), each its own price in its
// own currency or "See price". Tagged ads (data-ad / data-tier); never "the cheapest", a store row, JSON-LD or the feed.
import Link from "next/link";
import { ebayRetailerForHref, ebaySearchUrl, REL_SPONSORED, TCGPLAYER_RETAILER } from "@/lib/affiliate";
import type { CaseBuyData, CasePage } from "@/lib/case-buy";
import { formatPrice } from "@/lib/ebay-context";
import { thumb } from "@/lib/images";
import type { Region } from "@/lib/regions";
import { useEbayPick } from "./EbayStrip";
import { OutboundLink } from "./OutboundLink";

const BTN = "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-3 py-1 text-xs font-semibold leading-4 sm:flex-none sm:min-w-[7.5rem]";

export function CaseBuy({ data, region, page, className = "" }: { data: CaseBuyData; region: Region; page: CasePage; className?: string }) {
  const shelf = page === "cases" || page === "set";
  const placement = `${page}-case-ebay` as const;
  const { item, stale } = useEbayPick({ region, slug: data.slug, floor: data.floor, packs: null, placement });
  const live = item && !stale ? item : null;
  const href = live?.href ?? ebaySearchUrl(data.name, region, placement);
  const price = live ? (region === "us" ? formatPrice(live.price).replace(/^US\$/, "$") : formatPrice(live.price)) : null;
  return (
    <div data-ad="case-buy" data-tier="case" role="group" aria-label={`Ad: ${data.name}`} className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface p-3 ${className}`}>
      {shelf && data.img && <img src={thumb(data.img, 200) ?? undefined} alt={data.name} width={56} height={56} loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-md bg-white object-contain p-1" />}
      <div className={`min-w-0 flex-1 ${shelf ? "basis-40" : "basis-52"}`}>
        <p className="text-xs text-muted">{shelf ? "Ad" : "Ad · Buying several? Get the sealed case"}</p>
        <Link href={`/${region}/p/${data.slug}`} prefetch={false} data-case-link="" className="line-clamp-2 text-sm font-semibold leading-5 text-ink underline-offset-2 hover:underline">
          {data.name}
        </Link>
        {data.perBox && <p className="tabular text-xs text-muted">About {data.perBox} a box at TCGplayer</p>}
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        {data.tcg && (
          <OutboundLink href={data.tcg.href} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement={`${page}-case-tcg`} className={`${BTN} bg-[#15803d] text-[#ffffff] hover:bg-[#166534]`} aria-label={`${data.name} on TCGplayer, ${data.tcg.price}`}>
            <span>TCGplayer</span>
            <b className="tabular text-sm">{data.tcg.price}</b>
          </OutboundLink>
        )}
        <OutboundLink href={href} rel={REL_SPONSORED} retailer={ebayRetailerForHref(href, region)} placement={placement} className={`${BTN} bg-[#15803d] text-[#ffffff] hover:bg-[#166534]`} aria-label={`${data.name} on eBay${price ? `, ${price}` : ""}`}>
          <span>{price ? "eBay" : "Check on eBay"}</span>
          {price && <b className="tabular text-sm">{price}</b>}
        </OutboundLink>
      </div>
    </div>
  );
}

/** Cases with their buy buttons at the top of a cases page or a set page's products (lib/case-buy.ts pickCases). Nothing to sell: nothing drawn. */
export function CaseShelf({ title, cases, region, page, className = "" }: { title: string; cases: readonly CaseBuyData[]; region: Region; page: "cases" | "set"; className?: string }) {
  if (!cases.length) return null;
  return (
    <section aria-label={title} data-case-shelf="" className={className}>
      <h2 className="mb-3 text-lg font-bold text-ink">{title}</h2>
      <div className={`grid gap-3 ${cases.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {cases.map((c) => (
          <CaseBuy key={c.slug} data={c} region={region} page={page} />
        ))}
      </div>
    </section>
  );
}
