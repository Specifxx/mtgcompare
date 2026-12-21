// The launch board (lib/launch.ts, owner 2026-12-21): the pre-order page's released state for LAUNCH_WINDOW_DAYS. For each of the
// set's products in this region, how many stores we track have it in stock, how many are sold out, the cheapest open price (a
// marketplace's included, labelled by the table under each product page) and, in the US where Wizards published one, how it
// compares with MSRP. Every number is the last price run's; nothing is an estimate.
import Link from "@/components/Link";
import type { SetOfferGroup } from "@/lib/data";
import { money } from "@/lib/format";
import { offerStock } from "@/lib/sealed-offers";

export interface LaunchRow {
  slug: string;
  name: string;
  inStock: number;
  soldOut: number;
  lowestCents: number | null;
  msrpCents: number | null;
}

/** Board rows from a set's offer groups. Stores only in the counts; a marketplace's open price can still be the cheapest. Pure. */
export function launchRows(groups: SetOfferGroup[], msrpOf: (productType: string) => number | null, now: number = Date.now()): LaunchRow[] {
  return groups
    .map((g) => {
      let inStock = 0;
      let soldOut = 0;
      let lowest: number | null = null;
      for (const o of g.offers) {
        const s = offerStock(o, now);
        if (s === "open") {
          if (!o.marketplace) inStock++;
          lowest = lowest == null ? o.priceCents : Math.min(lowest, o.priceCents);
        } else if (s === "soldout" && !o.marketplace) soldOut++;
      }
      return { slug: g.product.slug, name: g.product.name, inStock, soldOut, lowestCents: lowest, msrpCents: msrpOf(g.product.productType) };
    })
    .filter((r) => r.inStock + r.soldOut > 0 || r.lowestCents != null);
}

export function LaunchBoard({ setName, rows, region, regionName, market, checked }: { setName: string; rows: LaunchRow[]; region: string; regionName: string; market: string; checked: string | null }) {
  if (!rows.length) return null;
  return (
    <section id="launch-board" data-launch-board="" className="card mt-6 max-w-4xl p-4 sm:p-5">
      <h2 className="text-xl font-bold">{setName} launch board: who has stock in {regionName}</h2>
      <p className="mt-1 text-sm text-muted">
        In stock, sold out and cheapest for every product, from our last price run{checked ? ` (${checked})` : ""}. It refreshes with every run; stock
        moves fast at launch, so check the store before you pay.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <th className="py-2 pr-3">Product</th>
              <th className="py-2 pr-3">In stock</th>
              <th className="py-2 pr-3">Sold out</th>
              <th className="py-2 pr-3">Cheapest</th>
              <th className="py-2">vs MSRP</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug} className="border-b border-line/60">
                <td className="py-2 pr-3">
                  <Link href={`/${region}/p/${r.slug}`} prefetch={false} className="font-semibold hover:underline" data-launch-row={r.slug}>
                    {r.name}
                  </Link>
                </td>
                <td className="py-2 pr-3 tabular-nums">{r.inStock} {r.inStock === 1 ? "store" : "stores"}</td>
                <td className="py-2 pr-3 tabular-nums text-muted">{r.soldOut}</td>
                <td className="py-2 pr-3 font-semibold tabular-nums">{r.lowestCents != null ? money(r.lowestCents, market) : "Sold out"}</td>
                <td className="py-2">
                  {r.lowestCents == null ? (
                    <span className="text-muted">—</span>
                  ) : r.msrpCents == null ? (
                    <span className="text-muted">No MSRP published</span>
                  ) : r.lowestCents <= Math.round(r.msrpCents * 1.02) ? (
                    <span className="font-semibold text-emerald-600">At or under MSRP ({money(r.msrpCents, market)})</span>
                  ) : (
                    <span className="font-semibold text-amber-600">{Math.round(((r.lowestCents - r.msrpCents) / r.msrpCents) * 100)}% above MSRP</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
