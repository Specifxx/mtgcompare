// Outbound links. The site earns only through affiliate links, and only two:
//   • eBay Partner Network: plain SEARCH links (the header item, the product page's marketplace
//     rows, the strips' "See all" and compact CTA) and LISTING links. The listings are imported
//     once a day by a GitHub Actions job with MTG Compare's own Browse API keys
//     (scripts/ebay-import.ts, lib/ebay-api.ts) and stored in our database; the website never
//     calls eBay and holds no eBay credential. Listing links carry eBay's own affiliate URL
//     (campaign below) exactly as eBay returned it (listingHref only validates); its customid is set per feed at import time.
//   • TCGplayer via Impact: every tcgplayer.com link is wrapped in the partner
//     deep link at render time. The database only ever holds the plain URL.
// Store links go out untouched.
//
// Pure (no database, no store registry): BrowseGrid imports this in the browser.
import { REGIONS, type Region } from "./regions";
import { awinUrl, clickref } from "./awin";

// ─── Placements ────────────────────────────────────────────────────────────────
// Where on the site an outbound link sits. One list for both jobs: the affiliate
// sub-id (EPN customid / Impact sharedid, so the networks' reports say which
// surface earned) and the buy_click event (components/OutboundLink.tsx).
export const PLACEMENTS = [
  "giveaway-bonus", // the giveaway panel's "Shop on eBay" (the purchase bonus, 2026-12-22; reviewer only until eBay approves it)
  "product-best", // product page: the best-price card's button
  "product-marketplace", // product page: the Marketplaces panel under it
  "product-soldout", // product page: the sold-out callout
  "product-table", // product page: the offer table, stores and marketplaces
  "quickview-table", // a product card's quick view (components/QuickView.tsx): the same rows as the product page's table
  "preorders", // pre-order page (/[region]/preorders/[set]): each product's store price list (the stores only, numbered by price)
  "preorders-ebay", // pre-order page: the pinned eBay row at the top of each product's price list (a search: pre-sale listings are refused)
  "preorders-tcgplayer", // pre-order page: the pinned TCGplayer row under it (US: its offer; elsewhere its US$ offer or a search)
  "browse-empty", // /[region]/sealed with nothing matching the filters
  "browse-search", // /[region]/sealed with a search query: the one query-matched eBay (and, in the US, TCGplayer) search box after the first results
  "store-product", // direct listing on a store page
  "store-page", // a store's "Visit" link
  "product-sticky", // product page, phones only: the buy bar that repeats the top of the page's action once it has scrolled away
  "soldout-ebay", // product page, sold out: the eBay search button in the sold-out callout's own eBay box (the server HTML)
  "soldout-top-ebay", // product page, sold out: the "Find it on <eBay site>" link in the first-screen sold-out card (2026-12-19, EU visitors)
  "set-tcgplayer", // set page, US only: the labelled "Shop <set> on TCGplayer" search link in the hero card
  "guide-tcgplayer", // a guide, US only: the labelled TCGplayer search link in its closing "Where to buy" section
  // TCGplayer PRODUCT STRIPS (components/TcgplayerStrip.tsx, 2026-10-28): real sealed products with their photo and
  // TCGplayer's own price, labelled Ad, below each page's comparison. One placement per surface.
  "tcgplayer-strip-home", // region home: after the Collector Booster Box rail
  "tcgplayer-strip-set", // set page: after the set's product grid
  "tcgplayer-strip-product", // product page: after "More from <set>"
  "tcgplayer-strip-quickview", // quick view: the eBay + TCGplayer pair above the rows, TCGplayer tiles (owner, 2026-12-06)
  "listings-quickview-mini", // quick view: the pair's eBay tiles (owner, 2026-12-06)
  "tcgplayer-strip-mini", // product page: the small eBay + TCGplayer pair's TCGplayer row, under the best price (owner, 2026-10-29)
  "tcgplayer-strip-footer", // every other region page: the TCGplayer strip above the footer (owner, 2026-10-29)
  "tcgplayer-strip-dock", // every page with the rails, narrow screens only: the phone dock's TCGplayer half (components/AdDock.tsx, owner, 2026-11-06)
  "tcgplayer-strip-inline", // the in-page ad block (components/InlineAds.tsx, owner 2026-11-13): its TCGplayer tiles and links
  "tcgplayer-strip-landing", // the root landing page: the TCGplayer half of the eBay + TCGplayer banner under the hero (owner, 2026-11-03)
  "tcgplayer-bf-strip", // product page: the Black Friday strip's labelled TCGplayer link (components/BlackFridayStrip.tsx, 2026-11-21, to 1 Dec)
  "tcgplayer-cyber-banner", // product page under the table, and /black-friday and /cyber-monday: TCGplayer's Cyber Weekend banner (components/TcgplayerCyberBanner.tsx, 22 Nov to 1 Dec 2026)
  "tcgplayer-bf-page", // /black-friday and /cyber-monday: the "Ad" card of TCGplayer sealed searches (components/TcgplayerSaleBlock.tsx, 2026-11-21, to 1 Dec)
  // CARD PRICES (2026-11-17, DECISIONS.md "Card prices: the most valuable cards of each set"): the card pages and lists.
  "card-ebay", // a card page: the "Check on eBay" search row, first
  "card-ebay-graded", // a card page worth US$20+: "Graded copies on eBay" (eBay's own Graded = Yes filter, 2026-12-17)
  "card-ref", // a card page: the reference price table's "link" column (TCGplayer, Card Kingdom, Cardmarket; 2026-12-25)
  "deck-prices", // the deck price checker: each card's TCGplayer link and the whole list on TCGplayer (components/tools/DeckPrices.tsx)
  "precon-cards", // a Commander deck's page: the cards inside it on TCGplayer (components/PreconCards.tsx)
  "card-compare", // /card-prices/compare: the table's TCGplayer links and the card's TCGplayer button (2027-01-02)
  "card-compare-ebay", // the same page: the card's eBay search
  "card-tcgplayer", // a card page: the TCGplayer row with its market price
  "product-chase-tcgplayer", // product page: "The cards worth pulling from <set>" (components/ChaseCards.tsx, owner 2026-12-19), TCGplayer
  "product-chase-ebay", // the same table: the card's eBay search
  "product-chase-graded", // the same table, cards worth US$20+: eBay US graded copies (Graded = Yes)
  "card-fetch", // a card page: the Fetch TCG row, Australia and New Zealand only (lib/fetchtcg.ts, owner 2026-12-17)
  "tcgplayer-hot-nudge", // the Hot 100 buy prompt (components/HotBuyNudge.tsx, 2026-11-20): Reddit landings only, 50/50, its one paid link
  "header", // the "eBay" item in the site header (desktop nav, xl and up only)
  // eBay LISTING STRIPS (components/EbayStrip.tsx): real listings imported once a day (scripts/ebay-import.ts), read
  // from our database through /api/ebay/<region>. One placement per surface, so EPN's customid report and Vercel's
  // buy_click say which surface earned. The compact CTA a strip becomes when there is nothing to list uses its strip's placement.
  "listings-home", // region home: the chase strip under the stats row
  "listings-home-sealed", // region home: the sealed strip after the first rail
  "listings-landing", // the root landing page: the eBay half of the eBay + TCGplayer banner under the hero, in the visitor's region (owner, 2026-11-03)
  "listings-product", // product page, in stock: the product's own listings below the offer table (cascade: type, sealed)
  "listings-product-soldout", // product page, sold out: the same strip directly under the sold-out callout
  "listings-set", // set page: the set's chase cards (cascade: chase), at the top
  "listings-type", // type page: the type's listings (cascade: sealed), at the top
  "listings-browse", // /[region]/sealed page 1: the strip at the top
  "listings-browse-feed", // /[region]/sealed: the one in-feed listing tile after the 12th product
  "listings-set-feed", // set page: an in-feed listing tile in the product grid
  "listings-type-feed", // type page: an in-feed listing tile in the product grid
  "listings-deals", // /[region]/deals: the sealed strip after the first products
  "listings-deals-feed", // /[region]/deals: an in-feed listing tile in the first section's grid
  "listings-packs", // /[region]/cheapest-packs: the sealed strip after the overall table
  "listings-digest", // /[region]/this-week: the sealed strip after "Releasing soon"
  "listings-guide", // a guide (/[region]/guides/<slug>): its one strip, after the first data block
  "listings-soldout-best", // product page, sold out: the callout's eBay box when it shows the product's own new listing (its price and age)
  "listings-marketplace", // product page: the Marketplaces panel's eBay row when it shows the product's own new listing (its price and age)
  "listings-offer-row", // product page: the eBay row of the price table (the product's cheapest own listing, ranked among the stores; an eBay search when it has none)
  "listings-best-price", // product page: the best-price card's eBay button, when the product's eBay listing is cheaper than every store
  "listings-best-price-alt", // product page: the best-price card's "Also on eBay" line, when a store is cheaper: the product's own new listing, its real price
  "best-price-ebay-search", // product page: the same line as an eBay search, when the product has no listing to show (the server HTML)
  "listings-store", // store directory and store page
  "listings-releases", // release calendar: the closing strip
  "listings-footer", // every content page: the slim four-tile strip above the footer
  "listings-product-mini", // product page: the small eBay + TCGplayer pair's eBay row, under the best price (owner, 2026-10-29)
  "listings-notfound", // the 404 page
  "listings-dock", // every page with the rails, narrow screens only: the phone dock's eBay half (components/AdDock.tsx, owner, 2026-11-06)
  "listings-inline", // the in-page ad block (components/InlineAds.tsx, owner 2026-11-13): its eBay tiles and links
  "gutter-ebay", // the gutter columns (components/GutterAds.tsx, owner 2026-11-25): the eBay column, left side of a 1440px+ window (heavy sites only)
  "gutter-tcg", // the gutter columns: the TCGplayer column, right side of a 1440px+ window
  "title-ebay", // eBay's tiles in the strip under a page's title (components/TitleAds.tsx, owner 2026-12-30)
  "phone-tcg-top", // the phone top strip (components/TitleAds.tsx, owner 2026-12-10: "ads … near the top … without having to scroll")
  "phone-tcg", // the phone TCGplayer strip (components/InlineAds.tsx PhoneTcgAds, owner 2026-12-08): the rails' sealed picks under 1440px
  "price-watch", // the Black Friday / Cyber Monday price watch: the eBay search beside each row and the graded chase strip
  "bf-moves", // /[region]/black-friday and /cyber-monday: "Price moves this week", each row's eBay search
  "bf-dearest", // the same pages: "Most expensive sealed in stock", each row's eBay search
  "bf-older", // the same pages: "Older sets still in stock", each row's eBay search
  "bf-graded", // the same pages: "Graded chase cards on eBay", the graded searches
  "best-basket", // /[region]/best-basket (lib/basket-server.ts, 2026-11-25): a Premium member's store-by-store plan, each line's buy link
  "bf-drops", // the Black Friday / Cyber Monday "furthest under their own price" list: each line's store buy button and its eBay search
  // The highlighted eBay button of a POPULAR product or set (lib/popular.ts HOT_SETS: 30th Celebration first): eBay's blue
  // search button inside a strip's own top line (EbayStrip `highlight`), and the compact CTA that strip becomes. One placement
  // per surface, so the owner can see which highlight earns: the region home's sealed strip, a hot set's page, a hot product's page.
  "hot-home",
  "hot-set",
  "hot-product",
  // Every other RELEASED set's page gets the same kind of button ("Shop <set> sealed on eBay", components/Ebay.tsx
  // setSealedHighlight) in its strip's top line, under its own placement so it can be told apart from the hot sets'.
  "set-sealed",
  // Amazon Australia (lib/amazon.ts): AU, NZ and SG only, a marketplace link, never a store row. Its buy_click carries one of these.
  "amazon-table", // product page, in stock: the Amazon search row pinned in the price table under eBay and TCGplayer (2026-10-29)
  "amazon-product", // product page, sold out: the Amazon row under the sold-out callout
  "amazon-type", // type page: the one "Also check Amazon AU" line under the hero
  "amazon-set", // set page: the same line
  "amazon-deals", // /[region]/deals: the same line
  "amazon-guide", // a guide: a product row's "Check price on Amazon AU" link
  "amazon-accessory", // product page: the "Protect your pulls" card-care picks under the price table (2026-12-10, lib/amazon-accessories.ts)
  "amazon-accessory-top", // product page: the same picks as a compact strip between the buy box and the price table (2026-12-16)
  "amazon-accessory-quickview", // the quick view: the same strip under the price rows (owner, 2026-12-16)
  "tcgplayer-bf-mode", // the one-day Black Friday bar under the header (lib/bf-mode.ts, owner 2026-11-27)
  "tcgplayer-sale-popup", // TCGplayer's sale card, once a visit while its sale runs (components/TcgSalePopup.tsx, owner 2026-11-27)
  "boxing-tcg", // the Boxing Day deals block (components/BoxingDayDeals.tsx, owner 2026-12-25): its TCGplayer tiles
  "boxing-tcg-single",
  "boxing-ebay", // the same block: its eBay tiles
  "store-offer-bar", // a partner store's dated sale in its own market (components/StoreOfferBar.tsx, lib/store-offers.ts, owner 2026-12-25)
  "tcgplayer-offer-bar", // the offer calendar bar's TCGplayer link, after the sale (components/BfModeBar.tsx, lib/offer-calendar.ts, owner 2026-11-28)
  "tcgplayer-xmas-giftcard", // the gift guide's "Too late to post?" TCGplayer gift card link, US and CA, 1-24 Dec (content/guides/xmas-order-by.tsx, owner 2026-12-14)
  "tcgplayer-gift-popup", // the Christmas gift ideas in the TCGplayer card (components/TcgSalePopup.tsx, owner 2026-12-01)
  "product-tcg-also", // the test kit's r1 (lib/xp.ts, 5-19 Dec 2026): "Also on TCGplayer" under the best-price card
  "tile-tcg", // the test kit's tt1 (lib/xp.ts, 18 Dec 2026 - 1 Jan 2027): "or TCGplayer US$…" under a product tile's View deals button
  // The sealed case above a box's price rows, on its page and in its quick view (components/CaseBuy.tsx, owner 2026-12-31).
  "item-case-ebay",
  "item-case-tcg",
  "quickview-case-ebay",
  "quickview-case-tcg",
  // Cases with buy buttons at the top of a cases page and of a set page's products (CaseShelf, the same day).
  "cases-case-ebay",
  "cases-case-tcg",
  "set-case-ebay",
  "set-case-tcg",
  "quiet-nav", // the test kit's q1 (lib/xp.ts, 15-29 Dec 2026): the product page's jump links end with a quiet "On TCGplayer ↗" chip (Ad)
  "quiet-facts", // q1: Quick facts' last line, "Also listed on TCGplayer and eBay" (plain text links, Ad)
  "quiet-about", // q1: the About text's last sentence, "You can also check it on TCGplayer or browse eBay listings" (Ad)
  "product-sold", // "See recent eBay sales" under the product page's price history: eBay's own sold listings (owner, 2026-12-07)
  "goes-with", // gw1 (lib/xp.ts, owner 2026-12-21): "Goes with this" under the price table, this set's case, box or bundle on TCGplayer
  "guide-box", // gb1 (lib/xp.ts, owner 2026-12-21): "Open the set" on a set guide, the set's case then box on TCGplayer
  // The home pages' ads right under the hero and inside it (components/HomeAds.tsx, owner 2026-12-28).
  "home-browse-tcg",
  "home-browse-tcg-single",
  "home-browse-ebay",
  "home-hero-tcg",
  "home-hero-tcg-single",
  "home-hero-ebay",
  "welcome-tcg", // nv1 (lib/welcome-tcg.ts, owner 2027-01-01): the new-visitor pop-up's "Shop on TCGplayer" button and its three products
  "looked-tcg", // the "last looked at" bar (lib/last-looked.ts, owner 2027-01-01): TCGplayer's button, and the cheaper finds' TCGplayer links
  "looked-ebay", // the same bar's eBay button when it is a search; a held listing keeps the import's own tag
  "ebay-bubble", // the deals bubble's eBay half (owner, 2026-12-21: 50/50 eBay and TCGplayer; lib/deals-bubble.ts bubbleStore)
  "tcgplayer-bubble", // pb1 (lib/deals-bubble.ts, owner 2026-12-19): the phone deals bubble's sheet, tested against the takeover
  "tcgplayer-takeover", // the takeover test's TCGplayer arm (lib/ebay-takeover.ts TAKEOVER_NETWORK, version 4, owner 2026-12-15)
  "ebay-takeover", // the full-screen eBay takeover test, every visitor once a visit (lib/ebay-takeover.ts, 11-25 Dec 2026, owner 2026-12-11)
  "ebay-sale-popup", // the eBay arm of the pop-up advertiser test (lib/popup-ab.ts, 3-10 Dec 2026, owner 2026-12-03)
  // SINGLES IN THE ADS (owner, 2026-12-19; lib/ad-singles.ts): a single card's tile in a TCGplayer ad reads apart from the sealed
  // tiles beside it, so its earnings are attributable. Each is the "-single" twin of the surface's own placement (tilePlacement).
  "gutter-tcg-single",
  "phone-tcg-top-single",
  "phone-tcg-single",
  "tcgplayer-strip-inline-single",
  "tcgplayer-strip-dock-single",
  "tcgplayer-strip-quickview-single",
  "tcgplayer-takeover-single",
  "tcgplayer-bubble-single",
] as const;
export type Placement = (typeof PLACEMENTS)[number];

