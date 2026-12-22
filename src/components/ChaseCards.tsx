import Link from "@/components/Link";
import { OutboundLink } from "@/components/OutboundLink";
import { Section } from "@/components/Section";
import { AFFILIATE_NOTE_SHORT, REL_SPONSORED, TCGPLAYER_RETAILER, ebayCardSearchUrl, ebayGradedCardUrl, ebayRetailer, tcgplayerAffiliateUrl } from "@/lib/affiliate";
import { cardImage, cardPath, rarityName, tcgplayerCardUrl, usd, type CardLite } from "@/lib/cards";
import type { Region } from "@/lib/regions";

// "The cards worth pulling from <set>" on a sealed product page (owner, 2026-12-19: "bring back some of the singles features";
// DECISIONS.md). Ported from DexCompare's chase table (2026-12-07): the set's five dearest cards from top.json (TCGplayer's market
// price, US$, recent sales, never an ask), each with its card page, a TCGplayer link, an eBay search and, for a card worth US$20 or
// more, eBay's graded copies (slabs are where the big eBay commissions are). Product pages get about three times the set pages'
// visits, and this is where a buyer asks what the box can hold. No new URL, no sitemap or robots change; every paid link says "link".
export const CHASE_GRADED_MIN_CENTS = 2000;

export function ChaseCards({ setName, region, cards, setHref }: { setName: string; region: Region; cards: readonly CardLite[]; setHref?: string }) {
  const rows = cards.filter((c) => c.v > 0).slice(0, 5);
  if (!rows.length) return null;
  return (
    <Section id="chase-cards" title={`The cards worth pulling from ${setName}`} kicker="TCGplayer market price, US$" href={setHref} linkLabel={`${setName} card prices`}>
      <div className="card overflow-x-auto" data-chase-cards="">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="px-3 py-2 font-medium">Card</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Market price</th>
              <th scope="col" className="px-3 py-2 text-center font-medium">TCGplayer</th>
              <th scope="col" className="px-3 py-2 text-center font-medium">eBay (Ad)</th>
              <th scope="col" className="px-3 py-2 text-center font-medium">Graded (Ad)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const detail = [c.no && `#${c.no}`, rarityName(c.r)].filter(Boolean).join(" · ");
              const q = `${c.n} ${setName}${c.no ? ` ${c.no}` : ""}`;
              return (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <td className="min-w-[11rem] px-3 py-2">
                    <Link href={cardPath(c.set, c.s)} prefetch={false} className="flex items-center gap-3 hover:underline">
                      <img src={cardImage(c.id)} alt={`${c.n}, ${setName}${c.no ? ` #${c.no}` : ""}`} width={40} height={56} loading="lazy" decoding="async" className="h-14 w-10 shrink-0 rounded bg-raised object-contain" />
                      <span className="min-w-0">
                        <span className="block font-semibold leading-snug">{c.n}</span>
                        {detail && <span className="block text-xs text-muted">{detail}</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="tabular px-3 py-2 text-right font-semibold">{usd(c.v)}</td>
                  <td className="px-3 py-2 text-center">
                    <OutboundLink href={tcgplayerAffiliateUrl(tcgplayerCardUrl(c.id), region, "product-chase-tcgplayer")} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="product-chase-tcgplayer" className="inline-flex min-h-11 items-center px-2 font-semibold text-brand hover:underline" aria-label={`${c.n} on TCGplayer`}>
                      link
                    </OutboundLink>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <OutboundLink href={ebayCardSearchUrl(q, region, "product-chase-ebay")} rel={REL_SPONSORED} retailer={ebayRetailer(region)} placement="product-chase-ebay" className="inline-flex min-h-11 items-center px-2 font-semibold text-brand hover:underline" aria-label={`${c.n} on eBay`}>
                      link
                    </OutboundLink>
                  </td>
                  <td className="px-3 py-2 text-center">
                    {c.v >= CHASE_GRADED_MIN_CENTS ? (
                      <OutboundLink href={ebayGradedCardUrl(`${c.n} ${setName}`, "product-chase-graded")} rel={REL_SPONSORED} retailer={ebayRetailer("us")} placement="product-chase-graded" className="inline-flex min-h-11 items-center px-2 font-semibold text-brand hover:underline" aria-label={`Graded ${c.n} on eBay`}>
                        link
                      </OutboundLink>
                    ) : (
                      <span className="text-muted">–</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        The price is TCGplayer&rsquo;s market price for the card&rsquo;s dearest finish: what it has recently sold for, in US dollars, not a
        seller&rsquo;s ask. The eBay links are searches (graded: eBay US slabs). {AFFILIATE_NOTE_SHORT}
      </p>
    </Section>
  );
}
