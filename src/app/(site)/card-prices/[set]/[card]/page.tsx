import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Link from "@/components/Link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CardTiles } from "@/components/CardTiles";
import { OutboundLink } from "@/components/OutboundLink";
import { amazonUrl } from "@/lib/amazon";
import { AuDirectRow } from "@/components/AuDirectRow";
import { Section } from "@/components/Section";
import { CardOwnButton } from "@/components/vault/CardOwnButton";
import { AFFILIATE_NOTE_SHORT, REL_SPONSORED, ebayCardSearchUrl, ebayGradedCardUrl, ebayRetailer, fetchAffiliateUrl, tcgplayerAffiliateUrl } from "@/lib/affiliate";
import { fetchRowsFor, type FetchMarket, type FetchRows } from "@/lib/fetchtcg";
import { FetchCardRow } from "@/components/FetchCardRow";
import { CARDS_HUB, cardImage, cardInGoogle, cardPath, cardTitle, cardValue, rarityName, readPrintings, readSet, readSets, setBySlug, tcgplayerCardUrl, usd, type CardRow, type CardSet } from "@/lib/cards";
import { FINISH, cardRead, cheapestFinish, ordinal, times } from "@/lib/card-read";
import { shortDate } from "@/lib/hub-copy";
import { pageMeta, withMtg } from "@/lib/seo";
import { SET_BY_CODE } from "@/lib/sets";
import { SITE_NAME } from "@/lib/site";
import { buyRowsFor } from "@/lib/buylist-data";
import { SellCalculator } from "@/components/SellCalculator";
import { RefPrices } from "@/components/RefPrices";
import { refFor } from "@/lib/ref-prices-data";

// One card's price page (DECISIONS.md "Card prices: every card"). The headline is TCGplayer's market price (recent sales, US$), never a
// seller's ask; the table under it sets Card Kingdom's and Cardmarket's prices beside it, unconverted (2026-12-25). Rows: TCGplayer first, "Check on eBay" second (a tagged search, no eBay API call). One page per card, not
// one per region: TCGplayer is a US marketplace and its price is one figure for everyone. Indexable once the import has released it
// to Google (lib/cards.ts); every other card is live and noindex. A card that left TCGplayer's list redirects to its set; an unknown
// set is a 404. Rendered per request and kept by Vercel's CDN for a day.
export const dynamic = "force-dynamic";

type Loaded = { set: CardSet; c: CardRow; cards: CardRow[] };

function load(params: { set: string; card: string }): Loaded | "set" | null {
  const set = setBySlug(params.set);
  if (!set) return null;
  const cards = readSet(set.slug);
  const c = cards.find((x) => x.s === params.card);
  return c ? { set, c, cards } : "set";
}

function describe(set: CardSet, c: CardRow): string {
  const parts = [c.p[0] ? `${usd(c.p[0])} normal` : null, c.p[1] ? `${usd(c.p[1])} foil` : null, c.p[2] ? `${usd(c.p[2])} etched foil` : null].filter(Boolean);
  const where = `${set.name}${c.no ? ` #${c.no}` : ""}`;
  const d = parts.length
    ? `${c.n} (${where}) price: ${parts.join(", ")} at TCGplayer's market price, updated daily. Check eBay and TCGplayer listings.`
    : `${c.n} (${where}): no recent TCGplayer sales. Check eBay and TCGplayer listings for this card.`;
  return d.length <= 160 ? d : d.slice(0, 157).replace(/\s+\S*$/, "") + "…";
}

export function generateMetadata({ params }: { params: { set: string; card: string } }): Metadata {
  const x = load(params);
  if (!x || x === "set") return {};
  const { set, c } = x;
  return pageMeta({
    title: cardTitle(c, set),
    description: describe(set, c),
    path: cardPath(set.slug, c.s),
    image: cardImage(c.id, 1000),
    noindex: !cardInGoogle(c),
  });
}