/** A tile's placement: the surface's own for a sealed product, its "-single" twin for a single card (lib/ad-singles.ts). */
export function tilePlacement(placement: Placement, tile: { kind?: string } | null | undefined): Placement {
  if (tile?.kind !== "single") return placement;
  const twin = `${placement}-single`;
  return (PLACEMENTS as readonly string[]).includes(twin) ? (twin as Placement) : placement;
}

// Both networks give us one free-text field per click, and it is the only way
// to learn WHERE revenue comes from. Format: mtg-<region>-<placement>, e.g.
// `mtg-au-product-marketplace`. Sanitised hard (from Rift Compare): EPN silently
// drops a click whose customid holds anything outside a conservative set, and a
// dropped click looks exactly like no revenue. 60 chars is well inside both
// EPN's and Impact's limits.
const SUBID_MAX = 60;
export function affiliateSubId(...parts: (string | null | undefined)[]): string {
  const s = parts
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
  return s.slice(0, SUBID_MAX).replace(/-$/, "") || "mtg";
}

function subId(region: Region, placement: Placement): string {
  return affiliateSubId("mtg", region, placement);
}

// A product or set name as a search query. Product names are store titles, so
// they can carry store notes that match nothing on eBay (which requires every
// word) or TCGplayer ("…Sylveon ex Box - LIMIT 1 PER CUSTOMER - LOCAL PICKUP
// ONLY" finds 0 results there; "30th Celebration Sylveon ex Box" finds it).
// Out: accents (the listings mostly say "Pokemon"), purchase limits, pickup
// and pre-order notes, bracketed store SKU codes ("[MCAP - 000]", "(SBC)",
// "[30C]"), brackets, stray dashes, and a leading "-" or quotes, which eBay
// reads as "exclude this word" or a phrase ("Yokohama Deck -Pikachu").
export function searchTerms(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(?:limit|max)\s*(?:of\s*)?\d+(?:\s*(?:per|\/)\s*(?:customer|household|order|person))?\b/gi, " ")
    .replace(/\b(?:one|\d+)\s*(?:per|\/)\s*(?:customer|household|order|person)\b/gi, " ")
    .replace(/\blocal\s*pick\s*-?\s*up(?:\s*only)?\b|\bin[-\s]?store\s*(?:pick\s*-?\s*up\s*)?only\b/gi, " ")
    .replace(/\bpre[-\s]?orders?\b|\bpre-?prder\b|\bpresale\b|\binvite\s*only\b/gi, " ")
    // Store-listing noise that matches nothing on eBay (which requires every word).
    .replace(/\bcollection\s+only\b|\bon\s+sale\b|\b(?:random|assorted)(?:\s+(?:style|design|colou?r|artwork))?\b|\bpack\s+lineup\s+in\s+description\b|\bmiscellaneous\s+cards?\s*&\s*products?\b|\b\d+%\s*vat\b|\bvat\b|\bsale\b/gi, " ")
    // A code has a letter in it: "(2025)", "(151)" and "(24)" are part of the name.
    .replace(/[[(]\s*(?!\d+\s*[\])])[A-Z0-9]{2,6}(?:\s*-\s*\d+)?\s*[\])]/g, " ")
    .replace(/[[\]|()"“”]/g, " ")
    .replace(/(^|\s)[-–—:]+(?=\s|$)/g, " ")
    .replace(/(^|\s)-+(?=\S)/g, "$1")
    .replace(/(\S)-+(?=\s|$)/g, "$1") // a dangling "ONLY-" from a removed note
    .replace(/\s+/g, " ")
    .trim();
}

// ─── eBay (EPN search links) ───────────────────────────────────────────────────

// EPN campaign id (public — it appears in every tagged URL). One campaign for every
// Compare site, hard-coded (owner, 2026-10-30): no variable overrides it; the
// customid prefix tells the sites apart in EPN's reports.
export const EBAY_CAMPAIGN_ID = "5339155912";

// EPN rotation ids per eBay site (mkrid) and the site id. SG and NZ have no EPN
// program of their own: NZ buyers use eBay Australia, SG buyers eBay US.
const EPN: Record<string, { mkrid: string; siteid: string }> = {
  "www.ebay.com.au": { mkrid: "705-53470-19255-0", siteid: "15" },
  "www.ebay.com": { mkrid: "711-53200-19255-0", siteid: "0" },
  "www.ebay.co.uk": { mkrid: "710-53481-19255-0", siteid: "3" },
  "www.ebay.ca": { mkrid: "706-53473-19255-0", siteid: "2" },
  "www.ebay.de": { mkrid: "707-53477-19255-0", siteid: "77" },
};
const EBAY_FOR_REGION: Record<Region, string> = {
  au: "www.ebay.com.au",
  nz: "www.ebay.com.au",
  us: "www.ebay.com",
  uk: "www.ebay.co.uk",
  ca: "www.ebay.ca",
  eu: "www.ebay.de",
  sg: "www.ebay.com",
};

const MTG_WORD = /\bmtg\b|\bmagic\b/i;

/**
 * An EPN-tagged eBay Buy It Now search for Magic: The Gathering sealed product, on the
 * region's eBay site. `name` is a product, set or type name, or "" for any.
 */
export function ebaySearchUrl(name: string, region: Region, placement: Placement): string {
  const terms = searchTerms(name);
  return epnSearch(MTG_WORD.test(terms) ? `${terms} sealed` : `MTG ${terms} sealed`.replace(/\s+/g, " "), region, placement);
}

/**
 * The same tagged Buy It Now search for a single CARD (the chase-card tiles): "MTG
 * <query>", with no "sealed" in it. `query` is a card name, set and number.
 */
export function ebayCardSearchUrl(query: string, region: Region, placement: Placement): string {
  const terms = searchTerms(query);
  return epnSearch(MTG_WORD.test(terms) ? terms : `MTG ${terms}`, region, placement);
}

/**
 * The tagged search of eBay's own SOLD listings for a product (owner, 2026-12-07: "what do people really want"): a collector or a
 * reseller looking at a price history wants what the thing actually sold for, and eBay's completed listings are the public record of
 * it. The same search as ebaySearchUrl, on eBay's "Sold items" filter instead of Buy It Now. We claim no price: the link names what
 * it opens ("See recent eBay sales") and eBay shows its own figures.
 */
export function ebaySoldUrl(name: string, region: Region, placement: Placement): string {
  const terms = searchTerms(name);
  return epnSearch(MTG_WORD.test(terms) ? `${terms} sealed` : `MTG ${terms} sealed`.replace(/\s+/g, " "), region, placement, true);
}

/**
 * "Graded copies on eBay" (2026-12-17, eBay/TCGplayer earnings review): the card's search in eBay US's CCG Individual Cards category
 * (183454) with eBay's own "Graded = Yes" filter, Buy It Now. The biggest eBay commissions we earn are slabs and high-value singles
 * (Gaea's Cradle CGC 9, A$69), bought untagged after a visit. We claim no price: eBay shows its own. US only (the category id is eBay US's).
 */
export function ebayGradedCardUrl(query: string, placement: Placement): string {
  const u = new URL(ebayCardSearchUrl(query, "us", placement));
  u.searchParams.set("_sacat", "183454");
  u.searchParams.set("Graded", "Yes");
  return u.toString();
}

function epnSearch(q: string, region: Region, placement: Placement, sold = false): string {
  const host = EBAY_FOR_REGION[region];
  const epn = EPN[host];
  const u = new URL(`https://${host}/sch/i.html`);
  u.searchParams.set("_nkw", q.replace(/\s+/g, " ").trim());
  if (sold) {
    u.searchParams.set("LH_Sold", "1"); // eBay's "Sold items" filter…
    u.searchParams.set("LH_Complete", "1"); // …which eBay only applies together with "Completed items"
  } else u.searchParams.set("LH_BIN", "1"); // Buy It Now: a price you can actually pay
  u.searchParams.set("mkevt", "1"); // required: marks the click as a tracked EPN event
  u.searchParams.set("mkcid", "1");
  u.searchParams.set("mkrid", epn.mkrid);
  u.searchParams.set("siteid", epn.siteid);
  u.searchParams.set("campid", EBAY_CAMPAIGN_ID);
  u.searchParams.set("toolid", "10001");
  u.searchParams.set("customid", subId(region, placement));
  return u.toString();
}

/**
 * The one-line disclosure that sits beside every group of affiliate links (the
 * FTC wants it next to the links, not only in the footer). Pure, so the eBay
 * units and the Marketplaces panel share it without importing each other.
 */
export const AFFILIATE_NOTE = "Affiliate links — we may earn a commission, at no cost to you.";
/** …and the shorter form for a single small link (a sold-out card's), which has no room for the full line. */
export const AFFILIATE_NOTE_SHORT = "Affiliate link — we may earn a commission.";

/**
 * EPN-tag a plain eBay item (or search) URL: the same parameter set as ebaySearchUrl, so
 * a listing link is tracked exactly like a search link. Used for the Browse API's
 * `itemWebUrl` when `itemAffiliateWebUrl` is missing. https and an eBay host only;
 * anything else is null. `customid` is the sub-id string (already sanitised by the caller
 * through affiliateSubId).
 */
export function epnTagUrl(url: string, region: Region, customid: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || !isEbayHost(u.hostname) || url.length > 2048) return null;
  const epn = EPN[u.hostname.toLowerCase()] ?? EPN[EBAY_FOR_REGION[region]];
  u.searchParams.set("mkevt", "1");
  u.searchParams.set("mkcid", "1");
  u.searchParams.set("mkrid", epn.mkrid);
  u.searchParams.set("siteid", epn.siteid);
  u.searchParams.set("campid", EBAY_CAMPAIGN_ID);
  u.searchParams.set("toolid", "10001");
  u.searchParams.set("customid", customid);
  return u.toString();
}

