// "Looking for MTG card prices?": the short answer for the searches that still find MTG Compare by its singles past ("mtg card
// prices", "magic card prices"). The card price list came back on 2026-11-17 (TCGplayer's market price, lib/cards.ts), so it comes
// first; what we compare from store to store is sealed product, and the guides that price it follow. Static: no read. On every
// region's guides index.
import Link from "@/components/Link";
import { guideHref } from "@/content/guides/kit";
import type { RegionInfo } from "@/lib/regions";
import { sectionHref } from "@/lib/site";

const A = "font-semibold text-brand underline-offset-2 hover:underline";

export function SinglesNote({ r, className = "page mt-14" }: { r: RegionInfo; className?: string }) {
  return (
    <section className={className} aria-labelledby="singles-h">
      <div className="mx-auto max-w-3xl rounded-xl border border-line bg-surface p-5 text-[15px] leading-7 text-muted sm:p-6">
        <h2 id="singles-h" className="font-display text-xl font-bold tracking-tight text-ink">
          Looking for MTG card prices?
        </h2>
        <p className="mt-2">
          Our{" "}
          <Link href="/card-prices" prefetch={false} className={A}>
            card price list
          </Link>{" "}
          has TCGplayer’s market price for Magic cards, set by set, and you can{" "}
          <Link href="/card-prices/compare" prefetch={false} className={A}>
            compare one card at TCGplayer, Card Kingdom and Cardmarket
          </Link>
          . What we compare from store to store, in {r.inName} and six other regions, is <strong className="text-ink">sealed product</strong>:{" "}
          <Link href={guideHref(r, "mtg-booster-box-prices")} prefetch={false} className={A}>
            MTG booster box prices
          </Link>
          ,{" "}
          <Link href={guideHref(r, "collector-booster-box-prices")} prefetch={false} className={A}>
            Collector Booster box prices
          </Link>
          ,{" "}
          <Link href={guideHref(r, "commander-precon-price-guide")} prefetch={false} className={A}>
            Commander deck prices
          </Link>{" "}
          and{" "}
          <Link href={guideHref(r, "cheapest-way-to-buy-magic-packs")} prefetch={false} className={A}>
            the cheapest way to buy packs
          </Link>
          . Or go to the{" "}
          <Link href={sectionHref(r.region, "boosterBoxes")} prefetch={false} className={A}>
            booster boxes in stock in {r.inName}
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
