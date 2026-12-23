import { ogCard } from "@/lib/og-card";
import { productPage } from "@/lib/data";
import { money } from "@/lib/format";
import { isRegion, REGIONS } from "@/lib/regions";
import { offerStock } from "@/lib/sealed-offers";
import { priceGap } from "@/lib/share-link";
import { photoCard, plateData } from "@/lib/og/photo-card";
import { drawablePhoto } from "@/lib/images";

// /og/p/<region>/<slug>: a product's share card (2026-11-02, word of mouth), its og:image when the region shows a real
// price gap: the cheapest and dearest in-stock store price and how much less (lib/share-link.ts). Drawn per request from
// the public data files and kept by Vercel's CDN for a day, like the product page; never ISR, nothing prerendered. Only
// links someone shares are ever fetched. A product with a photo draws the photo card (lib/og/photo-card.tsx, owner 2026-12-09: Reddit
// thumbnails must show the product): its cheapest in-stock store price, or no price at all. Without a photo, a real gap draws the text card. An unknown product or no gap draws the site's plain card, never invented prices.
export const dynamic = "force-dynamic";

const CDN = "public, s-maxage=604800, stale-while-revalidate=86400";
const MISSED = "public, s-maxage=60";

export async function GET(_req: Request, { params }: { params: { region: string; slug: string } }) {
  const r = isRegion(params.region) ? REGIONS[params.region] : null;
  const p = r ? await productPage(params.slug, r.market).catch(() => null) : null;
  const open = p ? p.offers.filter((o) => !o.marketplace && offerStock(o) === "open") : [];
  const gap = priceGap(open.map((o) => ({ priceCents: o.priceCents, storeName: o.storeName })));
  const photo = r && p && drawablePhoto(p.imageUrl) ? await plateData(p.imageUrl) : null;
  const stores = new Set(open.map((o) => o.storeName)).size;
  const cheapest = open.filter((o) => o.priceCents > 0).sort((a, b) => a.priceCents - b.priceCents)[0];
  // The import's own median of the in-stock store prices, the figure the page shows.
  const typical = p?.stats.find((s) => s.market === r?.market)?.medianOpenCents ?? null;
  const name = p && p.name.length > 60 ? `${p.name.slice(0, 58)}…` : p?.name;
  const shown =
    r && p && photo
      ? await photoCard({
          photo,
          name: p.name,
          best: cheapest ? { price: money(cheapest.priceCents, r.market), store: cheapest.storeName } : null,
          compared:
            stores >= 3 && typical
              ? `${stores} ${r.adjective} stores in stock · median ${money(typical, r.market)}`
            : stores
              ? `${stores} ${r.adjective} ${stores === 1 ? "store" : "stores"} in stock`
              : `${r.adjective} stores compared daily`,
          chips: cheapest ? ["Checked daily", `Prices in ${r.currency}`] : [`Prices in ${r.currency}`],
        }).catch((e) => {
          console.error(`[og] the photo of ${p.slug} could not be drawn`, e);
          return null;
        })
      : null;
  const res =
    shown ??
    (r && p && gap
      ? ogCard({
          tag: r.name,
          lines: [
            [name!, false],
            [`${money(gap.low.priceCents, r.market)} at ${gap.low.storeName}`, true],
            [`up to ${money(gap.high.priceCents, r.market)} elsewhere`, false],
          ],
          size: name!.length > 34 ? 44 : 52,
          sub: `${gap.pct}% less · ${gap.sellers} ${r.adjective} stores compared`,
          chips: [`Prices in ${r.currency}`, "In stock, checked daily"],
        })
      : ogCard({ lines: [["Compare Magic", false], ["sealed prices", true]], sub: "Booster boxes, Collector boxes, bundles and more", chips: [] }));
  // A photo we wanted and could not fetch or draw (a timeout, a 403) leaves a card without it: held one minute, never a day, so the next
  // fetch (Reddit's crawler freezes the first thumbnail it gets) tries the photo again.
  const missed = !!p && drawablePhoto(p.imageUrl) && !shown;
  res.headers.set("Cache-Control", missed ? "public, max-age=60" : "public, max-age=3600");
  res.headers.set("CDN-Cache-Control", missed ? MISSED : CDN);
  res.headers.set("Vercel-CDN-Cache-Control", missed ? MISSED : CDN);
  return res;
}
