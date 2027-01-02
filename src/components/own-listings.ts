"use client";
// A product's own live listings for an ad (owner, 2027-01-01: "Find a better way to show these ads then that you think will actually get
// clicks"): TCGplayer's price for this very product and eBay's held listings of it, picked as its price table picks them. From the quick
// view's own answer (/api/quick, CDN-held) and the product's eBay feed as the daily import left it: no eBay call, no estimate, never
// Amazon. Ads of other products got about one click in 200 showings, the listings of the product on screen about one in 25.
import { useEffect, useState } from "react";
import { tcgplayerAffiliateUrl, type Placement } from "@/lib/affiliate";
import { tcgAdPrice } from "@/lib/ad-price";
import { acceptResponse, conditionLabel, formatPrice, listingsUrl, type AcceptedItem } from "@/lib/ebay-context";
import { ebayMayBeBest, listingCents, pickListing, type PriceFloor } from "@/lib/ebay-offer-row";
import { BX_LAST_KEY, parseLast } from "@/lib/bx-last";
import { thumb } from "@/lib/images";
import { readLooked } from "@/lib/last-looked";
import { REGIONS, type Region } from "@/lib/regions";
import type { AdTile } from "./HomeAdsKit";

/** What is read of /api/quick/<region>/<slug>. */
export interface LookData {
  name: string;
  img: string | null;
  ebay: { slug: string; query: string; floor: PriceFloor | null; packs: number | null };
  /** TCGplayer's own listing of this very product, in US cents; null or absent: none open. */
  look?: { cents: number; href: string } | null;
}

export interface OwnListings {
  slug: string;
  name: string;
  img: string;
  /** TCGplayer's page for it, untagged, and its price in US cents. */
  tcg: { url: string; cents: number } | null;
  /** eBay's, cheapest delivered first. */
  ebay: { id: string; href: string; title: string; img: string; price: string }[];
}

/** Opened products asked about at once, and eBay listings kept of each. */
export const OPENED_MAX = 4;
export const EBAY_OF_ONE = 4;

/** On the US site "$" is US$ already. */
export const localPrice = (price: string, region: Region) => (region === "us" ? price.replace(/^US\$/, "$") : price);

/** The held new listings to trust, in the order the price table would pick them; none when the first is far under what the shops ask. Pure. */
export function trustedListings(items: readonly AcceptedItem[], region: Region, floor: PriceFloor | null, packs: number | null, max = EBAY_OF_ONE): AcceptedItem[] {
  const left = items.filter((i) => !conditionLabel(i.condition));
  const out: AcceptedItem[] = [];
  while (out.length < max) {
    const item = pickListing(left, floor, packs);
    if (!item) break;
    // Far under what the shops ask is another product more often than a bargain.
    const cents = item.price.currency === REGIONS[region].currency ? listingCents(item.price.value) : null;
    if (cents != null && !ebayMayBeBest(cents, floor)) break;
    out.push(item);
    left.splice(left.indexOf(item), 1);
  }
  return out;
}

/** This product's own new listings on the visitor's eBay; empty where there is none to trust. */
export async function ebayListingsOf(region: Region, d: Pick<LookData, "ebay">, max = EBAY_OF_ONE): Promise<AcceptedItem[]> {
  const body = await fetch(listingsUrl(region, `item:${d.ebay.slug}`), { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : null));
  const a = acceptResponse(body, Date.now(), 1);
  return !a || a.feed !== "item" || a.stale ? [] : trustedListings(a.items, region, d.ebay.floor, d.ebay.packs, max);
}

/** The TCGplayer page inside one of our tagged links, to tag it for another place. Pure. */
export function tcgTarget(href: string): string | null {
  try {
    const u = new URL(href).searchParams.get("u");
    return u && /(^|\.)tcgplayer\.com$/.test(new URL(u).hostname) ? u : null;
  } catch {
    return null;
  }
}

async function ask(region: Region, slug: string): Promise<OwnListings | null> {
  const r = await fetch(`/api/quick/${region}/${encodeURIComponent(slug)}`);
  const d = r.ok ? ((await r.json()) as LookData) : null;
  if (!d?.img) return null;
  const ebay = await ebayListingsOf(region, d).catch(() => []);
  const url = d.look ? tcgTarget(d.look.href) : null;
  if (!url && !ebay.length) return null;
  return {
    slug: d.ebay.slug,
    name: d.name,
    img: thumb(d.img, 400) ?? d.img,
    tcg: url && d.look ? { url, cents: d.look.cents } : null,
    ebay: ebay.map((i) => ({ id: i.id, href: i.href, title: i.title, img: i.imageUrl, price: localPrice(formatPrice(i.price), region) })),
  };
}

const HOLD_MS = 10 * 60_000;
const WAIT_MS = 4_000; // a slow answer never leaves an ad's box empty for longer
const held = new Map<string, { at: number; p: Promise<OwnListings | null> }>();

/** One question per product and region, shared by every ad on the page; null when nothing of it is for sale on either. */
export function ownListings(region: Region, slug: string): Promise<OwnListings | null> {
  const key = `${region}/${slug}`;
  const had = held.get(key);
  if (had && Date.now() - had.at < HOLD_MS) return had.p;
  const late = new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS));
  const p = Promise.race([ask(region, slug).catch(() => null), late]);
  held.set(key, { at: Date.now(), p });
  return p;
}

/** The products this browser opened, newest first: the quick view just closed, then the product pages. */
export function openedSlugs(): string[] {
  const last = readLooked();
  let before: string[] = [];
  try {
    before = parseLast(localStorage.getItem(BX_LAST_KEY)).map((e) => e.slug);
  } catch {
    /* storage refused: nothing is remembered */
  }
  return [...new Set([...(last ? [last.key] : []), ...before])].slice(0, OPENED_MAX);
}

/** The opened products' own listings; null while they are being read, [] for a visitor who has opened nothing. Read once per page. */
export function useOpened(region: Region): OwnListings[] | null {
  const [found, setFound] = useState<OwnListings[] | null>(null);
  useEffect(() => {
    let dead = false;
    const slugs = openedSlugs();
    if (!slugs.length) return setFound([]);
    void Promise.all(slugs.map((s) => ownListings(region, s))).then((all) => {
      if (!dead) setFound(all.filter((x): x is OwnListings => x !== null));
    });
    return () => {
      dead = true;
    };
  }, [region]);
  return found;
}

/** TCGplayer's tile for it, tagged for the place it is shown in. Its price stays in US$. Pure. */
export const ownTcgTile = (o: OwnListings, region: Region, placement: Placement): AdTile | null =>
  o.tcg && { key: `ot${o.slug}`, href: tcgplayerAffiliateUrl(o.tcg.url, region, placement), img: o.img, name: o.name, price: tcgAdPrice(o.tcg.cents, region) };

/** eBay's listings of it as tiles, under the seller's own title and photo. A held listing keeps the import's own tag. Pure. */
export const ownEbayTiles = (o: OwnListings): AdTile[] => o.ebay.map((i) => ({ key: `e${i.id}`, href: i.href, img: i.img, name: i.title, price: i.price }));
