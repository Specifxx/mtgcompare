import Link from "@/components/Link";
import { OutboundLink } from "@/components/OutboundLink";
import { Section } from "@/components/Section";
import { AFFILIATE_NOTE_SHORT, REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl } from "@/lib/affiliate";
import { cardImage, cardPath, tcgplayerCardUrl, usd } from "@/lib/cards";
import { toolHref } from "@/content/tools";
import type { PreconValue } from "@/lib/precons";
import type { Region } from "@/lib/regions";

// What is inside this sealed Commander deck (owner, 2027-01-01; lib/precons.ts): its ten dearest cards at TCGplayer's market price, and
// what the cards worth US$1 or more add up to. In the US, beside the sealed price (`usPrice`): elsewhere the currencies differ, so no
// comparison is made. Facts only: no store is named and nothing says to buy.
export function PreconCards({ deck, region, usPrice, pricesAt }: { deck: PreconValue; region: Region; usPrice: number | null; pricesAt: string }) {
  // TCGplayer adds a collector number to tell printings apart ("Sol Ring (0286)"): the reader needs only the name.
  const cardName = (n: string) => n.replace(/\s*\(\d+\)$/, "");
  const finish = ["", "Foil", "Etched foil"];
  return (
    <Section id="inside" title="What the cards inside are worth" kicker="TCGplayer market price, US$" href={toolHref(region, "commander-deck-value")} linkLabel="Every Commander deck">
      <p className="-mt-2 mb-5 max-w-3xl leading-7 text-muted">
        The {deck.cards} cards in this deck worth US$1 or more come to <strong className="tabular text-ink">{usd(deck.value)}</strong>
        {usPrice ? (
          <>
            {" "}
            against <strong className="tabular text-ink">{usd(usPrice)}</strong> for the sealed deck today, or {Math.round((deck.value / usPrice) * 100)}% of its price
          </>
        ) : null}
        . Selling them one by one costs fees and postage.
      </p>
      <ol className="card grid sm:grid-cols-2" data-precon-cards="">
        {deck.top.map((c) => (
          <li key={`${c.id}-${c.f}`} className="flex min-w-0 items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0 sm:px-4">
            <Link href={cardPath(c.set, c.s)} prefetch={false} className="flex min-w-0 flex-1 items-center gap-3 hover:underline">
              <img src={cardImage(c.id)} alt={cardName(c.n)} width={40} height={56} loading="lazy" decoding="async" className="h-14 w-10 shrink-0 rounded bg-raised object-contain" />
              <span className="min-w-0">
                <span className="block font-semibold leading-snug text-ink">{cardName(c.n)}</span>
                {(c.f > 0 || c.q > 1) && <span className="block text-xs text-muted">{[c.q > 1 && `${c.q} copies`, finish[c.f]].filter(Boolean).join(" · ")}</span>}
              </span>
            </Link>
            <span className="tabular shrink-0 font-semibold text-ink">{usd(c.c)}</span>
            <OutboundLink href={tcgplayerAffiliateUrl(tcgplayerCardUrl(c.id), region, "precon-cards")} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="precon-cards" className="inline-flex min-h-11 shrink-0 items-center px-1 font-semibold text-brand hover:underline" aria-label={`${cardName(c.n)} on TCGplayer`}>
              link
            </OutboundLink>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs leading-5 text-muted">
        Ad · links go to TCGplayer. {AFFILIATE_NOTE_SHORT} Card prices read {pricesAt.slice(0, 10)}.
      </p>
    </Section>
  );
}
