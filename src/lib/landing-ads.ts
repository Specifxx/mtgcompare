import { boxFirstTiles, hotSingleTiles, railTcgplayerTiles, tcgplayerTiles, withSingles, type TcgplayerTile } from "./data";
import { FEATURE_MIN_USD_CENTS } from "./feature-floor";
import { thumb } from "./images";

/** The landing page's banner: the TCGplayer half, the newest sets' sealed products with TCGplayer's own price (components/home/LandingAds.tsx). */
export const LANDING_TCG_TILES = 8;

export function landingTcgTiles(): Promise<TcgplayerTile[]> {
  // One tile in three a hot single (owner, 2026-12-19; lib/ad-singles.ts).
  return tcgplayerTiles({ take: LANDING_TCG_TILES, minCents: FEATURE_MIN_USD_CENTS }).then((t) => withSingles(t, hotSingleTiles([])));
}

/** The side rails' TCGplayer tiles on the landing page (components/SideAds.tsx SoftSideAds): ten, as on the region pages. */
export function landingRailTiles(): Promise<TcgplayerTile[]> {
  return tcgplayerTiles({ minCents: FEATURE_MIN_USD_CENTS }).then((t) => withSingles(t, hotSingleTiles([])));
}

/** The side rails' tiles (owner, 2026-12-08): sealed products on TCGplayer, most popular first (lib/data.ts `railTcgplayerTiles`). */
export function landingGutterTiles(): Promise<TcgplayerTile[]> {
  return railTcgplayerTiles(30).then((t) => withSingles(boxFirstTiles(t, 20), hotSingleTiles(t)));
}

/** The four chase cards in the air at the sides of the full-screen hero (components/home/Hero.tsx, owner 2026-12-25): decoration, no link. */
export const heroArt = (): (string | null)[] => hotSingleTiles([]).slice(0, 4).map((t) => thumb(t.imageUrl, 400));
