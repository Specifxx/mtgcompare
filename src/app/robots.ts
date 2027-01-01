import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Backlink, data and minor-engine crawlers that render page after page of the
// long tail for someone else's index and send no visitors (2026-10-16, as on
// RiftCompare). A bot that ignores robots.txt needs the Vercel Firewall instead.
// AI answer engines (GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, Applebot-Extended)
// are ALLOWED since 2026-11-09 (owner: be found in AI answers). Pages are CDN-cached, so a crawl costs almost nothing.
const BLOCKED_BOTS = [
  "Bytespider",
  "MJ12bot", "DotBot", "PetalBot", "DataForSeoBot", "BLEXBot", "Barkrowler", "serpstatbot", "SeekportBot", "ImagesiftBot", "Timpibot",
  // Added 2026-10-22 (cost: each page a crawler renders is a billed function invocation, ~17,000 product URLs × a release a day):
  // SEO-tool crawlers and AI training crawlers, which send no visitors. Search engines and AI SEARCH crawlers (OAI-SearchBot,
  // PerplexityBot, Claude-SearchBot) can still read the site.
  "AhrefsBot", "SemrushBot", "Diffbot", "omgili",
];

// AI TRAINING CRAWLERS STAY OFF THE CARD PAGES (2026-11-29, Vercel spend ~US$9/day vs the US$5-6 cap; MTG the largest grower at
// ~US$2.10/day). /card-prices/<set>/<card> took ~32K requests in 12 h, about 10K from self-identified AI crawlers, at 0.1% CDN hits:
// ~100K long-tail URLs are each fetched about once a day, so every hit is a billed render. Only the TRAINING crawlers lose the card
// pages; the rest of the site stays open to them, and the AI search and user-fetch agents (OAI-SearchBot, ChatGPT-User,
// Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User) and every search engine keep the cards (2026-11-09 still holds there).
// A crawler that matches its own group ignores "*", so the group repeats the "*" rules.
// META AI (owner, 2026-12-13: "we need to get visitors from gemini, claude, muse, grok, etc. as well"): Meta's crawler, blocked since
// 2026-10, now reads the site like the other training crawlers, so Meta AI and its Muse agent can cite our sealed pages; the card
// pages stay off for it (it is a heavy crawler). meta-externalfetcher (a page fetched because a person asked Meta AI) is under "*".
// COMMON CRAWL (2027-01-01; owner: "we need to capture all of these AEO opportunities and DeepSeek"): CCBot was blocked here alone of our
// sites. Its free copy of the web is what DeepSeek names as its training source, and DeepSeek runs no crawler of its own to let in.
export const TRAINING_BOTS = ["GPTBot", "ClaudeBot", "anthropic-ai", "Google-Extended", "Applebot-Extended", "Amazonbot", "cohere-ai", "AI2Bot", "Ai2Bot-Dolma", "meta-externalagent", "Meta-ExternalAgent", "CCBot"];
export const CARD_PAGES = "/card-prices/*/*";

// QUERY-STRING URLS ARE NOT CRAWLED (2026-10-16). No page reads a query string
// and no sitemap URL carries one, so a ?utm_ / ?ref= variant is the same page
// fetched again. The Allows keep what a crawler needs that does carry a query:
// Next's assets (?dpl=; without them Google cannot render a page), the share
// images and the icon. The longest matching rule wins, so each beats "/*?".
// A shared link (utm_source=share, lib/share-link.ts) too: X and Reddit fetch its preview and obey robots.txt.
const QUERY_ALLOWS = ["/_next/", "/og/", "/*opengraph-image", "/icon", "/*utm_source=share"];

// /sitemap.xml is one flat file with every URL we ask search engines to read (src/app/sitemap.xml/route.ts).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: ["/", ...QUERY_ALLOWS], disallow: ["/api/", "/out/", "/*?"] },
      { userAgent: TRAINING_BOTS, allow: ["/", ...QUERY_ALLOWS], disallow: ["/api/", "/out/", "/*?", CARD_PAGES] },
      { userAgent: BLOCKED_BOTS, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
