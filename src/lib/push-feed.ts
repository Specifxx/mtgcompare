// What the push service reads twice a day (/push-feed.json): US restocks and the sets with open US pre-orders. Both are the pages' own
// lists (stock-data.ts backInStockData, preorder-guides.ts openPreorderGuides), so a notification never names what its page does not show.
import { openPreorderGuides } from "./preorder-guides";
import { backInStockData } from "./stock-data";

export interface PushFeed {
  v: 1;
  site: "mtg";
  generatedAt: string;
  msrp: [];
  restock: { id: string; n: string; u: string; p: number }[];
  preorders: { id: string; n: string; u: string; d: string }[];
}

export async function buildPushFeed(now = new Date()): Promise<PushFeed> {
  const { items } = await backInStockData("US");
  return {
    v: 1,
    site: "mtg",
    generatedAt: now.toISOString(),
    msrp: [],
    restock: items.flatMap(({ card }) => (card.lowestPriceCents ? [{ id: card.slug, n: card.name, u: `/us/p/${card.slug}`, p: card.lowestPriceCents }] : [])),
    preorders: openPreorderGuides(now.toISOString().slice(0, 10), "us").map(({ set }) => ({ id: set.code, n: set.name, u: `/us/preorders/${set.slug}`, d: set.releaseDate })),
  };
}
