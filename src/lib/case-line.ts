// cm1 (boxes and cases W2, owner 2026-12-18: "boxes and cases everywhere"; lib/xp.ts, 2-15 Jan 2027): a box's price list and quick
// view carry one line under the paid rows, "Case of N: $X at TCGplayer (≈ $Y a box) · Ad", straight to TCGplayer's own listing of the
// SAME set's case (lib/case-link.ts caseFor), when TCGplayer has it in stock. N and the per-box figure only when the case's own title
// states the count (lib/sealed-rank.ts caseMaths); never guessed, never "cheaper" or "cheapest". Server side: formatted here, drawn by
// components/CaseLine.tsx. Reads only what the page already reads (the set's TCGplayer tiles).
import { tcgplayerAffiliateUrl } from "./affiliate";
import { tcgAdPrice } from "./ad-price";
import { caseFor, type CaseCandidate } from "./case-link";
import { tcgplayerTiles } from "./data";
import type { Region } from "./regions";
import { caseMaths } from "./sealed-rank";

export interface CaseLineData {
  slug: string;
  name: string;
  href: string;
  price: string;
  count: number | null;
  perBox: string | null;
}

export async function caseLineFor(p: Pick<CaseCandidate, "slug" | "productType" | "setCode">, related: readonly CaseCandidate[], region: Region): Promise<CaseLineData | null> {
  const kase = caseFor(p, related);
  if (!kase || !p.setCode) return null;
  const tiles = await tcgplayerTiles({ setCode: p.setCode, take: 60 }).catch(() => []);
  const t = tiles.find((x) => x.slug === kase.slug);
  if (!t || !(t.priceCents > 0)) return null;
  const maths = caseMaths({ priceCents: null }, { priceCents: t.priceCents, title: t.name });
  return {
    slug: t.slug,
    name: t.name,
    href: tcgplayerAffiliateUrl(t.url, region, "case-line"),
    price: tcgAdPrice(t.priceCents, region, t.fx),
    count: maths?.count ?? null,
    perBox: maths?.count && maths.perBoxCents ? tcgAdPrice(maths.perBoxCents, region, t.fx) : null,
  };
}
