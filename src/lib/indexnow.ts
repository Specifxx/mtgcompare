// IndexNow (Bing, Yandex, Seznam, Naver): tell the engines which pages exist so
// they recrawl now instead of on their own schedule. Google does not take it.
//
// The key is public by design: every engine fetches it from /indexnow.txt
// (src/app/indexnow.txt/route.ts) to check that a submission for this host is
// ours, and a key is verified per host, so sharing one across sites is allowed.
// MTG Compare's is the one the old manual workflow used; INDEXNOW_KEY in Vercel
// overrides it. The daily job (scripts/indexnow-submit.ts) reads whatever the
// live key file serves, so the two can never disagree.
//
// Pure: no database, no network of its own, and no package: the job runs it without an install, so nothing it imports may need one
// either (tests/no-install-jobs.test.ts). tests/indexnow.test.ts.
import { productNoindex, type TierStat } from "./index-tiers";

export const DEFAULT_INDEXNOW_KEY = "b30a9c7a9c944dff83bc180fd7d68430";

/** IndexNow's key format: 8 to 128 of a-z, A-Z, 0-9 and "-". */
export function isIndexNowKey(v: string | null | undefined): v is string {
  return !!v && /^[a-zA-Z0-9-]{8,128}$/.test(v);
}

export function indexNowKey(env: Record<string, string | undefined> = process.env): string {
  const k = env.INDEXNOW_KEY?.trim();
  return isIndexNowKey(k) ? k : DEFAULT_INDEXNOW_KEY;
}

