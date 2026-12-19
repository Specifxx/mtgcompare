import Link from "@/components/Link";
import { StockRow } from "@/components/StockRow";
import { money } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import type { MoverCard } from "@/lib/stock-data";
import { editionPath } from "@/lib/winners";

/** A move's own fact on its row: the arrow, the change and the price it moved from ("4 days ago" is the list's, in its heading). */
export function MoveTag({ m, r, ago }: { m: MoverCard["move"]; r: RegionInfo; ago: string }) {
  return (
    <span className={`tabular text-[11px] font-semibold ${m.pct > 0 ? "text-sold" : "text-open"}`}>
      {m.pct > 0 ? "▲" : "▼"} {Math.abs(m.pct)}% · {money(m.before, r.market)} {ago}
    </span>
  );
}

export function MoverRows({ items, r, ago, buy = false }: { items: MoverCard[]; r: RegionInfo; ago: string; buy?: boolean }) {
  return (
    <ol className="grid grid-cols-[minmax(0,1fr)] gap-3">
      {items.map(({ card, move }) => (
        <li key={card.slug}>
          <StockRow p={card} r={r} buy={buy} extra={<MoveTag m={move} r={r} ago={ago} />} />
        </li>
      ))}
    </ol>
  );
}

/**
 * The home page's "Today's biggest movers" (owner, 2026-12-19: the MTGStocks habit loop): three up, three down, from the daily price
 * history (lib/winners.ts todaysMovers), each row opening the quick view. On a quiet day it shows the last seven days and says so.
 * Renders nothing without history. Links to this week's named post and the price-moves page.
 */
export function MoversBox({ data, r, className = "" }: { data: { span: "day" | "week" | "none"; latest: number | null; winners: MoverCard[]; losers: MoverCard[] }; r: RegionInfo; className?: string }) {
  if (data.span === "none" || data.winners.length + data.losers.length === 0) return null;
  const day = data.span === "day";
  const ago = day ? "yesterday" : "a week ago";
  return (
    <section className={className} aria-labelledby="movers-h" data-movers-box="">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <div className="eyebrow mb-1">{day ? "Since yesterday" : "This week"} · cheapest in-stock price</div>
          <h2 id="movers-h" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {day ? "Today's biggest movers" : "This week's biggest movers"}
          </h2>
        </div>
        {data.latest != null && (
          <Link href={editionPath(r.region, data.latest)} prefetch={false} className="font-semibold text-brand hover:underline" data-movers-link="winners">
            This week&rsquo;s winners &amp; losers <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {data.winners.length > 0 && (
          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Up</h3>
            <MoverRows items={data.winners} r={r} ago={ago} buy />
          </div>
        )}
        {data.losers.length > 0 && (
          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">Down</h3>
            <MoverRows items={data.losers} r={r} ago={ago} buy />
          </div>
        )}
      </div>
      <p className="mt-4 text-xs text-muted">
        Products in stock at two or more stores on both days, moving {day ? "3" : "5"}% or more. Prices exclude shipping.{" "}
        <Link href={`/${r.region}/price-moves`} prefetch={false} className="font-semibold text-brand-strong hover:underline">
          All price moves
        </Link>
      </p>
    </section>
  );
}
