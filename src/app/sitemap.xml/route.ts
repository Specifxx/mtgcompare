import { CARD_PAGES_IN_GOOGLE, readSets } from "@/lib/cards";
import { CARDS_PER_SITEMAP, CARDS_SITEMAP_ID, flatSitemapXml, SITEMAP_IDS } from "@/lib/sitemap";
import sitemap from "../sitemap";

// ONE FILE WITH EVERY URL, not an index (2026-12-25, DECISIONS.md "One flat sitemap"). This was an index of /sitemap/<n>.xml, and
// Google fetched the index within a second of each submission but never the files it names: two months on, Search Console still
// counted the old singles site's 41,703 URLs, and pages the files list were "unknown to Google".
// The sister sites whose sitemap Google reads daily serve their URLs in the file itself. The /sitemap/<n>.xml files still answer (they
// were submitted), but nothing names them. A failed read throws, so ISR keeps the last good copy (src/app/sitemap.ts).
export const revalidate = 86400;

/** How many card sitemap files have URLs today (lib/sitemap.ts cardsSitemap). */
function cardFiles(): number {
  if (!CARD_PAGES_IN_GOOGLE) return 0;
  const released = readSets().sets.reduce((n, s) => n + s.indexed, 0);
  return Math.ceil(released / CARDS_PER_SITEMAP);
}

export async function GET() {
  const ids = SITEMAP_IDS.filter(({ id }) => id <= CARDS_SITEMAP_ID || id - CARDS_SITEMAP_ID <= cardFiles());
  const parts = await Promise.all(ids.map(({ id }) => sitemap({ id })));
  return new Response(flatSitemapXml(parts.flat()), { headers: { "content-type": "application/xml; charset=utf-8" } });
}
