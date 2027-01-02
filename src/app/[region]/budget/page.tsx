import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import { cache } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BudgetShopper } from "@/components/BudgetShopper";
import { cardOpen } from "@/lib/compact";
import { marketProducts } from "@/lib/data";
import { BUDGET_STYLES, SAVING_FULL_AT, SAVING_POINTS, SPEND_AT_LEAST, STORES_FULL_AT, STORES_POINTS, STYLE_LABEL, type BudgetItem } from "@/lib/budget";
import { regionOrNotFound, type Market } from "@/lib/regions";
import { pageMeta, regionAlternates } from "@/lib/seo";
import { RegionLine } from "@/components/RegionLine";

// /[region]/budget: the budget shopper (lib/budget.ts). Pick a budget, a style and a type, get up to five products to look at, each with
// a Deal Score whose formula is printed below. Reads the market's products once (the same loader the browse page uses), keeps the
// open ones, and ships at most 300 compact rows to the browser: the filtering is client-side, so the page stays one CDN-cached render.
// Rendered per request and kept by Vercel's CDN (next.config.js CDN_PAGES), never ISR; reads no cookie.
export const dynamic = "force-dynamic";

const MAX_ROWS = 300;

const load = cache(async (market: Market): Promise<BudgetItem[]> => {
  const rows = await marketProducts(market);
  return rows
    .filter((p) => cardOpen(p) && p.lowestPriceCents != null && p.lowestPriceCents > 0)
    .sort((a, b) => b.inStockStores - a.inStockStores || a.lowestPriceCents! - b.lowestPriceCents! || a.slug.localeCompare(b.slug))
    .slice(0, MAX_ROWS)
    .map((p) => ({ slug: p.slug, name: p.name, type: p.productType, setCode: p.setCode, lowestCents: p.lowestPriceCents!, medianCents: p.medianOpenCents, stores: p.inStockStores }));
});

export function generateMetadata({ params }: { params: { region: string } }): Metadata {
  const r = regionOrNotFound(params.region);
  return pageMeta({
    title: "Magic sealed budget shopper: what to buy for your money",
    description: `Pick a budget and a style and see up to five in-stock Magic sealed products in ${r.inName}, each with a Deal Score and the reason it was picked.`,
    path: `/${r.region}/budget`,
    alternates: regionAlternates(r.region, "/budget"),
  });
}

export default async function BudgetPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const items = await load(r.market);
  const types = Array.from(new Set(items.map((i) => i.type))).sort();
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { href: `/${r.region}/tools`, label: "Tools" }, { label: "Budget shopper" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">Budget shopper · {r.name}</div>
        <h1 className="mt-2 page-title">Magic sealed budget shopper</h1>
        <p className="page-lead mt-3">
          Pick what you want to spend and how much price evidence you want behind it. We show up to five sealed products in stock at stores in {r.inName} at or
          under that budget, leaving out anything under {Math.round(SPEND_AT_LEAST * 100)}% of it when something closer fits. It is a place to start looking, not a checkout: each product page has the stores&apos; own prices and links.
        </p>
        <RegionLine />
        <TitleAds />
      </header>
      {items.length === 0 ? (
        <p className="mt-8 text-muted">Nothing is in stock at a store we track in {r.inName} right now.</p>
      ) : (
        <BudgetShopper items={items} region={r.region} market={r.market} types={types} />
      )}
      <section className="mt-12 max-w-3xl text-sm leading-6 text-muted" aria-labelledby="how-score">
        <h2 id="how-score" className="font-display text-2xl font-bold tracking-tight">How the Deal Score works</h2>
        <p className="mt-2">
          The score is out of 100 and uses only numbers we show on the product page. Up to {SAVING_POINTS} points for how far the cheapest in-stock price sits under
          the median of the independent stores that have it ({Math.round(SAVING_FULL_AT * 100)}% under or more earns all {SAVING_POINTS}; a product with fewer than two
          stores has no median and earns none of these points). Up to {STORES_POINTS} points for how many stores have it in stock ({STORES_FULL_AT} or more earns all{" "}
          {STORES_POINTS}).
        </p>
        <p className="mt-2">
          Style is about how many stores back a price, and says nothing about later prices: {BUDGET_STYLES.map((s) => `${STYLE_LABEL[s].name} is ${STYLE_LABEL[s].rule}`).join("; ")}.
          Prices are the cheapest in stock today, in the market&apos;s own currency, before delivery; the product page shows delivered totals where stores state their postage.
        </p>
      </section>
    </div>
  );
}
