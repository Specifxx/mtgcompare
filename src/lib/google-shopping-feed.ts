// Reading a shop's Google Shopping (Google Merchant Center) product feed: the RSS 2.0 or Atom XML file a shop already
// publishes for Google, with one <item>/<entry> per product and its facts in the g: namespace (g:id, g:title, g:link,
// g:image_link, g:price "13.99 EUR", g:sale_price, g:availability, g:condition, g:gtin). For a shop whose storefront has no
// public product JSON (a custom Next.js shop, OpenCart, Squarespace) but which sends us its feed (DECISIONS.md, 2026-12-11).
//
// SELF-CONTAINED ON PURPOSE: no import, so the same file is copied byte for byte into every site that reads such a feed
// (DexCompare, MTG Compare first). The site decides what a title means (its own matcher, by title or by GTIN); this file
// only reads the feed honestly:
//
// - robots.txt of the FEED's host is obeyed under RFC 9309: the longest matching rule wins, `*` and `$` wildcards count,
//   Allow wins a tie, every `User-agent: *` group is merged. A missing robots.txt (any 4xx) allows; one we cannot read
//   (5xx, timeout, network) allows nothing, so the feed is not read that run.
// - One request for robots.txt and one for the feed. A 401, 403 or 429 is a stop for the run, never retried or worked
//   around. The feed is read at most once per run, with an honest User-Agent that names the site.
// - The feed must state its currency on every price; an item priced in another currency than the market's fails the whole
//   read (the caller keeps yesterday's rows), as a Shopify store that changed currency does. Prices are never converted.
// - Only new items (g:condition absent or "new"); a link off the shop's own host is dropped (a feed never sends a buyer
//   elsewhere); a sale price counts only inside its stated window.

export type FeedAvailability = "in_stock" | "preorder" | "backorder" | "out_of_stock";

export interface GoogleFeedItem {
  id: string;
  title: string;
  link: string;
  imageUrl: string | null;
  priceCents: number;
  currency: string;
  availability: FeedAvailability;
  condition: string | null; // "new" | "used" | "refurbished" | null (not stated)
  gtin: string | null; // digits as the shop wrote them, check digit verified
  brand: string | null;
  itemGroupId: string | null;
  productType: string | null; // the shop's own category path, first one
}

export interface GoogleFeedRead {
  ok: boolean;
  items: GoogleFeedItem[];
  // Why the read failed or what was left out; shown on the importer's log and /admin.
  error: string | null;
  skipped: { otherCondition: number; offHost: number; noPrice: number };
}

const MAX_FEED_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

// ── XML helpers (a Google feed is flat: no nested product structure we need) ──────────────────────────────────────────

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      }
      return NAMED[e.toLowerCase()] ?? m;
    });
}

/** The text of the first <tag> (with or without the g: prefix) in one item; null when absent or empty. */
function field(chunk: string, tag: string): string | null {
  for (const name of [`g:${tag}`, tag]) {
    const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i");
    const m = re.exec(chunk);
    if (m) {
      const v = decodeXml(m[1]).replace(/\s+/g, " ").trim();
      if (v) return v;
    }
  }
  return null;
}

/** Atom's <link href="…"/> when the item has no text link. */
function atomLink(chunk: string): string | null {
  const m = /<link\b[^>]*\bhref="([^"]+)"/i.exec(chunk);
  return m ? decodeXml(m[1]).trim() : null;
}

/** "13.99 EUR", "13,99 EUR", "EUR 13.99", "1.299,00 EUR", "1,299.00 USD" → cents and the stated currency; null when no ISO code. */
export function parseFeedPrice(raw: string | null): { cents: number; currency: string } | null {
  if (!raw) return null;
  const t = raw.trim();
  const code = /\b([A-Z]{3})\b/.exec(t)?.[1];
  if (!code) return null; // the feed spec requires the code; a price without one is never guessed
  let num = t.replace(/\b[A-Z]{3}\b/, "").replace(/[^\d.,]/g, "");
  if (!num) return null;
  const lastDot = num.lastIndexOf(".");
  const lastComma = num.lastIndexOf(",");
  if (lastComma > lastDot) {
    // the comma is the decimal mark when 1-2 digits follow it ("13,99", "1.299,00"); else a thousands mark ("1,299")
    num = /,\d{1,2}$/.test(num) ? num.replace(/\./g, "").replace(",", ".") : num.replace(/,/g, "");
  } else {
    num = num.replace(/,/g, "");
    if (/^\d{1,3}(\.\d{3})+$/.test(num)) num = num.replace(/\./g, ""); // "1.299" / "1.299.000" in a European feed: thousands marks
  }
  const value = Number(num);
  if (!Number.isFinite(value) || value <= 0) return null;
  return { cents: Math.round(value * 100), currency: code };
}

