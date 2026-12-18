"use client";
// The test kit's tt1 line on a product tile (lib/tile-tcg.ts, lib/xp.ts): "or TCGplayer $… ↗ · Ad", straight to TCGplayer's own
// listing. Drawn only inside tt1's "on" arm (<XpShow>) on US tiles whose product TCGplayer has in stock; its line's height is held from
// the first paint, so nothing moves when the price arrives. The prices come once a visit from /api/tile-tcg (CDN, six hours), and only
// for a browser in the "on" arm. It sits OUTSIDE the tile's own link (a link in a link is not allowed).
import { useEffect, useState } from "react";
import { REL_SPONSORED, tcgplayerAffiliateUrl, TCGPLAYER_RETAILER } from "@/lib/affiliate";
import { money } from "@/lib/format";
import type { Region } from "@/lib/regions";
import { tileTcgUrl, type TileTcgPack } from "@/lib/tile-tcg";
import { xpArm } from "@/lib/xp";
import { OutboundLink } from "./OutboundLink";

let pack: Promise<TileTcgPack> | null = null;
function loadPack(): Promise<TileTcgPack> {
  pack ??= fetch("/api/tile-tcg")
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { t?: TileTcgPack } | null) => j?.t ?? {})
    .catch(() => ({}));
  return pack;
}

export function TileTcg({ slug, region }: { slug: string; region: Region }) {
  const [hit, setHit] = useState<[number, string] | null>(null);
  useEffect(() => {
    if (xpArm("tt1") !== "on") return;
    let live = true;
    loadPack().then((p) => {
      const e = p[slug];
      if (live && e && tileTcgUrl(e[1])) setHit(e);
    });
    return () => {
      live = false;
    };
  }, [slug]);
  const url = hit ? tileTcgUrl(hit[1]) : null;
  return (
    <p className="mt-1.5 flex h-6 items-center justify-center gap-1.5 text-xs">
      {hit && url && (
        <>
          <OutboundLink
            href={tcgplayerAffiliateUrl(url, region, "tile-tcg")}
            rel={REL_SPONSORED}
            retailer={TCGPLAYER_RETAILER}
            placement="tile-tcg"
            className="font-medium text-muted underline decoration-line underline-offset-2 hover:text-ink"
          >
            or TCGplayer <span className="tabular-nums font-semibold text-ink">{money(hit[0], "US")}</span> <span aria-hidden="true">↗</span>
          </OutboundLink>
          <span className="text-[10px] text-faint">Ad</span>
        </>
      )}
    </p>
  );
}
