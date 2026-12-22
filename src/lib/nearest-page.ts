// Where an address goes when this region has nothing to show at it (2026-12-22, DECISIONS.md "No dead ends"): a product no store here
// lists today, an old or half-remembered product address, a set or type with nothing in it. They were 404s: AI assistants opened about
// 200 of them a day, and a person who switched country on a product page landed on one too. Each now goes to the nearest page here that
// has prices. The callers redirect with a 307, never a 301: a store may list the product here again tomorrow, and a browser keeps a
// 301. An address that names nothing we know is still a 404. The same rule as DexCompare's.
import { prisma } from "./db";
import { setCountsGrouped, typeLabelsInMarket } from "./hub-data";
import { readPriceHistory } from "./price-history";
import type { Market, RegionInfo } from "./regions";
import { classify, detectSet, identify, isIdentity, TYPE_BY_KEY, TYPE_BY_LABEL } from "./sealed-title";
import { SET_BY_CODE } from "./sets";

/** What a region has pages for: the sets with something priced and the product types with something listed. */
export interface PagesHere {
  sets: ReadonlySet<string>;
  types: ReadonlySet<string>;
}

export async function pagesHere(market: Market): Promise<PagesHere> {
  const [sets, types] = await Promise.all([setCountsGrouped(market), typeLabelsInMarket(market)]);
  return { sets: new Set(sets.keys()), types };
}

/** For a product this region does not list: its set's page here, else its type's, else every sealed product here. Pure. */
export function nearestPage(region: string, p: { setCode: string | null; productType: string | null }, here: PagesHere): string {
  const set = p.setCode && here.sets.has(p.setCode) ? SET_BY_CODE.get(p.setCode) : undefined;
  if (set) return `/${region}/sets/${set.slug}`;
  const type = p.productType && here.types.has(p.productType) ? TYPE_BY_LABEL.get(p.productType) : undefined;
  return type ? `/${region}/type/${type.slug}` : `/${region}/sealed`;
}

/** Did any region ever price a product at this address? The price history remembers 400 days, products the catalogue has dropped too. */
function onceListed(slug: string): boolean {
  const h = readPriceHistory();
  return !!h && Object.values(h.series).some((bySlug) => Object.prototype.hasOwnProperty.call(bySlug, slug));
}

/**
 * For a product address the catalogue does not know: a product since renamed, merged or dropped, or a name a person or an assistant
 * wrote from memory ("aetherdrift-prerelease-take-home-kit"). Its words are read by the rules that read a store's title
 * (sealed-title.ts), which refuse rather than guess: the product they name when it is listed here, else its nearest page. Words they
 * refuse ("star-trek-commander-deck-carton") go to the set or type they name. Null (a 404) when they name nothing and we never listed
 * the address.
 */
export async function pageForUnknownProduct(slug: string, r: RegionInfo): Promise<string | null> {
  const words = slug.replace(/-/g, " ");
  const id = identify(words);
  if (!isIdentity(id)) {
    const set = id === "not-magic" ? null : detectSet(words);
    const type = id === "not-magic" ? null : classify(words);
    if (!set && !type && !onceListed(slug)) return null;
    return nearestPage(r.region, { setCode: set?.code ?? null, productType: type ? TYPE_BY_KEY.get(type)!.label : null }, await pagesHere(r.market));
  }
  const p = await prisma.product.findUnique({
    where: { groupKey: id.groupKey },
    select: { slug: true, setCode: true, productType: true, stats: { where: { market: r.market }, select: { market: true } } },
  });
  if (p?.stats.length) return `/${r.region}/p/${p.slug}`;
  return nearestPage(r.region, p ?? { setCode: id.set?.code ?? null, productType: id.typeLabel }, await pagesHere(r.market));
}
