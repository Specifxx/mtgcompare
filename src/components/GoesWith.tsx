import Link from "next/link";
import { REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl } from "@/lib/affiliate";
import { tcgAdPrice } from "@/lib/ad-price";
import type { TcgplayerTile } from "@/lib/data";
import { thumb } from "@/lib/images";
import type { Region } from "@/lib/regions";
import { sealedTier, tierName } from "@/lib/sealed-rank";
import { XP_TESTS, xpLive } from "@/lib/xp";
import { OutboundLink } from "./OutboundLink";

/** gw1 is running (lib/xp.ts dates): only then is the page's extra read made. */
export function gw1Live(now: number = Date.now()): boolean {
  const t = XP_TESTS.find((x) => x.id === "gw1");
  return !!t && xpLive(t, now);
}

/** The most tiles the row shows, and the fewest worth a row. */
export const GOES_WITH_MAX = 4;
export const GOES_WITH_MIN = 2;

/** The row's picks from this set's products in stock on TCGplayer (data.ts tcgplayerTiles with the set's code): cases first, then
 *  boxes, then bundles, then the rest; never a single or this product. Pure. */
export function goesWithPicks(tiles: readonly TcgplayerTile[], self: string): TcgplayerTile[] {
  const own = tiles.filter((t) => t.kind !== "single" && t.slug !== self && t.priceCents > 0 && t.url && t.imageUrl);
  const tier = (t: TcgplayerTile) => sealedTier(`${t.type ?? ""} ${t.name}`);
  const picks = own
    .map((t, i) => ({ t, i, k: tier(t) }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map(({ t }) => t)
    .slice(0, GOES_WITH_MAX);
  return picks.length >= GOES_WITH_MIN ? picks : [];
}

/**
 * gw1 (lib/xp.ts gw1; owner, 2026-12-21, idea 4 of the 21 Dec growth ideas, "Ok go"): under the price table, "Goes with this": this
 * set's case, booster box or bundle in stock on TCGplayer, each with its own page link and TCGplayer's price as the button
 * (labelled Ad). An extra product offered beside what the visitor is looking at, not their click moved to another placement: the
 * table, its order and the best price are untouched. Server HTML, drawn only in the "on" arm (<XpShow>).
 */
export function GoesWith({ region, setName, picks, linkable = null }: { region: Region; setName: string; picks: readonly TcgplayerTile[]; linkable?: ReadonlySet<string> | null }) {
  if (!picks.length) return null;
  return (
    <section data-ad="goes-with" aria-label={`Goes with this: ${setName}`} className="card mt-6 max-w-3xl p-4">
      <p className="eyebrow">
        Goes with this · {setName} <span className="ml-1 text-[11px] font-normal normal-case tracking-normal text-faint">Ad</span>
      </p>
      <ul role="list" className="mt-2 grid gap-2 sm:grid-cols-2">
        {picks.map((t) => (
          <li key={t.slug} data-tier={tierName(`${t.type ?? ""} ${t.name}`)} className="flex items-center gap-3 rounded-xl border border-line p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb(t.imageUrl, 160) ?? t.imageUrl} alt={t.name} width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 object-contain" />
            {/* The name links our page only where the product has one in this region (`linkable`, product-data.ts setSlugsWithPage):
                the tiles are TCGplayer's US offers, and elsewhere a product only TCGplayer sells is a 404 here. */}
            {!linkable || linkable.has(t.slug) ? (
              <Link href={`/${region}/p/${t.slug}`} prefetch={false} className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold hover:text-brand hover:underline">
                {t.name}
              </Link>
            ) : (
              <span className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold">{t.name}</span>
            )}
            <OutboundLink
              href={tcgplayerAffiliateUrl(t.url, region, "goes-with")}
              rel={REL_SPONSORED}
              retailer={TCGPLAYER_RETAILER}
              placement="goes-with"
              className="btn-primary shrink-0 flex-col px-3 py-1.5 text-center text-sm leading-tight"
            >
              <span className="num font-bold">{tcgAdPrice(t.priceCents, region, t.fx)}</span>
              <span className="text-[11px] font-normal">TCGplayer</span>
            </OutboundLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
