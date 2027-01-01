"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/track";
import { suggestTarget } from "@/components/PriceAlertForm";
import { GiveawayWatchPicks } from "@/components/giveaway/GiveawayWatchPicks";
import { money } from "@/lib/format";
import { REGIONS } from "@/lib/regions";
import { setPriceWatch, writeStored, readStored, type Watch } from "@/lib/premium-member";
import { readSince, seenKey, SINCE_EVENT, type Seen } from "@/lib/since-visit";
import { addItem, readVault, writeVault, type VaultItem } from "@/lib/vault";
import { trackedOf } from "./SinceLastVisit";

// The first minute of an account (2026-12-28): the products this member just opened, each with one tap to watch its price or say they own
// it. 77% of accounts set nothing up, and those rarely come back; the products they were already looking at are a better start than ours.
// An account with nothing saved opens on this block (`first`, owner 2027-01-01); event {k: start} counts those who were offered it.
// The products come from this browser's own memory (lib/since-visit.ts). With none, a member with no alert gets today's popular picks.
// Event `since_visit` {k: start|watch|own|error}.

const SHOWN = 3;
const FRESH_MS = 14 * 24 * 60 * 60 * 1000;

/** The newest products opened here that the member neither watches nor owns, with a price to start from. */
export function justLooked(seen: readonly Seen[], known: ReadonlySet<string>, now: number): Seen[] {
  return seen.filter((s) => s.id && s.c != null && now - s.t < FRESH_MS && !known.has(seenKey(s))).slice(0, SHOWN);
}

export function JustLooked({ token, items, watches, onWatch, first = false }: { token: string; items: readonly VaultItem[]; watches: readonly Watch[]; onWatch: () => void; first?: boolean }) {
  // Chosen once, so a row that was just used stays and says so instead of being swapped for another under the finger.
  const [rows, setRows] = useState<Seen[] | null>(null);
  const [done, setDone] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    const known = new Set(trackedOf(items, watches).map(seenKey));
    const read = () => setRows((cur) => (cur?.length ? cur : justLooked(readSince().seen, known, Date.now())));
    read();
    window.addEventListener(SINCE_EVENT, read);
    return () => window.removeEventListener(SINCE_EVENT, read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // An empty account that was offered its own products: the other half of "how many took it".
  const offered = first && !!rows?.length;
  useEffect(() => {
    if (offered) track("since_visit", { k: "start" });
  }, [offered]);

  if (!rows) return null;
  if (!rows.length) return watches.length === 0 ? <GiveawayWatchPicks surface="profile" /> : null;

  async function watch(s: Seen) {
    const market = REGIONS[s.r].market;
    const target = suggestTarget(s.c!);
    setError("");
    setDone((d) => ({ ...d, [seenKey(s)]: "Saving…" }));
    const res = await setPriceWatch(token, s.id, market, target);
    if (res.ok) {
      track("since_visit", { k: "watch" });
      setDone((d) => ({ ...d, [seenKey(s)]: res.active ? `✓ We'll email you at ${money(target, market)}` : "Check your inbox to confirm" }));
      onWatch();
      return;
    }
    if (res.signIn && readStored()?.t === token) writeStored(null);
    track("since_visit", { k: "error" });
    setDone(({ [seenKey(s)]: _, ...rest }) => rest);
    setError(res.message);
  }

  function own(s: Seen) {
    const r = REGIONS[s.r];
    writeVault(addItem(readVault(), { id: s.id, name: s.n, href: `/${s.r}/p/${s.slug}`, image: s.img, market: r.market, currency: r.currency, addedCents: s.c ?? 0 }));
    track("since_visit", { k: "own" });
    setDone((d) => ({ ...d, [seenKey(s)]: "✓ In your collection" }));
  }

  return (
    <section className="card mt-4 p-5 sm:p-6" aria-labelledby="looked-h" data-testid="just-looked">
      <h2 id="looked-h" className="font-display text-lg font-bold">{first ? "Start with what you were just looking at" : "You were looking at these"}</h2>
      <p className="mt-0.5 text-sm text-muted">Watch one and we email you when it is about 10% cheaper. Own it already? Add it and see what it is worth.</p>
      <ul className="mt-2 divide-y divide-line">
        {rows.map((s) => {
          const state = done[seenKey(s)];
          return (
            <li key={seenKey(s)} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 sm:flex-nowrap">
              {s.img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.img} alt={s.n} width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain p-0.5 ring-1 ring-line" />
              ) : (
                <span aria-hidden="true" className="h-12 w-12 shrink-0 rounded-lg bg-raised" />
              )}
              <a href={`/${s.r}/p/${s.slug}`} className="min-w-0 flex-1 basis-[calc(100%-4rem)] hover:underline sm:basis-auto">
                <span className="line-clamp-2 text-sm font-semibold leading-snug">{s.n}</span>
                <span className="block text-xs text-muted">{money(s.c, REGIONS[s.r].market)}</span>
              </a>
              {state ? (
                <span role="status" className="ml-[3.75rem] text-sm font-semibold text-open sm:ml-0 sm:shrink-0">{state}</span>
              ) : (
                <span className="ml-[3.75rem] flex gap-2 sm:ml-0 sm:shrink-0">
                  <button type="button" onClick={() => void watch(s)} className="btn-ghost min-h-10 whitespace-nowrap px-3 text-sm">
                    Watch price<span className="sr-only"> of {s.n}</span>
                  </button>
                  <button type="button" onClick={() => own(s)} className="btn-ghost min-h-10 whitespace-nowrap px-3 text-sm">
                    I own this<span className="sr-only">: {s.n}</span>
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-sm font-semibold text-red-700 dark:text-red-400" role="alert">{error}</p>}
    </section>
  );
}
