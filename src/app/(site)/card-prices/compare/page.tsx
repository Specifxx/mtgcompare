import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CardCompareForm } from "@/components/CardCompareForm";
import { FoundSets } from "@/components/FoundSets";
import { OutboundLink } from "@/components/OutboundLink";
import { Section } from "@/components/Section";
import { TitleAds } from "@/components/TitleAds";
import { AFFILIATE_NOTE_SHORT, REL_SPONSORED, REL_STORE, TCGPLAYER_RETAILER, ebayCardSearchUrl, ebayRetailer, tcgplayerAffiliateUrl } from "@/lib/affiliate";
import { FINISHES, gapWords, type CompareRow } from "@/lib/card-compare";
import { compareCard, compareDaily } from "@/lib/card-compare-data";
import { CARDS_HUB, cardImage, cardPath, readSets, tcgplayerCardUrl } from "@/lib/cards";
import { shortDate } from "@/lib/hub-copy";
import { cardKingdomUrl, cardmarketUrl, money } from "@/lib/ref-prices";
import { refReadAt } from "@/lib/ref-prices-data";
import { pageMeta } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

// Compare one card's price (owner, 2027-01-02; DECISIONS.md "A page that compares one card"): every printing of the card typed, at
// TCGplayer, Card Kingdom and Cardmarket, each in its own currency. Without a card it is the page search engines read: the staples
// priced every day and what the three prices mean. A page with a card in its address is noindex (a query page). No marketplace is
// called the cheapest. Rendered per request and kept by Vercel's CDN for a day; reads only data/.
export const dynamic = "force-dynamic";

const PATH = `${CARDS_HUB}/compare`;
const SHOWN = 30;
const A = "font-semibold text-brand hover:underline";
type Params = { searchParams: { card?: string | string[] } };
const asked = ({ searchParams }: Params) => (Array.isArray(searchParams.card) ? searchParams.card[0] : searchParams.card ?? "").slice(0, 80).trim();
const compareHref = (name: string) => `${PATH}?card=${encodeURIComponent(name)}`;

export function generateMetadata(props: Params): Metadata {
  if (asked(props)) return { title: "Compare one card's prices", robots: { index: false, follow: true } };
  return pageMeta({
    title: "Compare MTG Card Prices: TCGplayer, Card Kingdom, Cardmarket",
    description: "Type a Magic card and see every printing's price at TCGplayer, Card Kingdom and Cardmarket side by side, normal and foil. Free, updated daily.",
    path: PATH,
  });
}

function Price({ cents, currency, href, shop, paid = false, label }: { cents: number | null; currency: "USD" | "EUR"; href: string | null; shop: string; paid?: boolean; label: string }) {
  if (cents == null || !href) return <td className="py-2 pl-2 text-right text-muted">–</td>;
  return (
    <td className="tabular whitespace-nowrap py-2 pl-2 text-right">
      <span className="font-semibold">{money(cents, currency)}</span>
      <OutboundLink href={href} rel={paid ? REL_SPONSORED : REL_STORE} retailer={shop} placement={paid ? "card-compare" : "card-ref"} aria-label={`${label} at ${shop}`} className="ml-auto block w-fit py-1 text-xs text-brand hover:underline">
        link
      </OutboundLink>
    </td>
  );
}

function Prices({ r, label }: { r: CompareRow; label: string }) {
  return (
    <>
      <Price cents={r.tcg} currency="USD" href={tcgplayerAffiliateUrl(tcgplayerCardUrl(r.id), "us", "card-compare")} shop={TCGPLAYER_RETAILER} paid label={label} />
      <Price cents={r.ck} currency="USD" href={r.ckPath && cardKingdomUrl(r.ckPath)} shop="Card Kingdom" label={label} />
      <Price cents={r.cm} currency="EUR" href={r.cmId ? cardmarketUrl(r.cmId) : null} shop="Cardmarket" label={label} />
    </>
  );
}

function Head({ first }: { first: string }) {
  const th = "py-2 pl-2 text-right align-bottom font-medium";
  return (
    <thead>
      <tr className="border-b border-line text-left text-xs text-muted">
        <th scope="col" className="py-2 align-bottom font-medium">{first}</th>
        <th scope="col" className={th}>TCGplayer</th>
        <th scope="col" className={th}>Card Kingdom</th>
        <th scope="col" className={th}>Cardmarket</th>
      </tr>
    </thead>
  );
}

