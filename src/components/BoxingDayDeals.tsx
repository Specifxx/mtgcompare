import Link from "next/link";
import { InlineAds } from "@/components/InlineAds";
import { ProductGrid } from "@/components/ProductGrid";
import type { BoxingPush } from "@/lib/boxing-push";
import type { ProductCardData, TcgplayerTile } from "@/lib/data";
import { dealPct } from "@/lib/deals";
import { money, plural } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";

// The Boxing Day deals block (owner, 2026-12-25: "boxing day deals need to be more fancy and more ads to maximise our earning
// potential"): a bold band with today's real numbers (how many products sit 10%+ under the region's store median, the biggest gap,
// the cheapest of the four shown), today's four best deals, then the TCGplayer tile row (labelled Ad, its own placement boxing-tcg).
// Never a "was" price, a countdown, an invented discount or a pop-up; the band is in the page, never over it.

export function BoxingDayDeals({ r, push, deals, total, capped = false, tiles, href, grid = true, className = "" }: { grid?: boolean; r: RegionInfo; push: BoxingPush; deals: ProductCardData[]; total: number; capped?: boolean; tiles: TcgplayerTile[]; href?: string; className?: string }) {
  if (!deals.length) return null;
  const four = deals.slice(0, 4);
  const best = Math.max(...deals.map(dealPct));
  const from = Math.min(...four.map((p) => p.lowestPriceCents ?? Infinity));
  return (
    <section aria-label={`${push.label} deals`} data-boxing-deals="" className={`boxing-deals ${className}`}>
      <div className="boxing-band">
        <p className="boxing-kicker">
          {push.label} {push.year} · {r.name}
        </p>
        {/* A <p>, not a heading: the page's h2 outline stays as it was. */}
        <p className="boxing-h">{push.label} deals</p>
        <p className="boxing-line">
          <b>{capped ? `${total}+ Magic sealed products` : plural(total, "Magic sealed product")}</b> {total === 1 && !capped ? "is" : "are"} 10% or more under the {r.adjective} store median today
          {best > 0 ? <>, up to <b>{best}% under</b></> : null}. Compare before you spend those gift cards.
        </p>
        <div className="boxing-stats" aria-hidden="true">
          <span>
            <b>{total}{capped ? "+" : ""}</b> deals
          </span>
          {best > 0 && (
            <span>
              <b>{best}%</b> biggest gap
            </span>
          )}
          {Number.isFinite(from) && (
            <span>
              <b>{money(from, r.market)}</b> from
            </span>
          )}
        </div>
        {href && (
          <Link href={href} prefetch={false} className="boxing-cta">
            See every {push.label} deal →
          </Link>
        )}
      </div>
      <div className="boxing-body">
        {grid && <ProductGrid products={four} region={r.region} eager={4} />}
        <InlineAds region={r.region} tiles={tiles} className={grid ? "mt-6" : ""} boxing />
      </div>
    </section>
  );
}
