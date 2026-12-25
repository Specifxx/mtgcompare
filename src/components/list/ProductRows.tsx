import Link from "@/components/Link";
import { cardOpen } from "@/lib/compact";
import type { ProductCardData } from "@/lib/data";
import { money } from "@/lib/format";
import { REGIONS, type Region } from "@/lib/regions";

/** Products as plain rows (name, stock, price): what a long page lists after its first tiles, so every product keeps its link without a photo each. */
export function ProductRows({ products, region }: { products: ProductCardData[]; region: Region }) {
  return (
    <ul className="wall-rows">
      {products.map((p) => {
        const open = cardOpen(p);
        return (
          <li key={p.slug}>
            <Link href={`/${region}/p/${p.slug}`} prefetch={false}>
              <span>{p.name}</span>
              {open ? <b className="tabular">{money(p.lowestPriceCents, REGIONS[region].market)}</b> : <small>Sold out</small>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