function Printings({ rows, head }: { rows: CompareRow[]; head: boolean }) {
  return (
    <table className="w-full text-sm">
      {head && <Head first="Printing" />}
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.id}-${r.f}`} className="border-b border-line">
            <th scope="row" className="py-2 text-left font-normal">
              <Link href={cardPath(r.set, r.s)} prefetch={false} className="flex items-center gap-3 hover:text-brand">
                <img src={cardImage(r.id)} alt={r.n} width={36} height={50} loading="lazy" decoding="async" className="hidden h-[50px] w-9 shrink-0 rounded object-contain sm:block" />
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">
                    {r.setName}
                    {r.no ? ` #${r.no}` : ""}
                  </span>
                  <span className="text-xs text-muted">{[FINISHES[r.f], r.treatment].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            </th>
            <Prices r={r} label={`${r.n}, ${r.setName}, ${FINISHES[r.f].toLowerCase()}`} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function CompareCardPage(props: Params) {
  const q = asked(props);
  const { generatedAt } = readSets();
  if (!generatedAt) notFound();
  const got = q ? compareCard(q) : null;
  const read = refReadAt();
  const updated = shortDate(generatedAt.slice(0, 10));
  const crumbs = [{ href: "/", label: SITE_NAME }, { href: CARDS_HUB, label: "Card prices" }, q ? { href: PATH, label: "Compare" } : { label: "Compare" }, ...(q ? [{ label: got?.name ?? q }] : [])];
  const low = got?.rows[0]?.tcg;
  const note = (
    <p className="mt-3 max-w-3xl text-xs text-muted">
      TCGplayer is its market price in US dollars (recent sales). Card Kingdom is its own shelf price in US dollars, Near Mint and in stock
      {read.ck ? "" : " (not read in the last three days, so left out)"}. Cardmarket is its trend price in euros{read.cm ? "" : " (not read in the last three days, so left out)"}. Nothing is converted, and shipping is extra
      everywhere. {AFFILIATE_NOTE_SHORT}
    </p>
  );
  return (
    <div className="page py-8">
      <Breadcrumbs items={crumbs} />
      <h1 className="page-title">{got?.name ? `${got.name}: compare prices` : "Compare MTG card prices"}</h1>
      {got?.name ? (
        <p className="mt-3 max-w-3xl text-muted">
          {low != null ? (
            <>
              <strong className="text-ink">From {money(low, "USD")}</strong> at TCGplayer&rsquo;s market price, across {got.printings.toLocaleString("en-US")} {got.printings === 1 ? "printing" : "printings"}.
            </>
          ) : (
            "No recent TCGplayer sale of any printing."
          )}{" "}
          Updated {updated}.{got.fixed ? ` Nothing is spelled “${q}”.` : ""}
        </p>
      ) : (
        <p className="mt-3 max-w-3xl text-muted">
          Type a card to see every printing of it at TCGplayer, Card Kingdom and Cardmarket, side by side, normal and foil. Three price lists in one table,
          updated {updated}.
        </p>
      )}
      <CardCompareForm q={q} key={q} className="mt-5 max-w-xl" />
      <TitleAds />

      {got && (
        <>
          <FoundSets sets={got.sets} />
          {!got.name && (
            <p className="mt-6 text-muted">
              {got.sets.length ? "That is a set. Open it above for every card in it, or type one card's name." : `No card matches “${q}”. Try the name as printed on the card, or its set code and number (“FDN 101”).`}
            </p>
          )}
          {got.others.length > 0 && (
            <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-muted">
              Or compare:
              {got.others.slice(0, 5).map((n) => (
                <Link key={n} href={compareHref(n)} prefetch={false} className="chip min-h-10">
                  {n}
                </Link>
              ))}
            </p>
          )}
          {got.name && got.rows.length > 0 && (
            <section className="mt-8 max-w-4xl" aria-label={`Every printing of ${got.name}`}>
              <div className="mb-3 flex flex-wrap gap-2">
                <OutboundLink href={tcgplayerAffiliateUrl(`https://www.tcgplayer.com/search/magic/product?productLineName=magic&q=${encodeURIComponent(got.name)}`, "us", "card-compare")} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="card-compare" className="btn-primary min-h-11">
                  All copies on TCGplayer <span aria-hidden="true">↗</span>
                </OutboundLink>
                <OutboundLink href={ebayCardSearchUrl(got.name, "us", "card-compare-ebay")} rel={REL_SPONSORED} retailer={ebayRetailer("us")} placement="card-compare-ebay" className="btn-ghost min-h-11">
                  Check on eBay <span aria-hidden="true">↗</span>
                </OutboundLink>
              </div>
              <Printings rows={got.rows.slice(0, SHOWN)} head />
              {got.rows.length > SHOWN && (
                <details className="mt-2">
                  <summary className="cursor-pointer py-3 text-sm font-semibold text-brand">Show the other {got.rows.length - SHOWN} printings and finishes</summary>
                  <Printings rows={got.rows.slice(SHOWN)} head />
                </details>
              )}
              {note}
            </section>
          )}
        </>
      )}

      {!got && <Daily note={note} />}
    </div>
  );
}

function Daily({ note }: { note: React.ReactNode }) {
  const { rows, gap } = compareDaily();
  const mid = gap[0];
  return (
    <>
      <Section id="staples" title="Staples, priced today at all three" className="mt-10">
        <p className="mb-3 max-w-3xl text-sm text-muted">Each row is the card&rsquo;s printing with the lowest TCGplayer market price, and that same printing at the other two. Open a card for the rest of its printings.</p>
        <div className="max-w-4xl">
          <table className="w-full text-sm">
            <Head first="Card" />
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-b border-line">
                  <th scope="row" className="py-2 text-left font-normal">
                    <Link href={compareHref(r.name)} prefetch={false} className="flex items-center gap-3 hover:text-brand">
                      <img src={cardImage(r.low.id)} alt={r.name} width={36} height={50} loading="lazy" decoding="async" className="hidden h-[50px] w-9 shrink-0 rounded object-contain sm:block" />
                      <span className="min-w-0">
                        <span className="block font-semibold leading-snug">{r.name}</span>
                        <span className="block text-xs text-muted">
                          <span className="hidden sm:inline">
                            {r.low.setName}
                            {r.low.f ? `, ${FINISHES[r.low.f].toLowerCase()}` : ""} ·{" "}
                          </span>
                          {r.printings} {r.printings === 1 ? "printing" : "printings"}
                          <span className="hidden sm:inline">, up to {money(r.high, "USD")}</span>
                        </span>
                      </span>
                    </Link>
                  </th>
                  <Prices r={r.low} label={`${r.name}, ${r.low.setName}`} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {note}
      </Section>

      <Section id="why" title="Why is the same card priced differently?" className="mt-12">
        <div className="grid max-w-3xl gap-3 text-muted">
          <p>
            The three figures measure different things. TCGplayer&rsquo;s market price is what copies recently <em>sold</em> for, from many sellers. Card Kingdom&rsquo;s is what one shop <em>asks</em> for a
            Near Mint copy it has on the shelf, graded by its own staff. Cardmarket&rsquo;s trend follows sales between players and shops in Europe.
          </p>
          {mid && (
            <p>
              So a shelf price usually sits above a sale price. We checked every printing both sites price today: between {money(mid.from, "USD")} and {money(mid.to, "USD")}, the typical Card Kingdom price is{" "}
              <strong className="text-ink">{gapWords(mid.median)}</strong> TCGplayer&rsquo;s market price.
            </p>
          )}
        </div>
        {gap.length > 0 && (
          <table className="mt-4 w-full max-w-3xl text-sm">
            <caption className="sr-only">Card Kingdom&rsquo;s shelf price against TCGplayer&rsquo;s market price, normal finish</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="py-2 font-medium">TCGplayer market price</th>
                <th scope="col" className="py-2 pl-2 text-right font-medium">Typical gap</th>
                <th scope="col" className="py-2 pl-2 text-right font-medium">Middle half of cards</th>
                <th scope="col" className="py-2 pl-2 text-right font-medium">Printings</th>
              </tr>
            </thead>
            <tbody>
              {gap.map((b) => (
                <tr key={b.from} className="border-b border-line">
                  <th scope="row" className="py-2 text-left font-semibold">{Number.isFinite(b.to) ? `US$${b.from / 100} to US$${b.to / 100}` : `US$${b.from / 100} and up`}</th>
                  <td className="tabular py-2 pl-2 text-right">{gapWords(b.median)}</td>
                  <td className="tabular py-2 pl-2 text-right">
                    {gapWords(b.q1)} to {gapWords(b.q3)}
                  </td>
                  <td className="tabular py-2 pl-2 text-right">{b.n.toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section id="how" title="How to compare a card fairly" className="mt-12">
        <ul className="grid max-w-3xl list-disc gap-2 pl-5 text-muted">
          <li>
            <strong className="text-ink">Match the printing first.</strong> The set code and number at the bottom of the card settle it. The same card can cost a few cents in one set and hundreds in another.
          </li>
          <li>
            <strong className="text-ink">Match the finish.</strong> Foil, etched foil and normal copies are priced apart, so they have rows of their own here.
          </li>
          <li>
            <strong className="text-ink">Match the condition.</strong> A Lightly Played copy is a different offer from a Near Mint one. Card Kingdom&rsquo;s figure here is always Near Mint.
          </li>
          <li>
            <strong className="text-ink">Add shipping.</strong> One cheap card can cost more to post than to buy. For a whole list, the{" "}
            <Link href="/us/tools/deck-price-checker" prefetch={false} className={A}>
              deck price checker
            </Link>{" "}
            prices every card at once.
          </li>
        </ul>
      </Section>

      <Section id="more" title="More card prices" className="mt-12">
        <ul className="flex flex-wrap gap-2">
          {[
            [CARDS_HUB, "Prices by set"],
            [`${CARDS_HUB}/movers`, "Rising and falling this week"],
            ["/us/guides/mtg-booster-box-prices", "Booster box prices"],
          ].map(([href, label]) => (
            <li key={href}>
              <Link href={href} prefetch={false} className="chip min-h-11">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
