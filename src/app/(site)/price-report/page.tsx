import { TitleAds } from "@/components/TitleAds";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CopyCredit } from "@/components/CopyCredit";
import { Empty } from "@/components/Section";
import { money, plural } from "@/lib/format";
import { changeWords, duringBlackFriday, loadPriceReport, MIN_DAYS, MIN_SELLERS, monthOf, REPORT_MONTHS, WINDOW_DAYS, type PriceReport, type ReportGroup, type ReportRow } from "@/lib/price-report";
import { formatRelease } from "@/lib/release";
import { jsonLd, ORG_ID, pageMeta } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { storesInMarket } from "@/lib/stores";

// /price-report: one dated page anybody can quote (lib/price-report.ts says how each figure is made). US dollars, one address, redone with
// each import: the month is in the title and the day in the first sentence. Kept by the CDN (next.config.js), never ISR; reads no cookie.
export const dynamic = "force-dynamic";

/** A product is named as the biggest rise or fall only with this many shops behind its price: two sellers of an old box are not news. */
const NAMED_SELLERS = 5;

const load = cache(() => loadPriceReport());
const usd = (c: number) => money(c, "US");
const link = "font-semibold text-brand-strong hover:underline";

export async function generateMetadata(): Promise<Metadata> {
  const r = await load();
  const month = r ? ` (${monthOf(r.through)})` : "";
  const boxes = r?.groups.find((g) => g.key === "boxes");
  return pageMeta({
    title: `Magic booster box price report${month}`,
    description: `What ${r?.products ?? "current"} Magic booster boxes, Bundles and Commander decks cost in the US now, against 30 and 60 days before.${
      boxes?.median30 != null ? ` Play Booster boxes: ${changeWords(boxes.median30)} in 30 days.` : ""
    } Free to quote.`,
    path: "/price-report",
  });
}

/** The first sentence, which is all an assistant's index keeps: the answer, the country and the day. */
function lead(r: PriceReport): string {
  const said = r.groups.filter((g) => g.median30 != null).map((g) => `${g.plural} are ${changeWords(g.median30!)}`);
  const list = said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0];
  return list ? `Magic ${list} in the US over the 30 days to ${formatRelease(r.through)}.` : `Magic sealed prices in the US on ${formatRelease(r.through)}.`;
}

