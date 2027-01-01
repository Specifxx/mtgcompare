"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/track";
import { useSuggestedRegion } from "@/components/RegionSuggest";
import { suggestTarget } from "@/components/PriceAlertForm";
import { money } from "@/lib/format";
import type { Pick as PickT } from "@/lib/picks";
import { REGIONS, type Region } from "@/lib/regions";
import { readSince, type Seen } from "@/lib/since-visit";
import { readStored, setPriceWatch, writeStored } from "@/lib/premium-member";

type Row = Pick<PickT, "id" | "slug" | "name" | "img" | "cents">;

/** What they opened themselves first (this browser's memory, this region, in stock), then today's popular boxes: three in all. */
export function ownFirst(seen: readonly Seen[], r: Region, popular: readonly Row[], max = 3): Row[] {
  const mine = seen.filter((s) => s.r === r && s.id && s.c != null).map((s): Row => ({ id: s.id, slug: s.slug, name: s.n, img: s.img, cents: s.c }));
  const have = new Set<string>();
  return [...mine.slice(0, 2), ...popular].filter((p) => !have.has(p.slug) && !!have.add(p.slug)).slice(0, max);
}

/**
 * After a giveaway entry: "watch one price" with ONE TAP (weekly usage thread, owner 2026-12-16: "work iteratively ... until we are at
 * 95% weekly usage"). Of 73 December MTG entrants only 1 held a watch and about 5% came back the week after; accounts with a watch come
 * back about three times as often. So the entered panel offers three of the region's most popular in-stock boxes (the landing page's
 * picks, /api/picks/<region>, CDN-cached), each with the product page's own one-tap alert (10% under today's lowest, lib/premium-member
 * setPriceWatch). A watch also earns the round's free bonus (RiftCompare lib/giveaway-server.ts counts sister alerts from the
 * February rounds). Nothing opens by itself; no Amazon or eBay link; events `giveaway_watch` {k: shown|set|error, s: surface}.
 * The same three picks sit on the profile page while a member has no alert yet (`surface="profile"`): a signed-in member with nothing
 * set is the account that never comes back. And on /watches while it is empty (`surface="watches"`): the "Free price alerts" sign-in
 * slide lands there, so a new member used to arrive at an empty list.
 */
export function GiveawayWatchPicks({ surface = "giveaway" }: { surface?: "giveaway" | "profile" | "watches" } = {}) {
  const { known, region } = useSuggestedRegion();
  const r = known ? (region ?? "us") : null;
  const [picks, setPicks] = useState<Row[] | null>(null);
  const [done, setDone] = useState<
    Record<string, "busy" | "on" | "confirm" | string>
  >({});

  useEffect(() => {
    if (!r) return;
    let live = true;
    fetch(`/api/picks/${r}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((j: { picks?: PickT[] } | null) => {
        if (!live) return;
        const list = ownFirst(readSince().seen, r, (j?.picks ?? []).filter((p) => p.id && p.cents != null));
        setPicks(list);
        if (list.length) track("giveaway_watch", { k: "shown", region: r, s: surface });
      })
      .catch(() => live && setPicks([]));
    return () => {
      live = false;
    };
  }, [r, surface]);

  if (!r || !picks?.length) return null;
  const market = REGIONS[r].market;

  async function watch(p: Row) {
    const cur = readStored();
    if (!cur || !p.id || p.cents == null) return;
    setDone((d) => ({ ...d, [p.slug]: "busy" }));
    const res = await setPriceWatch(
      cur.t,
      p.id,
      market,
      suggestTarget(p.cents),
    );
    if (res.ok) {
      track("giveaway_watch", { k: "set", region: r!, s: surface });
      setDone((d) => ({ ...d, [p.slug]: res.active ? "on" : "confirm" }));
    } else {
      if (res.signIn) writeStored(null);
      track("giveaway_watch", { k: "error", region: r!, s: surface });
      setDone((d) => ({ ...d, [p.slug]: res.message }));
    }
  }

  return (
    <div
      className={surface === "giveaway" ? "mb-4 rounded-xl border border-line p-3" : "card mt-4 p-4"}
      data-testid="giveaway-watch-picks"
    >
      <p className="font-semibold">
        Watch one price: we email you when it drops
      </p>
      <p className="mt-0.5 text-sm text-muted">
        {surface === "giveaway"
          ? "One tap, free, and a watch earns this round\u2019s free bonus too."
          : "One tap, free. Change the price any time in Price alerts."}
      </p>
      <ul className="mt-2 space-y-2">
        {picks.map((p) => {
          const s = done[p.slug];
          return (
            <li key={p.slug} className="flex items-center gap-3">
              {p.img ? (
                <img
                  src={p.img}
                  alt={p.name}
                  width={40}
                  height={40}
                  loading="lazy"
                  className="h-10 w-10 shrink-0 rounded object-contain"
                />
              ) : null}
              <a
                href={`/${r}/p/${p.slug}`}
                className="min-w-0 flex-1 truncate text-sm hover:underline"
              >
                {p.name}{" "}
                <span className="text-muted">· {money(p.cents, market)}</span>
              </a>
              {s === "on" ? (
                <span
                  className="text-sm font-semibold text-brand-strong"
                  role="status"
                >
                  ✓ Watching
                </span>
              ) : s === "confirm" ? (
                <span className="text-sm" role="status">
                  Check your inbox
                </span>
              ) : (
                <button
                  type="button"
                  className="btn-ghost shrink-0 text-sm"
                  disabled={s === "busy"}
                  onClick={() => void watch(p)}
                >
                  {s === "busy" ? "Saving…" : "Watch price"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {Object.values(done).find(
        (v) => v !== "busy" && v !== "on" && v !== "confirm",
      ) ? (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {Object.values(done).find(
            (v) => v !== "busy" && v !== "on" && v !== "confirm",
          )}
        </p>
      ) : null}
    </div>
  );
}