const locs = (xml: string): string[] => [...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map((m) => m[1]!.replace(/&amp;/g, "&"));

/** Every page URL of a sitemap: a <sitemapindex> is followed one child at a time; a plain <urlset> is its own single child. */
export async function sitemapUrls(sitemapUrl: string, fetchText: (url: string) => Promise<string>, pause = 250): Promise<string[]> {
  const xml = await fetchText(sitemapUrl);
  if (!/<sitemapindex/.test(xml)) return locs(xml);
  const out: string[] = [];
  for (const child of locs(xml)) {
    out.push(...locs(await fetchText(child)));
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
  return [...new Set(out)];
}

export interface SubmissionPlan {
  origin: string;
  host: string;
  keyLocation: string;
  urls: string[];
  dropped: number;
}

/**
 * Where a submission goes: the origin of the sitemap's OWN URLs (the canonical
 * mtgcompare.app), only the URLs on it, and the key file there. IndexNow
 * answers 422 to any URL off the request's host: the old manual workflow named
 * the apex mtgcompare.app while every sitemap URL is on www, and MTG Compare's
 * daily run failed the same way for a week (a stale SITE_URL). Null without URLs.
 */
export function submissionPlan(urls: readonly string[]): SubmissionPlan | null {
  const first = urls.find((u) => /^https?:\/\//.test(u));
  if (!first) return null;
  const { origin, host } = new URL(first);
  const same = urls.filter((u) => {
    try {
      return new URL(u).host === host;
    } catch {
      return false;
    }
  });
  return { origin, host, keyLocation: `${origin}/indexnow.txt`, urls: same, dropped: urls.length - same.length };
}

/**
 * Small batches: IndexNow takes 10,000 URLs a request, but Bing wants a few URLs as they change, not the whole sitemap every day
 * (it told DexCompare so on 8 November 2026: "IndexNow is in batch mode").
 */
export const INDEXNOW_BATCH = 100;
/** The most URLs one run sends; what does not fit stays due. */
export const INDEXNOW_RUN_MAX = 1000;
/** A page that is not a product (home, set, type, guide…) goes again after this many days, this many a run. */
export const INDEXNOW_REFRESH_DAYS = 7;
export const INDEXNOW_REFRESH_MAX = 150;
/** A product goes again when its cheapest price moved this much since it was sent. */
export const INDEXNOW_MOVE_PCT = 5;
/**
 * The day the words at the top of our pages last changed everywhere (their first lines, merged 22 December and live that night): what
 * was sent before it is due again, once. Set it to the day after a release that rewords most pages.
 */
export const INDEXNOW_REWORDED = "2026-12-23";

/** A page the engines are told about. A product also has its cheapest price in that market, null when it has none. */
export interface PingPage {
  url: string;
  cents?: number | null;
}

/** When each URL was last sent, and at which price ("2026-12-23 14999"), kept between runs in the Actions cache (scripts/indexnow-submit.ts). */
export type SentState = Record<string, string>;

type StatRow = TierStat & { productId: string; market: string; lowestPriceCents: number | null };
type ProductRow = { id: string; slug: string; productType: string };

/**
 * Every product page these engines may list, most stores in stock first: the ones with enough listings to compare (lib/index-tiers.ts).
 * The sitemap names only the ones we ask Google to crawl, and IndexNow never reaches Google, so the engines that do take it hear of all
 * of them here, EU, NZ and SG included (their noindex names Googlebot only, lib/seo.ts).
 */
export function openProductPages(origin: string, stats: readonly StatRow[], products: readonly ProductRow[]): PingPage[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return stats
    .flatMap((s) => {
      const p = byId.get(s.productId);
      return p && !productNoindex(s, p.productType) ? [{ s, url: `${origin}/${s.market.toLowerCase()}/p/${p.slug}` }] : [];
    })
    .sort((a, b) => b.s.inStockStores - a.s.inStockStores || b.s.listedStores - a.s.listedStores || a.url.localeCompare(b.url))
    .map(({ s, url }) => ({ url, cents: s.lowestPriceCents }));
}

/** The sitemap in its own order (hubs first), each product with its price, then the open products it does not name. */
export function pingPages(sitemap: readonly string[], products: readonly PingPage[]): PingPage[] {
  const priced = new Map(products.map((p) => [p.url, p]));
  const listed = new Set(sitemap);
  return [...sitemap.map((url) => priced.get(url) ?? { url }), ...products.filter((p) => !listed.has(p.url))];
}

/** A price to tell: the product's first, or one that moved. Sold out is not: the page goes again when a price comes back. */
function priceMoved(now: number | null | undefined, then: string | undefined): boolean {
  if (now == null) return false;
  return !then || Math.abs(now - Number(then)) / Number(then) >= INDEXNOW_MOVE_PCT / 100;
}

/**
 * What a run sends: first pages never sent, reworded since or, for a product, at another price (list order, hubs first); then the
 * other pages sent longest ago and at least INDEXNOW_REFRESH_DAYS ago, a few a run. Up to INDEXNOW_RUN_MAX.
 */
export function pickPages(pages: readonly PingPage[], sent: SentState, today: string, max = INDEXNOW_RUN_MAX): PingPage[] {
  const cutoff = new Date(Date.parse(`${today}T00:00:00Z`) - INDEXNOW_REFRESH_DAYS * 86_400_000).toISOString().slice(0, 10);
  const news: PingPage[] = [];
  const stale: { p: PingPage; day: string }[] = [];
  for (const p of pages) {
    const [day, cents] = (sent[p.url] ?? "").split(" ");
    if (!day || (day < INDEXNOW_REWORDED && today >= INDEXNOW_REWORDED) || priceMoved(p.cents, cents)) news.push(p);
    else if (p.cents === undefined && day <= cutoff) stale.push({ p, day });
  }
  const again = stale.sort((a, b) => a.day.localeCompare(b.day)).slice(0, INDEXNOW_REFRESH_MAX);
  return [...news, ...again.map((x) => x.p)].slice(0, max);
}

/** The state after a run: today and the price for what was sent, and only pages still on the list. */
export function nextState(pages: readonly PingPage[], sent: SentState, done: readonly PingPage[], today: string): SentState {
  const keep = new Set(pages.map((p) => p.url));
  const out: SentState = {};
  for (const [u, d] of Object.entries(sent)) if (keep.has(u)) out[u] = d;
  for (const p of done) out[p.url] = p.cents == null ? today : `${today} ${p.cents}`;
  return out;
}
