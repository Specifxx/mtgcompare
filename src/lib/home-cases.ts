// The home pages' Cases board (owner, 2026-12-31: "a big push for big ticket items worth $600+ like cases"; lib/home-moving.ts): one small
// read per market of the cases buyable there, the big-ticket ones first, then what the most stores have (lib/case-link.ts pickCases).
import { CASE_OF, pickCases } from "./case-link";
import { cardSelect, toCard, type ProductCardData } from "./data";
import { prisma } from "./db";
import type { Market } from "./regions";

export async function homeCases(market: Market, limit = 4): Promise<ProductCardData[]> {
  const rows = await prisma.productStat.findMany({
    where: { market, OR: [{ inStockStores: { gt: 0 } }, { marketplaceOpen: true }], product: { productType: { in: Object.values(CASE_OF) } } },
    select: cardSelect,
  });
  return pickCases(rows.map(toCard), limit);
}
