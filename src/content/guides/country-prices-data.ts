// The by-country page's one loader: every market's Play and Collector Booster boxes in stock (one read per market and family,
// live.ts: sets that are out), and "prices checked".
import { REGION_LIST } from "@/lib/regions";
import { familyIn, lastCheckedAnywhere } from "../live";
import { COUNTRY_FAMILIES, shownSets, type MarketCard } from "./country-prices";

export interface CountryData {
  today: string;
  checked: string | null;
  /** The sets the tables show, newest first. */
  sets: string[];
  cards: MarketCard[];
}

/** Boxes of one family read in a market: well above what one lists (53 Collector boxes in the US on 23 Dec 2026). */
const BOXES = 300;

export async function loadCountryData(now: Date = new Date()): Promise<CountryData> {
  const today = now.toISOString().slice(0, 10);
  const [lists, checked] = await Promise.all([
    Promise.all(
      REGION_LIST.flatMap(({ market }) =>
        COUNTRY_FAMILIES.map(async (k) => (await familyIn(market, k, BOXES, "asc", today)).map((p): MarketCard => ({ ...p, market }))),
      ),
    ),
    lastCheckedAnywhere(),
  ]);
  const cards = lists.flat();
  const sets = shownSets(cards);
  return { today, checked, sets, cards: cards.filter((c) => c.setCode && sets.includes(c.setCode)) };
}
