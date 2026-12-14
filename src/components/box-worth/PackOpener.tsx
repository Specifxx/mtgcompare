"use client";

// The pack opener (the test kit's p1, lib/xp.ts, 15-29 Dec 2026): "Open a virtual pack" on the product page of a Play or Collector
// booster product whose set has Wizards' published odds. One tap fetches the odds and prices (/api/opener, CDN-cached; nothing is
// in the page's HTML but this button), draws one booster in the browser, turns its cards over cheapest first, and adds them up
// against the average pack. The money line points back at this page's own price table. A game: nothing to pay, nothing to win,
// nothing stored. Prices are TCGplayer's US$ market prices, never converted, and the copy says they are before fees.
import { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import { track } from "@/lib/track";
import { drawPack, type OpenerView, type Pulled } from "@/lib/box-ev/draw";

const usd = (c: number) => `US$${(c / 100).toFixed(2)}`;

export function PackOpener({
  setSlug,
  setName,
  kind,
  isBox,
  boxPrice,
  worthHref,
}: {
  setSlug: string;
  setName: string;
  kind: "play" | "collector";
  isBox: boolean;
  /** This page's best price in the visitor's own market, already formatted ("from A$289 at …"), or null. */
  boxPrice: string | null;
  worthHref: string;
}) {
  const [view, setView] = useState<OpenerView | null>(null);
  const [pack, setPack] = useState<Pulled[] | null>(null);
  const [shown, setShown] = useState(0);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [opened, setOpened] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const label = kind === "play" ? "Play Booster" : "Collector Booster";

  useEffect(() => () => void (timer.current && clearInterval(timer.current)), []);

  const reveal = (cards: Pulled[]) => {
    if (timer.current) clearInterval(timer.current);
    setPack(cards);
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return setShown(cards.length);
    setShown(0);
    timer.current = setInterval(() => {
      setShown((n) => {
        if (n + 1 >= cards.length && timer.current) clearInterval(timer.current);
        return n + 1;
      });
    }, 160);
  };

  const open = async () => {
    track("pack_open", { k: opened ? "again" : "open" });
    setOpened((n) => n + 1);
    if (view) return reveal(drawPack(view));
    setState("loading");
    try {
      const res = await fetch(`/api/opener/${setSlug}/${kind}`);
      if (!res.ok) throw new Error(String(res.status));
      const v = (await res.json()) as OpenerView;
      setView(v);
      setState("idle");
      reveal(drawPack(v));
    } catch {
      setState("error");
    }
  };

  const total = pack ? pack.reduce((t, c) => t + c.v, 0) : 0;
  const done = pack != null && shown >= pack.length;
  const best = pack ? pack[pack.length - 1] : null;

  return (
    <section className="card mt-4 overflow-hidden p-4 sm:p-5" aria-labelledby="pack-opener-h" data-pack-opener="">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="pack-opener-h" className="font-display text-lg font-bold leading-tight">
            Open a virtual {setName} {label}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Wizards&apos; published odds, real TCGplayer prices. Free, a few seconds, nothing to win.
          </p>
        </div>
        <button type="button" onClick={open} disabled={state === "loading"} className="btn-primary min-h-11 shrink-0 px-5">
          {state === "loading" ? "Opening…" : pack ? "Open another" : "Open a pack"}
        </button>
      </div>
      {state === "error" && <p className="mt-3 text-sm text-muted">That didn&apos;t load. Try again in a moment.</p>}

      {pack && (
        <>
          <ul className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7" aria-live="polite">
            {pack.map((c, i) => {
              const up = i < shown;
              const hit = c.v >= 500;
              return (
                <li
                  key={`${opened}-${i}`}
                  className={`relative flex aspect-[5/7] flex-col overflow-hidden rounded-lg border text-center transition-all duration-300 ${
                    up ? "opacity-100" : "translate-y-1 opacity-0"
                  } ${hit ? "border-brand ring-2 ring-brand/40" : "border-line"} bg-surface`}
                >
                  {up && c.i ? (
                    // TCGplayer's own card picture, hotlinked (plain <img>: no image optimisation on this site).
                    <img
                      src={`https://tcgplayer-cdn.tcgplayer.com/product/${c.i}_200w.jpg`}
                      alt={c.n}
                      loading="lazy"
                      className="h-full w-full object-cover text-[10px] leading-tight text-muted"
                    />
                  ) : (
                    <span className="m-auto px-1 text-[11px] font-semibold leading-tight text-muted">{up ? c.n || c.k : ""}</span>
                  )}
                  {up && (
                    <span
                      className={`absolute inset-x-0 bottom-0 px-1 py-0.5 text-[11px] font-bold tabular-nums ${hit ? "bg-brand text-brand-ink" : "bg-bg/90"}`}
                    >
                      {c.f ? "✦ " : ""}
                      {usd(c.v)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {done && (
            <div className="mt-4 rounded-lg bg-surface p-3 sm:p-4">
              <p className="text-base font-bold">
                {view && total > view.avgPack ? "Beat the average! " : ""}This pack: <span className="tabular-nums">{usd(total)}</span>
                <span className="font-normal text-muted">
                  {" "}
                  · the average {label}: {usd(view?.avgPack ?? 0)}
                </span>
              </p>
              {best && best.v >= 100 && (
                <p className="mt-1 text-sm text-muted">
                  Best pull: {best.n || best.k} ({usd(best.v)}
                  {best.f ? ", foil" : ""}).
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a href="#prices" onClick={() => track("pack_open", { k: "prices" })} className="btn-primary min-h-11 px-5">
                  {isBox ? "Get the real box" : "Get the real pack"}
                  {boxPrice ? ` · ${boxPrice}` : ""}
                </a>
                <button type="button" onClick={open} className="btn-ghost min-h-11 px-4">
                  Open another
                </button>
                {isBox && (
                  <Link
                    href={worthHref}
                    onClick={() => track("pack_open", { k: "worth" })}
                    className="text-sm font-semibold underline underline-offset-2"
                  >
                    What a whole box is worth
                  </Link>
                )}
              </div>
              <p className="mt-3 text-xs text-muted">
                TCGplayer US$ market prices, before fees; cards under US$1 are hard to sell. Odds from Wizards&apos; &ldquo;Collecting{" "}
                {setName}&rdquo; article. A game: nothing to pay, nothing to win.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
