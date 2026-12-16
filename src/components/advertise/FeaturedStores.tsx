"use client";
// FEATURED STORES on the store directory (UI pass 2026-12-16, round 5; the Spotlight package, components/advertise/StoreSpotlight.tsx).
// A store with a live spotlight in this market is also shown here, in one labelled box between the "most in stock" list and the A-Z
// table: its name, its own line, a link to its page here and one to its shop. It is an ad and says so; it never touches the ranking
// above or the table below. Read from the same CDN-cached feed as the product-page box, in the browser, after the page is idle; the
// box sits below the first screen and holds no space until there is a store to show, so nothing visible moves. A click on the
// shop link counts on RiftCompare as a spotlight click (/spotlight/go), the same counter as the product-page box.
import { useEffect, useState } from "react";
import Link from "@/components/Link";

interface Spot { id: string; store: string; name: string; line: string | null; region: string; startsAt: string; endsAt: string }
export interface FeaturedStore { key: string; host: string; base: string }

function tagged(url: string, domain: string): string {
  try {
    const u = new URL(url);
    if (!u.searchParams.has("utm_source")) {
      u.searchParams.set("utm_source", domain);
      u.searchParams.set("utm_medium", "spotlight");
    }
    return u.toString();
  } catch {
    return url;
  }
}

export function FeaturedStores({ site, domain, market, region, stores, api = "https://riftcompare.com" }: { site: string; domain: string; market: string; region: string; stores: FeaturedStore[]; api?: string }) {
  const [spots, setSpots] = useState<{ s: Spot; st: FeaturedStore }[]>([]);
  useEffect(() => {
    let live = true;
    const run = () =>
      fetch(`${api}/api/sister-ads/${site}/spotlights`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!live || !Array.isArray(j?.spotlights)) return;
          const now = Date.now();
          const out: { s: Spot; st: FeaturedStore }[] = [];
          for (const s of j.spotlights as Spot[]) {
            if (!s || typeof s.id !== "string" || typeof s.store !== "string" || typeof s.name !== "string") continue;
            if (String(s.region).toUpperCase() !== market.toUpperCase()) continue;
            if (!(Date.parse(s.startsAt) <= now && now < Date.parse(s.endsAt))) continue;
            const st = stores.find((x) => x.host === s.store || x.host.endsWith(`.${s.store}`));
            if (st && !out.some((o) => o.st.key === st.key)) out.push({ s, st });
          }
          setSpots(out.slice(0, 3));
        })
        .catch(() => {});
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => void };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 1200);
    return () => {
      live = false;
    };
  }, [api, site, market, stores]);
  if (!spots.length) return null;
  const go = (id: string) => {
    try {
      const u = `${api}/api/sister-ads/spotlight/go?id=${encodeURIComponent(id)}`;
      if (!navigator.sendBeacon?.(u)) fetch(u, { method: "POST", keepalive: true, mode: "no-cors" }).catch(() => {});
    } catch {
      /* counting is optional */
    }
  };
  return (
    <aside aria-label="Advertisement" className="mt-14" data-store-spotlight>
      <h2 className="eyebrow mb-3">
        <span className="mr-1.5 rounded border border-line px-1 text-[10px] font-bold">Ad</span>
        Featured {spots.length === 1 ? "store" : "stores"}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {spots.map(({ s, st }) => (
          <li key={s.id} className="card flex flex-col gap-3 p-4">
            <div className="min-w-0">
              <p className="font-display text-lg font-bold leading-6">{s.name}</p>
              {s.line && <p className="mt-1 text-sm text-muted">{s.line}</p>}
            </div>
            <div className="mt-auto flex flex-wrap gap-2">
              <Link href={`/${region}/stores/${st.key}`} prefetch={false} className="btn-soft">
                See its prices
              </Link>
              <a className="btn-ghost" href={tagged(st.base, domain)} target="_blank" rel="sponsored nofollow noopener" onClick={() => go(s.id)} onAuxClick={(e) => e.button === 1 && go(s.id)}>
                Visit {st.host} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