export default async function PriceReportPage() {
  const r = await load();
  if (!r || !r.products)
    return (
      <div className="page py-8">
        <h1 className="page-title">Magic sealed price report</h1>
        <div className="mt-8">
          <Empty actions={[{ href: "/us/sealed", label: "Today’s prices" }]}>The price history can&rsquo;t be read right now, so there is no report to show.</Empty>
        </div>
      </div>
    );
  const month = monthOf(r.through);
  const all = r.groups.flatMap((g) => g.rows).filter((x) => x.pct30 != null && x.sellers >= NAMED_SELLERS);
  const up = [...all].sort((a, b) => b.pct30! - a.pct30!)[0];
  const down = [...all].sort((a, b) => a.pct30! - b.pct30!)[0];
  const ld = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${SITE_URL}/price-report#dataset`,
    name: `Magic sealed price report, ${month}`,
    description: `Typical lowest in-stock US price of ${r.products} current Magic: The Gathering Play and Collector Booster boxes, Bundles and Commander decks, with the same figure 30 and 60 days before.`,
    url: `${SITE_URL}/price-report`,
    dateModified: r.through,
    temporalCoverage: `${r.since}/${r.through}`,
    spatialCoverage: "United States",
    creator: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    isAccessibleForFree: true,
    license: { "@type": "CreativeWork", name: `Free for any use, with a visible link back to ${SITE_NAME}` },
    distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}/price-report.csv` }],
  };
  return (
    <div className="page py-8">
      <Breadcrumbs items={[{ href: "/", label: SITE_NAME }, { label: "Price report" }]} />
      <header className="max-w-3xl">
        <div className="eyebrow">United States · {month}</div>
        <h1 className="mt-2 page-title">Magic sealed price report, {month}</h1>
        <p className="page-lead mt-3" data-answer="">
          {lead(r)}{" "}
          {up && up.pct30! > 0 && (
            <>
              Of what is already out, the biggest rise is {up.name}, up {up.pct30}% to {usd(up.now)}.{" "}
            </>
          )}
          {down && down.pct30! < 0 && (
            <>
              The biggest fall is {down.name}, down {Math.abs(down.pct30!)}% to {usd(down.now)}.
            </>
          )}
        </p>
        <p className="mt-3 text-sm text-muted">
          {plural(r.products, "product")} from sets released since {formatRelease(minReleased(r))}, read every day at {storesInMarket("US").length} US shops.{" "}
          <a href="/price-report.csv" className={link}>
            Download the table (CSV)
          </a>
        </p>
        {duringBlackFriday(r.through) && <p className="mt-2 text-sm text-muted">The prices of 30 days before fall in Black Friday week, when many shops ran sales.</p>}
      </header>
      <TitleAds />

      <dl className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {r.groups.map((g) => (
          <div key={g.key} className="rounded-2xl border border-line bg-surface p-4">
            <dt className="text-sm text-muted">{g.title}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{g.median30 == null ? "No figure yet" : signed(g.median30)}</dd>
            <dd className="mt-1 text-xs text-muted">{g.median30 == null ? "" : `in 30 days, the middle of ${plural(g.compared, "product")}`}</dd>
          </div>
        ))}
      </dl>

      {r.launches.length > 0 && (
        <section className="mt-12" aria-labelledby="launch">
          <h2 id="launch" className="mb-2 text-xl font-semibold">
            Release week against now
          </h2>
          <p className="mb-4 max-w-3xl text-sm text-muted">Sets that came out since our daily history began, {formatRelease(r.since)}.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className={HEAD}>
                <tr>
                  <th scope="col" className="px-2 py-2.5 sm:px-5">Product</th>
                  <th scope="col" className="px-2 py-2.5 sm:px-3 text-right">Release week</th>
                  <th scope="col" className="px-2 py-2.5 sm:px-3 text-right">Now</th>
                  <th scope="col" className="px-2 py-2.5 text-right sm:px-5">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {r.launches.map((x) => (
                  <tr key={x.slug}>
                    <Product slug={x.slug} name={x.name} sub={`Out ${formatRelease(x.released)}`} />
                    <td className="px-2 py-2.5 sm:px-3 text-right tabular-nums">{usd(x.launch)}</td>
                    <td className="px-2 py-2.5 sm:px-3 text-right tabular-nums">{usd(x.now)}</td>
                    <Change v={x.pct} last />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {r.groups.map((g) => (
        <GroupTable key={g.key} g={g} />
      ))}
      {r.preorders.length > 0 && <GroupTable g={{ key: "preorders", title: "On pre-order", rows: r.preorders }} note="Not out yet, so not counted in any figure above." />}

      <section className="mt-12 max-w-3xl" aria-labelledby="method">
        <h2 id="method" className="text-xl font-semibold">
          How the figures are made
        </h2>
        <div className="mt-3 space-y-3 text-[15px] leading-7 text-ink/90">
          <p>
            Every day {SITE_NAME} records the cheapest in-stock price of each product at the US shops it reads. The price here is the middle one of {WINDOW_DAYS} days, so a price that stood
            for a day or two does not move it. A day counts only with {MIN_SELLERS} or more sellers in stock, and a figure needs {MIN_DAYS} such days. Where we don&rsquo;t have that, the cell is empty.
          </p>
          <p>
            Prices are in US dollars before shipping and tax. TCGplayer, eBay and Amazon prices are not used. The report covers sets released in the last {REPORT_MONTHS} months. It says what shops asked, and nothing about where prices will go.
            More on how we read shops is in <Link href="/methodology" prefetch={false} className={link}>our methodology</Link>.
          </p>
        </div>
        <h2 className="mt-10 text-xl font-semibold">Quote it freely</h2>
        <p className="mt-3 text-[15px] leading-7 text-ink/90">
          Use any figure, table or the <a href="/price-report.csv" className={link}>CSV file</a> anywhere, with a link to this page. The page is redone
          every day, so give the date.
        </p>
        <CopyCredit text={`${SITE_NAME} price report, ${formatRelease(r.through)}: ${SITE_URL}/price-report`} />
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
    </div>
  );
}

const HEAD = "border-b border-line text-left text-[11px] font-semibold uppercase tracking-wide text-faint";
const signed = (p: number) => (p === 0 ? "0%" : `${p > 0 ? "+" : "−"}${Math.abs(p)}%`);
const minReleased = (r: PriceReport) => r.groups.flatMap((g) => g.rows).reduce((m, x) => (x.released < m ? x.released : m), r.through);

function Product({ slug, name, sub }: { slug: string; name: string; sub: string }) {
  return (
    <th scope="row" className="min-w-[7.25rem] px-2 py-2.5 text-left font-semibold sm:px-5">
      <Link href={`/us/p/${slug}`} prefetch={false} className="hover:text-brand">
        {name}
      </Link>
      <span className="block text-xs font-normal text-muted">{sub}</span>
    </th>
  );
}

function Change({ v, last, wide }: { v: number | null; last?: boolean; wide?: boolean }) {
  return <td className={`whitespace-nowrap px-2 py-2.5 sm:px-3 text-right font-semibold tabular-nums ${last ? "sm:pr-5" : ""} ${wide ? "hidden sm:table-cell" : ""}`}>{v == null ? <span className="font-normal text-faint">no figure</span> : signed(v)}</td>;
}

function GroupTable({ g, note }: { g: Pick<ReportGroup, "title" | "rows"> & { key: string }; note?: string }) {
  const cents = (c: number | null) => (c == null ? <span className="text-faint">no figure</span> : usd(c));
  return (
    <section className="mt-12" aria-labelledby={g.key}>
      <h2 id={g.key} className="mb-4 text-xl font-semibold">
        {g.title}
      </h2>
      {note && <p className="-mt-2 mb-4 text-sm text-muted">{note}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={HEAD}>
            <tr>
              <th scope="col" className="px-2 py-2.5 sm:px-5">Product</th>
              <th scope="col" className="px-2 py-2.5 sm:px-3 text-right">Now</th>
              <th scope="col" className="px-2 py-2.5 sm:px-3 text-right">30 days before</th>
              <th scope="col" className="px-2 py-2.5 sm:px-3 text-right">Change</th>
              <th scope="col" className="hidden px-2 py-2.5 sm:px-3 text-right sm:table-cell">60 days before</th>
              <th scope="col" className="hidden px-2 py-2.5 sm:px-3 text-right sm:table-cell">Change</th>
              <th scope="col" className="hidden px-2 py-2.5 text-right sm:table-cell sm:px-5">In stock at</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {g.rows.map((x: ReportRow) => (
              <tr key={x.slug}>
                <Product slug={x.slug} name={x.name} sub={`Out ${formatRelease(x.released)}`} />
                <td className="px-2 py-2.5 sm:px-3 text-right tabular-nums">{usd(x.now)}</td>
                <td className="px-2 py-2.5 sm:px-3 text-right tabular-nums">{cents(x.ago30)}</td>
                <Change v={x.pct30} />
                <td className="hidden px-2 py-2.5 sm:px-3 text-right tabular-nums sm:table-cell">{cents(x.ago60)}</td>
                <Change v={x.pct60} wide />
                <td className="hidden px-2 py-2.5 text-right tabular-nums text-muted sm:table-cell sm:px-5">{plural(x.sellers, "seller")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
