import type { Metadata } from "next";
import { cache } from "react";
import Link from "@/components/Link";
import { AnswerLine } from "@/components/AnswerLine";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Empty, Section } from "@/components/Section";
import { StockRow } from "@/components/StockRow";
import { TitleAds } from "@/components/TitleAds";
import { marketAnswer } from "@/lib/answer-lines";
import { lastCheckedAt, regionOverview } from "@/lib/data";
import { money, plural } from "@/lib/format";
import { nextSet, shortDate } from "@/lib/hub-copy";
import { thumb } from "@/lib/images";
import { BOARD_DAYS, TALLY_STORES } from "@/lib/market-board";
import { BOARD_TYPES, marketSets, type SetRow } from "@/lib/market-data";
import { detailIndexed } from "@/lib/index-tiers";
import { REGION_LIST, regionOrNotFound, type Market, type RegionInfo } from "@/lib/regions";
import { isPreorderSet } from "@/lib/release";
import { itemListJsonLd, jsonLd, pageMeta, regionAlternates } from "@/lib/seo";
import { marketThin } from "@/lib/section-thin";
import { backInStockData } from "@/lib/stock-data";
import { seoCopy, seoTitleText } from "@/lib/seo-titles";
import { storesInMarket } from "@/lib/stores";
import { RegionLine } from "@/components/RegionLine";

// /<region>/market (owner, 2027-01-02, after CardWatch's market page): the week in one page. How many products cost less and more than
// a week ago, every current set's boxes and bundle with its change, the week's biggest moves, what is in stock again and what is next.
// The tally and the set table read the shops' own prices only (lib/market-board.ts). Each block links to its full page.
// Rendered per request and kept by Vercel's CDN for a day (next.config.js CDN_PAGES), never ISR; reads no cookie.
export const dynamic = "force-dynamic";

const board = cache(async (market: Market) => {
  const [sets, back, overview, checked] = await Promise.all([marketSets(market), backInStockData(market, 6), regionOverview(market), lastCheckedAt(market)]);
  return { ...sets, back, overview, checked };
});

export async function generateMetadata({ params }: { params: { region: string } }): Promise<Metadata> {
  const r = regionOrNotFound(params.region);
  const title = seoCopy.marketTitle(r);
  const { rows } = await board(r.market);
  return {
    ...pageMeta({ title: seoTitleText(title), description: seoCopy.marketDescription(r), path: `/${r.region}/market`, alternates: regionAlternates(r.region, "/market", REGION_LIST.filter((x) => detailIndexed(x.region))), noindex: !detailIndexed(r.region) || marketThin(rows.length) }),
    title,
  };
}

export default async function MarketPage({ params }: { params: { region: string } }) {
  const r = regionOrNotFound(params.region);
  const { moves, back, overview, checked, tally, rows } = await board(r.market);
  const now = new Date();
  const next = nextSet(now);
  const tiles = [
    { k: "Products in stock", v: overview.inStock.toLocaleString("en-US"), sub: `of ${overview.products.toLocaleString("en-US")} tracked`, href: `/${r.region}/sealed` },
    ...(tally
      ? [
          { k: "Cheaper than a week ago", v: tally.cheaper.toLocaleString("en-US"), sub: `of ${tally.compared.toLocaleString("en-US")} compared`, href: `/${r.region}/price-moves#down` },
          { k: "Dearer than a week ago", v: tally.dearer.toLocaleString("en-US"), sub: `${tally.level.toLocaleString("en-US")} about the same`, href: `/${r.region}/price-moves#up` },
        ]
      : []),
    ...(next ? [{ k: "Next set", v: shortDate(next.releaseDate), sub: next.name, href: `/${r.region}/releases` }] : []),
  ];
  const top = [...moves.down.slice(0, 3), ...moves.up.slice(0, 3)];
  const ld = rows.length ? itemListJsonLd({ name: `Magic sets on the market in ${r.inName}`, path: `/${r.region}/market`, items: rows.map(({ set, cells }) => ({ path: `/${r.region}/sets/${set.slug}`, name: set.name, image: cells.find(Boolean)?.image })) }) : null;
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: `/${r.region}`, label: r.name }, { label: "Market" }]} />
      <div className="max-w-3xl">
        <div className="eyebrow">Market · {r.name}</div>
        <h1 className="mt-2 page-title">Magic sealed market in {r.inName} this week</h1>
        <AnswerLine parts={marketAnswer(r, tally, rows[0]?.cells[0] ? { name: `${rows[0].set.name} Play Booster box`, cents: rows[0].cells[0].week.cents } : null, checked)} stores={storesInMarket(r.market).length} adjective={r.adjective} />
        <RegionLine />
        <TitleAds />
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.k} className="card relative p-4 sm:p-5">
            <dt className="text-sm font-medium text-muted">
              <Link href={t.href} prefetch={false} className="after:absolute after:inset-0 hover:text-brand">
                {t.k}
              </Link>
            </dt>
            <dd className="tabular mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">{t.v}</dd>
            <dd className="mt-0.5 text-xs text-muted">{t.sub}</dd>
          </div>
        ))}
      </dl>

      <Section id="sets" title="Set by set" kicker={`Lowest shop price and its change in ${BOARD_DAYS} days`} href={`/${r.region}/sets`} linkLabel="All sets" className="mt-12 sm:mt-14">
        {rows.length ? <SetBoard r={r} rows={rows} now={now} /> : <Empty actions={[{ href: `/${r.region}/sealed`, label: "All sealed" }]}>No current set has a shop price in {r.inName} right now.</Empty>}
      </Section>

      {top.length > 0 && (
        <Section id="moves" title="Biggest moves this week" kicker="Popular sets, prices before shipping" href={`/${r.region}/price-moves`} linkLabel="All price moves" className="mt-12 sm:mt-14">
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]">
            {top.map(({ card, move }) => (
              <li key={card.slug}>
                <StockRow p={card} r={r} extra={<Change pct={move.pct} />} />
              </li>
            ))}
          </ol>
        </Section>
      )}

      {back.items.length > 0 && (
        <Section id="stock" title="In stock again" kicker="No shop had it in an earlier daily check" href={`/${r.region}/back-in-stock`} linkLabel="Everything that returned" className="mt-12 sm:mt-14">
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))]">
            {back.items.map(({ card }) => (
              <li key={card.slug}>
                <StockRow p={card} r={r} />
              </li>
            ))}
          </ol>
        </Section>
      )}

      <nav aria-label="More on the market" className="mt-12 flex flex-wrap gap-2 text-sm">
        {[
          { href: `/${r.region}/releases`, label: "Release calendar" },
          { href: "/events", label: "Events near you" },
          { href: `/${r.region}/deals`, label: "Deals" },
          { href: `/${r.region}/out-of-print`, label: "Older sets in stock" },
          ...(r.region === "us" ? [{ href: "/price-report", label: "Monthly price report" }] : []),
          { href: `/${r.region}/guides`, label: "Guides" },
        ].map((l) => (
          <Link key={l.href} href={l.href} prefetch={false} className="chip min-h-11">
            {l.label}
          </Link>
        ))}
      </nav>
      <p className="mt-6 max-w-3xl text-sm text-muted">
        The tally and the set table read {r.adjective} shops’ own in-stock prices, before shipping, in {r.currency}; a product counts in the tally when {TALLY_STORES} or more shops had it both today and {BOARD_DAYS} days ago. They say what the shelves did, not
        where prices go next. <Link href="/methodology" prefetch={false} className="font-semibold text-brand-strong hover:underline">How we check prices</Link>.
      </p>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
    </div>
  );
}

