"use client";

// "Split this box with friends" (lib/box-split.ts; the test kit's x1, 17-31 Dec 2026). A card under the price table of a product with
// a fixed pack count: pick how many people, see each person's share of the cheapest in-stock store price and their packs, and send the
// plan to the group chat. The link opens this page with the group size in the #hash and the card open at the top of its section, so
// the friends land on every store's price. Nothing is stored or sent but two Vercel events: `split` {k} and `share` {kind: split}
// (the growth report's word-of-mouth table); ShareArrival counts the visit the link brings (share_visit, medium split).
import { useEffect, useRef, useState } from "react";
import { track } from "@vercel/analytics";
import { money } from "@/lib/format";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { xpArm } from "@/lib/xp";
import { clampPeople, evenSizes, SPLIT_DEFAULT, SPLIT_MAX, SPLIT_MIN, splitFromHash, splitPlan, splitText, splitUrl } from "@/lib/box-split";

type Props = {
  name: string;
  path: string;
  market: string;
  packs: number;
  cheapest: { cents: number; store: string };
  /** Only show when a shared link brought the visitor (the test's control arm still gets its friend's plan). */
  arrivalOnly?: boolean;
  className?: string;
};

function ev(k: string) {
  try {
    track("split", { k });
  } catch {
    /* analytics never gets in the way */
  }
}

export function BoxSplit({ name, path, market, packs, cheapest, arrivalOnly = false, className = "" }: Props) {
  const [people, setPeople] = useState(SPLIT_DEFAULT);
  const [arrived, setArrived] = useState(false);
  const [note, setNote] = useState("");
  const box = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const n = splitFromHash(window.location.hash);
    if (n == null) return;
    // Two copies sit in the page (the x1 arms); only the one this visitor sees acts on the link.
    if ((xpArm("x1") === "on") === arrivalOnly) return;
    setPeople(n);
    setArrived(true);
    ev("arrive");
    // The friend came for this card: bring it into view once (same page, no navigation).
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: "center" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (arrivalOnly && !arrived) return null;
  const plan = splitPlan(cheapest.cents, packs, people);
  if (!plan) return null;
  const fmt = (c: number) => money(c, market);
  const even = evenSizes(packs);

  const pick = (n: number) => {
    setPeople(clampPeople(n));
    ev("size");
  };

  async function send() {
    if (!plan) return;
    const url = splitUrl(SITE_URL, path, plan.people);
    const text = splitText(name, plan, cheapest, fmt, SITE_NAME);
    try {
      track("share", { kind: "split" });
    } catch {
      /* never in the way */
    }
    ev("share");
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `Split: ${name}`, text, url });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setNote("Copied. Paste it in your group chat.");
    } catch {
      setNote("Couldn’t copy the link");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(""), 3000);
  }

  const btn = "inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-lg font-bold text-ink transition-colors hover:border-ink/30 disabled:opacity-40";
  return (
    <section ref={box} className={`card p-4 sm:p-5 ${className}`} aria-label="Split this with friends" data-box-split={arrived ? "arrived" : "page"}>
      <p className="text-xs font-bold uppercase tracking-wide text-brand">{arrived ? "A friend wants to split this" : "Splitting with friends?"}</p>
      <h2 className="mt-0.5 font-display text-lg font-bold leading-tight">
        {plan.people} people · {fmt(plan.eachCents)} each · {plan.packsEach} {plan.packsEach === 1 ? "pack" : "packs"} each
      </h2>
      <p className="mt-1 text-sm text-muted">
        {packs} packs at the cheapest in-stock price, {fmt(cheapest.cents)} at {cheapest.store}, before postage.
        {plan.leftover > 0 ? ` ${plan.leftover} ${plan.leftover === 1 ? "pack is" : "packs are"} left over to roll for.` : " No packs left over."}
      </p>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className={btn} onClick={() => pick(people - 1)} disabled={people <= SPLIT_MIN} aria-label="One fewer person">
          −
        </button>
        <span className="min-w-[4.5rem] text-center text-sm font-semibold" aria-live="polite">
          {plan.people} people
        </span>
        <button type="button" className={btn} onClick={() => pick(people + 1)} disabled={people >= Math.min(SPLIT_MAX, packs)} aria-label="One more person">
          +
        </button>
        {even.length > 0 && <span className="text-xs text-muted">Even split: {even.join(", ")}</span>}
      </div>
      <div className="relative mt-4">
        <button type="button" onClick={send} className="btn-primary flex min-h-11 w-full items-center justify-center sm:w-auto sm:px-6">
          Send the plan to your group
        </button>
        <span className="mt-1 block min-h-[1.25rem] text-xs text-muted" role="status" aria-live="polite">
          {note}
        </span>
      </div>
    </section>
  );
}
