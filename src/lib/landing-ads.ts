import { boxFirstTiles, railTcgplayerTiles, tcgplayerTiles, type TcgplayerTile } from "./data";
import { FEATURE_MIN_USD_CENTS } from "./feature-floor";

/** The landing page's banner: the TCGplayer half, the newest sets' sealed products with TCGplayer's own price (components/home/LandingAds.tsx). */
export const LANDING_TCG_TILES = 8;

export function landingTcgTiles(): Promise<TcgplayerTile[]> {
  return tcgplayerTiles({ take: LANDING_TCG_TILES, minCents: FEATURE_MIN_USD_CENTS });
}

/** The side rails' TCGplayer tiles on the landing page (components/SideAds.tsx SoftSideAds): ten, as on the region pages. */
export function landingRailTiles(): Promise<TcgplayerTile[]> {
  return tcgplayerTiles({ minCents: FEATURE_MIN_USD_CENTS });
}

/** The side rails' tiles (owner, 2026-12-08): sealed products on TCGplayer, most popular first (lib/data.ts `railTcgplayerTiles`). */
export function landingGutterTiles(): Promise<TcgplayerTile[]> {
  return railTcgplayerTiles(30).then((t) => boxFirstTiles(t, 20));
}