function Change({ pct }: { pct: number | null }) {
  if (pct == null) return <span className="text-[11px] text-faint">new this week</span>;
  if (pct === 0) return <span className="text-[11px] font-medium text-muted">no change</span>;
  return (
    <span className={`tabular whitespace-nowrap text-[11px] font-semibold ${pct > 0 ? "text-sold" : "text-open"}`}>
      {pct > 0 ? "▲" : "▼"} {Math.abs(pct)}%
    </span>
  );
}

/** Each current set: its boxes and bundle at the shops. Cards on a phone (a label beside each price), a table from md. */
function SetBoard({ r, rows, now }: { r: RegionInfo; rows: SetRow[]; now: Date }) {
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm">
        <thead className="hidden border-b border-line text-left text-[11px] font-semibold uppercase tracking-wide text-faint md:table-header-group">
          <tr>
            <th scope="col" className="px-5 py-2.5">Set</th>
            {BOARD_TYPES.map((t) => (
              <th key={t} scope="col" className="px-3 py-2.5">{t}</th>
            ))}
            <th scope="col" className="px-5 py-2.5 text-right">In stock</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ set, cells, count }) => {
            const img = thumb(cells.find((c) => c?.image)?.image, 200);
            return (
              <tr key={set.code} className="block px-4 py-4 md:table-row md:p-0">
                <th scope="row" className="block text-left font-semibold md:table-cell md:px-5 md:py-3">
                  <span className="flex items-center gap-3">
                    {img && (
                      <span className="plate flex h-12 w-12 shrink-0 items-center justify-center">
                        <img src={img} alt={`Magic ${set.name} sealed product`} width={48} height={48} loading="lazy" decoding="async" className="h-full w-full object-contain p-1 mix-blend-multiply" />
                      </span>
                    )}
                    <span>
                      <Link href={`/${r.region}/sets/${set.slug}`} prefetch={false} className="inline-flex min-h-10 items-center hover:text-brand">
                        {set.name}
                      </Link>
                      {isPreorderSet(set.code, now) && <span className="tag ml-1.5">Pre-order</span>}
                    </span>
                  </span>
                </th>
                {cells.map((c, i) => (
                  <td key={BOARD_TYPES[i]} className={`${c ? "flex" : "hidden"} items-center justify-between gap-3 py-1 md:table-cell md:px-3 md:py-3`}>
                    <span className="shrink-0 text-muted md:hidden">{BOARD_TYPES[i]}</span>
                    {c ? (
                      <Link href={`/${r.region}/p/${c.slug}`} prefetch={false} className="inline-flex min-h-10 flex-wrap items-center justify-end gap-x-2 hover:text-brand md:flex-col md:items-start md:justify-center">
                        <span className="tabular font-semibold">From {money(c.week.cents, r.market)}</span>
                        <span className="flex items-center gap-x-1.5 text-xs text-muted">
                          <Change pct={c.week.pct} /> · {plural(c.week.stores, "store")}
                        </span>
                      </Link>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </td>
                ))}
                <td className="flex items-center justify-between gap-3 pt-1 md:table-cell md:px-5 md:py-3 md:text-right">
                  <span className="text-muted md:hidden">In stock</span>
                  <span className="tabular">{count ? `${count.inStock} of ${plural(count.products, "product")}` : "—"}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
