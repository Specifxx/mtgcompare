"use client";

// "Open virtual packs" on the box-worth page: components/rip (the same files on every card site) over this set's real cards. The cards
// are asked for when the opener comes near the screen (/api/opener, held by the CDN), never in the page's HTML. A game: nothing to
// pay, nothing to win. Its Edit values are the page's own (lib/box-ev/rip.ts).
import { useEffect, useMemo, useRef, useState } from "react";
import { Rip } from "@/components/rip/Rip";
import { packSource, MTG_ODDS_SOURCE, type PackData } from "@/lib/box-ev/rip";
import type { BoxKind } from "@/lib/box-ev/types";
import { track } from "@/lib/track";

const usd = (c: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(c / 100);

export function OpenPacks({ setSlug, setName, kind, price, buyHref }: { setSlug: string; setName: string; kind: BoxKind; price: number | null; buyHref: string }) {
  const root = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [got, setGot] = useState<{ kind: BoxKind; data: PackData } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return setNear(true);
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (setNear(true), io.disconnect()), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    const stop = new AbortController();
    setFailed(false);
    fetch(`/api/opener/${setSlug}/${kind}`, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<PackData>) : Promise.reject(new Error(String(r.status)))))
      .then((data) => setGot({ kind, data }))
      .catch((e: Error) => e.name !== "AbortError" && setFailed(true));
    return () => stop.abort();
  }, [near, setSlug, kind, tries]);

  const src = useMemo(() => (got?.kind === kind ? packSource(setSlug, got.data, price) : null), [got, kind, setSlug, price]);

  return (
    <section ref={root} id="open" aria-labelledby="open-h" className="mt-8 scroll-mt-24">
      <h2 id="open-h" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        Open virtual {setName} packs
      </h2>
      <p className="mb-4 mt-1 text-sm text-muted">Real cards at Wizards&rsquo; odds and today&rsquo;s TCGplayer prices, before selling fees. A game: nothing to pay, nothing to win.</p>
      {src ? (
        <Rip
          key={src.id}
          src={src}
          money={(c) => usd(Math.round(c))}
          sign="$"
          source={MTG_ODDS_SOURCE}
          cardLink={(c) => (c.id === "rest" ? null : { href: `/card-prices/${c.id}` })}
          // Our own page of store prices, so not a paid link.
          boxLink={() => ({ href: buyHref, target: undefined, rel: undefined })}
          onEvent={(name) => track("pack_open", { k: name === "rip" ? "open" : name })}
        />
      ) : (
        // The opener's own height, so nothing below moves when it arrives.
        <div className="card grid min-h-[680px] place-items-center text-sm text-muted" aria-busy={!failed}>
          {failed ? (
            <div className="text-center" role="alert">
              <p>That didn&rsquo;t load.</p>
              <button type="button" onClick={() => setTries((n) => n + 1)} className="btn-ghost mt-3 min-h-11 px-4">
                Try again
              </button>
            </div>
          ) : (
            <p>Getting the cards…</p>
          )}
        </div>
      )}
    </section>
  );
}
