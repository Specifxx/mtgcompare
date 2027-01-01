"use client";

// The deck price checker (owner, 2027-01-01): the pasted list goes to /api/cards/deck (lib/deck.ts), which finds every printing. The
// list is remembered in this browser only.
import Link from "@/components/Link";
import { OutboundLink } from "@/components/OutboundLink";
import { useState } from "react";
import { REL_SPONSORED, TCGPLAYER_RETAILER, tcgplayerAffiliateUrl } from "@/lib/affiliate";
import { cardImage, usd } from "@/lib/cards-client";
import { deckTotal, isBasic, MAX_LINES, massEntryUrls, type PricedLine } from "@/lib/deck";
import type { Region } from "@/lib/regions";
import { Figure, ToolCard, useRemembered } from "./ui";

interface Answer {
  rows: PricedLine[];
  sets: Record<string, string>;
  pricesAt: string;
  skipped: string[];
  cut: boolean;
}

const EXAMPLE = `1 Atraxa, Praetors' Voice
1 Sol Ring
1 Arcane Signet
1 Command Tower
1 Rhystic Study
1 Cyclonic Rift
1 Swords to Plowshares
1 Counterspell
1 Evolution Sage
1 Deepglow Skate
1 Doubling Season
4 Forest
4 Island`;
const FINISH = ["", "foil", "etched foil"];
const SHOWN = 15;
const copies = (n: number) => (n === 1 ? "1 card" : `${n} cards`);