/**
 * Is this the URL of ONE eBay item page, and nothing else (not a sign-in page, not a port, not a doubled campaign id)?
 * `/itm/<id>` or `/itm/<title-slug>/<id>`, https, no credentials, no port, exactly one campid (EPN could read either of two).
 */
export function isItemListingUrl(u: URL): boolean {
  return (
    u.protocol === "https:" &&
    !u.username &&
    !u.password &&
    !u.port &&
    isEbayHost(u.hostname) &&
    /^\/itm\/(?:[A-Za-z0-9%._~-]{1,120}\/)?\d{1,15}\/?$/.test(u.pathname) &&
    u.searchParams.getAll("campid").length <= 1 &&
    u.searchParams.getAll("customid").length <= 1
  );
}

/** An EPN campaign id is a number (ten digits today): anything else is not a campaign. */
export const isCampaignId = (v: string | null): v is string => !!v && /^\d{5,20}$/.test(v);

/**
 * The link of a LISTING tile. Takes the url the API route returned and never trusts it: https, an eBay host, ONE item page,
 * and a campaign id present (any numeric `campid`: the importer enforced the owner's own id when it stored the row, so the
 * browser does not depend on NEXT_PUBLIC_EBAY_CAMPAIGN_ID matching the importer's), or it is null (the tile is dropped).
 * Returns the url EXACTLY as stored: eBay's spec says to use `itemAffiliateWebUrl` as it was returned, so nothing here (no
 * customid, no re-serialisation) touches it. EPN's custom id for a listing is set per feed when the importer asks eBay for it
 * (the affiliateReferenceId header, ebay-context.ts feedReference); the surface lives in the buy_click event.
 */
