import { cardOpen } from "./compact";
import type { ProductCardData } from "./data";

type Identity = Pick<ProductCardData, "slug" | "productType" | "setCode">;
type Option = Identity & Pick<ProductCardData, "name" | "inStockStores" | "marketplaceOpen" | "lowestPriceCents">;

// Only use the current market's existing reads. Prefer the same format and set.
// The caller supplies broader alternatives only when the original is sold out.
export function comparisonOption(product: Identity, related: Option[], alternatives: Option[]) {
  const options = [...related, ...alternatives].filter((x): x is Option & { lowestPriceCents: number } =>
    x.slug !== product.slug && x.lowestPriceCents != null && x.lowestPriceCents > 0 && cardOpen(x));
  const score = (x: Option) => (x.productType === product.productType ? 2 : 0) +
    (product.setCode && x.setCode === product.setCode ? 1 : 0);
  return options.sort((a, b) => score(b) - score(a) || a.lowestPriceCents - b.lowestPriceCents)[0] ?? null;
}
