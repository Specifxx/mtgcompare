"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/track";
import { usePremium } from "@/components/premium/usePremium";
import { collectChanges, peekChanges, productRef, seenKey, type Change } from "@/lib/since-visit";
import { readVault } from "@/lib/vault";
import { ChangeLink } from "./SinceLastVisit";

// WHAT CHANGED SINCE A MEMBER'S LAST VISIT, ON THE HOME PAGE (owner, 2027-01-01: "Go with all of this"). The list was only on /account, and
// returning members land here. Signed-in members only, and only good news: a lower price, or back in stock, on what they opened, watch or
// own. At most three, one link to the rest. Nothing to say, nothing drawn. Not a pop-up, no prompt.
//  - Nothing on screen moves: it is put in the page only while its place is still below the screen, as it is under a full-screen hero.
//  - It counts as seen (and the header's number clears) only once it is on screen.
// Event `since_visit` {k: home_shown|home_click, n}.

const SHOWN = 3;

export function SinceHome({ className = "" }: { className?: string }) {
  const v = usePremium();
  const signedIn = v.status === "member" || v.status === "free";
  const slot = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLElement>(null);
  const [list, setList] = useState<Change[]>([]);
  const [own, setOwn] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    peekChanges().then(
      (l) => {
        if (!live || !l.length) return;
        setOwn(new Set(readVault().flatMap((i) => { const r = productRef(i.href); return r ? [seenKey(r)] : []; })));
        setList(l);
      },
      () => {
        /* no price list, no claim */
      },
    );
    return () => {
      live = false;
    };
  }, [signedIn]);

  // Put in the page only while the place is below the screen: nothing the visitor is reading moves.
  useEffect(() => {
    const el = slot.current;
    if (!el || !list.length || open) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && e.boundingClientRect.top >= window.innerHeight) setOpen(true);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [list, open]);

  // Seen only when it is on screen.
  useEffect(() => {
    const el = box.current;
    if (!el || !open) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        track("since_visit", { k: "home_shown", n: list.length });
        void collectChanges([]).catch(() => {});
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [open, list]);

  if (!list.length) return null;
  return (
    <div ref={slot} className={open ? className : undefined}>
      {open && (
        <section ref={box} className="card mx-auto max-w-3xl p-5 text-left sm:p-6" aria-labelledby="since-home-h" data-testid="since-home">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="since-home-h" className="font-display text-lg font-bold">Better since you last looked</h2>
            <a href="/account" className="inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">{list.length > SHOWN ? `All ${list.length}` : "Your account"}</a>
          </div>
          <ul className="divide-y divide-line">
            {list.slice(0, SHOWN).map((c) => (
              <li key={seenKey(c)}>
                <ChangeLink c={c} why={own.has(seenKey(c)) ? "You own this" : "You looked at this"} onClick={() => track("since_visit", { k: "home_click", n: list.length })} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
