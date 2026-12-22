// Re-read the cheapest offers' own product pages before a price is quoted outside the site (Reddit feedback, 2026-12-21: "$94 became
// $108", "couldn't find the advertised Star Trek box"). Manual: .github/workflows/verify-cheapest.yml (workflow_dispatch). Reads the
// committed public data (data/public/), asks each of the cheapest few in-stock Shopify offers' `/products/<handle>.js` (robots.txt
// obeyed, one request at a time, a second apart), and writes a report: which offers match the store, which changed or sold out, and
// the first price that is safe to quote. It changes no stored data and commits nothing; the next import corrects the listings.
//
//   npx tsx scripts/verify-cheapest.ts --region us --products star-trek-play-booster-box,star-trek-collector-booster-box
//   npx tsx scripts/verify-cheapest.ts --region us --top 20        (the 20 products the most US stores have in stock)
import fs from "node:fs";
import path from "node:path";
import { REGIONS, type Region } from "../src/lib/regions";
import { STORE_BY_KEY, isMarketplace } from "../src/lib/stores";
import { offerStock } from "../src/lib/sealed-offers";
import { SCRAPE_HEADERS, robotsAllows, sleep } from "../src/lib/scrape-http";
import { judgeLive, quotable, shopifyJsUrl, verdictText, type LiveVerdict, type ShopifyProductJs } from "../src/lib/verify-offer";

const DIR = path.join(process.cwd(), "data", "public");
const PER_PRODUCT = 3; // the cheapest few: if the first has gone, the next one is the price to quote
const DELAY_MS = 1_000;

function arg(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? null) : null;
}

const read = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) as T;

/** The product JSON: the parsed body, null for a page that is gone (404/410), or a reason it could not be read. */
async function fetchJs(url: string): Promise<{ js: ShopifyProductJs | null } | { why: string }> {
  try {
    const res = await fetch(url, { headers: { ...SCRAPE_HEADERS, "Cache-Control": "no-cache" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
    if (res.status === 404 || res.status === 410) return { js: null };
    if (!res.ok) return { why: `HTTP ${res.status}` };
    return { js: (await res.json()) as ShopifyProductJs };
  } catch (e) {
    return { why: (e as Error).name === "TimeoutError" ? "timed out" : "could not connect" };
  }
}

interface Row { productId: string; store: string; market: string; title: string; url: string; priceCents: number; inStock: boolean; lastSeen?: string }

async function main() {
  const region = (arg("region") ?? "us").toLowerCase() as Region;
  const r = REGIONS[region];
  if (!r) throw new Error(`unknown region ${region}`);
  const money = (c: number) => new Intl.NumberFormat(r.locale, { style: "currency", currency: r.currency }).format(c / 100);
  const meta = read<{ generatedAt: string; seen: Record<string, string> }>("meta.json");
  const products = read<{ id: string; slug: string; name: string }[]>("products.json");
  const stats = read<{ productId: string; market: string; inStockStores: number }[]>("product-stats.json");
  const offers = read<Row[]>("offers.json");
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const byId = new Map(products.map((p) => [p.id, p]));
  const wanted = (arg("products") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const top = Number(arg("top") ?? (wanted.length ? 0 : 20));
  const picked = wanted.length
    ? wanted.map((s) => bySlug.get(s) ?? (console.warn(`no product ${s}`), null)).filter((p): p is NonNullable<typeof p> => !!p)
    : stats
        .filter((s) => s.market === r.market)
        .sort((a, b) => b.inStockStores - a.inStockStores)
        .slice(0, top)
        .map((s) => byId.get(s.productId)!)
        .filter(Boolean);
  const now = Date.now();
  const lines: string[] = [
    `## Cheapest offers re-checked at the store, ${r.name}`,
    "",
    `Data from the import of ${meta.generatedAt}; checked ${new Date(now).toISOString()}. Quote only a ✅ price. A ⚠️ row is fixed by the next import.`,
    "",
    "| Product | Shop | Our price | At the store | Quote |",
    "|---|---|---:|---|---|",
  ];
  const summary: { slug: string; quote: { store: string; cents: number } | null; checked: { store: string; cents: number; verdict: LiveVerdict }[] }[] = [];
  for (const p of picked) {
    const open = offers
      .filter((o) => o.productId === p.id && o.market === r.market)
      .map((o) => ({ ...o, lastSeen: o.lastSeen ?? meta.seen[o.store] ?? meta.generatedAt }))
      .filter((o) => offerStock(o, now) === "open")
      .filter((o) => {
        const s = STORE_BY_KEY.get(o.store);
        return !!s && !isMarketplace(s);
      })
      .sort((a, b) => a.priceCents - b.priceCents)
      .slice(0, PER_PRODUCT);
    const checked: (typeof summary)[number]["checked"] = [];
    let quote: { store: string; cents: number } | null = null;
    for (const o of open) {
      const store = STORE_BY_KEY.get(o.store)!;
      const js = store.platform === "shopify" ? shopifyJsUrl(o.url) : null;
      let verdict: LiveVerdict;
      if (!js) verdict = { state: "unchecked", why: `${store.platform} page` };
      else {
        const allowed = await robotsAllows(new URL(js).origin);
        if (!allowed(new URL(js).pathname)) verdict = { state: "unchecked", why: "robots.txt" };
        else {
          const got = await fetchJs(js);
          verdict = "why" in got ? { state: "unchecked", why: got.why } : judgeLive(o, got.js);
          await sleep(DELAY_MS);
        }
      }
      checked.push({ store: o.store, cents: o.priceCents, verdict });
      if (!quote && quotable(verdict)) quote = { store: store.name, cents: o.priceCents };
      const mark = quotable(verdict) ? "✅" : verdict.state === "unchecked" ? "·" : "⚠️";
      lines.push(`| ${p.name} | ${store.name} | ${money(o.priceCents)} | ${verdictText(verdict, money)} | ${mark} |`);
    }
    if (!open.length) lines.push(`| ${p.name} | none in stock | | | |`);
    summary.push({ slug: p.slug, quote, checked });
  }
  lines.push("", "Shops on other platforms (WooCommerce, BigCommerce) are not re-read here: check their page by hand before quoting them.");
  const md = lines.join("\n");
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  fs.writeFileSync("verify-cheapest.json", JSON.stringify({ region, checkedAt: new Date(now).toISOString(), data: meta.generatedAt, products: summary }, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
