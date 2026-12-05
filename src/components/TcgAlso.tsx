import { REL_SPONSORED } from "@/lib/affiliate";
import { money } from "@/lib/format";
import { OutboundLink } from "./OutboundLink";

// The test kit's r1 (lib/xp.ts, 5-19 Dec 2026): when the best price is a store that pays nothing, one line under the best-price card
// names TCGplayer's own in-stock price in the region's currency (the US: TCGplayer sells in US$), labelled Ad, with its button. Never
// a claim that it is the cheapest (it is not: the card above is), never a converted price. Drawn only in the "on" arm (<XpShow>).
export function TcgAlso({ cents, href, retailer, market }: { cents: number; href: string; retailer: string; market: string }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line px-4 py-2.5 text-sm">
      <span className="text-muted">
        Also on <span className="font-semibold text-ink">TCGplayer</span> · <span className="font-semibold text-ink tabular-nums">{money(cents, market)}</span>
      </span>
      <OutboundLink href={href} rel={REL_SPONSORED} retailer={retailer} placement="product-tcg-also" className="btn-ghost ml-auto px-4 py-1.5 text-sm">
        View deal <span aria-hidden="true">↗</span>
      </OutboundLink>
      <span className="text-[11px] text-faint">Ad</span>
    </p>
  );
}
