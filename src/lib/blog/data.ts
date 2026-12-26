// What a blog post's live blocks show: capped reads of the current listings in every market (src/content/live.ts), once per
// render (the page is force-dynamic and kept by the CDN for a day). Nothing here is history.
import {
  boxesIn,
  familyIn,
  lastCheckedAnywhere,
  marketCounts,
  namedAcross,
  topStores,
  type MarketCard,
  type MarketCount,
  type StoreRow,
} from "@/content/live";
import { FRA_WORDS } from "@/content/set-reveals";
import { STAR_TREK_WORDS } from "@/content/star-trek";
import { readSets, readTop, type CardLite } from "@/lib/cards";
import { REGION_LIST, type Market } from "@/lib/regions";
import type { PostSlug } from "./index";

export interface PostData {
  today: string;
  checked: string | null;
  /** Booster boxes in stock, per market (cheapest or dearest first, as the post reads them). */
  boxes: MarketCard[];
  /** Products named for the post's release (Star Trek), every market. */
  named: MarketCard[];
  counts: MarketCount[];
  stores: Partial<Record<Market, StoreRow[]>>;
  /** The post's set's dearest cards at TCGplayer's market price (data/cards, lib/cards.ts), and when those prices were read. */
  cards: CardLite[];
  cardsAt: string | null;
}

export const emptyPostData = (
  today: string,
  checked: string | null = null,
): PostData => ({
  today,
  checked,
  boxes: [],
  named: [],
  counts: [],
  stores: {},
  cards: [],
  cardsAt: null,
});

/** The dearest cards of a sealed set, by its code. */
const dearestCards = (code: string): Pick<PostData, "cards" | "cardsAt"> => ({
  cards: readTop().bySealed[code] ?? [],
  cardsAt: readSets().generatedAt || null,
});

const perMarket = async (
  f: (m: Market) => Promise<{ name: string }[]>,
): Promise<MarketCard[]> =>
  (
    await Promise.all(
      REGION_LIST.map(async (r) =>
        (await f(r.market)).map((p) => ({
          ...(p as MarketCard),
          market: r.market,
        })),
      ),
    )
  ).flat();

export async function loadPostData(
  slug: PostSlug,
  now: Date = new Date(),
): Promise<PostData> {
  const today = now.toISOString().slice(0, 10);
  const checked = lastCheckedAnywhere();
  const d = emptyPostData(today);
  switch (slug) {
    case "cheapest-magic-booster-boxes":
      d.boxes = await perMarket((m) => boxesIn(m, 8, "asc", today));
      break;
    case "magic-booster-box-prices":
      d.boxes = await perMarket((m) => boxesIn(m, 8, "desc", today));
      break;
    case "universes-beyond-took-over-magic-sealed":
      [d.boxes, d.named] = await Promise.all([perMarket((m) => boxesIn(m, 6, "desc", today)), namedAcross(STAR_TREK_WORDS, 40)]);
      break;
    case "are-magic-cards-cheaper-abroad":
      d.boxes = await perMarket(async (m) => [
        ...(await familyIn(m, "play-box", 30, "asc", today)),
        ...(await familyIn(m, "collector-box", 30, "asc", today)),
      ]);
      break;
    case "where-to-buy-magic-cards": {
      const [counts, boxes, stores] = await Promise.all([
        marketCounts(),
        perMarket((m) => familyIn(m, "play-box", 1, "asc", today)),
        Promise.all(
          REGION_LIST.map(
            async (r) => [r.market, await topStores(r.market, 5)] as const,
          ),
        ),
      ]);
      d.counts = counts;
      d.boxes = boxes;
      d.stores = Object.fromEntries(stores);
      break;
    }
    case "reality-fracture-chase-cards":
      Object.assign(d, dearestCards("fra"));
      d.named = await namedAcross(FRA_WORDS, 40);
      break;
    case "reality-fracture-collector-booster-products":
      d.named = await namedAcross(FRA_WORDS, 40);
      break;
    case "star-trek-mtg-chase-cards":
      Object.assign(d, dearestCards("trk"));
      d.named = await namedAcross(STAR_TREK_WORDS, 40);
      break;
    default:
      d.named = await namedAcross(STAR_TREK_WORDS, 40);
  }
  return { ...d, checked: await checked };
}
