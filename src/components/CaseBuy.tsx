"use client";
// "Buy the case" (owner, 2026-12-31; lib/case-buy.ts): one slim band between a box's price history and its price rows, on its page and in
// its quick view, for everyone. Its name opens our case page, where every store is listed; eBay then TCGplayer, each its own price in its
// own currency or "See price". Tagged ads (data-ad / data-tier); never "the cheapest", a store row, JSON-LD or the feed.
import Link from "next/link";
import { ebayRetailerForHref, ebaySearchUrl, REL_SPONSORED, TCGPLAYER_RETAILER } from "@/lib/affiliate";
import type { CaseBuyData } from "@/lib/case-buy";
import { formatPrice } from "@/lib/ebay-context";
import type { Region } from "@/lib/regions";
import { useEbayPick } from "./EbayStrip";
import { OutboundLink } from "./OutboundLink";

const BTN = "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-lg px-3 py-1 text-xs font-semibold leading-4 sm:flex-none sm:min-w-[7.5rem]";

export function CaseBuy({ data, region, page, className = "" }: { data: CaseBuyData; region: Region; page: "item" | "quickview"; className?: string }) {
  const placement = `${page}-case-ebay` as const;
  const { item, stale } = useEbayPick({ region, slug: data.slug, floor: data.floor, packs: null, placement });
  const live = item && !stale ? item : null;
  const href = live?.href ?? ebaySearchUrl(data.name, region, placement);
  const price = live ? (region === "us" ? formatPrice(live.price).replace(/^US\$/, "$") : formatPrice(live.price)) : null;
  return (
    <div data-ad="case-buy" data-tier="case" role="group" aria-label={`Ad: ${data.name}`} className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface p-3 ${className}`}>
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-xs text-muted">Ad · Buying several? Get the sealed case</p>
        <Link href={`/${region}/p/${data.slug}`} prefetch={false} data-case-link="" className="line-clamp-2 text-sm font-semibold leading-5 text-ink underline-offset-2 hover:underline">
          {data.name}
        </Link>
        {data.perBox && <p className="tabular text-xs text-muted">About {data.perBox} a box at TCGplayer</p>}
      </div>
      <div className="flex w-full gap-2 sm:w-auto">
        <OutboundLink href={href} rel={REL_SPONSORED} retailer={ebayRetailerForHref(href, region)} placement={placement} className={`${BTN} bg-[#0064d2] text-[#ffffff] hover:brightness-110`} aria-label={`${data.name} on eBay${price ? `, ${price}` : ""}`}>
          <span>eBay</span>
          <b className="tabular text-sm">{price ?? "See price"}</b>
        </OutboundLink>
        {data.tcg && (
          <OutboundLink href={data.tcg.href} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement={`${page}-case-tcg`} className={`${BTN} border border-line text-ink hover:border-[#1f6fe5]`} aria-label={`${data.name} on TCGplayer, ${data.tcg.price}`}>
            <span>TCGplayer</span>
            <b className="tabular text-sm">{data.tcg.price}</b>
          </OutboundLink>
        )}
      </div>
    </div>
  );
}
