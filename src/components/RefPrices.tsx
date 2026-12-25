import { OutboundLink } from "@/components/OutboundLink";
import { REL_SPONSORED, REL_STORE, TCGPLAYER_RETAILER } from "@/lib/affiliate";
import type { Prices } from "@/lib/cards";
import { cardKingdomUrl, cardmarketUrl, money, type CardRef, type RefCurrency } from "@/lib/ref-prices";

// The card page's price table (owner, 2026-12-25: "like MTGStocks ... in the native currency"): one row per marketplace, one column per
// finish, each figure in the currency that marketplace charges. Nothing is converted, so no row is called the cheapest. A marketplace
// with no price for this card has no row. Server HTML; data only.

type Row = { name: string; what: string; currency: RefCurrency; p: (number | null)[]; href: string; rel: string; retailer: string };

export function RefPrices({ tcg, tcgHref, refs }: { tcg: Prices; tcgHref: string; refs: CardRef }) {
  const rows: Row[] = [];
  if (tcg.some((v) => v != null)) rows.push({ name: "TCGplayer", what: "Market price", currency: "USD", p: [...tcg], href: tcgHref, rel: REL_SPONSORED, retailer: TCGPLAYER_RETAILER });
  if (refs.ck) rows.push({ name: "Card Kingdom", what: "Near Mint, in stock", currency: "USD", p: [refs.ck[0], refs.ck[1], null], href: cardKingdomUrl(refs.ck[2]), rel: REL_STORE, retailer: "Card Kingdom" });
  if (refs.cm) rows.push({ name: "Cardmarket", what: "Trend price, Europe", currency: "EUR", p: [refs.cm[0], refs.cm[1], null], href: cardmarketUrl(refs.cm[2]), rel: REL_STORE, retailer: "Cardmarket" });
  if (!rows.length) return null;
  const finishes = (["Normal", "Foil", "Etched"] as const).map((label, i) => ({ label, i })).filter(({ i }) => rows.some((r) => r.p[i] != null));
  return (
    <div className="mt-4 max-w-xl" data-ref-prices="">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th scope="col" className="py-2 pr-2 font-medium">Marketplace</th>
            {finishes.map((f) => (
              <th key={f.label} scope="col" className="py-2 pl-2 text-right font-medium">{f.label}</th>
            ))}
            <th scope="col" className="py-2 pl-3 text-right font-medium">
              <span className="sr-only">Link</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-line">
              <th scope="row" className="py-2 pr-2 text-left font-semibold">
                {r.name}
                <span className="block text-xs font-normal text-muted">{r.what}</span>
              </th>
              {finishes.map((f) => (
                <td key={f.label} className="tabular whitespace-nowrap py-2 pl-2 text-right font-semibold">
                  {r.p[f.i] != null ? money(r.p[f.i]!, r.currency) : <span className="font-normal text-muted">–</span>}
                </td>
              ))}
              <td className="py-2 pl-3 text-right">
                <OutboundLink href={r.href} rel={r.rel} retailer={r.retailer} placement="card-ref" aria-label={`This card at ${r.name}`} className="inline-flex min-h-10 items-center text-brand hover:underline">
                  link
                </OutboundLink>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">Each price is in the marketplace&rsquo;s own currency, not converted, and before shipping. Read once a day.</p>
    </div>
  );
}