export function DeckPrices({ region }: { region: Region }) {
  const [list, setList] = useRemembered<string>("mtg-tool-deck", "");
  const [got, setGot] = useState<Answer | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const [own, setOwn] = useState(false);
  const [basics, setBasics] = useState(true);
  const [all, setAll] = useState(false);

  async function price(text: string) {
    if (!text.trim()) return;
    setState("busy");
    try {
      const r = await fetch("/api/cards/deck", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ list: text }) });
      if (!r.ok) throw new Error(String(r.status));
      setGot((await r.json()) as Answer);
      setAll(false);
      setState("idle");
    } catch {
      setState("failed");
    }
  }

  const named = got?.rows.some((r) => r.own) ?? false;
  const useOwn = own && named;
  const rows = (got?.rows ?? []).filter((r) => basics || !isBasic(r.name));
  const total = deckTotal(rows, useOwn);
  const other = named ? deckTotal(rows, !useOwn) : null;
  const shown = (r: PricedLine) => (useOwn && r.own) || r.low;
  const priced = rows.filter((r) => shown(r)).sort((a, b) => shown(b)!.cents * b.qty - shown(a)!.cents * a.qty);
  const noSale = rows.filter((r) => r.found && !shown(r));
  const missing = rows.filter((r) => !r.found);
  const five = priced.slice(0, 5).reduce((n, r) => n + shown(r)!.cents * r.qty, 0);
  const carts = massEntryUrls(rows.filter((r) => r.found));

  return (
    <ToolCard label="Deck price checker">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void price(list);
        }}
      >
        <label htmlFor="deck-list" className="block text-sm font-semibold text-ink">
          Your decklist
        </label>
        <textarea
          id="deck-list"
          value={list}
          onChange={(e) => setList(e.target.value)}
          rows={got ? 5 : 10}
          spellCheck={false}
          autoComplete="off"
          placeholder={"1 Sol Ring\n4 Lightning Bolt\n1 Sol Ring (C21) 263"}
          className="mt-2 block w-full rounded-xl border border-line bg-surface px-4 py-3 font-mono text-base leading-6 text-ink placeholder:text-muted focus:border-brand focus:outline-none sm:text-sm"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" disabled={state === "busy" || !list.trim()} className="btn-primary min-h-11 disabled:opacity-60">
            {state === "busy" ? "Looking up prices…" : "Price this deck"}
          </button>
          {!list.trim() && (
            <button
              type="button"
              className="btn-ghost min-h-11"
              onClick={() => {
                setList(EXAMPLE);
                void price(EXAMPLE);
              }}
            >
              Try an example
            </button>
          )}
          {list.trim() && (
            <button
              type="button"
              className="btn-ghost min-h-11"
              onClick={() => {
                setList("");
                setGot(null);
              }}
            >
              Clear
            </button>
          )}
        </div>
      </form>

      <div aria-live="polite">
        {state === "failed" && <p className="mt-4 text-sold">The prices didn’t load. Your list is still here, so try again in a moment.</p>}
        {got && !got.rows.length && <p className="mt-4 text-muted">We couldn’t read a card in that. Put one card on each line, such as “1 Sol Ring”.</p>}
        {got && got.rows.length > 0 && (
          <div className="mt-6" data-deck-result="">
            <div className="grid gap-3 sm:grid-cols-3">
              <Figure label={useOwn ? "Versions on my list" : "Cheapest versions"} value={usd(total.cents)} sub={`${copies(total.cards)} priced`} tone="brand" />
              {other && <Figure label={useOwn ? "Cheapest versions" : "Versions on my list"} value={usd(other.cents)} sub={useOwn ? `${usd(Math.max(0, total.cents - other.cents))} less` : `${usd(Math.max(0, other.cents - total.cents))} more`} />}
              {priced.length > 5 && total.cents > 0 && <Figure label="Top five cards" value={usd(five)} sub={`${Math.round((five / total.cents) * 100)}% of the total`} />}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {named && (
                <>
                  <button type="button" aria-pressed={!useOwn} onClick={() => setOwn(false)} className={`chip min-h-11 ${useOwn ? "" : "border-brand font-semibold text-brand-strong"}`}>
                    Cheapest versions
                  </button>
                  <button type="button" aria-pressed={useOwn} onClick={() => setOwn(true)} className={`chip min-h-11 ${useOwn ? "border-brand font-semibold text-brand-strong" : ""}`}>
                    The versions on my list
                  </button>
                </>
              )}
              <label className="inline-flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={basics} onChange={(e) => setBasics(e.target.checked)} className="h-5 w-5" />
                Count basic lands
              </label>
            </div>

            {missing.length > 0 && (
              <p className="mt-4 rounded-xl bg-raised px-4 py-3 text-sm leading-6 text-ink">
                <strong>Not found, so not in the total:</strong> {missing.map((r) => r.name).join(", ")}. Check the spelling.
              </p>
            )}
            {(noSale.length > 0 || got.skipped.length > 0 || got.cut) && (
              <p className="mt-3 text-sm leading-6 text-muted">
                {noSale.length > 0 && <>No recent sale, so not in the total: {noSale.map((r) => r.name).join(", ")}. </>}
                {got.skipped.length > 0 && <>Lines we skipped: {got.skipped.join(", ")}. </>}
                {got.cut && <>Only the first {MAX_LINES} different cards are priced.</>}
              </p>
            )}

            {carts.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {carts.map((u, i) => (
                  <OutboundLink key={u} href={tcgplayerAffiliateUrl(u, region, "deck-prices")} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="deck-prices" className="btn-ghost min-h-11">
                    {carts.length > 1 ? `Open the list on TCGplayer, part ${i + 1}` : "Open the list on TCGplayer"}
                  </OutboundLink>
                ))}
                <span className="text-xs text-muted">Ad</span>
              </div>
            )}

            <h2 className="mt-7 font-display text-xl font-bold tracking-tight">Dearest first</h2>
            <ol className="mt-2 divide-y divide-line">
              {(all ? priced : priced.slice(0, SHOWN)).map((r, i) => {
                const c = shown(r)!;
                return (
                  <li key={`${r.name}-${i}`} className="flex min-w-0 items-center gap-3 py-2.5">
                    <Link href={`/card-prices/${c.set}/${c.s}`} prefetch={false} className="flex min-w-0 flex-1 items-center gap-3 hover:underline">
                      <img src={cardImage(c.id)} alt={r.name} width={40} height={56} loading="lazy" decoding="async" className="h-14 w-10 shrink-0 rounded bg-raised object-contain" />
                      <span className="min-w-0">
                        <span className="block font-semibold leading-snug text-ink">
                          {r.qty > 1 && `${r.qty} × `}
                          {r.name}
                        </span>
                        <span className="block text-xs leading-5 text-muted">{[got.sets[c.set], c.no && `#${c.no}`, FINISH[c.f]].filter(Boolean).join(" · ")}</span>
                      </span>
                    </Link>
                    <span className="tabular shrink-0 text-right font-semibold text-ink">
                      {usd(c.cents * r.qty)}
                      {r.qty > 1 && <span className="block text-xs font-normal text-muted">{usd(c.cents)} each</span>}
                    </span>
                    <OutboundLink href={tcgplayerAffiliateUrl(`https://www.tcgplayer.com/product/${c.id}`, region, "deck-prices")} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="deck-prices" className="inline-flex min-h-11 shrink-0 items-center px-1 font-semibold text-brand hover:underline" aria-label={`${r.name} on TCGplayer`}>
                      link
                    </OutboundLink>
                  </li>
                );
              })}
            </ol>
            {!all && priced.length > SHOWN && (
              <button type="button" onClick={() => setAll(true)} className="btn-ghost mt-3 min-h-11 w-full sm:w-auto">
                Show all {priced.length} cards
              </button>
            )}
            <p className="mt-4 text-sm leading-6 text-muted">TCGplayer’s market price in US dollars, read {got.pricesAt.slice(0, 10)}, before postage. Links go to TCGplayer (Ad).</p>
          </div>
        )}
      </div>
    </ToolCard>
  );
}
