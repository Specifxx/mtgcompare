/** @type {import('next').NextConfig} */

// Safe defaults on every response. The Content-Security-Policy is REPORT-ONLY:
// product photos are hotlinked from ~250 store CDNs, and an enforcing policy
// that is wrong silently blanks them. Report-only never blocks anything; a
// violation shows in the browser console (there is no report endpoint), and the
// audit before switching it to enforce is: browse a few pages, read the console.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "img-src https: data:",
  // Google AdSense (only loaded once NEXT_PUBLIC_ADSENSE_CLIENT is set: src/lib/adsense.ts).
  "script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google https://www.googletagmanager.com https://analytics.tiktok.com",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "connect-src 'self' https://analytics.tiktok.com https://riftcompare.com https://api.github.com https://raw.githubusercontent.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://vitals.vercel-insights.com https://*.googlesyndication.com https://*.google.com https://*.doubleclick.net https://*.adtrafficquality.google",
  "frame-src https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://*.googleadservices.com https://www.googletagmanager.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
];

// THE PAGES ARE CACHED BY VERCEL'S CDN, NOT ISR (2026-10-17, DEPLOY.md "Caching"). An ISR write is billed per 8 KB of the page
// (~45 units for a product page's HTML + RSC) and every release empties the ISR cache, so each visited page was written again after
// every release: about twenty times what rendering it costs. Every data page is force-dynamic and this header keeps its response at
// the CDN for a day: Vercel-CDN-Cache-Control is read by Vercel's CDN before the page's own `private, no-store` and never reaches the
// browser. The data changes with a release (which empties the CDN) or with an import's live snapshot, which purges the "prices"
// cache tag (src/lib/public-data/live.ts, 2026-12-03). Safe because no page reads a cookie, a header or
// the session: one copy is right for every visitor (tests/cache-ttl.test.ts walks them).
const CDN_CACHE = "public, s-maxage=86400, stale-while-revalidate=86400";
const CDN_PAGES = ["/", "/:region(au|us|uk|ca|nz|eu|sg)", "/:region(au|us|uk|ca|nz|eu|sg)/:path*", "/guides/:slug", "/boxing-day", "/price-report", "/price-report.csv", "/events", "/card-scanner", "/blog", "/blog/:slug", "/forum", "/forum/:path*", "/widgets", "/widgets/:path*", "/card-prices", "/card-prices/:path*", "/push-feed.json"];

