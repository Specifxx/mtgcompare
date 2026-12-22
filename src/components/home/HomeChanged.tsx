// "What changed this week", on the region home (owner, 2026-12-22: "more inviting and more dynamic"): the biggest falls in the
// cheapest in-stock price and what came back into stock, so a returning visitor sees something new without searching. The same rows,
// data and rules as /price-moves and /back-in-stock (lib/stock-data.ts), which it links to: no new claim and no ad. Server-drawn; a
// swipe row on phones (one row high), a grid from sm up; nothing at all when the week was quiet.
import type { ProductCardData } from "@/lib/data";
import { money } from "@/lib/format";
import { isoOfDay } from "@/lib/price-history";
import type { RegionInfo } from "@/lib/regions";
import { formatRelease, isPreorderSet } from "@/lib/release";
import { MOVE_DAYS, type BackInStock, type PriceMove } from "@/lib/stock";
import { Section } from "@/components/Section";
import { StockRow } from "@/components/StockRow";
import Link from "@/components/Link";

export type Drop = { card: ProductCardData; move: PriceMove };
export type Back = { card: ProductCardData; back: BackInStock };

const TAKE = 6;

/** Drops and restocks taking turns, a product once, six at most. A set still on pre-order never "came back in stock". */
export function pickChanged(drops: readonly Drop[], restocks: readonly Back[], take = TAKE): (Drop | Back)[] {
  const backs = restocks.filter((b) => !isPreorderSet(b.card.setCode));
  const out: (Drop | Back)[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < Math.max(drops.length, backs.length) && out.length < take; i++) {
    for (const x of [drops[i], backs[i]]) {
      if (!x || seen.has(x.card.slug) || out.length >= take) continue;
      seen.add(x.card.slug);
      out.push(x);
    }
  }
  return out;
}

export function HomeChanged({ r, drops, backs, className = "reveal mt-16 sm:mt-24" }: { r: RegionInfo; drops: readonly Drop[]; backs: readonly Back[]; className?: string }) {
  const items = pickChanged(drops, backs);
  if (items.length < 3) return null;
  return (
    <Section title="What changed this week" kicker="Now cheaper, or back in stock" href={`/${r.region}/price-moves`} linkLabel="All price moves" className={className}>
      <ul role="list" data-home-changed="" className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
        {items.map((x) => (
          <li key={x.card.slug} className="w-[86%] min-w-0 shrink-0 snap-start sm:w-auto">
            <StockRow
              p={x.card}
              r={r}
              extra={
                "move" in x ? (
                  <span className="tabular text-[11px] font-semibold text-open">
                    ▼ {Math.abs(x.move.pct)}% · {money(x.move.before, r.market)} {MOVE_DAYS} days ago
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-brand-strong">Back in stock {formatRelease(isoOfDay(x.back.day))}</span>
                )
              }
            />
          </li>
        ))}
      </ul>
      {backs.length > 0 && (
        <p className="mt-4 text-sm">
          <Link href={`/${r.region}/back-in-stock`} prefetch={false} className="font-semibold text-brand hover:underline">
            Everything back in stock →
          </Link>
        </p>
      )}
    </Section>
  );
}
