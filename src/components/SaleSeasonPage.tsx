import { TitleAds } from "@/components/TitleAds";
import Link from "@/components/Link";
import { readPriceHistory, underOwnTypical } from "@/lib/price-history";
import { cache } from "react";
import type { Metadata } from "next";
import { Ago } from "@/components/Ago";
import { AnswerParts } from "@/components/AnswerLine";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { NoPreFooter } from "@/components/Ebay";
import { EbayStrip } from "@/components/EbayStrip";
import { Icon } from "@/components/Icon";
import { PreorderBanner } from "@/components/PreorderBanner";
import { ProductGrid } from "@/components/ProductGrid";
import { Empty, Section } from "@/components/Section";
import { saleAbout, saleCopy, saleDates, saleWhen, saleYear, SALE_SEASONS, type SaleSlug, saleIndexable } from "@/lib/sale-seasons";
import { dealsAnswer } from "@/lib/answer-lines";
import { cardsBySlugs, lastCheckedAt, tcgplayerTiles, type ProductCardData, type TcgplayerTile } from "@/lib/data";
import { BoxingDayDeals } from "@/components/BoxingDayDeals";
import { guideFor } from "@/content/guides";
import { boxingPush } from "@/lib/boxing-push";
import { FEATURE_MIN_USD_CENTS } from "@/lib/feature-floor";
import { belowMsrpUS, dealPct, dealsCopy, dealsInMarket, fitTitle, topDeals } from "@/lib/deals";
import { money, relativeDay, timeAgo } from "@/lib/format";
import { formatRelease } from "@/lib/release";
import { regionOrNotFound, type Market, type Region } from "@/lib/regions";
import { RRP_NOTE } from "@/lib/rrp";
import { itemListJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";

// /[region]/boxing-day, /[region]/january-sales and /[region]/lunar-new-year (DECISIONS.md, "Seasonal sale pages", 2026-11-02): one
// URL each, kept every year like /[region]/black-friday, with exactly its rows: today's products furthest under the median of the
// region's stores, their own 30-day typical price and, in the US, the MSRP. Never a "was" price, a countdown or an invented sale.
// The thin route files only pass the slug; nothing here is region-locked: every region has its own copy of each page.

const TAKE = 36;
const getDeals = cache((market: Market) => dealsInMarket(market, { take: TAKE }));

export async function saleMetadata(slug: SaleSlug, { params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const deals = await getDeals(r.market);
  const best = deals.length ? Math.max(...deals.map(dealPct)) : null;
  const year = saleYear(slug, new Date().toISOString().slice(0, 10));
  return {
    ...pageMeta({
      title: saleCopy.title(slug, r, year),
      description: saleCopy.description(slug, r, deals.length, best),
      path: `/${r.region}/${slug}`,
      alternates: regionAlternates(r.region, `/${slug}`),
    }),
    title: fitTitle(saleCopy.title(slug, r, year)),
    ...(saleIndexable(slug, new Date().toISOString().slice(0, 10)) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** The guide beside the Boxing Day page: after-Christmas in the US, none where Boxing Day is not shopped. */
const boxingGuide = (region: Region): string | null =>
  ["magic-boxing-day-sales-2026", "magic-after-christmas-sales-2026"].find((g) => guideFor(g, region)) ?? null;

export async function SaleSeasonPage({ slug, params }: { slug: SaleSlug; params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const today = new Date().toISOString().slice(0, 10);
  const year = saleYear(slug, today);
  const dates = saleDates(slug, year);
  const name = SALE_SEASONS[slug].name;
  const us = r.market === "US";
  const [deals, checked, msrp] = await Promise.all([getDeals(r.market), lastCheckedAt(r.market), us ? belowMsrpUS(8) : Promise.resolve([] as ProductCardData[])]);
  const best = deals.length ? Math.max(...deals.map(dealPct)) : null;
  // Boxing Day (owner, 2026-12-25): the bold band and its TCGplayer and eBay tiles lead this page too.
  const push = slug === "boxing-day" ? boxingPush() : null;
  const tiles: TcgplayerTile[] = push ? await tcgplayerTiles({ take: 12, minCents: FEATURE_MIN_USD_CENTS }).catch(() => []) : [];
  // Under its own recent typical price (lib/price-history.ts): only products with a week or more of daily snapshots here.
  const history = readPriceHistory();
  const under = history ? underOwnTypical(history, r.market, { days: 30, minPct: 10, take: 12 }) : [];
  const underCards = await cardsBySlugs(r.market, under.map((u) => u.slug));
  const over = !!dates && today > dates.end;
  const answer = dealsAnswer(r, topDeals(deals), checked);
  const strip = <EbayStrip region={r.region} context="sealed" placement="listings-deals" search={{ kind: "sealed", query: "" }} />;
  const ld = deals.length ? itemListJsonLd({ name: saleCopy.h1(slug, r), path: `/${r.region}/${slug}`, items: deals.map((p) => ({ path: `/${r.region}/p/${p.slug}`, name: p.name, image: p.imageUrl })) }) : null;

  return (
    <div className="page py-8">
      {deals.length < 12 && <NoPreFooter />}
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { href: `/${r.region}/deals`, label: "Deals" }, { label: name }]} />
      <header className="max-w-3xl">
        <div className="eyebrow flex items-center gap-1.5">
          <Icon name="tag" size={14} /> {name} {year} · {r.name}
        </div>
        <h1 className="mt-2 page-title">{saleCopy.h1(slug, r)}</h1>
        {/* Today's two best, each with its price and the day, then when the sale is (2026-12-22): what the page is stands under the grid. */}
        <p className="page-lead mt-3" data-answer={answer.length > 0 ? "" : undefined}>
          {answer.length > 0 && (
            <>
              <AnswerParts parts={answer} />{" "}
            </>
          )}
          {saleWhen(slug, year)}
          {over && ` ${name} ${year} is over; the page keeps updating until next year’s.`} Prices checked{" "}
          {checked ? <Ago iso={checked.toISOString()} initial={timeAgo(checked)} /> : "every six hours"}.
        </p>
        {deals.length > 0 && (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-open-soft px-3 py-1 text-sm font-semibold text-open">
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            {dealsCopy.summary(deals.length, best)}
          </p>
        )}
      </header>
      <TitleAds />

      {push && <BoxingDayDeals r={r} push={push} deals={deals} total={deals.length} capped={deals.length >= TAKE} tiles={tiles} grid={false} className="mt-8" />}

      <Section id="biggest-gaps" title="Furthest under the median today" kicker="Every product type, biggest gap first">
        {deals.length ? (
          <ProductGrid products={deals} region={r.region} eager={4} strip={strip} />
        ) : (
          <>
            <Empty
              actions={[
                { href: `/${r.region}/cheapest-packs`, label: "Cheapest per pack" },
                { href: `/${r.region}/deals`, label: "All deals" },
              ]}
            >
              No product is at least 10% under the median of three or more {r.adjective} stores right now. The page fills in as soon as one is.
            </Empty>
            <div className="mt-6 empty:hidden">{strip}</div>
          </>
        )}
        <p className="mt-4 text-sm leading-6 text-muted">
          {saleAbout(slug, year)} Stores set their own prices, so this page doesn’t guess at sales: it ranks the Magic sealed products whose cheapest
          in-stock price sits furthest under the median of the {r.adjective} stores that have them. Every listing is read about every six hours.
        </p>
        <p className="mt-3 text-sm leading-6 text-muted">
          “Under the median” compares a product’s cheapest in-stock price with the middle price of the {r.adjective} stores that have it in stock today (three or more
          stores, at least 10% under, never under half: that is a misfiled listing). Prices exclude shipping; check the store’s delivery cost and returns policy
          before you buy.
        </p>
      </Section>

      {underCards.length > 0 && (
        <Section id="under-typical" title="Under their own 30-day typical price" kicker="From our daily price snapshots">
          <ol className="grid gap-2">
            {under
              .filter((u) => underCards.some((c) => c.slug === u.slug))
              .map((u) => {
                const c = underCards.find((x) => x.slug === u.slug)!;
                return (
                  <li key={u.slug} className="card flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                    <Link href={`/${r.region}/p/${u.slug}`} prefetch={false} className="min-w-0 font-semibold hover:text-brand">
                      {c.name}
                    </Link>
                    <span className="tabular text-sm">
                      <b className="font-display text-base">{money(u.cents, r.market)}</b> <span className="text-muted">vs {money(u.typical, r.market)} typical</span>{" "}
                      <span className="font-semibold text-open">{u.pct}% under</span>
                    </span>
                  </li>
                );
              })}
          </ol>
          <p className="mt-3 text-sm leading-6 text-muted">
            The typical price is the median of the product’s cheapest in-stock price over the last 30 days of our daily snapshots (a week of snapshots at
            least). It describes what stores asked on those days, not what any store will charge next.
          </p>
        </Section>
      )}

      {us && msrp.length > 0 && (
        <Section id="below-msrp" title="Under US MSRP today" kicker="Wizards of the Coast's announced US list price">
          <ProductGrid products={msrp} region={r.region} />
          <p className="mt-3 text-xs text-muted">{RRP_NOTE}</p>
        </Section>
      )}

      <section aria-labelledby="season-more" className="mt-14 max-w-3xl">
        <h2 id="season-more" className="font-display text-2xl font-bold tracking-tight">
          More ways to save this season
        </h2>
        <ul className="mt-4 grid gap-2 text-[15px] leading-6 text-muted">
          {slug === "boxing-day" && boxingGuide(r.region) && (
            <li>
              <Link href={`/${r.region}/guides/${boxingGuide(r.region)}`} prefetch={false} className="font-semibold text-brand hover:underline">
                Is it cheaper than Black Friday?
              </Link>{" "}
              — each popular box’s price today beside its Black Friday price in {r.inName}, and the card shops with a sale of their own.
            </li>
          )}
          <li>
            <Link href={`/${r.region}/cheapest-packs`} prefetch={false} className="font-semibold text-brand hover:underline">
              Cheapest per pack
            </Link>{" "}
            — every product ranked by its price ÷ booster packs inside, so a Play Booster box, a Collector box and a bundle compare like for like.
          </li>
          <li>
            <Link href={`/${r.region}/black-friday`} prefetch={false} className="font-semibold text-brand hover:underline">
              Black Friday deals
            </Link>{" "}
            — the same deals, through Black Friday and Cyber Monday.
          </li>
          <li>
            <Link href={`/${r.region}/deals`} prefetch={false} className="font-semibold text-brand hover:underline">
              All deals by product type
            </Link>{" "}
            — the same rule as this page, split into booster boxes, Collector boxes, bundles and more.
          </li>
          <li>
            <Link href={`/${r.region}/this-week`} prefetch={false} className="font-semibold text-brand hover:underline">
              This week
            </Link>{" "}
            — sets releasing soon and just out, with their cheapest boxes and bundles.
          </li>
          <li>
            <Link href={`/${r.region}/tools/value-checker`} prefetch={false} className="font-semibold text-brand hover:underline">
              Value checker
            </Link>{" "}
            — see where a price you were offered sits against today’s stores.
          </li>
        </ul>
        <div className="mt-6">
          <PreorderBanner region={r.region} today={today} />
        </div>
      </section>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
    </div>
  );
}
