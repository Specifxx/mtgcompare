// The store registry: every store MTG Compare reads, with the collections that
// hold its Pokémon sealed stock. Lives in src/data/stores.json so the probe
// (scripts/probe-stores.ts) can regenerate it and a human can edit it.
//
// A store is only listed after the probe has read it live and found Pokémon
// sealed product priced in the market's own currency. See README.md, "Adding a
// store".
import raw from "@/data/stores.json";
import { regionFromCountry, regionOfMarket, type Market } from "./regions";
import { isBlockedStore } from "./blocked-stores";

export interface StoreConfig {
  key: string; // stable URL key: /<region>/stores/<key>
  name: string;
  base: string; // https origin, no trailing slash
  market: Market;
  platform: "shopify" | "woocommerce" | "bigcommerce" | "shopware" | "googlefeed" | "tcgplayer";
  // "googlefeed" only: the https URL of the Google Shopping XML feed the shop sent us (lib/google-shopping-feed.ts). Its
  // collections are ["*"]: the whole feed, read strictly (a title must say Magic). Added by hand, never by the probe.
  feed?: string;
  // The shop's home country (ISO), from its /meta.json: what the pages show. feedCountry() below turns it into Shopify's
  // ?country=, so a Markets-enabled store prices in its market's currency (see shopifyMeta in feeds.ts).
  country: string;
  // Shopify collection handles / WooCommerce category slugs / BigCommerce and
  // Shopware category paths ("/sealed-product/magic-the-gathering-sealed/") to read, best first.
  // "*" (WHOLE_CATALOGUE in feeds.ts) reads the store's whole /products.json.
  // Non-Pokémon collections (e.g. "pre-orders") are read strictly: a title
  // there must say "Pokémon" outright.
  collections: string[];
}

// The independent stores: what every "N stores" claim, the store directory and
// the sitemap count. Marketplaces are not stores and are never in this list.
// A banned store (lib/blocked-stores.ts) is dropped even if it reappears in stores.json.
export const STORES: StoreConfig[] = (raw as StoreConfig[]).filter((s) => !isBlockedStore(s.key, s.name, s.base)).sort((a, b) => a.name.localeCompare(b.name));

/**
 * The country a Shopify store's feed is asked for (?country=): its home, unless that home is outside its market's currency. A
 * Markets-enabled store answers in the money of the country it is asked for, and its /meta.json still says EUR: asked for Poland,
 * Card Horizon's prices came back in złoty, and Card Collective's in Danish crowns (2026-12-22). Both post to Germany, which pays in
 * euros.
 */
export function feedCountry(store: Pick<StoreConfig, "market" | "country">): string {
  return store.market === "EU" && regionFromCountry(store.country) !== "eu" ? "DE" : store.country;
}

// TCGplayer: a US marketplace read through its public search API
// (src/lib/tcgplayer.ts). Its offers live in the US market alongside the
// stores' and rank on the same terms (price, then stock); its links are
// affiliate-tagged at render time (src/lib/affiliate.ts).
export const TCGPLAYER: StoreConfig = {
  key: "tcgplayer",
  name: "TCGplayer",
  base: "https://www.tcgplayer.com",
  market: "US",
  platform: "tcgplayer",
  country: "US",
  collections: [],
};

/** Everything the importer reads: the stores, then the marketplaces. */
export const SOURCES: StoreConfig[] = [...STORES, TCGPLAYER];
export const STORE_BY_KEY = new Map(SOURCES.map((s) => [s.key, s]));

export function isMarketplace(s: Pick<StoreConfig, "platform">): boolean {
  return s.platform === "tcgplayer";
}

export function storesInMarket(market: string): StoreConfig[] {
  return STORES.filter((s) => s.market === market);
}

/** The currency a store charges in: its market's. The probe verified it; the importer re-checks it. */
export function storeCurrency(s: StoreConfig): string {
  return regionOfMarket(s.market)!.currency;
}

export function storeHost(s: StoreConfig): string {
  return s.base.replace(/^https?:\/\/(www\.)?/, "");
}
