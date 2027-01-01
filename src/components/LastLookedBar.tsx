"use client";
// MTG Compare's "last looked at" bar (components/LastLooked.tsx; rules in lib/last-looked.ts, owner 2027-01-01). The product comes from
// the quick view's own answer (/api/quick, CDN-held) and its own eBay feed as the daily import left it: no eBay call, no estimate.
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { REL_SPONSORED, TCGPLAYER_RETAILER, ebayRetailerForHref, ebaySearchUrl } from "@/lib/affiliate";
import { tcgAdPrice } from "@/lib/ad-price";
import { findIsFresh, findLine, loadFinds, orderFinds, type CheaperFind } from "@/lib/cheaper-find";
import { acceptResponse, conditionLabel, formatMoney, formatPrice, listingsUrl, parseRegion } from "@/lib/ebay-context";
import { ebayMayBeBest, listingCents, pickListing, type PriceFloor } from "@/lib/ebay-offer-row";
import { thumb } from "@/lib/images";
import { dropLooked, noteLooked, type LookedItem } from "@/lib/last-looked";
import { REGIONS, isRegion, type Region } from "@/lib/regions";
import { noteSeen, readSeen } from "@/lib/suggest-panel";
import { track } from "@/lib/track";
import { NoPopupsForPremium } from "@/components/premium/NoPopupsForPremium";
import { LastLooked } from "./LastLooked";
import { savedRegion } from "./EbayTakeover";
import { OutboundLink } from "./OutboundLink";

/** What the bar reads of /api/quick/<region>/<slug>. */
export interface LookData {
  name: string;
  img: string | null;
  ebay: { slug: string; query: string; floor: PriceFloor | null; packs: number | null };
  /** TCGplayer's own listing of this very product, in US cents; null or absent: none open. */
  look?: { cents: number; href: string } | null;
}