export function listingHref(url: string): string | null {
  // eslint-disable-next-line no-control-regex
  if (typeof url !== "string" || url.length > 2048 || /[\s\u0000-\u001f\u007f]/.test(url)) return null; // the URL parser would silently drop tabs and newlines: refuse them instead
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!isItemListingUrl(u) || !isCampaignId(u.searchParams.get("campid"))) return null;
  return url;
}

/** The eBay site a region's links actually land on: "ebay.com.au" (also for NZ), "ebay.com" (also for SG). */
export function ebayLabel(region: Region): string {
  return EBAY_FOR_REGION[region].replace(/^www\./, "");
}

// ─── Optional official EPN banner creative (NOT RENDERED any more) ─────────────
// The text banners that showed it were replaced by the listing strips (components/EbayStrip.tsx); nothing renders
// this creative now. The parser and its tests stay for a future use; the env variables do nothing.
// The owner can paste an image and tracking link copied from EPN Campaign
// Manager into NEXT_PUBLIC_EBAY_BANNER_IMAGE / _HREF (optionally _WIDTH, _HEIGHT,
// _ALT). Both set and valid → the "hero" and "footer" banners show that image
// instead of the native banner. Anything else is ignored, never half-applied:
// the page must not break, or link somewhere odd, because of a typo in an env var.

