import { productPage, setOfferGroups, wantedOfType, type ProductCardData } from "@/lib/data";
import { money } from "@/lib/format";
import { thumb } from "@/lib/images";
import { dailySeries, readPriceHistory } from "@/lib/price-history";
import { pickStory, storyLine, storyRows, tryWords, type Story } from "@/lib/price-story";
import { REGIONS, type Region, type RegionInfo } from "@/lib/regions";
import { offerStock } from "@/lib/sealed-offers";
import { SET_BY_CODE } from "@/lib/sets";
import { SITE_NAME } from "@/lib/site";
import { MovingTiles, type TilePic } from "./MovingTiles";
import { PriceStory } from "./PriceStory";

/** Products read in a region before the scene settles for one whose price line never moved. */
const TRIES = 5;

/** The boxes the region's shoppers want most, that four shops or more have today. */
const wanted = async (r: RegionInfo): Promise<ProductCardData[]> =>
  (await Promise.all([wantedOfType(r.market, "Play Booster Box"), wantedOfType(r.market, "Collector Booster Box")])).flatMap((list) => list.filter((p) => p.inStockStores >= 4 && p.imageUrl).slice(0, TRIES));

async function storyOf(r: RegionInfo, p: ProductCardData): Promise<Story | null> {
  const cash = (cents: number) => money(cents, r.market);
  const set = p.setCode ? SET_BY_CODE.get(p.setCode) : undefined;
  if (!set) return null;
  const page = await productPage(p.slug, r.market);
  const open = (page?.offers ?? []).filter((o) => !o.marketplace && offerStock(o) === "open");
  const rows = storyRows(open.map((o) => ({ store: o.storeName, cents: o.priceCents })), cash);
  if (!rows) return null;
  const others = (await setOfferGroups(r.market, set.code)).map((g) => g.product).filter((o) => o.slug !== p.slug && o.lowestPriceCents != null && o.inStockStores > 0);
  const h = readPriceHistory();
  return {
    name: p.name,
    img: thumb(p.imageUrl, 200),
    href: `/${r.region}/p/${p.slug}`,
    query: set.name.toLowerCase(),
    hits: [p, ...others.slice(0, 4)].map((o) => ({ name: o.name, img: thumb(o.imageUrl, 200), price: cash(o.slug === p.slug ? Math.min(...open.map((x) => x.priceCents)) : o.lowestPriceCents!) })),
    rows,
    stores: new Set(open.map((o) => o.store)).size,
    place: r.inName,
    line: h && storyLine(dailySeries(h, r.market, p.slug, 90).map((d) => d.cents), cash),
  };
}

/** Each region's story, from the page's own cached reads. A region without one is left out. */
export async function homeStories(regions: Region[]): Promise<Partial<Record<Region, Story>>> {
  const found = await Promise.all(
    regions.map(async (k) => [k, pickStory(await Promise.all((await wanted(REGIONS[k]).catch(() => [])).map((p) => storyOf(REGIONS[k], p).catch(() => null))))] as const),
  );
  return Object.fromEntries(found.filter((x): x is [Region, Story] => x[1] !== null));
}

/** The products that drift past in the tiles: what the region's shoppers want most, a few of each kind, each with a photo. */
export async function homePics(region: Region): Promise<TilePic[]> {
  const lists = await Promise.all(["Collector Booster Box", "Commander Deck", "Play Booster Box", "Bundle"].map((t) => wantedOfType(REGIONS[region].market, t).catch(() => [])));
  const seen = new Set<string>();
  return Array.from({ length: 5 }, (_, i) => lists.map((l) => l.filter((p) => p.imageUrl)[i]))
    .flat()
    .filter((p): p is ProductCardData => !!p && !seen.has(p.slug) && !!seen.add(p.slug))
    .slice(0, 18)
    .map((p) => ({ name: p.name, img: thumb(p.imageUrl, 200)! }));
}

/** The scroll story under the ads (owner, 2026-12-29): what the site does, on one real product a region; then the tiles that play as you scroll (2027-01-02). */
export function HomeStory({ stories, pics, only, className }: { stories: Partial<Record<Region, Story>>; pics: TilePic[]; only?: Region; className?: string }) {
  const first = stories.us ? "us" : (Object.keys(stories)[0] as Region | undefined);
  if (!first || (only && !stories[only])) return null;
  return (
    <div className={className}>
      <PriceStory stories={stories} only={only} first={first} site={SITE_NAME} hint="Type a set, a card number or a box. Today's cheapest price shows before you press Enter." />
      <MovingTiles
        stories={stories}
        only={only}
        first={first}
        pics={pics}
        browse={{ href: `/${only ?? first}/sealed`, label: "Browse everything" }}
        collection={{ href: "/collection", label: "Start a collection" }}
        scan={{ href: "/card-scanner", label: "See the scanner", img: "https://tcgplayer-cdn.tcgplayer.com/product/6853_200w.jpg", name: "Duress, Urza's Saga", note: "Point your phone at a card and see what it has been selling for. Our iPhone app is on its way." }}
      />
    </div>
  );
}

/** The searches to try under the hero's box: the two sets most shoppers here want, a card by set code and number, then a kind of product. */
export async function heroTries(region: Region): Promise<string[]> {
  const names = (await wanted(REGIONS[region]).catch(() => [])).map((p) => (p.setCode ? SET_BY_CODE.get(p.setCode)?.name : null));
  return tryWords([...tryWords(names, 2), "FDN 101", "Collector box"]);
}
