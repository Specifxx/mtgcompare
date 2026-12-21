import Link from "next/link";
import { REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl } from "@/lib/affiliate";
import { tcgAdPrice } from "@/lib/ad-price";
import type { TcgplayerTile } from "@/lib/data";
import { thumb } from "@/lib/images";
import type { Region } from "@/lib/regions";
import { caseMaths, orderSealed, sealedTier } from "@/lib/sealed-rank";
import { XP_TESTS, xpLive } from "@/lib/xp";
import { OutboundLink } from "./OutboundLink";

/**
 * The guides that are about one set ("which product to buy", "sealed prices"), by guide slug → set slug (lib/sets.ts). A guide not
 * listed gets no box. Pinned by tests/guide-set-box.test.ts (every slug is a guide, every set is in SETS).
 */
export const GUIDE_SET: Readonly<Record<string, string>> = {
  "aetherdrift-mtg-which-product-to-buy": "aetherdrift",
  "edge-of-eternities-mtg-which-product-to-buy": "edge-of-eternities",
  "final-fantasy-mtg-sealed-prices": "final-fantasy",
  "foundations-mtg-sealed-prices": "foundations",
  "guilds-of-ravnica-mtg-sealed-prices": "guilds-of-ravnica",
  "lorwyn-eclipsed-mtg-which-product-to-buy": "lorwyn-eclipsed",
  "marvel-darkhold-destiny-mtg-which-product-to-buy": "marvel-darkhold-destiny",
  "marvel-super-heroes-mtg-which-product-to-buy": "marvel-super-heroes",
  "reality-fracture-mtg-which-product-to-buy": "reality-fracture",
  "secrets-of-strixhaven-mtg-which-product-to-buy": "secrets-of-strixhaven",
  "star-trek-mtg-which-product-to-buy": "star-trek",
  "teenage-mutant-ninja-turtles-mtg-which-product-to-buy": "teenage-mutant-ninja-turtles",
  "the-hobbit-mtg-which-product-to-buy": "the-hobbit",
};

/** gb1 is running (lib/xp.ts dates): only then is the guide's extra read made. */
export function gb1Live(now: number = Date.now()): boolean {
  const t = XP_TESTS.find((x) => x.id === "gb1");
  return !!t && xpLive(t, now);
}

/** The box's picks: the set's case, then its booster box, from its products in stock on TCGplayer; at most two. Pure. */
export function guideBoxPicks(tiles: readonly TcgplayerTile[], setCode: string): TcgplayerTile[] {
  const own = tiles.filter((t) => t.kind !== "single" && t.priceCents > 0 && t.url && t.imageUrl);
  return orderSealed(own, (t) => ({ set: setCode, type: `${t.type ?? ""} ${t.name}`, pop: 0, live: true }), { limit: 2, tiers: [0, 1] });
}

/**
 * gb1 (lib/xp.ts gb1; owner, 2026-12-21: "there are things ads that we should start putting on the websites just as a test"): a set
 * guide gets "Open the set" under its contents: the set's case, then its booster box, each with TCGplayer's price as the button
 * (labelled Ad), and the case's per-box price only when the case's own title says how many boxes it holds. Ported from DexCompare's
 * guides (Boxes and cases W6). Server HTML, drawn only in the "on" arm (<XpShow>). Nothing to draw draws nothing.
 */
export function GuideSetBox({ region, setName, tiles, linkable = null }: { region: Region; setName: string; tiles: readonly TcgplayerTile[]; linkable?: ReadonlySet<string> | null }) {
  if (!tiles.length) return null;
  const box = tiles.find((t) => sealedTier(`${t.type ?? ""} ${t.name}`) === 1);
  return (
    <section data-ad="guide-box" aria-label={`Open ${setName}`} className="card mt-6 p-4">
      <p className="eyebrow">
        Open the set · {setName} <span className="ml-1 text-[11px] font-normal normal-case tracking-normal text-faint">Ad</span>
      </p>
      <ul role="list" className="mt-2 divide-y divide-line">
        {tiles.map((t) => {
          const isCase = sealedTier(`${t.type ?? ""} ${t.name}`) === 0;
          const maths = isCase && box ? caseMaths({ priceCents: box.priceCents }, { priceCents: t.priceCents, title: t.name }) : null;
          return (
            <li key={t.slug} data-tier={isCase ? "case" : "box"} className="flex items-center gap-3 py-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(t.imageUrl, 160) ?? t.imageUrl} alt={t.name} width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 object-contain" />
              <div className="min-w-0 flex-1">
                {/* Our page only where the product has one in this region: a TCGplayer tile is a US offer (a 404 elsewhere). */}
                {!linkable || linkable.has(t.slug) ? (
                  <Link href={`/${region}/p/${t.slug}`} prefetch={false} className="line-clamp-1 text-sm font-semibold hover:text-brand hover:underline">
                    {t.name}
                  </Link>
                ) : (
                  <span className="line-clamp-1 text-sm font-semibold">{t.name}</span>
                )}
                {maths?.count && maths.perBoxCents ? (
                  <p className="text-xs text-muted">
                    {maths.count} boxes, about {tcgAdPrice(maths.perBoxCents, region, t.fx)} a box
                  </p>
                ) : null}
              </div>
              <OutboundLink
                href={tcgplayerAffiliateUrl(t.url, region, "guide-box")}
                rel={REL_SPONSORED}
                retailer={TCGPLAYER_RETAILER}
                placement="guide-box"
                className="btn-primary shrink-0 flex-col px-3 py-1.5 text-center text-sm leading-tight"
              >
                <span className="num font-bold">{tcgAdPrice(t.priceCents, region, t.fx)}</span>
                <span className="text-[11px] font-normal">TCGplayer</span>
              </OutboundLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
