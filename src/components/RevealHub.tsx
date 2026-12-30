import Link from "@/components/Link";
import { CardTiles } from "@/components/CardTiles";
import { Section } from "@/components/Section";
import { CARDS_HUB } from "@/lib/cards";
import { plural } from "@/lib/format";
import { formatRelease } from "@/lib/release";
import { byDay, NEW_DAYS, REVEALS_SHOWN, type Reveals } from "@/lib/reveals";

// The set-launch reveal hub on a pre-order page (lib/reveals.ts, DECISIONS.md 2026-12-19): every card TCGplayer lists for the set so far,
// newest first, the dearest priced ones picked out. Server-drawn, no script; the cards past REVEALS_SHOWN sit in a <details>.
export function RevealHub({ setName, rv, today, gallery }: { setName: string; rv: Reveals; today: string; gallery?: string }) {
  const names = new Map(rv.sets.map((s) => [s.slug, s.name]));
  const shown = rv.cards.slice(0, REVEALS_SHOWN);
  const rest = rv.cards.slice(REVEALS_SHOWN);
  const tile = (c: Reveals["cards"][number]) => ({ ...c, setName: names.get(c.set) });
  return (
    <Section id="spoilers" title={`${setName} spoilers: every card revealed so far`} kicker={`${plural(rv.cards.length, "card")} revealed${rv.fresh ? ` · ${rv.fresh} new this week` : ""}`}>
      <p className="max-w-3xl text-sm text-muted">
        Every {setName} card TCGplayer has listed so far, newest first, read again on every daily import, so new reveals appear here on their own.
        {rv.latest ? ` Latest: ${formatRelease(rv.latest)}.` : ""} Prices are TCGplayer&apos;s market price from presale sales where there are any; a card with
        no sale yet has no price.
      </p>
      {gallery && (
        <Link href={gallery} prefetch={false} className="btn-primary mt-4 inline-flex min-h-11 items-center">
          Open the full-size {setName} card gallery
        </Link>
      )}
      {rv.chase.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-3 font-display text-lg font-bold tracking-tight">Most valuable so far</h3>
          <CardTiles cards={rv.chase.map(tile)} />
        </div>
      )}
      <div className="mt-8 grid gap-8">
        {byDay(shown).map((g) => (
          <div key={g.day}>
            <h3 className="mb-3 font-display text-lg font-bold tracking-tight">
              {g.day > isoDaysAgo(today, NEW_DAYS) ? "New: " : ""}
              {formatRelease(g.day)} <span className="text-sm font-normal text-muted">· {plural(g.cards.length, "card")}</span>
            </h3>
            <CardTiles cards={g.cards.map(tile)} />
          </div>
        ))}
      </div>
      {rest.length > 0 && (
        <details className="mt-8">
          <summary className="chip cursor-pointer py-2">Show every revealed {setName} card ({rv.cards.length})</summary>
          <div className="mt-6">
            <CardTiles cards={rest.map(tile)} />
          </div>
        </details>
      )}
      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        {rv.sets.map((s) => (
          <Link key={s.slug} href={`${CARDS_HUB}/${s.slug}`} prefetch={false} className="chip py-2">
            {s.name} card list and prices
          </Link>
        ))}
      </div>
    </Section>
  );
}

function isoDaysAgo(today: string, days: number): string {
  return new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
}
