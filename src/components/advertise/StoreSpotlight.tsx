"use client";

import { useEffect, useMemo, useState } from "react";

// STORE SPOTLIGHT (owner, 2026-12-09; DECISIONS.md "Store spotlight"). A store that bought the spotlight on RiftCompare's shared
// ad service (lib/sister-ads/spotlight.ts there) gets ONE labelled box right under this product's price table, only when the
// visitor is in the store's own market and the store has this product in stock here. It names the store, shows the store's own
// line and links to that store's row for this product. It is an ad and says so: never a price row, never the best price, never
// a change of order (the table above stays sorted by price for everyone). Nothing shows and no space is held otherwise.
// Views and clicks are counted on RiftCompare by beacon (/spotlight/seen, /spotlight/go) for the store's report; the link itself
// goes straight to the store, never through a redirect, so it never depends on RiftCompare being up.
// Self-contained and self-styled, so the same file runs on DexCompare, MTG Compare and OP Compare.

interface Spot { id: string; store: string; name: string; line: string | null; region: string; startsAt: string; endsAt: string }
export interface SpotlightRow { url: string; inStock: boolean }

const CSS = `
.ss-box{margin-top:.75rem;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:.8rem;padding:.75rem .9rem;display:flex;gap:.75rem;align-items:center;justify-content:space-between;flex-wrap:wrap}
.ss-box .ss-n{font-weight:700;line-height:1.25}
.ss-box .ss-l{font-size:.85rem;opacity:.8;margin-top:.1rem}
.ss-box .ss-tag{font-size:.65rem;font-weight:700;border:1px solid color-mix(in srgb,currentColor 35%,transparent);border-radius:.3rem;padding:0 .3rem;opacity:.7;margin-right:.4rem;vertical-align:middle}
.ss-box a.ss-b{display:inline-flex;align-items:center;min-height:2.75rem;padding:0 1rem;border-radius:.6rem;border:1px solid color-mix(in srgb,currentColor 35%,transparent);font-weight:700;text-decoration:none;color:inherit;white-space:nowrap}
.ss-box a.ss-b:hover{border-color:color-mix(in srgb,currentColor 60%,transparent)}
`;

function hostOf(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.hostname.toLowerCase().replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

/** A row belongs to the store only by its own host or a subdomain of it, never a look-alike. */
function isStore(url: string, store: string): boolean {
  const h = hostOf(url);
  return !!h && (h === store || h.endsWith(`.${store}`));
}

/** The store's row, tagged so the store sees these visits in its own analytics. */
function tagged(url: string, site: string): string {
  try {
    const u = new URL(url);
    if (!u.searchParams.has("utm_source")) {
      u.searchParams.set("utm_source", site);
      u.searchParams.set("utm_medium", "spotlight");
    }
    return u.toString();
  } catch {
    return url;
  }
}

/** Fire-and-forget POST to RiftCompare's counters. Never blocks or changes where a link goes. */
function beacon(url: string) {
  try {
    if (!navigator.sendBeacon?.(url)) fetch(url, { method: "POST", keepalive: true, mode: "no-cors" }).catch(() => {});
  } catch {
    /* counting is optional */
  }
}

/** A click, for the store's report. The link itself goes straight to the store, so it works whether or not this arrives. */
function countClick(api: string, id: string) {
  beacon(`${api}/api/sister-ads/spotlight/go?id=${encodeURIComponent(id)}`);
}

/** One view per spotlight per tab, so the store's report counts people, not reloads. Nothing about the visitor is sent. */
function countView(api: string, id: string) {
  try {
    const k = `ss-seen:${id}`;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1");
    beacon(`${api}/api/sister-ads/spotlight/seen?id=${encodeURIComponent(id)}`);
  } catch {
    /* counting is optional */
  }
}

function event(name: string, s: Spot) {
  try {
    (window as unknown as { va?: (e: string, p: unknown) => void }).va?.("event", { name, data: { ad: s.id, store: s.store } });
  } catch {
    /* analytics is optional */
  }
}

export function StoreSpotlight({ site, market, rows, api = "https://riftcompare.com" }: { site: string; market: string; rows: SpotlightRow[]; api?: string }) {
  const [feed, setFeed] = useState<Spot[] | null>(null);

  useEffect(() => {
    let live = true;
    const run = () =>
      fetch(`${api}/api/sister-ads/${site}/spotlights`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => live && setFeed(Array.isArray(j?.spotlights) ? j.spotlights : []))
        .catch(() => {});
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => void };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 1200);
    return () => {
      live = false;
    };
  }, [api, site]);

  const shown = useMemo(() => {
    const now = Date.now();
    for (const s of feed ?? []) {
      if (!s || typeof s.id !== "string" || typeof s.store !== "string" || typeof s.name !== "string") continue;
      if (String(s.region).toUpperCase() !== market.toUpperCase()) continue;
      if (!(Date.parse(s.startsAt) <= now && now < Date.parse(s.endsAt))) continue;
      const row = rows.find((r) => r.inStock && isStore(r.url, s.store));
      if (row) return { s, url: tagged(row.url, site) };
    }
    return null;
  }, [feed, market, rows, site]);

  useEffect(() => {
    if (!shown) return;
    event("spotlight_seen", shown.s);
    countView(api, shown.s.id);
  }, [api, shown]);

  if (!shown) return null;
  const { s, url } = shown;
  const click = () => {
    event("spotlight_click", s);
    countClick(api, s.id);
  };
  return (
    <aside className="ss-box" aria-label="Advertisement" data-store-spotlight>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <span>
        <span className="ss-n" style={{ display: "block" }}>
          <span className="ss-tag">Ad</span>
          {s.name} has this in stock
        </span>
        {s.line && <span className="ss-l" style={{ display: "block" }}>{s.line}</span>}
      </span>
      <a className="ss-b" href={url} target="_blank" rel="sponsored nofollow noopener" onClick={click} onAuxClick={(e) => e.button === 1 && click()}>
        View at {s.name}
      </a>
    </aside>
  );
}
