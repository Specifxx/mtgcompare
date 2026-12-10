// A TCGplayer price on an ad tile (side rails, inline block, phone strips, landing strip) in the visitor's own currency (owner,
// 2026-12-10: "the TCG banner ad prices are in usd but must change [with the] region switch"). TCGplayer sells in US$, so
// outside the US the figure is converted at the day's rate the import keeps (data/public/tcg-market.json `fx`, frankfurter.dev,
// handed to the tile by lib/data.ts), marked "≈" and never a quote; the block's note says so. Without a rate for the currency the
// tile falls back to the real US$ price, labelled "US$". Client-safe (no fs). An ad only: nothing sorts or ranks by it.
import { money } from "./format";
import { REGIONS, type Region } from "./regions";

export type UsdRates = Record<string, number>;

export function tcgAdPrice(usdCents: number, region: Region, fx: UsdRates | undefined): string {
  if (region === "us") return money(usdCents, "US");
  const info = REGIONS[region];
  const rate = info ? fx?.[info.currency] : undefined;
  if (!info || !rate || !(rate > 0)) return `US${money(usdCents, "US")}`;
  return `≈${money(Math.round(usdCents * rate), info.market)}`;
}

/** True when the visitor's tiles are converted (any region but the US, with a rate). */
export function tcgAdConverted(region: Region, fx: UsdRates | undefined): boolean {
  return region !== "us" && !!REGIONS[region] && !!fx?.[REGIONS[region].currency];
}

export const TCG_FX_NOTE = "TCGplayer prices ≈ converted from US$.";