const nextConfig = {
  reactStrictMode: true,
  // The public data files (data/public/, ~25 MB: src/lib/public-data/) ride with every server function, which reads them instead of
  // Neon. Only when the build will read them (PUBLIC_DATA_MODE "files", the default, or "fallback").
  experimental: {
    outputFileTracingIncludes: {
      "/**": [
        ...((process.env.PUBLIC_DATA_MODE || "files").trim().toLowerCase() === "db" ? [] : ["./data/public/**/*.json"]),
        // The product page's Amazon row: ASINs from the daily import, and the prices this build fetched (lib/amazon-live.ts).
        "./data/amazon/*.json",
        // The card prices (lib/cards.ts, scripts/card-import.ts): one file, ~1-2 MB.
        "./data/cards/**/*.json",
        // The launch card galleries (lib/launch-data.ts): one small file per upcoming set.
        "./data/launch/*.json",
        // What the cards in each Commander deck come to (lib/precons-data.ts): one small file.
        "./data/precons/values.json",
        // What Card Kingdom pays per card (scripts/buylist.ts, lib/buylist-data.ts): small per-set files, card pages only read them.
        "./data/buylist/**/*.json",
        // What Card Kingdom and Cardmarket ask per card (lib/ref-prices-data.ts), each in its own currency: card pages only.
        "./data/ref-prices/**/*.json",
        "./data/amazon-live/*.json",
        // Fetch TCG listings of Magic singles in AU and NZ this build fetched (lib/fetchtcg.ts; never committed).
        "./data/fetch-live/*.json",
      ],
      // What the link pictures open while they are drawn. The build does not find a file that shared code opens, and a picture without
      // its typeface answers with an error (DECISIONS.md, 2026-12-23; tests/picture-files.test.ts).
      // My collection's "what moved this week" for single cards (lib/cards.ts weekAgoPrices): the import's daily snapshots, this route only.
      "/api/cards/prices/**": ["./data/card-history/*.json"],
      "/og/**": ["./src/app/fonts/*.ttf"],
      "/**/opengraph-image": ["./src/app/fonts/*.ttf"],
    },
  },
  poweredByHeader: false,
  // Product photos are plain <img> tags pointing at each store's own CDN. Never
  // route them through Vercel Image Optimization, which is metered.
  images: { unoptimized: true },
  // The old DexCompare was a singles site. Its section URLs now point at the
  // sealed equivalents in Australia (its home market); old card pages 404.
  // Upper-case region prefixes (/AU) are lowercased by src/middleware.ts: a
  // redirect here matches case-insensitively, so "/AU/:path*" → "/au/:path*"
  // would match /au too and loop.
  async redirects() {
    return [
      // The old Vercel alias answered 200 with our canonical, so Google and AI answers listed it beside mtgcompare.app (AEO
      // test, 14 Dec 2026). Only that exact host 308s to the same path on the canonical host; per-deployment *.vercel.app URLs
      // and mtgcompare.app itself never match. Not a host change: mtgcompare.app was already the canonical.
      { source: "/:path*", has: [{ type: "host", value: "mtgcompare.vercel.app" }], destination: "https://mtgcompare.app/:path*", permanent: true },
      // The old MTG Compare was a singles site (until 2026-10-21). Its US pages had no region prefix; its market pages were
      // /au, /uk, /ca, /eu, /sg, which still exist. Card, deck and member pages have no sealed equivalent: they go to the
      // sealed browse page of the market (US when none), so old links and Google's index land somewhere useful. Upper-case
      // region prefixes (/AU) are lowercased by src/middleware.ts: a redirect here matches case-insensitively, so
      // "/AU/:path*" → "/au/:path*" would match /au too and loop.
      { source: "/sealed", destination: "/us/sealed", permanent: true },
      { source: "/sealed/:slug*", destination: "/us/sealed", permanent: true },
      // Not /<region>/sealed/page/<n>: the browse pages' own pagination (until 2026-12-21 this rule sent page 2 and on to page 1 in
      // AU, UK, CA, EU and SG, so their "Next" links led back to the first page).
      { source: "/:region(au|uk|ca|eu|sg)/sealed/:slug((?!page/\\d+$).+)", destination: "/:region/sealed", permanent: true },
      { source: "/sets", destination: "/us/sets", permanent: true },
      { source: "/sets/:set*", destination: "/us/sets", permanent: true },
      { source: "/stores", destination: "/us/stores", permanent: true },
      { source: "/stores/:path*", destination: "/us/stores", permanent: true },
      { source: "/release-dates", destination: "/us/releases", permanent: true },
      // The longer file some assistants ask for beside /llms.txt (2026-12-22, was a 404).
      { source: "/llms-full.txt", destination: "/llms.txt", permanent: true },
      { source: "/star-trek-preorders", destination: "/us/preorders/star-trek", permanent: true },
      { source: "/:path(card|cards|singles|browse|search|price-guide|movers|rising|market|commanders|decks|deck|tools|colors|keywords|gallery|trade|embed|c)", destination: "/us/sealed", permanent: true },
      { source: "/:path(card|singles|browse|search|price-guide|movers|rising|market|commanders|decks|deck|tools|colors|keywords|gallery|trade|embed|c)/:rest*", destination: "/us/sealed", permanent: true },
      // /cards/name/<name> is the one old singles URL with a card page today: rewritten (below) to src/app/api/cards/old-name, which
      // 301s it to that card (lib/cards.ts oldCardNameTarget; page scorecard 2026-11-30). Everything else under /cards goes to sealed.
      { source: "/cards/:rest((?!name/[^/]+$).+)", destination: "/us/sealed", permanent: true },
      { source: "/:region(au|uk|ca|eu|sg)/:path(card|cards|singles|browse|search|price-guide|movers|rising|commanders|decks)/:rest*", destination: "/:region/sealed", permanent: true },
      // /<region>/market is a page again (the week's sealed market, 2027-01-02); only the old site's deeper addresses still go to sealed.
      { source: "/:region(au|uk|ca|eu|sg)/market/:rest+", destination: "/:region/sealed", permanent: true },
      // The short addresses people and assistants try first, each to the page that has the answer (2026-12-23: ChatGPT opened
      // /us/preorders and /uk/preorders for a shopper and got a 404 twice in an hour). tests/short-addresses.test.ts.
      { source: "/:region(au|us|uk|ca|nz|eu|sg)/:word(preorders|pre-orders|preorder|pre-order)", destination: "/:region/releases", permanent: true },
      { source: "/:region(au|us|uk|ca|nz|eu|sg)/:word(product|products)/:slug", destination: "/:region/p/:slug", permanent: true },
      { source: "/:word(product|products)/:slug", destination: "/us/p/:slug", permanent: true },
      { source: "/:region(au|us|uk|ca|nz|eu|sg)/set/:slug", destination: "/:region/sets/:slug", permanent: true },
      { source: "/:region(us|nz)/search", destination: "/:region/sealed", permanent: true },
      // A kind of product without its /type/ part. "Booster boxes" alone are Play Booster boxes, the ones on sale since 2024.
      { source: "/:region(au|us|uk|ca|nz|eu|sg)/booster-boxes", destination: "/:region/type/play-booster-boxes", permanent: true },
      { source: "/:region(au|us|uk|ca|nz|eu|sg)/type/booster-boxes", destination: "/:region/type/play-booster-boxes", permanent: true },
      { source: "/:region(au|us|uk|ca|nz|eu|sg)/:type(play-booster-boxes|collector-booster-boxes|draft-booster-boxes|set-booster-boxes|jumpstart-booster-boxes|bundles|gift-bundles|special-bundles|commander-decks|commander-deck-sets|prerelease-packs|draft-night|scene-boxes|starter-kits|secret-lair|play-booster-packs|collector-booster-packs|draft-booster-packs|set-booster-packs|jumpstart-booster-packs|decks|collections|play-booster-box-cases|collector-booster-box-cases|bundle-cases)", destination: "/:region/type/:type", permanent: true },
      // The old singles site's tools, but never today's /<region>/tools pages (src/content/tools): until 2026-11-08 this rule also
      // sent /au/tools and every tool page outside the US and NZ to the sealed list.
      { source: "/:region(au|uk|ca|eu|sg)/tools/:rest((?!value-checker$|selling-fee-calculator$|is-this-a-good-price$|deck-price-checker$|commander-deck-value$).+)", destination: "/:region/sealed", permanent: true },
      // /premium and /account are live again (accounts, 2026-11-18): the old singles site's deeper URLs under them still 301, to the new page.
      // /methodology and /feedback are pages again (methodology: AEO 2026-12-18; feedback: 2026-11-18), so they are not in the two
      // rules below: until 2026-12-21 the rules shadowed both pages, and the footer link on every page and the sitemap entry 308'd to /about.
      { source: "/:path(login|profile|dashboard|portfolio|watching|watchlist|alerts|newsletter|unsubscribe|support|learn|editorial-policy|authors|admin)", destination: "/about", permanent: true },
      { source: "/:path(login|profile|dashboard|portfolio|watching|watchlist|alerts|newsletter|unsubscribe|support|learn|editorial-policy|authors|admin)/:rest*", destination: "/about", permanent: true },
      { source: "/premium/:rest((?!return$).+)", destination: "/premium", permanent: true },
      { source: "/account/:rest((?!verify$).+)", destination: "/account", permanent: true },
      // The old singles site's creator pages: /creators is the creators hub again (2026-10-30); anything under it goes there.
      { source: "/creators/:rest+", destination: "/creators", permanent: true },
      // Blog and guide redirects (old slugs that no longer exist) go below this line.
      // The old site's singles-only posts (src/lib/blog/index.ts DROPPED_POSTS) go to the blog; its /guides/<slug> posts to their
      // /blog/<slug>, or the blog when dropped (OLD_GUIDE_POSTS). tests/guides.test.ts checks both lists against these rules. The
      // last rule sends every other /guides/<slug> to the US guides, except the one region-less guide that lives there.
      { source: "/blog/:slug(magic-star-trek-spoilers|magic-card-price-movers|commander-staples-prices|cheapest-magic-mythic-rares-by-colour|most-expensive-magic-cards|magic-set-value-concentration|newest-magic-set-chase-cards)", destination: "/blog", permanent: true },
      { source: "/guides/:slug(where-to-buy-magic-cards|are-magic-cards-cheaper-abroad)", destination: "/blog/:slug", permanent: true },
      // REHOMED_POSTS: an old post whose subject has its own guide again goes to that guide.
      { source: "/:dir(blog|guides)/magic-card-rarities-explained", destination: "/us/guides/how-to-identify-rare-magic-cards", permanent: true },
      { source: "/guides", destination: "/us/guides", permanent: true },
      // Guide cover images (public/guides/<slug>.jpg) are files, not guide slugs: never redirect them (they showed as broken thumbnails).
      { source: "/guides/:path((?!magic-booster-box-prices-by-country$)(?!.*\\.(?:jpg|jpeg|png|webp|svg)$).*)", destination: "/us/guides", permanent: true },
    ];
  },
  // The shared account and alert service, on THIS site's own address (owner, 2026-11-19: sign-in never sends a visitor to another
  // site). Vercel proxies these three paths to the service; the browser's address bar never leaves this site. Only these paths.
  async rewrites() {
    return [
      // The old singles site's card-name pages (see the /cards redirect above): answered by a redirect route, never a page.
      { source: "/cards/name/:name", destination: "/api/cards/old-name/:name" },
      { source: "/account-service/alerts/:path(confirm|manage|unsubscribe)", destination: "https://riftcompare.com/api/sister-alerts/:path" },
      { source: "/account-service/oauth/:provider(google|discord)", destination: "https://riftcompare.com/api/sister-premium/oauth/:provider" },
      { source: "/account-service/oauth/:provider(google|discord)/callback", destination: "https://riftcompare.com/api/auth/oauth/:provider/callback" },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The embeddable widgets (DECISIONS.md, "Free price widgets", 2026-11-02) are framed on other sites: these two
      // override the SAMEORIGIN and report-only frame-ancestors above, for /widgets/:path+ only (never /widgets itself).
      { source: "/widgets/:path+", headers: [{ key: "X-Frame-Options", value: "ALLOWALL" }, { key: "Content-Security-Policy", value: "frame-ancestors *" }] },
      ...CDN_PAGES.map((source) => ({ source, headers: [{ key: "Vercel-CDN-Cache-Control", value: CDN_CACHE }] })),
      // Every response the CDN holds (pages and the CDN-cached API answers) carries the cache tag the import purges when new prices
      // are live without a release (src/lib/public-data/live.ts, owner 2026-12-03). The CDN reads the tag and strips it.
      // Not the share images (/og/...): a PNG costs 1.4-2 s of CPU and ~400 KB to draw, and each import purge redrew every one a
      // crawler or chat app asked for again (Vercel cost pass, 18 Dec 2026). They keep their own CDN life (a day to a week).
      { source: "/:path((?!_next/|og/).*)", headers: [{ key: "Vercel-Cache-Tag", value: "prices" }] },
      // /giveaway rolls to the next round and shows the winner by itself (owner, 2026-12-03): force-dynamic, held six hours by the CDN.
      { source: "/giveaway", headers: [{ key: "Vercel-CDN-Cache-Control", value: "public, s-maxage=21600, stale-while-revalidate=86400" }] },
    ];
  },
};

module.exports = nextConfig;
