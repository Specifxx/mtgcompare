import { BoxingLanding } from "@/components/boxing/BoxingLanding";
import "@/components/boxing/boxing.css";
import { withLivePrices, type BoxingItem, type BoxingRegion } from "@/components/boxing/types";
import content from "@/content/boxing-day.json";
import { cardsBySlugs } from "@/lib/data";
import type { Market } from "@/lib/regions";
import { pageMeta } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

// Boxing Day for every region on one page (owner, 2026-12-26: the page our posts link to, with a link picture that says Boxing Day).
// A region's own list of deals stays at /<region>/boxing-day, linked under its prices. Kept by the CDN like every page (next.config.js).
export const dynamic = "force-dynamic";

const ITEMS = content.items as unknown as BoxingItem[];

export const metadata = pageMeta({
  title: "Boxing Day Magic deals: today against Black Friday",
  description: "Boxing Day prices for Magic boxes in the US, Canada, the UK, Europe, Australia and New Zealand, each beside its lowest Black Friday price. Pick your region.",
  path: "/boxing-day",
  image: `${SITE_URL}/bd26/share.jpg`,
});

export default async function Page() {
  const regions = [...new Set(ITEMS.flatMap((i) => Object.keys(i.r)))] as BoxingRegion[];
  const live = new Map<string, number>();
  await Promise.all(
    regions.map(async (r) => {
      for (const c of await cardsBySlugs(r as Market, ITEMS.map((i) => i.slug))) if (c.lowestPriceCents) live.set(`${r}:${c.slug}`, c.lowestPriceCents / 100);
    }),
  );
  return (
    <BoxingLanding
      game={content.game}
      items={withLivePrices(ITEMS, (slug, r) => live.get(`${r}:${slug}`) ?? null)}
      poster={content.poster}
      lights={content.lights as [string, string, string]}
      href={(i, r) => `/${r.toLowerCase()}/p/${i.slug}`}
      more={(r) => ({ href: `/${r.toLowerCase()}/boxing-day`, label: `Every Boxing Day deal in ${{ US: "the US", CA: "Canada", UK: "the UK", EU: "Europe", AU: "Australia", NZ: "New Zealand" }[r]}` })}
    />
  );
}