const PRODUCT = /^\/([a-z]{2})\/p\/([^/?#]+)\/?$/;
// On the US site "$" is US$ already.
const local = (price: string, region: Region) => (region === "us" ? price.replace(/^US\$/, "$") : price);

/** This product's own new listing on the visitor's eBay, as the price table picks it; null where there is none to trust. */
async function ebayPrice(region: Region, d: LookData): Promise<{ href: string; price: string } | null> {
  const body = await fetch(listingsUrl(region, `item:${d.ebay.slug}`), { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : null));
  const a = acceptResponse(body, Date.now(), 1);
  if (!a || a.feed !== "item" || a.stale) return null;
  const item = pickListing(a.items.filter((i) => !conditionLabel(i.condition)), d.ebay.floor, d.ebay.packs);
  if (!item) return null;
  // Far under what the shops ask is another product more often than a bargain.
  const cents = item.price.currency === REGIONS[region].currency ? listingCents(item.price.value) : null;
  if (cents != null && !ebayMayBeBest(cents, d.ebay.floor)) return null;
  return { href: item.href, price: local(formatPrice(item.price), region) };
}

/** A real listing clearly under the cheapest shop (lib/cheaper-find.ts) takes its shop's button, and the bar says so. */
function withFind(i: LookedItem, f: CheaperFind | undefined, region: Region): LookedItem {
  if (!f) return i;
  const price = local(formatMoney((f.totalCents / 100).toFixed(2), f.currency), region);
  return { ...i, note: findLine(f), [f.venue]: { href: f.href, price } };
}

/** When the visitor last clicked through to a shop: what they opened before that needs no reminder. */
let lastBuy = 0;
/** The newest product opened: a slower answer for an older one is thrown away. */
let newest = 0;

/** A product was opened (the quick view) or left (its page): the bar shows it once its prices are known. */
export async function lookAt(region: Region, slug: string, data: Promise<LookData | null>): Promise<void> {
  const from = Date.now();
  const mine = ++newest;
  try {
    const d = await data;
    if (!d?.img) return mine === newest ? dropLooked() : undefined;
    const [ebay, finds] = await Promise.all([ebayPrice(region, d).catch(() => null), loadFinds(region)]);
    if (lastBuy >= from || mine !== newest) return;
    const item: LookedItem = {
      key: slug,
      name: d.name,
      image: thumb(d.img, 120) ?? d.img,
      page: `/${region}/p/${slug}`,
      ebay: ebay ?? { href: ebaySearchUrl(d.ebay.query, region, "looked-ebay"), price: null },
      tcgplayer: d.look ? { href: d.look.href, price: tcgAdPrice(d.look.cents, region) } : null,
      kind: "sealed",
    };
    noteLooked(withFind(item, finds.find((f) => f.slug === d.ebay.slug && findIsFresh(f, Date.now())), region));
  } catch {
    /* no prices, no bar */
  }
}

/** Counts this page in the visit; true from its second page. Without storage every page is the first. */
function pastLanding(): boolean {
  try {
    const n = (Number(sessionStorage.getItem("llk-views")) || 0) + 1;
    sessionStorage.setItem("llk-views", String(n));
    return n > 1;
  } catch {
    return false;
  }
}

const settled = () => document.documentElement.getAttribute("data-geo") !== "pending";

function Bar() {
  const path = usePathname() || "/";
  const region: Region = parseRegion(path.split("/")[1]) ?? savedRegion() ?? "us";
  const left = useRef<string | null>(null);
  const [back, setBack] = useState<LookedItem | null>(null);
  const [later, setLater] = useState(false);

  useEffect(() => {
    const onBuy = () => {
      lastBuy = Date.now();
      left.current = null;
      // The bar's own link must still be there when the browser follows it.
      window.setTimeout(dropLooked, 300);
    };
    window.addEventListener("buyclick", onBuy);
    return () => window.removeEventListener("buyclick", onBuy);
  }, []);

  // A product page is remembered while it is open and read only when it is left for a page that can show the bar.
  useEffect(() => {
    if (!settled()) return;
    noteSeen(path);
    setLater(pastLanding());
    const from = left.current ? PRODUCT.exec(left.current) : null;
    left.current = PRODUCT.test(path) ? path : null;
    if (from && !left.current && isRegion(from[1])) {
      const slug = decodeURIComponent(from[2]);
      void lookAt(from[1], slug, fetch(`/api/quick/${from[1]}/${encodeURIComponent(slug)}`).then((r) => (r.ok ? (r.json() as Promise<LookData>) : null)));
    }
  }, [path]);

  // A product opened on an earlier visit that a listing now sells clearly under the shops (owner, 2026-12-28: "we found this product on
  // eBay for you for much cheaper"), never on a visit's first page. Only browsers that opened something ask for the list.
  useEffect(() => {
    const seen = readSeen();
    if (!seen.length || !settled()) return;
    let dead = false;
    void loadFinds(region).then((finds) => {
      const f = orderFinds(finds, seen, "/", Date.now()).find((x) => x.why === "opened" && x.imageUrl);
      if (dead || !f) return;
      setBack(withFind({ key: f.slug, name: f.name, image: thumb(f.imageUrl!, 120) ?? f.imageUrl!, page: `/${region}/p/${f.slug}`, ebay: null, tcgplayer: null, kind: "sealed" }, f, region));
    });
    return () => {
      dead = true;
    };
  }, [region]);

  return (
    <LastLooked
      site="mtg"
      path={path}
      fallback={later ? back : null}
      renderLink={(t, l, className, children) => (
        <OutboundLink
          href={l.href}
          rel={REL_SPONSORED}
          retailer={l.shop === "ebay" ? ebayRetailerForHref(l.href, region) : TCGPLAYER_RETAILER}
          placement={l.shop === "ebay" ? "looked-ebay" : "looked-tcg"}
          title={`${t.name} on ${l.shop === "ebay" ? "eBay" : "TCGplayer"}`}
          className={className}
        >
          {children}
        </OutboundLink>
      )}
      onEvent={(k, v) => {
        try {
          track("looked", { k, v });
        } catch {
          /* analytics never gets in the way */
        }
      }}
    />
  );
}

/** Never for Premium members (owner, 2026-12-13): see NoPopupsForPremium. */
export function LastLookedBar() {
  return (
    <NoPopupsForPremium>
      <Bar />
    </NoPopupsForPremium>
  );
}
