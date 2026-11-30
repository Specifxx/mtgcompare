// Since 2026-11-30 an eBay, Amazon or Awin link in a page is our /out/link?u=<tagged url>, never the raw affiliate URL
// (lib/affiliate.ts networkOutHref). Tests that read a link's real destination out of rendered markup unwrap it here.
const OUT = /href="\/out\/link\?u=([^"&]*)"/g;

export function plainOut(html: string): string {
  return html.replace(OUT, (_m, u: string) => `href="${decodeURIComponent(u).replace(/&/g, "&amp;")}"`);
}