export interface EbayBannerCreative {
  image: string;
  href: string;
  width: number;
  height: number;
  alt: string;
}

const BANNER_DEFAULT = { width: 728, height: 90, alt: "Shop Magic: The Gathering sealed on eBay (advertisement)" };

function httpsUrl(raw: string | undefined): URL | null {
  const v = (raw ?? "").trim();
  if (!v || v.length > 2048) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password) return null;
    return u;
  } catch {
    return null;
  }
}

/** ebay.<tld> (com, com.au, co.uk, ca, de…), its subdomains (rover.ebay.com), or the ebay.us short-link host. */
export function isEbayHost(host: string): boolean {
  return /(^|\.)ebay\.(?:com|com\.au|co\.uk|ca|de|fr|it|es|ie|nl|at|ch|com\.sg|us)$/i.test(host);
}

function dimension(raw: string | undefined, fallback: number, min: number, max: number): number | null {
  const v = (raw ?? "").trim();
  if (!v) return fallback;
  if (!/^\d{1,4}$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
}

/** Where EPN's own creatives are served from: eBay's hosts, ebayimg.com and ebaystatic.com. Nothing else is loaded as an ad image. */
export function isEbayImageHost(host: string): boolean {
  return isEbayHost(host) || /(^|\.)(?:ebayimg|ebaystatic)\.com$/i.test(host);
}

export function parseEbayBanner(env: { image?: string; href?: string; width?: string; height?: string; alt?: string }): EbayBannerCreative | null {
  const image = httpsUrl(env.image);
  const href = httpsUrl(env.href);
  if (!image || !href || !isEbayHost(href.hostname) || !isEbayImageHost(image.hostname)) return null;
  // A tracking link carries our campaign id; one without it, or with another's, earns nothing for us.
  // (ebay.us short links hide the campaign in the redirect, so they are taken as pasted.)
  if (!/(^|\.)ebay\.us$/i.test(href.hostname) && href.searchParams.get("campid") !== EBAY_CAMPAIGN_ID) return null;
  const width = dimension(env.width, BANNER_DEFAULT.width, 100, 1200);
  const height = dimension(env.height, BANNER_DEFAULT.height, 30, 700);
  if (width == null || height == null) return null;
  const alt = (env.alt ?? "").replace(/\s+/g, " ").trim().slice(0, 140) || BANNER_DEFAULT.alt;
  return { image: image.toString(), href: href.toString(), width, height, alt };
}

/**
 * The creative's link for a region and placement: the pasted tracking link with
 * our customid (mtg-<region>-<placement>) filled in when it has none, so EPN's
 * report can tell the hero from the banner above the footer. Short links
 * (ebay.us) are left as pasted; a customid that is not ours (mtg-…) is replaced.
 */
export function creativeHref(href: string, region: Region, placement: Placement): string {
  const u = new URL(href);
  if (!u.searchParams.has("campid")) return href;
  // Our customid always (owner, 2026-10-26: every eBay link's tag starts with "mtg"): a pasted link that carries another site's
  // ("dex-…") or none gets mtg-<region>-<placement>; one already ours is kept as pasted.
  if (/^mtg(?:-|$)/.test(u.searchParams.get("customid") ?? "")) return href;
  u.searchParams.set("customid", subId(region, placement));
  return u.toString();
}

/** The retailer label of a creative's click: the host the link really goes to, which is not always the region's eBay site. */
export function creativeRetailer(href: string): string {
  return `eBay (${new URL(href).hostname.replace(/^www\./, "")})`;
}

// Literal property reads: Next inlines NEXT_PUBLIC_* at build only for these.
export const EBAY_BANNER: EbayBannerCreative | null = parseEbayBanner({
  image: process.env.NEXT_PUBLIC_EBAY_BANNER_IMAGE,
  href: process.env.NEXT_PUBLIC_EBAY_BANNER_HREF,
  width: process.env.NEXT_PUBLIC_EBAY_BANNER_WIDTH,
  height: process.env.NEXT_PUBLIC_EBAY_BANNER_HEIGHT,
  alt: process.env.NEXT_PUBLIC_EBAY_BANNER_ALT,
});

// ─── TCGplayer (Impact deep links) ─────────────────────────────────────────────

// TCGplayer's affiliate program runs through Impact (approved; the same account
// as Rift Compare). Public: it appears in every wrapped URL. `||` so an empty env
// var falls back to the approved link instead of un-monetising every click.
export const TCGPLAYER_IMPACT_LINK = process.env.NEXT_PUBLIC_TCGPLAYER_IMPACT_LINK || "https://partner.tcgplayer.com/c/7385758/1780961/21018";

// Impact's site-ownership tokens for this account's promotional properties. The
// first is the one every CompareEmpire site renders; the second is the token
// Impact issued for mtgcompare.app. Both are rendered, so neither verification lapses while Impact
// re-checks a property for its token. Rendered by app/layout.tsx.
export const IMPACT_SITE_VERIFICATIONS: readonly string[] = [
  "ebb0400c-dec0-45ae-a56e-e7bb1596e965",
  "a11ca5e9-2699-42c9-bf8d-09074aae9cec", // MTG Compare's own Impact property (the old singles site rendered it)
];

// TCGPLAYER.key in stores.ts. Not imported from there: stores.ts pulls in the
// whole store registry, and this module ships to the browser.
export const TCGPLAYER_KEY = "tcgplayer";

function impactHost(): string | null {
  try {
    return new URL(TCGPLAYER_IMPACT_LINK).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Wrap a tcgplayer.com URL in the Impact deep link. Anything else comes back
 * untouched: another host (including look-alikes such as tcgplayer.com.evil.com),
 * a non-https URL, a relative one, or a link that is already wrapped.
 */
export function tcgplayerAffiliateUrl(url: string, region: Region, placement: Placement): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  const host = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || !/(?:^|\.)tcgplayer\.com$/.test(host)) return url;
  if (host === impactHost()) return url; // partner.tcgplayer.com: already wrapped
  // Straight to the Impact deep link (owner, 2026-12-08: "focus on increasing conversion for real human traffic", "lets not worry
  // about bots for now"): one hop fewer for every buyer. /out/tcgplayer stays for links on cached pages. DECISIONS.md, 2026-12-08.
  return impactUrl(url, subId(region, placement));
}

/** Our own redirect to TCGplayer through Impact (src/app/out/tcgplayer/route.ts). */
export const OUT_TCGPLAYER_PATH = "/out/tcgplayer";

/** The Impact deep link to a tcgplayer.com URL: what /out/tcgplayer sends a person to. */
export function impactUrl(plainTcgplayerUrl: string, sharedId: string): string {
  return `${TCGPLAYER_IMPACT_LINK}?u=${encodeURIComponent(plainTcgplayerUrl)}&sharedid=${encodeURIComponent(sharedId)}`;
}

/**
 * A TCGplayer search for Magic sealed product, wrapped. For when we have no
 * matched TCGplayer product: `name` is the product, set or type name ("" = all
 * Magic sealed). TCGplayer is a US marketplace whatever the region.
 */
export function tcgplayerSearchUrl(name: string, region: Region, placement: Placement): string {
  const u = new URL("https://www.tcgplayer.com/search/magic/product");
  u.searchParams.set("productLineName", "magic");
  // The product line already says Magic; the words only narrow the match.
  const q = searchTerms(name).replace(/\b(?:mtg|magic(?:\s*:?\s*the\s+gathering)?)\b/gi, " ").replace(/\s+/g, " ").trim();
  if (q) u.searchParams.set("q", q);
  u.searchParams.set("view", "grid");
  u.searchParams.set("ProductTypeName", "Sealed Products");
  return tcgplayerAffiliateUrl(u.toString(), region, placement);
}

// ─── One answer for every offer link ───────────────────────────────────────────

/** rel for paid links. A visible disclosure sits next to each group of them. */
export const REL_SPONSORED = "sponsored nofollow noopener noreferrer";
/** rel for plain store links: we don't vouch for them, and don't pass PageRank. */
export const REL_STORE = "nofollow noopener";

export interface OutboundHref {
  href: string;
  rel: string;
  /** True when the link earns us a commission (the UI discloses it). */
  sponsored: boolean;
}

/**
 * The link for an Offer row: TCGplayer's is wrapped and sponsored; a store's is
 * its own URL, untouched, unless the store accepted us on Awin (then its tracked deep
 * link). `sponsored` is true only if the URL really was wrapped.
 */
export function offerLink(store: string, url: string, region: Region, placement: Placement): OutboundHref {
  if (store === TCGPLAYER_KEY) {
    const href = tcgplayerAffiliateUrl(url, region, placement);
    if (href !== url) return { href, rel: REL_SPONSORED, sponsored: true };
  }
  // A store that accepted us on Awin (src/lib/awin.ts): the same page through its tracked deep link.
  const awin = awinUrl(url, clickref("mtg", region, placement));
  if (awin) return { href: awin, rel: REL_SPONSORED, sponsored: true };
  // The store's own product page, untouched (mobile test report, 2026-12-02, BUG-01): "View deal" opened the store's
  // checkout with the item already in the cart, which reads as unsafe on a store the visitor has never heard of. The
  // straight-to-checkout rewrite (lib/checkout-link.ts shopifyCartUrl, owner 2026-11-06) is no longer applied here; the
  // variant the import recorded stays on the URL, so the link still lands on the product page with the priced variant
  // picked. A URL that is genuinely a checkout/cart URL is labelled "Go to checkout" where it is drawn instead
  // (components/OfferRows.tsx, BestPriceCard.tsx, StickyBuyBar.tsx).
  return { href: url, rel: REL_STORE, sponsored: false };
}

// ─── Click-event labels ────────────────────────────────────────────────────────
// The `retailer` property of buy_click (components/OutboundLink.tsx). Readable in
// Vercel's Events view as they stand: "Pokebox (AU)", "TCGplayer", "eBay (ebay.com.au)".

export const TCGPLAYER_RETAILER = "TCGplayer";

export function storeRetailer(storeName: string, market: string): string {
  return `${storeName} (${market})`;
}

export function offerRetailer(store: string, storeName: string, market: string): string {
  return store === TCGPLAYER_KEY ? TCGPLAYER_RETAILER : storeRetailer(storeName, market);
}

/** Names the site the click actually lands on, so NZ reads "eBay (ebay.com.au)". */
export function ebayRetailer(region: Region): string {
  return `eBay (${ebayLabel(region)})`;
}

/** "eBay (<host of this link>)": a listing's click is reported under the host the link really goes to, whatever eBay's URL said. */
export function ebayRetailerForHref(href: string, region: Region): string {
  try {
    return `eBay (${new URL(href).hostname.toLowerCase().replace(/^www\./, "")})`;
  } catch {
    return ebayRetailer(region);
  }
}

export function regionName(region: Region): string {
  return REGIONS[region].name;
}

// Fetch TCG's referral programme (owner, 2026-12-14; Dhanish Semar's written terms): one code for every site of ours, BCOMPARE,
// on the end of any Fetch page (`?invitedBy=BCOMPARE`). 50% of Fetch's fees on each new customer who signs up through it, for 6
// months, capped at $250 a person; the portal counts sign-ups by code only, so the site and placement ride along in utm_source /
// utm_campaign, and our click events (retailer "fetchtcg") split the clicks by site. Card pages only (lib/fetchtcg.ts).
export const FETCH_INVITE_CODE = "BCOMPARE";
export const FETCH_RETAILER = "fetchtcg";

/** A Fetch TCG page with our referral code and this site's own tag. */
export function fetchAffiliateUrl(url: string, sub?: string): string {
  try {
    const u = new URL(url);
    if (u.hostname !== "www.fetchtcg.com" && u.hostname !== "fetchtcg.com") return url;
    u.searchParams.set("invitedBy", FETCH_INVITE_CODE);
    u.searchParams.set("utm_source", "mtgcompare.app");
    u.searchParams.set("utm_medium", "referral");
    if (sub) u.searchParams.set("utm_campaign", sub);
    return u.toString();
  } catch {
    return url;
  }
}
