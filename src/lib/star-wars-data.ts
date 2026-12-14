// The Star Wars hub's loaders (/<region>/star-wars, lib/star-wars.ts): two scoped, capped ProductStat reads (src/lib/db.ts rules),
// plus the importer's own report of pre-order titles it could not file (data/sets/unknown-preorders.json, a small committed file).
import unfiled from "../../data/sets/unknown-preorders.json";
import { cardSelect, OPEN, productsBySet, toCard, type ProductCardData } from "./data";
import { prisma } from "./db";
import type { Market } from "./regions";
import { recentUniversesBeyond, starWarsSets, ubRows, UB_TABLE_TYPES, unfiledStarWarsStores, type UbRow, type UnfiledPreorder } from "./star-wars";

export interface StarWarsHubData {
  /** Star Wars sets on the site (none until Scryfall lists one), each with its products in this market. */
  sets: { code: string; name: string; slug: string; releaseDate: string; products: ProductCardData[] }[];
  /** Stores in this market titling a Star Wars pre-order the site cannot file yet. */
  unfiledStores: number;
  ub: UbRow[];
}

export async function starWarsHubData(market: Market, today = new Date().toISOString().slice(0, 10)): Promise<StarWarsHubData> {
  const sw = starWarsSets();
  const ubSets = recentUniversesBeyond(today);
  const [setProducts, ubCards] = await Promise.all([
    Promise.all(sw.map((s) => productsBySet(market, s.code).catch((): ProductCardData[] => []))),
    prisma.productStat
      .findMany({ where: { market, ...OPEN, product: { setCode: { in: ubSets.map((s) => s.code) }, productType: { in: [...UB_TABLE_TYPES] } } }, take: 300, select: cardSelect })
      .then((rows) => rows.map(toCard))
      .catch((): ProductCardData[] => []),
  ]);
  return {
    sets: sw.map((s, i) => ({ code: s.code, name: s.name, slug: s.slug, releaseDate: s.releaseDate, products: setProducts[i] ?? [] })),
    unfiledStores: unfiledStarWarsStores(unfiled as UnfiledPreorder[]).get(market) ?? 0,
    ub: ubRows(ubSets, ubCards),
  };
}
