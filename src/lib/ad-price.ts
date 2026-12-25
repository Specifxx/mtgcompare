// A TCGplayer price on an ad tile (side rails, inline block, phone strips, dock, takeover) stays in US$, the currency TCGplayer
// charges, whatever region the visitor picked (owner, 2026-12-25: "you can only buy it in USD and it ships to Australia. We should keep
// the USD there", reversing the conversion of 2026-12-10). Outside the US the figure says "US$", since other dollars share the sign.
import { money } from "./format";
import type { Region } from "./regions";

export function tcgAdPrice(usdCents: number, region: Region): string {
  return region === "us" ? money(usdCents, "US") : `US${money(usdCents, "US")}`;
}

export const TCG_USD_NOTE = "TCGplayer prices are in US$, the currency it charges.";
