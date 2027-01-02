"use client";

import { useEffect, useState } from "react";
import { AFFILIATE_NOTE, ebayRetailer, ebayRetailerForHref, ebaySearchUrl, REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerSearchUrl } from "@/lib/affiliate";
import { REGIONS, type Region } from "@/lib/regions";
import { AdPill } from "./Ebay";
import type { AdTile } from "./HomeAdsKit";
import { OutboundLink } from "./OutboundLink";
import { ownEbayTiles, ownListings, ownTcgTile, type OwnListings } from "./own-listings";

/** The query as the box shows it: whitespace collapsed, and cut at 60 characters (the link searches up to 100). */
export function shownQuery(q: string): string {
  const t = q.replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 59).trimEnd()}…` : t;
}

/** How many of the search's first results show their own listings, and how long the words must rest before those are read. */
export const QUERY_PRODUCTS = 2;
const REST_MS = 500;

type QueryTile = AdTile & { shop: "tcg" | "ebay" };
/** Each product's TCGplayer price, then its eBay listing (owner, 2027-01-02: TCGplayer first). Pure. */
export function queryTiles(found: readonly OwnListings[], region: Region): QueryTile[] {
  return found.flatMap((o) => {
    const t = ownTcgTile(o, region, "browse-search");
    const e = ownEbayTiles(o)[0];
    return [...(t ? [{ ...t, shop: "tcg" as const }] : []), ...(e ? [{ ...e, shop: "ebay" as const }] : [])];
  });
}

/** The first results' own listings; null while the words are still being typed or the answers read. */
function useFirstResults(region: Region, picks: readonly string[]): OwnListings[] | null {
  const key = picks.slice(0, QUERY_PRODUCTS).join("|");
  const [got, setGot] = useState<{ key: string; found: OwnListings[] } | null>(null);
  useEffect(() => {
    if (!key) return;
    let dead = false;
    const id = setTimeout(() => {
      void Promise.all(key.split("|").map((s) => ownListings(region, s))).then((all) => {
        if (!dead) setGot({ key, found: all.filter((x): x is OwnListings => x !== null) });
      });
    }, REST_MS);
    return () => {
      dead = true;
      clearTimeout(id);
    };
  }, [region, key]);
  return !key ? [] : got?.key === key ? got.found : null;
}

/**
 * The browse page with a search typed (?q=, the header's "See all results"): ONE query-matched, labelled box on its own grid row after
 * the first four results, in the slot the unfiltered page's listing strip uses (ProductGrid `strip`), so a search page never carries
 * more units than the unfiltered one. The first two results' own live listings, TCGplayer's price then eBay's (own-listings.ts,
 * 2027-01-02: two bare search buttons got one click in some 490 showings); with none, eBay's Buy It Now search for the words typed and,
 * in the US, TCGplayer's. The listings' box keeps its height from the first paint.
 *
 * Client-only by construction: BrowseGrid reads the query after hydration, so it never reaches the cached HTML, the database or a log
 * of ours (the visitor's own click takes it to eBay or TCGplayer). Placement browse-search.
 */
export function QueryEbayBox({ region, q, picks = [] }: { region: Region; q: string; picks?: readonly string[] }) {
  const found = useFirstResults(region, picks);
  const term = q.replace(/\s+/g, " ").trim().slice(0, 100);
  if (!term) return null;
  const tiles = found && queryTiles(found, region);
  if (!tiles || tiles.length) return <ListingsBox region={region} tiles={tiles ?? []} wide={picks.length > 1} />;
  const us = REGIONS[region].market === "US";
  const shown = shownQuery(term);
  return (
    <div data-ad="browse-search" role="group" aria-label="Ad: marketplace searches" className="rounded-xl border border-line flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-xs font-medium text-muted">
          <AdPill />
        </div>
        <p className="mt-1.5 font-display text-base font-bold leading-snug text-ink sm:text-lg">Also check the marketplaces</p>
        <p className="mt-1 text-xs leading-5 text-muted">{AFFILIATE_NOTE}</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:shrink-0 lg:flex-nowrap">
        <OutboundLink
          href={ebaySearchUrl(term, region, "browse-search")}
          rel={REL_SPONSORED}
          retailer={ebayRetailer(region)}
          placement="browse-search"
          className="btn-buy min-h-11 max-w-full px-5 py-2.5 text-center leading-snug"
        >
          <span className="text-balance">Check &ldquo;{shown}&rdquo; on eBay</span> <span aria-hidden="true">↗</span>
        </OutboundLink>
        {us && (
          <span className="flex items-center gap-2">
            <OutboundLink
              href={tcgplayerSearchUrl(term, region, "browse-search")}
              rel={REL_SPONSORED}
              retailer={TCGPLAYER_RETAILER}
              placement="browse-search"
              className="btn-buy min-h-11 flex-1 px-5"
            >
              Check on TCGplayer <span aria-hidden="true">↗</span>
            </OutboundLink>
            <span className="shrink-0 text-[11px] font-medium text-muted">affiliate link</span>
          </span>
        )}
      </div>
    </div>
  );
}

function ListingsBox({ region, tiles, wide }: { region: Region; tiles: readonly QueryTile[]; wide: boolean }) {
  return (
    <div data-ad={tiles.length ? "browse-search" : undefined} role="group" aria-label="Ad: live listings" className="rounded-xl border border-line p-3 sm:p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
        <AdPill /> <span>Live listings for your search</span>
      </div>
      {/* One row of up to four on a computer, two on a phone: the height is held while they load. */}
      <ul className={`mt-2.5 grid grid-cols-2 content-start gap-2 lg:min-h-[4.5rem] lg:grid-cols-4 ${wide ? "min-h-[9.5rem]" : "min-h-[4.5rem]"}`}>
        {tiles.map((t) => {
          const on = t.shop === "tcg" ? "TCGplayer" : "eBay";
          return (
            <li key={t.key} className="min-w-0">
              <OutboundLink
                href={t.href}
                rel={REL_SPONSORED}
                retailer={t.shop === "tcg" ? TCGPLAYER_RETAILER : ebayRetailerForHref(t.href, region)}
                placement="browse-search"
                aria-label={`${t.name}, ${t.price}, on ${on}`}
                className="flex h-[4.5rem] items-center gap-2 rounded-xl border border-line bg-surface p-2 transition-colors hover:border-accent"
              >
                <img src={t.img} alt={t.name} width={52} height={52} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-[3.25rem] w-[3.25rem] shrink-0 rounded-lg bg-white object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-muted">{t.name}</span>
                  <span className="block truncate text-sm font-bold tabular-nums text-ink">{t.price}</span>
                  <span className="block truncate text-xs font-medium text-accent">
                    {on} <span aria-hidden="true">↗</span>
                  </span>
                </span>
              </OutboundLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
