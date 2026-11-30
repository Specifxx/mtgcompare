import { isNetworkHost } from "@/lib/affiliate";
import { logClickVerdict, stripAffiliateParams, untagReason } from "@/lib/bot-click";

export const dynamic = "force-dynamic";

// An eBay, Amazon or Awin link on a page is /out/link?u=<the tagged URL> (OutboundLink, lib/affiliate.ts networkOutHref), never the raw
// affiliate URL in the HTML (owner, 2026-11-30). A person is sent on to `u` as it is; a crawler, a HEAD probe or a request with no
// User-Agent or Accept-Language goes to the same page with every affiliate parameter taken off (lib/bot-click.ts), so the network never
// counts it. The destination is checked (https, an eBay, Amazon or Awin host only: this is not an open redirect). Never cached, never
// indexed, disallowed in robots.txt (/out/).
const HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer-when-downgrade" };

export function GET(req: Request) {
  let dest: URL;
  try {
    dest = new URL(new URL(req.url).searchParams.get("u") ?? "");
  } catch {
    return new Response(null, { status: 302, headers: { ...HEADERS, Location: "/" } });
  }
  if (dest.protocol !== "https:" || !isNetworkHost(dest.hostname)) return new Response(null, { status: 302, headers: { ...HEADERS, Location: "/" } });
  const why = untagReason(req);
  logClickVerdict("out-link", why, dest.hostname);
  const location = why ? stripAffiliateParams(dest.toString()) : dest.toString();
  return new Response(null, { status: 302, headers: { ...HEADERS, Location: location } });
}

// HEAD is answered like GET but always untagged (untagReason), so a link checker never reaches a network.
export function HEAD(req: Request) {
  return GET(req);
}