function checkDigitOk(d: string): boolean {
  let sum = 0;
  const body = d.slice(0, -1);
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(d[d.length - 1]);
}

/** A GTIN the shop wrote, kept only with a right check digit (8, 12, 13 or 14 digits). */
export function feedGtin(raw: string | null): string | null {
  const d = String(raw ?? "").replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(d.length) || /^0+$/.test(d)) return null;
  return checkDigitOk(d) ? d : null;
}

function availabilityOf(raw: string | null): FeedAvailability {
  const v = (raw ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  if (v === "in_stock" || v === "instock" || v === "available_for_order") return "in_stock";
  if (v === "preorder" || v === "pre_order") return "preorder";
  if (v === "backorder") return "backorder";
  return "out_of_stock"; // "out of stock", unknown or missing: never claimed in stock
}

/** Is `now` inside a g:sale_price_effective_date window ("2026-12-01T00:00+0100/2026-12-24T23:59+0100")? No window = always. */
export function saleActive(window: string | null, now = new Date()): boolean {
  if (!window) return true;
  const [from, to] = window.split("/").map((s) => Date.parse(s.trim()));
  if (!Number.isFinite(from) || !Number.isFinite(to)) return false; // a window we cannot read is not trusted
  return now.getTime() >= from && now.getTime() <= to;
}

function hostOf(u: string): string | null {
  try {
    return new URL(u).host.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** The shop's own host or a subdomain of it (shop.example.com for example.com). */
function onHost(link: string, shopHost: string): boolean {
  const h = hostOf(link);
  return !!h && (h === shopHost || h.endsWith(`.${shopHost}`));
}

/**
 * Every item of a Google Shopping feed, normalised. Pure (tests/google-shopping-feed.test.ts). `shopBase` is the shop's
 * origin: a link off its host is dropped. Items with no usable price or a used/refurbished condition are counted, not kept.
 */
export function parseGoogleShoppingFeed(xml: string, shopBase: string, now = new Date()): { items: GoogleFeedItem[]; skipped: GoogleFeedRead["skipped"] } {
  const shopHost = hostOf(shopBase) ?? "";
  const skipped = { otherCondition: 0, offHost: 0, noPrice: 0 };
  const items: GoogleFeedItem[] = [];
  const chunks = xml.split(/<(?:item|entry)(?=[\s>])[^>]*>/i).slice(1).map((c) => c.split(/<\/(?:item|entry)>/i)[0]);
  for (const chunk of chunks) {
    const title = field(chunk, "title");
    const link = field(chunk, "link") ?? atomLink(chunk);
    if (!title || !link) continue;
    if (!onHost(link, shopHost)) {
      skipped.offHost++;
      continue;
    }
    const condition = field(chunk, "condition")?.toLowerCase() ?? null;
    if (condition && condition !== "new") {
      skipped.otherCondition++;
      continue;
    }
    const regular = parseFeedPrice(field(chunk, "price"));
    const sale = parseFeedPrice(field(chunk, "sale_price"));
    let price = regular;
    if (sale && saleActive(field(chunk, "sale_price_effective_date"), now) && (!regular || (sale.currency === regular.currency && sale.cents < regular.cents))) price = sale;
    if (!price) {
      skipped.noPrice++;
      continue;
    }
    const image = field(chunk, "image_link");
    items.push({
      id: field(chunk, "id") ?? link,
      title,
      link,
      imageUrl: image && /^https:\/\//.test(image) ? image : null,
      priceCents: price.cents,
      currency: price.currency,
      availability: availabilityOf(field(chunk, "availability")),
      condition,
      gtin: feedGtin(field(chunk, "gtin")),
      brand: field(chunk, "brand"),
      itemGroupId: field(chunk, "item_group_id"),
      productType: field(chunk, "product_type"),
    });
  }
  return { items, skipped };
}

// ── robots.txt, RFC 9309 ─────────────────────────────────────────────────────────────────────────────────────────────

export interface RobotsRule {
  allow: boolean;
  pattern: string;
}

/** The rules of every `User-agent: *` group, merged (RFC 9309 2.2.1). A file with no `*` group has no rules for us. */
export function parseRobots(text: string): RobotsRule[] {
  const rules: RobotsRule[] = [];
  let agents: string[] = [];
  let inRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (inRules) {
        agents = [];
        inRules = false;
      }
      agents.push(value.toLowerCase());
      continue;
    }
    if (key !== "allow" && key !== "disallow") continue;
    inRules = true;
    if (!agents.includes("*") || !value) continue; // an empty Disallow allows everything: no rule
    rules.push({ allow: key === "allow", pattern: value });
  }
  return rules;
}

function patternMatches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = body
    .split("*")
    .map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${re}${anchored ? "$" : ""}`).test(path);
}

/** RFC 9309: the most specific (longest) matching rule decides; Allow wins a tie; no matching rule allows. `path` includes the query. */
export function robotsPathAllowed(rules: RobotsRule[], path: string): boolean {
  let best: RobotsRule | null = null;
  for (const r of rules) {
    if (!patternMatches(r.pattern, path)) continue;
    if (!best || r.pattern.length > best.pattern.length || (r.pattern.length === best.pattern.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

// ── Network ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface FeedFetchOptions {
  userAgent: string; // honest: names the site, e.g. "DexCompareBot/1.0 (+https://dexcompare.io; compareempire@gmail.com)"
  fetchImpl?: typeof fetch; // tests
  now?: Date;
}

async function fetchText(url: string, o: FeedFetchOptions): Promise<{ status: number; text: string | null }> {
  try {
    const res = await (o.fetchImpl ?? fetch)(url, {
      headers: { "User-Agent": o.userAgent, Accept: "application/xml, text/xml, application/rss+xml, text/plain;q=0.8, */*;q=0.5" },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return { status: res.status, text: null };
    const len = Number(res.headers.get("content-length"));
    if (Number.isFinite(len) && len > MAX_FEED_BYTES) return { status: 413, text: null };
    const text = await res.text();
    return { status: res.status, text: text.length > MAX_FEED_BYTES ? null : text };
  } catch {
    return { status: 0, text: null };
  }
}

const empty = () => ({ otherCondition: 0, offHost: 0, noPrice: 0 });

/**
 * Read one shop's feed for a market charging `currency`. Never throws: a failed read is { ok: false, error }, and the
 * caller keeps yesterday's rows. A blocking answer (401/403/429) says so in `error`; it is never retried.
 */
export async function readGoogleShoppingFeed(feedUrl: string, shopBase: string, currency: string, o: FeedFetchOptions): Promise<GoogleFeedRead> {
  let url: URL;
  try {
    url = new URL(feedUrl);
  } catch {
    return { ok: false, items: [], error: `not a feed URL: ${feedUrl}`, skipped: empty() };
  }
  if (url.protocol !== "https:") return { ok: false, items: [], error: "feed is not https", skipped: empty() };
  const robots = await fetchText(`${url.origin}/robots.txt`, o);
  if (robots.status === 0 || robots.status >= 500) return { ok: false, items: [], error: `robots.txt of ${url.host} unreadable (${robots.status || "network"}): nothing read`, skipped: empty() };
  if (robots.text != null && !robotsPathAllowed(parseRobots(robots.text), url.pathname + url.search)) {
    return { ok: false, items: [], error: `robots.txt of ${url.host} disallows ${url.pathname}${url.search}`, skipped: empty() };
  }
  const feed = await fetchText(url.href, o);
  if (feed.status === 401 || feed.status === 403 || feed.status === 429) return { ok: false, items: [], error: `blocked: HTTP ${feed.status} from ${url.host}, stopped for this run`, skipped: empty() };
  if (feed.text == null) return { ok: false, items: [], error: `feed unreadable (${feed.status === 413 ? "over 25 MB" : feed.status || "network"})`, skipped: empty() };
  if (!/<(?:rss|feed)\b/i.test(feed.text)) return { ok: false, items: [], error: "not an RSS or Atom feed (an HTML page or a challenge?)", skipped: empty() };
  const { items, skipped } = parseGoogleShoppingFeed(feed.text, shopBase, o.now);
  const wrong = items.find((i) => i.currency !== currency);
  if (wrong) return { ok: false, items: [], error: `feed prices in ${wrong.currency}, market is ${currency}`, skipped };
  if (!items.length) return { ok: false, items: [], error: "feed has no item we can read", skipped };
  return { ok: true, items, error: null, skipped };
}