export default function CardPricePage({ params }: { params: { set: string; card: string } }) {
  const x = load(params);
  if (x === "set") permanentRedirect(`${CARDS_HUB}/${params.set}`);
  if (!x) notFound();
  const { set, c, cards } = x;
  const { generatedAt } = readSets();
  // "Selling this card?" (prototype, lib/buylist.ts): Card Kingdom's cash buy price for this printing, read once a day; absent when
  // Card Kingdom is not buying it or the last good read is over 72 hours old.
  const buy = buyRowsFor(set.slug, c.s);
  const lowest = cheapestFinish(c.p);
  const value = lowest?.[0] ?? null;
  const rarity = rarityName(c.r);
  const sealed = set.sealed ? SET_BY_CODE.get(set.sealed) : null;
  const ebay = ebayCardSearchUrl(`${c.n} ${set.name}${c.no ? ` ${c.no}` : ""}`, "us", "card-ebay");
  const tcg = tcgplayerAffiliateUrl(tcgplayerCardUrl(c.id), "us", "card-tcgplayer");
  // Fetch TCG's own listings of this exact card (lib/fetchtcg.ts), for Australian and New Zealand visitors only, links tagged BCOMPARE.
  const fetchFor = (m: FetchMarket): FetchRows | null => {
    const f = fetchRowsFor({ name: c.n, number: c.no || null, setName: set.name }, m);
    return f ? { ...f, rows: f.rows.map((r) => ({ ...r, url: fetchAffiliateUrl(r.url, `mtg-${m}-card-fetch`) })) } : null;
  };
  const fetchAu = fetchFor("au");
  const fetchNz = fetchFor("nz");
  // "Graded copies on eBay" for a card worth US$20+ (its priciest finish): slabs are where the big eBay commissions are.
  const topCents = Math.max(0, ...c.p.filter((v): v is number => typeof v === "number"));
  const graded = topCents >= 2000 ? ebayGradedCardUrl(`${c.n} ${set.name}`, "card-ebay-graded") : null;
  const i = cards.indexOf(c);
  const prev = i > 0 ? cards[i - 1] : null;
  const next = i < cards.length - 1 ? cards[i + 1] : null;
  const others = cards
    .filter((o) => o.id !== c.id && (cardValue(o.p) ?? 0) > 0)
    .sort((a, b) => (cardValue(b.p) ?? 0) - (cardValue(a.p) ?? 0) || a.id - b.id)
    .slice(0, 10);
  const crumbs = [{ href: "/", label: SITE_NAME }, { href: CARDS_HUB, label: "Card prices" }, { href: `${CARDS_HUB}/${set.slug}`, label: set.name }, { label: c.n }];
  const finishes: [string, number | null][] = [
    ["Normal", c.p[0]],
    ["Foil", c.p[1]],
    ["Etched foil", c.p[2]],
  ];
  // The eBay row's labelled estimate: the cheapest priced finish, named when the card has more than one.
  const priced = finishes.filter((e): e is [string, number] => typeof e[1] === "number" && e[1] > 0).sort((a, b) => a[1] - b[1]);
  // 2.5% under the cheapest priced printing (owner, 2026-12-05: "just a little less than the current lowest price"), rounded down to the cent.
  const belowLowest = (cents: number) => Math.min(cents - 1, Math.floor(cents * 0.975));
  const ebayEst: [string, number, boolean] | null = priced.length && belowLowest(priced[0][1]) > 0 ? [priced[0][0], belowLowest(priced[0][1]), priced.length > 1] : null;
  const headlineFinish = lowest ? FINISH[lowest[1]] : null;
  // The buyer's next questions, from the day's prices only (lib/card-read.ts): rank in the set, the foil premium, the cheapest printing.
  // readPrintings caps a name at its 40 lowest-valued printings, so this one is added when it is past that cut.
  const same = readPrintings(c.n);
  const read = cardRead(c, cards, same.length && !same.some((x) => x.id === c.id) ? [...same, { set: set.slug, s: c.s, no: c.no, id: c.id, n: c.n, p: c.p }] : same);
  const setNames = new Map(readSets().sets.map((x) => [x.slug, x.name]));
  const facts: [string, React.ReactNode][] = [];
  if (read.rank != null && read.priced >= 5) facts.push([`Rank in ${set.name}`, `${ordinal(read.rank)} most expensive of ${read.priced.toLocaleString("en-US")} priced cards`]);
  if (read.median != null) facts.push([`Typical ${set.name} card`, `${usd(read.median)} (the set's median, cheapest finish)`]);
  if (read.foilRatio != null && c.p[0] && c.p[1])
    facts.push(["Foil against normal", read.foilRatio >= 1.05 ? `Foil ${usd(c.p[1])}, ${times(read.foilRatio)} the normal ${usd(c.p[0])}` : read.foilRatio <= 0.95 ? `Foil ${usd(c.p[1])}, cheaper than the normal ${usd(c.p[0])}` : `Foil and normal sell for about the same (${usd(c.p[1])})`]);
  if (read.printingCount > 1)
    facts.push([
      "Cheapest printing",
      read.cheaper ? (
        <Link href={cardPath(read.cheaper.set, read.cheaper.s)} prefetch={false} className="font-semibold text-brand hover:underline">
          {setNames.get(read.cheaper.set) ?? read.cheaper.set}
          {read.cheaper.no ? ` #${read.cheaper.no}` : ""} from {usd(read.cheaper.v)}
        </Link>
      ) : (
        `This one, of ${read.printingCount.toLocaleString("en-US")} priced printings`
      ),
    ]);
  return (
    <div className="page py-8">
      <Breadcrumbs items={crumbs} />
      <div className="grid gap-6 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] sm:gap-10">
        <div className="mx-auto w-full max-w-[16rem] sm:max-w-[18rem]">
          <div className="aspect-[5/7] w-full overflow-hidden rounded-xl bg-raised">
            <img src={cardImage(c.id, 1000)} alt={`${c.n}, ${set.name}${c.no ? ` #${c.no}` : ""}`} width={488} height={680} fetchPriority="high" decoding="async" className="h-full w-full object-contain" />
          </div>
        </div>
        <div className="min-w-0">
          <div className="eyebrow">
            {set.name}
            {c.no ? ` · #${c.no}` : ""}
            {rarity ? ` · ${rarity}` : ""}
          </div>
          <h1 className="page-title mt-1">{c.n} price</h1>
          {value != null ? (
            <p className="mt-3">
              <span className="tabular font-display text-3xl font-extrabold">{usd(value)}</span>{" "}
              <span className="text-sm text-muted">TCGplayer market price{headlineFinish && (priced.length > 1 || headlineFinish !== "Normal") ? ` (${headlineFinish.toLowerCase()})` : ""}</span>
            </p>
          ) : (
            <p className="mt-3 text-muted">No recent TCGplayer sales of this card. Check the listings below.</p>
          )}
          {/* The same card at each marketplace, in that marketplace's own currency (lib/ref-prices.ts). */}
          <RefPrices tcg={c.p} tcgHref={tcg} refs={refFor(set.slug, c.id)} />

          {/* Where to buy: TCGplayer first (owner, 2027-01-02), eBay second (a tagged search; no price claimed), Fetch TCG last, in Australia and New Zealand. */}
          <ul className="mt-6 grid max-w-md gap-2">
            {/* Australian visitors: the "TCGplayer Direct ships to Australia" A/B (lib/au-direct.ts). Everyone else: the plain row. */}
            <AuDirectRow href={tcg} sub={value != null ? `${headlineFinish} market price ${usd(value)}` : "See listings"} />
            <li className="card flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block font-semibold">eBay</span>
                <span className="text-xs text-muted">
                  {ebayEst ? (
                    // Our labelled estimate (owner, 2026-12-05): 2.5% under the CHEAPEST printing's TCGplayer market price
                    // (the eBay search names no printing, so most of its listings are the cheap one), never eBay's own price.
                    <span data-estimate title="Our estimate: 2.5% under the cheapest printing's TCGplayer market price (recent sales, ungraded). Not eBay's price; check theirs before you buy.">
                      <i>≈ {usd(ebayEst[1])}</i> ungraded{ebayEst[2] ? ` (${ebayEst[0]})` : ""} · Estimate, not eBay&apos;s price
                    </span>
                  ) : (
                    "Search listings for this card"
                  )}
                </span>
              </span>
              <OutboundLink href={ebay} rel={REL_SPONSORED} retailer={ebayRetailer("us")} placement="card-ebay" className="btn-buy min-h-11 shrink-0">
                Check on eBay <span aria-hidden="true">↗</span>
              </OutboundLink>
            </li>
            <li className="card flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <span className="block font-semibold">Amazon</span>
                <span className="text-xs text-muted">Search for this card</span>
              </span>
              <OutboundLink href={amazonUrl(`${c.n} ${set.name}`, { region: "us", placement: "amazon-table" })} rel={REL_SPONSORED} retailer="Amazon US" placement="amazon-table" className="btn-buy min-h-11 shrink-0">
                Check on Amazon <span aria-hidden="true">↗</span>
              </OutboundLink>
            </li>
            {graded && (
              <li className="card flex items-center justify-between gap-3 px-4 py-3" data-graded-row="">
                <span className="min-w-0">
                  <span className="block font-semibold">Graded copies</span>
                  <span className="text-xs text-muted">PSA, BGS and CGC slabs on eBay</span>
                </span>
                <OutboundLink href={graded} rel={REL_SPONSORED} retailer={ebayRetailer("us")} placement="card-ebay-graded" className="btn-buy min-h-11 shrink-0">
                  Check on eBay <span aria-hidden="true">↗</span>
                </OutboundLink>
              </li>
            )}
            {/* Fetch TCG (Australia and New Zealand only, the visitor's browser decides): a paid row with an Ad tag, last in this list (owner, 2027-01-02: not a priority row). */}
            {(fetchAu || fetchNz) && <FetchCardRow au={fetchAu} nz={fetchNz} />}
          </ul>
          <p className="mt-2 text-xs text-muted">{AFFILIATE_NOTE_SHORT}</p>

          {/* My collection (lib/vault.ts): below the buy rows, never above a price. */}
          <CardOwnButton id={c.id} name={c.n} setSlug={set.slug} setName={set.name} href={cardPath(set.slug, c.s)} image={cardImage(c.id)} prices={c.p} />

          <p className="mt-6 max-w-2xl text-sm text-muted">
            {c.n} is {c.no ? `card #${c.no} in ` : "a card from "}
            {withMtg(set.name)}
            {set.abbr ? ` (${set.abbr})` : ""}
            {rarity ? `, a ${rarity.toLowerCase()}` : ""}. The price is TCGplayer&rsquo;s market price: what copies have recently sold for on TCGplayer,
            in US dollars.{generatedAt ? ` Updated ${shortDate(generatedAt.slice(0, 10))}.` : ""}
            {sealed && (
              <>
                {" "}
                Chasing it in packs?{" "}
                <Link href={`/us/sets/${sealed.slug}`} prefetch={false} className="font-semibold text-brand hover:underline">
                  Compare {sealed.name} booster boxes across stores
                </Link>
                .
              </>
            )}
          </p>

          {(prev || next) && (
            <nav aria-label="Next and previous card" className="mt-6 flex flex-wrap gap-2 text-sm">
              {prev && (
                <Link href={cardPath(set.slug, prev.s)} prefetch={false} className="btn-ghost min-h-10">
                  ← {prev.no ? `#${prev.no} ` : ""}
                  {prev.n}
                </Link>
              )}
              {next && (
                <Link href={cardPath(set.slug, next.s)} prefetch={false} className="btn-ghost min-h-10">
                  {next.no ? `#${next.no} ` : ""}
                  {next.n} →
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>

      {buy.rows.length > 0 && (
        <Section id="sell" title={`Selling ${c.n}? What a store pays`} className="mt-12 sm:mt-16">
          <SellCalculator cardName={c.n} setName={set.name} rows={buy.rows} readAt={buy.readAt} market={{ ...(c.p[0] ? { Normal: c.p[0] } : {}), ...(c.p[1] ? { Foil: c.p[1] } : {}) }} />
        </Section>
      )}

      {/* Below the buy rows, never above a price: the card in context (server HTML, data only, no prose wall). */}
      {facts.length > 0 && (
        <Section id="context" title={`Is ${c.n} expensive for ${set.name}?`} className="mt-12 sm:mt-16">
          <dl className="grid max-w-3xl gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k} className="border-b border-line pb-3">
                <dt className="text-muted">{k}</dt>
                <dd className="mt-0.5 font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {read.printings.length > 1 && (
        <Section id="printings" title={`Which ${c.n} printing is cheapest?`} className="mt-12 sm:mt-16">
          <table className="w-full max-w-3xl text-sm">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th scope="col" className="py-2 font-medium">Set</th>
                <th scope="col" className="py-2 font-medium">Number</th>
                <th scope="col" className="py-2 font-medium">Cheapest finish</th>
                <th scope="col" className="py-2 text-right font-medium">TCGplayer market price</th>
              </tr>
            </thead>
            <tbody>
              {read.printings.map((p) => (
                <tr key={p.id} className="border-b border-line">
                  <td className="py-2">
                    {p.self ? (
                      <span className="font-semibold">{setNames.get(p.set) ?? p.set} (this printing)</span>
                    ) : (
                      <Link href={cardPath(p.set, p.s)} prefetch={false} className="font-semibold text-brand hover:underline">
                        {setNames.get(p.set) ?? p.set}
                      </Link>
                    )}
                  </td>
                  <td className="tabular py-2 text-muted">{p.no ? `#${p.no}` : ""}</td>
                  <td className="py-2 text-muted">{FINISH[p.f]}</td>
                  <td className="tabular py-2 text-right font-semibold">{usd(p.v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 max-w-3xl text-xs text-muted">
            {read.printingCount > read.printings.length ? `The ${read.printings.length} cheapest of ${read.printingCount.toLocaleString("en-US")} priced printings, with this one. ` : ""}
            Each row is that printing&rsquo;s cheapest finish at TCGplayer&rsquo;s market price (recent sales, US$): what one copy costs.
          </p>
        </Section>
      )}

      {others.length > 0 && (
        <Section id="more" title={`More ${set.name} card prices`} href={`${CARDS_HUB}/${set.slug}`} linkLabel="Every card">
          <CardTiles cards={others.map((o) => ({ set: set.slug, s: o.s, n: o.n, no: o.no, r: o.r, id: o.id, v: cardValue(o.p) ?? 0 }))} />
        </Section>
      )}
    </div>
  );
}
