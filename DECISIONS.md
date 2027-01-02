# Decisions

Newest at the bottom. The old singles site's decision log (2026-09 to 2026-10-20) is in git history: `git show 7e0d746:DECISIONS.md`.

## 2026-10-21 — MTG Compare becomes sealed-only, a port of DexCompare

**Owner:** "there's too many cards in Magic the Gathering … make the site MTG compare exactly like dex compare … get rid of all the
cards … only focus on sealed products … price all the sealed products comparing stores across the globe … eBay and TCG affiliates
… we still want the blog posts … I want all the data on the GitHub, ideally."

- The repository was replaced with DexCompare's sealed app (`Specifxx/CompareEmpire` `apps/dexcompare-sealed` at `25ba16b`),
  adapted for Magic: the title classifier, the product types and sets, the store list (`src/data/stores.json`, built from the old
  registry and DexCompare's stores by probing each store's Magic sealed collections), TCGplayer's Magic sealed catalogue, the eBay
  queries, the brand (Arcane Ink: amethyst and brass), the guides, and the blog (the old posts that make sense for sealed product,
  same slugs).
- Removed with the singles site: the card catalogue (Scryfall/TCGCSV), accounts, Stripe Plus/Premium, alerts, collections, decks,
  price history, the admin panels, the Neon data plane and the weekly release cadence.
- **Data on GitHub** (as DexCompare): the imports commit `data/public/` to `main` and the site reads the bundled files. Neon stays
  only as the importers' working store, in a new schema `sealed` of the existing database, so the old tables are not touched.
- **Releases are daily again**: the evening import's data commit carries `[deploy]`, because a data refresh is now a commit (the
  weekly-release rule existed for the Neon data plane, which needed no deploy).
- **eBay calls default to 1,500 a day** (`ebay-import.yml`), not DexCompare's 2,500: the keyset has been shared with RiftCompare.
- RiftCompare has no Magic section, so the product page's price-history link is off (`src/lib/riftcompare.ts` `RIFT_SECTION`).

## 2026-10-22 — Vercel cost cut to the bone

**Owner:** "I don't want MTG Compare doing more than like $1 a day … reduce any cost features."

- **Vercel Web Analytics is off** (`src/components/SiteAnalytics.tsx` renders nothing, `src/lib/track.ts` is a no-op, the
  `@vercel/analytics` package is removed): it bills page views and custom events.
- **Link prefetching is off by default** (`src/components/Link.tsx` wraps `next/link`): every page is force-dynamic, so each
  prefetched link was a billed server render, whether or not anyone clicked it.
- **The eBay strip API is cached 6 hours at the CDN** (was 1): its data changes once a day.
- **More crawlers are refused in robots.txt**: SEO-tool crawlers (Ahrefs, Semrush) and AI-training crawlers, which render the long
  tail and send no visitors. Search engines and AI search crawlers still read the site.
- Unchanged and already cheap: no database reads from pages, no crons, no ISR writes, no image optimisation, one release a day.

## 2026-10-23: titles at 60 characters, built in lib/seo-titles.ts; eight data-driven guides

- Every price page's `<title>` (with " | MTG Compare" only when it still fits) is at most 60 characters and every description at most
  160 (`src/lib/seo-titles.ts`, `tests/seo-titles.test.ts`). Titles are candidate lists, most specific first; long names and regions
  lose the extras (the from-price, the box wording), never the query. A long store title is tidied and cut at a word, never rewritten.
  The page bodies' copy (hub-copy, deals, product-copy) is unchanged; only `generateMetadata` reads the new builders.
- Eight new guides read live data through `src/content/guides/more-data.ts`. Per-pack figures use lib/packs.ts counts only. The gift
  guide's cap is a round figure in each region's own currency (GIFT_CAP), stated as such: never a conversion of US$50.
- The weekly market wrap prints only real week-over-week moves from `data/public/price-history.json` (2+ stores on both days, moves of
  5–50%); with no file or under eight days of snapshots it says so and shows no numbers.
- Guide sitemap lastmod is the guide's editorial `updated` date (blog posts and the by-country guide likewise), never the import time.

## 2026-10-23 — DexCompare's newer interface, ported (owner: "make mtgcompare.app look and convert as well as dexcompare.app")

- The landing page is force-dynamic and CDN-cached a day (it renders the US "In stock today" grid on the server), no longer
  prerendered; other regions load through `/api/picks/<region>` (one-day CDN cache). The region is chosen in the browser: the
  saved region, then the browser language and time zone, and `/api/geo` only when those cannot decide (cost).
- Pre-order banner (the next real upcoming set), Black Friday page and banner (1 November to a week after Cyber Monday), MSRP
  badge (only Wizards' published prices in `rrp.ts`), "checked … ago", price history (chart from 7 days; the export writes it,
  nothing in `data/public` by hand), two tools only (value checker, eBay selling-fee calculator).
- GA4 events (region select, search without its words, store click, affiliate click) go through `src/lib/gtag.ts`, a no-op until
  `NEXT_PUBLIC_GA_ID` is set; GA4 sets cookies, so the privacy page must change before it is.
- Not ported, on purpose: Speed Insights, Vercel Analytics, the `/go` redirect (a billed function per click), the Discord/Telegram
  feed, DexCompare's Pokémon guides and tools.
- Store combos sold as "BUNDLE: …, …" are refused, and a set's own code ("Fra Reality Fracture Bundle") never names a bundle.

## 2026-10-23 — Retarget the landing page at sealed queries; the sister-site row becomes "Compare other TCGs"

- Search Console (28 days) showed the site found mostly for singles queries ("mtg card prices", "magic card prices") it no longer
  answers. The landing page now leads with the sealed queries: title "MTG Booster Box & Commander Deck Prices | MTG Compare", H1
  "MTG booster box, bundle & Commander deck prices, cheapest first", a description naming the four product kinds and the regions
  (under 60 and 155 characters, `tests/home-report.test.ts`). Region homes say "booster box, bundle & Commander deck prices"; the
  guides index is "MTG booster box price guides in <region>".
- The singles searches get a plain answer, not a redirect: `SinglesNote` ("Looking for MTG card prices?") on the landing page and
  every guides index says the site compares sealed product only and links the sealed guides of the region.
- The landing page carries a written market report (`src/components/home/MarketReport.tsx`, `src/lib/home-report.ts`): price ranges
  of the four kinds in the US, the cheapest of each today, a region table and a line per region in its own currency, and the share of
  listed products open per region. It reads the public data files through the guides' capped reads at render (no new data file),
  says "today", and prints week-on-week moves only from `price-history.json` (until a week of snapshots exists it says so). An empty
  read renders nothing. "Restock" talk stays within `copy-rules.ts`: the report describes the release cycle and the twice-daily
  reads, never "back in stock".
- Three guides answer "<product> price <country>" queries: `mtg-booster-box-prices`, `collector-booster-box-prices` and
  `mtg-bundle-prices`. A guide may set `titleIn` ("MTG booster box prices in {in}"): its H1, `<title>`, breadcrumb and Article
  headline name the region (`guideTitleIn`); `title` stays the registry's unique name. A Bundle gets no per-pack price.
- The landing FAQ's questions are `<h3>`s (the FAQPage JSON-LD unchanged); the landing page, the region homes and the about,
  contact, privacy and terms pages gained a BreadcrumbList (a visible trail, except the landing page's single crumb). Organization
  and WebSite stay in the root layout, once per page. The Product + AggregateOffer of product pages already matched camcompare's
  (it is a superset: offer count, low/high, currency, availability, condition), so nothing was ported.
- `SISTER_SITES` lists the three other games only, with the words each is found by as the anchor: Riftbound (riftcompare.com),
  One Piece (opcompare.app) and Pokémon (www.dexcompare.app). The old row linked mtgcompare.app to itself and had no Pokémon site.

## 2026-10-24: Halloween on the landing page, off by itself on 1 November

The owner asked for the site to be Halloween-themed like RiftCompare, reverting automatically afterwards. Ported RiftCompare's
mechanism (`src/lib/season.ts`): 16-31 October in the VISITOR's local time, decided in the browser by `SEASON_BOOT_SCRIPT`, which
stamps `data-season="halloween"` on `<html>` before first paint (`?season=halloween|off` previews). The client decides because every
page is one CDN copy for a day and reads no cookie or header (`tests/cache-ttl.test.ts`); a server date check would switch the theme
up to a day late. The server only decides whether the season's markup is in the HTML at all (`seasonMarkupLive`, a day of slack
either side), and CSS hides it outside the attribute, so 1 November needs no deploy; the markup drops out of the HTML on the first
render after 1 November. Magic flavour, brand kept: an amethyst moonlit sky on the landing hero, cobwebs, bats in the strip above
the content, candlelit jack-o'-lanterns in the bottom corners, and "Night falls on Innistrad" linking to the US store search for
Innistrad (the hero form's own GET search, no new data read). Decoration is behind the content, takes no pointer events, sits only
in the hero's padding and corners on a phone, and reduced motion gets no bats and no flicker. `tests/season.test.ts`. To remove the
season: delete `HalloweenDecor`, `InnistradComing`, their calls and the `.mc-` CSS block.

## 2026-10-24: Set-reveal posts (Star Trek and Reality Fracture chase cards and Collector Boosters)

Four blog posts in RiftCompare's best-performing format (query-led title, real counts, card list, FAQ): Star Trek chase cards,
Star Trek Collector Booster contents, Reality Fracture chase cards, Reality Fracture Collector Booster and products. A "chase card"
is defined by Wizards' own rarity and print-run numbers (mythic rares, Signed Headliners, serialized cards), never a card price: the
site has no singles data. Card lists are Scryfall's (`src/content/set-reveals.ts`, main-set mythics, images hotlinked unmodified),
product facts Wizards' Collecting articles; each post ties the cards to the boxes that carry them and shows live sealed prices.

## 2026-10-24: Dark theme by default; blog thumbnails and product tiles

- Dark is the default for a visitor with no saved choice (owner). `lib/theme.ts` `THEME_BOOT_SCRIPT` stamps `data-theme` on
  `<html>` before first paint from localStorage `mc-theme`; the header's `ThemeToggle` saves the choice. globals.css keys the dark
  palette on `:root:not([data-theme="light"])`, never `prefers-color-scheme`, so no-JS is dark too and the server reads nothing
  (pages stay one CDN copy). `tests/theme.test.ts` pins it.
- /blog cards carry a thumbnail like RiftCompare's: three of the set's mythics (Scryfall's whole-card "normal" images, hotlinked
  unmodified) for a set post, else the post's own share image. Card grids in posts use the "normal" image (the "small" one blurs).
- `ByMarket` leads with the site's own `ProductCard` tiles for the US (live price and stock only; nothing invented).

## The landing page, cut short (2026-10-25)

User feedback: the home page was too long. It is now the hero (headline, one line, "Continue to <region>", search), one paragraph on
how ranking is fair (linking /about), "Most stocked in <region> today" (five products: the newest Play and Collector Booster Boxes
ordered by in-stock store count, lib/picks.ts, region switcher kept, fixed-size slots) and six hot buttons for that region (Deals,
Play / Collector Booster Boxes, a set's pre-orders while one is open else Commander decks, Guides, Stores), then the footer.
Moved, not dropped: the FAQ and its FAQPage JSON-LD, "What we compare", the region/currency notes and the country guide link to
/about; the market report to each region home (its own region's figures); the guides grid lives on the guides index; "Popular right
now" became the hot buttons. The landing eBay strip is gone (the page is too short to carry a unit), and /about's eBay list says so.

## 2026-10-25: Measured shipping on the price table, a "Price + shipping" ranking, and a tax line

User feedback: shipping (and tax) differ by country AND by area within one; a store $10 cheaper that charges $20 more to post is not
cheaper. So:
- **Measured, never guessed.** `scripts/probe-shipping-rates.ts` (weekly, `.github/workflows/shipping-rates.yml`, one runner per market,
  3 stores at once, ≥1 s between a store's requests) asks each Shopify store's own storefront for a quote: one item a cart (its
  cheapest sealed item, then items near 40/80/150/300 in its currency), quoted to 8 AU capitals, 4 NZ cities (both islands), 4 US/UK/CA
  cities, 4 eurozone capitals and Singapore. Ported from the old singles site's probe, cut down to single items. Output:
  `src/data/shipping-rates.json`, bundled (no Neon, no runtime fetch); committed WITHOUT `[deploy]`, it rides the next daily release.
  A store not measured this week keeps its measurement 42 days, then drops out. WooCommerce stores and TCGplayer have no figure.
- **A row's figure** (`lib/shipping-quote.ts` quoteAt): per address, the measured item at or under the row's price; when the next
  measured item up was quoted differently (a free-over-$X threshold, a bigger parcel) the address gets the range between; under the
  store's cheapest measured item: unknown. The row shows the range across addresses ("+ $10.95–$14.95 shipping", "Free shipping",
  "free at $150"), and "Shipping at checkout" without a measurement.
- **The ranking rule is unchanged** (price, then stock). "Price + shipping" is the visitor's choice (localStorage, read only in the
  browser: pages stay CDN-cacheable): open rows with measured shipping by price + cheapest measured shipping, then open rows without
  one, then the rest. The eBay row's shipping is never compared: in that ranking it sits among the unknown rows and is never the best
  price. The best-price card stacks its two tops in one cell (no layout shift).
- **Tax**: one line per region (`RegionInfo.taxNote`): US and CA prices exclude sales tax (state/province, added at checkout); AU, NZ,
  UK, EU and SG listed prices include GST/VAT. Cross-border duties: one sentence, no numbers (`DUTIES_NOTE`).

## Stock first, and three stock pages (2026-10-25)

Owner's creator feedback: stock matters more than price for Magic boxes (often only at LGS); prices move on select products of
popular sets; Reality Fracture was out but Star Trek was leading; older product (LTR Collector boxes) is still at stores.

- Cards, the hero's "Hot right now", the latest-set rows, the landing picks and the product page's best-price card lead with stock
  before price: "In stock at 12 of 15 stores" (`lib/stock.ts stockHeadline`, ProductCard `cardStockLabel`). "of N" is the
  independent stores that LIST the product, not every store in the region (a store that never carried it is not "sold out" of it).
  TCGplayer is "+ TCGplayer", never counted. A sold-out product page now says so in the price slot.
- `/<region>/back-in-stock`: from `data/public/price-history.json`, nothing open in one daily snapshot then open in a later one
  (last 7 days) and open in the latest. A product's first snapshot is never a return (that is "Newly listed", deals.ts
  newlyTracked, shown below). A day with more than max(25, 10% of the market) returns is treated as a failed read the day before
  and dropped. Under 2 days: "Not enough history yet". `copy-rules.ts` keeps "back in stock" banned everywhere except
  history-built pages and links to them (`findBannedCopy(text, { history: true })`).
- `/<region>/price-moves`: cheapest in-stock price today vs 7 days ago, both open, at least 10% and 5.00, ratio within x2, only
  the headline types of popular sets (`popularSetCodes`: released HOT_SETS, the 6 newest released, the 8 most stocked). Empty
  state until 8 days of snapshots (MTG had 2 on 2026-10-25).
- `/<region>/out-of-print` ("Older sets in stock"): headline types from sets released 18+ months ago with an independent store in
  stock, grouped by set, most store stock first. The copy says only "released more than 18 months ago": we do not know print
  status, and never say anything about future value.
- "In stock only" on type and set pages is a client toggle (`StockFilter`), ON by default; both lists are in the one cached HTML.
  The browse grid's existing toggle stays OFF by default: turning it on loads the whole region index on every visit.
- Featuring is by date (`release.ts featureOrder/featureSort`, `popular.ts hotSetsByFeature/featureRank`): the newest released set
  leads, the pre-order set second. `hotRank` (the eBay importer's spending order) is unchanged: it is the owner's priority list.
- sealed-title: a box's own bracketed pack count ("Play Booster Box (30x Packs)") is no longer read as a lot.

## 2026-10-25 — Vercel Web Analytics back on, page views only

**Owner:** "it says zero visitors when there's clearly been visitors." It had been off since 2026-10-22 (cost). Page views are
counted again (`src/components/VercelPageViews.tsx`, query strings stripped); custom events stay off (`src/lib/track.ts` no-op),
so the bill is one event per page view. The project's Analytics tab must be enabled in Vercel for the script's data to be kept.
- 2026-10-25, later: buy clicks too. `src/lib/track.ts` sends `buy_click` (retailer, placement) and drops every other event name;
  search and share events stay off.

## 2026-10-25: Amazon Australia (Amazon Associates) links

- `src/lib/amazon.ts` builds direct amazon.com.au links: `/dp/<ASIN>?tag=` when `src/data/amazon-asins.json` has the product's slug
  (filled by hand, never guessed), else `/s?k=<searchTerms(name), "MTG " prefixed when it lacks MTG/Magic>&tag=`. The tag is
  `AMAZON_AU_TAG` read on the server (default `compareempire-22`); no NEXT_PUBLIC variable. rel is exactly
  `sponsored nofollow noopener` (owner spec; the eBay/TCGplayer REL_SPONSORED keeps noreferrer).
- Shown in AU, NZ and SG only ("Amazon Australia (ships to NZ)" with "may ship…; check delivery"), never US/UK/CA/EU. A marketplace
  link with no Amazon price, rating or stock: never a store, never in the offer table, never best price. Product page: its own card
  after the marketplaces; type, set and deals pages: one "Also check Amazon AU" line; the two AU guides: a column per product row.
- Clicks go through OutboundLink: Vercel gets buy_click (retailer "Amazon AU", `amazon-*` placements), GA4 also gets
  `amazon_click {product, region, page}`. No new Vercel event names.
- The footer carries "As an Amazon Associate I earn from qualifying purchases." and links `/affiliate-disclosure` on every page;
  `/about#money` now says three kinds of affiliate links.
- The two new guides are AU-only (their titles name Australia). "Best" Commander precons means only what our data shows: cheapest in
  stock, and stocked by the most stores.

## 2026-10-26 — SEO audit fixes

- Product titles keep the region (its code when long: "…price, AU") and the product type, and shorten the set name to its code
  or keep the name's last words before cutting what tells siblings apart; Secret Lair drops lead with the drop's own words. Over the
  catalogue × 7 regions, colliding titles fell from 2,773 to 245 (mostly duplicate products the next import merges).
- The classifier ignores store notes that had split one product into two pages: purchase limits ("One per customer", "Limit
  One" — "Limit Break VII" stays a deck name), dates ("Nov 6th"), "delayed until".
- The Organization JSON-LD names a mailbox only when NEXT_PUBLIC_CONTACT_EMAIL is set (the fallback is another brand's).
- Workflows read the canonical origin from the SITE_URL repository variable, so moving to www is configuration, not code.

## 2026-10-26: Star Trek classifier cleanup and the "Coming soon" block

- The Star Trek catalogue had 70 products for about 26 real ones. `identify()` now drops release-date notes before the signature
  ("(VVK - 06.11.2026)", "Vorverkauf", dd.mm.yyyy, "(Approx …)", "(Available …)", "(Delays Expected)", "Release Date: …"). It also
  drops a set's own code ("Star Trek TRK Commander Deck", "SOS Commander Deck - …"), "Fat Pack"/"special" in a special bundle's name,
  and two store spellings ("Divergent Timelines", "We Are The Bog"). A Commander deck or Scene Box sold as "Assorted"/"random"/"ea."
  names no product, so it is refused. A "(DE/EN)" bilingual print counts as foreign. "1 of each", "set of all", "display of N" and
  "Commander Deck Set" mean the set's commander-deck-set. A BARE "Carton" is refused: one US store prices its Star Trek "Commander
  Deck Carton" at $69.99, one deck's price. Prerelease EVENTS (a weekday, a time, "event") are refused, but "1 per event" is a
  purchase limit. "Rare/Uncommon/Mythic Bundle" are store lots of singles. "Fat Pack Bundle: Gift Edition" is the Gift Bundle.
- Across all of offers.json this changes 37 Star Trek titles and 168 others. The others are the same rules applied to older sets,
  mostly set-code merges and assorted, event or carton refusals. No two different products merged in the before/after review.
- `setOfferGroups`' product cap went from 30 to 60: Star Trek had 36 products in CA, and the cap (with no order) silently dropped some
  from the pre-order hub.
- The "Coming soon" block (`lib/coming-soon.ts`, `components/ComingSoon.tsx`) covers the next set by sets.ts dates, not by name. For
  each headline product it shows the cheapest open STORE pre-order (never TCGplayer) and the number of stores taking pre-orders, with
  US MSRP only from rrp.ts. It is hidden from release day. On the landing page it sits between the hero and "Most stocked". All seven
  regions are computed on the server and the visitor's suggested region is picked with no fetch, at a fixed height. The region
  homes show it where the PreorderBanner was. Because it links the hub, the landing page's hot buttons keep their Commander decks
  button.

## 2026-10-26: eBay and TCGplayer pinned at the top of the price table, as ordinary rows

- The owner: eBay and TCGplayer earn the affiliate money, so their rows should blend in with the store rows ("literally just a button
  that's a different colour"), eBay at the very top, TCGplayer second, then the stores cheapest first. This reverses 2026-10-24's
  "marketplaces after the store rows" and 2026-10-11's eBay row ranked by price among the stores.
- Every row has the store rows' grid (`OfferRows.tsx` ROW_GRID). The eBay row lost its sponsored tint, blue edge and thumbnail; it keeps
  the small "Ad" label and the affiliate note. Four buttons tell the rows apart: eBay blue (`.btn-ad`), TCGplayer ink (`.btn-tcg`), the
  cheapest store red (`.btn-primary`), the other stores soft.
- The cheapest row of the whole table is tinted and says "Best price", whichever it is. eBay qualifies under the old rule (a new listing in
  the stores' currency, not a pre-order). TCGplayer qualifies only where its price is in the region's currency (the US). When either wins,
  the cheapest store keeps its red button and reads "Best store price". Under "Price + shipping" only the stores re-rank and only a store
  can be the best price, because eBay's and TCGplayer's shipping are not measured.
- Outside the US, TCGplayer's row is its US$ offer (usMarketplace) or a TCGplayer search. It is labelled US$ and never compared.
- The in-stock page's Marketplaces panel under the table is gone, since it repeated both rows. The sold-out callout stays. The best-price
  card is unchanged.

## One family of sites — 2026-10-26

Owner, after the strategy review: "execute on all the recommended items". One of
them: one family of sites people recognise, without moving any domain. The
footer's sister-sites block now names the Compare Empire family, and every live
sister site is in it (Gundam Compare and Lorcana Compare joined MTG Compare's and
DexCompare's lists the same day). YGO Compare joins once it is public.

## 2026-10-27: a new mark (five colour orbs)

The two-rhombus mark read as nothing in a browser tab and on Vercel's dashboard. The new mark is five orbs in Magic's five colours
in colour-pie order on a brass ring, with a spark in the middle, on the same night-purple tile (`LogoMark`, `src/app/icon.svg`,
`public/logo.svg`, the PNG icons, and a 16/32/48 `src/app/favicon.ico`, which Vercel's dashboard and some crawlers ask for first).
It stays an original abstract mark: no mana symbol, no Planeswalker symbol, no Wizards of the Coast logo.

## 2026-10-27: every site links the whole family

The owner, once YGO Compare existed: "our website should all have all of our
compare websites now in the suite of websites … just try to backlink all of
it." Every site's footer now links the other eight: RiftCompare, OP Compare,
DexCompare, MTG Compare, Gundam Compare, Lorcana Compare, YGO Compare
(ygocompare.com), CamCompare (www.camcompare.app) and Compare Empire
(www.compareempire.com, Australian tech prices), each on the host it already
uses (no apex or www change). Plain followed links, never sponsored: they are
our own sites. The link text says what each compares ("Yu-Gi-Oh! card prices",
"Camera and lens prices"), with the site's name after it, rather than the
brand alone. MTG Compare is sealed-only since 2026-10-21, so its anchor now
says "Magic: The Gathering sealed prices" everywhere.

Footer only. In-page blocks ("Compare other TCGs" on card and product pages,
the article blocks) keep to card games, and the two sites that are not card
games are labelled as the wider family, so nine look-alike sites linked from
every page body never read as a link network.

This supersedes "YGO Compare joins once it is public" above. The footer
heading is now "More price comparison · the Compare Empire family".

## One family page and "Searching another game?" instead of a hub domain — 2026-10-28

The owner asked whether a separate hub site (tcgcompare.app or "TCG Empire")
should proxy all the compare sites to win generic queries like "compare TCG
card prices". Not built. A proxy that shows the same card pages would copy
the sister sites and split their rankings (the split-query problem fixed on
RiftCompare the day before). A link-only hub on a new domain has no authority
and no card pages to rank with. TCGPriceEmpire, a full multi-game site, was
built once and never launched (archived in CompareEmpire on 2026-10-27).
Buying the domain is the owner's call and is on hold.

What shipped instead, at no cost:

- **"Searching another game?"** Under a search on each of the seven
  card-game sites, a line links the same words to every other card-game site's
  own search (its SearchAction target). Someone typing "Charizard" on
  RiftCompare is pointed to DexCompare instead of a dead end. These are search
  links, so they're `nofollow`: a results page is noindex everywhere. Nothing
  is fetched from the other sites.
- **One `/tcg-price-comparison` page, on RiftCompare only.** It lists every
  game we compare, has a search box that sends the words to that game's site,
  and is linked from RiftCompare's "Compare other TCGs" footer heading. One page
  on the strongest domain, never a copy per site, so the family never competes
  with itself for the generic query.

## DexCompare's indexing round and "All sealed" menu, ported — 2026-10-28

The owner wants MTG Compare to earn like DexCompare. The two run the same code
(MTG was ported from Dex on 2026-10-21), and MTG's catalogue is no smaller where
it counts: 383 stores to Dex's 390, and more in-stock US and Canadian offers.
What MTG missed is the work Dex got after the port. Two pieces of it are
brought over here:

- **Index tiers** (`src/lib/index-tiers.ts`). The sitemap listed every
  comparable product, 5,616 regional product pages, most of them one store's
  listing inside our template. On Dex that same shape got 5,332 URLs "Crawled,
  currently not indexed" and 194 indexed. Now one rule decides both the
  sitemap and the robots tag: *strong* pages (two or more stores in stock, one
  in stock of three listing, or a headline format that three list) are in the
  sitemap; *thin* pages (fewer than two listings) are noindex; the rest are
  indexable but left out of the sitemap. On today's data that's 2,738 strong,
  1,143 middle, 3,390 thin. The headline formats are `MOVE_TYPES` (play,
  collector, draft and set booster boxes, bundles, Commander decks). Set and
  type pages are listed from three comparable products, and an empty one is
  now a real 404 instead of an empty 200. Deals, cheapest per pack and price
  moves are noindex and out of the sitemap when thin (`lib/section-thin.ts`).
  The region switcher's links to another region's deep pages are nofollow.
  Product pages get "Questions about …", answered only from the page's own
  data (`lib/product-faq.ts`), and the region home lists every set and type it
  carries, so every set page is two clicks from it.
- **The desktop "All sealed" dropdown** (`components/ShopMenu.tsx`, Dex
  CompareEmpire #68): by product, by set (newest released first, a pre-order
  labelled), by value. It's CSS only, made of plain links, with no new page
  and no extra read.

Left out on purpose: Dex's apex/www host rules (MTG has always been served
from the apex) and its Japanese section.

## 266 more stores, from the sister sites' registries — 2026-10-28

Every store DexCompare, OP Compare, RiftCompare and the Gundam, Lorcana and YGO
sites list that MTG Compare didn't (610 of them) went through
`scripts/probe-stores.ts` in GitHub Actions: right currency, a public feed,
and three or more products that `identify()` accepts as Magic sealed. 266
passed, which takes the registry from 383 stores to 649 (AU 88, CA 170, EU 43,
NZ 13, SG 12, UK 83, US 240).

The probe's fallback collection list was still DexCompare's Pokémon handles
(`pokemon-sealed`, `pokemon`…), so a store whose sitemap named no Magic
collection was read for Pokémon and found nothing. It now tries the common
Magic handles first (`magic-the-gathering`, `mtg-sealed`…). That one change
found 146 of the 266.

Left out on purpose: five storefronts that are the same shop as one already
listed (derpycards.ca, the Card Caster and Plenty of Games myshopify hosts,
board-game.co.uk for Zatu, and nortontcg.co.uk, which carries the same 115
products as The TCG Group). The same stock under two names would count as two
stores. The new stores show "Shipping at checkout" until the weekly shipping
probe measures them.

## A TCGplayer strip of real sealed products — 2026-10-28

**Owner:** "more TCGplayer ads and more eBay ads … with the actual cards there",
on every site but RiftCompare. The eBay side already has its image strips
(EbayStrip); TCGplayer had only rows and text search links.

* `TcgplayerStrip` (server-rendered, `lib/data.ts tcgplayerTiles`): real sealed
  products with their photo and TCGplayer's own in-stock price, each linking to
  the product on TCGplayer through the Impact deep link, plus a "Shop
  TCGplayer" tile. Labelled Ad, disclosed under it, no pop-up.
* Placements `tcgplayer-strip-home` (region home, after the second box rail),
  `tcgplayer-strip-set` (after a set page's products) and
  `tcgplayer-strip-product` (after "More from <set>"): always below a page's
  comparison, never between a buyer and a price.
* Tiles: the newest sets first, headline types first, at most three per set
  site-wide; a set or product page shows its set's own, topped up with the
  newest sets'. The read is scoped to TCGplayer and to one set or the ten newest
  (the egress guard flagged the unscoped one at 0.7 MB).
* Outside the US the price stays US$ and the strip says "The US marketplace".
  TCGplayer Direct reached Australia on 2026-10-07 for singles only, so nothing
  claims sealed ships there.

## Navigation from the first page: no region step, a sidebar, a full phone menu — 2026-10-28

**Owner:** the "Continue to Australia" button before any navigation was a
barrier; the wide desktop's left side was empty; the phone menu on the landing
page listed only regions.

* The pages with no region of their own (`/`, About, the blog, the legal pages,
  404s) draw the whole header now: sections, the "All sealed" dropdown, search
  and the region button. The server's HTML is built for the default region (the
  US, one CDN copy, no cookie or header read); the browser moves every link to
  the visitor's region (`useSoftRegion`: saved, language, time zone, then
  `/api/geo`, as before). Never a redirect: `/` stays the x-default landing page
  with its own canonical and hreflang.
* A region picked on such a page (header, phone menu, the landing grid's chips)
  switches the whole page in place (`pickRegion`) and is remembered; the links
  still go to each region's home without script.
* The hero's "Continue to <region>" button became five shortcuts (Play booster
  boxes, Collector boxes, Commander decks, Bundles, Deals) in the visitor's
  region.
* From xl (1280px) a sticky sidebar (`components/SideNav.tsx`) lists every
  product type, the eight newest sets, the deal pages and the rest
  (`lib/nav.ts navGroups`); the shell widens to 1480px so the page keeps its
  1200px. The phone menu draws the same groups, then the regions. Static links
  only: no read, no page that doesn't exist. Region pages never run the
  suggestion (it would cost a `/api/geo` call per view).

## Store audit: 165 stores added, 5 dead ones out — 2026-10-28

**Owner:** check every site's store health and make sure the latest stores
are on it.

* **Health.** The stores that stopped reading were re-probed. Five are gone
  (no public feed any more, or no Magic sealed left): More Than Meeples, TCG
  Company, The Haven Tabletop, Celly Sports, Remi Card Trader. Screen Free
  Games and Nutmeg Games read again from their main Magic collection. Obsession
  Gaming and Kuma Cards started blocking on 2026-10-27 on every sister site and
  stay for now, in case it is temporary.
* **New stores (649 → 809)** come from the official Riftbound store
  registry's Shopify and WooCommerce game stores, probed from a GitHub runner in
  each market with the real `identify()`: added only with 3+ Magic sealed
  products, at least one in stock, prices in the market's currency, and not a
  second address or name of a store already listed. A store readable only
  through a "new arrivals" collection is left out: it would drop products as
  they age off the page.
* Postage for the new stores comes with the weekly shipping run; until then
  their rows say "Shipping at checkout".

## Small eBay + TCGplayer pair on product pages, TCGplayer on every page (2026-10-29)

Owner: the eBay and TCGplayer image strips should also show "near the top, but much smaller so it's not intrusive" on product pages, and on every other page (pre-orders, lists…). Two additions:
- `MiniSealedAds` (EbayStrip.tsx), under a product page's best price: one slim box with 56px tiles in two rows. The eBay row is the product's own listings through the same `useListings` request its strip makes, so no extra fetch. The TCGplayer row is the set's products, the same tiles as the strip further down. Every height is fixed (CLS 0), and an eBay row with nothing to list keeps its height as a search link. Placements `listings-product-mini` and `tcgplayer-strip-mini`.
- `PreFooterTcgplayer`, the TCGplayer strip beside the eBay pre-footer strip on every region page without one of its own (the home, product and set pages have one). It reads `tcgplayerTiles()` in the region layout at request time (files mode, never at build). Placement `tcgplayer-strip-footer`.

The eBay pre-footer strip already covered every page.

## L'Atelier TCG listed in Canada, its second storefront left out (2026-10-29)

L'Atelier TCG (Laval, QC) asked by email to be listed on MTG Compare. It runs its own platform but serves Shopify's
feed format for its whole catalogue at `/products.json` (1,716 products on 2026-10-29, every game, CAD, 356 of them
Magic sealed), so the collection handle `"*"` now means that whole feed, read strictly like any non-Magic collection,
and a feed `url` on the store's origin replaces Shopify's `/products/<handle>` (ported from DexCompare, where the same
store has been listed since 2026-10-26). It also asked for its second storefront, CCC (ccctcg.ca, Dorval): every one
of its 284 products is one of L'Atelier's, at the same price and availability, so it stays out. One stock shown as two
stores would mislead buyers and inflate the store count.

## One eBay campaign for every Compare site, hard-coded — 2026-10-30

**Decided (owner).** Every Compare site now sends eBay clicks to ONE EPN campaign, 5339155912 (RiftCompare's,
already set up), hard-coded in the code: no variable overrides it any more, so a forgotten secret or Vercel
value can't split the sites again. The sites are told apart by the `customid` prefix alone, which comes first
in every tag; this site's is `mtg-<region>`. The importer enforces the same id on every stored listing URL.
Replaced: 5339155911 (WargameCompare, FigureCompare, Compare Empire, K Young), 5339231473 (Lorcana),
5339231474 (Gundam), 5339234013 (YGO). Old secrets/variables (`EBAY_AFFILIATE_CAMPAIGN`,
`NEXT_PUBLIC_EBAY_CAMPAIGN_ID`, `EBAY_CAMPAIGN_ID`) are no longer read and can be deleted.

## A creators page, starting with Kevin Lepage — 2026-10-30

The owner asked for a creators section like RiftCompare's, with Kevin Lepage (@kevin_altered_mtg, altered-card illustrator) as
the first. `/creators` lists the creators in `src/lib/creators.ts` (a hand-edited array: no database, no form, no account, since this
site has none), the newest as a big spotlight, and the homepage carries one compact strip into it under the hero's paragraph
(`components/home/CreatorsTeaser.tsx`), as RiftCompare's homepage does. The page reads no data, so it is prerendered at build like
`/about`; it is in the sitemap, the footer and the sidebar's "More". `/creators` used to 301 to `/about` (an old singles-site page);
that rule is gone and `/creators/<anything>` now goes to the hub, which is why photos live in `public/img/creators/`, not
`public/creators/` (the redirect would catch them). Creator links are followed and keep the referrer (`rel="noopener"`): showing a
creator that we send them visitors is the deal. Only links the creator shows publicly: his Facebook ("Kevin Altered") is left out
until we have its URL. Unlike RiftCompare there is no tip button or creator code (no Pro here); "get featured" is an email.

## 2026-10-30: quick view on every product card (from K Young)

Owner: "I really like the kaeyoung quick view pop ups, can we do that for dexcompare, mtgcompare and all the other sites".
A plain click on a product card now opens K Young's quick view at once with what the card shows (photo, type, name),
then the product page's own price rows load from `/api/quick/<region>/<slug>`: a function response Vercel's CDN keeps
for a day like every page (the data only changes with a release), fetched ahead when a mouse rests on a card. The rows
come from `offerRowsData()`, the function `OfferTable` itself now uses, and are drawn by the table's own
`OfferRowsWithEbay`, so the quick view cannot disagree with the page: eBay first, then TCGplayer and Amazon, then the
stores, the eBay row fetched exactly as on the page. Store buttons carry the new `quickview-table` placement. The card
is still a real link, so crawlers, new tabs and modified clicks reach the product page, whose server HTML keeps every
price.

## 2026-10-31: wrong-price reports and store suggestions go to a private GitHub repo

**Owner:** "for all of these websites … we must have the ability to report any prices that are wrong, for users to
suggest a store … it's just stored within the GitHub … a daily job that checks for that."

* Every Compare Empire site now has the same two forms: **Report a wrong price** (a quiet link under the price table
  that opens in place, never a pop-up) and **Suggest a store**. Both POST to `/api/report`
  (`src/lib/reports-github.ts`, `src/components/ReportForms.tsx`: the same two files in every site repo).
* They are filed in ONE **private** repository, `Specifxx/compare-reports`: one new JSON file per report at
  `inbox/<site>/<day>/…json`, created through GitHub's contents API with `REPORTS_GITHUB_TOKEN` (a fine-grained token
  with Contents read/write on that repo only, Vercel only). Private because the site repos are public and a note is a
  stranger's free text; the K Young reviews branch is public because reviews are meant to be read.
* Nothing about the visitor is stored: no email field, no IP, no hash of one (the per-visitor limit, 6 an hour, lives
  in the function's memory), and email addresses, IP addresses and phone-like numbers in a note are blanked before
  the write. A honeypot field swallows bots.
* Each write creates a new file (no read, no sha), so reports never race, and the commit subject never carries
  `[deploy]`/`[preview]`. The route is POST only: no page view or crawler runs it, so it costs nothing at rest.
* A daily job in that repo (`triage.yml`) keeps one issue per site listing what is still open, flags repeat
  reports of the same product and store, and warns before the token expires. A handled report is moved to
  `done/<site>/`. Until the token is set the route answers 503 and the form says to email the site's address.

## Visitor reports live on each site's own `reports` branch, not a private repo — 2026-10-31

**Owner:** "we don't need a private repo for this … just build it into each site … inside the public GitHub, it's
fine. As long as it's not reflected on the front end." This replaces the private `Specifxx/compare-reports` repo
of the entry before it; everything else in that entry (the forms, no email/IP, redaction, new file per report,
POST only, 503 until the token is set) still holds.

* Each site writes its reports to **its own repo**, on an orphan branch named `reports` (`SITE_REPOS` in
  `src/lib/reports-github.ts`): `inbox/<site>/<day>/…json`, moved to `done/<site>/…` once handled. The branch is
  never merged into `main` and never deploys: `git.deploymentEnabled.reports = false` in `main`'s `vercel.json`
  (pinned by `tests/reports-github.test.ts`) and the branch's own `vercel.json` turns deploys off as well.
* Nothing on any site reads the branch, so no report ever shows on a page. The branch is public with the source,
  which is why nothing about the visitor is stored and notes are redacted before the write.
* One token, `REPORTS_GITHUB_TOKEN` (fine-grained, Contents read/write on the twelve site repos only), set in each
  Vercel project for Production.
* The daily triage moved to RiftCompare (`Specifxx/TCGEmpire`): `.github/workflows/reports-triage.yml` reads all
  twelve `reports` branches through the API and keeps one issue per site there, plus a once-a-day "Reports digest"
  comment. Those issues are public, so they link to each report's file and never quote a note. It fails (and
  GitHub emails the owner) when a site has no `reports` branch, or the token stops working or expires within 14
  days (checked only when the token is also a TCGEmpire Actions secret). The ops monitor's job list watches it.

## 2026-10-31 — Every product link opens the quick view

Owner, 2026-10-31: "Whenever I click on any item … I want a quick view open like K Young." Only `ProductCard` carried
`data-qv`, so the home page's lists, tables, set pages, deals rows and guides went straight to the product page (72 of
the 104 product links on `/us`). `QuickView.tsx` now opens for any plain click on a link to `/<region>/p/<slug>`: a
card's `data-qv` attributes when present, else the region and slug read from the href, with the link's own photo and
text until `/api/quick` answers (it now also returns `name`, `sub` and `img`). Links inside the quick view and on the
product's own page navigate as before; modified, middle and new-tab clicks follow the link, so the pages stay crawlable.


## 2026-10-31 — TCG Synergy is banned, and banned stores stay out

The owner reported TCG Synergy (tcgsynergy.myshopify.com, a CA Shopify store first added by the 2026-10-28 store audit)
as a scam site. It is removed from `src/data/stores.json` and `src/data/shipping-rates.json`, and named in
`src/lib/blocked-stores.ts`, which every path that could bring it back now checks: `STORES` drops a banned entry even if
it reappears in the registry, `scripts/probe-stores.ts` and `scripts/registry-from-probe.ts` skip it, and the file store
(`lib/public-data/store.ts`) drops its offers and store stats from a data export made before the ban, so it disappears
with the next release rather than waiting for an import to delete the rows. Matching is on the key, name or any part of
the host with punctuation removed, so a custom domain in front of the same shop is caught too
(`tests/blocked-stores.test.ts`). To ban another store, add its key to `BLOCKED_STORES`.

## eBay: local sellers and stated postage only (2026-10-31)

A WargameCompare visitor's feedback (the owner passed it on for every sister site): eBay rows from overseas sellers carried postage
that made "a lot of wasted clicks". The Browse search now asks for items located in the marketplace's own country
(`itemLocationCountry`; eBay Germany, which stands for the EU, keeps every EU seller and the importer drops the rest,
`localSeller`), sends the buyer's country and a central postcode as `contextualLocation` so eBay quotes real postage, and
`baseItem` keeps no listing whose postage eBay does not state. The product's eBay row is the cheapest listing delivered (item +
postage, `pickListing`), still shown at its item price with the postage beside it, as before. NZ and SG keep the AU and US feeds.
Rows stored before this age out with the next import.

## Christmas theme: 1 November to Boxing Day (2026-11-01)

Owner, 2026-11-01: every Compare site gets a Christmas theme after the Halloween one, each its own take. Snow over the home hero, corner trees, gifts and a candy cane, a Santa hat on the logo, and a pill to booster boxes, bundles and Commander decks, cheapest first.

The season window is fixed in `src/lib/season.ts`: 1 November to 26 December, every year, by the visitor's own
date, stamped on `<html data-season>` by an inline boot script before first paint. `?season=christmas` previews it out
of season and `?season=off` hides it in season. Every decoration is CSS-gated on that attribute, `aria-hidden`,
`pointer-events: none`, painted under the content (never over a price or a button), animated with `transform`
only, and stopped under `prefers-reduced-motion`. The page's content and links stay in the server HTML; the season
adds no request, no script beyond the boot line and no database or data read. The shared rules sit between
`xmas-common:start` and `xmas-common:end` in `globals.css` (identical on every sister site); this site's colours sit in
the `xmas-site` block after it. Art is eight small SVGs in `public/xmas/`. To end it early, move the `to` date; after
Boxing Day it switches itself off.

## 2026-11-01 — Regional homepages lead with "MTG <region>"; no singles page for "shock lands price"

Search Console (90 days to 29 Oct): "mtg nz" and "magic the gathering nz" reach `/nz` and `/nz/releases` at positions
36–67 under "MTG booster box prices in New Zealand". Region homepages outside the US now lead with the words people type
("MTG NZ: Magic booster box & sealed prices, N stores"; Australia, Canada, Europe and Singapore spelled out, as searched).
The US title is unchanged. "shock lands mtg price" still shows the old singles URL `/cards/name/shock` (301'd) at position
80+; it is a singles query and this site is sealed-only since 2026-10-21, so no page is built for it.

## 2026-11-01: A beta community forum, no accounts, posts in this repo

The owner asked for "user forums ... you don't need to be able to sign in ...
put your name down ... it'll save your name ... all of this is public data ...
keep it within each website's repository", on every site, to give the sites a
reason to come back that search rankings alone don't. `/forum` (docs/forum.md):

- **Storage:** `forum.json` on this repo's public orphan branch `forum`
  (never deployed: its own vercel.json, plus `deploymentEnabled.forum: false`
  here). Written only by `POST /api/forum` with the visitor-reports token;
  a write reads the file's sha and retries when two posts race.
- **Cost:** pages read the file from raw.githubusercontent.com inside their
  normal cache life, never per visit; the browser fetches the newest copy from
  GitHub directly, so a new post shows in minutes with no deploy, no function
  and no database. Rebuilding pages for posts would have meant a build per post.
- **Spam:** honeypot, a 2.5 s minimum on the form, per-visitor limits (4 per
  10 min, 20 a day, 4 threads a day) and a per-instance cap, all in memory; no
  IP, email or hash is stored, and emails/IPs/phone numbers in posts are
  blanked. Links to other sites and slurs or strong profanity are HELD (filed
  under `held/` and flagged in the daily reports triage), never published.
- **Not dead when empty:** the site's topics with a line and a few prompts;
  never an invented post.
- **SEO:** threads are in the server HTML; a thread is noindex until it has a
  reply, the forum page until any thread has one; indexed threads carry
  DiscussionForumPosting JSON-LD.
- **Moderation:** the owner asks Claude; a post is removed by an edit to
  `forum.json` (`removeFromForum` in `src/lib/forum/core.ts`).

## 2026-11-01: Creators, "How to work with us"

Creators kept asking the owner how we'd like the site promoted, so /creators
now answers it in a "How to work with us" section (`#work-with-us`). Owner's
terms: flexible, low expectations, no contract, script or quota; any one of
three is plenty: link the site (plus their creator code where the site has
codes, RiftCompare only), a shout-out in their normal content, or a
walkthrough/review of the site. They call us their **partner**, never
"sponsor": we don't pay them for a mention. On our own pages they stay
"featured creators" ("partners" here still means affiliate links). The
section asks them to say it's a partnership (FTC/ASA), lightly. The
owner's ready-to-send replies live in the project's creators playbook, not
in the repo.

## 2026-11-01 — Visitors land on their own region's pages

Owner, 2026-11-01: "the default region is the region that the visitor is located in. And if they can't determine it,
then the default should be the US." The region-less pages already followed the visitor (RegionSuggest, US in the
server HTML), but a regional page kept whoever arrived on it: an American who clicked an /au result stayed on AUD.

`REGION_BOOT_SCRIPT` (`lib/region-boot.ts`, inline in the root layout, before paint) now moves a person, never a crawler,
link preview or audit tool, from a regional page of another region to the same page in theirs, through the page's own
hreflang alternate (a page with no copy there stays). Their region is the one they last browsed (`mtg-region`, kept by
RegionSwitcher), else their time zone's, else the US. `<main>` is hidden for at most 1.5 s while it decides. No request,
no cookie: still one CDN copy per page, and every regional page stays indexable as itself.

## 2026-11-01 — A beginners guide, not another gifts or product-types page

Bill asked for one or two new guides per site. MTG's guides already own gifts
(`magic-sealed-gifts-under-50`), product types and per-set prices, so the new
one answers a query none of them targets: "best Magic product for beginners"
(`best-magic-product-for-beginners`): which first product suits which new
player, with the region's cheapest open Starter Kits, Commander decks and Play
Booster packs today. It links the type hubs and the existing guides instead of
repeating them, and makes no contents claim beyond the ones already used.


## Contact address: compareempire@gmail.com, in the footer — 2026-11-01

The owner: "the sites that they don't [have their own email], just use compareempire@gmail.com", and contact info
"really clear on all of our websites". `CONTACT_EMAIL` falls back to the Compare Empire family inbox instead of
riftcompare@gmail.com (another brand's), and the footer now shows it as a mailto beside the Contact link on every
page (this reverses "no mailto in the footer", which existed only to keep the other brand's address out of the chrome).
`NEXT_PUBLIC_CONTACT_EMAIL` still overrides it. No form and no mail service.
## 2026-11-01: eBay and Amazon rows look like the other price rows

The owner: "the ebay and amazon links should blend in and look exactly the same as the other price rows … reflect that
change on the other sites that require it." Paid marketplace rows (eBay, Amazon, and TCGplayer where it is pinned) keep
their place and their "Ad"/paid-link label, but lose their brand tints and brand-coloured buttons: they use the same row
and the same button as a store. They are still never counted as a store and never re-ranked by commission. This
reverses the 2026-10-30 "bright, catchy colour" pinned rows; eBay ad strips and panels outside the price rows keep
their own look.

## 2026-11-02 — Free price widgets

`/widgets/p/<slug>?region=` is a live sealed price badge any blog, newsletter or store can put in an `<iframe>`: the
cheapest in-stock independent store price in the region (never a marketplace) and how many stores have it. It reads
only the public data files through `productPage`, is noindex, and is kept a day by the CDN like every data page.
Only `/widgets/:path+` may be framed. `/widgets` shows the snippet (iframe plus one plain text link, the part search
engines credit) with a real in-stock box, and a plain-HTML store badge. The daily outreach offers the widget instead
of asking for a link (owner, 2026-11-02: growth must be passive). RiftCompare and the engine sites have the same at `/embed`; here `/embed` is taken by the retired singles site's redirect (old embeds on other sites still land on `/us/sealed`), so the widgets live at `/widgets`.


## 2026-11-02 — Every set in the set list gets a pre-order page, guide or not

Pre-order landings were the family's top pages in October, but here a set had one only when a session had written its
`PreorderGuide` (sourced facts) in `src/lib/preorder-guides.ts`. Now a set in `src/lib/sets.ts` without a guide gets
`/<region>/preorders/<slug>` from `blankGuide`: the set's name and dates, every store's price list and the generic FAQ,
and nothing a source would have to back (no contents, prerelease, card count or sources line; those sections hide).
Adding the next set to `sets.ts`, which the importer needs anyway, is the whole job; a guide written later fills the
same page. `openPreorderGuides` (nav, header banner, homepage, sitemap) lists every unreleased set. A guide-less page
stays up for 45 days after release (noindexed, saying the set is out, as before) and then 308s to the set page.

## 2026-11-02 — Seasonal sale pages

`/<region>/boxing-day`, `/<region>/january-sales` and `/<region>/lunar-new-year` (owner-approved growth plan,
2026-11-02): one URL per region, kept every year like `/<region>/black-friday`, built weeks ahead so they are
indexed before the day. One component (`src/components/SaleSeasonPage.tsx`) with exactly the Black Friday
page's rows: furthest under the median of the region's stores, under their own 30-day typical price, and in
the US under MSRP. Every region has its own copy, so nothing is region-locked; the intro states where the day
is a sale day (Boxing Day: Australia, New Zealand, the UK and Canada) as a fact, not as the page's market.
Dates, the year a page is about (it rolls over a week after the event) and the copy are pure in
`src/lib/sale-seasons.ts`, checked against BANNED_COPY in `tests/sale-seasons.test.ts`; Lunar New Year is a
published-date table to 2040 (6 February 2027). Footer and sitemap always; the region home shows a card from
a few weeks before each event. Never a "was" price, a countdown or an invented sale.

## 2026-11-02 — Price alerts through RiftCompare's shared service

The owner chose "Yes, one shared service" for email price alerts on the sister sites. The site still has no accounts,
no database read from a page and no mail key; the product page gains an "Email me when the price drops" form.

- **The form** (`components/PriceAlertForm.tsx`, the same file on every sister site) posts
  `{site, productId, region, email, targetCents}` straight to `https://riftcompare.com/api/sister-alerts`.
  RiftCompare keeps the address (its own Neon project, private tables), sends one confirmation email (double opt-in)
  and checks daily. This site stores nothing and holds no key.
- **The prices** come from this site's own static `/alert-feed.json` (`lib/alert-feed.ts`, `force-static`, built with
  each release from `data/public/products.json` and `product-stats.json`): each product's `lowestPriceCents` per
  market (the cheapest open offer, TCGplayer included in the US, never eBay, never converted), with `u` =
  `/{r}/p/<slug>` (the service fills in the region), plus up to three of the site's own deals per market (the
  `isDeal` bar, re-stated in `feedIsDeal` because `deals.ts` reaches the database layer and this file is prerendered;
  a test pins them equal). Another site's alert email of the same group may end with one of them.
- The privacy page says what the form sends and links to RiftCompare's. RiftCompare's `sister-alerts.yml` fails (and
  its ops monitor reports it) when a site with alerts serves no fresh feed.

## 2026-11-02 — Share buttons

The owner wants word of mouth to be a big growth driver on every site (RiftCompare's DECISIONS has the twelve-site
entry). The product page's Share button (already the phone's share sheet, else a copied link) now sends a message
with the real price gap in that region (`lib/share-link.ts` `priceGap`: cheapest and dearest in-stock store, never
converted, TCGplayer left out), and the quick view has the same button (`/api/quick` returns the message). When a
region shows a gap, the product's og:image is `/og/p/<region>/<slug>`, a share card drawing it; it is a plain
function kept by Vercel's CDN for a day, never ISR, nothing prerendered, so only shared links cost a render. Every
shared link carries `utm_source=share&utm_medium=<product|set>`. `share` and `share_visit` join `buy_click` as the
only Vercel events (`lib/track.ts`): the button sends one, `ShareArrival` one per tab when a shared link brings
someone, and RiftCompare's weekly growth report counts both. robots.txt allows `/*utm_source=share` because X's and
Reddit's preview fetchers obey it. No shared-list page: the site has no list to share yet.

## Sites that grow each other: the family feed, cluster blocks and short footers (2026-11-02)

Owner, 2026-11-02: "We need each site to help each other grow as a team effort", and the
footer family lists were "a bit convoluted … I'm wondering if it actually helps". Plan:
"Sites that grow each other" in the consolidation doc (https://claude.ai/artifact/QjrWGrfBqH4sKctwdjwptK).

- **Three clusters** (`src/lib/family-network.ts`, the same file in every repo): card games
  (Rift, OP, Dex, MTG, Gundam, Lorcana, YGO, Cyberpunk), hobby (Wargame, Figure, Gunpla on
  Gundam Compare) and tech (Compare Empire, CamCompare). KaeYoung stays out.
- **The family feed.** Each site's own daily data job writes `family-feed.json` (its best real
  deals and pre-orders today, per region) beside the data it already commits, and copies its
  cluster sisters' feeds from raw.githubusercontent.com into `family-cluster.json`. Pages read
  the committed file: no database of another site, no request-time fetch, no new function. A
  feed older than four days, from the wrong site, with a link off its own host or a saving that
  isn't the arithmetic of its two prices is dropped (`validFeed`), so a block shows less, never a guess.
- **One block per page**, on the deals, Black Friday and pre-order pages: one tile per sister with
  its best item in the visitor's region, else the US price in its own currency. Labels never name
  a country. Plain followed links inside a cluster.
- **Footers: one short line.** The sites of our own cluster by name, then one "A Compare Empire
  site" link to https://compareempire.com/network, which lists every site. Why: nothing counts
  footer clicks, footer links get few, and Google gives little weight to sitewide links between
  one owner's look-alike sites (12 sites all cross-linked in every footer is the pattern it can
  read as a link scheme). Cross-traffic should come from the price blocks, which people have a
  reason to click.
- Here: `src/lib/family.ts` (deals per region from `dealsInMarket`, the cheapest independent store named), `scripts/family-sync.ts` in `sealed-import.yml` before the publish, the block on `/[region]/deals`, `/[region]/black-friday` and `/[region]/releases` (pre-orders), and the footer's "Other card games" line. `SISTER_SITES` is gone.

## 2026-11-02 — Amazon Associates: following the Operating Agreement's Dos and Don'ts

The owner sent Amazon's own "Operating Agreement: Top Dos and Don'ts" page (2026-11-02: "make sure you
are following these instructions for all amazon affiliates"), and every site was audited against it.
The rules we keep, on every Compare Empire site:

- **Disclosure beside every Amazon link** ("Ad" / "Paid link"), and Amazon's statement "As an Amazon
  Associate I (we) earn from qualifying purchases." in the footer of every page.
- **Amazon's trademark notice** in the footer of every page: "Amazon and the Amazon logo are trademarks
  of Amazon.com, Inc. or its affiliates." No Amazon logo, screenshot, review or Amazon's own colours
  (its orange): the page "Don't use style or color of Amazon site which may cause confusion".
- **Links lead to a specific product** (an ASIN, or a search for that exact product's name), never a
  category or generic search: "All the links or buttons on your site should take customers to specific
  products on Amazon."
- **No Amazon link in a pop-up or layer**: the quick views show none; product pages carry the row.
- **Never Amazon prices in price tracking or alerts** ("Don't track prices or set price alerts"), and no
  Amazon link or trademark in any email, SMS or printed material.
- Every link tagged, rel="sponsored nofollow"; no incentive (cashback, discount) for buying through it.
- Here: the "Also check Amazon" line on set, type and deals pages is gone (a category search); the quick
  view sends no Amazon row; the footer carries the trademark line. Product pages and guide rows keep theirs.

## 2026-11-02 — The region chooser in the hero, with drawn flags

Owner: "the region switcher must be more prevalent on all sites, on the main home page hero etc … and have
the flags as well". Every region home has a "Prices for" row of flag + code chips under its search
(`RegionChips`: plain links to each region home, which every region has, so they are followed), and the
landing page has the same row above its search, picking in place like the header's soft switcher
(`pickRegion`; without script the links go to each region home). The header switcher stays.

- **Flags are inline SVG (`src/components/Flag.tsx`), not the `REGIONS[].flag` emoji and not image files.**
  Windows draws a flag emoji as two letters ("AU"); image files would be new requests and hosting. No ids or
  clip paths, so a flag works inside the closed `<details>` menu and many times on a page. Every place that
  drew the emoji (header switcher and its list, phone menu tiles, sidebar, footer, region grid, store and
  product pages) now draws it; `REGIONS[].flag` stays for plain-text uses. The same file is in every Compare
  Empire repo that has a region switcher; keep the copies identical.
- Chips show the code, not the name: seven full names wrap even at 1280px. The name is the title and the
  screen-reader text.

## 2026-11-02 — One page per head term: "mtg booster box" is the booster box guide

Search Console (25–31 Oct): "mtg booster box" at position 32. Three of our pages answered it: the region home ("MTG booster box
prices in the US: N stores compared"), the guide `/<region>/guides/mtg-booster-box-prices` ("MTG booster box prices in the US")
and the Play Booster Box type page. Google splits a query between a site's own pages (RiftCompare, 2026-10-27).

- The guide is the landing page: it covers every box type, set by set, with the price per pack. It is now the first link under
  "Shop by product" in every region's menu ("Booster box prices").
- The home's title leads with "MTG sealed prices in <region>" instead. The region titles that lead with the place ("MTG NZ: …")
  are unchanged. The Play Booster Box type page keeps "MTG Play Booster Box prices".


## 2026-11-02: Nobody is moved to another region on a guess

Since 2026-11-01 `lib/region-boot.ts` moved every visitor on another region's page to their time zone's copy in the
browser. Crawlers were excluded, but Search Console then read regional copies as duplicates on Compare Empire, which has
the same script, and Google's guidance is not to redirect automatically on a guessed location. Now only a visitor who
PICKED a region (any `[data-region-pick]` link, kept in localStorage) is moved; everyone else stays on the URL they opened
and gets one line at the top, "This page shows <X> prices. Switch to <Y> prices · Stay", linking the page's own hreflang
alternate ("Stay" remembers the page's region). Crawlers never see the line. The script is byte-identical on MTG Compare,
DexCompare, WargameCompare and CamCompare.

## 2026-11-02 — At most one production build every 12 hours, and no branch but production deploys

**Why.** The owner capped Vercel spend at $5–6 a day across every site. 1 November cost $11.82 (normally
$2–4), and Build CPU was the largest line ($4.26), followed by CDN requests and ISR writes, which every
build multiplies (a deploy empties the page cache, so the next crawl re-renders and re-writes every page).
The `[deploy]` gate itself held; its premise did not: sessions landed 7–14 `[deploy]` commits a day per site
(manual "release now" runs and `[deploy]` in merge subjects), RiftCompare, OP, MTG and DexCompare alike.
Compare Empire's site built on every push to its production branch (84 commits that day) and CamCompare on
every three-hourly price commit, because neither had the gate.

**What.**
- `scripts/vercel-ignore-build.sh` skips a production `[deploy]` commit when the last production
  deployment (`VERCEL_GIT_PREVIOUS_SHA`, set by Vercel in that step) is under 12 hours old; the commit
  rides the next release. `[urgent]` in the SUBJECT overrides it, and only when the owner says a release
  cannot wait. An unset or unreadable last deployment builds (fail open). `tests/deploy-gap.test.ts` pins it,
  and the file is the same in every Compare Empire repo.
- `vercel.json` `git.deploymentEnabled` starts with `"**": false` and enables only the production branch
  (Vercel: when a branch matches several rules, any `true` wins). No preview is built for any branch or pull
  request, `[preview]` included; the older per-branch `false` entries stay for orphan commits' own copies.
- So "push to prod" means land on the production branch; the release reaches visitors within a day.

## 2026-11-02: an empty per-product eBay search is finished work, not a failed run

**Why.** The eBay import failed on 1 and 2 November ("Only 208 of 454 planned feeds refreshed") although every search
was answered: of 270 per-product searches, 18 found listings and 252 came back empty. Since eBay results are limited
to local sellers with stated postage (#38, 31 October) the sweep ends sooner, so the rest of the day's calls go to
hot-set products the sweep already looked for and did not find, and most of those are empty. The exit check counted
only feeds that wrote rows, so a run that did its job failed and the health monitor emailed the owner.

**What.** `feedsShortfall` (`src/lib/ebay-import.ts`) counts a counted per-product search that completed with no
listing (`feedsEmpty`) as finished. Failed, skipped and unfinished searches still count against the run, an empty
FIXED feed (set, type, chase, sealed) still does, and `BREAKER_EMPTY` still stops a run whose filter empties
everything. Not touched today's other changes (build gate, Amazon tags, region prompt, store vetting): none of them
reaches the eBay job.

The same day's tests also caught the family block's heading "Other card games on sale" (#53) on the Black Friday
page, where the copy rules ban "on sale"; it is now "Deals on other card games".

## 2026-11-03 — Footers link only card sites to card sites; every other site lists no sisters

The owner asked whether linking every Compare Empire site together helps or is a risk for search and for how the
sites look. Verdict: a sitewide footer link between sites one person owns carries little ranking value (Google
discounts it), and a mesh of unrelated sites (camera, appliance and figure sites in a card site's footer) can read
as a link network and looks odd to a reader. The owner said do it.

- `footerSisters()` in `lib/family-network.ts` (same file in every repo) now returns the other card sites for a card
  site and nothing for any other site. Gundam's Gunpla side no longer pulls WargameCompare and FigureCompare into its
  footer; the engine footer's heading is "Other card games".
- WargameCompare, FigureCompare, CamCompare and Compare Empire show no sister list in their footers, only one
  "A Compare Empire site" link to compareempire.com/network (Compare Empire: its own /network), the one page that
  lists every site. KaeYoung still links none.
- Anchors stay the brand name only, and links stay plain followed links: they are honest links between sites with
  one owner, not paid, so no `sponsored`/`nofollow`.
- Kept: the "Other card games" / hobby / tech price blocks on deals, Black Friday and pre-order pages
  (`clusterSisters`). They sit on a few pages, show real prices a reader of that page may want, and are not sitewide.

## 2026-11-03 — The quick view shows the product's own link

**Why.** Owner: "quickview popup should have a link change as well for all sites, instead of using the same link". The
pop-up kept the list page's URL, so a copied or bookmarked link lost the product, and Back left the page instead of
closing the pop-up.

**What.** Opening a quick view pushes the product page's own existing URL (/<region>/p/<slug>) with `history.pushState`
(`src/lib/quick-view-url.ts`, the same file on every site). Back closes it and restores the list's URL, Forward reopens it,
closing it (×, Escape, the backdrop) steps back, so the history never fills with pop-ups. "See price history and details"
only hides the pop-up and navigates to the URL already shown, which Next turns into a replace: Back from the product page
goes to the list. The entry copies Next's own history state (`__NA` and the router tree), so the app router passes the
push through and the page under the pop-up never re-renders.

**SEO.** No new URL exists: the link is the canonical product page, which a reload, a share or a crawler gets in full
server HTML. Never a `?view=` or `#` variant (duplicate URLs, extra CDN copies). Pinned by `tests/quick-view-url.test.ts`.

## 2026-11-03 — SEO audit: alt text on every image, old 301s pinned, landing stays short

The owner's 2026-11-03 SEO audit of all twelve sites asked for alt text, structured data, short titles and fuller
homepages. On MTG Compare:

- Every product, set-logo, eBay, cover and family image now carries the product, set or listing name as its alt
  (search results, eBay strip, region home, this week, cheapest packs, sets, store listing, blog covers, embeds).
  `tests/seo-audit.test.ts` fails on an `<img>` with an empty or missing alt.
- The old singles URLs (`/card/*`, `/sets/*`) still 301 to the sealed pages; the same test pins those redirects.
- Product pages already had Product/AggregateOffer and BreadcrumbList; titles were already under 60 characters.
- The landing page did NOT get the audit's FAQ block: the owner's 2026-10-25 short-landing rule (two sections, no
  FAQPage, `tests/shell.test.ts`) stands. The FAQ and its FAQPage markup stay on `/about` and the guides.

## Rate us and "What people say", run by RiftCompare (2026-11-03)

The owner wanted RiftCompare's rating pop-up on every site, each site's reviews public, and every written review approved in
RiftCompare's admin; star ratings count at once. This site stores nothing: the corner card (`components/site-reviews/RateCard.tsx`,
mounted in the root layout) posts cross-origin to `https://riftcompare.com/api/site-reviews`, and the region home's "What people
say" block reads the score and approved reviews from `https://riftcompare.com/api/site-reviews/mtg` in the browser (a public JSON
the CDN keeps six hours), so no page gains a function or a data read. The card copies RiftCompare's corner card, not its rating
drive: never on arrival, after 4 pages and 3 minutes or on return from a store tab, at most three times 14 days apart, always
closable; "Rate us" in the footer opens it at any time. No email is asked for. Never review markup (self-serving). RiftCompare's
DECISIONS.md, "Every site's reviews, approved in one queue".

## 2026-11-03 — New sets find themselves (Scryfall), so pre-order pages appear without anyone editing sets.ts

The owner (2026-11-03): "We need a fresh pipeline of new products for all our sites, that's where our demand is." The
pre-order page, the Coming soon block, the release calendar and the set pages already followed `lib/sets.ts`
(2026-11-02), but that list was typed by hand, so a newly announced set was missing until a session added it, and
until then the importer refused every store pre-order that named it (no set, no product).

**What.** The sealed import first runs `scripts/discover-sets.ts`: one read of Scryfall's set list (public, no key),
kept in `data/sets/discovered.json` and committed with the data snapshot (`publish-public-data.sh`). `lib/sets.ts`
merges it into `SETS`, so that same import files the new set's pre-orders, and the next release builds its pages.

- Taken: paper, top-level (no `parent_set_code`) expansion, core, masters and commander sets, plus Horizons and
  Jumpstart releases, due within 180 days (or out within the last 60). Left out, and listed in the job summary for a
  hand-written row: Mystery Booster, Un-sets, a name under four letters, a name already used, and a name that is part
  of an existing set's name ("Marvel" beside "Marvel Super Heroes"), because a bare store title would then flip sets.
- Name and date are Scryfall's; the slug is fixed when first seen (a live URL). Series from the set type; an
  expansion is Universes Beyond once most previewed cards carry the triangle security stamp, or before previews when
  its name opens with a known Universes Beyond franchise. Booster lines: Play and Collector (Jumpstart for a
  Jumpstart release, none for Commander-only).
- A hand-written row with the same code always wins: write one to add aliases, a pattern or a guide's facts.
- Never fails the import: an unreadable Scryfall keeps yesterday's file. `tests/set-discovery.test.ts`.

First live read (2026-11-03): Nauctis: The Sunken Realm (2027-02-05, Standard) and Marvel: Darkhold Destiny (2027-04-09,
Universes Beyond); Mystery Booster Commander Edition left out.

## 2026-11-03 — The daily Price Duel, on sealed prices

The card sites' share loop (Gundam, Lorcana, YGO, Cyberpunk, OP: `/daily`, a Wordle-shaped "which is worth more?") comes to
sealed, ported from DexCompare the same day. `/<region>/daily` (`src/lib/daily.ts`, `daily-data.ts`, `components/DailyGame.tsx`):
ten pairs of in-stock products a day, the one that costs more at the region's cheapest in-stock store price wins, an emoji grid and
a streak to paste anywhere (`utm_medium=daily`; Vercel events `daily_done { score }` and `share { kind: "daily" }`). Why: price
comparisons are not shared, scores are; the growth report of 3 Nov counted 14 share taps and 0 visits in a week.

- Per region, not global: the answer is the region's own price, in its own currency, from the browse index the region page already
  reads (one `marketProducts` read, CDN-cached a day with a week of puzzles inside; the client picks today's at midnight UTC).
- A product is picked by a hash of (day, slug), so an import that adds or drops products keeps almost every pair; a pair is only
  made from prices 1.25 to 8 times apart so a day's moves don't flip an answer; nothing under 5 units (packs, sleeves) or over
  2,000 (cases) plays; a sold-out or TCGplayer-only row never does. Puzzle #1 is 2026-11-03; never move the epoch.
- Linked from the sidebar's "More", the footer and the sitemap. `tests/daily.test.ts`.

## The ember-fan logo, a Creators button in the hero, and an eBay + TCGplayer banner under it — 2026-11-03

The owner wanted "a nicer logo that looks like the official one but is not a copy". The new mark (`components/Logo.tsx`, `app/icon.svg`,
`public/logo.svg`, the PNG icons, `favicon.ico`, and a flat copy in `lib/og-card.tsx`) is five flame-tongue petals fanning up from a
glowing sphere, red-orange with a lighter core, on the night-purple tile: the warm fan-shaped feel of the game's symbol, drawn as our own
lotus of flames. Nothing is traced: the tongues are straight leaf shapes that come to a point, there is no circle around them, no curled
tips and no planeswalker, mana or Wizards geometry. The five colour orbs (2026-10-27) are gone. When the mark changes again, re-render
every icon (the PNGs and the ICO were drawn from `icon.svg` with headless Chromium).

The featured-creators strip under the hero's paragraph (2026-10-30) is gone from the homepage; `/creators` is now a button in the hero
("✦ Creators"), and the page, footer link, sidebar entry and sitemap entry are unchanged. In its place, straight under the hero, sits an
eBay + TCGplayer banner (`components/home/LandingAds.tsx`): two panels side by side from md, stacked on a phone, 104px tiles with photo,
price and name. The eBay half is the sealed feed of the region the browser suggests (fetched near the viewport, as every strip is; the
page never fetches while rendering; blank tiles of the same size until it answers, a search button when there is nothing), placement
`listings-landing`; the TCGplayer half is the newest sets' products in the server HTML (`lib/landing-ads.ts`, the page's one data read
besides the picks), placement `tcgplayer-strip-landing`, each link tagged with the suggested region's sub-id. Two things that widened a
390px phone to 814px and had to be fixed before shipping: an `auto` grid track sizes to the scroll row's content (`grid-cols-[minmax(0,1fr)]`
and `min-w-0` on the panel), and a tile's `sr-only` span is absolutely positioned, so unless the tile is `relative` it is laid out at its
static position in the page, outside the clipped row. Title, description, canonical, hreflang, h1 and the links are unchanged.

## 2026-11-04 — Big-store gap: 5 stores from the per-region research

The owner asked for every big store captured with no gaps, on every site. Research per region (the sister sites' 1,300-host
union, retailer lists, community "where to buy" threads) named 23 Magic sealed candidates not in `stores.json`; a runner
probe (`scripts/probe-stores.ts`, the sandbox cannot reach stores) read each the way the import does. Five read sealed
Magic in their region's currency and are added: **Eclipse Games** (AU, `booster-boxes`: 33 sealed), **Hobbyco** (AU,
`magic-the-gathering`: 64 sealed, 26 in stock), **Card Chasers** (CA, `mtg`: 21 in stock), **Magic Traders** (EU,
`magic-the-gathering`: 38), **Game Roost** (NZ: 16). Read but not added: Games Haven (SG; its only Magic sealed sits in
a rolling `new-arrivals` collection, 0 in stock), Card Giants (US; its Magic collection is repacks and mystery bags),
Leisure Games (UK), Mind Games (AU), Cura Cards, Gumnut, Jenes, Games Paradise, Card Arena, Jeux Kingdom, OBO, Team Board
Game, Gaming Otaku (no Magic sealed in any collection), ILAN TCG and Madatsu (WooCommerce stores that state no currency).
Not addable, and why (the same list every card site hit): the biggest US and UK names run platforms with no public feed or a robots.txt that forbids reading — BigCommerce (Star City Games, Game Nerdz, Game Goblins, ToyWiz, Magic Madhouse), CrystalCommerce stores whose robots.txt disallows everything (Three Kings Loot, Carta Magica, Gamekeeper, The Connection, Card Titan, Collector's Cache, Nerd Rage, Pastimes), bot walls that answer 403 or a Cloudflare challenge (Chaos Cards, Big Orbit, Wayland, Firestorm, Mighty Ape AU and NZ, Gamesmen, EB Games, MTG Mate, Imaginaire, Le Valet, Bazaar of Magic, FantasyWelt, Keepseven, Nedgame, Poromagia, Dave & Adam's, Pro-Play, Pokémon Center, Red Hobby) and custom storefronts (Card Kingdom, CoolStuffInc, ABUGames, CoreTCG, Ideal808, Noble Knight, Miniature Market, Play-in, Parkage, Agora Hobby, Hobby Master NZ). A bot wall is never worked around. A BigCommerce reader would unlock the most (Star City Games, Miniature Market, Game Nerdz, Magic Madhouse, Game Goblins) and is the next adapter worth writing.

## 2026-11-04 — Stores without a feed: BigCommerce and Shopware read from their category pages

The big-store gap report named BigCommerce as the one platform worth an adapter. `src/lib/storefront-html.ts` (ported from OP
Compare's `lib/bigcommerce.ts`) reads a BigCommerce Stencil category page (`/<path>/?limit=100&page=N`: one `<article class="card">`
per product with its title, price and "Add to Cart" / "Out of stock" button) and, since Miniature Market turned out to run Shopware 6
rather than Magento, a Shopware listing (`<div class="card product-box">`, paged with `?p=N`, a `btn-buy` button or a stock-notify
form). The importer (`readHtmlStore`) and `scripts/probe-stores.ts` (`platform: "bigcommerce" | "shopware"`, `collections` as
category paths) put such a store through the same `identify()`, currency, floor, outlier and staleness rules as a Shopify or WooCommerce
read. A first page with no product grid is a failed read, never an empty category, so a theme that draws its grid in the browser can
never empty a store's rows. The pages state a currency only sometimes ("699.95$ AUD", JSON-LD); a page that states another currency
is refused, and one that states none is taken on the registry's word, which the probe says in its output.

Sniffed from a runner the same day (bot User-Agent, robots.txt honoured): **Miniature Market** (US, Shopware, 215 Magic sealed, 118 in
stock) and **Grand J Games** (AU, BigCommerce, 78 sealed, 59 in stock, plus its pre-order category) read and were added. Game Goblins
(US, BigCommerce) reads but lists 7 Magic sealed products, none in stock: not added. Magic Madhouse (UK) serves a bot challenge on every
page but its sitemap: out, never worked around. Star City Games, ToyWiz and Game Nerdz are BigCommerce stores whose grids are drawn by
JavaScript (no product in the HTML): not readable this way, and not worth a headless browser. Their homepages and category pages were
fetched once each for this check and nothing else.

## 2026-11-04 — HBT Collectables is removed and banned: they asked not to be linked

HBT Collectables (hbtcollectables.com, AU) answered the store outreach email by sending it to their lawyers as
"unauthorised linking" under their site's terms. The owner's call: take them off every site, apologise, send them
no more visitors. Here the store leaves `stores.json` and the shipping table, its cached offers and store stats
leave `data/public/`, and it joins `BLOCKED_STORES` (`src/lib/blocked-stores.ts`), which also drops any row of
theirs from an older export at read time and keeps a probe or registry sweep from adding them back. Both hosts
are on RiftCompare's `data/store-vetting/banned.json`. Not a judgement on the store: it does not want the
traffic, so we don't send it. The change rides the next data release.

## 2026-11-04 — List your store: stores come to us

The owner stopped cold email outreach ("not really doing anything") and set the aim: be popular enough that stores
ask us, and encourage the ones that do. Every Compare Empire site now has `/list-your-store` (shared
`ListYourStore.tsx` + the `ListStore` form in `ReportForms.tsx`), linked from the footer, `/contact` and the stores
page: what a store gets (free, no contract, never pays to rank), what we need (a readable shop, own currency,
established), and what happens next (checked within a few days, reply through the store's own contact details).
The request is filed as a `suggest-store` report with `issue: "owner"`; RiftCompare's daily reports triage puts
those first and asks for a reply within two days. No email is asked for (the reports branch is public); no pop-up,
no cold email. RiftCompare and OP Compare keep their `/stores/suggest` page (now the owner pitch) and redirect
`/list-your-store` to it.

## 2026-11-05: Pickup-only listings are left out, never shown with a shipping price

A visitor reported the Star Trek play booster box pre-order at the top of the MTG pre-orders page: a US$100 listing from 1st Capital
Gaming shown with the store's measured postage, while the store's page says the pre-order is collected in store. The importer read
nothing about that: Shopify's product feed carries the price, the stock and whether a variant needs shipping, and the store's note is
injected on its page by a pre-order app, so no feed can see it (and the same note says "Shipping: Nov 6", so the store's own
wording is ambiguous).

What the feed does say is now read:

- a Shopify variant with `requires_shipping: false` (pickup only, a service) is never a listing's price (`priceOf`); the posted
  variant is, even when dearer;
- a product whose title, tags or description say pickup only, in-store only, collection only, no shipping, cannot be shipped or
  "this item does not ship" (`src/lib/pickup-only.ts`, Shopify and WooCommerce) is left out of the store's rows altogether.

Left out, not labelled: a listing the store will not post is not a price a visitor elsewhere can pay, and the store's measured
postage (`src/lib/shipping.ts`, which already leaves pickup rates out of every figure) does not apply to it. "Pickup available" and
shipping policy ("cannot be shipped to PO boxes", "we do not ship internationally") are not refusals, and a rule here may only
refuse more, never loosen: every wording is in `tests/pickup-only.test.ts`. DexCompare's sealed app (the same reader) gets the same
change. The 1st Capital listing itself stays, since its feed says it ships and the probe measured US$9.25 postage on that
collection; if the store writes "pickup only" into the product, the next import drops it.

## 2026-11-05: Amazon's own price on the product page's Amazon row, from the Creators API

The owner's US Associates account was approved today and he asked for Amazon's API prices as price rows on every site.
Here, in two script-side steps and one reader:

- `scripts/amazon-asins.ts` runs in the daily import after the export (`sealed-import.yml`), in every region with its
  OWN Amazon (AU, US, UK, CA, DE for the eurozone; NZ and SG link to Amazon Australia as a search and stay a search, since an
  AUD price is not a New Zealand price). It searches the region's Amazon for each in-stock product (most stores first,
  `AMAZON_SEARCH_BUDGET` a region a day) and keeps a result ONLY when `identify()` in `lib/sealed-title.ts` reads the
  Amazon title as the same product (the same groupKey): the rule that matches the stores matches Amazon, a wrong merge
  being worse than a missing price. ASINs and misses go in `data/amazon/asins-<region>.json` (ASINs may be stored; a miss
  is retried after 30 days) and ride the publish commit; `status-<region>.json` says what the last run did.
- `scripts/fetch-amazon-prices.ts` runs first in every Vercel build, fetches today's prices for those ASINs (`getItems`,
  ten a call, one a second, `AMAZON_BUILD_CALLS` a region, 30 by default) into the git-ignored `data/amazon-live/`, and
  drops a price under 60% or over 160% of the product's in-stock store median. Prices are never committed: Amazon's
  licence lets a price be kept 24 hours and shown with its time.
- `lib/amazon-live.ts` gives the product page the item's own tagged `/dp/` link and, while under 24 hours old, the price;
  the page passes it to the table's pinned Amazon row (`OfferTable` `pinned.amazon`), which shows it with "as of <time>
  <region clock>" and the licence's disclaimer, and the browser hides the price after 24 hours (`AmazonPrice.tsx`) because
  the page sits in the CDN for a day. The row stays an ad outside the store order: never ranked, never the best price,
  never in deals, alerts, history, the feed, metadata, JSON-LD or the quick view (`tests/amazon-api.test.ts` pins the
  reader to the product page and the client to the scripts). Both files are traced into the functions
  (`next.config.js`).

One credential serves every store: `AMAZON_CREATORS_AU_CLIENT_ID` / `_CLIENT_SECRET` / `_VERSION` as GitHub secrets and
Vercel Production variables (the same values as Compare Empire's; `AMAZON_CREATORS_<REGION>_*` would override for one
store). Access is per marketplace and opens by itself once that store's account has qualifying sales (about 10 in 30
days); a refused store is skipped, so the feature costs nothing until then and switches on without a code change.

## 2026-11-06 — Black Friday and Cyber Monday price watch pages

The owner's October numbers (2026-11-06): the US made 73% of affiliate earnings at a US$108 average order, one US$6.4k order
earned as much as twelve ordinary days, and eBay credits only a purchase made within 24 hours of the click. His asks: Black
Friday and Cyber Monday "price watch" pages this week, so Google indexes them before 27 and 30 November, and the high end of
the market (sealed, graded, vintage) in its own prominent sections, each ending in a live eBay listing. Ported from DexCompare
the same day.

- `/[region]/cyber-monday` joins `/[region]/black-friday`: ONE component (`components/HolidaySalePage.tsx`) under two URLs,
  thin routes, `lib/black-friday.ts` `eventCopy(event)` for the words. The Black Friday page's URL, title, h1 and metadata are
  unchanged; both pages are in the sitemap for every region and link each other.
- Under the deals table, a **price watch** (`lib/price-watch.ts`, `#price-watch`): the dearest sealed in stock today (the
  region's ProductStat rows, dearest first, in stock only), the week's moves down (`priceMovesData(market).down`), older sets
  still in stock (one product per set from `olderInStockData`) and graded chase-card searches (`GRADED_SEARCHES`: Black Lotus,
  Alpha/Beta, Mox, Reserved List, Sheoldred, BGS 10). Every row ends in a tagged eBay search button (`placement: "price-watch"`,
  in `PLACEMENTS`), and the graded block carries the chase `EbayStrip`.
- Why searches and strips, not listings in the HTML: a sealed-only site holds no eBay listing of a single in its server data (the
  strips fetch at request time by design), and a graded slab is never a store row. A search link still carries the EPN tag and
  starts the 24-hour credit window on the click.
- The words keep `BANNED_COPY`: "down this week" and "dearest in stock", never "price drops", "was", "sale" or urgency;
  `tests/price-watch.test.ts` renders the Cyber Monday page in `files` mode and sweeps it, and pins the sitemap entry.

## 2026-11-06 — Awin: a store that accepts us pays from the next build, with no step by hand

**Decision (owner: "check if we are making the most of Awin, and if it's not there, just do it"):** the family's Awin
account (Compare Empire, publisher 3144410) is read each morning by Compare Empire's `scripts/awin-sync.ts`, which
publishes the programmes that accepted us, with their tracked domains, in its public `data/awin/programmes.json`. This
site copies it first in every build (`scripts/fetch-awin.ts` → `src/lib/awin-programmes.json`; the committed copy is an
empty list). `offerLink` turns a link to a joined advertiser's own domain (Magic Madhouse, Chaos Cards, Zatu…, whichever
accept) into its Awin deep link to the same page, `sponsored`, with the affiliate note. Order and prices never change.

## 2026-11-06 — Side rails on every regular screen, scrolling through ten popular products

**Decision (owner: "I do not see those ads on the left and right side of the screen … it should appear on regular 16:9
screens … 16:10 even … scrollable … up to 10 products … popular products"):** the side rails now show from 1280px wide,
not 1864px. Below 1864px the shell gives up 160px a side for them (`globals.css`: `.max-w-shell` and `xl:max-w-shell` are
`min(1480px, 100vw - 320px)` from 1280px), so a 1280, 1366, 1440, 1536, 1600 or 1680px window gets a 136px rail on each
side, 12px from the window and from the page; from 1864px the shell is its full 1480px and the rails sit just outside it as
before. Each rail runs from under the header to the window's foot and its list scrolls through up to ten tiles, popular
first, instead of as many as the height fitted (at most six). A window too short for one whole tile shows none.

**Still true:** browser-only (mounted after a matchMedia check, nothing in the server HTML, so no SEO change), fixed (CLS
0; the shell rule is CSS, identical in the server HTML, so nothing moves when the rails mount), labelled Ad, rel
sponsored under their own placements, never a store, never Amazon.

**Cost:** the content column is narrower between 1280 and 1864px (960px at 1280). Pages already lay out at those
widths (a 1024px laptop gets the same), so nothing breaks; revisit if clicks per visit fall on laptops.

MTG Compare had no rails until now: this ports DexCompare's (`SideAds.tsx`, placements `listings-side` and `tcgplayer-strip-side`). The eBay rail tops
the sealed feed up from the Play Booster Box and Collector Booster Box feeds, no listing twice; the TCGplayer rail is the
pre-footer strip's ten newest-set products.

## 2026-11-06 — Store thumbs up and down, one tally shared by every site

**Decision (owner: "a little mini area where you can rate a shop … thumbs up a store or thumbs down a store … across all
the sites you can now see that these stores are trusted"):** every store row carries two tiny thumbs beside the store's
name (`src/components/StoreVote.tsx`, the same file on every Compare Empire site), with counts once a store has votes and
a green "Trusted" mark from 3 thumbs up and 80% of the votes. RiftCompare keeps the votes and serves one public tally
(`riftcompare.com/api/store-votes`, CDN six hours), keyed by the store's host without "www.", so a shop listed on several
sites shares its thumbs; this site stores nothing and fetches the tally in the browser only (no function, no build
step). One vote per browser per store, a few per network, marketplaces (eBay, Amazon, TCGplayer…) get none. Votes never
order prices, hide a store or decide the cheapest. RiftCompare's DECISIONS.md, 2026-11-06, has the rules; change the
component there first and copy it.

**Addendum (owner, 2026-11-06: "the home page must have this as well"):** the home page gets the same rails, in the
visitor's suggested or picked region (`SoftSideAds`, the way its header and sidebar follow the visitor).

## 2026-11-06 — Buy links open the store's checkout

**Decision (owner: "for all the sites that we can, send them directly to the checkout page, with the item in the
basket"):** an in-stock Shopify store row opens that store's checkout with the priced item in the cart, through
Shopify's cart permalink (`/cart/<variant id>:1`), as RiftCompare (#340) and OP Compare (#99) do. `feeds.ts` keeps each
variant's id, `priceOf` names the in-stock variant it priced, and the importer stores it as `?variant=<id>` on the
offer URL (still the product page, with that variant picked). `offerLink` turns it into the cart link, tagged
`utm_source=mtgcompare&utm_medium=referral&utm_content=checkout`. `offerRef` (and its SQL twin) strips the variant, so a
listing keeps its identity across runs. Awin stores keep their tracked product link (Awin is returned first); TCGplayer,
eBay and Amazon keep their pages; sold-out rows and WooCommerce/BigCommerce/HTML stores keep product pages.
`buy_click` carries `link_type`. `lib/checkout-link.ts`, `tests/checkout-link.test.ts`. Revert by removing the
`shopifyCartUrl` block in `offerLink`.

## 2026-11-06 — The phone dock: the side rails' ads on screens too narrow for them

Owner: "how can we have those [eBay and TCGplayer side rail ads] on mobile phone … like I have a Z Fold 7 … but also iPhones.
How do we get those ads to show on phones in the best way that doesn't interrupt user experience, but will also potentially
get a couple of clicks."

**Pattern:** below the rails' width, one bar along the foot of the screen (`AdDock.tsx`, fed by the rails' own tiles in
`SideAds.tsx`), the phone buy bar's size and rules: 64px plus the safe area, slides on transform only (CLS 0), never on the
first screen (only after 60% of a screen is scrolled), hidden while any other ad unit, the footer, a dialog, the menu or the
keyboard is in view, never on a page with the buy bar (product pages keep their own units), ✕ for the visit. On a phone it
shows one tile at a time with a View button, eBay and TCGplayer taking turns: the next tile peeks at the edge and swipes, and
each time the dock comes back it shows the next one (nothing animates on its own). From 640px (tablets) both sides at once.
Nothing is in the server HTML and nothing is requested until the visitor scrolls a third of a screen: no SEO change.
Placements `listings-dock` / `tcgplayer-strip-dock` (or the site's equivalents) so its clicks can be read on their own.

**Why this pattern (viewport simulation, Playwright, a local build):** Galaxy Z Fold cover screen (411×960, ~21:9), iPhone SE,
iPhone 16 (393×852), iPhone 16 Pro Max (440×956), iPad (820×1180); home, browse, a guide and a product page, stopping every
half screen. Without the dock an ad unit was in view at 8–20% of stops; with it 75–90% on the home page and guides, ~70% on
browse, 0% on product pages (by design). Never two units in a phone screen because of the dock, layout shift unchanged, the
bar is 7% of the Fold cover screen and 10% of an iPhone SE (Better Ads' "large sticky ad" line is 30%). Rejected: an extra
in-flow strip (the pages already have one unit per screen at most and in-flow ads are what the visitor already scrolls past),
a corner chip that opens a sheet (an overlay, and a tap before any product shows), a ticker under the header (covers the top
of the page, where searchers land). Split halves (eBay | TCGplayer) were tried on phones first: at 375px each title was cut to
a word, so phones show one at a time.

**Measure:** the dock's placements against the strips' in the ~11-10 / ~11-17 checks. If pages per visit drop on phones,
raise DOCK_ARM or drop the dock from that site first.

## 2026-11-06 — A cart list on every site

**Decision (owner: "I really like the cart feature … all of our websites"; built on RiftCompare first, TCGEmpire
#346):** every store price row gets an "Add to cart" button, and the header a cart with its count on every width.
`/cart` (static, noindexed, out of the sitemap) groups the lines by store with ONE "Check out at <store>" button per
store: Shopify's cart permalink `/cart/<variant>:<qty>,…`, which fills that store's cart and opens its checkout. The
list lives in the visitor's browser only (`localStorage` `ce_cart_v1`): no account, no database, no function. The page
re-checks each line's price and stock from the store's own `/products/<handle>.js` in the browser (Shopify serves it
with CORS open) and leaves a sold-out line out. A line is cartable only when the row's own buy link already is a cart
permalink (the single-click checkout links), so Awin and partner stores, and rows whose variant we don't know, stay
"manual" lines on their own tracked links; eBay, Amazon, TCGplayer and Cardmarket are never lines. Shared files, the
same in every site (port fixes by hand): `src/lib/cart-list.ts`, `src/components/cart/*` (`cart-config.ts` is the
one per-site file; styles imported once from the root layout), `tests/cart-list.test.ts`.

## 2026-11-06 — Every visitor lands on their own region, the US when we can't tell

The owner, for every site: "all of our websites … should default to the US version, unless it detects the user's
country." `lib/region-boot.ts` (byte-identical in MTG Compare, DexCompare, WargameCompare and CamCompare) now moves
every person, never a crawler, on a regional page of another region to the same page in theirs: the region they picked
(localStorage), else their time zone's, else the US. This reverses the 2026-11-02 rule that moved only visitors who had
picked and offered everyone else a "Switch to <X> prices" line; Compare Empire made the same reversal earlier the same
day. Crawlers still see every regional page as it is, and URLs, titles, canonicals and hreflang are unchanged, so
indexing is untouched. A pick always beats the time zone. `tests/region-boot.test.ts` pins it.

## 2026-11-06 — eBay and Amazon rows are full price rows, on top, outlined

**Decision (owner: "eBay prices and Amazon prices should function exactly like a normal store price row. So you can also
add to cart … if it's in stock … it just sits on the very top. And it has a different colored outline"):** the eBay row
is always the first row, with a green outline, and Amazon the second, with an amber one. Both carry everything a store
row has: the stock line, the store thumbs (one tally per eBay / Amazon domain, `ebay.com.au`, `amazon.com`…) and the
cart button. They are "manual" cart lines on their own tagged links (`src/lib/cart-list.ts`), never a Shopify checkout;
an Amazon line's price is dropped from the visitor's list after 24 hours (Amazon's licence), and the cart then says to
see today's price on Amazon. With no Amazon price the row reads "Also check on Amazon", a tagged link. Unchanged: neither
is counted as a store, "Best price", a deal, an alert price or the reference price; TCGplayer and Cardmarket stay
references (no thumbs, no cart line); no Amazon link in a pop-up.
MTG Compare (and DexCompare, the same tables): the slots are now eBay, Amazon, TCGplayer, then the stores (TCGplayer was
second). The eBay listing row (`EbayOfferRow`) shows the store row's "In stock" pill, with its shipping moved under the price.

## 2026-11-06: The quick view carries the tagged Amazon link (owner)

Since 2026-11-02 the quick view showed no Amazon link (or, on KaeYoung and ScentCompare, an "Amazon" row that opened our
own product page), read as Amazon's ban on links in pop-ups. The owner noticed the quick view sends nobody to Amazon and
chose (2026-11-06) to put the product page's own tagged Amazon link there. Amazon's Participation Requirements, item
(o): "You will not post or serve any Special Links … within any pop-up or pop-under windows, transitional page ads, or
layer ads, except for pop-up windows in conjunction with your Site promoting Products closely associated with the
materials on your Site." A quick view the visitor opens for one product, showing that same product, fits the exception;
the owner accepted the remaining risk. The quick view shows the link only (the item's own page where the ASIN is known,
else the tagged search), never Amazon's price: that stays on the product page under the 24-hour licence. Uninvited
overlays (a phone ad dock, a corner card, an exit pop-up) still never carry Amazon, and an Amazon page is never framed
(item (n)).

## 2026-11-07: A case is six boxes, and eBay far under the median is never the best price (visitor feedback)

An eBay seller (JT, Leatherwood Collectibles) wrote that the Marvel Super Heroes Play Booster Box Case page (six boxes,
180 packs) showed a 120-pack "Sleeved Play Booster Case" from eBay as "Best price in stock … 26% below the median": another
product at two-thirds of the price. `rowPacks` skipped every pack check on a case (its listings state one box's packs), so
nothing caught it. Now `wrongCaseQuantity` (`sealed-title.ts`) refuses, on a Play/Collector Booster Box Case or Bundle Case,
a title that says "sleeved", a unit count other than six ("Case of 4", "24x … Master Case", "4 Bundles") or a case-sized pack
count that is not this case's ("120 Packs"; Play 180/216, Collector 72). It runs in `refusedForType` (the import AND the read
path, so stored rows go at once) and in `identify()` for store titles (collectorstore's sleeved cases, heroesworld's
"Case of 4"). Only stated counts count: plural "6 Boxes", "6x", "x6", "case of 6", "6-Box"; a set's own number ("Modern
Horizons 3 Bundle Case") is never read. Every store title on 2026-11-07 says six, so six is the rule, not a guess.

Second guard (`ebayFloorFor` / `ebayMayBeBest`, `ebay-offer-row.ts`): an eBay listing under 75% of the in-stock stores'
median (two or more stores) is still shown in its row at its price, but is never "Best price", the best-price card or a
"% below the median" claim. A real deal that far under every store is rare; a different product is not. Stores are not held
back: their deals are what the site is for, and identify() already decides what they are.

Not done: putting "6 boxes" in the eBay query. Browse requires every keyword in the title, so it would hide the real cases
titled "Play Booster Box Case" with no count (most of them); the refusal after the search does the job without that loss.

## 2026-11-07 — The low-traction cull: Secret Lairs, precons and other multi-set products must be a comparison

Owner, 2026-11-07: apply Compare Empire's focus cull to every site. On 2026-11-07 MTG Compare listed 4,798 products; 1,760 were in
stock nowhere and 1,786 at one store only; 2,158 were Secret Lair drops. Search Console (56 days, `demand` branch) put 3 product
pages over a click or 10 impressions. Same rule as DexCompare's (`lib/focus.ts`, applied by the exporter): search demand, a set
under 120 days or upcoming, two in-stock sources in one market, or a core product (boxes, bundles, packs, cases, starter kits)
with any listing. `LOW_VALUE_TYPES` (Secret Lair drops, Commander and other decks, prerelease packs, special bundles, scene boxes,
collections) need the comparison. ≈4,800 → 1,950 products. Neon and the price history keep everything; a culled URL 301s to its
type page (`data/public/culled.json`, `lib/culled.ts`).

## 2026-11-07: Three listings to index a region page; the sitemap lists the core

The owner's Search Console and Bing audit (2026-11-07) found thousands of region product pages "Crawled" or
"Discovered – currently not indexed": the same product exists at seven region URLs, and a page where one or two stores
list it is a store's shelf inside the template, which Google buckets as thin. `productTier` (`src/lib/index-tiers.ts`)
now needs three listings (stores, plus an open marketplace offer) for a region page to be indexable (`MIN_INDEX_LISTINGS`):
0–2 is thin, noindex, follow, out of the sitemap and out of hreflang (the page's `regionAlternates` already advertises
only the regions where `productNoindex` is false). The sitemap's strong tier is now the core: in stock at three or more
stores (`STRONG_IN_STOCK`), or a headline product five or more stores list (`STRONG_HEADLINE_LISTED`); everything between
stays indexable and linked, out of the sitemap. Every page stays live and every URL is unchanged. Loosen the constants
once Search Console shows the core indexed (recheck ~25 Nov). `tests/index-tiers.test.ts`.
## 2026-11-07 — Black Friday strip (owner: "capture all of the Black Friday SEO")

One line under the header on every region page, in the server HTML, linking that region's `/black-friday` from 1 November
to the Saturday after Black Friday, then its `/cyber-monday` to the day after Cyber Monday, then nothing (`saleStrip` in
`lib/black-friday.ts`, tested). The xl header entry switches to Cyber Monday on the same day; the sidebar and footer list
both pages. A link, never a pop-up (pop-up policy: nothing uninvited on a visit's first page), never a countdown or any
BANNED_COPY phrase. The strip covers the widths (phone, lg) where the header has no room for the entry.

## Black Friday guide (2026-11-07)

Owner: get the Black Friday pages indexed and ranking. The sale pages were already in the sitemap and the daily IndexNow
run (it submits the whole sitemap). Added: the guide `magic-black-friday-2026` (every region), which gives the dates,
today's cheapest Play and Collector Booster boxes, Bundles and Commander decks as a live block (the prices to read a
Black Friday price against) and five checks. It links both sale pages, and they link back to it. It makes no claim
about what will be cheaper on the day, and nothing in it matches BANNED_COPY.

## 2026-11-08 — One Our sites page instead of footer cross-links

From the owner's Search Console audit of DexCompare: its only links from other sites were ~9,000 site-wide footer
links from our own sites, all to its home page, with the brand or a keyword as the anchor. They pass no authority,
and a network of same-owner sites linking each other from every page is the pattern Google's link-spam policy warns
about. CamCompare indexes well with more of them, so they are not what holds a site back, but they buy nothing.
DexCompare's footer went first (CompareEmpire #153); every other site now does the same: the footer links one
internal page, `/our-sites`, and that page links each other family site once, by its plain name, from
`FAMILY_SITES` (`lib/family-network.ts`, unchanged; `footerSisters` stays for the shared test). Every other footer
link, page URL and title is unchanged. Cross-traffic still comes from the price blocks on the deals and pre-order pages.

## 2026-11-08 — Product, guide and tool pages indexed in the US, AU, UK and CA only

Ported from DexCompare (CompareEmpire #153), after the owner's Search Console audit there: 8,899 URLs "Discovered –
currently not indexed", and a new site with no outside links offering seven near-identical regional copies of every
product and guide. `INDEXED_DETAIL_REGIONS` (`lib/index-tiers.ts`) is us, au, uk, ca: NZ, SG and EU keep every page for
visitors, but their product, guide and tool pages are `noindex`, out of the sitemap and out of every hreflang set. Their
home, sealed, set and type hubs stay indexable. The 3-listing product rule (`productNoindex`) is unchanged. Add a region
back once the core is indexed (recheck ~2026-11-25).

## 2026-11-08 — Christmas is one quiet line, not a costume

Owner: "some of the christmas themes on our websites are a bit too much - the theme must match the domain". The
2026-11-01 Christmas look (falling snow, a strand of lights, trees, presents, candy canes, stockings, a Santa hat on the
logo, candy-cane stripes and seasonal palette swaps) is gone, with its art in `public/xmas/`. The season keeps at most ONE
touch, drawn in the site's own colours: the gifts line in the hero (`ChristmasGifts`, `.xmas-pill`), a plain pill that inherits the hero's text colour, with no gift icon or red glow. It still starts and ends by itself (`lib/season.ts`, 1 November to
Boxing Day), and the tests pin that nothing else comes back. Black Friday and Cyber Monday (strip, pages, nav) are
unchanged. The same rule went to every sister site: the site's own identity first.

## 2026-11-08 — Full-width shell and a featured-product hero

Owner, 2026-11-08: KaeYoung and ScentCompare's hero ("feature some products on the hero … uses the full screen"), "maybe the same for
the DexCompare / MTG Compare engine". Ported from DexCompare (CompareEmpire #154), same files:

- From 1280px the shell runs from the eBay rail's edge to the TCGplayer rail's (`.max-w-shell` margins of 136px), the sidebar flush
  against the left rail; `.page` 1440px.
- Landing page and region homes: two columns from lg, two big product cards on the right (`components/home/HeroCards.tsx`): the
  first two `hotPicks` on region homes under the same "Hot right now" h2, the most-stocked two on the landing page (`lib/picks.ts`,
  swapped to the visitor's region through `/api/picks/<region>`). Stat chips; on a phone the type shortcuts are one sideways row.
  Same h1 words, links, URLs, titles and metadata. Seasonal decor unchanged.

## 2026-11-08 — The alert form asks, unticked, for a weekly price drops email

Owner, on the 2026-11-08 competitor scan: "implement all of this" (gap #5, a weekly email of the biggest price drops).
The shared `PriceAlertForm.tsx` (byte-identical on every sister site) gains one UNTICKED box, "Also email me this site's
biggest price drops once a week", sent as `weekly` beside the alert. RiftCompare's alert service does the rest
(TCGEmpire DECISIONS.md, "A weekly biggest-drops email for the sister sites"): it rides the same double opt-in, builds
one edition a week from this site's own `/alert-feed.json`, links only to this site's pages (no eBay or Amazon), and
every email has a one-click stop. This site still stores no address and holds no mail key, and nothing new pops up.
## 2026-11-08 — "Is this a good price?": paste a store link

Owner, 2026-11-08 (the competitor scan's gap #7, "implement all of this"): a visitor pastes a store's product link and sees whether
it is a good price. `/<region>/tools/is-this-a-good-price` (`components/tools/LinkChecker.tsx`, `lib/link-check.ts`):

- The browser asks `/api/check/<host>` for that store's listings: our own stored rows, only for a store in `src/data/stores.json`
  (anything else is a 404), force-dynamic and kept by the CDN for a day like the quick view, never ISR. It never fetches the pasted
  page. The product's cheapest and median in-stock prices come from the browse index the browser already loads.
- A link is keyed by host and path (`linkPath`: a Shopify product is `/products/<handle>` from any collection or market prefix); two
  products under one path need the `?variant=` to tell them apart, or there is no answer (a wrong product is worse than none).
- Verdict (`priceVerdict`): within 1% of the cheapest in stock is the best price; under the median fair; within 3% of it typical;
  above it "you can pay less", with the saving. A listing that was out of stock says so instead. eBay, Amazon, marketplaces, stores
  we don't read and unmatched pages fall back to a search from the link's words, and the visitor types the price.
- Pasting a link into the header search opens the checker (`#link=` in the fragment, so the CDN keeps one copy of the page).
- Fixed on the way: the old singles site's `/:region/tools/:rest*` redirect sent `/au/tools` and every tool page outside the US and
  NZ to the sealed list since the tools were ported (2026-10-23). It now redirects only paths that are not today's tools.

## 2026-11-08 — Store badges, free price data and My collection (competitor scan)

The owner approved the competitor scan's ideas (Collectr and PriceCharting keep people coming back with "what is my
collection worth"; Scryfall grew on free data credited with a link; price sites earn links from the stores they list).
- **Store badge.** `/list-your-store` ends with "Already listed? Add our badge": the site's plain-HTML "prices compared on"
  badge (an ordinary link: no iframe, script, image or tracking) and its code to copy. `ListYourStore.tsx` takes it as the
  optional `badge` prop and stays the same file in every site. Stores see it when they come to us; nobody is emailed about it
  (cold outreach stays stopped).
- **Per-store badge.** A store's own page ends with "Add this badge to <store>'s site" (`components/StoreBadgeBox.tsx`): the
  same badge, pointing at that store's page here (`storeBadge(…, path)`), so a store that adds it links to its own listing.
- **Free price data.** `/prices.json` (`lib/price-api.ts`): every product's cheapest in-stock price per market, in that
  market's currency, with an absolute link to its comparison; never eBay, never converted. Free for any use with a visible
  link back (the licence and an attribution snippet are in the file and on the widgets page). Built from the same numbers as
  `/alert-feed.json` and served as a static file: no function runs for it and only a release changes it. Open CORS.
- **My collection.** "I own this" on the product page (`components/vault`, `lib/vault.ts`, the same files in every site)
  keeps a list in the browser only (`ce_vault_v1`: no account, no database, nothing sent to us). `/collection` (a static,
  noindex shell) values it from `/prices.json` in the market each item was added in, one total per market (never converted):
  worth today, the change since the items were added, the change since the last look (one total per market and day in
  `ce_vault_days_v1`), and a share line with the real totals (`utm_medium=collection`). Values are the price to buy it again
  at a store, and the page says so. Linked from the footer.

## 2026-11-09: Navigation audit: browse sets by series (era), not only by newest

Bill: navigation is very important; a collector deep in one space wants to get to it fast. The audit scored the header, sidebar, phone
menu, search, breadcrumbs and browse pages against the rubric in the project thread. Product type was already one click (the "All
sealed" dropdown) and sets were a flat list of the newest eight, but a player who thinks "Universes Beyond" or "Masters & Horizons"
had to open the sets page and scroll. Reference: SportsCardCompare's sport/brand menus (waxcompare #13), ported to this niche's own
dimension, the series.

- The header's "Sets" item now opens a dropdown (`setsMenuColumns`, ShopMenu.tsx): one column per series (up to four), its newest
  sets under it, heading and "All <series> sets" to that series' block on `/sets` (`/sets#universes-beyond`; the page already had the
  ids and the chip row). The sidebar and phone menu get a "Sets by series" group from the same `navGroups` list.
- No new page, no new read: the lists come from `sets.ts`, and a set (or a series) no store lists in the region is left out
  (`listed`), so no dead link. URLs, titles, canonicals, h1s and JSON-LD are untouched.
- Not done: a `/series/<slug>` hub or a series filter on the browse grid (new indexable pages, owner's call); the side rails
  (`SideAds`, `AdDock`) and the footer's "Our sites" link fall short of the rubric's "no clutter" item but are the owner's own
  revenue and family decisions, so they stay until he says.

## 2026-11-09: one mega-menu component for the header dropdowns (owner)

- Bill: navigation like the best modern sites, one shared pattern across the Dex / MTG engine family. `components/NavMenu.tsx` (the same
  file in DexCompare, MTG, Gundam, Wargame, YGO and Bandai; keep them identical) wraps every header dropdown: the panel is always in the
  server's HTML as plain links (closed it is only `invisible`, so crawlers read it and keyboards skip it), it opens on hover with intent
  (90 ms in, 200 ms grace out), a chevron button toggles it for touch and click, focus into the item opens it, ArrowDown/Up/Home/End move
  through the links, Escape closes and returns focus, focus leaving or a press outside closes it, one menu open at a time, a navigation
  closes it (`aria-expanded`, `aria-controls`, `aria-haspopup`). The label stays a real link.
- Header is now Deals, All sealed, Sets, Guides, Stores, the first four dropdowns. New: Deals (best prices, stock and moves, coming soon:
  the open pre-order hub and the release calendar, replacing the "Releases" item) and Guides (guides, tools, Price Duel, blog, creators,
  forum; the separate 1440px "Blog" link went into it). Product (Play / Collector / Commander / Secret Lair) and sets by series (Standard,
  Universes Beyond, Masters, Commander) already existed.
- No URL, title, canonical, h1 or JSON-LD changed; no read or page added; the phone menu and the sidebar are unchanged.
- Not done: removing the side panel (the menus do not yet cover its deep groups, and it carries the current-section state for the
  deep levels; revisit once the menus have been in use), a phone bottom sheet (the `<dialog>` menu stays), and the side rails and
  footer links, which are the owner's own decisions. Deals is a hover menu: nothing is added to the deploy cadence.

## 2026-11-09 — A damaged-box variant is never a store's price

`priceOf` drops variants titled as damaged, dented or imperfect when the store lists others (all damaged: no listing), so a cheaper cosmetically damaged copy never becomes the product's price. Ported from DexCompare after a store asked for standard and damaged boxes to be kept apart.

## 2026-11-10: Product page weight cut, every store row kept (site review X1, ported from DexCompare)

Measured on a local production build with today's data: /us/p/star-trek-play-booster-box went from 843 KB (313 KB payload) to 483 KB (254 KB payload); /us 692 KB to 573 KB of HTML. The title, meta tags, canonical,
hreflang, JSON-LD, headings and every link are byte-identical (compared). The same change as DexCompare's entry of the same day:

- Price-table rows past `FULL_ROWS` (20, `lib/ebay-offer-row.ts`) in the server's price order are lean (`OfferRows.tsx` LeanRow):
  store, stock pill, price, button. Their data drops title, cart, per-pack, host and shipping text; the shipping cents stay, so
  "Price + shipping" still ranks them. Every row stays visible and in the server HTML. `FULL_ROWS` lives in a server module: a
  server component importing a value from a "use client" module gets a client reference, not the number.
- Row cells, `StockPill` and `ProductCard` use short `@apply` classes in `globals.css` (`.or-*`, `.sp-*`, `.pc-*`); `StoreVote`
  reads `components/store-vote.css` (imported by the root layout so node tests can load the component).
- The shipping sentence is said once, under the table, not on every row.
- `Flag` is an `<img>` of `public/flags/<code>.svg`, written by `scripts/write-flags.tsx`, not ~2 KB of inline SVG per flag.

## 2026-11-10: Store pages out of the sitemap (SEO indexing plan, SEO-4)

- 761 of the sitemap's 3,414 URLs were `/<region>/stores/<store>` pages. Nobody searches a shop's page on a comparison site, and
  Google reads a few URLs a day. DexCompare took its own out on 2026-11-07; `SITEMAP_STORE_PAGES = false` (`lib/sitemap.ts`)
  is the same switch here. The sitemap is about 2,650 URLs.
- The pages stay live and indexable, linked from each region's `/stores` directory, which stays listed. No URL, title,
  canonical or noindex rule changed. `tests/sitemap.test.ts` pins it.
- Search Console still counts 41,703 URLs for this sitemap from the old singles site. After the release, `sitemap.xml` is
  resubmitted once (site review task MTG-1, owned by the page-slimming thread).

## 2026-11-10: A "which product should you buy" guide for each upcoming set (MTG-2)

Release pages are the site's best pages (`/us/preorders/star-trek` 106 visitors a week, the Star Trek chase-cards post 9 Google
clicks at position 9.5), and Search Console's question queries are "how many packs", "cheapest booster box" and "best set to buy".
Each announced set now has a buying guide built on the shared set guide (`set-sealed-prices.tsx`) with a new `which` section: one
line per goal (open or draft: Play Booster box; foils and alternate art: Collector Booster box, 12 packs; smaller start or gift:
Bundle; Commander out of the box: a Commander deck; try the set: one pack), each with today's cheapest open listing in the region
and its per-pack price where the pack count is certain. A kind no store lists is left out. Star Trek (13 Nov 2026), Nauctis: The
Sunken Realm (5 Feb 2027) and Marvel: Darkhold Destiny (9 Apr 2027), dates from the set list (Scryfall). `SET_BUYING_GUIDES`
(`content/guides/index.ts`) maps set code to guide: the set's pre-order page links it, and the region home's pre-order section
links every guide whose set is still unreleased. The shared set guide now says "comes out on" for a future release instead of
"was released". Add a set's guide when it is announced; leave it up after release (it becomes the set's price guide).

## 2026-11-10: The US sweep takes the one-by-one searches and some of the UK's and the EU's calls (owner: "use the recommendation")

Measured over the 30 days to 11 Nov (`/mnt/project-files/strategy/ebay-site-region-split-2026-11-10.html`): the US had 74% of
visitors and every eBay dollar (A$100.40) on 45% of the sweep's calls. The run of 2026-11-10 swept US 439 / EU 141 / UK 133 /
CA 127 / AU 126 pages, then searched 255 hot-set products one by one and found listings for 18. In the US, "commander deck" and
"secret lair" stopped on eBay's 10,000-deep limit (50 pages each) and every other US query ran out, so the US left its share
unspent. The owner approved the recommended split on 2026-11-10.

- **A fixed sweep split** (`SWEEP_SHARE`, `src/lib/ebay-sweep.ts`): **US 800, CA 127, AU 126, UK 100, EU 70**, scaled to the
  sweep's budget (the workflow's 1,200: US 784, UK 98, EU 68, AU 124, CA 126). Product counts no longer decide it. The US is
  still swept first; what a marketplace leaves unspent rolls forward by the same shares.
- **US deep searches** (`US_DEEP_QUERIES`): Commander decks (under US$60, 60–150, 150 up) and Secret Lair (under US$50, 50–120,
  120 up) are searched again in price bands, each band its own 10,000 deep, so the US share has pages to spend. eBay's limit
  itself cannot be raised; a band that gains nothing stops after two dry pages like any query.
- **One-by-one searches capped at 40** (`DEFAULT_ITEM_CALLS`, `EBAY_ITEM_CALLS`). Fixed feeds 260 + sweep 1,200 + 40 = the
  1,500 daily cap. If the sweep runs dry early the rest of the cap is left unspent on the shared keyset, not spent one by one.
- The daily cap (1,500), the keyset (RiftCompare's) and the fixed feeds do not change. Recheck about 24 Nov: the Sweep table's
  US pages and stop reasons, no 429, and mtg-us-* earnings against the 30 days to 11 Nov.

## 2026-11-12: front pages feature the dearer products

Owner: "promote the more expensive items, so when users buy them we get more commission". Where the site chooses what to FEATURE (the landing page's five picks and TCGplayer banner, the region home's hero cards, deals rail, pre-order grid and TCGplayer strip) it now keeps only products at or above US$100 (`FEATURE_MIN_USD_CENTS`, `lib/feature-floor.ts`; other markets through `roughUsdCents`) and puts the dearer first. Real US data of 2026-11-12: median in-stock product $57, top quartile from $103, so the floor keeps booster boxes, Collector boxes, cases, Commander deck sets and big bundles and drops packs, prerelease packs, Secret Lair drops and most decks. The deals rail ranks by the saving in money, not percent. Cheap products stay listed, searchable and linked from their type and set pages; URLs, titles, metadata, JSON-LD, the sitemap and each product's price-ordered store rows are unchanged, the reference price stays TCGplayer's market and eBay is still never a deal. No commission rate is read. The landing hero tops up to five picks if fewer clear the floor; the pre-order grid falls back to every pre-order when none does. To change the bar, change the one constant.


## 2026-11-12: a tasteful festive layer on the Christmas season (owner)

Bill asked on 2026-11-08 to strip the over-the-top Christmas theme ("the theme must match the domain"), and on 2026-11-12 asked for it to be
more festive again. We chose tasteful accents, not a return of the costume.

**What.** Behind the existing season window (`data-season="christmas"`, 1 November to Boxing Day, the visitor's date, `?season=` preview) and
ONE off switch, `CHRISTMAS_FESTIVE_LAYER` in `src/lib/season.ts` (it sets `data-festive` on `<html>` and gates the card's markup): (1) a one-line
"Christmas gift guide" card on the home page, an inline SVG gift in `currentColor`, linking the existing "Magic sealed gifts under $50" guide, in the site's own surface and
text colours with a cranberry 3px left border and a pine icon; it is a link in the server HTML, not a heading, so every title, meta, h1 and h2 is
unchanged; (2) a 3px two-tone hairline (cranberry then pine, flat, no stripes) at the very top of the page, drawn by `body::before` from CSS
alone, with lighter tones in the dark theme for contrast; (3) the same two colour tokens (`--xmas-red`, `--xmas-pine`) on the gifts pill's border and the
Black Friday strip's bottom border, no new elements. No new page was made.

**Still gone, and pinned.** No snow, lights, Santa hats, candy-cane stripes, palette swap, sparkles, animation, image, webfont, extra request,
pop-up, floating rail or layout shift; no client JavaScript. The test pins both the new pieces and the absence of `@keyframes`, snow, flake,
canvas and repeating gradients in the Christmas CSS.

**Taking it off.** Set `CHRISTMAS_FESTIVE_LAYER = false` after New Year, or let the window end on 26 December: the card, the hairline and the
accents all go together. Without the layer the quiet gifts pill of 8 November  is what remains.

## 2026-11-12: a sign-up people can see (price alert beside the best price, a weekly-drops box on the hubs)

Owner, 2026-11-12: growth has stalled and he wants it fixed with no work from him. Measured the same day: MTG Compare had 1,193
visitors in the week to 11 Nov and RiftCompare's alert service counted 0 alerts and 0 weekly subscribers for this site since
alerts launched on 2 Nov. The only sign-up was a text link under the whole price table. The same change as DexCompare's, the
same day.

- **The price alert moves under the best price.** `PriceAlertForm` gets `prominent`: a real button (`btn-ghost`, a bell) in the
  server HTML right under the best-price card, on in-stock and sold-out products alike. The form still opens in place on a
  tap, never by itself; its fields, copy, unticked weekly box and privacy line are unchanged. The old link under the table
  is gone (one form per page).
- **A weekly-drops box on the hubs** (`WeeklyDropsBox`): the region home, deals, a set's page, price moves and this week. One
  email field, posting `kind: "weekly"` to the alert service: no product, no price, no alert; the same double opt-in. No
  heading tag, a fixed height in the server HTML, never a pop-up, never on a product page.
- **Drawn from 14 Nov** (`lib/weekly-box.ts`), once RiftCompare's release takes `kind: "weekly"`.
- **Counted**: `alert_open`, `alert_created`, `weekly_signup` in Web Analytics; RiftCompare's Monday report lists alerts and
  weekly subscribers per site.
- Unchanged: every URL, title, meta, canonical, JSON-LD and heading; no address is stored here.
- Measure on 19 Nov: sign-ups per 100 visitors.

## 2026-11-12: invite-only, raffle and lottery listings are never a price

- A visitor reported (on DexCompare) that most of the cheapest prices were invite-only offers. Same reader here, so the same fix:
  `src/lib/invite-only.ts` reads title, link, tags, description and option names; `priceOf` drops a match and the public-data reader
  drops any such Offer row an older export holds. Rules may only refuse more. Tests: `tests/invite-only.test.ts`.

## 2026-11-12 — Amazon only where Amazon carries the product (owner)

The owner: no Amazon where Amazon doesn't sell the item (RiftCompare first). `amazonCarries` (lib/amazon.ts) hides the product page's and quick view's Amazon row, and
the sold-out Amazon card, for prerelease packs, draft-night and scene boxes, Secret Lair and cases, unless the import found a real ASIN.

## 2026-11-12 — A calmer palette: three colours, three jobs (owner left the design to us; ported from DexCompare)

The owner found DexCompare's home page and quick view too busy ("too many colors … all the colored rows") and left the redesign to us; the same
clutter was here. The rule now, as on DexCompare (CompareEmpire #196):

- **The brand colour is the one thing to press**: the Search button and the best price's button, plus section links. A price table has ONE filled
  brand button; every other buy button (`.btn-soft`: the other stores and the pinned eBay, Amazon and TCGplayer rows) is neutral.
- **Green (`--open`) is money**: a saving and the best-price row (`.or-hl`: a raised ground, a 3px green edge, the "Best price" badge). Stock is
  a 6px dot beside grey words (`.sp-*`), not a tinted pill, and nothing pulses.
- **Everything else is neutral.** The row outlines of 2026-11-06 and 11-07 are gone (the classes stay as hooks); rows keep their order, tags and
  links. Ads (`.ad-box`, `.btn-ad`, the TCGplayer strip, the landing pair) are a dashed neutral box with the "Ad" label and an ink-filled button.
  Logos keep their colours. Pre-order and sale cards are plain cards; the region chip in use is the ink chip.
- The quick view's footer link is a ghost button; the hero's type chips are one sideways row at every width.
- Unchanged: URLs, titles, metadata, headings, text, JSON-LD and every link in the server HTML. Classes and tokens only.
- Measure a week on (19 Nov): outbound clicks per placement against the week before. If the pinned eBay row's clicks fall, give that row's
  button the ink fill (`.btn-ad`) before bringing any outline back.

## 2026-11-12: Only eBay and TCGplayer are paid rows

Owner: "we just want eBay and TCGplayer as the paid links at the top. That is why our revenue is declining." The pinned Amazon row
now exists only when this build fetched a real Amazon price for the product (`amazonRow` returns null otherwise), and the sold-out
page's Amazon search row is gone. `tests/paid-rows.test.ts` pins it.

## 2026-11-13: urgent release

Owner asked for every site to be released now: the unpriced-Amazon fix, Fetch as an ordinary store row and the blue TCGplayer button had been merged without a deploy marker. One build, via this commit's subject.

## 2026-11-13: the side rails are off; the ads are the strips inside the page

Owner: visitors looked down, the side banners "don't look as good" and spoil the site's look, so the eBay and TCGplayer (or Amazon) rails come off every site and the page column gets the side space back. The ads that stay are the horizontal strips inside the page and, on small screens, the phone dock (after a scroll, never on a product page). The rail code stays behind one constant (`SIDE_RAILS = false` in the rail component, or `SITE.sideRails` on MotorCompare): nothing is rendered or fetched while it is false, and the CSS that narrowed the column for them is gone. Measured before the change (Vercel Web Analytics, unique visitors, Oct 30 to Nov 5 against Nov 6 to Nov 12, the rails having shipped Nov 6): DexCompare 4,200 to 4,972 with bounce 57% to 43%; RiftCompare 3,399 to 3,179 (its fall was Oct 29, a week before the rails); OP Compare 1,123 to 1,016. The measure to watch next is clicks per placement for the strips, not visitors. Never re-add rails, a floating banner or a gutter ad without the owner.

## 2026-11-13: one horizontal in-page ad block in place of the side rails

Owner: with the side rails off (2026-11-13: the side rails are off), replace them with ONE bigger, subtler, horizontal ad block inside the page that looks native: the site's own
dashed `.ad-box`, a small "Ad" pill, six larger tiles (172px pictures, the logo word, two title lines, price and "View"), eBay's and TCGplayer's taking
turns, eBay first, scrolling sideways when the column is narrower (`.scroller`). No pop-up, nothing fixed, no side space.

- **Where, once a page** (`components/InlineAds.tsx`): the region home between sections (where the TCGplayer strip was), below a product page's "More
  from <set>" and below a set page's grid, never beside a buy button or above a price; every other region page gets it from the layout directly above
  the footer. The pre-footer eBay strip, the pre-footer TCGplayer strip and `TcgplayerStrip` are gone (replaced, so a page has one such block). The
  page's own eBay strips and in-feed tiles are unchanged; the in-feed tiles still start past the 6th listing, which the block can show.
- **Browser only, CLS 0:** the server HTML holds an empty box of the block's height; tiles are fetched (the sealed feed the strips share, CDN-cached) and
  drawn when it nears the viewport; under three tiles the box is removed. The phone dock stays and yields to the block (`[data-ad]`).
- **Paid links:** eBay and TCGplayer only, never Amazon; `rel` sponsored; placements `listings-inline` and `tcgplayer-strip-inline` (the side placements
  are removed). Never a store row, best price, deal or alert. `tests/side-ads.test.ts` pins it. The rail code (`SIDE_RAILS`, the two rails) is deleted.

## 2026-11-13: the price alert button is in the quick view too

Ported from DexCompare the same day (its DECISIONS.md has the measurement: over half of Dex's buy clicks start in the quick view, and the alert button, on the product page only, had no taps in its first day and a half). The quick route sends `alert` (the service's site key, the product id, the region's lowest in-stock store price and its market) and `QuickView` draws the same `PriceAlertForm` above its footer link: a button, the form opens in place on a tap, never by itself. A response the CDN kept from before has no `alert` and draws nothing. `QuickView` takes the site key from the route, never from `lib/alert-feed.ts`, which reads files. `tests/quick-view-alert.test.ts`.

## 2026-11-13: the front page is trimmed: a short "Coming soon", ten products, green stock words

Owner: the landing page's "Coming soon" block "takes up too much of the page … so long vertically when there's only one row", the front page
should show more in-stock products, and the "in stock … at X stores" text should be a different colour.

- **Coming soon** (`components/ComingSoon.tsx`): the hub link moved up to the heading's line, and on the landing page the products are ONE sideways
  row of fixed-size tiles. Before, the block reserved a full row per product of the busiest region (so a region swap moved nothing), which left the
  US, with one pre-order, four empty rows. One row is the same height for every region, so the swap still moves nothing (CLS 0). The region home's
  block keeps its two columns and gets the same one-line heading.
- **Ten picks** (`lib/picks.ts` `PICK_SLOTS`, `HomeRegionGrid` `SLOTS`): "Most stocked in <region> today" is two rows of five (ten rows on a phone),
  from the same pool (the region's newest in-stock Play and Collector Booster Boxes, up to sixteen); the second row's photos load lazily.
- **Stock words** (`globals.css` `.sp-open`, the landing grid's line): an open product's "In stock at 12 of 15 stores" is the stock green, semibold,
  instead of grey words beside a green dot. This relaxes one detail of the calm palette (2026-11-12): green is still the only colour used, for money
  and availability; pre-order, sold-out and stale stay grey.

URLs, titles, metadata, headings and JSON-LD are unchanged. Released with `[deploy] [urgent]` in the merge subject, as the owner asked.

## 2026-11-13: the minimal look: one navigation, a hero of words and a search, products first

Owner: "we're making things too complicated, and before it was simplicity that was driving it … get rid of the products on the hero … cull the
features that we show and all the display aesthetics … we can be minimalistic, dynamic, aesthetic and smooth without having everything there". Ported
from DexCompare the same day (its DECISIONS.md has the review of every page type), with this site's own names, copy, product types, colours and data.
It goes further than the trim above (same day): the "Coming soon" block that entry shortened is off both home pages. It reverses the 2026-11-08
featured cards in the hero.

- **One navigation.** The desktop sidebar (`SideNav.tsx`, deleted) repeated the header's menus down the left of every page. The header is the site's
  only navigation now: four sections (Deals, All sealed, Sets, Guides), each with its menu, then the search with the row's spare room, the theme, the
  region and the cart; below lg the menu button's sheet lists the same groups (`lib/nav.ts`). The row had up to seven entries: the seasonal "Black
  Friday", "Stores" and eBay's sponsored link are out of it. "Stores we compare" and the booster box price guide (the sidebar's first link) are in the
  Guides menu's "The data" column, both sale pages lead the Deals menu in season (`dealsMenuColumns`; the strip under the header stays), and the All
  sealed menu lists eight sets, as the phone menu does (with seven, the eighth newest set had lost its link from every page). So no page lost a
  site-wide link: compared link by link on 24 pages, the only internal links that left a page are product links from the home pages' cut blocks (1 on
  the landing page, 8 on /us, 7 on /au, 8 on /uk), each still linked from its type page, set page or pre-order hub. eBay's link is out of the header:
  no ad in the navigation. The page is one centred column, 1200px (`max-w-page`; it was 1440px beside a 240px sidebar).
- **The hero has no product, on the landing page and on every region home** (`components/home/Hero.tsx`): the same h1, one line under it, the search,
  the region row and six ways in, centred, on a ground of two CSS gradients. `SoftWaysIn.tsx` points the landing page's ways and search at the
  visitor's region, as `RegionSuggest` did for the old shortcuts. `HeroCards` and `SoftHeroCards` ("Hot right now") are deleted, not hidden; the stat
  chips, the "Shop by type" chip row (the All sealed and Deals menus) and the Creators chip (the Guides menu, the footer) are gone. A region home
  keeps its breadcrumb and one quiet line (stores, in stock, checked). In season the landing hero's one pill is the Christmas gift guide; the
  Halloween dressing is no longer placed (`HalloweenDecor`, `InnistradComing` and their CSS stay for next October's decision). Both headlines are
  long, so they are set a size down on a wider measure (`.hero-h1-long`): two lines on a desktop, where the landing page's first products show at the
  foot of a 1440×900 screen.
- **Where pre-orders live now.** The "Coming soon" block left the landing page and the region home (`ComingSoon.tsx`, `ComingSoonSwitch.tsx`,
  `lib/coming-soon.ts`, `lib/coming-soon-data.ts` and `tests/coming-soon.test.ts` are deleted: nothing else used them). The owner wanted it short, not
  unreachable, so pre-orders are: the hero's sixth tile on the landing page ("Pre-orders": the release calendar, with what stores have open); the
  hero's pill (the soonest set with a pre-order hub) and the shelf's Pre-orders tab on a region home, whose sixth tile is "All sets"; and the Deals
  menu's "Coming soon" column (the open hubs, then the calendar) on every page.
- **A region home was eighteen blocks, one after another; it is six.** The hero; ONE shelf, "In stock today", whose lists (Play booster boxes,
  Collector boxes, deals, pre-orders) sit behind tabs (`Tabs.tsx`: every panel is server-rendered and stays in the HTML, a tab only chooses which
  shows, no request); the four latest sets as tiles, two columns (a Magic set's name and "Play Booster Box from $179.99" need the width); the weekly
  email; the page's one ad block; then the reading matter (the market report's four sections and "Every set and product type") as closed `<details>`
  with their `<h2>` in the summary (`Fold.tsx`), and recently viewed. Gone from the page, each still one click away: the Black Friday and sale cards
  (the strip under the header; the Deals menu), both eBay strips, the latest sets' product rows and the "which product to buy" links (each set's page;
  the footer's guides), the older-sets rows (Deals menu, "Older sets in stock"), the six guide cards (Guides menu, footer), "How MTG Compare works"
  (/about, from the footer) and the reviews row (the footer's "Rate us").
- **The landing page is the hero, the region's ten and one ad block.** The paragraph on how stores are ranked is gone: the footer says "No store pays
  to be listed or to rank" on every page and links /about. The eBay + TCGplayer banner (`LandingAds`; owner, 2026-11-03: straight under the hero) is
  still the page's one ad block, under the ten products now: the products are what the visitor came for.
- **List pages show products first.** A type page's intro and facts table (two clamped lines and "More about") sat between the headline and the grid;
  they are the fold "About <type>" under it, and its two text links are buttons under the grid. A set page's sentence opens its "About", its per-pack
  strip follows the product grid, and its header lost its box.
- **The product card** is the photo, the name, one stock line ("In stock · 12 stores", still the stock green of the trim above; its title keeps the
  whole sentence, "In stock at 12 of 15 stores") and the price, with the per-pack price beside it and at most one badge on the photo (−N% under the
  median, else "Below MSRP" where Wizards publish one, US only). No frame, type pill, series line, saving line, "+ TCGplayer" tag or compare cue. It
  is still one link with the same `data-qv*`, so the quick view and its buy rows are untouched, and so is the product page (the page that earns) apart
  from the missing sidebar.
- **Ads: the trade-off.** A page keeps ONE in-page block under what the visitor came for, the list pages' own strips and in-grid tiles, and the phone
  dock. The header link and the region home's two strips are gone. Revenue check, 13 November: side rails and banners had 163 eBay clicks and 0 sales
  last week; the earnings come from the product page's and the quick view's rows, which did not change. Clicks per placement are rechecked on 19
  November; if the home's strips earned, one comes back under the shelf.
- **Motion is CSS only** (`globals.css`, "Motion."): the hero's parts rise in turn on load (the h1 moves 10px but is never transparent, so the largest
  paint is not held back), sections rise as they scroll in only where the browser ties it to the scroll position (`animation-timeline: view()`), tabs
  and folds fade in, the header takes its line once the page moves under it (a colour, tied to the scroll). Transforms and opacity only, inside
  `@media screen and (prefers-reduced-motion: no-preference)` or switched off under `prefers-reduced-motion: reduce`; nothing in the layout moves. No
  animation library, no scroll listener, no observer.
- **Found on the way, and fixed: every region page was wider than a phone's screen.** A visually hidden label inside a sideways scroller that is not
  positioned is not clipped by it and counts toward the page's width. On a 390px phone the layout was 962px wide on every region page once the ad
  block's tiles loaded and 658px on a product page from its first paint (1,726px on a 1440px desktop), so the page slid sideways. `:where(.scroller,
  .overflow-x-auto, .overflow-x-scroll) { position: relative }`: 390px (and 1440px) on all thirteen pages measured, after scrolling each to its end.
- **Measured, old build against new, same data** (US region; phone 390px, desktop 1440px; heights at load): the region home 27,157px → 7,132px on a
  phone and 15,848px → 5,344px on a desktop; its HTML 505,515 → 402,397 bytes, elements 2,357 → 1,787, links 460 → 381, first-load JS 148 → 139 kB.
  Landing page: 5,049px → 3,883px on a phone, 3,203px → 2,869px on a desktop, 200,953 → 171,118 bytes, 1,026 → 829 elements, first-load JS 143 → 140
  kB. A type page 1,448 → 1,248 elements, a set page 1,920 → 1,630, the product page 2,602 → 2,468 (its JS unchanged at 142 kB). Titles, descriptions,
  canonicals, hreflang, robots, Open Graph, h1s and JSON-LD compared field by field on 24 pages against the build before: no change.
- `tests/minimal-look.test.ts` pins the hero (no product, no ad, no script), the shelf (every panel in the HTML), the folds, the region home's order
  and outline, where pre-orders live, the products-first order of a type and a set page, one h1, valid JSON-LD and the motion rules; `shell`,
  `shop-menu`, `black-friday`, `side-ads`, `hot-ui`, `geo` and `base-components` are updated for the new markup.

URLs, titles, metadata, h1s and JSON-LD are unchanged. Released with `[deploy] [urgent]` in the merge subject, as the owner asked.

## 2026-11-13: "+ I own this" has its padding: the collection's button and link carry their class's weight

Found while checking the minimal look, old build against new (Lighthouse, then a walk of the product page). The redesign changed
nothing here: the fault is as old as the collection. `vault.css` wrote the button as `:where(.ce-vault-btn)`, which weighs nothing,
and Tailwind's preflight styles a bare `<button>` (padding 0, the parent's size and weight) and a bare `<a>` (the parent's colour):
one element out-weighs a `:where()`. So "+ I own this" and "Share my collection" drew with no padding, their words against the
border, at 16px and weight 400 where the file asks for 14.4px, 14px and 700, and "See my collection →" was the text's colour, not
the accent. The two rules are written with their class now (`.ce-vault-btn`, `.ce-vault-link`). Measured on a fresh build: the
button is 111.8×40px with 14.4px of padding (it was 91.2×40px with none), and the link is the accent, which reads at 4.5:1 or
better on the page's ground in both themes.

`tests/vault.test.ts` reads the reset from `tailwindcss` itself and the elements from the components' markup, and fails on any
`:where()` rule in `vault.css` that the reset beats (six lines on the old file). `cart.css` is written the same way and is left
alone: its add button is an icon, where the lost padding and size show nothing, and its class's weight would out-rank the
`text-muted` the price rows put on it. DexCompare and YGO Compare took the same fix the same day; the file is also on Gundam, Bandai, Lorcana,
Cyberpunk and SportsCardCompare, which this change did not touch (reported). No deploy marker: it rides the next release.

## 2026-11-14: A/B tests in the quick view: two 50/50 splits, 20 November to 3 December

The owner (2026-11-14): "we need to do some A/B testing to determine what is the best way for us to earn more revenue". The same
build as DexCompare's (its DECISIONS.md, 2026-11-14, has the full reasoning). Measured here, 7-13 November: 1,364 visitors, 1,143
buy clicks, 591 of them (52%) inside the quick view; TCGplayer 184 clicks, eBay 84, Amazon 65.

**Where: the quick view only** (`src/lib/ab.ts`, `src/lib/ab-client.tsx`). The panel is drawn in the browser after a tap and is
in no page's server HTML: no cookie on the server, no second URL, no cache key, nothing a crawler reads changes. The product
page's own table always draws the control (`tests/ab.test.ts`). The visitor's coin tosses live in their own `localStorage` (`ab1`).

- `order` (US only): eBay's row then TCGplayer's (the control), against TCGplayer's priced row first, eBay's under it. Both stay
  pinned above the stores; "Best price" and the stores' order do not move.
- `cta` (everyone): TCGplayer's priced row's button says "View deal" (the control), against "Buy now".
- DexCompare's third test, `mini`, moves a small ad pair this quick view does not have: every visit here carries `-` for it.

**Counted** once a visit each: `ab_seen`, `ab_paid`, `ab_tcg`, `ab_ebay`, `ab_amazon`, `ab_store`, one property `k`
(`us:a-b`). Fixed dates, decided before any number is seen: nothing before 20 November 00:00 UTC (the 19 November rechecks read an
untouched site), nothing from 4 December 00:00 UTC, no stopping early; two-sided two-proportion test on the share of visits with a
TCGplayer click, p under 0.05, else the control stays. RiftCompare's earnings refresh reads the events and the Monday report shows
them. No deploy marker: it rides the next release.

**The event list grew (`src/lib/track.ts`, owner's rule of 2026-10-25: only listed names reach Vercel).** The tests' eight names
joined it, and so did `alert_open`, `alert_created` and `weekly_signup`: the sign-up work of 2026-11-12 sends them, but they were
never listed, so every one was dropped and the 19 November sign-up recheck would have read zero for MTG Compare whatever happened.
They count from the next release. `tests/track.test.ts` pins the whole list.

## 2026-11-14: Every sitemap product is linked from its siblings; lastmod is the day a page changed

The owner's Search Console check (14 November): 3 of 20 sampled sitemap URLs indexed, most of the rest "URL is unknown to Google",
and the sitemap still counted at 41,703 URLs. Audited on a production build of the 14 November data, every page of the US and AU
sitemaps fetched and read (965 and 372 pages), then every page reachable from `/us` by links (2,001 pages).

**What was already right, so nothing changed.** All 2,672 sitemap URLs answer 200, are indexable and are their own canonical; no
noindex page is listed; one `h1` each; no duplicate description; product pages carry Product + AggregateOffer with the real low and
high price and offer count (801 of 801 in the US; a sold-out page carries none, on purpose), list pages ItemList, every page
BreadcrumbList; hreflang names only the regions where the page is indexable. The old site's URLs redirect in one hop. **The old
sitemap is not being served anywhere:** the singles site's index was `/sitemap.xml` too, with children at `/sitemaps/<kind>-<n>.xml`
and a `/news-sitemap.xml`; the children and the news sitemap answer 404 and nothing redirects them. So the 41,703 is the count from
Google's last read of the old index at the same URL, and it changes when Google reads the index again (the one resubmission is
the owner's, MTG-1). `tests/internal-links.test.ts` pins that no route or redirect brings those files back.

**1. Internal links (`lib/ring.ts`, `lib/product-data.ts`, the product page).** 255 of the US sitemap's 801 product pages were
linked from two indexable pages or fewer: their type page and the sealed list. 220 were Secret Lair drops. The cause: a product
page's "More <type>" block showed the same cheapest four on every page of the type, and "More from <set>" the same cheapest eight on
every page of the set (41 of the 73 sets the US lists have more than nine products; Star Trek has 59). Both blocks now show the
products that FOLLOW this one in the list, wrapping at the end (`ringAfter`), so every product is picked by as many siblings as the
block holds:

- no set (`typeNeighbours`): the four after it by name among the type's in-stock products whose page is indexable. Name order keeps
  a line together (a From the Vault box shows the other From the Vault boxes, where it showed three Signature Spellbooks).
- in a set (`setNeighbours`): the eight after it in the set's own order (in stock, cheapest first), so the ones priced next above
  it. A sold-out product, and a set with eight or fewer in-stock indexable products, keep the first eight as before. The sold-out
  page's "In stock instead" is unchanged.

After: 1 of 801 at two links or fewer; the median product has 11 indexable pages linking it (it was 6), the tenth percentile 6
(it was 2). AU: 1 of 223. Same block sizes, same cards, same markup: the average product page is 340,448 bytes (340,797). No new
query: both read what the page already read.

**2. Sitemap lastmod (`lib/sitemap.ts` `sitemapChanges`, `app/sitemap.ts`).** Every product, set and type URL carried the import's
time, so all of them said "changed today" twice a day: 889 of 889 US URLs on one date. A date that is never false is the only one a
crawler uses. A product's lastmod is now the day of its last change-point in the daily price history (its cheapest in-stock price
or its count of stores with stock: what the page leads with); a set's or type's is the latest of its products'. On the 14 November
data the US file has 22 different dates and 309 URLs dated today. A product with no history yet, the section pages (deals, this
week) and `PUBLIC_DATA_MODE=db` keep the import time. The URL list is the same, line for line.

**3. Two links that were 404s**, found by the crawl: the release calendar's chip to a Pokémon guide left from the DexCompare port
(now the sealed-products guide), and the pre-order guide's link to `/<region>/preorders`, which has no page (now the release
calendar). The test walks `src` for both kinds.

Not done, on purpose: titles (three Warhammer 40,000 Collector's Edition decks share one shortened title in the US; a title rule
change needs its own look), old `/sets/<code>` URLs to today's set pages (the old codes are not today's slugs), the sitemap index
getting a lastmod, and the blog's "More from the blog" (the three newest posts are the ones Google sends visitors to; every post is
one click from `/blog`). URLs, titles, descriptions, canonicals, robots, hreflang, h1s and JSON-LD are unchanged. No deploy marker:
it rides the next release.

## 2026-11-14: The product page reads every store (ported from DexCompare)

`productPage` read a product's offers with `take: 80` and no order. The file store returns rows in file order, so on a product more
than 80 stores list the page kept 80 arbitrary ones. On the 14 November data that is 48 of 5,872 product-market pairs (146 stores at
most). Such a page could drop its cheapest in-stock store, and then its title, best price, quick view and Product JSON-LD stated a
dearer price than the list card beside it. DexCompare had the same read (its 2026-11-14 entry: 89 pages, 23 with a dearer
"cheapest").

Now both capped offer reads (`productPage`, `setOfferGroups`) order first: in stock, then cheapest, then store name, and the product
page's cap is `PRODUCT_OFFERS_TAKE` (200), above today's largest product. Past the cap the dearest sold-out rows are the ones left
out, never an in-stock one. `tests/product-offers-cap.test.ts` pins it on the committed data. No deploy marker: it rides the next
release.

## 2026-11-14: a polish pass: the faults a first-time visitor meets, fixed in the shared styles

The owner asked for the sites to look significantly better and feel friendlier. The minimal look of 13 November stands; this pass
adds no block, banner, badge or section. It walks the home, list, set, product, search and 404 pages on a 390px phone and at 1440px
(both themes), measures them, and fixes what a careful first visit trips on. Before and after screenshots:
`/mnt/project-files/redesign/2026-11-14-polish/mtg/`.

**No paid link, ad block, placement, pinned row, URL, title, description, canonical, robots, Open Graph, JSON-LD, h1 or h2 changed.**
Checked on ten pages of the build before and the build after, scripts off: the metadata, the heading outline, the set of links, every
`rel="sponsored"` link and every price-table row (198 across the three table pages) are the same text, byte for byte. The 19 November
clicks-per-placement recheck and the quick view's A/B test (20 November to 3 December) read the same placements. The quick view, the
price table's rows and every `.btn-*` rule are untouched: each of those buttons is a paid row's button somewhere.

- **Every page scrolled sideways on a tablet or a small laptop.** The widest header dropdown (four columns, 46rem) hangs from the
  third nav item and ran 94px past the window from 1024px to 1117px wide; a closed panel is only invisible, so the whole page was
  1118px wide there. Below xl it sits 10rem to the left (`HeaderNav.tsx`); measured at 320, 360, 390, 768, 1024, 1100, 1180 and
  1440px on nine pages: none is wider than its window. A set page was 15px too wide at 320px (the previous/next set tiles): fixed.
- **The footer.** A link that wraps keeps 6px above and below it (two long guide titles read as one paragraph). The guides, twenty
  sentence-long titles, were one of four narrow columns: a ribbon 1,000px tall on a phone and 1,500px on a desktop, with the last
  column pushed onto a row of its own under it. They have their own row now, in one, two or three columns by width, and the short
  column moves up beside the others (dense flow; the HTML's order and every link are unchanged). A desktop page is about 700px
  shorter (the region home 5,620px to 4,928px).
- **A product's name is not cut on a phone.** Two lines cut the product type off a long set ("Teenage Mutant Ninja Turtles Play
  Booster…": a box or a pack?). Three lines on the phone's two-column grid, two from sm; the stock line and price stay at the foot.
- **Searching from a phone's header.** The box showed about seven letters. While it has focus it takes the room of the theme
  switch and the region flag beside it (CSS, `:focus-within`); both return when it loses focus, and the cart and menu do not move.
- **The phone menu's title** read "MTG Compare United Sta…". It is the name and the region's flag and code, as the footer shows it
  (the whole name is still read out).
- **A search that finds nothing** said "Nothing matches those filters" to someone who typed a word. It names the words ("No sealed
  product matches "…""), says what to try, and its button says "See every product". The marketplaces' box under it is unchanged.
- **The 404 page** kept the dark default for a visitor who had chosen light: React draws that page whole in the browser, so the
  boot script in `<head>` never runs. `ThemeToggle` stamps the saved choice when `<html>` has none. Its sixteen tiles fill four
  columns from md (three left one alone on a sixth row).
- **Keyboard focus squared round buttons off.** The focus rule sits outside the layers and set a 6px radius, which out-ranked
  every `rounded-*` class. The ring follows the element's own corners now; a bare text link keeps soft ones (`:where()`).
- **Small things.** The region home's facts line no longer ends a row on a hanging dot. "Cheapest per pack": the name and the line
  under it sit together whether the name takes one line or two, and the whole cell is the link's target. 40px targets for the theme
  switch, a section's "All … →" link, the hero's pill, the weekly email's button (44px, beside its 44px field) and "Send report".
  A chip gives a little when pressed (transform, 150ms, off under `prefers-reduced-motion`).

**Seen and left.** In the price table on a phone a store's name, its per-pack price and its shipping are cut short ("MinM…",
"≈ $…"): the row's grid gives the name the width the buttons leave. Those rows are shared with the pinned eBay, TCGplayer and Amazon
rows and with the quick view, which are frozen until the A/B test ends on 3 December; fix it after that. The store thumbs (20×16px)
and the "Price / Price + shipping" switch (36px) are in the same table. `ReportForms.tsx` and `WeeklyDropsBox.tsx` are files shared
across the sites with their own inline styles, left as they are apart from the two button classes the pages pass in.

`tests/polish.test.ts` pins each cause (11 tests). No deploy marker: it rides the next release.

## 2026-11-14: Product titles a region's pages shared keep the words that tell them apart; the old singles URLs keep their redirects

**Titles.** Computed for every product page of every region on the 14 November data (5,872 pages): 51 pages shared their `<title>`
with another page of the same region. The four Warhammer 40,000 Collector's Edition Commander decks were all "MTG 40K … Commander
Deck (Collector's Edition) price, US" (and the same in the UK, Canada and the EU), the three March of the Machine Halo Foil Secret Lair
volumes one title, three Secret Lair Non-Foil drops one title, Star Trek's Collector Commander decks the same as the plain deck of the
same name in Australia, and so on. The cause: a name too long for 60 characters is cut to "MTG <SET CODE> … <its last words>", and
in these names the words that tell them apart (the deck's name, "Collector", "Vol. 1") are in the middle.

Now `seoCopy.productTitle` takes the set's other products (`titleSiblings` in `lib/product-data.ts`: this region's and every
region's, from the data files already in memory; no query, and in `db` mode none, so the title is the plain one). Only when the
plain title is also a sibling's in this region does it change (`distinctTitle`): within the same 60 characters it keeps the name's own
words, in order, in one to three runs joined by "…", choosing the words rarest among the set's products, and only a choice whose words
are not all in another product's name, so it cannot describe a sibling. "MTG 40K Necron Dynasties Commander … (Collector's) price, US",
"MTG 40K Forces of the Imperium … (Collector's) price, US", "MTG Secret Lair … the Machine Vol. 2 - Halo Foil price, US". The words are
chosen against the whole set so a product reads the same in every region.

37 titles change (all of them shared before), none passes 60, and no other title changes. Left shared: three pairs of products whose
names are the same word for word ("Reality Fracture - Secret Lair Bundle" in the US and Canada, "Star Trek - Beam Me Up Bundle" in
Canada): the name holds nothing that tells them apart, and the name is the store's. `tests/product-titles-unique.test.ts` pins on the
committed data that no two product pages of a region share a title except such pairs, and that only shared titles change.

**The old singles URLs (investigated, not changed).** The retired singles site's paths (`/card/*`, `/cards/*`, `/sets/*` and the rest)
are `redirects()` in `next.config.js`, which Vercel answers in its routing layer before any function runs: a redirect costs no
invocation. A 410 has no such free form in Next.js: `redirects()` only redirects, a 410 from middleware or a route handler is a function
call on every hit, and the one static way (a legacy `routes` entry in `vercel.json` with `"status": 410`) changes how Vercel routes the
whole Next.js app and cannot be tried here, with previews off. Taking the redirects out instead would make `/card/<x>` land on
`/[region]` and render a 404 in a function. And the 41,703 Search Console counts are the old sitemap index's list, which changes when
Google next reads `/sitemap.xml` (the 2026-11-14 entry above), not how the old URLs answer. So the redirects stay, and old links keep
landing on the sealed list. No deploy marker: it rides the next release.

## 2026-11-14: The other pages in the home page's voice

The owner (14 November): "I like how all our compare websites are more aesthetic on the homepage now but can we make all the other
pages more aesthetic as well". The home pages of 13 November are the spec; this pass brings every other page type to them with shared
classes, and adds no block, banner, badge or section. Before and after screenshots (390px and 1440px, dark and light):
`/mnt/project-files/redesign/2026-11-14-polish/mtg/r2-before-*` and `r2-after-*`.

- **One page header everywhere.** The h1s were 24, 30, 36, 40 or 48px by page, bold or extra-bold, some without the display face.
  Every h1 but the two home heroes and the product page's is now `.page-title` (the display face, 30px on a phone to 42px on a
  desktop, set tight and balanced like the hero), and the line under it `.page-lead` (muted, a 65-character measure). On the list,
  set, type, sets, deals and the sale pages, releases, stores and a store, guides and a guide, the blog and a post, tools, about and the
  static pages, cart, collection, 404 and the error page. The product page's h1 keeps its smaller size (long names) and gains the
  same tracking and balance. Eyebrows are grey everywhere (the deals and sale pages' were brand).
- **The home hero's ground, a size down.** One soft glow of the brand colour at the top of every other page: a background on
  `<main>` (`#main:not(:has(.hero))`), not an element, so nothing is added and nothing moves.
- **Calm palette, finished on the inner pages.** The tinted boxes left over are plain cards: a set page's "Cheapest way in" (the
  per-pack price is the green, as money) and its pre-order link, the sets index's "Next set" pill, the release calendar's "Next set"
  card (its one filled button stays: the thing to press), the product page's "Value check" row, and a guide table's picked row (marked
  like the price table's best row: a raised ground and a 3px green edge).
- **Articles.** `.prose-dex` (about, terms, privacy, contact, disclosure, list your store, the guides' prose) reads on a 68-character
  measure, with two heading steps (h2, h3), grey list markers, ink bold words and a table that scrolls in its own box.
- **Indexes.** A guide card's cover shows from sm up: on a phone the guides index is a list of words and the page is 13,228px tall,
  not 18,299 (a guide page's "More guides" 18,247, not 23,112); the covers are lazy, so a phone no longer downloads them. Link cards
  (guides, the blog, a guide's "Related") lift on hover like the home tiles (transform and shadow, 200ms, the rise only under
  `prefers-reduced-motion: no-preference`), and "Related" leads with the home tiles' quiet icon square.

**Nothing paid or crawled changed.** No paid link, ad block, pinned row, placement, button word or order; no URL, title,
description, canonical, robots, Open Graph, JSON-LD, h1 or h2 text. Checked on 16 URLs, server HTML of the build before against the
build after with scripts off (two product pages in the US and one in AU, a type, a set, the sets, guides and stores indexes, a guide,
the blog and a post, a store, about, deals, the release calendar and a search): the title, every meta and alternate link, the h1s and
h2s, the JSON-LD, the set of internal links, every `rel="sponsored"` link in order and the page's whole text are identical. So the
19 November clicks-per-placement recheck and the quick view's A/B test (20 November to 3 December; the quick view is untouched) read
the same placements. Measured on the build: no page wider than its window at 390 or 1440px, no console or hydration error, layout
shift 0 on the five pages measured. `tests/inner-pages.test.ts` pins each rule. No deploy marker: it rides the next release.

## 2026-11-14: The price rows' cart button says "Add to cart"

The owner, opening the price rows: "there needs to be an add to cart button ... right now, it just sends it to the site". The
cart button was already on every store row, but as a bare grey cart icon on a computer (lost on the tinted best-price row) and
as small coloured text on a phone, so it read as decoration. `CartAddButton` now carries its words by default ("Add to cart",
"In cart" once added; "Add" beside the icon below 640px where a row has no room), with a firmer neutral border, and the phone's
text button (`inline`) is drawn as a bordered button (`cart.css`). Neutral, never a new colour: the buy button stays the one
filled action and the calm three-colour rule holds. Nothing else moved: which rows can be added (open store rows, eBay and
Amazon with a live price; never a marketplace or a search row), the line's buy link and its affiliate tag, the row order, the
buy button and every placement are unchanged. A caller can still ask for the bare icon (`label={false}`).

The quick view gets the same labelled button (owner, 2026-11-14: "there needs to be [one] on the quick view pop-ups"),
over the A/B freeze on his say-so. Its tests (20 November to 3 December) start after this ships and the button is the same in
every arm, so the arms still differ only in what each test changes; the paid rows' order and wording are untouched.

### 2026-11-14 — On a phone, a price row's two buttons get their own line

With "Add to cart" beside the store's button, a phone row's second column took the store's name down to one letter ("T  BEST
PRICE" on the cheapest row). Below 640px a full row is now name and stock, price, host, then the cart button and the store's
button side by side at full width (`globals.css`, after `.or-act`). The name keeps the whole row and the cart button says "Add to
cart" in full. Lean rows, the order of rows and every paid row's wording are unchanged.

## 2026-11-14: Review of the day's design work; the link cards stop fading for visitors who turned motion off

A second, sceptical pass over today's design merges (#145 polish, #147 the other pages in the home page's voice), building the
commit before them (e72be8f) and main side by side and comparing 16 page types at 390 and 1440px in both themes, plus server HTML
with scripts off on 24 URLs.

What it found, per page type:

- **Guides index, guide "Related", blog index, a post's "More from the blog" (the `.lift` link cards) and the tools' and
  Related icons (`.tile-icon`):** the hover transition still ran for a visitor who asked for reduced motion (measured 0.2s with
  `prefers-reduced-motion: reduce`). Both rules come after the "Motion." reduce block in `globals.css`, so their own transition
  beat its `transition: none` (same weight, later in the file). The transitions now live only inside the
  `prefers-reduced-motion: no-preference` query beside the lift itself: 0s with motion off, 200ms and the 2px rise with it on.
  `tests/inner-pages.test.ts` pins it. Nothing else about the cards changed.
- **Every other page type (home, landing, product, type, set, sets, release calendar, stores, store, about, deals, 404):** no
  fault found. No page wider than its window, no console or hydration error, no layout shift over 0.01, focus visible on the first
  six tab stops, and no text under 4.5:1 that was not already there (the TCGplayer wordmark's blue "player" on the dark theme,
  3.5:1, is a paid row's logo and frozen).

**Nothing paid or crawled changed.** No paid link, ad block, pinned row, placement, button word, URL, title, description,
canonical, robots, Open Graph, JSON-LD, h1 or h2. Server HTML before against after: identical on 21 of 24 URLs; the three product
pages differ only by the owner's "Add to cart" words (#148, his request), which removed leave the text identical. So the
19 November clicks-per-placement recheck is unaffected. Sitemap: 8 files, 2,672 URLs, no duplicates; 79 sampled all 200, indexable
and self-canonical. robots.txt blocks only `/api/` and query strings. Unknown pages return 404. No deploy marker: it rides the next
release.

## 2026-11-14: the one ad block moves up under the shelf

Owner: eBay clicks dropped right after the minimal redesign and he asked for eBay ads back on the home page. The home pages' one native ad block (eBay and TCGplayer, labelled Ad) had been pushed to the very bottom, under the sets. It now sits directly under the product shelf. Still one block a page, still browser-only with its height reserved, no pop-up, no rail, quick view untouched, same placements and customid tags. Click numbers by placement were not readable from the build container; the 19 November recheck stands.

## 2026-11-16: An all-nines placeholder price is not "in stock" (Data Quality audit)

Audit of the committed public data (offers.json, 16 Nov): 24 in-stock store rows sat at US$999.99 or US$9,999 (a store hiding a product it cannot sell: a Collector Booster at CA$999.99, a Commander deck at A$9,999). The high-outlier rule skips old sets on purpose, so they survived. `demotePlaceholderPrices` (importer.ts, ported from DexCompare) writes a store row at 99999, 999999 or 9999999 cents as sold out when the market median is under a third of it, or, with no median, when it is US$9,999.99 or more. The row and its price stay, as sold out; a real ask near the market's, or a lone US$999.99, is kept. Rows from stores unread for 72 hours are left to the page's "Not checked recently" (6 stores on 16 Nov).

## 2026-11-16: A small unpriced "Also on Amazon" line under the product table

The 2026-11-12 rule (Amazon row only with a real price) took Amazon buy clicks to zero on 13 Nov, and Amazon earnings with them. Not a row: one
line under the product page's price table, only where Amazon sells the item (a known ASIN, else a type Amazon carries), unpriced and labelled
paid, hidden when the priced row shows. Never the quick view (A/B window 20 Nov-3 Dec), never pinned, best, a deal or an alert; the region's
shared tag, placement `amazon-below-table`. Read clicks per day against 7-12 Nov. `tests/paid-rows.test.ts` pins it.

## 2026-11-17: "Check on Amazon" is a row again, an ordinary last one

Owner: "even if there are no Amazon prices available, we should have an option to check on Amazon in our price rows." The unpriced
search row (the item's own page where an ASIN is known, else a search) returns whenever the region has an Amazon tag and the type is
one Amazon carries: an ordinary row at the END of the list, product page and quick view (before the A/B freeze of 20 Nov), labelled
"Check on Amazon", shared region tag, never pinned above the stores, never ranked, never the best price. A priced Amazon row still pins.
The below-table line of 2026-11-16 is removed (it would duplicate the row).
## 2026-11-16: urgent release of the "Also on Amazon" line

Amazon clicks were about 0 a day since 13 Nov. The owner approved one urgent production build (subject carries the urgent marker) so the unpriced matched line goes live now instead of waiting for the next daily release. One build, no previews.

## 2026-11-17: booster packs on the region home

Owner: the front page "feels like it's just the booster boxes". The shelf gains a "Booster packs" tab (Play, Collector, Set and Draft
packs taking turns, newest set first, up to eight, each at its own per-pack price; `homeRails().packs`), and the hero's sixth way in
is "Booster packs" (`/type/play-booster-packs`) in place of Bundles, which stays in the header menus. No pack count is claimed and no
box price is divided. The pack type pages, `/cheapest-packs` and their sitemap entries already existed; nothing about them changed.
Homepage only: the quick view, its paid rows and wording (A/B freeze 20 Nov to 3 Dec) are untouched.
## 2026-11-17: Quick view always shows the store's name; "Add to cart" is smaller (owner: "you can't even see the store name"; "add to cart seems too big")

From sm up the price row's badges wrap under the name instead of squeezing it (`.or-top` wraps, `.or-name` keeps 4.5rem), and the eBay row uses the same classes (it had its own copy, which let "eBay" and "TCGplayer" shrink to nothing beside the Ad / Best price / Marketplace badges). The cart button is 36px tall at 12px text with a thinner border (`.ce-cart-add.has-label`). Layout and sizing only: no wording, paid-row order or A/B arm changed.
## 2026-11-16: Seasons get an event layer (data-event), Black Friday week first (UI/UX squad)

Ported from TCG Prices (tcgcompare PR 34). `data-event="blackfriday"` (Black Friday minus 7 days to Cyber Monday, 20 to 30 Nov 2026)
stacks on the season; its only effect is the 3px top hairline turning one amber instead of cranberry and pine. No new colour, no
markup, no motion, no layout shift; `?event=blackfriday` previews, `?event=off` hides. Quick-view rows and wording are untouched.

## 2026-11-17: URL freeze, and two sides of the network, one footer link

Owner, from the Grok growth report (items 5 and 9): stop the sitewide cross-links between the sites, and freeze URLs.
The network now has two sides (`TCG_SIDE`, `sameSide`, `isTcgSide` in `src/lib/family-network.ts`, the same file in every repo): the
card-game and wargame sites on one, perfume, K-beauty, car parts, cameras, figures, sports cards and tech on the other. `clusterSisters`
and `footerSisters` return same-side sites only, so deal and pre-order tiles, the data jobs' copied feeds and the `/our-sites` (or
`/network`) list never cross. The footer keeps its single link to `/our-sites`; the "Every Compare Empire site" link to
compareempire.com is gone from the card sites. SportsCardCompare is on the other side from the card sites (its search results no
longer offer their searches). Where this repo had a repeated block of sister links (a blog "Also from us" aside, "Compare other TCGs"
on every card page, non-card sisters in `SITE.sisterSites`) it is removed. A contextual link from a guide to another game stays.
DexCompare's links read dexcompare.io (the old host is still accepted in a feed until Dex republishes). Not changed: price alerts,
`alert-feed.json`, the family feeds and the sister data reads: they are data, not links. Also a "URL freeze" rule in CLAUDE.md:
no mass path change without a redirect map, agents never flip hosts, no pop-unders or surprise navigation (this repo had none).

## 2026-11-17: Click log fields, "Prices checked", /methodology and the footer's not-affiliated line (Grok growth report items 1, 7, 8)

- **Click log (item 1).** Outbound clicks were already one event each (`OutboundLink`: Vercel `buy_click {retailer, placement, link_type}`, GA4 `affiliate_click` / `outbound_store_click`). Vercel Pro keeps few custom-event properties (DEPLOY.md: two, and the event already sends three), and it records the page path and the visitor's country on every event itself, so Vercel's event is NOT widened. GA4 (no such limit) now also gets `paid` (rel sponsored), `page`, `region` (the market in the path), `pos` (the row's place among its list's rows), `rank` (item-price rank among the list's priced rows, ties share) and `gap_pct` (item price above the cheapest, one decimal). `store` is the existing `retailer`. Read at click time from `data-cents` on a row (open, priced, in the region's own currency only, so a search row, a sold-out row and TCGplayer's US$ outside the US carry none): item price only, never converted, never postage. Nothing stored, fetched or sent to our own server; no database. `rowContext` in `OutboundLink.tsx`, `tests/click-context.test.ts`. The quick view's A/B events and rows are untouched (the quick view's links gain the same inert attributes and GA4 fields, nothing visible).
- **Prices checked (item 7).** The product page's price section opens with "Prices checked <time>" (newest listing read, `Ago` corrects it in the browser). Soft 200s: a product page with no stats row and no offers already 404s, one with fewer than three listings is already noindex (`productNoindex`), and hub pages with nothing to show already 404; nothing more was needed.
- **Methodology (item 8).** `/methodology` (static, in the footer and the sitemap): what we track and do not, how the table is ordered, how the site earns (links to /affiliate-disclosure), independence. No editor is named: none is public on this site (`OPERATOR` shows only when set). The footer says in plain words that the site is not affiliated with Wizards of the Coast, Hasbro or any store, before the Fan Content line.
- **Price alert (item 6)** was already an inline form on the product page (target price and email, opens in place under the best price, no pop-up); unchanged.
- **Paid alternative line (item 2)**: this site has no such second line (OP Compare does), so nothing changed here.

## 2026-11-17: TCGplayer data notice in the footer

Grok growth report (2026-11-17), item 8 ("plain not-affiliated footer lines"), and the image-licence report (`/mnt/project-files/seo/grok-2026-11-17/image-licence-report.md`, item 11): TCGplayer's API terms ask for the notice "This product uses TCGplayer data but is not endorsed or certified by TCGplayer.", and no footer carried it. It is now one plain line in the footer, beside the existing not-affiliated lines (which are unchanged). Nothing else changed: no price, link, order or cache rule.

## 2026-11-17: Bot clicks on TCGplayer (every TCGplayer link goes through /out/tcgplayer)

Owner (2026-11-17): Impact showed 700 to 800 TCGplayer clicks a day, largely bots. Vercel's browser-side `buy_click` events for 10 to 17 November counted about 1,150
TCGplayer clicks across all the TCG sites (about 165 a day; MTG Compare's own: 301 in the week). This site put the Impact URL straight in the page HTML, so a crawler that
follows links reached Impact as our click and we could neither see nor stop it. `tcgplayerAffiliateUrl()` now returns `/out/tcgplayer?u=<tcgplayer url>&sharedid=<sub id>`, and
`src/app/out/tcgplayer/route.ts` sends a person on to Impact and a bot (`lib/bot-click.ts`: bot User-Agent, no Accept-Language, no Sec-Fetch-Mode, or a Sec-Fetch-Site that is
not same-origin or same-site) to TCGplayer's own page, untagged, so Impact never counts it. https on tcgplayer.com only (no open redirect); `no-store`,
`X-Robots-Tag: noindex, nofollow`, disallowed in robots.txt; the anchors keep `rel="sponsored nofollow"`. A bot and a person read the same HTML. A bot that clicks a link in a
real browser on our page is same-origin and still passes; that needs a Vercel Firewall rate limit on `/out/*`.
## 2026-11-17: Quick view: price history at the very bottom, at most 10 rows (owner)

Owner, 2026-11-17: the price-history chart at the top of the quick view is "not even that valuable". It now sits at the very bottom of the panel, below the rows and the ad pair, and the quick view lists at most 10 rows (`maxRows`): the pinned eBay and TCGplayer rows first, then the cheapest others, with "N more listings on the full page" (the page and "See price history and details" still show everything). The Cheapest price box and the Add to cart buttons are unchanged. Paid rows, their order and wording are untouched in every A/B arm (Dex and MTG tests, 20 Nov to 3 Dec).

## 2026-11-17: AI assistants: ChatGPT's utm_source survives the page-view query strip

`VercelPageViews` dropped the whole query string, which also dropped `utm_source=chatgpt.com`, the one marker ChatGPT leaves (it sends no referrer). It now keeps `utm_source` only when it names an AI assistant (chatgpt, perplexity, claude, gemini, copilot); nothing a visitor typed is sent. Visits from answers show under Vercel → Analytics → UTM Parameters; no custom event, so no extra billing (`track` stays a no-op).
## 2026-11-17: Card prices: the most valuable cards of each set

**Owner:** with Dex and MTG Compare growing, bring back single-card prices, earning through TCGplayer and a "Check on eBay" row, with no
sealed eBay quota spent on them, and every card page found on Google by its name and number, as MTGStocks is. Evaluated first
(`/mnt/project-files/ops/singles-plan-2026-11-17.html` in the project files): yes, but capped, because this site's own singles
catalogue (99,079 products, ~42,000 sitemap URLs) had only its homepage indexed after a week (2026-10-19, above) and DexCompare's
June card pages collapsed the same way.

- **What gets a page:** the cards of the sets this site lists sealed product for, at TCGplayer's market price of US$5 or more
  (`MIN_VALUE_CENTS`), most valuable first. The list starts at 1,000 (`START_CARDS`), grows by at most 100 a day (`DAILY_GROWTH`)
  and stops at 5,000 (`CEILING`), all in `src/lib/cards.ts`. Stop widening (lower `CEILING` to the current size) if under 30% of
  card pages are indexed three weeks after launch, or if sealed Google clicks fall more than 15% week on week with no other cause.
- **One page per card, not per region:** `/card-prices/<set>/<card>` (slug = name + collector number, frozen once given), with the
  set's list at `/card-prices/<set>` and the hub at `/card-prices`. TCGplayer is a US marketplace and its price is one figure for
  everyone, so seven regional copies would be seven duplicates. The title carries the set and number ("Sheoldred, the Apocalypse
  (DMU #107) Price") so a search for a printing lands on it.
- **URLs never 404:** a card keeps its page once it has one; under the gate it stays, noindex and out of the sitemap. A card
  TCGplayer stops listing redirects (308) to its set's list; an unknown set is a 404.
- **The price is TCGplayer's market price only** (recent sales, per finish: normal, foil, etched), never a seller's ask, as the
  sister sites' 2026-11-03 rule. No store prices for singles.
- **Rows:** "Check on eBay" first (a tagged EPN search: no eBay API call, so no sealed quota spent), then TCGplayer through
  `/out/tcgplayer` (placements `card-ebay`, `card-tcgplayer`). The quick view is untouched (A/B test 20 Nov to 3 Dec); card tiles or
  ad banners there wait for the verdict.
- **Data:** `scripts/card-import.ts` (`card-prices.yml`, 19:17 UTC daily) reads TCGCSV's mirror of TCGplayer's public price files
  (category 1: the groups list, then products + prices per set, a quarter of a second apart, no key) and commits
  `data/cards/mtg-cards.json` to main with NO deploy marker: it rides the evening sealed import's release. No database, no eBay.
  A set that fails to read keeps yesterday's cards; a run that cannot read the groups keeps yesterday's file.
- **Pages** are force-dynamic and cached by the CDN for a day (`CDN_PAGES`), read no request data, and are listed in their own
  sitemap file, `/sitemap/8.xml` (`CARDS_SITEMAP_ID`), indexable cards only.
- **Current visitors** see a slim "New: Card prices" line (`NewCardsStrip`) on the landing page, under each region home's hero
  and on set pages, closed for good with its ×. Never a pop-up or overlay; hidden before paint once closed, so nothing shifts. Each
  set page also shows its five most valuable cards, linking to the list.
- **Not yet:** spare eBay calls on the top cards (this keyset's sealed pass comes first; revisit after 7 Dec), Pokémon cards on
  DexCompare (after its 25 Nov index check on dexcompare.io), price history for cards.

## 2026-11-17: the ASIN pass gets the UK, Canada and EU credentials

The Amazon audit found `status-uk.json` "InvalidAssociate" here while DexCompare, KaeYoung, Scent, Figure and Wargame read the UK as ok: the
import workflow passed only the AU and US credentials. It now passes the CA, UK and EU ones too (each from its own Associates account; a
region with no secret stays refused, as before). No secrets are handled here: they are set by the owner's PowerShell script.

## 2026-11-17: Card prices: every card (owner: "we want all the cards")

Supersedes the cap of the entry above (1,000 cards, +100 a day, ceiling 5,000). The owner wants every Magic card; the risk the cap
answered (Google rejecting a site of thin card pages, as it did MTG's old singles site and Dex's June card pages) is now handled by
what Google is shown, not by what exists.

- **Every card has a page.** `scripts/card-import.ts` reads every TCGplayer Magic group (art series, tokens, substitute cards and
  memorabilia skipped; tokens, emblems, art cards and checklists dropped inside a set) and writes `data/cards/`: `sets.json`,
  `sets/<set>.json` (one file per set, read only by that set's pages), `search.json` (the search index) and `top.json` (the hub's
  and the sealed set pages' top cards). One page per card, `/card-prices/<set>/<card>`, the set list `/card-prices/<set>`, the
  hub, and `/card-prices/search` (noindex). A card keeps its slug, its first day and its release by TCGplayer product id forever;
  the first run migrated the 1,000 cards live since 17 Nov under the same URLs. A card TCGplayer drops 308s to its set's list.
- **Google sees cards in a ramp, the 100-a-day idea kept as an indexing schedule.** A page is indexable (and in the sitemap) only
  once released (`ix`): 2,000 at the start, then `CARD_INDEX_GROWTH` (repository variable, default 500, `0` pauses) a day, most
  valuable first, only at US$1 or more (`MIN_INDEX_CENTS`); a released card that falls under US$1 loses its release. Unreleased
  cards are live pages with `noindex, follow`. Sitemaps: `/sitemap/8.xml` is the hub and every set with a released card;
  `/sitemap/9.xml` on hold released cards 10,000 a file (12 files, room for 120,000). A set with nothing released is noindex.
- **Search** (`searchCards`, pure, shared by the search page and `/api/cards/search`): a name (all words, any order), a set code
  ("FDN"), a collector number ("227", "#227", "227/281") or set-name words, in any order; exact names first, then value. The header
  search asks the API from three characters after 300 ms and shows up to four cards under the products; each distinct query is
  held six hours by the CDN, so keystrokes rarely reach a function. `Æ`/`Œ` fold to ae/oe in slugs and queries.
- **Size:** `data/cards/` is about 25 MB and is traced into every function (`data/cards/**/*.json`); a page reads only its own set
  file and memoises it.
- **Tripwires unchanged:** under 30% of released cards indexed three weeks in, set `CARD_INDEX_GROWTH=0`; MTG sealed Google clicks
  down 15% week on week with no other cause, noindex the cards.

## 2026-11-17: Fiverr first-time-shopper review of DexCompare, applied here (owner)

The owner bought a professional first-time-shopper QA review of DexCompare (the engine this site shares) and asked for every finding to
reach every site. Applied here, as on Dex (full reasoning in DexCompare's DECISIONS.md, same date):

- **An eBay ad is never "Best price".** `EBAY_CAN_BE_BEST = false` (`lib/ebay-offer-row.ts`): the table badge, the best-price card and the sticky bar
  name the cheapest store (or TCGplayer when cheaper); eBay stays at the top as a labelled ad with its real price. Reverses the 2026-10-11
  call that eBay's price counts as the cheapest when it is; set the constant true to roll back.
- **A total on every row that charges postage:** `ShipCell.total` ("≈ $X total" / "from $X total"), also under the quick view headline.
- **Cart hand-off:** the drawer opens with "You pay each store on its own site. We never take payment."; "Estimated total (before postage)".
  The label stays "Add to cart" (owner, 2026-11-14).
- **No banner pair above the sealed list's results** (`OWN` in `InlineAds.tsx`); the mini eBay strip drops listings under 75% of the stores'
  median; the eBay button is the ink `btn-ad`; the quick view sets the tab title and description while open; the Christmas line waits for the
  Black Friday strip to end; CSP (report-only) frame-src gained the Google ad-quality hosts.
- Quick view: these touch it before the 20 Nov A/B window opens; no arm logic changed.

## 2026-11-18: The return nudge, a targeted prompt for a visitor who has clicked a store (owner)

Earnings fell; the owner asked for targeted, subtle ads. About 70% of buy clicks go to stores that pay nothing. After a click on a STORE row, when the
visitor comes back to the tab (away 4 s or more, within 30 minutes), a small dismissible card ("Still comparing?", Ad) offers the page's own sponsored
eBay and TCGplayer links, copied unchanged. Once a session, 20 s or ✕ or Esc, never Amazon, no price or "best" claim, yields to the rating card. It
touches nothing in the quick view (the 20 Nov to 3 Dec A/B test is unaffected). **Measured:** half the visitors are the control arm (localStorage
`rn-arm`); `nudge_eligible` {arm} fires for both, `nudge_shown` and `nudge_click` {which} for "on" (the three names join the Vercel whitelist, one event
per eligible return at most), GA4's `affiliate_click` carries `nudge_arm`. Lift = paid clicks per eligible return, on against off. Rollback: remove
`<ReturnNudge />` from the root layout.

## 2026-11-18: cart checkout opens every store or none (owner)

Checkout (`openAll`, `src/lib/cart-checkout.ts`) opens one blank tab per store inside the click, and only when every one opens does it send each to its store's own tagged link. If the browser refuses any, it closes the ones that opened, visits nothing, and the drawer shows the allow-pop-ups steps and a "Try again" button. Before, the first store opened and the rest were refused, which left the visitor with one tab. Chrome 157 on dexcompare.io and on url-opener.com (the owner's model, which does the same close-and-ask) both give one tab until pop-ups are allowed for the site; with them allowed, all open. No browser API grants that permission from a click, so the steps stay.

## 2026-11-18 — Accounts on MTG Compare (one network account, ported from DexCompare)

Owner (18 Nov): accounts lived only on RiftCompare and OP Compare; expand them, team decides. RiftCompare is already the network's
account service (DexCompare signs in on its own pages through `/api/sister-premium/*`, 2026-11-10), so MTG Compare gets the same
client, not a new system: `/account` (emailed 20-minute link; a Google button appears once `NEXT_PUBLIC_MTG_GOOGLE_CLIENT_ID` holds
MTG Compare's own client), `/watches` (every price alert set with that email, on any device, with a stop button), `/premium`
(the same RiftCompare Premium: no banner ads, back-in-stock alerts, 200 alerts), a back-in-stock line on sold-out product pages,
and a quiet account icon in the header (sm and up) plus "Sign in / My watches" in the phone menu. No pop-up, no corner card:
DexCompare's PremiumCorner and PremiumSlides were not ported. The browser keeps one token (`mtg_premium_v1`); pages stay one CDN copy.
The old singles site's `/premium` and `/account` redirects to /about are lifted; anything deeper under them still 301s to the new page.
Sign-ups are counted on RiftCompare's admin Accounts › MTG Compare tab.

## 2026-11-18: Home pages rank items by demand (owner: "the most popular items should be on the homepage in that order")

The owner wants every site's home page to lead with the items most likely to earn a click, revenue and a purchase. Each home list
(shelf, grid, picks, deals, pre-orders, popular cards) is now ordered by `src/lib/home-rank.ts`, the same pure file in every repo:

- **Demand**, real numbers only: each item's product page views and buy clicks, last 28 days plus the last 7 again (recent counts
  twice), from Vercel Web Analytics through RiftCompare's public `/api/demand/<site>` (`src/lib/analytics/item-demand.ts` there; top
  100 product pages a window, `buy_product` events by product where a site sends them). A buy click weighs 20 views. Log scale, so
  one runaway item cannot take the list.
- **Value**, from the item's own facts: in stock and at how many stores, a paid row with a price, the price (commission is a share of
  it, on a soft curve), a release in the last 30/90 days or an open pre-order, a price under its usual.
- `score = value × (1 + log(1 + views + 20 × clicks))`.
- **Safe fallback:** under 30 views and clicks across a list, demand is ignored and value alone decides; equal scores keep the list's
  old order. `NEXT_PUBLIC_HOME_RANK=off` (Vercel variable) turns it off without a code change.
- **No feedback loop:** the 4th slot, and every 8th after, goes to the best-valued item with no demand yet, so a new item is seen
  before it can be clicked; the 7-day weight lets a leader fall when it stops being clicked.
- **Data path, no database:** the daily data job runs `scripts/pull-demand.sh <site> <file>`, which commits the demand file to
  `main` with no deploy marker (it rides the release). That file's git history is the log of what the ranking saw each day.
- Heroes stay words, search and ways in (owner, 2026-11-13): the ranking orders the lists, it adds no product to a hero.
- Measure: buy clicks per visitor sitewide and on home pages, the week before (11-18 Nov) against the two weeks after the release;
  a demand file under 30 views for a list means that list ran on the fallback and is read apart.

Here: the region home shelf (play and collector boxes, packs: the 150 in stock of each type ranked, eight shown), its deals and pre-orders, and the landing page's ten picks (feature floor first). MTG Compare sends no per-product click yet, so demand is product page views. `data/demand.json`, pulled by `sealed-import.yml`. The quick view is untouched (A/B tests 20 Nov to 3 Dec).

## 2026-11-18: The phone bottom nav, ported from TCG Prices (owner)

Owner tried TCG Prices' bottom bar on his phone ("looks good … a bit of lag"; the smoother version is in) and wants it on every site.
`components/BottomNav.tsx` is tcgcompare's controller unchanged (no position arithmetic, `transform` only, browser only, below 768px,
hidden while zoomed, typing, any dialog is open, an Add to cart button is under it, or the buy bar is SHOWN), with MTG Compare's own tabs:
Home, Deals, Sets, Cart (opens the drawer), Menu (the header's menu sheet). No Search tab: the sticky header already holds the search
box on every phone screen, so it would only repeat it; Sets is the next most used way in. Every tab links into the page's region, else
the visitor's pick (`mtg-region`), else the US.

- Mounted in the root layout, OUTSIDE the quick view, and hidden while its `aria-modal` dialog is open: the quick-view A/B test sees
  the same bar in every arm. `tests/bottom-nav.test.ts` pins both.
- MTG's product page always holds the buy bar's element (`data-buybar="hidden"` until it slides in), so the bar yields only to a shown
  one (`[data-buybar='shown']`); a product page gets the bar at its top, which the dock never had.
- The ad dock yields to `html[data-bottomnav]`, one bar at a time. `BOTTOM_NAV` in `lib/site.ts` is the switch: shipped "optin"
  (`?bn=1`), flipped to "on" after the phone harness (five phone sizes, the quick view, two product pages swept top to bottom: never
  over an Add to cart button or the buy bar, CLS 0); "off" is the rollback.
- Found on the way, not changed: the closed cart drawer is always in the DOM with `aria-modal="true"` (inert and aria-hidden), and the
  ad dock's "a dialog is open" check matches it, so the dock may never show here. Same as on TCG Prices; reported to the ads thread.

## 2026-11-18: llms.txt points AI agents at the free price file

`/prices.json` already existed, but nothing an agent reads said so. `llms.txt` now has a "Free price data and citing" block: the file, that it is free and open to every origin, the date to quote and a suggested credit line. No new route, no spend.
## 2026-11-18: Creator and social campaigns on page views (owner)

Custom events stay off (cost), so MTG Compare cannot send a buy click per campaign. Page views now also keep `utm_source`,
`utm_medium` and `utm_campaign` when the medium is `creator` or `social` (a safe tag: letters, digits, dash, underscore, dot,
40 characters), so Vercel counts the VISITORS each creator or post brought; the AI-assistant `utm_source` rule is unchanged and
nothing a visitor typed is sent. Convention for every link we hand out:
`?utm_source=<platform>&utm_medium=creator|social&utm_campaign=<handle or post>`.

## 2026-11-18: Feedback asks: "Was this page useful?" in the footer, a /feedback page, counted by the daily triage (owner)

The owner: "We need more feedback so can we find a way to get more". One RiftCompare visitor's note (sort the movers by %
gain or loss) became a feature the same day, but across the network three weeks brought about 58 star ratings and fewer than
ten written notes. Rift's own record also holds "too many popups asking for my opinion", so every ask here is inline.

- `components/FeedbackAsk.tsx` (the same file on every site): one line at the top of the footer, "Was this page useful?
  Yes / No". The tap is sent at once (a vote alone counts); only then does an optional "What would make it better?" box
  open. Never a pop-up, nothing fixed or floating, hidden for the rest of the visit on a page already answered, and in no
  quick view (the Dex / MTG quick-view A/B, 20 Nov to 3 Dec, is untouched).
- `/feedback`: the full form (an idea, something wrong, something missing) and "You asked, we built it", the changes
  visitors' notes have led to; add a line there when a note leads to a change. noindex, linked from the footer and the menu.
- Both post to `/api/report` as kind `feedback` (`lib/reports-github.ts`). A note is an inbox file like any report; a bare
  vote is `votes/<site>/<day>/<time>-up|down-<rand>.json`, counted from its file name by RiftCompare's daily *Reports
  triage*, which now prints a 7-day feedback table per site and flags every note for a look. No email address is asked
  for or kept: the thanks shows the site's inbox for anyone who wants a reply.
## 2026-11-18: an eBay row may be "Best price" again (owner)

The owner withdrew the 2026-11-17 rule that an eBay ad is never "Best price": the cheapest row is the cheapest row, and it carries the
badge, whichever it is. `EBAY_CAN_BE_BEST = true` (`lib/ebay-offer-row.ts`): a NEW eBay listing in the stores' currency, strictly cheaper than
every in-stock store and not more than 25% under their median (`ebayMayBeBest`), takes the table badge, the best-price card and the sticky
bar; otherwise a store (or TCGplayer when cheaper) keeps it. The row order does not change: eBay, TCGplayer, Amazon, then the stores.
## 2026-11-18: TCGplayer's barcode on the sealed product page

Owner: "any unique identifiers … we should capture … as these are easy SEO results". Search Console (RiftCompare maintenance task
`gsc-identifiers`, 90 days to 15 Nov): KaeYoung's every Google click came from a typed barcode; ScentCompare and Gundam kits show the same.
Ported from DexCompare the same day: `scripts/tcg-barcodes.ts` (a never-failing step before the sealed import; TCGCSV category 1, cards
with a Number skipped) writes `data/barcodes/tcgplayer.json` (TCGplayer id -> barcode; check digit verified, a code on two or more
products dropped, `src/lib/gtin.ts`); the product page joins it through its TCGplayer offer's URL (`src/lib/barcodes.ts`) and shows
"Barcode (UPC/EAN)" and "TCGplayer ID" in Quick facts, and the Product markup carries `gtin12`/`gtin13` and `productID`. Never from a
store title. The quick view (A/B window 20 Nov to 3 Dec) is unchanged.

## 2026-11-18: Share for a deal, and guides get the share button (owner)

Owner: sharing should be easy and rewarded ("if you share … you can open Deal Finder … gives incentive"). Pages that pass `deal`
to `ShareButton` (product, set and guide pages) put half of browsers (`share_arm` in localStorage, `pickShareArm`) on
"Share · get a deal": after a share completes, a small card under the button (the visitor's own tap, ✕ to close) points to the
region's `/deals`. The other half is the control. The quick view never passes `deal`, so it is unchanged during its A/B test
(20 Nov to 3 Dec; `tests/share-link.test.ts`). Nothing is gated. Events `share { kind, arm }` (two properties, Vercel's limit)
and `share_unlock { kind }`. Read the share rate per arm after two weeks; keep the offer only if it raises sharing.

## 2026-11-18: the Amazon button is amber, and the quick view's "See full page" is a real button (owner)

Owner: the Amazon row's button was the neutral `.btn-soft`, so it read like any store's. It is now `.btn-amazon` (globals.css):
#F5A524 with #111 ink, #DC8A0B on hover, a #B7791F hairline, the same in both themes. It is the button of the priced "View deal"
row and the unpriced "Check Amazon" row (`OfferRows`), and of the sold-out Amazon card's button (`Amazon.tsx`). `rel`, the tracking, the "Ad"/"Paid link" labels, the row order, prices and the Cheapest logic are untouched, and
so are the TCGplayer button and the phone eBay + TCGplayer pair's position (the quick view's A/B test starts 20 Nov). The quick view's
pinned footer link, already visible without scrolling, becomes a 44px bold bordered button reading "See full page: price history
and details" (`data-see-full-page`); it was a 42px ghost button. `tests/amazon-button.test.ts` pins both.

## 2026-11-18: the amber of the Amazon button is not Amazon's own orange

The first cut used #FFA41C, which is Amazon's brand orange. Amazon's Associates agreement bars styling that could pass for Amazon, so the button is now a distinct, calmer amber (#F5A524, hover #DC8A0B, border #B7791F, dark text #111): still clearly different from the site's normal buy button, not Amazon's colour.

## 2026-11-18: a return-visit beacon, so retention has a number on every site

Owner, 2026-11-18: "we want new visitors and we want to retain those visitors". Vercel Web Analytics cannot tell a returning
visitor from a new one, and Google Analytics runs on only four of the sites (consent-gated on two). `lib/return-visit.ts` keeps one
small localStorage record (`rv`: first day, last day, visit days) and `components/ReturnBeacon.tsx` (root layout, renders nothing)
sends ONE `return_visit` event the first time a returning visitor opens the site on a new day. New visitors send nothing (Vercel's
visitor count is the denominator), so it costs at most one event per returning visitor per day. Properties are buckets only:
`k` = "<days since last visit>:<page type>", `age` = days since first visit, `n` = visit days, `via` (direct, search, email, share,
social, ai, other), plus the arm of each live 50/50 test (`rn`, `ln`, `share`, `cart`, `watch`) so every retention lever reads its
return rate on against off. No id, date or URL leaves the browser. The identical file is in every Compare repo; read weekly by the
retention thread. Rollback: remove `<ReturnBeacon />` from the layout.

## 2026-11-18: the return-visit beacon also carries the `since` arm

Retention lever 2 ("Since your last visit", on the sister sites) is a 50/50 test under `since-arm`; `ARM_KEYS` in
`lib/return-visit.ts` gains `since` so the file stays the same in every repo. Nothing changes on this site until it runs the lever.

## Collection value card (owner, 2026-11-18: "we need more shareable artefacts")

My collection's "Share my collection" now draws a 1200×630 picture of the visitor's own totals (value, change since
added, item count, three most valuable items, "Track yours free at <host>") in the browser with a canvas
(`components/vault/collection-card.ts`, ported from TCG Prices) and hands it to the share sheet as a file; where files
can't be shared it saves the PNG and copies the link. No server, no function, no Vercel image cost, nothing sent to us.
Link: `/?utm_source=share&utm_medium=collection&utm_campaign=collection-card`. Counted in Vercel as `share {kind:
collection, how: image|text|saved|copy}`, only once it really went out.

## Deals page: a share button and its own share image per region (owner, 2026-11-18: "we need more shareable artefacts")

`/[region]/deals` gets a share button (kind and medium `deals`, `utm_source=share&utm_medium=deals`) and
`[region]/deals/opengraph-image.tsx`: "Today's deals in <region>, up to N% under" with the page's own count
(`dealsBySection`, `dealPct`, `dealsCopy.summary`), drawn by `lib/og-card.tsx` (text and the logo, no product photo).
It lists no params, so nothing reads data at build: each region's image is drawn on its first request after a release
and kept until the next. `pageMeta` names it as the page's image. The quick view is untouched.

## 2026-11-18: "Which tool should we build here next?" (a demand test, not a promise)

Owner, 18 Nov: the other sites lack RiftCompare's tools, which is why Premium only sells there (Rift's sign-ups: 24 from the tool
gate, 11 tool previews, 9 deck tools, 6 set tracker of 152 in 30 days). Before copying any tool here, `components/ToolInterest.tsx`
asks product-page readers, low on the page and never beside a price, a buy button or in the quick view, which of four RiftCompare
tools they want: Best Basket, box value, pull tracker, set tracker. One tap per visitor (localStorage) sends `tool_interest
{tool, page}`; nothing else is stored or sent. Read about 4 Dec: a tool is built on a site only if it clears 5 taps per 1,000
product viewers. Remove the box once read. Plan: /mnt/project-files/strategy/premium-network-plan-2026-11-18.html (project files).

## The weekly Hot 100 at /<region>/hot-100 — 2026-11-18

**What.** A new page per region, `/<region>/hot-100`, and its share card `/og/hot-100/<region>`: every product whose cheapest
in-stock price rose over the last seven days (up to the newest import), biggest rise first, up to 100, each with its place on
the chart seven days earlier (▲ / ▼ / New). Pure, from `data/public/price-history.json` alone (`lib/hot100.ts`). The weekly
chart's rules with a lower floor: two or more stores in stock on both days, a rise of 1% or more and under 50% (a bigger jump is a
misfiled listing). A short week is the Hot 37, never padded (RiftCompare's Hot 40 rule). Noindex under five rows.

**Why.** Owner, 2026-11-18: RiftCompare's Hot chart works on Reddit as a plain link and title; every site gets one stable URL to post
once a week (tagged `utm_source=reddit&utm_medium=social&utm_campaign=hot100-<site>-<date>`). The dated Sunday chart stays where it
exists. Shipped with `[deploy] [urgent]` on the owner's ask for today's links. `tests/hot100.test.ts`.
## 2026-11-18: The weekly price-drops box on guides, pre-order and release pages (retention)

GA4, last 28 days: people who land on a guide, a pre-order page or the release calendar are among our largest groups of new
visitors and the least likely to come back (MTG: pre-orders 7% returning, guides 4–10%; Dex: guides 5%, releases 6%, against
15–34% for home and sealed). Those pages offered no way to hear from us again. They now carry the same one-field weekly
price-drops box as home, deals and set pages (`WeeklyDropsBox`, placements `guide`, `preorder`, `releases`): inline, below the
content, server-rendered at a fixed height, never a pop-up. Read: `weekly_signup` by placement, and the census's sister
weekly-digest counts, at the retention read of 2 Dec.

## 2026-11-18: Back-in-stock emails are free for everyone (owner)

The owner chose "Free for everyone" for back-in-stock alerts (retention thread, 18 Nov): accounts with an alert came back after
week one at 56% against 25% without one, and accounts given Premium came back at only 23%. `RestockAlert` on a sold-out product
now shows visitors one email field (kind `restock` on RiftCompare's alert service, the same double opt-in as a price alert);
members keep the one-tap button and their watch list. The Premium pages no longer sell it as a perk: Premium is no banner ads,
200 alerts, the watch list and a year of collection history. Event `restock_signup` {member, region}; read on 2 Dec. Needs the
service side (TCGEmpire, same day) live first, or a visitor's form answers "for Premium members".

## 2026-11-18: Card prices: new sets' cards go to Google first (owner: new sets' singles live first)

The owner's revenue plan of 18 Nov gives this work one job: a new Magic set's singles are live, priced and findable first. Every card
of a new or upcoming set at US$1+ is released to Google the day TCGplayer prices it, outside the daily step (`freshSets`,
`releaseForIndexing`'s third argument): a sealed set (lib/sets.ts) released in the last 60 days or not yet out, plus the groups named
after it (Commander, Promo Pack, Stardates). Promo groups TCGplayer re-dates have no sealed set and never count. The first run adds
about 970 cards (Star Trek, Reality Fracture and their Commander groups; Nauctis and Marvel: Darkhold Destiny as they are spoiled).
The `/card-prices` hub leads with "New and upcoming sets". `CARD_INDEX_GROWTH=0` still pauses only the back catalogue.

## 2026-11-18: A plain best price on a plain store (owner)

**Decision (owner, Bill).** When the row that carries "Best price" is a plain store (no affiliate link; not eBay, TCGplayer, Amazon or a partner row), it is no longer the marked row: no raised ground and green edge (`.or-hl`), no green badge. It gets a small neutral "Best price" chip (`.or-tag`: hairline border, muted text, no fill) with its price fully visible, and, only where the list has an eBay row and/or a TCGplayer row, a small "i" with the words "Prices and stock change: also check eBay and TCGplayer" (only the rows that exist are named; a tap shows the line under the row on a phone). When the best price IS one of our paid rows, it keeps the full existing treatment. Applies to the price table (`StoreRow`, `lib/best-tag.ts`) on the product page and in the quick view (the same `OfferRowsWithEbay`). Sort order, the red button, `rel="sponsored"`, tracking, labels, JSON-LD, feeds and alerts are untouched. The quick view's "Cheapest price" box and the best-price card were already neutral and are unchanged.

**Why.** The loud green on a store that pays us nothing pulled clicks away from our paid eBay and TCGplayer rows. We do not claim eBay is cheaper: the hint says only that prices and stock change.

**Measure.** Paid clicks per 100 buy clicks (eBay + TCGplayer + Amazon + affiliate rows against all outbound clicks, by `placement`) for the week before and after the release. `tests/best-tag.test.ts` pins it.

## 2026-11-18: other-language store words no longer split one product into two pages

**What.** `identify()` drops words that say a title is a pre-order or English in another language, or a catalogue label, before the
signature: "Vorbestellung" (German pre-order), "PREVENTA"/"RESERVA" (Spanish), "PREORDINE" (Italian), "Englisch", "Inglés",
"CCG", German "ab <date>", "Der"/"El" before The Hobbit, "Einsteigerbox", and a store SKU written into the title ("MTG-FND-STC",
"MTG-StarTrek-BNDL"). "Terrors of the Abys" (Miniature Market) reads as the Abyss deck. A trailing "ITA"/"GER"/"SPA" is the
foreign print, like "- DE". "Display (3 Boxes)" or "(4 Bundles)" is a store's lot, except after "Case", where it says what a case
holds.

**Why.** Job B audit (wrong prices) of the Nauctis pre-orders: one EU store's "Vorbestellung: …" titles and one US store's "Magic
the Gathering CCG …" titles each made their own one-store page of every Nauctis Commander deck and bundle, so the real page missed a
store and a search showed two pages. Across offers.json the change moves 188 titles: 154 join the product page they belong to (EU
bundles and beginner boxes titled "Englisch"/"Inglés" were a separate "special bundle" page per set), 14 Italian prints and 18
titles that name no product once the language word is gone ("Scene Box - Inglés") are refused, one 3-box display is refused, one
new key ("Learn to Play Beginner Box Single Pack"). No two different products merged in the before/after review. The orphaned
one-store pages lose their offers at the next import and 301 to their type page (`culled.json`), so no URL 404s.

**Measure.** Products with store offers in `nau`, `mdd`, `trk` and EU bundle pages after the next import; buy clicks on the merged
pages week on week. `tests/sealed-title.test.ts`.

## 2026-11-18 — The bottom nav is a floating pill, and closing the cart gives it back

Owner, 2026-11-18: "after you open the cart and then you close it, the little bottom navigation disappears", and the nav should be
"the little football field kind of shape … floating above the bottom a little bit" (Catchback's), with the eBay / TCGplayer ad dock
sitting on top of it.

- **The bug.** A header that mounts the cart button twice (desktop and phone copies) mounted two `CartDrawer`s. Only one draws, but both
  ran the scroll-lock effect: the second saved the first's `overflow: hidden` as "previous" and put it back on close, so the page stayed
  locked and `BottomNav` (and the ad dock) read it as an open dialog forever. Now only the drawer that draws locks scroll or checks
  live prices (`mounted` in both effects). Sites with one header button never hit it, but carry the same guard.
- **The pill.** Geometry only, colours stay the site's own: 12px from each side (at most 460px wide), rounded ends, a soft shadow, and
  `bottom: var(--bn-gap)` where `--bn-gap` is `max(8px, safe-area − 14px)`, so it floats above the home indicator without the old full
  safe-area band. `--bn-h` (54px) and `--bn-space` (height + gap) are on `:root`; the stacked ad dock, nudges and toasts sit
  `var(--bn-space)` + a small gap up, and the body's bottom padding follows it. Hidden, it slides fully off-screen (transform only, CLS 0).
- **Measured** (local build, dock stacked): Pixel 7 412×915 nav + dock take 129px (14.1%); iPhone 15 393×852 with a 34px safe area
  143px (16.8%); iPhone SE 375×667 129px (19.3%); the old flush bar took about the same plus the full safe area.

## Ads below content, cross-site block off, shorter footer, who runs it (2026-11-19)

Owner, 2026-11-19 (core-update quality pass): "all the ads that can negatively impact our indexing let's remove and have
more strategically placed ads". The banner pair no longer opens any page: the `[region]` layout draws `LayoutInlineAds`
after the page, the region home under the in-stock shelf, product and set pages last, the landing page after the region's
ten (it sat under the hero from 2026-11-17). `FamilyCluster` is off (`CROSS_SITE_BLOCKS`); the one family link is the
footer's `/our-sites`. The footer's MTG Compare column is 9 links (was 15), Explore 8 (was 17, seasonal pages included)
and Guides the region's newest six. The about page says who runs it (Bill and George), how AI tools are used, and what
the group costs (about A$790 a month, our books, 30 days to 15 Nov 2026). Kept: the phone dock (after a scroll,
dismissible).


## 2026-11-19: The phone ad dock sits above the bottom nav instead of yielding to it (owner)

The owner, 2026-11-19: the eBay/TCGplayer strip right above the phone bottom nav, "I want it for all the sites, so people have like an
ad on their phone right there." Since the bottom nav arrived (18 Nov) the dock hid whenever the nav showed. It now stays up, stacked
just above the nav (`data-dock-stack`, the same geometry as the other sites: `translate` by `--bn-space`). Its own rules are unchanged:
after a scroll, never beside the product page's buy bar, labelled "Ad", ✕ for the visit, never Amazon, never for ad-free members.

## 2026-11-19 — Collector side: cards in My collection, rising and falling cards, a collector-first Premium page, Collection in the phone bar

Owner, 2026-11-19: now that the site has single cards, make it feel like a collector app (Collectr's kind, as a web app): the collection
done right, rising cards, Premium "very easy to get" with a trial and a page as attractive as RiftCompare's, freemium, never paywall the
cheapest price. And: "replace the menu with My Collection" on the bottom nav.

- **Cards in My collection.** Every card page has "I own this" below the buy rows (never above a price), with a finish picker (only
  finishes with a TCGplayer price). A card is a vault item `card:<tcgplayer id>:<finish>` with its set slug, valued in US$ at that
  finish's TCGplayer market price. /collection asks `/api/cards/prices/<set>` once per set it holds (the committed set file, CDN six
  hours); still no account, no database, nothing sent about the visitor. No eBay call anywhere (owner, 19 Nov: the eBay quota is for the
  most-demanded sealed products).
- **Members' collection history and CSV** (Dex's code, ported): the /premium page promised "a year of collection history" since 10 Nov
  and MTG's /collection didn't keep it. `recordDay` keeps `MEMBER_HISTORY_DAYS` for a member, with a chart and a spreadsheet export.
- **Rising and falling cards** (`/card-prices/movers`, new URL, no existing one moved). The import keeps one snapshot a day of every card
  worth US$1+ in `data/card-history/<day>.json` (~1.2 MB; OUTSIDE `data/cards` so no function bundles it; last 8 days kept, git keeps
  the rest) and writes `data/cards/movers.json`: one day and seven, finish by finish (a foil price appearing is not a rise), both prices
  US$2+. Free for everyone: it is public data, so gating it would be theatre. Noindex until both seven-day lists hold 20 cards.
- **Premium page**: collector-first, with only what ships (collection history and export, 200 alerts, watch list, no banners, one
  account), a Free and Premium table that shows every price, the collection and rising cards as free, and the trial up front.
- **Bottom nav**: Collection replaces Menu; the header keeps its menu button on phones, so nothing is lost.

**Measure (read 9 Dec):** `vault_add` on card pages per 1,000 card viewers, `premium_view` → `premium_trial_click` → `premium_checkout_open`.

## 2026-11-19: Search-engine-first audit after the November 2026 core update

Google's core-update guidance asks whether a page exists mainly to help people or mainly to catch a search, and names
content "spread across a large network of sites" and re-dating pages to look fresh as warning signs. What changed here:

- **Seasonal sale pages.** The same template put Boxing Day, January sales and Lunar New Year (and Valentine's Day where
  a site has it) pages on every Compare site, indexed all year, each listing the same deals as the Black Friday page.
  `saleIndexable` in `lib/sale-seasons.ts`: Lunar New Year and Valentine's Day pages are never indexed, Boxing Day and
  January sales only from three weeks before the homepage links them until a week after they end; out of season they are
  noindex, follow and out of the sitemap (`withoutOffSeasonSales`). The URLs stay live all year (URL freeze).

Black Friday and Cyber Monday pages are unchanged (in season). Judge the effect on 1 to 8 Dec against 3 to 9 Nov.

## 2026-11-19 — My collection needs an account; Sign in and Premium always visible

Owner, 19 Nov: "you can only use my collection if you are signed in and the login/signup button should be visible for all
sites", "premium should also be visible". `/collection` shows a sign-in card (benefits, then `/account?next=/collection`)
until this browser holds a RiftCompare account token; "I own this" / "Add to collection" send a signed-out visitor to sign in
first. The header carries the account link at every width ("Sign in" in words from 400px, the icon alone below so search keeps
its room) and a gold "Premium" pill from md for non-members; the phone menu opens with "Sign in / Sign up" and "Premium · 14
days free". `/account` signed in is an account hub (collection, alerts, movers, Premium trial, sign out). The check is
browser-only, so every page keeps one CDN copy; the collection itself still lives in the browser (`ce_vault_v1`).

## 2026-11-19 — Continue with Google and Discord on /account

Owner, 19 Nov: Google and Discord sign-in on all our sites, accounts for retention. `/account` has "Continue with Google" and
"Continue with Discord" (`OAuthButtons.tsx`): plain links to RiftCompare's `/api/sister-premium/oauth/<provider>`, which runs the
provider's sign-in through RiftCompare's existing apps and comes back to `/account/verify#c=<code>&n=<path>`, the emailed link's own
door. One account across our card sites, linked by the verified address. A site with its own Google client keeps Google's in-page
button instead. `/account/verify` now lands on the page the visitor was headed to (or the account hub), and a failed round trip
shows its reason on `/account`.

## 2026-11-19: Collection check-up test

The owner's AI subscription idea is aimed at collectors (decision card, 19 Nov): a weekly "Collection Advisor" note on a
member's own collection. Before anything is built, a two-week hand-written test runs on RiftCompare, MTG Compare, OP
Compare and DexCompare. Here, `/collection` shows a "Free collection check-up" form (`components/vault/CheckupOffer.tsx`)
once a visitor has 10+ items: their email, an optional question and a "save me the founder price (US$5.99 instead of
US$7.99), no charge" tick. It posts the list (name, quantity, market, today's value, value when added) to
`https://riftcompare.com/api/checkup`, which keeps the request privately and tells the team (RiftCompare's DECISIONS.md,
same date). This site stores nothing and calls no AI. Read 3 Dec 2026: go if 60+ requests across the sites and 25+
founder ticks; stop under 20.

## 2026-11-19: eBay's button is eBay blue again

Owner (2026-11-19): "our eBay clicks have still stagnated. We're nowhere near our all-time high … I really need to increase it."
Vercel buy clicks: eBay about 240 a day across the network before 12 Nov, about 170 since; 5-11 Nov vs 12-18 Nov DexCompare 706 to
489, RiftCompare 298 to 165, OP Compare 153 to 61. The fall starts on 12 Nov, when the calm palette made eBay's button ink;
TCGplayer, which kept its own blue button, rose (DexCompare 545 to 779, MTG Compare 160 to 363). So eBay's buttons wear eBay's own
blue again (#3665f3, white ink, fixed in both themes) on every site; nothing else about the rows changes (no outline, tint, order or
label), and the cheapest row keeps its mark. RiftCompare and OP Compare had started a 50/50 the same morning; it ended for
everyone. Read: eBay buy clicks per 100 visitors, the week after release vs 12-18 Nov.

## 2026-11-19: TCGplayer's market price on the price history chart, OP Compare's look (owner)

Owner: "I really really like opcompare's price history where you have the tcgplayer market price as well as the cheapest
price locally. Can we pls copy it across all our tcg websites?" The product page's chart (`PriceHistoryTwoLine.tsx`) now draws
the cheapest in-stock listing in the region (solid red, the existing daily history) against TCGplayer's market price (dashed
gold), with Now / Low / High / change, 7D / 30D / 90D / All tabs and a tooltip reading both lines. Either line draws alone
once it has MIN_DAYS of snapshots.

The TCGplayer line is new data, from the TCGplayer read the import already makes (no extra request): the importer writes
today's `marketPrice` per TCGplayer product id with the day's exchange rates to `data/public/tcg-market.json`, and the export
folds it into `data/public/tcg-history.json` (same change-point format and fold as `price-history.json`, one "US" series per
product slug, US cents). A product is joined to TCGplayer only by the id in its own TCGplayer offer's URL, never by title; a
market file over three days old is not folded in. It starts empty and fills from the next import.

**The one conversion.** Prices are never converted for display, except this line: outside the US it is TCGplayer's US price
at the file's rate, labelled "TCGplayer market (converted)" and said so under the chart. It is never a price row, a best
price, a deal, a sort, an alert, the feed or structured data (`lib/tcg-market.ts`, `tests/tcg-market.test.ts`).

**The quick view keeps its old chart until 3 Dec 2026**, when the quick view A/B test ends: nothing changes there during
it. The quick view route already sends `tcgHistory`, so the switch then is the component alone.

## One-tap price and restock alerts for anyone signed in (2026-11-19)

Boardroom, 2026-11-19: a one-tap restock and price-drop alert on sealed product pages, MTG Compare first, free for all (alerts stay
free). Signed in with any account (free or Premium), the product page's and quick view's alert button is "Alert me under <10% below
today's lowest in-stock price>": one tap saves it through the account's token (no email field; no confirmation when the account's
address is verified), with "Pick my price" beside it (`components/premium/PriceAlert.tsx`, `setPriceWatch`). The back-in-stock button
is one tap for free accounts too, not only members. Signed out, both are the ordinary forms, unchanged. Nothing saves or opens by
itself. The shared service already accepted a free account's token for price and restock alerts; Premium only raises the limit
from 25 to 200.

## 2026-11-19: Sign in is a filled button at every width, and the sign-in flow never names another site

Owner, 2026-11-19: "there should be a login or sign up button, very visible for new … or non-logged in users … I don't want them to
redirect. I don't want the [RiftCompare] logo to appear on any of the site signups."

- Signed out, the header's account link is a filled button in the site's own colour reading "Sign in" from 340px wide (the icon alone
  below that). Every header was measured at 360, 390, 430, 768, 1024, 1280, 1440 and 1536px: the button is on screen with no
  sideways scroll at each. Where the row was full, other items stepped aside (the Premium pill, a sections row or a sponsored link
  move to a wider breakpoint; the menu carries them), never Sign in.
- Copy on the sign-in, account, Premium, watches, alert and privacy pages says "our shared alert service" and "all our price
  comparison sites", never the name of the site that runs the shared account service.
- `next.config.js` rewrites `/account-service/alerts/(confirm|manage|unsubscribe)` and `/account-service/oauth/(google|discord)[/callback]`
  to the shared service, so alert emails and (once the owner registers the redirect addresses) Google and Discord sign-in keep the
  visitor on this site's own address. A rewrite is not a redirect: the address bar never changes.
## 2026-11-19 — eBay stand-out row, 50/50

The owner, the same evening eBay's blue came back: the colour change moved eBay clicks, so "we can do something even more than just a
color change … make it stand out even more". Every visitor keeps eBay's blue button; a new 50/50 (localStorage `ebay-pop`, arm on
`<html data-ebaypop>`, `ebay_pop` on buy_click) gives arm "pop" a bolder, larger eBay button with a soft blue halo and tints the list
row that holds an eBay button eBay blue with a blue edge. Shape and colour only: no new words, no new claim (eBay is called the cheapest
only when it is), no position change, no extra eBay API call, white on #0064d2 passes contrast. Run on Rift, Dex, MTG and OP. Read
3 Dec: eBay buy clicks per arm, total buy clicks per arm as the check; keep the winner and roll it out to the other card sites.

## 2026-11-19 — A tag lint that stops the build

From the 19 Nov boardroom review, on the four money sites: paid rows always there, and never untagged. The product page's
Marketplaces panel already draws eBay and TCGplayer in every region (a listing or price when there is one, else each one's tagged
search; TCGplayer steps aside only in the US when it is already the best-price button above). New: `scripts/tag-lint.ts` runs first in
`npm run build` (`src/lib/tag-lint.ts`, `tests/tag-lint.test.ts`). Every eBay builder in every region and placement must carry campaign
5339155912 and a customid, every TCGplayer link must go through Impact (/out/tcgplayer), an eBay listing without our campaign must be
refused by `listingHref`, and no component may hard-code a bare eBay or TCGplayer href. A failure stops the release: a paid link going
out untagged costs more than a late one.

## 2026-11-19: [urgent] needs eight hours too: a network ceiling of 57 builds a day

[urgent] in a commit subject used to skip the 12-hour gap altogether. On 17 and 18 Nov the network built production 94
and 137 times a day, almost all of them [urgent] (about eight builds per site per day), and Vercel reached $10.27 a day
against the $6 cap: every build rewrites the ISR cache and burns build CPU. `scripts/vercel-ignore-build.sh` now builds an
[urgent] commit only when production last built at least `URGENT_MIN_GAP_HOURS` (8) ago; a plain [deploy] still waits 12.
So one site builds at most three times a day, and the 19 production projects at most 57 a day (normally about 25).
Batch urgent changes into one release instead of one per merge. Pinned by `tests/deploy-gap.test.ts`. The same change
went to every Compare site's gate.

## Amazon API allowance: mostly ScentCompare, card sites at zero (owner, 2026-11-19)

Amazon's Creators API limit is per Associates account (one a country), shared by every site on it: 1 call a second and
8,640 a day for the first 30 days (the US until about 8 Dec 2026), then 1 a day per US$0.05 of shipped revenue the API
referred in 30 days. The owner: "be very frugal", no Amazon calls for card sites ("people aren't buying on Amazon"), and
half or more for ScentCompare, the best performer. Each site's daily calls (environment variables can only lower them):

| Site | searchItems a day (US / other) | getItems at build (US / other) |
|---|---|---|
| ScentCompare | 2,000 / 600 | 200 / 100 |
| KaeYoung | 600 / 300 | 100 / 60 |
| DexCompare | 300 | 30 |
| MTG Compare, WargameCompare | 100 | 20 |
| Compare Empire | 100 | 30 |
| CamCompare | 150 (AU only) | about 30 (AU only) |
| Rift, OP, YGO, Lorcana, Cyberpunk, Gundam (and kits), Bandai, SportsCardCompare, TCG Prices, Figure, Motor | 0 | 0 |

US total at most about 3,600 calls a day (ScentCompare about 61%, ScentCompare and KaeYoung together about 81%), against
8,640 until about 8 Dec 2026 and a revenue-based limit after it (1 a day per US$0.05 of API-referred shipped revenue).

Here the defaults are lowered to this table's numbers. Amazon clicks here were real before 13 Nov, so a small share stays.

## Commander deck twins: colours, "New Arrival", misspellings, Nauctis "Collector Edition" (2026-11-19)

A sweep of every Commander deck page with one or two offers found 26 store listings each holding a second, one-store page of
a deck other stores already list: Grand J Games writes each Star Trek deck's colour identity ("(Federation Fleet
Blue-Red-White)"), Miniature Market appends "(New Arrival)", sagaconcepts "(Single Pack)", and stores misspell "Kilngon",
"We Are The Borgs", "Terror Of The Abyss" and "The Ruinous Power". For Commander decks `signatureTokens` now drops a
hyphenated run of two or more colour words (never one: a deck may be named for a colour), those two notes, and folds the four
misspellings. Lazarus Games calls Nauctis's foil decks "Collector Edition"; Wizards and TCGplayer call them "Premium Edition"
(Lazarus's US$159.95-189.95 sits beside TCGplayer's US$189.85-219.77), so for Nauctis only "Collector Edition" reads as
Premium. Sets before Nauctis keep the "collector" marker for their Collector's Editions, so no other page moves. Measured on
the 19 Nov export: 26 offers rekey, every one onto an existing page of the same deck and edition; nothing else changes. The
one-store pages they leave are orphaned and 301 through `culled.json` after the next import.

## The Hot 100's share card is the chart itself, with photos (2026-11-20)

The owner's Rift Compare "rising cards" snapshot posts get about 2,000 Reddit views a day each, and he posts only a link and a
title: the link's thumbnail carries the post. Our Hot 100 card was text only (the week, the count, the #1 rise), so a Reddit
link post showed nothing a reader would stop for. `/og/hot-100/<region>` now draws the chart: the #1 riser large with its
photo, #2 to #6 beside it with their photos, each with its real 7-day rise, last week's and today's cheapest in-stock price
and its store count, all from `lib/hot100.ts` and the product files, the same rows the page lists.

The photos are TCGplayer's (asked at 200 px) and the stores' own Shopify files (asked at 300 px), fetched when the card is
drawn with a six-second timeout each, and kept only as PNG or JPEG (satori draws nothing else); a photo that fails is a plain
tile. Because it reads the product files the route is no longer prerendered: it is `force-dynamic` and kept by Vercel's CDN
for a day, like `/og/p` (one render per region a day). The page's og:image carries the week (`?w=<through>`), so a link
posted after a release is never shown last week's picture from a cache.

## 2026-11-20: A "Join the Discord" box with a reason, linking the family's one hub

The owner asked why the Discord had 9 members after five months: the only link anywhere went (from RiftCompare's menu) to
a server the owner does not run, with two empty channels and no reason to join. The family now has ONE hub, the owner's
server "TCG Deals & Restocks" (the sealed restock and price-drop feeds on top, a channel per game). This site links its
own never-expiring invite code, so the server's Invites list counts the members each site brings with no tracking of
ours. `DiscordCta` ("Restock and deal alerts, free on Discord") sits under the price table on the product page and
in the footer: never above a price, never a pop-up. `tests/discord-cta.test.ts`.

## 2026-11-20: Creator links tag their visitors' sales (paid creators)

The owner approved paid creators (2026-11-20): paid only per tracked buy click or code, A$300 a month in all, cut on day 21 unless
their visitors earned 1.5x. The ledger is on RiftCompare's earnings dashboard (`Specifxx/TCGEmpire` `lib/earnings/creator-deals.ts`).
Here: `lib/paid-visit.ts` (the same file as Rift's and Dex's) adds `cr` + six letters of a `utm_medium=creator` landing's
utm_campaign to every affiliate sub-id the visitor opens (EPN `customid`, and `/out/tcgplayer`'s `sharedid`, which the route passes
to Impact), mounted by `PaidVisitTagger` in the layout; and `lib/campaign.ts` keeps the tab's first-touch campaign for GA4's
`affiliate_click` / `outbound_store_click` as `campaign`, so a creator's buy clicks can be counted. Vercel's buy_click is unchanged.
`tests/paid-visit.test.ts`.


## 2026-11-20: The Hot 100 share card shows rises AND drops (owner)

A Reddit reply to a Hot 100 link post asked for "the biggest drops. I just want to rip and play"; the owner: every snapshot
thumbnail is half biggest rises, half biggest drops. `/og/hot-100/<region>` (`lib/og/hot100-card.tsx`) now draws the week's
three biggest rises beside its three biggest drops, each with its photo, change and two prices; the page lists up to 20 drops under
the chart ("Biggest drops this week"). `hotDrops` in `lib/hot100.ts` is the Hot 100's own rules mirrored (2+ stores in stock both
days, a fall of 1% or more and under the 50% misfiled-listing cap, the same seven days), from the same history; nothing new is read.
The og:image query gained `&v=2` so a cached rises-only picture is never served for the new one. No ▲/▼ glyphs on the card: the
bundled font lacks them. `tests/hot100.test.ts`.

## 2026-11-20: A Santa hat on the logo and lights under the header

**Owner, 2026-11-20:** "change the logo for all of our websites so that it's Christmas themed now. Put a Santa hat on top
of the logos … and add some decorations here and there, like some Christmas lights … and yeah, Santa Claus." The owner
asked for hats and lights by name, so they come back after the 2026-11-08 tone-down, kept to the header.

- The logo mark wears a Santa hat (class `xmas-cap` on its wrapper), a string of lights hangs under the sticky header
  (`xmas-garland`), and the home page's gift-guide line, where there is one, gets a small Santa. All of it is the
  `xmas-logo` block in `globals.css`, the same block on every Compare site (RiftCompare's DECISIONS has the history).
- CSS only: three inline SVG data URIs (~2.5 KB of stylesheet), no request, no script, no animation. Every piece is
  `position: absolute` and `pointer-events: none`: no layout shift, no tap caught, nothing in the server HTML changes
  but two class names, so titles, metadata and structured data are untouched. Favicons and share images are unchanged.
- Off switch: `CHRISTMAS_FESTIVE_LAYER` (`lib/season.ts`, the `data-festive` attribute on `<html>`); the Christmas window
  also ends it on 27 December by itself. Remove after New Year: delete the block and the two classes.

## The Hot 100 sells, not just ranks (2026-11-20)

Reddit link posts land on `/<region>/hot-100`, and those visitors almost never clicked buy (13–19 Nov: MTG's Hot 100 had 0
buy clickers in 732 visitors; Reddit visitors 2.9% on MTG and 0.7% on Rift, against 23% and 12% from Google; the
buy-clicks boardroom, move 2). The page now opens with "Shop the top risers", the week's top three as `ProductCard`s,
and every chart row (`StockRow` with `buy`) opens the quick view on a plain click and shows a Buy button beside its
cheapest price. The quick view itself is unchanged (the A/B runs to 3 Dec); the rows only link into it. Same data as
before (`cardsFor`), no new read, caching unchanged. Read on 27 Nov and 4 Dec as buy clickers among visitors with a
reddit.com referrer; the target is 8% or more.

Same day, after the Hot 100 post drew 2,812 visitors (2,584 from Reddit, 95% phones) and 2 buy clickers on the page before
the change above was live: the "Biggest drops this week" rows get the same `buy` (quick view + Buy). A drop is the week's
best buying signal, and it was the one list on the page with no way to a price but the product page. Same data, same quick view.
## 2026-11-20: Numbered "Emblem" cards are cards

The card coverage audit (TCG Singles DB's `coverage.yml`, owner 2026-11-20: every card, promos and special printings included)
found 22 cards TCGplayer lists that had no page here, all named "Emblem": the 19 Jurassic World Collection "(Borderless)
(Emblem)" foils (27-45, US$200 to US$1,300 market), Eventide's Leering Emblem (171), Future Sight's Emblem of the Warmind (112)
and Secret Lair's "Earth's Mightiest Emblem - Arcane Signet" (908). `cardsOfGroup` dropped every name with "emblem". A game
emblem is a token: rarity T, or a letter number such as E1. Only those are left out now; a card with a plain number stays.

## The Hot 100 buy prompt, 50/50 (2026-11-20)

The owner, the day a Hot 100 Reddit post brought 2,596 Reddit visitors to `/us/hot-100` (95% on phones) and the page had 2 buy
clickers: "we might need some pop up buy clicks ads to convert". `HotBuyNudge` (`lib/hot-nudge.ts`): a visit that LANDED on a Hot 100
page from reddit.com is split 50/50 (localStorage `hot-nudge`); the "on" arm sees one small card at the foot of the screen with the
week's #1 riser, its cheapest in-stock price, "Compare every store" (the quick view, unchanged) and one paid link, a TCGplayer search
(placement `tcgplayer-hot-nudge`). Never on load (8 s and a scroll past the first screen), never after a buy click or over a quick
view, once a visit and 3 times in 7 days, ✕ and Escape close it, gone after 30 s. No eBay or Amazon in a pop-up (owner rules).
Google visitors and crawlers never see it: the server HTML has nothing, so search and the light-ads group of the heavy-ads test
(MTG light, to 10 Dec) are untouched. Counted by ONE event `hot_nudge` {k: "<arm>:seen|shown|buy"}; buy_click is unchanged (3
properties). Read on 22 Nov and at the next Hot 100 post: visits with a buy click per seen visit, per arm; keep at p < 0.05.
Click metric: MTG /us/hot-100 Reddit buy clickers, 2 of 2,596 on 19-20 Nov; target 8%.
## 2026-11-20: A "keep up" strip on the Hot 100 (owned audience)

The Hot 100 is where Reddit posts land, and Reddit visitors rarely buy (about 2.3% click a buy button, against about 19% from
Google), and a Reddit visitor who does not buy is gone. Under the first buy cards, before the chart, the page now offers two ways
to come back: the week's biggest price drops by email (the existing weekly email on RiftCompare's shared alert service, kind
"weekly", double opt-in; this site keeps no address) and the Discord hub through this site's own invite code
(`components/KeepUpStrip.tsx`). Inline, never a pop-up, no heading, a fixed minimum height so nothing moves. It is not an A/B
test: it is on for everyone. Measured as `weekly_signup` with placement `hot-100` (an existing event, no new event name) and
the invite's uses in Discord. The email promises the week's drops, which is what the weekly email sends, not the Hot 100 chart
itself.
## 2026-11-20 — Black Friday pages: products furthest under their own 30-day price, with a buy button on every line

Code red plan (20 Nov), Cyber Week buy sprint: the season's pages lead with a list a shopper can act on. `lib/real-drops.ts`: a product
is listed only when its cheapest in-stock price today is 10% or more under the median of its OWN recorded daily prices over the
last 30 days (today left out), with 14+ recorded days, wrong-listing days (under half the median) left out, no claim when the
records swing more than 2x, no placeholder prices (9999.99), and a typical price of 20.00 or more. Each line carries the
cheapest store's buy button (its own link, `offerLink`) and a tagged eBay search, placement `bf-drops`. It replaces the
"Under their own 30-day typical price" list on the same pages (same idea, no buy button, fewer guards). Copy says "under its
30-day typical" and "lowest since <date>", never "was", "dropped" or "ever" (BANNED_COPY). Read 3 Dec: `bf-drops` buy clicks
28 Nov to 1 Dec against the 4 days before. The same file ships on Dex, Rift and OP.

## 2026-11-20 — "Pick one" Commander deck and Scene Box listings are vague; Italian Star Trek decks are foreign

The 20 Nov export had 33 store titles that each made a one-offer page: luckydice's Italian Star Trek decks ("Flotta della
Federazione", "Furia Klingon", "Noi Siamo i Borg", "Squadra di Sbarco"), "pick one" listings where the store chooses the deck or
box ("(Choose Your Style)", "(4 options)", "[Various]", "(Various Styles)", "(See Variants)", "(au choix)", "Pick Your Scene",
"Choose one", "Individual Commander Decks", "1pc", "Standard Edition", "(Assorted see instore for availability)"), and store
notes ("(New Arrival)" outside Commander decks, "(Delayed Availability)", "(DELAYED NO ETA)", "1pc"). `sealed-title.ts` now
reads the Italian names as foreign, drops the pick-one words for Commander decks and Scene Boxes (a title naming no deck is then
vague, one naming its deck keys onto it), and drops the notes everywhere. Replayed on every offer title: 25 refused, 8 join an
existing page (Beam Me Up Bundle, Star Trek Bundle, Prerelease Pack, both Scene Boxes, Marvel Beginner Box, Reality Fracture
Secret Lair Bundle), nothing else moves. Orphaned pages 301 via `culled.json`.

## 2026-11-19 — Black Friday strip on sealed pages

The owner's board (19 Nov): ride Black Friday on the pages we already have, no new URLs. Every product page with an in-stock
price shows one short card under the best price, through 1 Dec (`lib/bf-strip.ts`, `BlackFridayStrip.tsx`, labelled by
`saleStrip`: Black Friday, then Cyber Monday): the cheapest price today and where, that store's measured shipping (`shippingCell`,
only when measured), when that price was read, the pre-order date, and where today's price sits against the product's own
recorded history. The history cue needs 14 priced days in the last 90; it says "Lowest price in 90 days" only when the
recorded prices reach back 90 days, otherwise "Lowest price since <first day>"; a price that never moved says "Same price since <first day>" (no low claimed), and
above the low it gives the window's real low and its day. A day under half the window's median is a wrong listing and never the low; a window
whose prices (or today's against them) differ by more than 2x gets no cue at all. Never a
"was" price, "lowest ever", a countdown or a link; no new read, no eBay call; the quick view (its A/B runs to 3 Dec) and the
phone strip ad are untouched. Same strip on DexCompare, RiftCompare and OP Compare. Judge on buy clicks per product-page view,
24 Nov to 1 Dec against 10 to 17 Nov.

Amended 2026-11-21 (partner terms): TCGplayer's commission rises with a calendar month's sales, so Cyber Weekend sales through us
also lift the month's rate. The strip gains ONE link, on its own line under the facts: an "Ad"-labelled, tagged TCGplayer search
for the product ("See Black Friday prices on TCGplayer", placement `tcgplayer-bf-strip`). It claims no price and no deal, ranks
nothing, and never takes the cheapest badge; the rows below stay sorted by price. Counted in the 3 Dec Cyber Week read. When
TCGplayer's own Cyber Weekend landing page is available it replaces the search.


## 2026-11-21: A Cyber Weekend sign-up under the real drops (owned audience)

The Black Friday and Cyber Monday pages carry one sign-up directly under the real-drops block: the weekly drops email (KeepUpStrip,
placement `black-friday`, email only because the Discord box sits lower on the page) on the sister-alert sites, a free-account
prompt on the account sites. The weekly email has its own Black Friday (27 Nov) and Cyber Monday (30 Nov) editions on RiftCompare's
service (TCGEmpire DECISIONS, same day), so a sign-up before 26 Nov gets the Black Friday one. Inline, never a pop-up; real drops only.

## 2026-11-22: A giveaway, run by RiftCompare's points engine

**Decision.** `/giveaway` (static, prerendered) shows this site's prize (two Star Trek Play Boosters, under A$20 at Australian
stores), its points, the leaderboard and the official rules; the home pages carry `GiveawayHomeBanner` under the hero while it is
open, and the menus list it. The entry panel (`components/giveaway/`) sends the visitor's stored RiftCompare session
(`lib/premium-member.ts`) to `https://riftcompare.com/api/sister-giveaway`, and the board reads RiftCompare's CDN-held
`/api/giveaway/leaderboard?site=mtg`; the draw (a public drand number), the winner's email and claim form, and the address are all
RiftCompare's (TCGEmpire DECISIONS.md, 2026-11-22). This site still stores no address and holds no key. `lib/giveaway.ts` repeats
the prize and dates of RiftCompare's `mtg-star-trek-2026-12` entry and must change with it; a new round every two months.

**Why.** Owner, 2026-11-22: "make all of that ... for MTG Compare as well ... a less than $20 most recent booster pack ... a point
system ... every 2 months".

## 2026-11-22: Bot rules never untag a real person

The owner (22 Nov): "make sure that there are literally zero false negatives when you filter bots, and false positives are okay."
A buy link sent untagged to a real person is a lost sale; a bot sent tagged costs nothing we can see. `lib/bot-click.ts` had
untagged anything with no Accept-Language, no Sec-Fetch-Mode, or a Sec-Fetch-Site of "none" or "cross-site". Real people
send all of those: iOS before 16.4 and some in-app browsers send no Sec-Fetch-*, and a link opened from Discord, an email, a
pasted URL or a translate proxy is "none" or "cross-site". "yandex" and "baidu" also matched real browsers' UAs (YaBrowser
builds, baiduboxapp). Now `looksLikeBot` (the one thing that untags) is only an empty User-Agent or a self-named crawler or
script; the header checks moved to `suspectClick`, which at most leaves a click out of the server-side click log, never the tag.
The 10-14 Nov crawler with full browser headers will reach the networks tagged again: accepted by the owner's rule.

## 2026-11-22: One-store twins, fourth pass (starter kits, Scene Box spellings, [Prerelease] tags)

An audit of every product with one offer (163 on the 22 Nov export) found more store wordings that made a second page of a
product other stores list. `identify()` now reads: a "[Prerelease]" tag or a leading "Prerelease -" on a Commander deck or a
Collector Booster as the store's pre-order shelf (alohacardshop's four Star Trek decks and pack), a set's Starter Kit or Starter
Collection without its year ("Bloomburrow Starter Kit 2024"; a set-less kit keeps its year) and without "Learn to Play", "2
Ready-to-Play Decks", "2 Player" or "Single Pack" (so the 23-store "Foundations Learn to Play Beginner Box" page joins the
Foundations Beginner Box, both US$29.99), Scene Box spellings (Smuag, Treasure, Smaug™, Crack the Plate, "Lo Hobbit"), "Multi
Verse"/"Multiverses Reforged", "Tales from Middle Earth", a slash colour identity ("WHITE/BLUE/BLACK"), "Limit one per customer",
"[Special Deals]", "Universe Beyond", "Gatheing"/"Gatherigng", "Avater", "Starterset". It refuses consignment listings (a
second-hand sale), a pick-one "(2 Varieties)" Scene Box, and Italian ("Mondi Altrove", "Mazzi") and Croatian ("Kutija za
pocetnike") prints. Never "Karten": German stores list English packs as "(14 Karten) - Englisch". Replayed on every offer title of
the export: 83 offers change, 74 join an existing page, 9 are refused, no offer lands on a new key and no two different products
merge; 46 one- and two-store pages empty and 301 through culled.json. Left alone on purpose: "Reality Reforged" (not sure it is
Multiverse Reforged), "Take Home"/"At Home" prerelease kits (some add boosters), "ITA\ENG" starter kits.

## 2026-11-23: "Share this deal with your group chat" under the best price

A text button under the product page's best price (ported from DexCompare, `components/DropShare.tsx`, `dropText` in `lib/share-link.ts`) copies, or hands
the phone's share sheet, one line with the cheapest store's real price and name ("Pre-order: " when the set is not out yet) and our
page's canonical link tagged `utm_source=share&utm_medium=drop`. Shown only when the best price is a store row (never eBay). It is
a separate component so the share-for-a-deal A/B test on `ShareButton` is untouched; it sends `share { kind: "drop" }` and its
visits arrive as `share_visit` with medium `drop`.

**Why.** On 22 Nov Cardboard Hero took ten referral orders in 41 minutes for its Delta Reign wave-2 ETB pre-order (CA$89.99, the
cheapest in Canada here), but only about three came through a click we tracked: the store link had been pasted into a restock
chat. People share drops anyway; this makes the link they paste ours, so every store is compared and the clicks are counted.
Owner, 2026-11-23: "how can we capture these restock chats or posts so we can get even more clicks". Read `share` kind `drop`
and `share_visit` on 25 Nov and 30 Nov; remove it if fewer than 5 shares in a week and buy clicks on product pages fall.

## 2026-11-23: A real profile page, and sign-in slides inside the one-prompt-a-visit budget

**Decision.** `/account` signed in is now a profile (`components/account/ProfileHub.tsx`): who, Free or Premium, four tiles (the
collection's value today from this browser's list and `/prices.json`, the price alerts, the giveaway points, Premium), the
giveaway's check-in and invite link in place, a "get the most from your account" checklist, and the Premium card for a free
account. Signed out, `/account` puts the sign-in slides (`SignInSlides`, "panel") beside the form. The slides sell only the FREE
account, one true benefit each (the giveaway while open, alerts, the collection, one account for every card site): no price, no
Premium, nothing `copy-rules.ts` bans. The home page's one promo banner is the slides for a signed-out visitor (the giveaway is its
first slide) and the plain giveaway banner for everyone else, so the page still carries one. `SignInCorner` (new here; this site had no
corner card): a signed-out visitor is asked for a free account, never money; never on a visit's first page, after a scroll, closed
for 7 days, never on the account pages, on product pages only from 1024px. It is the visit's ONE self-opening prompt
(`lib/prompt-slot.ts`): it stands down when the rating card or the return nudge had the visit, and the
rating card stands down after it. It never shows on a page that already carries the slides (the home banner).
Every sign-in prompt links `/account?src=<surface>`; the sign-in sends it on, and RiftCompare stamps a new account
`sister:mtg:<surface>` (TCGEmpire `sisterSignupSource`). Events: `signin_prompt` {surface, step}, `signin_prompt_click`,
`signin_complete` {src, method}, `profile_view`.

**Why.** Owner, 2026-11-22: "Can we significantly uplift the profile pages and the sign in and login incentive ... especially
dexcompare and mtgcompare". In the week to 22 Nov, 118 of 125 new reachable people were RiftCompare accounts and Dex and MTG, with most of the Google traffic, added 6. Owner, 2026-11-23: "keep user experience high and not flooding them with ads and
information" (ops/product-ux/page-budget.md): hence one prompt a visit and nothing on the first page.

## 2026-11-23: Commander decks and Secret Lair drops can reach the home "Most popular" tab (merch)

**What.** The region home's "Most popular" pool (`src/app/[region]/page.tsx`) was in-stock boxes, ETB/collector boxes and packs only.
`homeRails` now also returns the eight best-ranked in-stock Commander decks and Secret Lair drops (Secret Lair reads a 400-row window,
it has ~770 products), and they join the pool on demand (`lib/home-rank.ts`), at most three of the eight so the boxes keep the rest.
No new tab, section or URL; quick view and price rows untouched.

**Why.** The 23 Nov demand feed: 8 of the top 20 US product pages in 7 days were Commander decks or Secret Lair drops (Star Trek
Borg deck 95 views, Klingon Fury 78, Landing Party 74, Federation Fleet 73; Secret Lair Masters of the Universe 111, Hulk SMASH 58),
and none could reach the tab. Read 30 Nov: buy clicks per home visitor on MTG against 16-22 Nov.

## 2026-11-23: One-store twins, fifth pass (take-home Prerelease kits, Scene Box contents, "Villians")

The rest of the 22 Nov audit list. `identify()` now reads a Prerelease Pack sold outside the event as the set's Prerelease Pack:
"Take Home Prerelease Kit", "Prerelease Pack Take Home", "At-Home Prerelease Kit", "Prerelease at Home Pack Kit (No Additional
Packs)" and cardknights' German "6 Play-Booster & exklusive Foil-Promokarte" (the pack's own contents). Their prices sit inside the
set pack's own range in the same market (Aetherdrift take-home C$34-45 against the pack's C$25-50; TMNT C$40-48 against C$38-70).
A kit the store added boosters to ("Includes TWO Additional Star Trek Play Boosters") is the store's bundle and is refused
("multiple"). A faction pack keeps its faction. Scene Boxes: "(incl. 3 play boosters)" is what the box holds, not which one;
"Villians Unleashed" (8 stores) and Marvel Super Heroes' "Villains United" (2 stores; the set has one villains box, beside Heroes
United) are the Villains Unleashed box; "Treasure's Of Smaug" is Treasures of Smaug. Replayed on every offer title of the 23 Nov
export: 26 offers change, 25 join an existing page, 1 is refused, no offer lands on a new key and no two different products merge.
Left alone on purpose: the Reality Fracture "Foundations (Starter) Commander Deck" listings, which stores file both as Commander
Decks (77 offers under Foundations) and as Starter Commander Decks, under two sets; that needs TCGplayer's own naming first. Also the
two-box Scene Box sets ("Divergent Timeline / Enterprise-Q", "Coppia (2 Scene Box)") and "Star Trek- Scene Box Limit 2 PP".


## Black Friday page: one deal list, deals above the fold (owner's review, 2026-11-24)

The owner reviewed DexCompare's /us/black-friday and asked for it "urgently" on every site, ported here from DexCompare: deals above the fold, one list with a toggle, a discount badge on
every row, filters and sort, sticky section chips, per-row freshness, delivered price, a sparkline, plain labels, footnotes as info
tips, one affiliate disclosure, aligned rows, a primary store button with eBay as a text link, bigger thumbnails, one slim alerts bar,
phone rows with 44px targets, and click and scroll tracking per section.

- The two lists ("furthest under their own 30-day price", "furthest under the median") are ONE list (`lib/sale-deals.ts`,
  `lib/sale-deals-data.ts`, `components/SaleDeals.tsx`). Each row carries one offer, the cheapest a shopper can order now, and both
  discounts are measured against that same price; the toggle ("Biggest price drops" / "Under other stores today") picks the basis
  that badges and ranks. The badge is the % under; the struck price is that basis's reference (30-day typical or store median),
  labelled for screen readers, never "was".
- "Price drops" joins HISTORY_PHRASES (owner's label): allowed only on pages built from the recorded history, like this list.
- A row read more than 12 hours ago says so in amber. Shipping is the store's measured checkout (`shippingCell`), shown as
  "≈ $X delivered", else "Shipping at checkout".
- Clicks: the list keeps `bf-drops` (the 3 Dec read); the price watch rows are now `bf-moves`, `bf-dearest`, `bf-older`,
  `bf-graded`. `bf_section` counts each section's first view (scroll depth), `bf_filter` each filter used.
- The email box and the Discord box are one slim bar after the fifth row (email, Discord, Telegram).
- MTG Compare lists English product only, so the language filter hides itself when no row is Japanese.

## 2026-11-24 — The owner's UX review (DexCompare, 2026-11-23), ported

The owner reviewed DexCompare and asked for the same everywhere ("these requirements are site-wide"). Ported from
`Specifxx/CompareEmpire` #351, #352 and #353 (apps/dexcompare-sealed, DECISIONS.md "Owner's UX review" P0, P1 and P2):

- **Listings sort and filter** (P0 3, 4): eight or more products get the sort bar (price, price per pack, % under median, newest)
  and set, era and price-band filters (`GridControls.tsx`, `lib/grid-sort.ts`), one continuous order, no feed tiles in the grid,
  the eBay strip under it. No language filter: MTG Compare lists English product only.
- **Typo-tolerant search** (P0 5): one or two edits by word length (`suggestQuery`), "Showing results for", the most stocked
  products instead of a dead end. `search_zero` / `search_fixed` go to GA4 only (`gaEvent`), never Vercel's billed events.
- **Nothing opens while typing** (P0 1, `lib/visitor-busy.ts`); the sale strip has a close button for 7 days (P0 6).
- **P1**: delivered price by default (`ship-mode.ts`); the stores first and the marketplaces (eBay, TCGplayer, Amazon) in a
  labelled block under them on the product page; "Shortlist" for the cart; price history beside the best price and sticky
  Prices / History / Facts / FAQ links; "N% under median" labelled badges with the definition on hover; one-line deals lede;
  a failed image retried once, then the site mark; store thumbs votes hidden on phones.
- **P2**: Deals menu of five entries (one starred sale page; pre-orders and the release calendar in the Sets menu's "Coming
  soon"), a filter box on the sets index, an empty shortlist that offers today's deals, reduced motion for every animation.

## 2026-11-24 — Impression events sampled 1 in 10 visitors

The coordinator's Vercel cost check: since 19 Nov MTG Compare's Web Analytics events went from about $0.05 to $0.31 a day, mostly
per-view "seen"/"shown" events (hot_nudge, ebay_pop, ab_seen, nudge_eligible, nudge_shown). `lib/track.ts` now sends them for
one visitor in ten only (sticky in localStorage `mtg-imp-sample`), each with `w: 10`; clicks, sign-ups and buy clicks are never
sampled. Per visitor, so each A/B arm's impressions and clicks come from the same people: the 3 December reads compare arms as
before, and an absolute count (seen, shown) is the sum of `w`, or the event count × 10.

## 2026-11-24: six regional guide copies noindex (Job D, the page scorecard)

The coordinator's page scorecard of 2026-11-23 (`/strategy/page-scorecard-2026-11-23.json`: 28 settled days of Search Console to
20 Nov, visits to 23 Nov) put these guide copies in MTG Compare's bottom 20%, each past Google's page 3 with no click and no visit:
`/uk/guides/mtg-booster-box-prices` (149 impressions, position 46), `/uk/guides/mtg-bundle-prices` (102, 46),
`/ca/guides/is-a-collector-booster-box-worth-it` (82, 32), `/au/guides/is-a-collector-booster-box-worth-it` (60, 33),
`/uk/guides/magic-sealed-products-explained` (52, 39) and `/uk/guides/secret-lair-drops-explained` (24, 45). Seven near-identical
copies of one guide split what little signal a new site has; the US copy is the one to rank (US-first, 22 Nov). They are now
`noindex`, out of the sitemap and out of every copy's hreflang (`GUIDE_NOINDEX_IN`, `guideCopyIndexable` in
`src/content/guides/index.ts`), and stay live, linked and in the region's guide index for visitors. The UK copies that rank on
page 1 or 2 (collector-booster-box-prices at 8, how-to-avoid-resealed at 12, how-to-preorder at 16) are untouched. Take a copy off
the list once its region has outside links or the US copy ranks on page 1. Pinned by `tests/sitemap.test.ts`.

## 2026-11-25 — Fiverr usability review, ported from TCG Prices

A paid tester's think-aloud on TCG Prices (tcgcompare DECISIONS.md, 2026-11-25) asked whether we compare every store or only the
ones that pay us. Under the price table the product page now says "Every store we track is listed, whether it pays us or not, in
price order" with a link to /methodology, and the group-chat share button reads "Share deal" (its full wording stays as the
button's accessible name): the tester found the page's buttons too wordy. Cart and watch wording wait for their A/B verdicts.

## 2026-11-26: The header's string of Christmas lights is removed (owner)

Owner, 2026-11-26: "I don't really like the Christmas lights on the very top." The string of lights hanging under the header
(2026-11-20) is removed on every Compare site: the `.xmas-garland::after` rule is gone from the `xmas-logo` block in `globals.css`
and the class is off the header. The Santa hat on the logo stays, and nothing else of the Christmas layer changes.
## 2026-11-25: A TCGplayer column in the empty right side of a wide window (owner)

The owner, 2026-11-25, on a desktop: "Why are the display ads at the very bottom of the site? … there's so much space on the left and the
right side of the website." (YGO Compare #267, DexCompare #367.) MTG Compare is a LIGHT site (the ad-intensity test's control, read
10 Dec), so it takes one column, not two: `components/GutterAds.tsx` with `sides="right"`, from 1440px wide, the newest sets'
TCGplayer products in the right-hand gutter. The region home already places its banner pair under the in-stock shelf, and product
and set pages under their own content, so no banner moves here.

The column is sized to the gutter beside the page's 1152px content (about 110px at 1440, 180px at most) and stays 14px clear of it
and of the window; it sits absolutely inside `<main>` with a sticky card, so it starts under the header line, ends where the content
ends and never takes width from the page. Browser only (CLS 0, no SEO change), labelled Ad, rel sponsored under `gutter-tcg`, never
Amazon, never for ad-free members or in the app. Its tiles start after the banner's six. This reverses "never a rail" (2026-11-13) on
the owner's word. Read: gutter clicks per 100 desktop visitors; if desktop store buy clicks per visitor fall 10%, it goes. For the
10 Dec heavy/light read, compare MTG's desktop before and after this release separately.


## 2026-11-25: Best Basket on MTG Compare, the plan for Premium members

The owner (2026-11-25): Best Basket "on all the sites as premium", after users asked for it. `/<region>/best-basket` takes the
shortlist's products (one line per product page in that region) and splits them across stores for the lowest total with
shipping, with RiftCompare's solver ported as is (the same files as DexCompare's, CompareEmpire #369) (`lib/basket-optimize.ts`; types in `lib/postage.ts`).

- **Rows:** in stock, read by the import in the last 48 hours, never a pre-order (an unreleased set, or "pre-order" in the
  title or link), never TCGplayer, eBay or Amazon. These are Rift's rules after the Sprite Fountain report (TCGEmpire #653).
- **Shipping:** each store's measured figure (`src/data/shipping-rates.json`) for that subtotal, at the dearest address, shown
  as "up to" when addresses differ or the order holds more than one item (we measure single-item carts). A store we never
  measured is left out and counted, never priced at zero.
- **Free vs Premium:** everyone gets the delivered total and the saving. The store-by-store plan (buy links, each store's
  shipping, one checkout per store, the one-store order) is returned by `/api/basket/<region>` only when RiftCompare's
  sister-premium status says the token is Premium right now. It is withheld in the response, not hidden with CSS. The cheapest
  price of every product stays free on its page.
- **Links:** each line's link is the row's own `offerLink` under the placement `best-basket`. A Shopify cart permalink carries
  the line's quantity, and a store whose lines are all permalinks gets one checkout link (`checkoutUrl`).
- **Placement:** the only entry is a link on `/cart` once the list holds two or more products from one region. There is no
  pop-up, and the page is noindex.

## 2026-11-26: the phone's home pages, tidied (one path: the headline, the search, one row of ways in, the products)

**Owner, 2026-11-26:** "we should still tidy up the landing page for our sites a little bit, because I think there's just too
much going on, especially for mobile phone."

**Measured at 390px before:** the region home (`/us`) was 7,286px tall and its first product began at about 1,470px, on the
second screen. Above it: the sale strip, the breadcrumb, the pre-order pill, the headline, two lines of sub-text, the search,
seven region chips in two rows, six tiles in three rows, two lines of counts, the giveaway card, the card-prices line, the
shelf's title, tabs and note. The landing page (`/`) was 4,451px and its first product began at about 1,190px.

**Now, below 640px only:** the headline, the search, the six ways in as ONE sideways row of chips, then the products; the
giveaway and the card-prices line sit under the products by `order`. `/us` is 6,828px and its first product begins at about
685px; `/` is 4,189px and its first product at about 600px: both on the first screen. Hidden on a phone: the sub-line, the
line of counts, the shelf's one-line note, and on a region home the hero's region row (the header's flag chooser is on the
same screen and the footer lists every region). On the landing page, where a region is chosen, the region row stays as one
sideways row instead of two (owner, 2026-11-02: the switcher prominent in the hero, with flags).

**Deliberately not done (this is a top earner):** no product, price, stock line or buy link is hidden. The shelf keeps its
eight products and the landing page its ten rows (the sister sites show six), the four latest sets stay, the pre-order pill
stays (it is a way to a set's stores, not a second promo; the Christmas line already waits for the sale strip). If the page
should be shorter still, the shelf's seventh and eighth product are the next 350px.

**Unchanged:** the HTML is the same at every width, so a crawler, find-in-page and a desktop see every block; no URL, title,
heading or JSON-LD changes; from 640px up the pages are pixel-identical (compared at 700px and 1280px). No ad moves: the
banner pair is still the first block after the products, the giveaway and the card-prices line, as it was. On the region home
the giveaway's markup moved inside the page's one column (`home-flow`) so a phone can reorder it; it draws the same on a
desktop. CSS only, in one block of `globals.css` ("The phone's home page, tidied"), placed before the eBay stand-out block
because `tests/ebay-pop.test.ts` reads everything after that heading. The hooks are `home-flow`, `home-give`, `home-new`,
`home-shelf`, `hero-regions` (landing) and `hero-markets` (region home). Reverts by deleting the block.

**Read:** phone bounce (non-Reddit) and store buy clickers per 100 phone visitors on `/` and the region homes, the week after
release against the week before. If phone region switches from the hero were doing work (GA `region_select`, placement
`hero`), the region row comes back as one row on the region homes too.

## 2026-11-26 — EU store sweep: 39 eurozone shops for Magic sealed

Owner, 2026-11-26: "we need a much bigger European scene … we need all those stores in". The candidates were every
eurozone shop the sister sites' registries list (and the Riftbound retailer directory) that this site did not list.
`scripts/probe-stores.ts --in research/eu-candidates-2026-11-26.json --write` (`probe-stores-eu.yml`, run on a GitHub
runner because the container cannot reach store hosts) kept the ones with 3+ sealed Magic products in EUR. nerdbank.de
was left out: same stock as spielewelt.de (one stock, two domains counts once). No existing store changed. Prices stay
in EUR, never converted.

## After a buy click, one price alert offer (2026-11-26, COO: compounding plan move 3)

Someone who clicks through to a store and comes back to this tab has not necessarily bought. `AfterBuyAlert` (product page only)
asks once: "Not buying today? We can email you if it gets cheaper", with the ordinary price alert (one tap when signed in). It
keeps the page budget: it shows only after the visitor's own buy click (OutboundLink dispatches `buyclick`) and only once they
are back on this tab, never on load; it is the visit's one prompt (`claimPromptSlot`); ✕ silences it for 7 days and a created
alert for 30; it is never a modal: an inline card under the price table on phones, a corner card from 1024px. Products with no
price today get none. Counted as `after_buy_alert` {k: shown|created|close}; the number is alerts created per 100 buy clickers on
product pages, reported in Owned Audience's Monday self-review. `tests/after-buy-alert.test.ts`.

## 2026-11-26 — The old rarities post goes to the rarity guide; the pack-count guide names its products

**Why (Search Recovery, Dex and MTG half-share to 21 Dec):** Search Console, 90 days to 23 Nov. The old singles site's
`/guides/magic-card-rarities-explained` still ranked 7.2 for "how to identify rare magic the gathering cards" (176
impressions, 21 a day by the last week, 0 clicks), but it 308'd to the blog index. The 20 Nov guide
`/us/guides/how-to-identify-rare-magic-cards` answers that query. "how many packs in a collector booster box" and "how
many packs in a mtg booster box" sat at about 9.5 with 0 clicks under the title "How many packs are in each Magic sealed
product?".

**Now:** `/guides/` and `/blog/magic-card-rarities-explained` 308 to the rarity guide (`REHOMED_POSTS` in
`src/lib/blog/index.ts`, pinned in `tests/guides.test.ts`). The pack-count guide is titled "How many packs in a Magic
booster box, Collector box or Bundle?". No URL is removed.

**Read:** clicks on the rarity guide and the pack-count guide, 7 to 13 Dec against 16 to 22 Nov.

## 2026-11-26 — Box worth: published odds only

**Why (owner, OzBargain report move 2):** "Is a box worth opening?" is a question buyers search before they buy a box, and
the honest answer needs two things we already hold: Wizards' own pull rates and TCGplayer's card prices.

**Now:** `/<region>/box-value` ranks every box we can value; `/<region>/box-value/<set>` gives one set's Play and Collector
Booster Box (`#collector` picks the second, so the page never reads the URL's query and stays one CDN copy).
- **Only published odds.** Every percentage is copied from the set's "Collecting <set>" article on magic.wizards.com
  (`src/content/box-odds/<code>.ts`, source URL and read date on each). A "less than 1%" line counts as zero, so the
  average is a floor and says so. A slot whose cards Wizards names but prints no per-card odds for (commons, most
  uncommons) treats each card in the pool as equally likely. A line we cannot single out in TCGplayer's list (Special
  Guests, Scene Box rares, some basics) has `pick: null`, counts as zero and is listed in the page's fine print. Nothing is
  guessed: a set without its article is not on the page.
- **The maths** (`src/lib/box-ev/model.ts`, pure, shared by server and browser): the average is the sum over slots of count
  × each line's chance × the mean market price of that line's priced cards. Cards under a floor the visitor picks ($0, $1,
  $2, $5; $1 by default) count as nothing, because bulk does not sell at market. 2,000 boxes are opened one card at a time
  with a fixed seed, so the server's HTML and the browser draw the same chart.
- **The verdict** is against the cheapest in-stock US box (US$, the currency the card prices are in). Other regions show
  their own cheapest box in their own currency beside it, never converted, and no verdict against it.
- **Tests** (`tests/box-ev.test.ts`): the maths on a toy set, and for every odds file that each slot sums to 100 within
  Wizards' rounding, that every line finds cards in the numbers Wizards prints, and that the lines are mostly priced.
- Indexed in us/au/uk/ca like other detail pages, in the sitemap there. Entry points are plain links (the set page's card,
  the box product page's "Is this box worth opening?" chip); no prompt.

First sets: Edge of Eternities, Lorwyn Eclipsed, Star Trek. More follow as their treatments are mapped to collector numbers.

## 2026-11-26 — Collector pulse under the price table

The owner (26 Nov) wants a community that talks about us. Move 1 of the community plan: one inline question under the
product page's price table, "what are you doing with this today?" (Buying, Holding, Skipping), stored by RiftCompare's
`/api/sentiment` (no sign-in, no address kept; RiftCompare DECISIONS.md "Collector pulse"). The split shows from 10
answers, and the weekly market posts quote it ("62% of collectors are holding Foundations boxes"), data nobody else has.
It never orders a price, never sits by a buy button or in the quick view. One question a visit: until ToolInterest's
test is read (4 Dec) the pulse shows only to visitors who already answered that one; from 5 Dec to everyone
(`components/CollectorPulse.tsx`). If RiftCompare is unreachable nothing is drawn. Read 9 Dec with the growth tests:
keep if 2%+ of product viewers answer.

## 2026-11-26 — A new set's pre-orders go live the day they open

The owner (26 Nov): "make sure new Magic sets and pre-orders go live on MTG Compare the day pre-orders open, with real prices from
the first store that lists them, starting with the newest sets." Set discovery (2026-11-03) already files Scryfall's announced sets
before every import, and Nauctis (498 offers) and Darkhold Destiny (459) were listed weeks ahead. Three gaps remained:

- **Shortened titles.** A discovered set matched only on its whole name, so "MTG Nauctis Play Booster Box (Pre-Order)" and
  "Darkhold Destiny Collector Booster Box" were refused as naming no set. Discovery now keeps the parts of a two-part name as
  `shortNames` ("Nauctis", "The Sunken Realm", "Darkhold Destiny"), matched like the name itself. Refuse rather than guess: a part
  is kept only with five letters or more, not only generic words, and when no other Magic set's name in Scryfall's whole list (or
  any hand-written set) contains it or is contained by it. "Marvel" (inside Marvel Super Heroes) and "Tarkir" (inside Khans of
  Tarkir, still sold) are refused. Hand-written sets keep their hand-written aliases.
- **Pre-orders for a set we do not know.** Every import now collects the titles it refused as naming no set that say they are a
  pre-order (`PREORDER_WORDS`, in the languages our stores write), writes them to `data/sets/unknown-preorders.json` (full runs
  only) and lists them in the job summary. The next discovery reads them: a set due between 180 and 365 days out is taken when two
  stores already sell its pre-orders. They never become products themselves.
- **Half a day's wait.** Only the evening import releases; a set whose first pre-order the morning run read waited up to a day.
  `scripts/new-set-release.ts` compares the export with main: an upcoming set (out today or later) with no offer before and one
  now makes the morning run's data commit a release too. The 12-hour build gate is unchanged and still decides; inside it the
  commit rides the next release. This happens a handful of times a year, and on that day the evening release may fall inside the
  gate and ride the next morning's (no extra builds; one set of prices a few hours later).
## 2026-11-26: The giveaway strip on the home and product pages

The owner asked to surface the Star Trek giveaway (closes 14 Dec) and the daily check-in on the home page and product pages, with
a clear referral invite link and no display ads. `components/giveaway/GiveawayStrip.tsx` is one inline card, never a pop-up or a
second prompt. While the giveaway is open it is the home page's one promo banner, for visitors signed in or out, and the sign-in
slides return when it closes; the old `GiveawayHomeBanner` is gone. On the product page it sits under the price table, after the
collector pulse, and draws nothing once the giveaway closes. Signed out, it shows the rules' own numbers from `lib/giveaway.ts`
(sign in 50 = entry 10 + free bonus 40, check-in +5, each friend +25), a sign-in button and "Get your invite link" (sign in, then
`/giveaway#invite`). Signed in, it shows the account's points, the check-in button, the free bonus if unclaimed, and the invite link
with Copy, through the same `giveawayCall` as `/giveaway`. It reads RiftCompare at most once every 10 minutes per tab
(sessionStorage), so browsing product pages costs no call per page. The rules are unchanged. `tests/giveaway-strip.test.ts`.

## 2026-11-26 — No pre-order page in a market no store prices the set in

The owner (26 Nov): "Do not publish a set page with no prices." The set page already 404s with no listed product, but the automatic
pre-order page (2026-11-02) and every link to it (menus, the home pill and banner, the release calendar, the set and product pages,
the sitemap, hreflang) appeared for every upcoming set in every region, so a set Scryfall announced showed "No store we track lists it
yet" until a store did, and Darkhold Destiny's Singapore page had no price at all. Now the export writes `data/sets/priced.json` (set
code → the markets where at least one STORE prices it; TCGplayer is a marketplace and does not count) beside the snapshot, and
`lib/priced-sets.ts` `setPricedIn` gates the page (a 404 until then, never a redirect: the URL comes back once priced) and every link.
A set therefore goes live in a market on the first release after the first store there opens pre-orders, with that store's price.

## 2026-11-26 — Member rewards on the account page

Owner (26 Nov): "we really, really need a loyalty system ... on all of our Empire websites", one that never runs at a loss. The
shared account service keeps one points balance (RiftCompare `lib/loyalty.ts`, `/api/loyalty`, DECISIONS there, "Compounding daily
streaks, and member rewards"); this site draws it in its own name on the account page (`components/account/MemberRewards.tsx`),
posting the member's token as every other account call does. A daily check-in is 1 point on day 1 of a streak, one more each day in
a row, up to 10 a day; points buy 7 days of Premium (300 points, once a month, never for paying subscribers). It loads after render,
opens nothing by itself and shows on no other page (one prompt a visit at most). Points have no cash value and never change giveaway
entries.

## 2026-11-27: The Empire design system takes the generated-template effects off

A visitor wrote to Compare Empire asking us to "hire a graphic designer so it wasn't giving claudeslop", and the owner asked for
a design agent to lift every site. The `empire-ds` block at the end of `globals.css` (the same block on TCG Prices, Dex and MTG;
rules and the list of tells in the project's `design-system/README.md`) takes off the gradient words and wordmark, the hero's
glows, glass and the pill above the headline, the ring round the search and the gradient button, and sets a price guide's type
and rules instead: the brand colour solid, a left-aligned masthead hero from 640px (centred on phones), a hairline between
sections, 10px radius on cards, inputs and buttons and 6px on badges. CSS only: no markup, words, order, URL or heading changes.
`tests/ebay-pop.test.ts` now reads the A/B block up to the design block, not to the end of the file.

## 2026-11-27 — Black Friday mode for one day (owner)

Owner, 27 Nov: "for one day, have the site turn into Black Friday mode … advertising way more about products and links". For
Black Friday in every time zone (00:00 UTC 27 Nov to 10:00 UTC 28 Nov, `lib/bf-mode.ts`) the promo line under the header becomes
one bold Black Friday bar: the region's Black Friday deals page, and a labelled TCGplayer sale link (`tcgplayer-bf-mode`). Same
place as the line, in the server HTML, never a pop-up, fixed or floating; ✕ hides it for the visit. The browser re-reads the
clock, so a cached page reverts on time with no build; the files can go after Cyber Monday.

## 2026-11-27 — Empire design language v2, "Ledger"

Bill (2026-11-27): rework the sites so they look state of the art and expert-designed, not vibe-coded. v1 (empire-ds) took
the template tells off; v2 (`empire-v2`, last in `globals.css`; the project's design-system/README.md) gives the look a point
of view, a price ledger: Geist for words and Geist Mono for the big prices (bundled, replacing Google-served Inter and Bricolage;
the Bricolage TTFs stay for share images), near-black neutral greys in dark and warm paper in light with MTG amethyst kept as the one
accent, product photos on one paper plate inside a bordered card, mono uppercase table heads, and nothing that blurs or
rises in on scroll. The offer table's buttons, order and the eBay A/B arms are untouched (A/B reads frozen to 2 Dec). CSS,
fonts and the shell test's font names only: no word, order, URL, heading or ranking changed.

## 2026-11-27 — Penny, the mascot who suggests a first search

Owner, 27 Nov: "cute little things that are smiling, welcoming, inviting … a little mascot saying, hey, search this term
here … people really like being told what to do". Penny, a smiling ginger cat who waves (our own flat SVG, no game or
character art), sits under the home page's search with "New here? Search your first item. Try one of these:" and three
example searches for this game. A tap types the example into the search box and runs it (a plain GET form is sent).
`components/MascotGuide.tsx` is the same file on every card site; only the examples differ.

- Inline in the hero, server-rendered, no layout shift. Never a pop-up, an overlay or a second prompt (one prompt per visit).
- One short wave on load and on hover, none under reduced motion. Neutral bubble that reads on dark and light.
- The h1, title, meta, URLs and order of the page are unchanged; the hero gains one line of text and three buttons.

Released at 11:35 UTC on 27 Nov, once the 8-hour gate opened (the first [deploy] [urgent] merge came within 8 hours of the 03:30 data build).

## 2026-11-27 — Black Friday mode runs to the end of TCGplayer's sale (owner)

The owner asked the same day for "a lot more effort this weekend into Black Friday and Cyber Monday … capture this
opportunity with TCG Player", so the bar (`lib/bf-mode.ts`, `BfModeBar`) no longer stops at 10:00 UTC on 28 Nov: it runs
until 04:00 UTC on 1 Dec, when TCGplayer's sale ends (11PM 30 Nov New York). Its label follows the weekend (Black Friday,
Cyber Weekend from 28 Nov 10:00 UTC, Cyber Monday from 30 Nov 05:00 UTC), and on Cyber Monday it links the Cyber Monday page.
Same place, same ✕, no pop-up; it still switches itself off with no build. Delete the files after the sale.

## 2026-11-27 — "Sale: 10% store credit" on the TCGplayer row while its sale runs (owner)

The first hourly read of Black Friday (27 Nov, 00:00 to 12:00 UTC) had buy clickers up 48% across the card sites, but TCGplayer
was only 9 to 20% of them, and the owner asked to "capture this opportunity with TCG Player". So TCGplayer's own row in every
product price table carries a small chip saying what its sale is (`TcgSaleChip`, 9AM 27 Nov to 11PM 30 Nov New York time,
`lib/bf-mode.ts`). It is drawn only in the browser after the clock is read, so cached HTML never shows it outside the sale. It
ranks nothing and marks no row the cheapest. Delete it with the bar after the sale.

## 2026-11-27 — UK and NZ release calendars and the Star Trek Commander post are noindex (page scorecard, Job D)

The 2026-11-23 page scorecard (28 days of Search Console to 20 Nov) put /uk/releases (position 58, 42 impressions) and
/nz/releases (position 51, 83 impressions) past Google's page 3 with no clicks and no visits, and the same for
/blog/magic-star-trek-commander-decks (position 35). Seven near-identical calendars split the signal the US copy can rank on, and
the Star Trek set hub and deck pages answer the post's query with live prices. They stay live for visitors, but are noindex, out of
the sitemap and (the calendars) out of every copy's hreflang: `RELEASES_NOINDEX_IN` in `lib/index-tiers.ts`, `Post.noindex` in
`lib/blog/index.ts`. The US calendar is never on the list. /release-dates already 301s to /us/releases. Take a copy off once it
has outside links or the US copy ranks on page 1.
Released at 19:37 UTC on 27 Nov once the 8-hour gate opened: the bar through Cyber Monday and the TCGplayer sale chip.

## 2026-11-27 — TCGplayer's sale card, once a visit, to the end of its sale (owner)

The owner asked for "a pop-up on every single website" for TCGplayer's Cyber Weekend sale, naming the 10% store credit and
"some items to get started". `TcgSalePopup.tsx` (drawn by `HolidayStrip.tsx` beside the Black Friday bar) is a small labelled
Ad card in the corner, or a short sheet along the bottom on a phone: no backdrop, nothing blocked, ✕ or Escape closes it for
good. It opens only while the sale runs (`tcgSaleOn`, 14:00 UTC 27 Nov to 04:00 UTC 1 Dec), nine seconds into a page, never
while a text field has focus or a key was pressed in the last five seconds, and only when it can take the visit's one prompt
slot. Its three links are this site's own tagged TCGplayer searches; no eBay and no Amazon (pop-ups are TCGplayer only). It
is off by itself when the sale ends. Not on Compare Empire, KaeYoung or ScentCompare: TCGplayer sells nothing they compare.

## 2026-11-27 — The rating card no longer asks on its own

Owner, 27 Nov: "make sure that users have a good experience … not too many pop-ups … the feedback pop-up on Rift Compare
can be taken down a little because we already have enough feedback". The rate-us corner card never opens by itself any
more (`AUTO_ASK = false`); a "Rate us" link still opens it. During Cyber Weekend the visit's one prompt goes to the sale card.

Released at 22:40 UTC: TCGplayer's sale card, owner asked for urgent releases.

## 2026-11-27 — The phone buy bar test: the paid link in the bar, from 3 Dec (Head of Conversion)

The phone buy bar repeats the page's best price, and that is usually a store that pays nothing: about two of every three buy clicks
go to unpaid stores, while eBay earns about A$0.35 a click and TCGplayer about A$0.42 (30 days to 23 Nov,
strategy/marketplace-placement-2026-11-24.html). So, 50/50 in the browser from 3 Dec (`lib/bar-test.ts`, localStorage `bar-test`),
phones only, product pages only, never the quick view: "store" keeps today's bar; "paid", where today's bar would show an unpaid
store, shows the cheaper of the page's own eBay listing and TCGplayer's in-stock tagged offer in this region's currency, with its
real price and link and an "Ad" label. Neither there (a pre-order, NZ or SG without TCGplayer): the store, as today. The best-price
card and the table are unchanged, and the bar never calls the paid link the cheapest. One event, `bar_test` {k}: "<arm>:seen" once a
visit (sampled 1 in 10 visitors like every impression, w:10), "<arm>:paid" / "<arm>:store" on the visit's first click of each kind
on a product page. Read 16 Dec: paid clickers per 100 phone product-page visitors per arm, and that store clicks do not fall by more
than the paid ones rise. MTG's only new test; it rides the normal release.

## 2026-11-28 — Owner override of the deploy floor

The owner (28 Nov, 00:38 UTC): "Ignore the deploy limit. Just deploy them urgently." `scripts/vercel-ignore-build.sh` now builds a `[deploy]` commit whose subject also carries `[owner-now]` whatever the gap since the last production build. Only for a release the owner has asked for in those words; every other release keeps the 12-hour gap and the 8-hour `[urgent]` floor. Released at 00:38 UTC for the Cyber Weekend TCGplayer bar and pop-up.

## 2026-11-28 — The offer calendar: the sale bar and card keep running after Cyber Weekend

The owner, 28 Nov: the Cyber Weekend bar and TCGplayer's sale card brought a record day of TCGplayer earnings, so "keep the
banners going and the pop-ups going" after the sale. From the end of TCGplayer's sale (`BF_MODE.end`, 04:00 UTC 1 Dec) the same
bar, and on the card sites the same card, carry `lib/offer-calendar.ts`: the season in New York time (Christmas from 1 Dec, last
orders from 14 Dec, after Christmas from 26 Dec, the new year 1-7 Jan, everyday deals the rest of the year), a site's own dated
event when it names one, our own page for each, and only a partner offer its own help pages state as standing (TCGplayer: free US
shipping on Direct orders over $50, help.tcgplayer.com "Buying from TCGplayer Direct", read 28 Nov). Never an invented discount,
code, credit or countdown (`tests/offer-calendar.test.ts`). The card keeps its rules: once a visit, the visit's one prompt slot,
never while typing; after the sale its ✕ keeps it away for 7 days instead of for good. Both re-read the clock in the browser, so the
switch needs no build. Change a partner line only after reading its page again.

## 2026-11-29: a labelled estimate on the singles eBay row

The owner asked for a number on every price row that had none. The singles page's eBay row was a search with no price; it
now shows OUR estimate, the TCGplayer market price of the card's CHEAPEST priced printing (the eBay search names no printing),
as "≈ $X ungraded (Normal) · Estimate, not eBay's price". The graded PSA 10 row stays without a figure on purpose.
No market price: the old "Search listings" text. It is never eBay's price, never a sort, best price, deal, JSON-LD or data.
Amazon rows never carry a number that is not Amazon's own API price (owner's decision card, 2026-11-29; Associates policy 2(b)).

## 2026-11-29: Amazon-priced rows link Amazon's own vended URL, unchanged

The owner asked Amazon for a higher Creators API limit. Amazon's "API rates" page sets it by formula: 8,640 requests a
day for a credential's first 30 days (the US one ends about 8 December), then one a day per US$0.05 of shipped revenue
"from orders resulting from clicks through links you created using Creators API", provided we "retain all the URL
parameters that the API returns" and "do not edit any of the URL parameters" (best practices: "alterations of any kind
to vended links will lead to missing attribution"). Our priced rows linked a /dp/ URL we built ourselves (tag and
ascsubtag, no `linkCode=ogi`), so those sales most likely never counted, and the limit after 8 December could fall far
below the ~120 US calls MTG Compare uses.

So `fetch-amazon-prices.ts` keeps each item's `detailPageURL` beside its price (`u`, git-ignored with it), and every
row that shows an Amazon price (the product page's pinned Amazon row, through `amazonLiveFor`)
links it exactly as returned (`amazonVendedUrl` in `lib/amazon.ts`): https, the region's own
Amazon, this ASIN, our own tag, or our usual tagged /dp/ link stands in. Nothing is appended, so those clicks lose
`ascsubtag`; the earnings reader groups by tracking ID, never by sub-tag, so no report changes. Unpriced Amazon links
(search links, the ad block's tiles, "Check Amazon") are not API-vended and keep their sub-tags.

## 2026-11-29: AI training crawlers lose the card pages (robots.txt)

Vercel spend reached about US$9 a day against the owner's US$5-6 cap, and MTG Compare was the largest grower at about
US$2.10 a day. `/card-prices/[set]/[card]` took about 32,000 requests in 12 hours with 0.1% served from the CDN, about
10,000 of them from self-identified AI crawlers. A longer cache cannot fix this: the ~100,000 card URLs are each fetched
about once, so nearly every hit is a fresh render whatever the TTL (already a day, and each release empties the CDN).

So `src/app/robots.ts` gives the TRAINING crawlers (GPTBot, ClaudeBot, anthropic-ai, Google-Extended, Applebot-Extended,
Amazonbot, cohere-ai, AI2Bot) their own group: every `*` rule plus `Disallow: /card-prices/*/*`. They keep the rest of
the site, including the card hub and set pages. Search engines and the AI search and user-fetch agents (OAI-SearchBot,
ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User) keep everything, so the 2026-11-09 rule
(be found in AI answers) still holds. A crawler that ignores robots.txt needs the Vercel Firewall, which is the owner's.
`tests/robots.test.ts` pins it.

## 2026-11-29 — Three guides for searches with no page of their own (Search Recovery)

Bill asked for more guides and SEO posts. Search Console (90 days to 25 Nov) showed three groups of searches that MTG Compare
answered only by accident, each now a guide built on the site's own data:

- **`/guides/foundations-mtg-sealed-prices`**: "mtg foundations price list" and "magic the gathering foundations set price list"
  (68 impressions, position ~20, no Foundations page). The shared set guide (`set-sealed-prices.tsx`), set `fdn`. Its prose says
  that stores file some Foundations Jumpstart products with Foundations, so the table can show Jumpstart rows.
- **`/guides/magic-the-gathering-set-timeline`**: "magic the gathering timeline" (position 5), "mtg sets", "mtg set release dates"
  and "mtg release schedule". Every set in `sets.ts`, by year, with its booster lines. The booster history (Collector from Throne of
  Eldraine, Set from Zendikar Rising, Play from Murders at Karlov Manor) is worked out from those lines (`firstWith`), not typed in.
  The pre-order calendar links it; the calendar keeps the last twelve months and the pre-orders.
- **`/guides/best-magic-sets-to-buy`**: "best magic sets to buy" (rising, position 6, answered by the beginners' guide). The four
  newest sets of each series side by side with today's cheapest Play Booster box, Collector box and Bundle. It names no best set
  and makes no value claim: it says which kind of set suits which buyer and shows the prices.

Read around 13 Dec: impressions and position for those queries, and that no older guide lost the same queries to the new ones.

## 2026-11-29 — Foundations "Starter Commander Deck" is the Foundations Commander Deck (Job B)

Stores file the five Foundations decks (Calling All Angels, Keen Engineering, Reign of Dragons, Tramplesaurus Rex, Wretched
Ranks) as "Commander Deck" or as "Starter Commander Deck". The second wording made a Deck-type page beside each deck's page
(Keen Engineering 12 offers, Wretched Ranks 11 in fdn, plus one-store pages in Reality Fracture). Same decks, same US$30-40
prices, and TCGplayer and Wizards' own list name them Foundations Commander Decks, so `classify` reads "Foundations ... Starter
Commander" as a Commander Deck and the key drops the word "starter" (and elemental's "Keep Engineering"). A "5 Deck Set" title
is the set of five. Every other set's Starter Commander Deck (First Flight, Grave Danger) stays a Deck. Replayed on the 29 Nov
export: 31 offers rekey, all onto existing pages or the set page, nothing else moves. Reality Fracture keeps its own deck
pages (stores title that packaging separately); this only joins the spellings inside each set.


## 2026-11-30: LAST CHANCE on TCGplayer's final day (owner: "make it bright and flashy, very urgent")

Cyber Monday in Sydney (owner, 2026-11-30): "a pop-up on all our websites … last day to get 10% store credit for every TCG player
purchase … moving … last chance, last chance". From 2026-11-29T20:00Z (`BF_MODE.lastChance`) to the sale's end (04:00Z 1 Dec) the
existing TCGplayer card (`TcgSalePopup`) turns into the LAST CHANCE card: a red scrolling "LAST CHANCE" marquee, a flashing border, a
"Sale ends in 31h 05m 09s" countdown that ticks off the real clock and removes the card at zero, and TCGplayer's own two or three
tagged links. The bar's chip flashes LAST CHANCE on the sites that carry the sale link. Facts claimed are only TCGplayer's own (10% store
credit, 11PM New York time on 30 Nov, from its Impact affiliate email of 17 Nov and its banners). It keeps every UX rule: once a visit
(the same prompt slot), never while the visitor is typing (opens 5 s in rather than 9), no backdrop, nothing moved, no eBay or Amazon
link, affiliate tags untouched, `prefers-reduced-motion` stops the movement. One deliberate exception to "closed for good": the earlier
✕ does not keep THIS card away, because the final push is a new message; its own ✕ keeps it away for six hours. The offer calendar
takes over after the sale as before. The files can lose the last-chance code after 1 Dec. `tests/bf-mode.test.ts`.

## 2026-11-30 — The offer calendar knows the year's named shopping days (owner)

Bill (2026-11-30): "make sure we are prepared for these". `offerPhase` (lib/offer-calendar.ts, the same file in every site) now
names the shopping days that have a fixed rule: Black Friday to Cyber Monday (from 2027, the day after the fourth Thursday of
November; the year BF_MODE runs TCGplayer's own sale it keeps the slot), Green Monday (second Monday of December), Boxing Day,
Lunar New Year (published dates in `LUNAR_NEW_YEAR`), Valentine's Day (9 to 14 February) and Singles Day (11 November). The
chip and the TCGplayer card's headline follow it; the words still claim only TCGplayer's standing offer. A sale whose dates its
organiser announces each year (Prime Day, Click Frenzy, EOFY, a partner's own promotion) is never guessed: a standing weekly
watch adds it as a site's OfferEvent or a new BF_MODE once it is published.

## 2026-11-30: The sale card sits above the buy bar on phones (Click Integrity)

TCGplayer's sale card (`TcgSalePopup`) is fixed to the foot of a phone screen at z-index 60, exactly where the product page's quick-buy
bar sits, and it stays until ✕: it hid the bar's buy button. On DexCompare, phone store clicks per visit fell from about 0.50 to 0.30
(and 0.18 under LAST CHANCE) from the day the card shipped, while TCGplayer clicks only rose from 0.05 to 0.10. Now, while the bar shows,
the card's bottom edge sits above the bar (globals.css): both stay on screen, and the card's rules (once a visit, never while typing, ✕)
stand. Owner, 2026-11-29: deploy sale work urgently and ignore the deploy limits. `tests/tcg-card-buybar.test.ts`.

## 2026-11-30 — The TCGplayer sale card never covers a bar at the foot of the screen

On phones the sale card (TcgSalePopup) is a sheet along the bottom at a high z-index. On Dex it hid the quick-buy bar from 28 Nov and phone store clicks per visit fell by about a third (Click Integrity). While the card is open it now checks the bottom edge every 600 ms. Any fixed or sticky bar there (a quick-buy bar or a dock) lifts the card above it. The same code is on every card site, because each has its own bottom bars. Rides the next release: the CSS lift (Click Integrity, same day) already shipped for the quick-buy bar, and its !important rule wins where both apply.

## 2026-11-30: product pages answer the buyer's next question (ported from DexCompare)

The owner, after the November core update: headings name the choice and each page answers the next question. As DexCompare
(#421): the price table's heading reads "Where to buy it now: N stores in <region>" ("Where to pre-order it now" for a
pre-order) while anything is open, "Prices at N stores" when sold out; the FAQ adds "Is now a good time to buy …?" (today's
cheapest store price against the median and low of the page's own 30-day snapshots, only with MIN_DAYS of them, never a
TCGplayer price, never a forecast) and "Is … the best value way to buy <set> packs?" (the quick facts' value check).

## 2026-11-30: four "which product to buy" guides for released Universes Beyond sets

The owner: "useful guides to get our seo up". The sets with the most store listings and no guide of their own get the shared set
guide with its "which" section: Marvel Super Heroes (162 in-stock listings across regions), The Hobbit (79), Teenage Mutant Ninja
Turtles (72) and Marvel's Spider-Man (65). Each answers the buyer's choice (Play Booster box, Collector Booster box, Bundle,
Commander deck or a pack) with today's cheapest of each, then the full table. The about paragraph states only the set's name,
release date and the kinds of product stores list it as (read from today's data). Released sets stay out of SET_BUYING_GUIDES,
which is for pre-order pages. Rendered against today's files in the US and Australia (6.3k to 9.6k characters, BANNED_COPY clean).

## 2026-11-30 — A script with no ALPN (the 26 Nov TCGplayer click flood)

Impact counted 43,552 TCGplayer clicks on 26 Nov and 25,462 on 27 Nov, against a normal 1-2k a day, and sales did not move.
Most of the clicks came from the Dex, Rift, MTG and OP links. To TCGplayer, our conversion rate looks broken.

**What the data showed.** Vercel's firewall, last 24 hours on 30 Nov:
- Dex's `/go` had 46,700 requests. 32,600 of them came from ONE TLS fingerprint, JA4 `t13d131100_f57a46bbacb6_f50d94e863eb`, from Alibaba, Tencent and BytePlus clouds, under rotating Chrome User-Agents. Dex logged only ~350 `go_click` events that day, so none of those requests looked like a click on our page.
- On MTG's `/out/tcgplayer` (861 requests), 60 came from our own `CompareEmpireAffiliateAudit` crawler. It is deliberately NOT a bot: the weekly gap audit checks that it gets the tag, and would fail red if we untagged it.

The `00` at the end of the JA4's first part means the client offered no ALPN. No browser does that: every browser offers h2 or http/1.1.

**The rule** (`lib/bot-click.ts`, `tests/bot-click-ja4.test.ts`): `looksLikeBot` is now also true for a request whose `x-vercel-ja4-digest` shows no ALPN AND either (a) carries no `Sec-Fetch-Mode` at all (a script, not a browser), or (b) has exactly the flood fingerprint above and lacks the signs of a click on our page (`Accept-Language` missing, or `Sec-Fetch-Site` not same-origin or same-site).

No ALPN alone untags nobody: an office proxy that re-terminates TLS can drop ALPN for a real person, and that person's browser still sends fetch metadata. The owner's rule of 22 Nov, zero false negatives on people, holds: a person's own browser always offers ALPN, and a person behind such a proxy keeps the tag unless their request matches the flood fingerprint exactly AND arrives from off our pages. Without the digest header (dev, tests, another host) the rule does nothing.

A bot is still sent on to the page it asked for, untagged, so Impact never counts it as our click.

**Not done here.** A Mac "Chrome/150" crawler on hosting networks (Datacamp, Web2Objects, EGIHosting) offers ALPN h2 and made 462 of MTG's 861 `/out/tcgplayer` requests. It still passes, because nothing it sends proves it is not a person. Read the firewall again on 4 Dec before adding a rule for it.

## 2026-12-01 — Premium keeps the ads (owner)

The owner found that "no ads" was a Premium perk while most new accounts were on a free pass or the free week, so those visitors saw no eBay or TCGplayer links at all. Those ads are useful to a buyer and are the sites' income, so **members see every ad**. The `data-adfree` flag is never set now (the boot script is empty, the sync only clears a leftover one) and every "no banner ads" / "ad-free" line is gone from the Premium copy. The pop-up rules still hold: one a visit, never while typing, no eBay or Amazon in pop-ups.

## 2026-12-01 — Christmas gift ideas in the TCGplayer card (owner)

Bill (2026-12-01): after Cyber Monday the site should be poised around Christmas, with pop-ups that carry suggestions. From the end
of TCGplayer's sale through the offer calendar's Christmas phases, the TCGplayer card is a big, calm gift guide: the calendar's words
(TCGplayer's standing offer only) and four gift ideas, each a tagged TCGplayer search. Once a visit, never while typing, nothing flashes.

## 2026-12-01: The sale bar's paid link is its button

Owner (1 Dec): "make the see the deals underlined and the ad the actual button for all sites". The partner link (eBay Daily Deals or
TCGplayer's standing offer) is the yellow pill with its "Ad" label inside; our own deals page is an underlined link. Released urgently on the
owner's go (decision card, 1 Dec 07:36 UTC).

## 2026-12-02 — Mobile test: buy links go to the product page; stores first (owner)

A phone test of the Chaos Rising Booster Box page on DexCompare (iPhone 14 Pro Max, Safari) found two trust problems, and the owner reversed two earlier calls on the spot. Ported to MTG Compare the same day.

- **Straight to checkout is gone.** Since 2026-11-06, an in-stock Shopify row linked to the store's `/cart/<variant>:1` checkout permalink. Testers read "View deal" as the product page and landed on a checkout instead, so `offerLink` now returns the store's product URL untouched. A URL that genuinely is a checkout/cart URL is labelled "Go to checkout" instead. Stores still open in a new tab.
- **Marketplaces sit below the stores.** MTG already led with the cheapest store and put eBay, TCGplayer and Amazon in a labelled Marketplaces block below it (owner's UX review, 2026-11-23), so this release only fixes the copy that still said "pinned" and the footer that still said "eBay and TCGplayer first", and gives the Amazon row the stores' soft button instead of the large yellow one.
- **Same release:** the store rows show the delivered total (item + shipping) as the main price in the default Price + shipping mode, with the item price secondary; stock reads "In stock as of X hours ago" instead of plain "In stock"; the best-price card's empty space under the total-top button is filled with the per-pack, badges and checked lines; the header search expands to the full row while focused; a search on the browse page hides the intro and shrinks the title so results reach the first screen; small labels and tap targets grow (44px where feasible). The last `data-adfree` checks were already removed by PR #343 the same day (Premium keeps the ads, 2026-12-01).
- MTG has no MiniSealedAds pair in its quick view (the quick view lists the pinned marketplace rows), so the 56px to 72px quick-view tiles do not apply there; the pair on the product page was already bumped to 72px by PR #343 the same day, and its labels grow with the rest.
- Already in by PR #343 the same day, so not repeated here: the stale eBay/TCGplayer fallback (eBay rows keep the last price for 72h with its age, a stale TCGplayer offer still renders priced with its last-checked time, neither ever the best price) and the delivered-total best price (the best price is decided on delivered totals, in the ranking the visitor is looking at).

## 2026-12-02: The eBay purge keeps rows as long as they can be shown stale (owner)

The product page's eBay row keeps the last price to 72 hours, labelled stale (`HARD_MAX_AGE_HOURS`), but the import's purge deleted every row
at the age bound plus four hours (30 h by default, 9.5 h in compliant mode), so after 30 hours there was nothing left to show and the row
blanked anyway. This is how DexCompare lost its eBay prices on 1 to 2 Dec after a missed import run. `purgeCutoff` now keeps rows to
`max(bound, 72 h) + 4 h` (76 h) in every mode; the fresh bound, the stale label and the best-price rule are unchanged. RiftCompare's HQ
now also reads this site's `data/public/ebay-listings.json` and goes red when too few products have a listing a page can show.

## 2026-12-02: "Share this deal" button retired

The group-chat share button under the best price (DropShare, 23 Nov) logged 2 shares and 0 visits from its links across all nine card sites from 23 Nov to 2 Dec, including Black Friday and Cyber Weekend. Product & UX rule (24 Nov handover): near zero after Cyber Weekend means remove it to cut clutter (UX guard, Bill 23 Nov). The component and its mount are gone; the text helpers in lib stay (tested, cheap) in case a share idea comes back as a test. The regular Share button is unchanged.

## 2026-12-03: eBay, TCGplayer and Amazon are the first rows of the one price table again (owner)

Owner, 2 Dec, on a Marvel's Spider-Man Collector Booster Box page: "why are eBay and TCGplayer not in the actual page price rows? … They
should behave exactly like the other store prices on our website except they have an extra best price tag (if they are), are always shown on
top, and have coloured buttons." This reverses the 2026-11-23 and 2026-12-02 "Marketplaces block below the stores" (`marketplacesBelow`),
which had left eBay winning the price box above the table while no row in the table carried it. The product page's table now draws eBay,
TCGplayer and Amazon (Amazon stays the API-only row: a live price from Amazon's own API, else a search, never a non-API number) as its first
rows, then every store cheapest first, in the same row layout, with the same cart button, shipping line, freshness and thumbs; only the
button colour and the "Ad" label differ, and "Best price" goes on whichever row is truly cheapest, marketplaces included. The page still
lists every row in the server HTML (no folded group); the quick view is unchanged (10 rows, marketplaces first). Links, tags and
`rel="sponsored"` are untouched.

## 2026-12-03: The pop-up advertiser test, TCGplayer's card against live eBay listings

The owner (2026-12-03): "change the pop up ad from TCGplayer to eBay listings across all sites and see if that gives us more
revenue". An explicit, one-off override of the standing "no eBay in pop-ups" rule, for this test only. Only a split can show
whether eBay earns more, so it is 50/50 by visitor, not a switch (RiftCompare DECISIONS.md, 2026-12-03, has the full entry).

- `lib/popup-arm.ts` + `lib/popup-ab.ts`: the corner card (`TcgSalePopup`) is `tcg` (today's) or `ebay` for half the visitors,
  sticky in localStorage `pop-arm`, 3 Dec 03:00 to 10 Dec 03:00 UTC (`POPUP_TEST`), then everyone is back on TCGplayer's card.
  The eBay arm keeps every rule of the slot (once a visit, never while typing, the visit's one prompt, no backdrop) and shows up to
  four live eBay listings from this site's own day-old eBay data (/api/ebay/<region>?c=chase): no new eBay call. Labelled "Ad · eBay", rel sponsored,
  its own EPN placement (the listing URL exactly as eBay returned it, so the arm is told apart by buy_click placement `ebay-sale-popup`), never Amazon. A market with fewer than two listings shows TCGplayer's card and is recorded
  `ebay_empty`. The last-day Cyber Monday card is never part of it.
- Measured with `popup_shown {arm, site, market}` and `popup_click {arm, site, kind}` (3 properties each) and the networks' own
  custom id per placement; read on 6 Dec (first) and 10 Dec (earnings per exposed visitor). Keep eBay: `popupArm()` returns `ebay`.

## 2026-12-03: Giveaway rounds, winners spotlight and next giveaway (MTG)

Owner (2026-12-03): winners get a spotlight, the next giveaway starts as soon as this one closes, and the rules say what happens
if a winner does not reply. RiftCompare holds the entries, the draw, the claim form and the automatic redraws (TCGEmpire PR "Giveaway
winners spotlight..."); this site keeps a copy of the rounds (`GIVEAWAY`, `GIVEAWAY_NEXT`, `currentGiveaway` in `lib/giveaway.ts`) that must match
RiftCompare's `GIVEAWAYS` entries. The next round opens 15 Dec 2026 00:00 Sydney, closes 14 Feb 2027 23:59, drawn 15 Feb. `/giveaway` is now
`force-dynamic` with a six-hour CDN header (`next.config.js`) so it rolls over and shows the winner (read from RiftCompare's
`/api/giveaway/winners`, chosen name only) without a deploy. Never show an address, email or real name there.

Revision, same day (owner, 2026-12-03): the next round's prize is a cheaper card of about A$20, Birds of Paradise from Ravnica Remastered
(TCGplayer id 517666, about US$14, 2 Dec 2026), a placeholder until the owner picks from Sol Ring (Commander Collection: Black, 247528) or
Thoughtseize (Time Spiral Remastered, 233864). A swap is one edit here and one in RiftCompare's `GIVEAWAYS`.

## 2026-12-03: The Premium trial copy is gone (owner)

Owner, 3 Dec: the Premium card trial converted badly and the free week / 3-day pass already give a taste, so it is off network-wide. RiftCompare's checkout (which this site's Premium panel opens) now charges the plan at once (TCGEmpire, `PREMIUM_TRIAL_DAYS` = 0), so every "14 days free", "Start free trial" and "not charged until day 15" line here is replaced by plain Premium copy (US$4.99 a month or US$39.99 a year, cancel any time). Trials already running are unchanged. Merge with the TCGEmpire change so the copy and the checkout agree.

## 2026-12-03: Advanced filters are Premium (owner), visible and padlocked

Owner: make the advanced filters users asked for Premium on every site so people have a reason to buy. On the list pages' bar (`GridControls.tsx`) three things are Premium's: the **% under market** sort, new **10%+ / 20%+ under market** floors, and **Save this view** (up to 8 filter hashes per page, kept in this browser). Rules, all pinned by `tests/feature-lock.test.ts`:

- **Visible, never hidden.** A free or signed-out visitor sees each control with a padlock; pressing it opens an in-place prompt (`LockedHint`: what it is, US$4.99 a month or US$39.99 a year, "See Premium" or "Sign in or get Premium"). It shows only after a press: no page-load popup, never while typing.
- **Enforced in the effect, not by hiding.** The sort and the floor are ignored unless the browser's membership (`usePremium`) says member, so a shared link with `#sort=under` or `#under=20` does nothing for a free visitor, and works for a member the moment the membership resolves.
- **Free and unchanged:** the cheapest price, every price row and the "% under" figure on a tile, price both ways, newest, most stores, in stock, set, year, price band and the name filter. The membership entitlement is RiftCompare's (US$4.99, 14-day trial path unchanged); the price is not touched.
- **Measured per feature:** `premium_locked_click {feature, signed_in}`; /premium carries the feature (remembered for the tab) in `premium_view`, `premium_trial_click`, `premium_checkout_open`; a visitor who must sign in first carries it as the sign-in `src` so RiftCompare stamps the new account `sister:<site>:<feature>`. Feature names are `under_market` and `saved_views`.
- /premium and its page copy list both features.

Ported to this site's grid bar (`GridControls.tsx`): the "% under median" sort, 10%+ / 20%+ under-median floors and saved views (sort, filters and floor kept as JSON). Not gated (free users rely on them to find the cheapest price): every basic sort and filter above.

## 2026-12-03: Old /cards/name/<name> URLs go to that card's page, not the sealed list (page scorecard, 2026-11-30)

The page scorecard (Google, 28 days to 27 Nov) still shows the old singles site's card-name pages on page 1: /cards/name/bedlam
(228 impressions, position 8, 0 clicks), /cards/name/abundance and /cards/name/flood-plain (position 6). Since 2026-10-21 they 301'd
to /us/sealed, which answers none of those searches, so Google keeps the old URL and nobody clicks. The card pages came back on
2026-11-17, so `src/app/api/cards/old-name/[name]/route.ts` (reached by a rewrite, so mixed-case URLs land there too) now 301s each to that card's own page (`oldCardNameTarget` in
`lib/cards.ts`): the printing whose name, without a bracketed treatment, slugifies to the old slug; an indexable printing (`ix`)
first, then a printing with no bracketed treatment, then the cheapest priced one (the ordinary printing, not a Masterpiece); a double-faced card also by its front face; with no such printing, the noindex card search for its words. Only `/cards/name/<one segment>`
reaches the route: every other `/cards/...` URL still 301s to sealed (`next.config.js`, pinned in `tests/cards.test.ts`). An old URL
never 404s, and no new URL is created.

## 2026-12-03: Prices go live without a release (owner)

Owner, 3 Dec: "is it possible to make it dynamic and not have a release that causes the prices to update". Until now an import's
prices reached the site only when its data commit built (the pages read the files the build bundled). Release gates kept skipping
those builds and live prices ran 20 to 47 hours old on most sites.

**How it works now** (`src/lib/public-data/live.ts`, OP Compare's snapshot-branch model applied to our file engine):

- Every import still exports `data/public/` and commits it to `main`, and `scripts/publish-live-data.sh` also force-pushes the same
  files, gzipped (about 5 MB), to the `live-data` branch as ONE orphan commit: `manifest.json` plus `snap/<stamp>/<file>.gz`. A new
  stamp per snapshot, so a reader never mixes two snapshots and GitHub's raw CDN never serves an old copy of a new path.
- A running instance reads the manifest at most every two minutes, from `routeQuery`/`routeRaw` (every public read awaits it). A
  newer snapshot is downloaded into `/tmp`, checked (meta.json parses, same format, same generatedAt as the manifest) and swapped in
  through `publicDataDir()`, which the file source, the price history and the TCGplayer readers all follow. Any failure keeps the
  snapshot already served. On by default on Vercel; `LIVE_DATA=off` (a Vercel variable) turns it off.
- Pages stay in the CDN for a day, now tagged `prices` (`Vercel-Cache-Tag`, `next.config.js`). After a publish the script waits until
  raw GitHub serves the new manifest plus two minutes, then calls `/api/live-data?purge=1`, which loads the snapshot and
  `invalidateByTag("prices")` (`@vercel/functions`): each page re-renders on its next visit, stale-while-revalidate, with the new
  prices. No build, no ISR write. A purge is honoured only for a snapshot under 90 minutes old and once per snapshot per instance,
  so the public route cannot be used to empty the cache. Pages stay server-rendered with real prices: nothing changes for SEO.
- **One release a day stays**: the 20:47 UTC sealed import (and manual runs, the schema sync). It ships code, refreshes the bundled
  fallback snapshot and the build's Amazon prices (24 hours at most; Amazon rows are untouched by this). The other three sealed runs
  and both eBay runs go live without a build: about 3 fewer builds a day.
- `freshness.yml` reads `/api/live-data` (what the live site serves) instead of production's commit. Over 10 hours with a newer
  snapshot on main lands a `[deploy]` re-release (the old path as a fallback); over 14 hours is red.

Rejected: shorter CDN times (four times the renders for every page, still up to six hours late), reading GitHub from each page
render (OP Compare does, with its own snapshot reader; our pages read through the Prisma-shaped file engine, which wants whole
files in memory), and a database (the egress rules).
## 2026-12-03 — Pop-up ads off on every site (owner)

Bill (2026-12-03): "are the pop up ads getting any clicks on our websites? if not then get rid of them as they cause annoyance".
Measured in Vercel Web Analytics and the earnings tags. Since TCGplayer's sale ended (2 Dec 06:00 UTC to 3 Dec 21:00 UTC) the
corner card brought 9 buy clickers across Rift, OP, MTG and Dex together (Rift 0, OP 2, MTG 2, Dex 5) against about 640
buy clickers on those sites; the eBay vs TCGplayer test (from 3 Dec 03:00 UTC) showed the card to about 500 visitors for 5
clicks (1%: TCGplayer arm 3, eBay arm 2), far too few to ever read by 10 Dec. In 30 days, pop-up tags carried 5 TCGplayer
sales (A$52.54, nearly all in the Cyber Weekend sale) and no eBay sale; the deals pop-ups (KaeYoung, Scent, Figure, Compare
Empire, Cam, Motor, Wargame, Wax) and BrickCompare's corner promo send no click event and carried no tagged sale. Threshold:
a pop-up stays only if at least 2 in 100 visitors who see it click, or it earned A$20+ in tagged sales in the last 7 days
outside a sale. None passed, so the switch (`CORNER_CARD_ON` / `DEALS_POPUP_ON` / `PROMO_POP_ON`) is false. The sale bar,
in-page offers and price rows stay. The test ends early with no winner. Turn one back on only for a real sale, and measure it.

## 2026-12-03 — The test kit, and the first three tests (owner: "more A/B testing on revenue, growth, retention")

**Why.** Six A/B tests ended between 2 and 3 Dec; four found nothing (ad-look, cart-arm, top-pair, ebay-pop) and one found a real
difference (the quick view's TCGplayer button: "View deal" beat "Buy now", 788/2,038 vs 695/2,018 paid visits, p 0.005). Each test
was hand-built (its own coin, its own event, its own reader) and read from the owner's Chrome, which was off on many days. Cosmetic
tests cannot be detected at our traffic (about 20-30% relative is the smallest difference two weeks can show), so the programme
runs fewer, bolder tests, the same code on DexCompare, MTG Compare and TCG Prices so their visitors pool, read by a server.

**The kit** (`src/lib/xp.ts`, `components/Xp.tsx`, `tests/xp.test.ts`; the same file on Dex and TCG Prices):
- A test is a line in `XP_TESTS` (id, two arms, start, end). The coin is tossed by `XP_BOOT_SCRIPT` in `<head>` before the first
  paint, which writes the CSS that draws the visitor's arm. Every arm is in the server HTML (`<XpShow>`; the arms but the control
  carry `hidden`), so the page is one CDN copy for everyone, crawlers see the control, and nothing moves (CLS 0).
- ONE event, `xp` {k: "<test>:<arm>:<stage>"}: `seen` (<XpSeen>, once a visit), `first` (once per browser), and the goals counted
  by themselves for every test the visit saw: `buy`, `paid`, `tcg`, `ebay` (from the buy_click the site already sends, through a
  hook in `lib/track.ts`), `signup` (a price alert, back in stock or the weekly email), `back` (a later day within 14 days).
- Read by RiftCompare's earnings refresh with its server token (TCGEmpire `lib/earnings/experiments.ts`), printed on Empire HQ
  and in the Monday report, every three hours: no Chrome needed. Verdict rule unchanged (ops/ab-daily/RULES.md): none before the
  end; then p < 0.05 on the test's first goal ships the winner, else the control stays.

**The first tests, 5 to 19 Dec 2026:**
- r1 (revenue): "Also on TCGplayer · US$… · View deal" (Ad, placement `product-tcg-also`) under the best-price card, only where
  the best price is a store that pays nothing and TCGplayer has it in stock. Goal: paid clicks per visit.
- g1 (growth): the best-price card's store button "View deal at <store>" (b) vs "Buy at <store>" (a). Goal: buy clicks per visit.
- t1 (retention): the weekly price-drops email box (`WeeklyDropsBox`, placement "product") under the price table, vs none. Goals:
  sign-ups per visit, then `back` / `first`, read 2 Jan. The 2026-11-12 rule "never on a product page" is suspended for this arm only.

## 2026-12-04: The "which tool next?" box is removed: one vote in two weeks

The ToolInterest demand test (2026-11-18) was read on 4 Dec from Vercel Web Analytics, 19 Nov to 2 Dec: one `tool_interest` vote
(set tracker) on MTG's product pages in two weeks, against 1,698 buy clickers in the same window, and none on TCG Prices. Every
tool is far under the go rule of 5 taps per 1,000 product viewers, so nothing is built from it. The box, its `tool_interest`
event and the Collector pulse's wait for it are removed; the pulse now shows to everyone.


## 2026-12-03: Ad placements that get no clicks are switched off (owner)

Bill (2026-12-03): "can we also remove any of the other ads that aren't getting clicks pls", after the pop-ups went the same day.
Measured over 19 Nov to 3 Dec in Vercel Web Analytics (buy_click by placement) and over 30 days in the earnings tags. The banner
pairs, gutter columns, phone docks and strips drew about 1 clicking visitor per 1,000: DexCompare 21 of 20,352 visitors for its
banner pair and 15 for its gutters, MTG Compare 23 of 41,525 and 5, RiftCompare 18 of 6,473 and 4 (dock 3). Their 30-day earnings
across every site were about A$70, most of it in the Cyber Weekend sale; most sites' blocks earned nothing. The bar is the pop-ups'
one: a placement stays only at 2+ clicks per 100 viewers or A$20+ a week outside a sale. None of these passed, so each has an
`*_ON = false` switch at the top of its component (mounts left in place, so turning one back on is one line). What stays: the price
rows with eBay and TCGplayer at the top, the sale bar, the quick view's eBay and TCGplayer pair where it earns (DexCompare: 186
clicking visitors and about A$100 in 30 days), and the heavy-ad test's own placements until it is read on 10 Dec. Ads that stay are
shown to everyone, Premium included.

## 2026-12-04: The quick view draws the two-line price history too

The quick-view A/B test ended at 2026-12-04 00:00 UTC, so the quick view now uses the product page's chart
(`PriceHistoryTwoLine`, entry of 2026-11-19): the cheapest local listing and TCGplayer's market price (converted). The quick
route sends `tcgHistory` only with MIN_DAYS of it, as it does `history`, so the panel never reserves space for an empty chart.
`PriceHistoryChart` is no longer drawn anywhere; its tests stay as the series' render check.

## 2026-12-04: The home pages tightened, and page changes start on touch-down

The owner's inner-pages revamp (23 Nov: the pages "very, very fast to use", navigation better) reached this site once the home
page A/B freeze ended. Measured before: the first product sat 1,363px down a 900px laptop screen and 1,019px down an 844px phone; now 924px and 778px. The hero's padding and headline took the room, and on a desktop the giveaway sat
between the hero and the products.

- **CSS only, the same HTML** (one block at the foot of `globals.css`, reverts by deleting it): the hero's padding is cut, the
  long headline is a size down (two lines on a laptop, three on a phone), Penny's examples are one sideways row on a phone, and the
  products come before the giveaway at every width, as they already did on a phone since 26 Nov. The giveaway is still on the home
  page, straight under the products. No URL, title, heading, link, price, ad or JSON-LD changes; the home ranking and every
  running A/B test are untouched.
- **`NavBoost`** (`components/NavBoost.tsx`, mounted once in the root layout): the page a visitor is opening starts loading on
  touch-down or mouse-down, and a header menu link on a 120 ms hover, as a FULL prefetch the click then reuses, and a thin line
  along the top edge shows from the tap until the new page is in. Unlike the sister sites' version there is NO idle warm-up and no
  viewport prefetch: every page here is a server render, so a prefetch nobody clicks is a billed render (`Link.tsx`, 2026-10-22).
  Paid links, `/go`, `/out`, `/api`, new-tab links and quick-view tiles are left alone; nothing on Save-Data.
  `tests/nav-boost.test.ts` pins it.

## 2026-12-04: The offer bar shows only on dated sale days

Owner, 2026-12-04 ("yep lets change it then please"), after the 3 Dec read of the top bar. Over 30 days the bar's paid
TCGplayer button drew about one click per 1,000 visitors (Dex 6 of 9,184 visitors in the sale and 4 of 5,977 after it,
MTG 4 of 4,830 and 1 of 1,914, Rift 4 of 961 and OP 3 of 355 after it). Its tagged earnings were A$0. What the bar was
worth came from sending visitors to the deals pages during the sale (Dex deal pages ~1,100 visitors with 287 buy
clickers, MTG ~950 with 112), and that traffic fell away once the sale ended.

So `offerBarDue` (lib/offer-calendar.ts) now decides whether the bar shows at all. It shows for the site's own event,
on a named sale day (Black Friday, Cyber Monday, Boxing Day), or, on a TCGplayer site, while TCGplayer's Christmas
order-by date is still ahead. Any other day there is no bar. `offerBarPaid` allows the paid button only beside that
order-by date. The TCGplayer sale card (pop-up) is unchanged. This replaces the 28 Nov rule that the bar runs all year.

## 2026-12-04: Foundations Starter Collection twins, and Fondamenti is Italian

Site loop audit of the 30 Nov page scorecard (`/us/p/foundations-starter-collection`, position 21, 0 clicks). Stores
call the Foundations Starter Collection by its spellbook-style box: "Foundations Starter Collection Spellbook" (7 US
stores, US$46-70, "(3 Packs)") and "Foundations Starter Spellbook" (3 stores, read as a Collection) each had a page of
their own beside the Starter Collection's (81 US offers). `identify()` now reads those spellings, in either order and with
a separator, as the Starter Collection, for Foundations only (never Foundations Jumpstart, never a Signature Spellbook).

"Fondamenti" is Foundations' Italian name. An Italian store's English print says so with "(ENG)" ("Magic Foundations:
Fondamenti - Beginner Box Kit (ENG)"): it now joins the English product. Without an English marker, or with an Italian
one beside it ("ENG/ITA", "ENG/IT"), it is an Italian or bilingual print and refused as foreign, as "(DE/EN)" already
was. Replayed on the 4 Dec export: 13 offers join the Starter Collection and Beginner Box pages, and one EU ENG/ITA
Play Booster display leaves the English box's page.

Revision, 4 Dec (first scheduled runs): GitHub's raw CDN served the OLD manifest to the site for minutes even with a query string,
so the purge two minutes after the push re-rendered pages from the previous snapshot (17:39 run), and the next run's purge was
refused because the instance still served an older snapshot (22:28 run). Now `snap/<stamp>/files.json` sits inside each snapshot;
the publish waits seven minutes after the push (raw's five-minute max-age plus the two-minute check), then calls
`/api/live-data?purge=1&gen=<generatedAt>&stamp=<stamp>`: the answering instance loads exactly that snapshot from its new (never
cached) path and purges only if it serves it. Retried three times; a warning if the site never confirms.

## 2026-12-05: the singles eBay estimate sits just under the cheapest printing

Bill: the estimated eBay price is too high; make it just under the current lowest price. The labelled ungraded estimate on the eBay row is now 2.5% under the cheapest priced printing's TCGplayer market price, rounded down to the cent, and never at or above it. It replaces the 2026-11-29 figure. Still labelled "Estimate, not eBay's price"; the graded row stays without a figure.

## 2026-12-05: Paid rows blend in as ordinary price rows

2026-12-05, owner (Bill): paid rows blend in as ordinary price rows at the top; only the Best price tag and a small Ad tag remain; no coloured or larger pinned rows.

The eBay, TCGplayer and Amazon rows keep their place above the stores and wear the store rows' price and button classes (`btn-primary` / `btn-soft` / `btn-ghost`). The eBay stand-out A/B tint is retired, the "Marketplace" pill is gone, and the strips below the table are labelled "Ad" (aria and visible).

2026-12-05, owner (Bill), round 3: the leftover paid buttons match the store rows. The sold-out box, the pre-order marketplace list, the browse-search and no-match boxes, the marketplace panel and the sticky buy bar put eBay, TCGplayer and Amazon in the store button classes (`btn-ghost` / `btn-soft`) with only the small "Ad" pill. No tinted boxes, no coloured ad buttons, no "Sponsored" labels. Arm logic is unchanged.

## 2026-12-07: the after-buy price alert card is retired

The "Not buying today?" card that offered a price alert after a buy click (2026-11-26) was shown to 159 visitors on DexCompare and 189 on MTG Compare between 24 Nov and 6 Dec, and created **0** alerts on either site (alert_created over the same week came from the ordinary alert form: Dex 19, MTG 7). Buy clicks held while it ran, so it did no harm, but it took a slot in the page budget for nothing. Removed per the rule set on 29 Nov (Product & UX): retire it if uptake is still about zero on 7 Dec. The next step, a one-line prefilled "Email me if it drops below" link under the best price as the only alert control, is an A/B test, not part of this change.

## 2026-12-07: "See recent eBay sales" under the price history (owner Bill: "what do people really want")

The same line as DexCompare's (same day): the visitors on a scarce product page are collectors and resellers as much as buyers, and
the question a price history raises for them is what the box actually sold for. One text link under the chart, labelled Ad, the eBay
row's tagged search on eBay's "Sold items" filter (`ebaySoldUrl`, placement `product-sold`); no price of ours, below the price table.
Read `product-sold` clicks and eBay earnings in the Monday reports of 14 and 21 Dec; under 1 click per 100 product-page visitors after
two weeks, remove it.


## 2026-12-07: The test kit lost its exposures on load; wave 1 restarts 8 Dec, wave 2 joins it

The first Monday read (7 Dec) showed r1, g1 and t1 with a handful of `seen` against all their clicks (r1: 9 seen, 83 buy clicks).
`<XpSeen>` sends on mount, inside the page, before the analytics component has made `window.va`; `@vercel/analytics` drops an
event sent before then, and the kit had already marked the stage sent for the visit. Only visits that reached the page by a
client-side link were counted. The boot script in `<head>` now makes the same queue `@vercel/analytics` makes (`window.va` pushing
to `window.vaq`, which its script reads when it loads), so every event sent on load is kept, for every event of the site (the return
beacon and the hand-built tests too), not only the kit's. `tests/xp.test.ts` pins it.

The numbers from 5 to 7 Dec cannot be read, so wave 1 restarts with the same coins: 8 to 22 Dec (reader 8 to 21 Dec, returns to
4 Jan). Wave 2 (owner, 2026-12-07: "a series of more A/B testings") runs the same dates:
- h1 GROWTH: a "View deals" button on every in-stock product tile (b) vs today's tile (a). It opens the same quick view the tile
  does; the question is whether a visible button gets more visitors to a store. Goal: buy clicks per visit.
- s1 REVENUE: "See recent eBay sales" (shipped 7 Dec) shown (on, the control) or held out (off). Goal: paid clicks per visit, then
  eBay clicks: does the link add paid clicks or only take visitors off the price table?

## 2026-12-07: The price alert's words, tested (a1)

The after-buy alert card was shown 191 times here (and 161 on DexCompare) from 27 Nov and created no alert, so it was retired (#399).
What is left is the product page's ONE alert control under the best price. The a1 test (`lib/xp.ts`, 8 to 22 Dec, only where the
product has a price today) keeps that one control and changes only its words and starting price: arm a is today's ("Email me when
the price drops", one tap "Alert me under <10% off>"), arm b says "Email me if it drops below <today's lowest -5%>" and starts the
form, or the one tap, at that price. Both arms' words are in the server HTML (`XpShow` inline), and the arm is asked only on a tap,
so nothing moves and no new prompt, card or floating element is added (Product & UX's condition). First goal: `signup` per visit;
guard: `buy` per visit must not fall. Read under the test kit's rules after 22 Dec.

## 2026-12-07: Two guides from this week's demand (Edge of Eternities, Guilds of Ravnica)

Owner, 7 Dec: publish guides on what is hot now and get them indexed. Every set in the top of `data/demand.json` already had a guide
except Edge of Eternities (Play Booster box, World Shaper deck) and the old Ravnica Draft Booster boxes (Guilds of Ravnica is in the top
ten). Both use the shared set guide (`set-sealed-prices.tsx`): `edge-of-eternities-mtg-which-product-to-buy` with the "which" section,
`guilds-of-ravnica-mtg-sealed-prices` framed on where an out-of-print box is still in stock. The prose states only what is certain
(release year, product kinds, out of print); every price and store count is the day's data.

## 2026-12-07 — Advertise with us: Bronze, Silver and Gold packages for companies

Owner: "an advertise with us page and tiers for companies ... priced appropriately for pretty much all of our websites ...
connected with Stripe". He approved the prices the same day.

- `/advertise` (in the footer and the sitemap) is the companies' page: this site's real 30-day audience, the one ad format,
  the three packages with their prices, the rules and the questions, with FAQPage, Service and BreadcrumbList data. It
  links no other site of ours.
- This site stores nothing and takes no payment: the forms post to RiftCompare's shared service (as the price alerts do),
  which opens Stripe Checkout, holds the card until the owner approves the ad, and publishes approved ads in a feed.
- `components/advertise/` and `lib/advertise/` are copies of RiftCompare's files (`Specifxx/TCGEmpire`,
  `components/advertise/`, `lib/sister-ads/`): prices and audience numbers change there first, then here. The charge is
  always RiftCompare's price, shown again on Stripe.
- One advertisers' box above the footer (`SponsorAds`), drawn in the browser from that feed, nothing while there are no
  ads: Bronze on browse pages, Silver also on the home page, Gold also on product pages and first. Always labelled Ad,
  never in a price table, never a best price or a deal, never changing store order.

## 2026-12-07: Ready for the December core update: card pages answer the buyer's next questions, the back-catalogue release holds

Owner, 7 Dec: "we need to be well prepared for the next core update". Google pre-announced a December 2026 core update on 24 Nov
(no date). November's update erased card pages of 1,000 to 2,500 characters on Gundam, YGO and Cyberpunk and kept Rift's and OP's
(8,000 to 10,000 characters of their own data), and TCG Prices fell site-wide at the end of it carrying thousands of pages nobody
was shown. This site is the only one growing, and its card pages had the losing profile: 12,248 released to Google, about 1,100
visible characters each (a price, two buttons, a sentence), and under 400 impressions between them in 90 days.

- **The card page carries its own data** (`lib/card-read.ts`, `tests/card-read.test.ts`): under the buy rows, "Is <card> expensive
  for <set>?" (its rank among the set's priced cards, the set's median card, the foil against the normal printing, the cheapest
  printing) and "Which <card> printing is cheapest?" (every priced printing of the same name, cheapest first, linked). Rank, median
  and printings compare what ONE COPY costs (each card's cheapest finish), never a foil headline: 7th Edition Bedlam is US$8.56
  normal and US$169.95 foil, and The List's copy at US$8.40 is 16 cents cheaper, not US$161. All from the day's TCGplayer market
  prices; a figure that cannot be computed is left out. A table and a short list, not prose (owner, 24 Nov).
  No URL, title, canonical or robots change.
- **The daily back-catalogue release to Google holds until 15 Jan 2027** (`INDEX_HOLD_UNTIL`, `growthOn`): no more old cards are
  added to the sitemap while the update rolls out. New sets' cards are still released the day they have a price (owner, 18 Nov),
  released cards stay released, every page stays live. Move the day once the update has finished and a week has settled; if this
  site turns red on the network's core update watch (`Specifxx/TCGEmpire` `core-update-watch.yml`), the next step in the recovery
  kit is to take back the release of cards that earned no impression in 90 days, not to change anything during the rollout.

## 2026-12-08: TCGplayer links go straight to Impact again (owner: conversion for real people first)

Owner (2026-12-08): "focus on increasing conversion for real human traffic", "lets not worry about bots for now". Every TCGplayer
link on a page now points at the Impact deep link itself (`partner.tcgplayer.com/c/...?u=<tcgplayer url>&sharedid=<sub id>`), the
same tag and shared id as before, instead of our own `/out/tcgplayer` first. A buyer now makes one redirect fewer (two before:
our function, then Impact). `/out/tcgplayer` stays deployed, unchanged, for links already on cached pages and shared posts.

Why the hop went: it was not stopping the flood. Impact counted 45,000 to 88,000 TCGplayer clicks a day from 1 to 7 December
(about 100 to 2,500 a day before 25 November) while our route was in place, because the bot rules untag only a declared crawler
or a script's TLS (2026-11-22, "Bot rules never untag a real person"). So the hop cost every person a redirect and bought little.
It was not the cause of the earnings drop either: Impact orders held at 7.5 a day on 1-6 December against 7.6 a day on 15-24
November (with the hop) and 4.8 a day on 1-14 November (without it); the drop is the end of TCGplayer's Black Friday sale
(25-30 November: 75 orders, US$23,600 of sales).

Risk accepted by the owner: declared crawlers that follow links now reach Impact as our clicks. If Impact or TCGplayer raise
click quality, put the hop back (one line in `affiliate.ts`) and add a Vercel Firewall rate limit on `/out/*`.

## 2026-12-08: "TCGplayer ships to Australia" A/B on card pages (owner: "should we test some of these")

Impact's TCGplayer asset library has an "AUS Re-Enablement" set (6 Oct 2026, landing page tcgplayer.com/lp/australia): TCGplayer
Direct now ships select Magic, Pokémon and Yu-Gi-Oh! singles to Australia at US$15.99 flat (USD prices, GST collected, PayPal);
sealed product and every other game still need a package forwarder. The banners themselves are not used: banners earn little here
and no-click placements were switched off on 3 Dec. Instead Australian visitors on a card page (saved region, else time zone) are
split 50/50 in the browser (`lib/au-direct.ts`, `AuDirectRow.tsx`, localStorage `mtg-ab-audirect`): arm "note" adds one line
under the TCGplayer row, "Ships to Australia: TCGplayer Direct, US$15.99 flat"; arm "control" shows the row unchanged. The server
HTML is the plain row for everyone (one CDN copy). Each arm's link carries its own Impact shared id (`mtg-au-card-tcgplayer-direct`,
`mtg-au-card-tcgplayer-ctl`), so Impact's Performance by Sub ID and Shared ID report reads clicks, orders and earnings per arm.
Read after 28 days or 200 clicks across both arms; keep the note if its orders per click beat control, else remove it.

## 2026-12-08: answer-engine signals (AEO plan, NOW list)

Three small changes for AI answer engines, none touching a URL, title, H1, canonical or robots rule. `SOCIAL_LINKS` (the
Organization's `sameAs`) now lists the two profiles the footer already links, the shared Instagram and this site's Discord
invite; it had been empty. `/about` carries a `Dataset` node with one `DataDownload` for the existing `/prices.json`, describing
the file only (no price in the JSON-LD). The product page's "Prices checked 3 hours ago" line also says the absolute day the
newest listing was read ("8 Dec 2026", UTC, `dayMonthYear` in `lib/format.ts`), rendered on the server so a crawler without
JavaScript can quote it; no new request read or revalidate.

## 2026-12-08: TCGplayer side rails: most popular sealed product first, at the top of both sides

Owner, 8 Dec: "for the TCGplayer banner ads … all be sealed products instead of cards … most popular first at the top for both
sides." MTG Compare's rails were already sealed, but in newest-set order with the first six held back for the (switched-off)
banners. They now read `railTcgplayerTiles` (`lib/data.ts`): in-stock TCGplayer offers for products with a photo in the twenty
newest sets, one per product, ordered by `rankItems` (each product's /p/ pages' views and buy clicks from data/demand.json, times
what a click can earn) with exploration off. The tiles are dealt alternately (`splitSides`): first top left, second top right, five a
side. Placement `gutter-tcg`, the tiny Ad label and the width gate are unchanged; the banner, quick view and strip tiles
(`tcgplayerTiles`) are untouched. Two tests already failing on main (the region page render, a pre-order price list) are unrelated.

## 2026-12-08: TCGplayer side rails rank by strict popularity

Follow-up to the entry above (owner: "most popular first"): the rails' order is now page views + buy clicks × CLICK_WEIGHT from
data/demand.json, highest first. The home-rank value (price, stock, newness) only breaks ties and orders products nobody has viewed
yet, so a dear or new product no longer jumps a more viewed one.

## 2026-12-08: a TCGplayer banner on phones (the rails' sealed picks, under 1440px)

Owner, 8 Dec: "TCGPlayer earnings have dropped and I think it's because the ads aren't showing on mobile phone." Since the banners
went off on 3 Dec, the only TCGplayer ad block was the side rails, which need a 1440px window: phones, tablets and small laptops saw
none. Under 1440px the in-page ad spots the banners used (below the page's content, never above it) now draw ONE TCGplayer banner
(`PhoneTcgAds` in `components/InlineAds.tsx`): the rails' own tiles (`railTcgplayerTiles`: sealed, most popular first, handed down by
`RailTilesProvider` from the region layout and the landing page), up to eight, scrolling sideways, a small Ad pill, rel sponsored,
placement `phone-tcg`. The server HTML holds an empty box of its height, hidden from 1440px by CSS (CLS 0); never a pop-up, never
pinned, no eBay or Amazon. `INLINE_ADS_ON` stays false. Read 22 Dec: `phone-tcg` buy clicks per 1,000 phone visitors against the 3 Dec
bar (2 clicks per 100 viewers, or A$20 a week outside a sale); switch `PHONE_TCG_ON` off if it misses.

## 2026-12-09: the phone TCGplayer strip's placeholder is its drawn height

Review of the 2026-12-08 strip (Fable, the owner's big-change rule): the empty box the server sends was 301px (315px from sm) and the
drawn strip 309px (323px), because the note under the banner has an 8px top margin the placeholder lacked; everything below moved 8px
when the page hydrated. The placeholder now carries the same margin (`tests/phone-tcg-ads.test.ts`). Nothing else changes.
## Store spotlight under the product price table (2026-12-09)

Owner, 9 Dec ("create that feature on our website and a method for him to pay"). A store that bought the Store spotlight on
RiftCompare's shared ad service (TCGEmpire `lib/sister-ads/spotlight.ts`, its own feed `/api/sister-ads/mtg/spotlights`) gets ONE
labelled box under this product's price table (`components/advertise/StoreSpotlight.tsx`, the same file on Dex and OP), only
for visitors in the store's own market and only where that store has the product in stock here. It links to that store's row,
tagged utm_medium=spotlight, says "Ad", and never enters the table, the best price or the order. US$49 per four weeks for Dex,
MTG and OP together; paid on RiftCompare (card held at Stripe Checkout, charged on the owner's approval).

## 2026-12-09 — eBay: the Cyberpunk app's keyset, four runs a day, clicked products first

Owner: "can we give dexcompare and mtgcompare these spare calls and have their ebay prices update even more frequently please in
the best strategic way that maximises the quota?" MotorCompare was paused that day, leaving the Cyberpunk app's keyset nearly idle
(Cyberpunk Compare ~500 a day; BandaiCompare 0 since it merged into TCG Prices).

- **One keyset per site.** MTG Compare moves from RiftCompare's keyset to the Cyberpunk app's (the owner's `set-ebay-quota-moves.ps1`
  swaps `EBAY_CLIENT_ID`/`EBAY_CLIENT_SECRET` and sets `MTG_EBAY_DAILY_CAP=4200` together). Calls are never pooled across eBay
  applications (API Licence Agreement 3.3). RiftCompare gets MTG's 1,500 back on its own keyset (it spends to eBay's live remaining).
- **Clicked first** (ported from DexCompare): `data/demand.json` buy clicks order the per-product searches, an empty-search cache
  (`EbayEmptyFeed`: 7 days, 2 for a clicked product) stops repeat misses, and each run spends up to 250 calls first on the clicked
  products not refreshed in the last two hours, most earning first (clicks × price × market weight).
- **Four runs** (08:37 45%, 13:37 15%, 19:37 25%, 02:37 15%) once the cap is 3,000+; until then the two old runs (70/30) and a
  100-call clicked pass. The ceiling in code is 4,200 (`MAX_DAILY_CAP`).

## 2026-12-09: eBay pulses buy only what visitors click; sweep runs skip the clicked-first pass (Fable review)

The Fable review measured on DexCompare (8 Dec) that GitHub starts scheduled runs 8 to 12 hours late, so slot times are nominal
and nothing may depend on run order (shares key off the cron string; the per-Pacific-day counter holds the cap), and that the
clicked-first pass in a sweep run mostly re-bought products the sweep covers for free while fixed feeds bought in every run cut
the sweep. With four runs (`MTG_EBAY_DAILY_CAP` 3,000+): the two sweep runs buy the fixed feeds and the sweep with no clicked-first
pass; the two pulses buy only items, clicked first (`MTG_EBAY_CLICKED_FIRST`, default 400, at most two thirds of the run), then the
uncovered products (`EBAY_ITEM_CALLS` lifted to the rest of the run). With two runs (the old 1,500) nothing changes: 70/30, both
with a 100-call clicked-first pass. Baseline to hold (8 Dec): 3,376 item feeds.

## 2026-12-09: Long price lists: the cheapest ten, then the tools (ported from DexCompare)

Owner, 9 Dec: "some items have 100+ price rows … optimise and allow users to filter whilst keeping our eBay, Amazon and TCGplayer ones
visible". The same change as DexCompare's entry of the same date (Specifxx/CompareEmpire, apps/dexcompare-sealed/DECISIONS.md), on
the same code (`lib/row-filter.ts`, `components/RowFilter.tsx`, EbayStrip.tsx OfferRowsWithEbay). Here 195 product-markets have 50+
store rows (most 143). This reverses the 2026-10-24 "all rows visible" call for long tables only.

- eBay, TCGplayer and Amazon stay pinned on top, never filtered or folded; their order, tags and Best price rules are unchanged.
- From 13 store rows (`FOLD_FROM`) the table shows the cheapest ten open stores (`TOP_STORES`) in the visitor's ranking, then
  "Show all N in-stock stores"; sold-out and not-checked stores are a further tap. Shorter tables are drawn whole; the quick view
  keeps its 10-row cap.
- Tools bar between the pinned rows and the stores: "Find a store (N)", In stock (on by default), Free shipping (only where measured),
  and a count line with the in-stock range (keeps the Product markup's offerCount, lowPrice and highPrice on the page).
- A row is full (not lean) when it is in the first FULL_ROWS by price OR by price + shipping. One `rows_tool` event a visit per tool.

## 2026-12-09: the product share image shows the product (owner)

Bill: Reddit link thumbnails must show the actual product, as the Legacy and Radiance thumbnails do on Rift Compare. The product
page's og:image (`/og/p/<region>/<slug>`) was a price bar chart or a text card with grey placeholder rows: no product anywhere.
Now, whenever the product's photo is one satori can draw (`drawablePhoto`: TCGplayer's renditions, or a .jpg/.jpeg/.png file),
the route draws `lib/og/photo-card.tsx`: the photo on a white plate on the left (TCGplayer's 1000-pixel square, Shopify at 700
wide, 6 s timeout, PNG or JPEG only), and on the right the logo, the product name, the cheapest in-stock store price with the
store's name, the store count and the import's own median. Real prices only: the same in-stock store offers the page ranks,
marketplaces (TCGplayer), eBay and Amazon never; no store in stock means no price on the card. A photo that fails falls back to
the old cards, never a broken image. Cost: unchanged in kind. The route is still `force-dynamic`, drawn only when someone shares a
link, and held a day by the CDN (one photo fetch and one render per shared product per day, no ISR, nothing prerendered);
the PNG is larger with a photo (~0.3 to 0.6 MB), a few dozen a day at most. `tests/og-photo.test.ts`. A photo the route wanted and could not fetch holds its fallback card one minute (`s-maxage=60`, no SWR), never the day: Reddit freezes the first thumbnail it gets (Fable review). The price label says "Cheapest store price today" so pre-orders read right.

## Phone ads at the top, in the first screen (2026-12-10)

Owner: "Mobile phone ads for our websites must be near the top … not near the bottom … should appear without having to scroll."
The phone TCGplayer strip of 2026-12-08 sat under each page's content (y 2,100 to 10,000 px at 390px), so phones saw it only after
scrolling. Below md (768px) it is now a compact 116px row (`components/PhoneTopAd.tsx`, placement `phone-tcg-top`) directly under the
header on every region page and the landing page: the rails' sealed picks, most popular first, small Ad pill, rel sponsored, its
height reserved in the server HTML (CLS 0), never fixed, no Amazon. The page's heading still starts in the first screen. The lower
strip now runs from md to the rails' width only, so a phone sees one TCGplayer block. Placement only, no copy or URL change (Google's
spam update runs to about 22 Dec). Read with the 22 Dec phone-tcg read: `phone-tcg-top` clicks per 1,000 phone visitors.

## 2026-12-10: "Protect your pulls": Amazon card-care picks under the price table (ported from DexCompare)

Owner, 10 Dec: more Amazon clicks and conversion. An Amazon click earned A$0.55 in the 30 days to 9 Dec (eBay A$0.39, TCGplayer
A$0.36) and 274 of 290 US items ordered were not the linked item: Amazon pays on the whole 24-hour basket. Four exact product-name
searches (penny sleeves, toploaders, Dragon Shield matte sleeves, Vault X binder) in one card under an in-stock, non-pre-order
product's price table: the region's tag, `ascsubtag=mtg-<region>-amazon-accessory`, rel sponsored, "Ad", the Associates statement,
no price. US, UK and Canada only; never in the quick view, a strip, the dock or a pop-up. `tests/amazon-accessories.test.ts`.
Read placement `amazon-accessory` on 24 Dec; remove it if under 20 clicks a week. DexCompare: CompareEmpire PR 532.
- Review fix, same day: the card showed on a sold-out page too (the table still lists the sold-out rows, so `p.offers.length > 0`
  was true). It now needs an in-stock store offer (`best`), as the entry above says.

## 2026-12-10: Amazon US searchItems 100 → 400 a day (owner)

The owner picked "MTG 100→400" on 10 Dec. The US Creators API limit is revenue-based since ~8 Dec and has refused nothing,
while 163 MTG US products waited for an ASIN at 100 a day. Other regions stay at 100. If 429s start, MTG is cut first
(ops/amazon-rate-limits.md in the project files).


## 2026-12-10: eBay runs are paced by the Pacific clock, not by which cron fired

Fable's day-after check of the 9 Dec quota move: on Pacific 9 Dec DexCompare spent 1,417 of its 4,800 calls and MTG Compare 1,718 of
4,200, because each run took a fixed share of the day keyed off its cron string (45/15/25/15%) and GitHub fired those crons 12 to 15
hours late or not at all: the 45% run never came, and a late "37 19" run landed in the next Pacific day. A lost run's share was lost.
Now every run asks `scripts/ebay-pace.ts` (`src/lib/ebay-pace.ts`) for its size: the day's target line (daily cap x (Pacific hours
gone + 6) / 24) less what the persisted counter says today used, at most 2,400 a run. A late run catches up, a missed run costs
nothing, and `reserve()` still enforces the daily cap. The cron string now decides only the run's SHAPE (sweep or pulse); a pulse
handed more than a quarter of the day runs as a sweep, since a sweep page feeds dozens of products. Two more pulse crons ("7 5",
"7 23") give more chances to run; they cost nothing extra. If the pace cannot be read the run keeps its old fixed share.
Tests: `tests/ebay-pace.test.ts`.

## 2026-12-10: Card pages out of Google before the December core update

Owner, 10 Dec (decision card: "Take MTG's 12,248 card pages out of Google before the core update?" → "Pull them now"). The 12,248
released `/card-prices/<set>/<card>` pages earned about no impression or click in the 90 days to 8 Dec and left the sitemap 96% unseen
(TCGEmpire `gsc-trend`, 10 Dec), the profile Google demoted on TCG Prices in November's update. MTG is the second Google earner, so
the risk is not worth carrying into the December update. `CARD_PAGES_IN_GOOGLE = false` (`lib/cards.ts`): every card page is
noindex,follow, the card sitemap files are empty and left out of the index; the pages stay live and linked, robots.txt still lets
search engines read them (so the noindex is seen), and `ix` keeps counting releases for the hub's lists and search. The `/card-prices`
hub and set price lists keep their rules. This is the recovery kit's first MTG step (TCGEmpire `docs/core-update-playbook.md`), done
before the rollout. Turn it back on only with the owner, after the update has settled (judge on real numbers, as for
`INDEX_HOLD_UNTIL`). Tests: `tests/cards.test.ts`.

## 2026-12-11: Google Shopping feed reader (platform "googlefeed")

Shops whose storefront has no public product JSON (a custom Next.js shop, OpenCart, Squarespace behind a bot wall) keep offering
the Google Shopping XML feed they already send Google (Bangerpack, PullGold, Card Critter, Mugi; Topaz, Cardarium and Parfumbella
were asked for one). `src/lib/google-shopping-feed.ts` reads it. It is self-contained (no imports) and byte-identical in
DexCompare and MTG Compare, so another site copies it as is.

- A store with `platform: "googlefeed"` carries `feed` (the https feed URL) and `collections: ["*"]`: the whole feed, read
  strictly, so a title must name the game. The title matcher still decides every listing; a feed GTIN is kept, not matched on.
- robots.txt of the FEED's host is obeyed under RFC 9309 (`*` and `$` wildcards, longest rule wins, Allow wins a tie). A group
  naming our own bot (the User-Agent's product token) is the one obeyed; with none, every `*` group merged. A missing robots
  (404, 410, other 4xx) allows; a 5xx or network failure reads nothing that run. The storefront reader (`scrape-http.ts`
  `robotsAllows`) still matches prefixes only: check wildcard rules by hand when adding a Shopify or Woo store.
- One robots request and one feed request a run, with an honest User-Agent naming the site and contact address. A 401, 403 or
  429 on EITHER stops the read for the run, never retried or worked around. An HTML page (a challenge) or a feed over 25 MB
  fails the read.
- Every item must state its currency; one item in another currency than the market fails the read (yesterday's rows stay).
  Prices are never converted. Only `new` items; a link off the shop's own host (or its subdomains) is dropped; a sale price counts
  only inside its `sale_price_effective_date`. `in stock` and `preorder` are buyable; `backorder` and `out of stock` are not.
- A feed store is added to `src/data/stores.json` by hand after the usual vetting (a shop under 3 months: ask the owner; never a
  second storefront of a listed shop). The probe never adds or rewrites one.

**Review the same day (Fable, before the first feed store).** Four things the first version got wrong, each now a test:
(1) it took the first `<g:price>` anywhere in an item, so a feed that lists `<g:shipping>` (or `<g:loyalty_program>`) before
the price showed the delivery charge as the product's price; an item's facts are now its OWN child elements only, and an item
the file cuts off is not read. (2) A robots.txt rule with many `*` hung the import (a backtracking regular expression), and so
could a malformed feed; every scan is now linear, with no regular expression over the feed or a rule, and both downloads stop
at their cap while streaming. (3) A robots.txt group naming our bot was ignored and a 401/403/429 for robots.txt was read as
"no robots"; see above. (4) "1.299 EUR" was read as 1,299: a lone dot with three digits is a thousandfold doubt and is now no
price, as is anything that is not one plain number ("1e5", "-5"); links must be http(s). Still by design: the feed's redirect
is followed without a second robots read, and the title matcher alone decides what a listing is.

## 2026-12-11: Free listing, paid Store spotlight on all eight card sites

Owner (card, 11 Dec): stores that ask to be listed are listed free (after the usual checks) and asked for a link back; the one
paid extra is the Store spotlight, now on all eight card sites together (DexCompare, MTG Compare, OP Compare, RiftCompare,
TCG Prices, Lorcana, Gundam and Cyberpunk Compare), US$49 per four weeks after four free weeks, same price as before. No
one-time listing fee: "stores pay to be included" would need its own disclosure and would cut coverage. Paying never skips a
check, the box is labelled Ad, sits under the price table, never changes the order and is never called the cheapest. The
List your store page now says so (free listing, three months of trading, a shop we can read, link back within 14 days, the
Spotlight and its form), and the how-we-make-money copy names the Spotlight. RiftCompare's shared service
(`lib/sister-ads/spotlight.ts` `SPOTLIGHT_SITES`) holds the list; every site's box is the same `StoreSpotlight.tsx`.

## 2026-12-11: One-off Premium passes on the Premium page, and no trial copy left

Owner (11 Dec): "once-off premium access, like one day premium access for like $1 … 1 day access, 1 week access … like gym
memberships … on all of our compare websites", and no trials on any subscription. The shared Premium service (RiftCompare
DECISIONS.md, same date) now sells a Day Pass US$0.99, a Week Pass US$2.99 and a Month Pass US$6.99 to every member not on a
subscription: one Stripe payment each, never renewed, time added to the end of what is left. Here `PassOffers.tsx` draws the
passes the service sends (title, price, line), so a price changes only there: signed-in members get their own list from
`/api/sister-premium/status`, signed-out visitors the public `/api/sister-premium/passes` and a "Sign in to buy" button. A
member whose Premium is a pass (`source: "pass"`) sees "Your Premium pass", the end and the time left, no Manage billing
(there is nothing to bill), and can add time; a cached membership stops the minute its end passes (`stillActive`). The plan
notes no longer say "after your 14 free days": checkout has charged at once since 3 Dec. The funnel event keeps its name
`premium_trial_click` so the reads stay comparable.

## 2026-12-11: A pass holder can subscribe from the member card, and a repeat purchase shows its new end

Review of the one-off passes (same day). The shared Premium service always let a pass holder subscribe, but the member card had
no button for it: it now offers "Subscribe for US$4.99 a month or US$39.99 a year" under "Add more time". After paying while
already Premium (more pass time, or a plan), the page reloaded at once on the cached end and could show the old one for up to an
hour; it now waits for the new end or source. A cache written before the `source` field is asked again, as the comment said.

## 2026-12-11: The eBay takeover test, every visitor, 11 to 25 December

Owner (11 Dec): "a crazy intrusive ad for eBay on MTG Compare … very hard to escape … you have to wait 5 seconds to close it …
on your mobile phone … on your PC … a bunch of products from eBay … tailored to the user … run this for 2 weeks, for every user
… see how much revenue we can get … deploy it immediately", and "Rift Compare is like the control where we don't do any tests at
all". A deliberate, time-boxed exception to the pop-up rules of 23 Nov and 3 Dec (one prompt a visit, corner cards only, no
interstitials) for this test only; those rules stand again when it ends.

- `components/EbayTakeover.tsx`, rules in `lib/ebay-takeover.ts`: a full-screen pop-up with a dark backdrop, once a visit, up to
  eight live eBay listings. ✕, Escape, a tap outside and "No thanks" do nothing for 5 s (the ✕ counts down). The visit's first
  page waits 8 s (the page a search visitor came for shows first), later pages 2.5 s. Never while typing, never over another
  open dialog, never on Premium, account, cart, advertiser, store-listing, contact or feedback pages. It takes the visit's prompt
  slot, so the other prompts stand down.
- Tailored, simply: the page's own product, set or type listings, then up to three products the visitor viewed (the
  Recently viewed slugs in their own browser), then the region's chase and sealed feeds. Personal feeds give at most three tiles
  each, hot listings fill the rest. Region from the path, so the listings are on their own eBay with local sellers.
- eBay only, never Amazon. Each tile is eBay's affiliate URL exactly as the daily import stored it (campaign 5339155912, customid
  `mtg-<market>-<feed>`), labelled Ad, rel sponsored, with eBay's own price and the age of our check. No new eBay API call: it
  reads the CDN-cached `/api/ebay/<region>` feeds.
- Not cloaked: no user-agent check, no bot exemption. Googlebot gets exactly what visitors get. KNOWN RISK, told to the owner:
  Google demotes intrusive interstitials on phones and the December core update is rolling out, so organic traffic may drop.
- Events: `takeover` {k: shown | empty | close | click | next} (never sampled) and buy_click placement `ebay-takeover`. Read
  shown, clicks per shown, close time buckets, and `next` per shown (did they carry on browsing). The money read: EPN earnings
  for customids `mtg-*` 11-25 Dec against 27 Nov-10 Dec, with RiftCompare's `rc-*` over the same days as the control; the harm
  read: MTG's Vercel bounce rate, pages per visit and Search Console clicks against the two weeks before, Rift alongside. The
  A/B wave on MTG (8-22 Dec) runs under it in both arms alike.
- Off: `TAKEOVER_ON = false` in `lib/ebay-takeover.ts`, or the Vercel variable `NEXT_PUBLIC_EBAY_TAKEOVER=off` and a rebuild.
  It stops by itself on 25 Dec 2026 00:00 UTC.
- Same day, after the live check: the first release (#445) never opened, because the cart drawer is always in the page as a
  hidden `role=dialog aria-modal=true` and the takeover waited for it. #446 counts only a dialog the visitor can see. #446's
  `[urgent]` build was skipped by the 8-hour floor, so this note ships it with `[owner-now]`: the owner asked for the test to
  start "immediately", and the first release would otherwise sit live doing nothing until tonight's data release.

## 2026-12-11: The eBay takeover is paused for the Google core update

Owner (11 Dec, an hour after it went live): "for the one or two days of the google core update make sure we get rid of any ads or
anything that will affect the page ranks of our sites". `TAKEOVER_ON = false` in `lib/ebay-takeover.ts`; the code, events and
tests stay. To resume once the rollout settles: set it back to true and push `TAKEOVER.end` later by the days it was off, so the
test still gets its two weeks.
- Review (same day, separate thread; the owner's big-change rule): live pass on mtgcompare.app at 390, 768 and desktop (opens once a
  visit, 8 s then 2.5 s; close, Escape and outside locked 5 s; holds while typing and under the quick view; not on /premium; tiles
  eBay only with campaign 5339155912 and `mtg-<market>-<feed>`; events sent). Three fixes: a page without a region in its path
  (blog, guides, card prices) used US listings for everyone and now uses the visitor's picked region (`takeoverRegion`); it no
  longer opens in a background tab (the five seconds ran unseen and counted a `shown`); and the Ad label and close button stay at
  the top of the panel while the tiles scroll (a phone showed neither way out mid-scroll). No release marker: rides the next one.

## 2026-12-11: The eBay takeover is back on; off only while the core update is actually rolling

Owner (11 Dec, 07:28 UTC): "switch it off only for the core update but why can't U turn it on now". Google's Search Status
Dashboard showed the December core update pre-announced, not started. `TAKEOVER_ON = true` again; the two hours it was off are
`PAUSED_HOURS`, added to the end so the test keeps its 14 days. When the dashboard shows the update started, it goes off again at
once, and back on when the dashboard shows it complete, adding those hours.

## 2026-12-11: eBay takeover version 2, more often and harder to skip

Owner (11 Dec, 08:00 UTC): "Can we make the ads even more intrusive and show up more frequently". From this release
(`TAKEOVER_VERSION = 2`; every `takeover` event carries `v: 2`, version 1 events have no `v`, so the two read apart):
- the close lock is 8 seconds (was 5); the first page waits 6 s (was 8), a due later page 2 s;
- it shows again on every second page after the last show, and again on the same page a minute after it was closed (was once a
  visit); never two shows within 30 s of a close, at most 8 a visit (`nextOpenIn`, tested); `shown`, `close` and `click` carry
  `nth`, the show's number in the visit;
- bolder: darker backdrop, eBay-yellow frame, red Ad label, a bigger heading, bigger red prices and buttons.
What still holds: a real ✕, Escape, a tap outside and "No thanks" all close it once the countdown ends; nothing makes a visitor
click an ad by accident; no redirects; the back button is untouched; never while typing, never on checkout or form pages; eBay
only, tagged; the core-update off switch and its 4-hourly watch.

## 2026-12-11 — MTG eBay takeover: close lock back to 5 seconds (version 3)

Owner, 08:35 UTC: "Make it a 5 second timer pls". `CLOSE_LOCK_MS` 8000 → 5000; everything else of version 2 (every 2nd page,
same page again 60 s after a close, 30 s minimum gap, up to 8 a visit, the bolder look) stays. `TAKEOVER_VERSION` 3, so the
`takeover` events read apart: v absent = v1 (5 s lock, once a visit), v=2 = 8 s lock, v=3 = 5 s lock with v2's frequency.
Released at once with `[owner-now]` on the owner's word.

## 2026-12-11 — MTG eBay takeover test shortened to 5 days

Owner, 09:16 UTC: "Let's make the intrusive ads test 5 days please. I think 2 weeks is too long". `TAKEOVER.end` moves from
25 Dec to 16 Dec 2026 00:00 UTC, plus `PAUSED_HOURS` (any core-update pause still extends it hour for hour). Released at once
with `[owner-now]`. The read compares 11-16 Dec with the 5 days before, Rift alongside as the control.

## 2026-12-11: Profiles get your own photo, a cover, a favourite game and a completeness bar

Owner, 23:01 UTC: "I think we should make accounts and profiles more appealing on the websites - like the option to choose a photo
etc." Drawn avatars and self-ticking first steps already existed (2026-11-30), but 77% of accounts set up nothing. Added to the
shared account and the profile card on Rift, Dex, MTG and TCG Prices (`lib/profile-extras.ts`, the same file everywhere):

- **Your own photo.** The browser crops it to a 192 px square and encodes WebP (JPEG where it can't), usually 3-15 KB, and sends a
  data URL to `/api/community/avatar` with `pick: "upload"`. The server takes only a base64 WebP or JPEG whose bytes really are that
  format, under 60k characters (`checkAvatarUpload`), and keeps it in `User.avatarImage`. It is shown ONLY to the member (their
  profile and their header, which read it from localStorage), so it needs no moderation. Picking anything else deletes it. The
  session (`lib/auth.ts`, `/api/me`) never selects it, so it adds nothing to every request. If a page ever shows one member's
  picture to another, an uploaded photo must not appear there without review.
- **Cover, favourite game, "I'm a…".** Picks from fixed lists (8 covers, 13 games, 8 collector types), never free text, through
  `/api/community/profile`; the game and type show as chips under the name.
- **"Your profile is N% done"** with the next thing to add and a "Finish my profile" button, until all five parts are set; then
  the new "Profile complete" badge. Nothing opens by itself.

## 2026-12-11: The Premium plan card, its passes and the price-rise note are on the first screen

- **Owner, 11 Dec:** "the actual prices and plan and note that premium is increasing is at the very top so people can see it
  without scrolling … there should also be one off passes - it should look like how riftcompare does it"; "could be another
  tab here that says one off passes, and also have the note that premium is increasing soon there".
- **The card** (`PremiumPanel`): the price-rise note first (`PriceRiseNote`: Premium rises to US$5.99/month or US$49.99/year
  for new subscribers on 1 January 2027, the shared service's decision of 8 Dec, RiftCompare DECISIONS.md; hidden from the
  cutover, 31 Dec 13:00 UTC, on), then the tabs **Monthly / Yearly / One-off pass**, the price, the button, a "or a one-off
  pass from US$0.99" link to the tab, then the features. `?plan=passes` opens the tab (the way back from signing in to buy).
- **The passes** (`PassOffers`) are stacked rows, name and length on the left and one button carrying the price on the right:
  the three side-by-side cards squashed the price into the name and the button into three lines in the card's column.
- **The page** puts the card beside a short title on a desktop and straight under it on a phone; the sentence, features and
  comparison follow it. A member still sees their own card. No trials, passes never renew, Premium keeps ads, the cheapest
  price is never paywalled.

## 2026-12-12: Premium page review fixes (the plan stays on a phone's first screen; the card follows the price rise)

Review of the 11 Dec change that put the plan card, the passes and the price-rise note at the top of `/premium` (owner: "at the very top so people can see it without scrolling"), run at 390px and 1440px.

- **The plan card shows the new prices from the rise** (`usePremiumRisen`, `PLANS_RISEN`): from 31 Dec 2026 13:00 UTC the shared Premium service charges a new subscriber US$5.99 a month or US$49.99 a year, and the card kept saying US$4.99 and US$39.99 ("−33%") once the note had hidden itself. It now reads US$5.99, US$49.99, US$4.17 a month, "−30%" from the same instant. Still to do before then: the other places that spell the old price (`PREMIUM_PRICE_LINE`, the account hub line).

## 2026-12-12: Count Penny's taps; retire the Hot 100 nudge and the cart Add button

Owner, 12 Dec ("Go ahead I'll take your recommendations", on the what-works audit). Recommendations only came with numbers:

- **Penny** (components/MascotGuide.tsx) had `data-cta="mascot-example"` but nothing read it, so she had no data at all. Each example
  tap now sends `mascot` {k: tap}. Read on 19 Dec against home-page visitors; she is removed if fewer than 2 in 100 tap her (the
  same bar the ad placements had to pass on 3 Dec).
- **Hot 100 buy nudge** retired: buy clickers 14 with it vs 19 without (feature audit, 4 Dec). The component and its tests stay.
- **Cart "Add" button** off (`CART_ADD_ON`): about 130 adds and 60 checkouts in 30 days across five sites, and the 13-site A/B found
  no difference in buy clicks. Lines already saved still show on /cart.

## No pop-up ads for Premium members (owner, 2026-12-13)

A paying member wrote in, angry that a TCGplayer pop-up kept coming back. Owner: Premium members (plans, passes, lifetime and
granted Premium) never get a pop-up ad. `NoPopupsForPremium` wraps every pop-up surface (the takeover tests, the sale / eBay
pop-up card, the deals pop-up, the floating phone dock) and renders it only once the browser knows the visitor is signed out or
free. Price rows (eBay, Amazon, partners) and the in-content ad block still show to everyone: the 2026-12-02 "Premium sees all
ads" rule now excludes pop-ups. /premium lists "No pop-up ads". Ad test reads (takeovers, pop-up arms) now exclude members.

## 2026-12-13: an `ai_referral` event (owner: "get our prices cited in AI answers")

ChatGPT sent MTG Compare 58 visitors in the week to 13 Dec (Vercel referrers); `VercelPageViews` already keeps ChatGPT's
`utm_source`, but nothing said which page an assistant linked. `AiReferralTracker` (RiftCompare's and DexCompare's) now sends one
`ai_referral` event per session (assistant, landing path; `lib/ai-referral.ts`, which also reads Meta AI and `*.chatgpt.site`).
Nothing is stored beyond sessionStorage; no URL, page or robots change. RiftCompare's Monday report counts AI visitors per site
from Vercel's referrers. Read 3 Jan 2027. `tests/ai-referral.test.ts`.
## Christmas send-by dates on the gift guide (owner, 2026-12-14)

Owner: "position our sites with a good draw in strategy for last minute christmas gifts". From 1 to 24 December the gift
guide (`magic-sealed-gifts-under-50`) opens with "Will it arrive by Christmas?" (`content/guides/xmas-order-by.tsx`,
`lib/xmas-delivery.ts`, the same data file on every card site): the region's own national carrier's last recommended send
dates (USPS, Canada Post, Royal Mail, Australia Post, NZ Post, read 13-14 Dec 2026, linked), order two working days earlier,
and "too late to post?": the region's own stores (ask about collecting in person) and, in the US and Canada only,
TCGplayer's emailed gift card that can be scheduled for Christmas morning (placement `tcgplayer-xmas-giftcard`, labelled
Ad). EU and SG get the plain advice. From 14 December the home gift card reads "Last-minute gifts and send-by dates". No
new URL or ad slot (core update pending). Set the dates again each year only from the carriers' pages.

## 2026-12-13: Meta AI's crawler is allowed; every AI assistant's visits are counted

Owner, 13 Dec: "we need to get visitors from gemini, claude, muse, grok, etc. as well". Vercel's referrers (28 days to 13 Dec, all
sites) show ChatGPT far ahead, then Meta AI (l.meta.ai, ~32 visitors), Perplexity (~30), Gemini (~10), Claude and Copilot (1 each),
Grok none. Every site had blocked Meta's crawler (meta-externalagent) for cost since 2026-10, yet Meta AI, and its Muse agent
(Sept 2026), was already sending visitors. It joins `TRAINING_BOTS`: the whole site except the card pages (`/card-prices/*/*`), as GPTBot and ClaudeBot. `lib/ai-referral.ts` also counts Duck.ai, Poe, Kimi, Qwen, Doubao and Manus. `tests/robots-ai.test.ts`.
Grok fetches with ordinary browser strings, so robots.txt neither helps nor blocks it; Claude's search reads Brave's index; Gemini
and AI Overviews read Google's; Copilot reads Bing's. Those are worked on through search, not robots.txt. Bytespider stays blocked.

## 2026-12-14: q1, quiet paid text links on the product page (owner: "paid links in the most subtle of areas")

Owner, 14 Dec, after the eBay takeover test: "experiment with another form of ads … sometimes we can have paid links in the most
subtle of areas and people will be happy to click". The test kit's q1 (15-29 Dec, `lib/xp.ts`, `components/QuietLinks.tsx`): in
the "on" arm the product page gets three plain text links where a reader already looks for "where else": an "On TCGplayer ↗" chip at
the end of the jump links, "Also listed on TCGplayer and eBay" as Quick facts' last line, and one last sentence in About. TCGplayer's
own product page (tagged) or its tagged search, eBay's tagged search; each rel sponsored and marked Ad, no price of ours, never above
or beside the best price. "off" is the holdout (today's page). Placements `quiet-nav`, `quiet-facts`, `quiet-about`.
Goal: paid clicks per visit; guard: buy. Read sequentially (owner, 14 Dec: "reduce our conversion time"): from day 3 a daily look
calls it early only at p < 0.005, else p < 0.04 at the end (RiftCompare `lib/earnings/experiments.ts`). RiftCompare stays the
untouched control site.

## 2026-12-14: p1, "Open a virtual pack" on booster product pages (owner: "be bold … new formats, new concepts")

Owner, 14 Dec: hidden opportunities need bold tests of new formats, not small copy changes. Our own Search Console shows why this
one: across the network, tools and visual pages are the only non-brand pages that win clicks (Rift's pack simulator 8.9% CTR at
position 4.9, its signature-card gallery 24%), while text answer pages at the same positions get under 1%. The test kit's p1
(15-29 Dec, `lib/xp.ts`, `components/box-worth/PackOpener.tsx`, `lib/box-ev/opener.ts`): on the product page of a Play or
Collector booster product (box, pack or case) of a set with Wizards' published odds (today TRK, ECL, EOE), the "on" arm gets a card
under the buy box: one tap opens one virtual booster drawn from the same odds and TCGplayer US$ market prices as the box-worth page,
cards turned over cheapest first, then "This pack: US$x · the average pack: US$y" and "Get the real box · from <price>", which jumps
to this page's own price table. Nothing but the button is in the HTML: the odds and prices load on the tap from `/api/opener/<set>/
<kind>` (CDN, a day). A US$1+ card and every rare or mythic carry a name and TCGplayer's picture; cheaper cards show their outcome's
name. A game: nothing to pay, nothing to win, prices said to be before fees, never an eBay price, never converted. "off" is the
holdout. Goal: buy clicks per visit; guard: paid. Sequential read (from day 3, p < 0.005 early; else p < 0.04). `pack_open`
{k: open|again|prices|worth} counts the plays. If it wins: every set's odds as they are mapped, then Dex and TCG Prices.
## 2026-12-14: the MTG x Star Wars hub and its pre-order alert

Bill approved the untapped-demand research (14 Dec, "ok lets do it"); item 9 was a Star Wars hub. Lucasfilm and Wizards announced
Star Wars for Magic on 8 Dec 2026 for 2027, with no set name, date, products or prices. `/<region>/star-wars` (lib/star-wars.ts):
- No row in lib/sets.ts: a row needs a release date and Wizards has given only the year (stores already print "Ships August 2027";
  that is their guess). When Scryfall lists the set, set discovery adds it and `starWarsSets()` finds it by name, so the product list
  and the alert turn on by themselves. The page says "Date not announced" until then.
- The alert is a restock watch on RiftCompare's shared service for the feed item `watch:star-wars` (lib/alert-feed.ts): no price
  until a Star Wars product has an open offer in the region, then one email. Restock watches are never dropped for having no price;
  they still end after six months (mid-June 2027 for today's sign-ups).
- The page is useful today: what is confirmed (sourced), how many stores already list unfiled Star Wars pre-orders
  (data/sets/unknown-preorders.json), and today's cheapest prices for the last six Universes Beyond sets.
- Indexed in the US only (one copy in Google during the December core update); other regions noindex, follow, out of the sitemap.
  Linked from the release calendar while no Star Wars set exists. Events: `sw_alert_submit`, `alert_created` (surface star-wars),
  `sw_click` (target ub:<set> or set:<code>), all on a click, never on mount.

## Amazon: the build prices up to 700 ASINs a region (2026-12-15)

With 20 getItems calls per region, a build priced only 200 of the 642 known US ASINs, so most of our products' Amazon
rows fell back to a search link. ScentCompare's Amazon test read red and its searches were cut to US 300 / other 150
(Scent DECISIONS, 2026-12-15). Some of that freed headroom now goes to MTG: `BUILD_CALLS` is 70 (700 ASINs, about 70
seconds a region, most-compared first). AMAZON_BUILD_CALLS can only lower it. searchItems stays at US 400 / other 100,
because nothing is waiting to be searched. If the account's revenue-based limit starts answering 429, this is the first
number to cut.

## 2026-12-15 — Giveaway ticket multipliers and the network winners section

Owner (15 Dec): member and daily check-in give the minimum; Instagram follow 2x, Discord 3x, friend 5x, Instagram share 6x, Premium 20x;
one place with every site's winners, linking each site's giveaway. RiftCompare scores every point (its DECISIONS.md, same day); this
site's copy follows: the panel reads the round's numbers from RiftCompare's API (`weights`) and gains the Instagram follow box (the
entrant's handle, checked by hand on the winner, since Instagram can't list followers) and a "Multiply your tickets" ladder; the rules
and strip now state the streak check-in the Feb round actually scores (they still said +5). /giveaway gets a "Winners and giveaways on all
our card sites" section from RiftCompare's /api/giveaway/winners: the links to our other sites live only there, nofollow. Winners are
named only after they claim and say yes.

## 2026-12-15 — MTG takeover pop-up switches to TCGplayer (version 4)

Owner, 11:44 UTC: "can we make the tcgplayer pop up ads ebay on dex instead and the MTGcompare ones tcgplayer now? switch immediately
I want to do a quick A/B test beforee they switch off", then "deploy urgently". `TAKEOVER_NETWORK = "tcgplayer"`: the same pop-up,
timing, 5 s lock and end date (16 Dec 02:00 UTC), filled with TCGplayer sealed tiles: the product page's own product, products
viewed, then the rails' most popular and the newest sets' strip (`railTcgplayerTiles` + `tcgplayerTiles`, handed from the layouts by
`TakeoverTcgFeed`). Links are Impact-tagged under the new placement `tcgplayer-takeover`; prices are TCGplayer's US$ price, ≈
converted outside the US like every TCGplayer ad tile. Events carry v=4 and net=tcg, so the read compares v=3 (eBay, 11-15 Dec) with
v=4 (TCGplayer, 15-16 Dec) on shows, clicks per show and earnings (EPN mtg-* vs Impact tcgplayer-takeover sub ids). Pages outside
the region layout and landing page (blog, guides) have no TCGplayer pool and log k=empty. Released at once with `[owner-now]`.

## 2026-12-15: no hosted database: the data jobs keep their database on GitHub (as DexCompare)

Owner: "Mtgcompare database is 80% approaching limit should be migrate". Measured on Neon's control-plane API (TCGEmpire
maintenance `probe-databases`, 15 Dec 21:45 UTC): the `mtgcompare` project had used **4.08 of its 5 GB monthly transfer** in 15
days (about 0.27 GB a day, out around 19 Dec, reset 1 Jan) and only 4.7 of 100 compute hours. Visitors cost nothing (the site reads
`data/public/`); the burn was the jobs: ten import runs a day (four sealed, six eBay), each reading and exporting the whole
`sealed` schema (61k offers, 11k eBay rows) over the wire.

Options weighed: prune (nothing to prune: the schema holds current state only, ~5.5 MB compressed, and the bytes are reads, not
storage); a paid Neon plan (spend for no gain); rotating to another free project (`mtg`, 0 GB; it would fill again in ~18 days and
need rotating monthly, as RiftCompare does). Chosen: DexCompare's setup of 2026-11-23, live three weeks without trouble. Each job
gets a Postgres 18 service on the runner, `scripts/db-snapshot.sh restore` loads it from the branch `mtgcompare-db` (a data-only
`pg_dump`, every table's row count checked against the one recorded), the import runs, `save` dumps it back (the previous one to
`mtgcompare-db-prev`), then the export and publish run as before. The first run finds no branch and copies Neon's `sealed` schema
instead: that run is the migration. Both jobs now share the concurrency group `mtgcompare-data` (two at once would lose one's
writes). Cost: nothing; limit: GitHub's 100 MB file size (the dump is 5.5 MB; `save` warns at 45 MB, refuses at 90 MB).

Tested before merge with a branch-only workflow: the copy from Neon matched every table's count (Product 3,994, Offer 61,318,
ProductStat 8,486, StoreStat 852, EbayListing 11,254, EbayCallDay 8, EbayEmptyFeed 539), an export from the copy was byte-identical
to `main`'s `data/public/` (only `meta.json`'s time differed), and a save and reload round-tripped every count.

Neon is never written by this: its `sealed` schema stays as it was at the first copy (the rollback: revert this change and the jobs
go back to it; the next import refreshes its rows), and the old singles site's accounts in the default schema stay untouched
(owner, 19 Nov: not recovered). `PUBLIC_DATA_MODE=fallback`, if ever set in Vercel, would still read Neon's older rows for a read the
files cannot answer.

## 2026-12-16: Amazon card-care picks in the quick view

Owner, 16 Dec: "we need some more amazon links on riftcompare quickviews and our other sites". The card-care picks (sleeves,
toploaders, holders, binder, deck box: exact product-name searches, the market's own tag, an Ad label, the Associates statement,
no price, US/UK/CA only) now also sit in the quick view, under the price rows, never on a pre-order. A quick view is opened by the
visitor for that one product, the case the owner accepted for the Amazon row on 2026-11-06 (Associates Participation Requirements
(o), products closely associated with the page); uninvited pop-ups, strips and the phone dock still never carry Amazon. The quick
view has its own placement and sub-tag so its clicks read apart from the product page's. Read the placement's clicks 23 Dec and
30 Dec; remove it if under 20 clicks a week.

## 2026-12-16: Giveaway: one-tap "watch one price" after entering

Owner, 16 Dec: "work iteratively to improve the website until we are at 95% weekly usage". Of 73 December MTG giveaway entrants only 1
held a watch and about 5% used a site the week after; accounts with a watch come back about three times as often. The entered panel now
shows three of the visitor's region's most popular in-stock boxes (`/api/picks/<region>`, which now carries the product id) with the
product page's one-tap alert (10% under today's lowest). RiftCompare counts a sister alert as a watch for the free bonus from the
February rounds. Event `giveaway_watch` {k: shown|set|error} (added to lib/track.ts; the test's list also gains the missing `pack_open`).

## 2026-12-16: The takeover stays on, TCGplayer tiles leading, to 16 Jan 2027

Owner, 16 Dec 07:39 UTC ("action all of your recommendations … deploy it urgently"), after the 11-16 Dec read: human earnings
A$65/day against 43 before (Rift -5%), Google up; TCGplayer tiles 3.6% clicks per show against eBay's 0.4% (bot-heavy). Version 4
(TCGplayer) is kept as the lead, same rules, from 16 Dec to 16 Jan 2027; events carry v=5 so this period reads apart from the A/B.
`CORE_QUIET` now stops the takeover too, so the core-update switch is one flip; `PAUSED_HOURS` no longer moves the end.
## 2026-12-16: "Split this with friends" card on product pages (test x1, 17-31 Dec)

Owner, 16 Dec: "think of new ideas to draw customers in and retain customers and recommend our compare sites to a friend". Shared links
bring 7 to 26 visits a week across every site (growth report): people do not forward a price comparison, but they do forward a plan, and
box and case splits are arranged in group chats. Under the price table of a product with a fixed pack count of 6 or more
(`lib/packs.ts`), a card picks a group size (2-8) and shows each person's share of the cheapest in-stock STORE price (never a marketplace
row, never converted, rounded up, before postage) and their packs; one button sends the plan with a link to the product page. The size
rides in the `#split=N` hash (no function, nothing stored); a friend's link opens the card in either arm. Test kit x1 (off/on,
sequential, goal buy as the guard); word of mouth from `split` {k} and `share_visit` {medium: split}. Same files as DexCompare
(`lib/box-split.ts`, `components/BoxSplit.tsx`).
## 2026-12-16: k1, the first A/B/C test: a buy button in the quick view's cheapest-price box

Owner, 16 Dec: "use fable to research and implement more revenue boosting A/B tests" and "A/B/C tests could work as well with C
being a control". The test kit takes three arms now (`XpTest.arms` is a list; the boot script draws one of N fairly and hides the
others; `tests/xp.test.ts` pins a fair, sticky three-way draw). k1, 18 to 31 Dec, here and on DexCompare, read pooled: the quick
view's "Cheapest price" box names a price and a store with no button, although over half of all buy clicks start in that panel.
Arm `off` is today's box; `go` adds one large "View deal at <store>" button to that same offer (the row's own tagged link); `duo`
adds the button and, under it, TCGplayer (its price, or its search) and an eBay search as two soft buttons after an Ad label, never
called cheaper and under the cheapest. No Amazon (the quick view's Amazon row stays where it is). Why these: a top-pick box with
its own button raised sales per visitor 35% on an affiliate comparison page (Convertica), a sticky or hero call to action 8 to 25%
(Conversion Rate Experts), and h1's visible tile button won here on 11 Dec. Not on a pre-order. Exposure is a quick view that drew
the box (`QvHero`). Reads (RiftCompare `lib/earnings/experiments.ts`, sequential): `k1-go` on buy, `k1-duo` on paid with buy as the
guard, each against `off` alone at half the usual p bounds. `qv_hero` {k: "<arm>:<main|tcg|ebay>"} (added to lib/track.ts) counts
the box's own clicks. The quick view carries no other running test (q1 and p1 are on the product page). The winner ships as an
ordinary change; if neither wins the box stays as it is.

## 2026-12-16 — /cheapest-packs names booster boxes in its title and H1

Search Console (90 days to 13 Dec): "cheapest mtg booster box" 103 impressions at position 11.2 and rising (2.6 -> 5.7 a day,
position 9.4 in the last week), plus "cheapest mtg booster boxes" (17 at 12.4); Google shows `/us/cheapest-packs` for it. The page
already ranks booster boxes (overall top ten and a per-type section) but its title and H1 said only "booster packs". The title is now
"Cheapest MTG booster boxes and packs in <region>, per pack" (New Zealand drops ", per pack" to fit 60) and the H1 "The cheapest MTG
booster boxes and packs in <region>, per pack". URL, description, JSON-LD and body unchanged. Read in the 13 Jan gsc-queries.

## 2026-12-17 — Fetch TCG rows on card pages, Australia and New Zealand (owner: Fetch in more places)

Fetch TCG's referral programme now pays (A$30.87 from 24 referrals by 16 Dec, code BCOMPARE, 50% of Fetch's fees per new
customer for 6 months), and the owner asked for Fetch on more sites. Fetch sells singles only (no sealed), so on MTG Compare it
goes on the card price pages. `scripts/fetch-fetchtcg.ts` (every build, never fatal) reads Fetch's AU and NZ partner feeds with
`FETCH_TCG_API_KEY` and keeps Magic only in git-ignored `data/fetch-live/<au|nz>.json` (Fetch's terms forbid passing the feed on).
Fetch's game id for Magic is not documented to us, so the feed's game is chosen by set names: the game whose in-stock listings
mostly sit in a set we know (`pickGame`). A row needs the same set, collector number and full card name; two names on one
number is no row. The card page is one page for every region, so the row is drawn in the browser for Australian and New Zealand
visitors only (`FetchCardRow`), in Fetch's own A$ or NZ$, with an Ad tag, under eBay and TCGplayer; never the cheapest, a deal,
an alert or structured data. Placement `card-fetch`, buy_click retailer `fetchtcg`.

## 2026-12-17: the winter look, tested (wt1)

Owner, 17 Dec: the sites look dull for the winter festive season ("light blue and snowflakes ... we need to be constantly changing
until we optimize"). This reverses the 8 Nov "no snow, no palette swap" rule for a test only. `wt1` (lib/xp.ts, 18-31 Dec, sequential)
gives half of visitors a winter look, stamped on <html> as `data-xp-wt1` by the boot script before first paint: ice-blue surfaces by
day and midnight blue at night (only --bg, --surface, --raised, --line), a soft glow, a light CSS snowfall and a few still snowflakes in
the top band of the page (pointer-events none, still under reduced motion), and Penny in a hat and scarf. Prices, buttons, the
best-price mark, paid rows and every size are untouched (tests/winter.test.ts). Shared block `winter-wt1` in globals.css, the same on
DexCompare, MTG Compare and TCG Prices. Goals: buy clicks per visit, then `deep` (a second page in the visit, the opposite of a bounce),
sign-ups and returns. It ends on 1 January by itself; a new-year look follows on its own.
## 2026-12-17 — Market Insights: back-tested price signals from store prices only (owner: "projections")

The owner asked for a Premium "projections" feature: which products will rise, Bloomberg-style. `/<region>/insights` (noindex,
force-dynamic) shows three signals, each beside its own back-test on that market's history: **under its 28-day level** (7-day median
of the cheapest in-stock store price 10%+ below 28 days ago, 2+ stores), **stock thinning** (stores holding it fell to 70% or less,
at least 2 lost, from 3+) and **ran up** (15%+ above 28 days ago, shown as a caution). Rules live in `lib/insights.ts`, pure and
pinned by `tests/insights.test.ts`.
- **Inputs are our own store prices only.** eBay's API Licence forbids using its data "to suggest or model prices" (9.5) and ML (9.10);
  TCGplayer's API terms forbid derivative works and commercial use beyond promoting TCGplayer; Amazon prices may be kept 24 hours.
  `price-history.json` mixes in TCGplayer's marketplace, so a new `data/public/store-history.json` (`lib/store-history.ts`) records the
  cheapest in-stock independent-store price and store count per product and market every export, excluding tcgplayer/ebay/amazon/
  cardmarket/fetch rows. Backfilled from git (`scripts/backfill-store-history.ts`) from 23 Oct 2026.
- **No signal without evidence.** Back-test: non-overlapping 7-day origins, "rose 10%+" vs every eligible product (US$10+). On 17 Dec
  "under its 28-day level" beat the baseline in all seven markets (US 7% vs 3%, NZ 45% vs 6%), stock thinning in US and CA, ran up never;
  only 3 periods, so the page says how thin the evidence is, shows Wilson 95% ranges and how often each fell 10%+. A full regression
  model was tried in research and did worse out of sample than the simple dip rule; not used.
- **Scoreboard.** Every day's calls (25 a kind a market, one per product per 14 days) are written to the public
  `data/public/insights-calls.json` and scored a week later on the page, misses included.
- **Premium inside the existing plan** (no new tier until the evidence has 6+ periods, re-decided ~18 Feb 2027): free visitors see the
  top 3 rows of each signal; members see all and a product-type screen. Lock funnel `market_insights`, events `insights {k}`.
- "Not financial advice" on the page; never "investment", never a promised return; the cheapest price is never gated.

## 2026-12-17: link-or-leave retired; L'Atelier TCG back on

Owner, 17 Dec: "take your recommendation ... fix it based on what actually works now". The rule that a store listed on request
must link back or be removed is over: store links sent about 21 visitors in 30 days across our sites, and a link required in
exchange for a listing is a link scheme in Google's spam policies. L'Atelier TCG (removed in #474) is listed again and its
/ca/stores page is live. `RETIRED_STORES` stays (empty) for any future removal. Stores are now asked for an affiliate code, a
shopper discount code, a post to their followers and Spotlight; a link is welcome, never a condition.

## 2026-12-17 — f1: paid rows first, the cheapest store, then "Compare N more stores" (A/B)

The owner (17 Dec): about 80% of buy clicks should go to eBay, TCGplayer and Amazon, "we're giving the other ones too much room".
Vercel buy clicks 3-16 Dec: 48% of MTG's (and 42% of Dex's without the pop-ups) reached a paying row; the store rows under the
paid rows took the rest, most of it in the quick view (654) and the product table (412). Test `f1`
(lib/xp.ts, 18 Dec to 1 Jan, sequential, goal paid, guard buy): arm `fold` draws every price list (product page and quick view)
as the paid rows, then only the first store you can buy from in the visitor's ranking (the cheapest, with its price, badge and
button untouched), then "Compare N more in-stock stores", which opens the rest (and the tools bar) in place. Nothing is
re-ranked or renamed and the cheapest price is always in view, so the list stays honest. The list is drawn once for both arms:
the boot script now also marks `<html data-xp-<id>="<arm>">` and globals.css (`.f1-rest`, `.f1-more`) folds by CSS before the
first paint, so the server HTML, the CDN copy and the JSON-LD counts are the same for everyone and nothing shifts. Event `f1`
{k: "open"} counts the fold opened. If `fold` wins on paid clicks per visit without losing past the guard, it ships to every
card site; if paid clicks only move without rising, the control stays.

## 2026-12-17: the language in a store's URL handle

A batch check after the One Piece "wrong cheapest box" report (OP Compare and TCG Prices, same day) found 11 in-stock MTG rows in
another language whose title read as English: the shop's URL handle said Japanese (game3's Ikoria), German ("-de", cardknights'
"Der Hobbit"), French (vegastore "-fr"), or ended in Chinese "copy" (kadoone's duplicated listings, often another product).
`foreignByHandle(url, title)` in `sealed-title.ts` refuses such a row in `rowsFromReads`: a CJK character in the handle, or a
language name or a trailing language code there (never "it"/"es", and not after "the"/"of", so "the-eyes-have-it" and a truncated
"dune-the-de" stay). A title that says English outranks the handle, since shops copy a listing and keep its old handle.
## Flagship sites link each other from the home page (owner, 2026-12-17)

Bill: "our flagship website should have some really, really strong links to each other … like Dex Compare on the homepage, somewhere
near the top … also play MTG, check out MTG Compare", and the same between RiftCompare and OP Compare. This reverses, for the five
flagship card sites' home pages only, the 2026-11-19 core-update pass that left `/our-sites` in the footer as a page's one family link.
`FlagshipSisters` draws one thin row of chips under the hero ("Also play Magic? **MTG Compare** →"), one sideways row on a phone, so
nothing paid or priced moves off the first screen. Picks: Dex → MTG, OP, TCG Prices; MTG → Dex, Rift, TCG Prices; Rift → OP, Dex,
TCG Prices; OP → Rift, Dex, TCG Prices; TCG Prices → Dex, MTG, Rift, OP. Why home pages only: a block on every product, set or browse
page is the sitewide mesh Google reads as a link network; one block on five home pages, with anchors that say what each site is,
is a recommendation. Card side only (two-sides rule), plain followed links to each site's own home, the same for Premium members,
no new URL. A click sends `cross_site_click` {from, to}; read clicks per site pair on 31 Dec 2026 and drop a pair that earns no clicks.

## 2026-12-17 — A member still sees the plans on /premium

Owner, 17 Dec: "for all our sites we should still have the prices and page home despite saying you're premium so people have
the option to change plans etc". A member saw only their membership card. Now the plan card (Monthly / Yearly / One-off pass,
today's prices) sits under it, their plan marked "Yours" (read from the shared service's `api/sister-premium/plan`). A member
checkout would refuse never gets a checkout button: their plan reads "Your current plan", a monthly plan gets "Switch to yearly"
(an in-place Stripe update through the same route, never a second subscription), anything else opens billing. A pass holder,
whom checkout accepts, keeps the ordinary buttons and the price-rise note; nobody already paying sees that note. Passes a member
cannot buy show as prices only. `tests/premium-member-plans.test.ts`; RiftCompare DECISIONS.md, 2026-12-17.

## 2026-12-18: The home's first tab is booster boxes and cases

Owner, 18 Dec: "Lets just change it to boxes for now and see how it performs in 7 days" (for every card site, no 50/50), and "cases
are important". The home's in-stock shelf opens on a new first tab, "Boxes and cases" (`boxesAndCases` in `lib/data.ts`): in-stock
Play and Collector Booster Boxes and their cases, the newest set first, inside a set its Play case, Play box, Collector case, then
Collector box, eight at most. Most popular moves to the second tab. Every visitor gets it; it is read as a before/after (buy and
paid clicks per home visitor, 7 days after the release against the 7 before) on 25 Dec. The Dex/MTG tests running to 31 Dec sit on
product pages, not the home, so they are not disturbed.

## Bot traffic and the analytics bill: scripted browsers send no events (2026-12-18)

Owner, 18 Dec: "follow the same principle that TCGplayer uses, like their type of bot protection". Read from TCGplayer's public
responses that day: every page is one static app shell served from CloudFront (`x-cache: Hit`, the same ETag on the home page
and a product page), so a bot costs them a cache hit; prices load from separate APIs behind their own protection. Nothing a bot
does on a page touches anything billed per request. Here the closest billed-per-request line a bot reaches from a page is Vercel
Web Analytics: the 15-18 Dec billing export showed MTG 47,546 events (US$1.43) and Dex 34,871 (US$1.05) in four days, while
scraper fleets running real Chrome had already inflated MTG's visitors ~10x (26 Nov) and its ebay_pop "seen" counts.

So `<Analytics beforeSend>` drops every page view and custom event from a browser that is scripted (`lib/automated-browser.ts`):
`navigator.webdriver` is true (WebDriver/CDP automation, never a person) or the user agent names itself a crawler, script or
headless browser (Rift's `lib/bot-click.ts` list, Cubot taken out). It ONLY decides what analytics sends: no link, affiliate tag,
click, redirect or page changes, nothing is challenged, and every in-app, privacy and old-phone browser still counts
(`tests/automated-browser.test.ts`). Expect visitor, buy_click and A/B "seen" counts to drop slightly from the first release that
carries it: the drop is bots that were never people; compare tests within one side of that date.
## 2026-12-18: Boxes and cases everywhere (ranking, 80/20 holdout, tier tracking, rails, search)

Owner, 18 Dec: "boxes and cases everywhere", planned by Fable, built in one pass; Rift Compare holds the reader and the shared files
(TCGEmpire DECISIONS.md, same day; DexCompare's entry has the same shape).

- `lib/sealed-rank.ts`, `lib/bx-boot.ts`, `lib/bx.ts`, `lib/ad-seen.ts` are byte copies of Rift's.
- The programme holdout (`bx-arm`: 80% on, 20% hold, 22 Dec-16 Jan, then 5%) boots in `<head>`; `bx-only` blocks hide for the hold.
  `bx`, `ad_seen` and `buy_tier` {k: case|box|bundle|other, placement} join lib/track.ts's allowlist. The tier comes from a
  `data-tier` wrapper or the product page's own slug.
- Side rails and the phone strips: the popular SET first, then case, box, bundle (`boxFirstTiles`), replacing strict popularity
  (2026-12-08) there; on a set page that set's case and box come first. The takeover's TCGplayer feed keeps the most popular ten, as
  before (another thread owns it).
- Search: a query about one set leads with that set's case and box from the whole index, TCGplayer-open only, at most two
  (`lib/search-box-first.ts`), "on" arm from 22 Dec.
- No guide box here yet: MTG's guides name product types, not sets. cm1 (2-15 Jan) and the 2 Jan gated items come later.


## 2026-12-18: Boxes and cases in price alert emails (W9)

Owner, 2026-12-18: "boxes and cases everywhere". The alert feed (`/alert-feed.json`) gives a box, ETB or bundle item an optional
`c`: the id of its same-set case, itself an item of the feed (lib/case-link.ts pairing). RiftCompare's shared alert email then adds one
line under a fired box alert: the case's own lowest in-stock store price in that region and a link to its page (utm `email-case`).
No count or per-box figure is claimed; no extra email is sent.

## 2026-12-18: cm1, the case line under a box's paid rows (A/B, 2-15 Jan 2027)

Owner, 2026-12-18: "boxes and cases everywhere" (plan W2; pooled with DexCompare, reader TCGEmpire experiments.ts `cm1`). A box's price
list on the product page and in the quick view carries one line under the paid rows for the "line" arm: "Case of N: $X at TCGplayer
(≈ $Y a box) · Ad", straight to TCGplayer's own listing of the same set's case (`lib/case-line.ts`, `components/CaseLine.tsx`,
placement `case-line`). The case is `caseFor`'s; its price is TCGplayer's US price shown as `tcgAdPrice` (≈ local currency outside
the US); N and the per-box figure only when the case's own title states the count, so most cases show their name instead.
Exposure: a box list that could draw the line, both arms. Rows and their order never change; pre-order lists get no line. It starts
the day after f1 and k1 end. Ship rule: paid up with buy flat or up; remove if paid is not up or buy falls.
## 2026-12-18: "Still looking at …?" return card (boxes and cases programme, W4 step 2)

Bill's idea in the plan: remember what a visitor looked at and show it again. From 2 Jan 2027, for the programme's "on" arm only
(`bx-only`), a sealed product page remembers itself in the browser (`lib/bx-last.ts`, localStorage `bx-last`, the last 5, product
slug, name, own-page link and photo; no cookie, nothing sent anywhere). On a later visit (the newest entry 30 minutes old or more)
the sealed browse page and the type pages show ONE inline card above the grid (not the home page: its boxes tab is another thread's): "Still looking at <product>?" linking its own page.
No price is claimed (a stored price can be days old; today's is one click away). Inline, never a pop-up, so it is outside the
one-prompt rule. An inline boot marks `<html data-bxl="1">` before paint so CSS reserves the card's height (CLS 0). Placement
`return-card` (ad_seen), event `return_card` on click. Remove (plan W4): under 20 clicks a week network-wide after 14 days.
The rail's last-viewed first tile (the other half of W4 step 2) is not built here: the rails draw TCGplayer's own tiles, and a
product the visitor viewed is often not among them.

## 2026-12-18: Advertising prices cut to the rate rule (owner: "way too expensive ... around $50 a month")

The copy in `src/lib/advertise/` follows RiftCompare (TCGEmpire DECISIONS.md, same date): Bronze US$1.50 per 1,000 monthly
visits, ending in 9, min US$19 (Silver 2x+1, Gold 3x+2, all nine 40% off); single listing US$19 a week; Store spotlight US$49;
shops may pay on results through their own affiliate programme. Prices only change in RiftCompare first, then here byte-for-byte.

## 2026-12-18 — tg1: the TCGplayer row glows (A/B)

Owner, 18 Dec: "TCG player is our biggest lever … the price rows should be more focused on TCG player. Maybe TCG player can have a bit
of a glow." 1-17 Dec here: TCGplayer A$425 tagged from 841 clicks (A$0.51 a click) against eBay A$141 from 487 (A$0.29); the takeover
has been TCGplayer since 15 Dec (12-18 Dec tags: TCGplayer takeover A$49.45 from 5 orders, eBay takeover A$0). tg1 "glow" gives
li[data-row="tcgplayer"] a soft blue wash, a blue left edge and a ring on its button (CSS only, nothing moves, the Ad tag stays). The
calm-palette rule gives way for this row only, by the owner's ask. Goal TCGplayer clicks per visit, guard paid; 19 Dec to 2 Jan,
sequential, pooled with Dex and TCG Prices. eBay's untagged phone-app sales are why it is a guarded test, not a switch.

## 2026-12-19: calmer pop-ups (owner)

A visitor wrote that a site of ours was "really annoying … mandatory pop up ads, with countdown timers … avoid it". The owner: "make
the pop-ups less mandatory … like 3 seconds". The takeover pop-up now locks its close button for 3 s (was 5), shows at most every
second page, never comes back on a page after it was closed (the 45-60 s same-page repeat is gone), and shows at most 6 times a visit
(was 8-12). Holdouts, Premium exclusion and the window are unchanged. Events carry a new settings version so the old and new periods
read apart.

## 2026-12-19: Set-launch reveal hubs on pre-order pages

Owner, 19 Dec (traffic plateau, picked "Hubs + weekly movers + Reddit"): while a set is on pre-order, its pre-order page also shows
"<set> spoilers: every card revealed so far" (`lib/reveals.ts`, `components/RevealHub.tsx`): every card of the set and its Commander
decks that the card import holds (`data/cards/sets/<slug>.json`, TCGplayer via TCGCSV), newest first by the day the import first saw
it, the dearest priced ones picked out, each tile to its card page. The set page links to it. Nothing is typed by hand, so Nauctis
(25 cards on 19 Dec) and Marvel: Darkhold Destiny (12) fill in as TCGplayer lists cards. No title, URL or robots change; card pages
stay out of Google (`CARD_PAGES_IN_GOOGLE`), the pre-order page is the indexed one.
## 2026-12-19: pb1, the phone deals bubble against the pop-up (owner)

Owner, 19 Dec: "a little bubble in the bottom left ... TCG player deals ... you can also have the three dots and you can just
dismiss that ... we shouldn't include it when we have pop-up ads ... It's either the pop-up ads or that ... do it on our flagship
websites ... make sure like it's pretty beautiful."

- **The test.** pb1, 20 Dec 2026 to 2 Jan 2027, phones (<768px) only, while the takeover runs, on RiftCompare, DexCompare, MTG
  Compare and TCG Prices. Arm `popup` (control) keeps the toned-down takeover (k3) exactly as it is; arm `bubble` gets NO pop-up and
  instead, from the visit's 2nd page, a "TCGplayer deals" pill bottom-left (`components/DealsBubble.tsx`, the same file on all four
  sites; rules in `lib/deals-bubble.ts`). A tap opens a bottom sheet of TCGplayer's sealed deals, cases first, then boxes; the ⋮
  menu hides it for the visit or for good. Desktop and each site's existing holdout (Rift 20%, Dex and MTG 10%) are untouched;
  TCG Prices' takeover has no holdout.
- **Rules it keeps.** TCGplayer only (no Amazon, no eBay), labelled Ad, rel sponsored; never on the landing page; never while
  typing, over another dialog or over the phone ad dock; never for Premium (inside `NoPopupsForPremium`); stays dismissed; fixed
  and slid in from off-screen, so no layout shift and nothing in the page's flow; lifts itself above a fixed or floating bottom menu.
  Light or dark is read from the page's own background.
- **Exposure and goals.** Exposed: a phone in the test on its visit's 2nd page, both arms; `deep` on its 3rd. Goal paid; guard buy;
  `deep` and `back` (return within 14 days) answer Bill's retention worry. SEQUENTIAL (daily look from day 3, early call at
  p<0.005 with 100+ hits). Reader: TCGEmpire `experiments.ts` lines `pb1` (Dex + MTG + TCG Prices pooled, event `xp`) and `rc-pb1`
  (Rift, own coin `pb1-arm`, event `rift_pb1`). Bubble events: `bubble` {k: shown|open|close|click|dismiss|empty, v}.
- **Ship rule.** Bubble wins if paid clicks per exposed visitor hold or rise and buy, deep and back do not fall: then the bubble
  replaces the pop-up on phones. Otherwise the pop-up stays and the bubble is removed.

## 2026-12-19: Singles back on the pages people visit: chase cards on product pages, card prices in the menus (owner)

Owner, 19 Dec: "If CCG individual cards is number 1 in search on eBay shouldn't we put some focus on those? … bring back some of
the singles features". The card pages never went away; they were cut off from visitors. Since 10 Dec they are out of Google
(`CARD_PAGES_IN_GOOGLE`), and no menu linked `/card-prices`: the hub drew 38 visits in the 28 days to 19 Dec and no card page reached
10 (data/demand.json), while product pages drew 12,657. The singles money that exists is eBay's and high-ticket: the network's
biggest untagged eBay commissions in the 30 days to 18 Dec were singles bought after a visit (Gaea's Cradle CGC 9 A$69, raw A$58,
Lumra raised foil A$55), and 91% of TCGplayer commission comes from sealed pages. So singles go where the visitors already are:

- **Product pages** carry "The cards worth pulling from <set>" (`components/ChaseCards.tsx`, ported from DexCompare 2026-12-07): the
  set's five dearest cards from `top.json` (TCGplayer market price, US$, the dearest finish), each linked to its card page, with a
  TCGplayer link, an eBay search and, for a card worth US$20 or more, eBay US's graded copies (CCG cards, Graded = Yes). Placements
  `product-chase-tcgplayer`, `product-chase-ebay`, `product-chase-graded`. Under the price history, never beside a buy button.
- **Both menus link card prices**: the phone menu's "Card prices" group and a second column in the Deals mega menu (most valuable
  cards, rising card prices, card search).
- **Not changed:** card pages stay noindex and out of the sitemap, and the back-catalogue release holds to 15 Jan 2027; no URL,
  title or robots change. Whether card pages go back to Google is the owner's call after the December core update settles.

Read on 2 Jan 2027: clicks on the three placements (Vercel buy_click by placement), `/card-prices` visits, EPN `product-chase-*` sales.

## 2026-12-19: Singles back in the TCGplayer ads, one tile in three (owner)

Owner, 19 Dec: "we need some popular single cards in the ad listings … It should be a 1:2 split between singles:sealed on the ads."
This replaces the sealed-only rule of 2026-12-08 for every TCGplayer ad that lists products: the side rails, the phone top strip and
phone strip, the takeover pop-up, the deals bubble, the landing banners and the in-page strips. `lib/ad-singles.ts` deals the cards in:
positions 2, 5, 8 … are singles, so any three tiles hold two sealed products and one card. The cards are the chase cards
(data/cards/top.json) of the sets whose sealed product is most viewed right now, round-robin across those sets, US$10-500 at
TCGplayer's market price, one printing per name, each linking to its TCGplayer product page through Impact. A set page puts its own
cards first; the boxes-first pin reorders only the sealed tiles. Every card tile reads under the "-single" twin of its surface's
placement (`gutter-tcg-single` …), so card earnings stay attributable. The eBay strips stay sealed: the eBay feeds hold no
single-card listings and adding them would spend eBay calls. Tests: `tests/ad-singles.test.ts`.

## 2026-12-20: Guides back on the home pages, under the products (owner)

Owner, 20 Dec: guides are "our biggest lever to get visitors … I see a lot of sites putting it on the homepage … very easily
accessible". This reverses the 2026-11-13 removal of the guides list from the home pages, but keeps that decision's point: products
first. `HomeGuides` (`components/home/HomeGuides.tsx`, picks in `content/guides/home.ts`) is the second block of the landing page and
of every region home, right after the in-stock products and their one ad block: four guides with real product photos (photos.ts), a
swipe row on phones, four across on a desktop, newest indexable guides first (a pinned analysis can lead). Plain links, server-drawn.

## 2026-12-20: The pop-up has no timer at all (owner)

Bill, 20 Dec: "I think it's scaring a lot of people away from our websites … maybe make it more subtle … maybe we even just get rid
of the timer altogether." `CLOSE_LOCK_MS` goes from 2000 to 0 (`TAKEOVER_VERSION` 8, #558): ✕, Escape and a tap outside close it the
moment it opens, and the dim is lighter (50%, was 85%). When it opens is v7's (never the landing page, the visit's 2nd and 4th page,
at most 2). The quieter format he means by "like YouTube" is the phone deals bubble already in test against the pop-up (pb1, 20 Dec
to 3 Jan); if it wins, it replaces the pop-up. Released at once with `[owner-now]` on his "Deploy anything urgently" (20 Dec 04:35
UTC): #558's own release fell inside the 12-hour gap. Never put a countdown back without the owner.

## The store fold test (f1) ended: every store shows (owner, 2026-12-20)

The owner, 20 Dec: a price comparison site must show every store, not only eBay and TCGplayer; people should be able to click
the other store prices without pressing "show more". f1's fold arm (18 Dec) hid every store but the cheapest behind "Compare N
more stores" for half of visitors; its end in `lib/xp.ts` is now 2026-12-20T06:00:00Z, so the boot sets no `data-xp-f1` and the
full list shows. Released at once on the owner's "Deploy anything urgently" ([owner-now]). Never hide store rows behind a click
to raise the paid share again.

## 2026-12-21 — Launch fortnight: Nauctis launch alert and launch board

Owner's yes to the launch fortnight (Nauctis out 5 Feb 2027). The pre-order page carries a launch alert (`LaunchAlert`) on
RiftCompare's shared service for the feed item `launch:<set code>`, which `buildAlertFeed` publishes ONLY after the street date
and for 45 days (`lib/launch.ts`): the cheapest in-stock Play Booster Box price per region. So a pre-order never fires it. Where
Wizards published a US MSRP for the box (`lib/rrp.ts`) the US alert is a price alert at that MSRP; elsewhere (Nauctis has none)
a back-in-stock watch, and the form says no MSRP is published. After release the page shows a launch board (in stock / sold out /
cheapest / vs MSRP per product, from the last run) for the same window. Events `launch_alert_submit`, `alert_created`
surface=launch. Gate: the Rift Legacy signup's 150 by 29 Jan. tests/launch.test.ts.

## 2026-12-21: Losing A/B arms cut early (owner, 2026-12-20)

Owner, 20 Dec: "if they're significantly underperforming, we need to cut them early ... the one that fucked everything up is not
the answer." Under the cut rule (a variant 20%+ under the control on paid or buy clicks at p < 0.01, TCGEmpire experiments.ts
`harmOf`), two tests end now and everyone gets the control: wt1, the winter look (buy clicks per visitor 48% lower pooled, 64% on
Dex, a second page 37% lower) and tt1, the "or TCGplayer $…" tile line (buy clicks 49% lower, paid 38% lower; Dex and MTG only).
Their `end` in `lib/xp.ts` is 2026-12-21T02:00Z; past it no boot draws an arm.

## 2026-12-18: Address-bar search (OpenSearch)

Bill asked how to get people to check us instead of Google. `/opensearch.xml` (lib/opensearch.ts, one static file) and a
`<link rel="search">` in the root layout let Chrome, Edge and Firefox add the site as a search engine (type the address,
press Tab, search). The template is the page the site's own search box opens, tagged `utm_source=browser-search` so these
searches are counted (Vercel query params). No suggestions endpoint: it would be a function per keystroke.
## 2026-12-21: Technical SEO audit: redirects that shadowed live pages, and links to 404s (owner's audit brief)

A production build crawled locally (all 3,244 sitemap URLs, every internal link on them) found the indexing rules sound (one canonical
per page, self-referencing and absolute; reciprocal hreflang; no noindex URL in the sitemap; query strings never indexed; Product
JSON-LD only with open offers and always matching the visible price) and four real bugs, fixed here:

- **Old-site redirect rules caught live pages.** `/methodology` and `/feedback` were in the singles site's `→ /about` rules, so the
  footer link on every page and a sitemap URL 308'd to /about; and `/:region(au|uk|ca|eu|sg)/sealed/:slug+` caught the browse pages'
  own `/sealed/page/<n>`, so page 2 and on in five regions went back to page 1. `tests/seo-audit.test.ts` now fails when any redirect
  catches a page that exists (the (site) pages, every region route in every region) or a static sitemap URL.
- **Followed links to 404s.** "Goes with this" (gw1) draws TCGplayer's US tiles and linked `/<region>/p/<slug>` in every region: about
  200 links to products with no page outside the US. The name is now a link only where the product has a page in that region
  (`setSlugsWithPage`). The set timeline guide linked sets a region lists nothing of, and the NZ/SG home's "All booster box cases"
  linked a cases page those regions do not have. The region switcher's own 404 links were already nofollow (RegionSwitcher.tsx).
- **Two identical BreadcrumbList blocks** on the card-price pages and /compare-magic-sealed-prices: `<Breadcrumbs>` already emits it.
- /advertise had no og:image (its own openGraph replaced the root's).

Left as they are, on purpose: the "middle" product tier stays indexable and out of the sitemap (index-tiers.ts); regional copies of a
guide share a title (they are hreflang alternates); titles and descriptions untouched (core-update freeze to 25 Dec).


## 2026-12-21: Amazon card-care picks switched off (owner: get rid of what performs badly, it "repels people")

The accessory picks (strip above the price table, quick-view row, the older card under the rows) drew about 0 recorded clicks
in the 6-20 Dec non-row ads read, while every pick took space beside the prices. `AMAZON_PICKS_ON = false` in
`lib/amazon-accessories.ts` turns every one off through `showsAccessories`; `accessoryEligible` keeps the old market rule and
the render tests skip while it is off. Set it true to restore. Amazon rows in the price table are unchanged.

## 2026-12-21: gb1, "Open the set" on set guides (owner: "there are things ads that we should start putting on the websites just as a test")

The 13 guides about one set (`GUIDE_SET` in components/GuideSetBox.tsx) get the set's case, then its booster box, on TCGplayer under
their contents, TCGplayer's price as the button, labelled Ad, placement `guide-box`: ported from DexCompare's guides. A kit test
against a holdout, 22 Dec 2026 to 5 Jan 2027, sequential; goal paid then tcg, guard buy, and the whole visit decides (TCGEmpire
experiments.ts). The page reads TCGplayer's tiles only while the test runs. tests/gb1.test.ts.

## 2026-12-21: the top banner ad is gone, and phones see the products sooner

Owner, 21 Dec: a visitor opened the site on a phone and saw "a search bar and 21 things I could either click or toggle" before any
product, which "made me not want to delve further"; then "The top banner ad … adds nothing … we probably should just get rid of it
completely". The compact top ad strip of 2026-12-10 is switched off for good (`PHONE_TOP_ON = false`, the same switch pattern as the
other ad switches; set it back only with the owner). It is not moved anywhere else: phones keep the price rows' paid links and the
quick views. Where the home hero had extra rows on phones (the season line, Penny's "Try" chips, the market flags, the rating line and
the sister-sites row), they now show from md (768px) up only, so a phone shows the title, the search, one row of ways in and then the
products. The header keeps the market switcher and the search.

## 2026-12-22: Nothing uninvited floats over the page any more (owner: "I want all the intrusive stuff removed")

After the pop-ups (2026-12-20) and the top banner (2026-12-21), a live check of every site still found cards that open on their own
over the page. Off here behind a hard `false`: the sign-in/giveaway slide in the corner (`SIGNIN_CORNER_ON`), the return nudge card (`RETURN_CARD_ON`) and the deals bubble, db1 ended early (`DB1.end` 2026-12-22T01:00Z). What stays: ads inside the page (price-table rows, in-page rows and
strips), the bottom nav, the product page's buy bar, and alerts or sign-in a visitor asks for. Turn any back on only with the owner.

## 2026-12-22: Visit signals: steps to a buy click, real page speed, searches that find nothing (owner: "collect more data and keep improving")

We counted buy clicks and page views but not where a visit stops, and robots that only load a page hid it. One visit in three now
sends (`lib/visit-signals.ts`, `components/VisitSignals.tsx`, the same files on DexCompare, MTG Compare, TCG Prices, OP Compare and
RiftCompare): `visit_step` {k: "<phone|desk>:<landing page>:<step>", w: 3}, each step once a visit (`act` is the first real tap, key,
scroll or mouse move, so rates are out of people), and `page_speed` {lcp, inp, cls}, bucketed, once a visit for the page it landed on.
Searches that find nothing reach Vercel on every one of the five, through `missWords`, which sends nothing when the words hold an
email address or a long number. No id, no URL, nothing kept past the tab, no visible change. RiftCompare reads them once a day into
the Monday report's "What the data says, what we change" list. Never add a step or page class without keeping every key under 100
(Vercel answers 100 groups a query; `tests/visit-signals.test.ts`).

## 2026-12-22 — Statically prerendered pages never answer HTTP 500 on refresh; regional copies name their country

Bill: a full SEO and AEO audit, shipped now; page visitors are the first priority.

- **HTTP 500 on refresh.** `ensureLiveData()` read the live manifest with `fetch(..., { cache: "no-store" })`. When a sitemap or
  another statically prerendered route regenerated, Next threw "Page changed from static to dynamic at runtime": the first request
  (Bingbot on the sitemaps) got a 500. It now uses node's own http client, which Next does not patch
  (`tests/live-data-static.test.ts`).
- **One title for four to seven copies.** Guides, tools and hubs offered in several regions shared one `<title>` and one meta
  description. Outside the US they now name the country (`lib/regional-copy.ts`, `tests/regional-copy.test.ts`); the US copies, the
  visible headings and the URLs are unchanged.

## 2026-12-22: No "View deal at <store>" button in the quick view; test k1 ended

Bill, 22 Dec, with a screenshot of Dex's Chaos Rising quick view: "we should get rid of the 'view deal at' on all the quickview opens as
that takes up too much space and diverts away from ebay / tcgplayer price rows. Same for all the other sites mtgcompare included".

- The cheapest-price box is text again: price, store, shipping and the total. The large button and the "Also on TCGplayer / eBay"
  buttons under it (test k1's "go" and "duo" arms) are deleted, not switched off. The live eBay listings and every price row stay.
- k1 ended on his decision, not by a rule: on 21 Dec "go" led on buy clicks (53% vs 38% of visits, p about 0.008, not yet a call) and
  "duo" was flat on paid clicks (16% vs 19%). The reader (RiftCompare `lib/earnings/experiments.ts`) prints it as ended by the owner.
  Watch buy clicks per quick view in the weekly read. `tests/quickview-no-hero-button.test.ts`.
- Released out of turn on 22 Dec: the owner chose "Release now on all three" on the decision card (`[owner-now]`).

## 2026-12-21: The median on the delivered basis under "Price + shipping"

Reddit feedback (owner's reddit-feedback.md, item 3: "show the median alongside the low on the same cost basis"). Under "Price +
shipping" (the default) the best-price card's headline is a delivered total, but its "X% below the median" badge and its "Median
in-stock price" line were item prices. Now, in that ranking, both use the median DELIVERED total of the in-stock stores whose
shipping is measured (`medianDelivered`, lib/shipping-rank.ts; 3 or more such stores, else no figure), worded "median delivered
price … with measured shipping". Stores with unknown shipping are left out, never counted as free. Under "Price" nothing changes.
MSRP stays compared with the item price. The deals page and JSON-LD keep the item-price median. `tests/median-delivered.test.ts`.

## 2026-12-21: Price trust from the Reddit feedback (owner's reddit-feedback.md, items 2, 4 and 5)

Readers on r/mtgfinance saw "$94 become $108 at TCGplayer", could not find an advertised Star Trek box and said cheap stock had sold.
What changed, and why:

- **Stock goes "not checked recently" after 24 hours, not 72** (`OFFER_STALE_H`). The import reads every store every six hours, so 24
  hours is four failed reads in a row; at 72 (Rift's number from when it read twice a day) a store whose reads had failed for two days
  still set the lowest price, the shop count and the median. A failed read still writes nothing (`offerRowsForRead`, now pure and
  tested), so it never moves an offer's last successful check. The site's copy says "about every six hours" (it said twice a day);
  meta descriptions are left alone for the core-update freeze.
- **TCGplayer's units at that price** (`Offer.quantity`, nullable; TCGplayer's listing `quantity`, the only source that states it): its
  row says "many sellers, cheapest listing; 1 left at this price" when the cheapest seller has one to three. That is the $94 → $108
  case: one unit, taken by the next buyer.
- **"Lowest among N tracked shops"** heads the best-price card (`lowLabel`): the low is the cheapest of the shops we read, with their
  count (TCGplayer counts as one), never a claim about every shop in the country.
- **Who sells** (item 5): a marketplace row says it is many sellers' cheapest listing; "How these prices work" says shops are checked
  before listing, marketplace and eBay sellers are not vetted by us, and a listing is not an endorsement. No seller ratings or review
  counts are shown: we have no sourced data for them. The best-price card no longer calls every affiliate-tagged store "marketplace".
- **Reports and suggestions** (item 4, the shared kit `ReportForms.tsx` / `reports-github.ts`): the thanks line gives a reference
  (also the report file's name), every report carries a dedupe key (kind | store or its host | product | region) that the daily triage
  folds into one line, the product page's "Suggest a store" link prefills the product and region, and the price report says it covers
  price, stock and broken links.
- **Re-check before quoting** (`scripts/verify-cheapest.ts`, manual `verify-cheapest.yml`): before a price goes into a Reddit post,
  re-read the cheapest few in-stock Shopify offers' own `/products/<handle>.js` (robots.txt obeyed, a request a second) and quote only a
  price the store confirms. It changes no data; the next import does.

Star Trek play box, traced 21 Dec (import of 10:03 UTC): US low $104.95 at four shops, 124 of 134 US shops in stock, median $139.99,
TCGplayer $107.98 (its cheapest English standard listing, item price). Every cheapest link carries its Shopify `?variant=`; prices are
the stores' own USD; the TCGplayer market price (`tcg-market.json`) is a separate benchmark, never a row. Nothing in the stored data
explains a wrong price; the reports fit stock and TCGplayer single units moving between reads, which the changes above address.

## The eBay strips and in-feed eBay tiles are off (2026-12-22)

Bill, 22 Dec: "focus on maximising new users and retention - so people might find ads annoying so we want to eliminate [them]". The
page-level eBay strip (`EbayStrip`: browse, set, type, product, deals, packs, releases, stores, guides, 404) and the eBay tile dropped
between products in long grids (`EbayFeedTile`) are off by one switch, `EBAY_STRIPS_ON` in `lib/ebay-ads.ts`. The 20 Dec placement read
found no tagged order from eBay strips and in-content blocks in 14 days. Paid rows in price tables, the quick view and the sold-out
box are the comparison and stay. The boxes around a strip are `empty:hidden`, so no gap is left. Watch: pages per phone visit and buy
clickers per phone visitor, two weeks before against two weeks after.

## Web push: "Notify me" for restocks and pre-orders, no account (2026-12-22)

Bill, 22 Dec: "we now want to maximise page visitors for all our websites rather than affiliate link clicks - that is #1 priority".
DexCompare's browser notifications (21 Dec), here: a button on the US back-in-stock page (topic `restock`) and on the US release
calendar and pre-order pages (topic `preorders`). Asked only on a click, one notification a day at most, off with the same button; no
account, no email, nothing floating over a page. This site stores nothing: RiftCompare's push service keeps the browser's push address
and reads `/push-feed.json` twice a day (`lib/push-feed.ts`, the pages' own lists). The button reads the public key and topics from the
service, so it stays hidden until that side is live and needs no Vercel variable. US only, because the lists are per market and the US
is most of the traffic. Read: `push_optin` by topic, and `return_visit` with via `push` (unsampled), at two and four weeks; if fewer
than 1 in 100 visitors of those pages opt in after four weeks, take the button off. `tests/web-push.test.ts`.

## Pack counts, set by set (2026-12-22)

`/guides/how-many-packs-in-magic-products` is shown about 2,500 times in 28 days at position 12 and gets 3 clicks. Every search is "how many packs in a
... booster box", and the page answered "30 or 36, check the listing" although `lib/packs.ts` knows which. The first line now says 30 from
Aetherdrift on and 36 before it, a table gives the count for every Play Booster set that is out, and the page ends with the four
questions people type. Wizards' statement is cited (Star City Games, 27 Nov 2024). Title and URL unchanged. Read on 19 Jan 2027: position and
clicks for "how many packs" searches against 12.3 and 3.
## 2026-12-22: Pages that hold still, lighter pictures, more life

Owner: "surely opus 5.6 can further help improve other areas of the website", then "easier to use and more inviting and more
dynamic", with page visitors as the first goal. An audit of Rift, Dex, MTG, TCG Prices and OP (Playwright in Actions, phone at 4x
CPU slowdown and desktop, axe) set the list. The page body and the pages drawn in the browser keep their height while they load, so
the footer no longer jumps. The share button says "Share" from the first paint (its "get a deal" label test ended: the longer label
pushed the price table down on phones; the deal itself stays for everyone). Discord and Telegram buttons, the vote buttons and small
dots and arrows meet contrast and tap sizes. New on the region home: "What changed this week" (`HomeChanged`, after the guides):
price drops and restocks, the same rows and data as /price-moves and /back-in-stock, hidden in a week with fewer than three. No ad,
no new claim.

## Every visitor is counted again: the 1-in-3 page view sample is gone (2026-12-22)

Bill, 22 Dec: "the biggest issue is dexcompare and mtg visitors dropped sharply within the past couple days … diagnose and fix
immediately and deploy urgently".

- **Our own counting and bots leaving made a real fall look bigger.** (Corrected the same day; this first said there was no real
  fall. The visitors Reddit's posts of 12 Dec had brought were gone by the 18th, and ChatGPT's halved.) From the release of 19 Dec
  23:53 UTC page views were kept for 1 visitor in 3 (PR 546, to save on Web Analytics): the dashboard's Visitors read 897 on 19 Dec,
  then 234 and 278. `stripQuery` (`components/VercelPageViews.tsx`) sends every person's page views again; scripted browsers are
  still left out. For 20 to 22 Dec multiply Visitors and Page Views by 3. The saving was put at US$0.6 a day and was about US$0.03:
  custom events, not page views, are most of the bill. To spend less, cut custom events, never people.
  `tests/page-views-complete.test.ts`.
- **Before that, a wave of scripted desktop browsers** from China and Singapore had filled the count (19,890 "visitors" on 13 Dec) and
  was gone by 18 Dec.
- **Within that week real people were flat, after the fall from 12 Dec.** Phone visitors from western countries: 143 130 183 114 121
  on 15 to 19 Dec, about 140 a day since. Buy clickers: 52 to 70 a day all week. The visitors ChatGPT sends fell from about 50 a day
  to about 25 from the evening of 17 Dec, as on every site of ours at the same hour (DexCompare DECISIONS.md, same day).

## 2026-12-22: The eBay row refuses a price under 60% of the cheapest store

The same change as DexCompare, where a US$200 listing led a US$359.99 booster box. The floor was 40% of the cheapest store price; it is
now 60% when three or more stores have the product in stock (`EBAY_FLOOR_OF_LOWEST_FIRM`, `lib/ebay-offer-row.ts`), still 40% with one
or two. The next listing up takes the row; with none, the row is an eBay search. On the 22 Dec data 12 of 1,619 rows with three or more
stores change, nearly all another product: a single card on a Secret Lair page, a theme booster box on the draft box, a US$180
"Collector Booster Box" against US$414.95. Owner brief, 21 Dec: "Fix incorrect prices".

## 2026-12-22: Two buyer guides: Bundle vs Gift Bundle, and Draft Night vs a booster box

Bill: "we need some more guides and blog posts on riftcompare, dexcompare, and mtgcompare - can you create two each for today?" Both
are "A or B" questions, the shape that earns search visits here, and each is read from live prices in every region.

- **`magic-bundle-vs-gift-bundle`** ("mtg gift bundle" ranks 13.6 on the type page): by Wizards' own contents lists the Gift Bundle is the
  Bundle plus one Collector Booster, so the guide compares the extra with a loose Collector Booster, set by set.
  `GIFT_BUNDLE_SETS` lists the sets that really have one: stores also file Star Trek's Beam Me Up Bundle, the Turtles' Pizza Bundle and
  others as "Gift Bundle", and those hold something else. Add a set there only from Wizards' own page.
- **`magic-draft-night-vs-play-booster-box`** (stores list Draft Night for nine sets and no page explained it): cost per player from the
  kit, the box and loose packs. Sets before 2026 are left out: Draft Night began with Lorwyn Eclipsed.
- Pack counts stay out of `lib/packs.ts`: both products mix pack kinds, so no per-pack price is shown for them anywhere.

## 2026-12-22: The first line under a heading is the answer

The same change as DexCompare, the same day (owner: "Im starting to realise how important AEO is so we need to focus"). Free ChatGPT
answers from its own index, which keeps a page's address, its whole title and about 200 characters from the heading on, and opens no
page at all in most of those answers (RESONEO and Peec's studies, December 2026). On our set, pre-order, restock and price-move pages
those 200 characters were chatter or chips. ChatGPT opened 131 set pages, 70 pre-order pages, 29 price-move pages and 21 restock pages
here in one day.

- `lib/answer-lines.ts` writes the sentence, `components/AnswerLine.tsx` draws it straight after the h1: what is cheapest, the price,
  the store or how many stores have it, the day, then "MTG Compare checked 313 US stores". Our name is in it because these pages'
  titles do not carry it, and an answer can only credit a name it was given. The product and type pages' own lines now name the site.
- Every number is one the page already shows. TCGplayer is "on TCGplayer", never a store; eBay and Amazon are never in it; a page with
  nothing open says so. What stood there before was cut or moved under it, so no page got longer to read.
- Not changed: titles, headings and links (the core-update freeze ends 25 Dec), and `/deals` and the sale pages, where a "biggest deal"
  line would put the likeliest wrong listing first. `tests/answer-lines.test.ts`. Read about 5 January: ChatGPT visitors per page it
  opened (22 Dec baseline: about 2.9 per 100).

## 2026-12-22: Primepull TCG blocked

Owner, on the decision card: "Remove and block it" (every site). It takes only Zelle, Chime, Revolut, Apple Pay, Wise, bank transfer or crypto, with payment instructions sent after the order; it names no address or
owner; it has a US$350 minimum order our rows never showed; and it sat at a median 70% of the other US stores on the 59 products we
could compare. No buyer complaint was found, so no page calls it a scam: it is simply absent.
MTG Compare never listed it; it is in `BLOCKED_STORES` so no probe or registry merge can add it.

## 2026-12-22: A shop that posts nothing is not the cheapest shop

Larry's Game Store was the cheapest US store on 104 of our products, Cosmic Games on 44 and Gamer's Gauntlet on 39. None of them posts
an order: Larry's banner says "We are not shipping any orders", Cosmic's shipping policy says "Shipping is not available at this time",
and Gamer's Gauntlet's says "We are currently only offering in-store pickup". Their feeds and cart buttons look normal, so the import
believed them. DexCompare had the same shops on far fewer products (its DECISIONS.md, same day).

- The import now opens one page of every shop with something in stock (its cheapest product; these notices are banners, on every page),
  and the shipping policy of a Shopify shop whose cart quoted no delivery in the last weekly check. If the shop's own words say it takes
  no orders online or posts none, its rows are written as sold out until the words go (`demoteShopsThatPostNothing`,
  `lib/page-stock-check.ts`). About 900 requests a run, one or two a shop, robots.txt obeyed.
- **A silent cart is not proof**: PVP Shoppe's quotes nothing and it ships. Only the shop's words count, a page that cannot be read is
  believed, and "we do not ship to PO boxes", "not shipping until 2 January" or one item's "local pick-up only" change nothing.
- Tried on the real pages of 878 shops before merging: it refused nine, cheapest on 197 products between them, and none that posts.
  `tests/page-stock-check.test.ts`. `SKIP_PAGE_CHECK=1` turns it off.

## 2026-12-22: The clean look: one ink, no glow, a menu you can read (Bill: "very clean websites … less like AI slop")

Bill, 22 Dec: "i want these websites to look less like AI slop and more like state of the art with no bugs", "visitor friendly first",
"apple and google's selling point is that they are clean and easy to understand. We want to be the same". The rules, on DexCompare, MTG
Compare, TCG Prices and RiftCompare:

- The styles are one block at the end of `globals.css` (`clean-look:start … end`). To undo it, delete the block.
- Headlines are one ink; labels are words, not small spaced capitals. No glows, rings, dot grids or colour washes behind a page, and no
  card lifts under the pointer. The brand colour is for what you can press.
- The phone menu is one list of groups; tap one to open it (the group of the page you are on is open). It was about 60 links in a row.
- A phone's first screen on a product: photo beside the name, then the best price with one button (`#best-phone`, as DexCompare since
  11 Dec, "before shipping" said beside it), then the price alert, then "I own this". A table row is name, price and stock with its button on the right.
- Fixed on the way: the chase-card table's names ran under the next column on a phone; `header {}` put a line under every page's title.
- Nothing changed in the URLs, titles, headings, prices, ranking, ads or structured data, nor in the palette (test th1 runs to 2 Jan).
- The approved slogan "Every price. One look." opens the home page's sentence.

## 2026-12-22: Past low prices nobody could have paid came out of the price history

Larry's Game Store, Gamer's Gauntlet, Cosmic Games and six more of the shops above had set the recorded lowest price of 250 products
on some day since 23 October (Larry's alone on 3,866 product-days). Taking them out only from today would have read as a price rise on
every product they led, on `/price-moves`, the product charts and Market Insights.

- One-off, run as a workflow in the imports' own queue: each day was read again from that day's last committed `offers.json`. Where the
  recorded low was a refused shop's row, the day now holds the next cheapest row, or "nothing in stock" when there was none. The same
  for a shop's row whose title today's rules read as another product AND whose price was under 70% of the day's middle shop price (a
  three-pack titled "Bundle", a playmat titled as its Commander deck). Those shops also came off the days' store counts, or the charts
  would have shown several shops leaving in one day. `price-history.json` and `store-history.json` both.
- A day changes only if it still says exactly what the correction was worked out from, so running it twice changes nothing.
- A low that is only odd stays: we record prices, we do not smooth them.
- **The Market Insights call log is not edited** (it never is). `scoreCalls` leaves out a call made on a price the history no longer
  holds (12 of 497 so far): scored, it would count the correction itself as a rise. `tests/insights.test.ts`.
- When another shop is refused later, its old lows stay in the history until this is done again for it.

## 2026-12-22: Crawl audit: pages Google can read whole, and reach

Bill: "I want fully optimised for crawling", and visitors first. From a crawl of the network's sites as phone and desktop Google.

- **/widgets has a way in.** It was in the sitemap with no link to it; /about now links it.

## 2026-12-22: The shops that post nothing are shared with TCG Prices

`data/public/closed-shops.json` (`nextClosedShops`, `src/lib/page-stock-check.ts`, written by `scripts/import.ts`): the shops the entry
above refuses, each with the time its own pages last said so. TCG Prices reads it with our prices and writes those shops as sold out for
every game: Larry's Game Store was still its cheapest shop for 57 Weiss Schwarz, Vanguard and Yu-Gi-Oh! products after our Magic rows
were right. A shop stays listed for three days after it last said so, because one run may fail to open it.

## 2026-12-22: Quick view on phones shows shop rows first; a four-figure eBay price fits its tile; the saving line is a whole sentence

The AI judges' review of the flagship sites (22 Dec) confirmed three faults in screenshots. (1) On a phone the quick view's
first screen ended at the heading "Every store's price": the small eBay and TCGplayer strip sat above the rows and the two
fixed buttons at the foot (price alert, see full page) took the rest, so no shop row or button was in view. Below `sm` the
strip now follows the rows (CSS `order`, the markup is unchanged, the paid eBay and TCGplayer rows still lead the table) and
the two fixed buttons are slimmer. From `sm` up nothing moves. (2) The strip's `w-24` tile was narrower than a four-figure price
("US$2,350.00"), which ran into the next tile: the tile is `w-28` and the price is 13px and never wraps. (3) The desktop price
box said "up to $210 — you save $X by buying at the cheapest", a sentence with no start; it now reads "Other stores charge up to
$210: you save $X by buying at the cheapest". The blank space in that box is the reserved height of the stacked tops (so the box
never jumps when eBay's price arrives) and was left as it is on purpose.

## 2026-12-22: The Hot 100 opens on its chart on a phone

The owner asked why the sites peaked in November and what would take them higher. The best week for real visitors (16-22 November) was
carried by three ranked lists posted on Reddit. Nine in ten of those visitors were on phones, and MTG Compare's Hot 100 took 4,717 of
them. On a phone the page opened on three product cards about 110 px wide, whose prices ran out of their boxes, then an email form, then
the method; the first line of the chart they had come for was some 1,200 px down, its names cut after two lines.

- On a phone (below `sm`) the heading and one sentence (`movesAnswer`, the week's biggest rise and fall, how many stores were checked)
  are followed by the chart. The first line sits about 400 px down.
- "Shop the top risers" is for wider screens only, where three cards fit. The method moved to the foot, word for word.
- The email and Discord box (2026-11-20) comes after the tenth line (`HOT_FIRST`): asked after ten lines read, not before one. This
  replaces its place under the three cards.
- One row for rises and drops (`ChartRow`): on a phone the place stands over the photo, so the name keeps the full width and may take
  four lines; the move comes before the stock line; Buy is under the price.
- Nothing Google reads changed: same address, title, headings, links and structured data.

Read at the next Hot 100 post (from 4 January): pages per phone visit from Reddit, visits with a buy click (2 of 2,596 on 19-20 Nov) and
`weekly_signup` with placement `hot-100`. If sign-ups per visitor fall by a fifth, the box goes back up to the third line, not above the
chart. `tests/hot100.test.ts`.

## 2026-12-22: No dead ends

In one day (to 04:00 UTC) AI assistants opened 202 pages here that were 404s. Nearly all were our own addresses: a product no shop in
that country lists today (4,002 addresses), one since renamed, merged or dropped by the import (1,559), a shop's page under another
country (1,792), a set with nothing in it, a list page past its end. The country switcher made many of them by keeping the whole path, so
people landed on them too. An assistant that opens a dead page answers from another site.

- `lib/nearest-page.ts` picks the nearest page here that lists something: the product's set, else its type, else every sealed product.
  The product, set, type, guide and list pages redirect there. The same rule as DexCompare's (its DECISIONS.md, same day).
- An address the catalogue does not know is read by the rules that read a shop's title, which refuse rather than guess:
  `/us/p/aetherdrift-prerelease-take-home-kit` goes to Aetherdrift's Prerelease Pack. Words that name nothing, and another game's product,
  are still a 404.
- **A 307, never a 301**, except a shop's page (a shop belongs to one country for good): a shop may list the product here again tomorrow,
  and a browser keeps a 301.
- The switcher sends a shop's page to the other country's list of shops, and page 7 of a list to page 1.
- Unchanged: a pre-order page with no price here is still a 404, and nothing here is a new link or a new page, so the sitemap, titles and
  hreflang are as they were. `tests/nearest-page.test.ts`.

## 2026-12-22: Listings filed as the wrong product, and a newest set that about twenty shops were missing from

Read after the shops that post nothing were out: every cheapest price far under the next shops', by eye. What was left was listings we had
read wrongly. Every rule below refuses more, except the first two, which name a set we were getting wrong. Of the 37,985 titles we had
stored, 87 change; each was read.

- **"[FRA]" is Reality Fracture's own code.** We read it as French, so the shops that write TCGplayer's code behind every title (Black
  Vault Gaming, PunkOuter and about fifteen more) were missing from every page of the newest Standard set. Square brackets are now the
  code when the title names the set. Round ones too, except in Europe and Canada, where a shop may mean the French print (`identify`
  takes the shop's market for this). "- FRA" at the end is French everywhere.
- **"Jumpstart" alone is the 2020 set, and it was catching every later set's Jumpstart boosters** whose own name the shop had spelt in
  another way: "Avatar The Last Air Bender", "March of the Machines", "Brother's War", "Marvel Super Hero", "Magic Foundation". Those
  spellings are the sets' own now (`src/lib/sets.ts`), and a Jumpstart title with any other word or year we cannot place is refused
  (`otherJumpstart`). Avatar's US$104.95 box had been the cheapest 2020 box beside US$240 and more.
- **Languages we did not read:** a code in front or in the middle ("MTG - DE - ..."), DEU, FRE, ESP, SP and FRA at the end, France's VF
  (its VO is the English print), Italy's ITA with no English beside it, "(ENG/ITA)", "Jpns", "Japaneses". "Final Fantasy Jpns
  Collector's Booster Display" at US$799 was the cheapest Collector box; the English one starts at US$1,792. A code at the very end is
  read on the whole title, since `stripFiller` drops the last " | " segment. "Display de boosters de jeu ... Anglais" stays English.
- **"(LIMIT 1 OF EACH)"** is a purchase limit, not the set of four decks.

Left alone: "Challenger Deck 2020" with no deck named, which every shop sells the same way.

## 2026-12-22: A listing's option is read like a title before it is a price

A shop sells several things under one title and tells them apart in the option. The import took the cheapest option in stock, so in
Europe the Lost Caverns of Ixalan Set Booster Box page led with €189.99 for an option named "Italian / Normal"; the cheapest English box
is €349.95. `src/lib/listing-options.ts` (`optionFaults`) now says which options are the product the title names, and `priceOf` prices
only those. It replaces `MULTI_VARIANT` and `DAMAGED_VARIANT`, which knew a case and a dented box, in English, and only beside another
option. DexCompare's rule of the same day is the same idea for Pokémon.

Refused, by what the shop itself writes: a case, a display, "Set of 2", "Both Decks" or a loose pack; another line ("Collector" under a
Draft Booster); the foil edition of a Secret Lair drop listed as non-foil; another language; opened, "A Grade" (a returned box), damaged;
a deposit; a seat at the prerelease ("Friday, 6pm", "1/30 - 1:30 - 2HG"); "In-Store Pick Up"; and every option of a single card titled
after its product ("Near Mint (NM)" under "Secret Lair Drop Series"). An option that says none of this is the product, as before.

- **Measured** on the 11,198 listings with named options in the day's feeds, old pick against new: 562 change. 362 leave (272 of them
  single cards), 82 are now sold out in English while another language or edition is not, 61 cost more, 55 come in, 2 other. Every one was
  read. On the site: 44 product pages get another cheapest shop price, 23 of them none in stock, and one page, a single card, loses its
  only listing. The 5,300 or so in-stock picks that 4 or more shops can be compared on were held against their middle price, and the 92
  far from it read as well.
- **A lone option is judged too.** "Japanese / Normal" alone on an English title is the Japanese one.
- **Pack counts are what is inside, not how many are sold**: "Booster Box (x30 Packs)" is one box, "1 pack (15 cards)" one pack.
- **"Near Mint" does not make a card of a sealed product.** Some shops grade everything ("Near Mint / English / New" on a Bundle).
- Only Shopify's feed names its options (848 of our 878 shops). A refusal can only take a price away. The import prints how many options
  it left out, by reason.

`tests/listing-options.test.ts` holds real listings, one or more per rule; add the shop's own words there before changing a rule.

## 2026-12-22: Titles that named another product than the page they were on

Found while reading the options above. All 61,192 titles we have on file were read by the old rules and the new: 455 change, and each was
read. 278 are single cards or event seats, 105 sell another product or several at once, 14 are in another language or name no line, 58
move to the page of what they are.

- **Theme and seeded boosters are not Draft Boosters.** Their displays were on the Draft Booster Box pages of Guilds of Ravnica, Ravnica
  Allegiance, War of the Spark, Throne of Eldraine and Theros Beyond Death. We have no page for them, so they are refused.
- **Avatar: The Last Airbender has a Commander's Bundle**, Wizards' own product (its WPN page lists a Bundle and a Commander's Bundle, no
  Gift Bundle). 37 listings from US$125 to C$274 were on the plain Bundle's page (US$60 and up). They join the seven shops that call it
  the Gift Bundle; that page keeps its address and takes the product's name. In any other set "Commander Bundle" is all its Commander
  decks together, and a premium or collector's one is refused.
- **"Jumpstart Booster 2-Pack", "x 3 Packs"** and the like are several, refused on anything sold singly (boosters and decks).
- **A card's number in the title** ("(CMA-132)", "(121) - Secret Lair Drop") makes it a single card. "(2025-01)" and a set's own code
  do not.
- **Spanish and French**: "Sobres" beside a count of 12 or more is the box; "Sammler Booster", "Avant-Première" and "Presentación" are
  not English; "19H00" and a weekday in French, German, Spanish or Italian are an event's.
- Warhammer 40,000 has no Bundle: that listing is a paint set.

Real titles for each in `tests/sealed-title.test.ts`.

## 2026-12-22: Held back from Google is not held back from everyone, and Bing hears about every page open to it

DexCompare's two changes of the same day, ported (its DECISIONS.md has the evidence).

- **EU, New Zealand and Singapore product pages.** They have carried `noindex` since 8 November to spare Google seven near-identical
  copies of each product (INDEXED_DETAIL_REGIONS). `robots: noindex` names every engine, though, so Bing (which Copilot and Yahoo read),
  ChatGPT's own index, Brave and Perplexity left them out as well. A page there with enough listings to compare (618 today: 463 EU,
  103 NZ, 52 SG) now says `robots: index, follow` and `googlebot: noindex, follow` (`pageMeta` with `noindex: "google"`). Google reads
  the same answer as before. A thin page (`productNoindex`, under three listings) is still `noindex` for every engine, in every region,
  and so are the guides, tools and box-worth pages of those three regions, which say the same as the US copy.
- **IndexNow** is how Bing is told that a page changed. The daily job sent the whole live sitemap every night, changed or not, and the
  sitemap names 1,953 of the 3,617 product pages open to Bing, a choice made for Google's crawl. The other 1,664 now join the list from
  the checkout's own data (`openProductPages`, `src/lib/indexnow.ts`). The sitemap is unchanged.
- **Only what is new, reworded or repriced goes**, 100 a request and at most 1,000 a run: a product when its cheapest price moved 5% or
  more, a page of any kind once after `INDEXNOW_REWORDED` (the first lines of our pages changed on the 22nd), the hubs again about weekly,
  150 a run. Bing asked DexCompare for this on 8 November, and told this site on 14 December that its crawl capacity here is limited.
  What was sent, when and at which price is kept in the Actions cache. The first round takes five or six days, the sitemap's pages first.
- To undo either, revert the pull request. `tests/indexnow.test.ts`, `tests/index-tiers.test.ts`.

## 2026-12-22: Released the same day, on the owner's yes

The owner asked for one urgent release of everything merged on 22 December ("When all pending tasks are done do an urgent deploys of all
these changes"), rather than waiting for the next scheduled build. This entry is that release; no code changes with it.

## 2026-12-22: One listing, a row for each product its options are

"A listing's option is read like a title before it is a price", above, leaves an option out of the price when it is not the product the
title names. Often it is another product we list: the pack beside the box, the case beside both, a Secret Lair drop's foil beside its
non-foil. mysterymtg.com's Reality Fracture Collector Booster pack at US$31.00 is the second option of a "Collector Display", so the
pack's page led with US$34.99.

`otherProducts` (`src/lib/listing-options.ts`) says which product such an option is, and `rowsFromReads` gives it a row on that page. The
row opens the shop at that option, and the price floor and the outlier rules judge it like any other.

- **Only an option that names the product and nothing else.** A booster, box or case of the title's set, of the line the option names or
  the title's; or the drop's other finish. Then the option must pass every rule of `optionFaults` as that product. "Bundle of 2", a case
  of 24, "Booster Box (36 packs)" on a Set Booster, raised or halo foil, and a superdrop's options (each a different drop) name no
  product of ours and stay out. So do a set's Commander decks under the title of the set of them.
- **Measured** on the day's 11,585 listings with named options: 973 more rows from 57 shops, 429 of them in stock, none lost. 316 pages
  gain a shop that has it in stock (178 of those rows are Secret Lairs, 160 booster boxes); 13 get a new cheapest price and 16 their first. Every
  wording placed and every wording left out was read, and eight listings were checked at the shops.
- **No new pages.** All 64 products that were not listed before are Secret Lair editions one shop sells, which `src/lib/focus.ts` leaves
  out.
- **One listing now holds rows of several products**, all with the same address but for `?variant=`. `planMoves` takes every product a
  listing sells, and a stored row votes for its own (`keyOfOffer`): otherwise a pack's page could follow its shops to the box.
- The import's line on options left out also says how many of them were priced as the product they are.

## 2026-12-21: "Selling a card?" on card pages (Card Kingdom's buylist), and a public changelog

From the owner's Reddit feedback brief: an r/mtgfinance reader asked for selling offers next to buying prices. A prototype, one
buyer: `scripts/buylist.ts` (a step in `card-prices.yml`, never fatal) reads Card Kingdom's public price list once a day and keeps a
row ONLY by id: Card Kingdom's `scryfall_id` → Scryfall's default-cards bulk file (`jsonl_download_uri`; the list no longer offers
`download_uri`, which is why tcgsinglesdb's copy never ran) → `tcgplayer_id` → our card and printing (Normal/Foil; etched and other
finishes refused). Cards under US$1, offers under US$0.25 or outside 10-125% of the printing's market price are left out. Dry run in
Actions, 21 Dec: 155,469 rows, 43,508 kept in 386 sets, 2.7 MB in `data/buylist/`. A run that matches under 1,000 or reads under
50,000 Scryfall ids fails and keeps yesterday's files; rows older than 72 hours are not shown, and `freshness.yml` turns red.
`SellCalculator` (below the buy rows) takes printing, condition, copies (capped at what Card Kingdom is buying), the seller's own
postage, and cash or store credit, and shows what each copy pays and what the seller keeps. Condition payouts and the 30% store
credit bonus (on the whole order) are Card Kingdom's published rules (cardkingdom.com/purchasing/how_to_sell and its first-time
seller help article, read 21 Dec 2026), in `CONDITION_TIERS` / `CREDIT_BONUS`; Card Kingdom names no fees, so we invent none. The
link is plain, nofollow, unpaid and says so. Event `sell_calc`. More buyers only by id, never by title.

`/changelog` (noindex, follow; a new URL, nothing else moved) lists every visible change, newest first, with who asked when a visitor
did (`src/lib/changelog.ts`); /feedback's "You asked, we built it" is the same list filtered to `from`. Add a line with every visible
change; never invent one.

## 2026-12-22: Every page fits its window

After the day's release every kind of live page was opened at 13 widths, from a 320px phone to a 1440px computer. The header, the sale
pages, long set names and a few others were 2 to 60 px wider than the window, so the page slid sideways and a price or a button could sit
outside the screen.

- **A bare `grid` or `1fr` is as wide as its longest word.** The sale list was as wide as the email box inside it, and the landing page's
  "best prices" as wide as its longest product name. Lists drawn on a phone say `grid-cols-1`, and a row's word column
  `minmax(0,1fr)`: both shrink.
- **A section's link** ("See all The Lord of the Rings: Tales of Middle-earth sealed products") may wrap now. It is still 40px tall.
- **The header.** Between 1280 and 1500px its controls needed more than the page column, and between 340 and 390px the signed-out person
  icon did not fit beside the region and the menu. The header's own column is 90rem wide from 1280px, the search box keeps 15rem from
  1400px only, and the icon gives way in that one band (Sign in is the first line of the menu there).
- Below 360px: smaller gaps in the header, five-figure prices at 1.05rem, and the box value page's three buttons in smaller type.
- `tests/fits-the-window.test.ts` holds the two causes and the places fixed. No words, links or addresses changed.

## 2026-12-22: The eBay purchase bonus is built, and off until eBay approves it

The owner chose to build it so eBay Partner Network can test it (case 00460170). RiftCompare decides who it is on for
(`src/lib/ebay-bonus.ts` there, the full entry is in its DECISIONS.md): today only eBay's reviewer. Here: the giveaway panel shows the card
when RiftCompare sends it, and `src/lib/ebay-bonus-tag.ts` (the same file as RiftCompare's) adds the entrant's random code to `customid` on
eBay links while they are signed in. Never on Amazon, TCGplayer or a store, and no extra request. When eBay says yes, add the rule to this
site's official rules and privacy page in the same release that turns it on.

## 2026-12-22: The home pages open with a price, a store and a day

We counted which pages ChatGPT opens for its users (Vercel's own request counts, 24 hours to 07:00 UTC, 1,713 on this site). `/` was
the most opened page here, 54 times, then the US deals page 36, Boxing Day in Canada 23 and the US Commander deck lists 29. The
first-line change of the same day had not reached any of them: they opened with how many stores we read, and an assistant's index
keeps about 200 characters from the heading on.

- **`/`, `/<region>` and page 1 of `/<region>/sealed`** open with "Cheapest Star Trek Play Booster Box in US stores on 22 Dec 2026:
  $104.95 at Galactic Toys & Collectibles." (`lib/home-line.ts`, `wantedAnswer`). It is the first of the region's three most wanted
  in-stock Play Booster Boxes (the shelf's own ranking) that a store has, never "the cheapest box": that is often a listing filed as
  the wrong product. The day is the day that price was read. "in US stores", not "in the US": a TCGplayer seller may ask less, and is
  no store. The owner's "Every price. One look." stays first on a region home. A region where no store has a box keeps its old
  sentence.
- **`/` is one page for the world**, so its server HTML says the US line, and `components/home/HomeLine.tsx` moves it to the
  visitor's region with the product grid, on the same `/api/picks/<region>` request. Two lines are held from 640px up, so nothing
  moves; a phone does not show the hero's line.
- **`/<region>/deals` and the sale pages** (Boxing Day, the January sales, Lunar New Year) open with the two deals most people want,
  of two types, each with its price and how far under the store median it is (`topDeals`). Never the widest gap: that is the likeliest
  wrong listing. A sale page then says when the sale is; what the day is and how the page ranks moved under its products.
- **Type pages** name the day beside the price instead of at the end of the line.
- Titles, headings, descriptions and links are unchanged (the core-update freeze ends 25 Dec). `tests/answer-lines.test.ts`. The same
  change is on DexCompare (its #723). Read about 5 January: `ai-reads.json` (TCGEmpire, branch `ai-reads`) counts the opens a day.

## 2026-12-22: Second release of the day, on the owner's yes

A second release of what merged after the first one. The owner asked for urgent release of the 22 December work ("When all pending tasks are done do an urgent deploys of all
these changes"), rather than waiting for the next scheduled build. This entry is the second release; no code changes with it.

## 2026-12-22: The quick view's first screen shows the shops

DexCompare's change of the same day (its #730), ported: a quick view must show other stores, never only eBay and TCGplayer above a fold (owner,
20 Dec). Without the "View deal at" button above the rows (gone since 22 Dec, #578, his ask, and it stays gone) the rows began too low for a store's
button to be on the first screen. Most buy clicks start in this panel. eBay, TCGplayer and Amazon still lead the list.

Buttons in full view when the quick view opens (the Star Trek Play Booster Box and Collector Booster Box, US):

| Screen | Now |
| --- | --- |
| iPhone 13, 390×664 | eBay, TCGplayer, Amazon, the cheapest store |
| iPhone SE, 375×553 | eBay, TCGplayer, and Amazon where eBay's price is one line |
| Pixel 7, 412×839 | the three and two or three stores |
| iPad upright, 768×1024 | the three and five stores |
| Laptop, 1366×768 | the three and three stores |

- **eBay's small strip stands under the photo on a computer** and after the rows on a phone, instead of above the rows.
- **A phone's rows are the product page's compact ones**, the button beside the price.
- **Two columns only from 1024px.** Beside a 300px photo a tablet's rows were wider than their list and "View deal" was cut off at the edge.
- **"Ad" beside the name of every paid row**, on a phone and in the quick view, instead of "affiliate link" on a line of its own.
- **TCGplayer's note is two words beside its name in a phone's quick view**: "many sellers", or "ships from the US" on another country's page
  (`noteShort`). The whole sentence ("many sellers, cheapest listing; 1 left at this price") was cut short there and took the line that put the
  first store's button under the fold. Product pages and wider screens keep it.
- **Amazon's row without a price is one line**: it said "Check on Amazon", "Search" and "Check Amazon".
- **A phone's sheet is measured against the visible screen** (`100%`), not `vh`: in Safari `vh` counts the space behind its own bars.
- **The cheapest-price box is two columns**, the two buttons at the foot share a row, the share button sits under Close, and a phone keeps the
  heading "Every store's price" for screen readers only. The Compare button (half of visitors, test m1) follows the rows below 1024px.
- `tests/quickview-first-screen.test.ts`.

## 2026-12-22: One product, one page

DexCompare's change of the same day (its #725), ported. A Commander deck, a Secret Lair drop, a Scene Box or a Prerelease Pack is keyed by the
words left in its title, which only works while shops use the same words. "FINAL FANTASY VII Limit Break", "Limit Break", "FFVII: Limit
Break" and "Universes Beyond- Final Fantasy FFVII Limit Break Commander Deck" were pages of one deck, with 77, 45, 3 and 1 listings, each
missing the others' prices. 637 Commander decks were on file where there are 187, 1,668 Secret Lairs where there are 1,064.

- **A line whose maker prints a list is read by that list** (`lib/product-lines.ts`): each set's Commander decks, Scene Boxes, named bundles,
  Prerelease Packs and theme decks, the Challenger and Starter Commander Decks. A title that names one of its products is that product,
  whatever else it says; two of them is several products, none is "vague". A Collector's Edition and Final Fantasy's Game Edition are products
  of their own.
- **A Secret Lair drop is read by the drop's own name** (`dropSignature`): without the superdrop it came in, the brand on both sides of the "x",
  the finish and the shop's words. Game stores were sold one drop each of the Sonic and Stardew Valley superdrops, so a shop's title that names
  no drop is that one.
- **Two names of one product elsewhere are a list, never a rule** (`SAME_PRODUCT`, 18 pairs, each title of each read).
- **Apart on purpose**: an English and a Japanese print, raised, confetti and double foil, Li'l, Li'l'er and Li'l'est Walkers, Arcane and Arcane:
  Lands, both MSCHF drops, two Challenger decks that exist twice (Dimir Control and Gruul Stompy, Standard and Pioneer), "Cats Are Better
  Than Dogs" and "Dogs Are Better Than Cats".
- **Refused now:** a Spanish, French, German or Italian name of a set ("La Leyenda de Aang", "Haus des Schreckens") or a language's code behind the
  title, unless the title or one of the listing's options says English. donmazo.com writes Spanish titles over English boxes ("Idioma: Inglés"), and
  those stay. `identify` takes the options for that and for nothing else.
- **The bigger page keeps the product, and an address that ended leads to it for good**: `planMoves`, `isBorrowedPhoto`, `mergedPages`,
  `"p:<slug>:<old id>"` in `culled.json` (now read from the newest snapshot, not the build's) and `moved` in the alert feed are DexCompare's, where
  the reasons are written down. One rule is new: a page left empty whose own name's page is there ends. "FINAL FANTASY VII Limit Break" had 41
  listings of the deck and 4 of its Game Edition, and would have become the Game Edition's page.
- **The eBay row**: every stored title was read against its page. Refused now: one card out of a drop under the drop's name ("Chaos Warp Foil
  2692 Secret Lair Cats of Chaos" at US$29.50 led a page whose cheapest store asks US$67.99), a bundle's land pack or bonus card, a deck
  with a pack in it as the pack, half a box, one deck of the four in a Commander Anthology, a dinged box, a fake that says so. A listing that names no
  set but another year than the set's is another year's product (Welcome Decks).

**Measured** by an import on a full copy of the database, as if every shop still sold what it sold that morning. Of 64,012 listings 504 are
refused and 3,773 move to another product. 3,886 products become 2,317, and listed pages 1,754 become 1,615. 1,093 old addresses redirect to the
page that has their listings, 148 of them listed until then; 42 more listed pages end with nothing of ours left and go to the nearest page. The
cheapest store price stays on 3,487 region pages, falls on 98 and rises on 4 (each read), and 163 get their first. Two of 4,269 Google titles
change. TCG Prices reads 1,065 more in-stock rows from us. Of 10,818 eBay rows 143 leave their page.

**How it was checked:** every title was run through the old and the new code, the changes were read, and TCGplayer's own list of 1,438 products was
the test of a wrong merge: no two of its products newly share a page. Then every changed cheapest price was looked at, over the whole
database: that found what reading had missed (the Game Edition, six-bundle cases on the plain case's page). Do both again for the next
rule. `tests/product-lines.test.ts`, `tests/sealed-title.test.ts`, `tests/listing-options.test.ts`, `tests/ebay-sweep.test.ts`,
`tests/ebay-rules.test.ts`, `tests/focus.test.ts`, `tests/importer.test.ts`.

**Sources** for which names are one product: Wizards on the [PlayStation superdrop](https://magic.wizards.com/en/news/announcements/secret-lair-the-playstation-superdrop),
[Sonic: Friends & Foes](https://wpn.wizards.com/en/news/secret-lair-x-sonic-friends-and-foes-coming-to-wpn-stores),
[Stardew Valley](https://wpn.wizards.com/products/secret-lair-stardew-valley), [Deadpool](https://magic.wizards.com/en/news/announcements/announcing-secret-lair-x-marvels-deadpool-april-pools-day)
and [Double Masters](https://wpn.wizards.com/en/products/double-masters); Star City Games on
[Cats and Dogs](https://articles.starcitygames.com/magic-the-gathering/mtg-chaos-vault-releases-secret-lair-cats-vs-dogs/); the
[2023 Starter Kit](https://mtg.wiki/page/Backup_Beatdown).

## 2026-12-23: "Booster Collector" is a Collector Booster

What "One product, one page" left, found by reading every stored store and eBay title (55,345) with the old and the new code; every title that changes was read.
- **French and Italian shops write "Booster Collector"**, which was filed as a Play Booster (or a Set Booster): 13 listings, among them Nauctis Collector boxes at 330 and
  360 euros on the Play box's page and Collector packs at 25 to 59 euros on the Play packs' pages; and one "Collector 6-Box Booster Display
  Case" at US$4,035.95 on the Hobbit Play case's. Never when the title also names another line.
- **"Bundle- DE"** is the German print (three eBay listings), refused; "Bundle de Star Trek" is Spanish for "of" and stays.
- **"Set (alle 4 Decks)"** is the set of the Commander decks.
- **A shop that sells the plain Bundle and the named one as options** of a "Gift Bundle" listing keeps the plain one off the named one's page. The
  rule was there for Gift Bundles only, and stopped applying when a "Gift Bundle" became the Beam Me Up Bundle.
- `tests/sealed-title.test.ts`, `tests/listing-options.test.ts`.

## 2026-12-22: Three European shops' prices were not in euros

We ask a Shopify shop for the prices of its home country (`?country=`), because without it a shop with several currencies answers in the runner's
dollars. A shop on Shopify Markets then answers in that country's money: złoty for Card Horizon (Poland, 3.8 times everyone else's prices), crowns
for Card Collective (Denmark, 10.7 times). Magic Traders' country was written "EU", which is no country, so it answered in US dollars. `/meta.json`
says EUR for all three, so the currency guard let them through. The same fix as DexCompare's (CompareEmpire 731).

- **`feedCountry` (`lib/stores.ts`)**: a shop of our EU market whose home doesn't pay in euros is asked for Germany's prices, the same shop in the
  currency it charges euro customers. Its own country stays in `stores.json`: the pages show it. Both probe scripts ask the same way. A test holds
  every Shopify shop to a country that pays in its market's currency.
- **`refuseOtherCurrency` (`lib/importer.ts`)**: a read whose in-stock prices are three times the other shops' median or more, on five products and
  on half of those compared, is refused; the shop's last rows stay. The dearest real shop here is at 1.6 times. It runs before the other price
  checks, whose medians such prices lift.

## 2026-12-22: A booster box that its shop calls "Play Booster"

About 60 shops title their booster boxes like one booster: justahobby's "Magic The Gathering: Star Trek Play Booster", mypops' "Star Trek Collector Booster
*PREORDER*" at C$659.99. We read them as the pack. The import of 09:34 UTC threw 147 such in-stock listings away as packs at 4 to 30 times the price, and
some 200 sold-out ones stood on the packs' pages at US$100 to US$1,000.

- **`boxesTitledAsPacks` (`lib/importer.ts`)**: a listing titled as one booster is the box when its price says so: five or more of that set's packs,
  and between half and 1.6 times its box, each against the middle price of every other shop (all markets, roughly in US$, in stock first, three
  prices or more). It keeps the pack's reading when the title says pack, single, sleeved, blister or 1x, or names two kinds of booster. A shop that
  sells both keeps both. It runs before the price checks.
- **The price decides, never a number in the title.** "(12)", "[36]" and "(15 Cards)" stand behind single packs too (theguardtower writes the
  display's size behind US$4 packs), so a count proves nothing.
- **Titles** (`lib/sealed-title.ts`): "Boosters Box", "Booster Pack Box", "Full Box", "Sealed box of boosters", "Box Collector", "Collector-boosterbox",
  "Boite Booster" and three misspellings are the box; "Collector Single Booster" and "Booster Pack [Collector's Edition]" are Collector Boosters. No longer
  read as one Play Booster: French Prerelease Packs ("Pack d'AP"), sleeves, "3er-Pack", "2-Booster Pack", tins, toolkits, booster kits, "Pack of 4"
  Commander decks. The Collector's Edition Commander decks together (A$800 to A$1,000) leave the page of the normal four. A French "Boite Booster" with
  no "(Ang)" is the French print.
- **"$9,999.00"** (and "$99,999.00") is a placeholder price like "$9,999.99": thecardhubaustralia's Ahoy Mateys deck was Australia's only one in stock.

**Measured** on a copy of the database, with the last run's thrown-out listings put back: 291 listings become the box, 47 are still thrown out instead of
147 (45 of them Card Horizon's and Card Collective's złoty and crowns, fixed the same day), no page appears or ends, and five cheapest prices fall, each read
(Bloomburrow Play Booster Box, US: US$210 to US$180). `tests/importer.test.ts`, `tests/sealed-title.test.ts`.

## 2026-12-22: Closed shops, from one daily list of every shop

- Our own check opens one product page a shop and knows a few wordings. Two it did not know led 40 products here: Game Grid Lehi ("We are only able to ship
  TCG singles at this time. All other items we are unable to ship") 23, and Dragon Egg Games ("We do not offer shipping") 17.
- **RiftCompare now asks every card and wargame shop once a day,** on its home page and shipping policy (1,658 today, 34 closed), and publishes one
  list on the `closed-shops` branch of TCGEmpire. `lib/closed-shops.ts` reads it after our own check. Same terms: only the shop's own words, 72
  hours, and a list that cannot be read closes nobody. A shop that posts only single cards is closed here, because we sell sealed product.
- **What it changes:** 274 in-stock rows, the lowest price on 43 products and the only one on 3. The Lost Caverns of Ixalan Gift Bundle is $410, not $250.
- `data/public/closed-shops.json`, which the sister sites read, stays what our own reads found: a listed shop is still asked here.
- "Local Pick-Up and Purchase Only" in a title is pickup only (`lib/pickup-only.ts`).
- `tests/page-stock-check.test.ts`, `tests/pickup-only.test.ts`. Undo: the `demoteListedShops` line in `runImport`.

## 2026-12-22: The cheapest shops' own pages are opened, and believed only about their own product

A feed says "available" for boxes the shop will not post, or has sold since. The US Avatar Collector Booster Box led at $399.99 at a shop that sells it
over its counter only (the next asks $487.99); so did the Final Fantasy Play Booster Box, and 27 more products led with a price nobody could pay
online. Until now this site read only what a shop says about all its orders.

- **`verifyCheapestPages` (`lib/importer.ts`, DexCompare's)** opens the pages of the cheapest in-stock shops of every product and market until four
  pass, the cheapest of every product first, and writes a row as sold out when its own page says it is for the shop counter, collected and never posted,
  behind an account or a raffle, or sold out. A page that cannot be read is believed. 20 products at a time, one request at a time per shop, about
  12 minutes a run; a shop that answers 429, or refuses three pages running, is left alone. `SKIP_PAGE_CHECK=1` turns it off.
- **`lib/shop-page.ts` reads a page with places**, so only the item's own part speaks for the item. Read as one text, 330 of the 9,729 pages opened today
  would have been refused for words in a block the shop hides (Gameology), a menu (Goblin Games), a banner (Gamelandia), a closed dialog (Total Cards) or
  on another product's card (Nova Games, The Adventurers Guild).
- **Shopify pages are asked for the shop's own country** (`?country=`, `feedCountry`, as the feeds are). A shop that doesn't post to the United States
  answers our runner "Sold out" for everything; a sold-out sign counts only when the page answers for the country asked.
- **Measured** over the same pages with the rules as they are here: 67 rows are written as sold out, 29 of them the lowest price of their product, 9 of
  those the only one.
- Gator's Card Den's "Pokemon sealed products are only available in-store" is a rule on DexCompare and not here.
- `tests/page-stock-check.test.ts`. Undo: the `verifyCheapestPages` line in `runImport`.

## 2026-12-22: A price import can be started by hand without a release

A fix in how prices are read shows at the next import, and GitHub starts the scheduled ones one to nine hours late. Started by hand, the import was
always a release, so a wrong price stayed up until the schedule got round to it. `sealed-import.yml` now takes `prices_only`: the run a schedule
would have made, started now. Its prices go live the usual way (`publish-live-data.sh`); its data commit carries no `[deploy]`, so nothing builds. Left
unticked, a run by hand is a release as before, and so are the runs the freshness check starts. `tests/vercel-ignore-build.test.ts`.

## 2026-12-22: A product page's first line: "in US stores", with TCGplayer's lower price beside it

A free ChatGPT answer has a page's title and about 200 characters from its heading on, so a product page's first sentence has to be right alone. Read
against the day's 1,614 US products with something open, it was not:

- **It called a store the cheapest "in the US" while TCGplayer asked less on the same page:** 667 of the 1,461 products a US store had (9% less in the
  middle case). It now says "in US stores" and gives the other price: "$399.95 at Galactic Toys & Collectibles ($389.01 on TCGplayer)". TCGplayer stays a
  marketplace: "on TCGplayer", never a store and never counted as one.
- **It said nothing on the 153 products only TCGplayer has.** It now gives TCGplayer's price and says that no US store we check has it.
- **A long name pushed the price out of the 200 characters:** 764 products, because the heading and the sentence both say it. When both don't fit, the
  sentence leaves the name to the heading right above. Six are left, with names of 118 characters or more.
- The pre-order pages read store pre-orders only, so their line says "in US stores" as well.
- `productAnswer` in `lib/answer-lines.ts`, drawn by the same `AnswerParts` as every other page's line. Titles, headings and descriptions are unchanged.
  `tests/answer-lines.test.ts`.

## 2026-12-22: The tags of a WooCommerce shop's products are read like a Shopify shop's

DexCompare's most looked-at box led with $54.99 when every other shop asked $98.95 or more: the shop, Northeast Games & Hobbies, marks what it sells over the
counter only with a product tag, "In Store", on a page whose "Add to cart" button works all the same. The reader of Shopify shops has always read tags; the
reader of WooCommerce shops (26 here) never did.

- `wooProduct` in `lib/feeds.ts` puts a product's tags with its name and its words, for the pick-up rule and the raffle rule, as on Shopify.
- **"In Store" alone counts at that one shop only** (`COUNTER_TAGS` in `lib/pickup-only.ts`): elsewhere it can mean "in stock".
- "Retrait boutique uniquement" (La règle du jeu, France, 91 products) is "collected in store only" too.
- Read against the shops' listings of the evening, no Magic listing carries either tag today: nothing changes here until one does.
- `tests/pickup-only.test.ts`. The file is the same on DexCompare.

## 2026-12-22: The Black Friday and Cyber Monday pages open with a price too

They stay up all year, and ChatGPT opened /us/black-friday 13 times in the day to 22 December. Their first words were a count ("76 deals today, up to 50% off"), so an assistant that keeps about 200 characters had no
price from them. They now open as the deals pages do: the two deals most shoppers want, each with its price, and the day. The two come from the page's own
list, in stock and never a pre-order, at the price and the discount the list shows, so the first line cannot disagree with it. A country with no deal under its
stores' median keeps the count. `HolidaySalePage.tsx`, `topDeals` in `lib/deals.ts`, `tests/black-friday.test.ts`.

## Blank product photos show the site's mark (Bill, 2026-12-22)

The live audit found dead store photos leaving empty tiles. `ImageFallback` (one listener in the layout) retries a failed photo once,
then shows the site's mark at 35% on the same plate. It also catches a photo that failed before the script ran. Nothing moves, and
no store photo is copied or replaced in our data. `tests/image-fallback.test.ts`.

## 2026-12-22: Offers most visitors cannot take, in the shops' own words

The pages of the two cheapest shops of every product were read for what they say about who may buy and how it arrives (6,259 pages here, 7,724 on
DexCompare). Twenty-eight listings in stock on the two sites were not a box anyone could order and have posted. The wordings are rules now, each with the shop's text
in the tests:

- **"LOCAL ONLY", "[Local Pick-Up]", "… IN STORE PICKUP" as a label on the title** (Ronin Games' Nauctis pre-orders), and **"LIVESTREAM ONLY", "(LIVE RIP ONLY)",
  "LIVE STREAM - …"**, a box the shop opens on its stream: `isTitledNotPosted` in `lib/pickup-only.ts`. It reads the title alone, because a description says such
  things about tournaments and about pick-up in general. The listing still names its product; it is only never a price.
- "LOCAL PICK UP/DELIVERY ONLY." (LVLUP Games) and "(IN STORE, NO SHIP)" (Cellys Sports) in the text a shop's feed gives, the same file.
- "Pre orders are limited to Pokemon league attendees only" (Dice Cup Cafe): `lib/invite-only.ts`.
- "Only available in-store." as a sentence of its own (Mega Games Penrith) and "En magasin seulement" beside the price (Remi Card Trader), on the listing's own
  page: `lib/page-stock-check.ts`.
- "*BREAK* Magic the Gathering: Final Fantasy Play Booster Pack" at $9.00 (Collector Store) is opened on a stream: a title that starts with BREAK is not
  sealed. "Limit Break" is a deck and stays. And "March of the Machine The **Aftrmath**" (Event Horizon Hobbies) is The Aftermath, not the big set: its C$149.99
  box led March of the Machine's draft box in Canada, where the next shop asks C$249.99.
- Left alone, because anyone can buy: "(IN STOCK IN STORE)", "£5 cheaper in store", limits per customer, deposits, a shop that opens packs on its stream unless
  the buyer asks for them sealed.
- Read against every sentence and all 63,082 titles of the day: only these listings change. `tests/pickup-only.test.ts`, `tests/invite-only.test.ts`,
  `tests/page-stock-check.test.ts`, `tests/sealed-title.test.ts`. The first three rules are the same on DexCompare.

## 2026-12-22: The eBay row's listing is one new, unopened unit of the product, at a price that can be true

The peak study read every first eBay row here and on DexCompare. About 100 were wrong: the foil of a drop on the non-foil's page, a bare deck without its box, a
box or a shop's display on one pack's page, an opened kit. The eBay row stands first in every price table, so that is the first price a visitor sees.

- **eBay's own condition counts** (`notNewCondition` in `lib/ebay-rules.ts`): graded, used and opened are refused in every language we read, on every feed, by the
  sweep, by each product's own search and when a stored row is read. "Ungraded", "Unspecified" and "New without tags" stay: sellers of sealed product pick them.
- **The foil in brackets, between stars or cut off** (`lib/sealed-title.ts`): "[ FOIL ]", "(FOIL)" and "*FOIL*" were thrown away with the shop codes and sellers'
  notes that brackets and stars usually hold, so 41 foil listings were filed under the non-foil drop. eBay cuts a title at 80 characters, sometimes inside "Rainbow
  Foil", so "Rainbow" alone marks a foil drop too. No shop's listing changes product.
- **New refusals by title**, each from a listing that opened a table (`tests/ebay-rules.test.ts`): "deck only", "outerbox not included", "NO BOX", "READ - 99%",
  "(READ!)", "Openned", "Selection", "Deadpool, Trading Card", another game's "Solforge", "(PACK OF 15)" on a pack or a prerelease pack, and a row of sets ("Horizons
  Innistrad Ikoria Core Phyrexia"). One world beside a set's name is normal ("Lost Caverns of Ixalan", "Neon Dynasty (Kamigawa)"), so that last one needs two.
- **The price band** (`ebayFloorFor` in `lib/ebay-offer-row.ts`). With three stores in stock and a cheapest of 100 or more, a listing must ask at least 70% of the
  cheapest store or of TCGplayer's market price, whichever is lower (60% before). None may ask more than three times the higher of the two, or ten times a sold-out
  product's last store price. TCGplayer's price is a yardstick here and is never shown by this rule.
- **Stored rows are read again at every eBay run** (`refusedToday` in `lib/ebay-sweep.ts`). A row lives three days, so a new rule left the wrong listing up until its
  feed was next replaced. A row goes when its condition is not new, or when neither matcher takes its title for the product; a product left with none is searched in
  the same run. If the rules refuse more than a fifth of what is stored, nothing is dropped and the log says so.
- Measured on the day's 3,114 product pages with an eBay row: 93 change, 66 of them to an eBay search and the rest to the right listing. 145 of 11,267 stored rows go.
  About 16 of those are right listings on three leftover pages whose titles today's rules already file under the product's main page; the leftover pages end when
  their last old store rows do.

## 2026-12-22: A sample of a Collector Booster is not a Collector Booster

"DUSKMOURN - SAMPLE COLLECTOR'S BOOSTER PACK" (Sky Fox Games, C$19.99) led Duskmourn's Collector Booster Pack in Canada, where the next shop asks C$99.99. The
sample is two cards and comes with a Commander deck. "Sample pack" was already refused; a booster title with "sample" anywhere now is too (`classifyIn` in
`lib/sealed-title.ts`, where "sampler" already was), and a Commander deck that says it holds one is still the deck.

## 2026-12-22: A page left out while its listings are on another product's page leads there

When two names turn out to be one product, one page gets every listing and the other ends, its address kept with the product (`mergedPages` in `lib/focus.ts`). A
page only ends when its last row goes, and a store we could not read that day keeps its old row for a day. In between, the page had too few stores to be listed, so
its address led to the list of every Commander deck or drop: 20 products tonight, among them "Fallout: Out of the Vault - Science! Commander Deck". `movedAway` sends
such an address to the product its name reads as today, when that one is listed, with the product's id so that its price alerts follow. A page that is listed is
never sent anywhere. All 20 read, all right. The same on DexCompare (37 there). `tests/focus.test.ts`.

## 2026-12-22: Third release of the day, on the owner's yes

The owner was asked "Release DexCompare now, and MTG Compare once its fix is merged?" and chose "Release both today" (23:06 UTC), so what merged since 11:36 UTC does
not wait for the evening import: above all the quick view, whose first screen on a phone had shown no shop since the day before (#612). GitHub was starting the
scheduled jobs hours late that night. DexCompare went out at the same time through its own release workflow. No code changes with this entry.

## 2026-12-22: The list pages an assistant's index reads every day open with their answer

OpenAI's index reads `/us/compare-magic-sealed-prices` 23 times a day and `/us/cheapest-packs` 27 times (its own reader, 21 December). Free ChatGPT answers from its own index, which keeps a page's title and about 200 characters from the heading on. On these pages those characters described the
page ("Every sealed product that holds a fixed number of booster packs, ranked by ..."). Each now opens with what its heading asks, from the figures the page already shows (`lib/answer-lines.ts`):

- `compare-magic-sealed-prices`: the Play Booster Box most shoppers want, at the cheapest store that has it (the home pages' own line).
- `cheapest-packs`: the price of one pack today and what buying it that way costs.
- `box-value`: the box whose cards are worth most against its price, in US dollars in every region, as the page counts it.
- `releases`: the next set, its day and its cheapest pre-orders. `out-of-print`: two older products most stores still have.

A pre-order is never the pack price's answer, because it is not in stock. The sentences that followed are shorter, so no page grew. Titles, headings and
descriptions are unchanged (Google's title freeze runs to 25 December). `tests/answer-lines.test.ts`. Undo: take `<AnswerLead parts={line} />` off a page.

Reading those first lines found one wrong number: "March of the Machine: The Aftermath Set Booster Box" led the cheapest packs of Australia, Canada and Europe, its
price divided by 30. It is the Epilogue Booster display, which holds 24 boosters of five cards (Wizards' "Collecting March of the Machine: The Aftermath"). 24 now
(`lib/packs.ts`), so it leads nowhere. Every other box count of the 143 boxes and bundles we list was read again and holds.

## 2026-12-23: The search box finds a product by what people call it, and says what is close when nothing is

DexCompare's search of the same day, with Magic's own words. The old search wanted every word typed to be in a product's name, type or set, so "fat pack", "ff7
commander deck", "cheap collector booster box" and "boosterbox" found nothing, and "d&d" found 1,187 products. About 280 searches were read before and after: the
first results are the same or better.

- **The dictionary is one file**, `lib/search-words.ts`: other names for a set ("lotr", "dr who", "d&d"), for a kind of product ("fat pack", "precon"), for a product
  ("ftv", "ff7"), and words that name no product ("cheap", "factory sealed"), left out only when nothing has them. A new name goes there with a test in
  `tests/search-words.test.ts`. A year is such a word too ("bundle 2026"), but a product that names another year is never shown as found ("core set 2022").
- **Typos**: a missing space ("boosterbox"), the start of a word still being typed, and of the three-letter words only "box". A figure is never a typo, and a word the
  catalogue knows is never changed.
- **Nothing has every word**: a single card's name comes first ("sol ring": the cards, and "See every card for …" as the last row, where the full list of sealed
  products was empty). Else "No exact match for “…”. The closest:" and up to 24 products (five in the box), a rare word counting for more than a common one, the set
  and kind the visitor named first. They are never counted as found: the event still goes out as `search_zero`.
- **Outside the US**, after a miss the page looks in the US list as well and links to it when a product matches there. It never guesses at shipping.
- The privacy page said that nothing typed is ever sent. The words of a search that found nothing are counted, and from the third letter the words go to our own card
  search. It says both now.

## 2026-12-23: The empty shortlist says what works, and one store count a page

- The phone bar's "Shortlist" tab and the header's cart open a drawer that is empty for nearly everyone, and it told them to "Tap + Shortlist beside any store's
  price". The rows have had no such button since 12 December (`CART_ADD_ON` in `components/cart/CartAddButton.tsx`, the owner's cut). The drawer and /cart now say what
  helps with an order of several products, Best Basket, with a button to it in the visitor's own region (`regionPage`), then the deals. Prices saved before
  12 December still show and still check out. If the save button comes back, `tests/shortlist-empty.test.ts` says so and the old words can too.
- A region's home page gave two store counts: 313 US stores in its title and opening, 294 in the market report further down, which counted the stores with a listing
  that day. The report uses the stores we check too (`storesInMarket`, `lib/home-report.ts`).

## 2026-12-23: One Sort box over a list, and it says the order the list is in

The browse page had two Sort boxes on a computer: its own ("Recommended") and a second one a row lower that said "Price: low to high". The second bar took every list
to be cheapest first, so that was its default everywhere and picking it did nothing. Only the type pages are: a set's page goes by kind of product and /deals puts the
biggest saving first. Its price filter also covered only the 48 cards on the page, so "Under $50" showed a few of the 568 there are in the US.

- **The browse page's own bar alone sorts and picks the set and the price** (`BrowseGrid.tsx`). A price band works over every product, is in the address
  (`?price=0-50`, `bandKey` in `lib/grid-sort.ts`) and in the phone's Filters sheet. The second bar (`GridControls.tsx`) keeps what the first lacks: era, language where
  there is more than one, and the Premium filters, padlocked as before.
- **Elsewhere the box names the order the list is really in** (`ownSort`): "Price: low to high" only when every price is in order, else "Recommended", on /deals
  "Biggest saving". Picking the price then sorts by it.
- The bar reads its cards again whenever the list changes. Its mark was the first product and the length, so a search that kept both left the old cards filtered.

`tests/grid-sort.test.ts`. The server's HTML keeps the same products in the same order.

## 2026-12-23: the short addresses people and assistants guess lead to the page they mean

Read from Vercel's own request log (22 Dec 00:52 to 23 Dec 00:52 UTC). Nearly all of the 8,535 not-found answers were one crawler asking for
product and shop pages in the wrong market, and those ended with #595. What was left was mostly guesses made for a person: ChatGPT opened
`/us/preorders` and `/uk/preorders` twice in an hour and got a 404 each time, others `/us/products/<product>` and `/us/type/booster-boxes`.
`next.config.js` now sends each to our page in one hop: pre-orders to the release dates, `product`/`products` to `/p/`, `set` to `/sets/`, a
kind of product without `/type/` to its page, "booster boxes" to Play Booster boxes, `/search` to the product list in the US and NZ too.
A new kind of product in `lib/sealed-title.ts` needs its slug in that rule; `tests/short-addresses.test.ts` fails until it has it.

## 2026-12-23: The quick view follows a product to its new page

A product card is drawn once and tapped later: in a tab left open, or on a page the CDN still holds. When its page has joined another product's in between
(`lib/focus.ts` mergedPages), the product page redirects, but `/api/quick` answered 404 and the panel had no prices. On 22 December a visitor with an older tab open got five empty panels in a row, all Final Fantasy decks. The route now answers with the product the page joined, by the product page's own rule (`mergedTarget`). A product that
was culled, or that nothing lists here, still gets the 404 and the panel's link to the full page.

## 2026-12-23: One Filters button, and every filter covers every product

On a phone the product list had two filter buttons, "Filters" and under it "More filters", and the second one worked on the 48 products of the page alone:
"Universes Beyond" said "28 of 48" over a list that holds 204. It stood on a row of its own, above the first product.

- **The browse page has one bar** (`components/BrowseGrid.tsx`). The kind of set, the Premium floors and saved views moved into the phone's Filters sheet; from md they
  are a row under the search bar. The products start 60px sooner on a phone. The set, type and deals pages keep their bar (`GridControls.tsx`), which holds their whole list.
- **Each filter covers every product of the region**, as the price has since yesterday. The kind of set is in the address (`?series=universes-beyond`), so a view can be
  shared. The Premium floor is not: it counts for members only.
- **The padlocks stay in sight** (owner, 2026-12-03): "With Premium" at the end of the sheet, one tap away as before, and in the row on a computer.
- **A member's saved views still open.** The ones kept by the old second bar bring back their kind of set and floor (`openView`, `lib/browse-filters.ts`).
- Rules and tests: `lib/browse-filters.ts`, `tests/browse-filters.test.ts`. A new filter on this page goes in this one bar.

## 2026-12-23: Boxing Day sales take over from Christmas Eve

The owner, 23 Dec: "We need to start re theming the site for boxing day", "I don't think any of the Christmas theme is going to
convert to any money as none will be buying at this time", "We want to leverage as much boxing day promotions as possible".

- **The sale calendar (`lib/offer-calendar.ts`, the same file on every site):** `boxingDay` now runs 24 to 26 December in the
  visitor's own time (Amazon AU and many AU and UK shops open their Boxing Day sale on Christmas Eve), labelled "Boxing Day
  sales"; 27 to 31 December is "Boxing Week" (`afterChristmas`). The bar under the header (`OFFER_BAR_PHASES`) now shows on
  Boxing Day, through Boxing Week and in the January sales' first week (`newYear`, 1 to 7 January), still without the paid button.
  On a site with a Boxing Day page the bar links it on Boxing Day too (`hrefs.boxingDay`).
- **The Christmas look ends on 23 December** (`lib/season.ts`): the hat, the red and green line and the gift card go on Christmas
  Eve, three days early. No palette, snow or new decoration replaces them: the winter look test (wt1, 21 Dec) lost buy clicks.
- Copy says only what is true: Boxing Day sales, our own prices today, TCGplayer's standing offer. No invented discount.
- Undo: `if (d >= 24 && d <= 26)` back to `d === 26`, `OFFER_BAR_PHASES` back to the three sale days, the Christmas window back to
  26 December. Pinned by `tests/offer-calendar.test.ts` and the season tests.

## 2026-12-23: The best-price box says one price from the start, and has no hole in it

Every product page on a computer opens with the best-price box (`BestPriceCard.tsx`, drawn from `lg` up; phones have `#best-phone`,
which was never affected). Two faults, measured at 1366px on four pages of a local build:

- **An empty band of 50 to 164px under the button** on all four. Both rankings' tops ("Price", "Price + shipping") were stacked in one
  place and the unpicked one was only `invisible`, so the taller one's height stayed.
- **The first price and shop a visitor read changed about half a second after the page loaded.** The server drew "Price", the browser
  switched to the default, "Price + shipping": Bloomburrow's box went from $180 to $186.59, the UK Star Trek box from £119 at a shop to
  £119.89 on eBay.

Now the unpicked top is `hidden` and the server draws the default: `useShipMode("total")` takes what the server should say. The price
table keeps `"price"` on the server; it sits below the first screen. After the change all four pages have no band and no layout shift,
and the price and shop stay, unless eBay's live listing is cheaper delivered: that one is asked for by the browser, so it can still take
the shop's place, line for line. Someone who has picked "Price" sees the box change once (shift 0.006 to 0.014, well under the 0.1 that
counts as good).

- **Every top has the same lines** (label, price, per pack, shipping, shop and time), so eBay's listing can take the place of a shop's
  without moving the page. Under "Price + shipping" eBay's top speaks in delivered figures only: the cheapest shop delivered, per pack
  with shipping, the saving against the median delivered price.
- "Prices exclude shipping" is now "before shipping" beside the price itself; as a longer label it pushed the button onto its own row.
- A reader without scripts (a search engine, an AI assistant) now finds the delivered price as the box's headline. The answer line above
  it and the table still give the item price.
- Pinned by two tests in `tests/ebay-offer-row.test.ts`. The same change is in DexCompare.

## 2026-12-23: a guide ends soon after its last word: six near guides, the rest as a folded list

Every guide page ended with "More guides", which drew all the others as cards: 45 of them, one under the other on a phone. "MTG booster box
prices" was 23,000 px long and its own text stopped at 8,100. Nobody had chosen that; the list grew with every guide.

- **Six guides near to this one** (`nearGuides`, `src/content/guides/near.ts`), as the home page's tiles (`GuideTile`, now shared by both): a
  swipe row on phones, three across on a computer. A guide about one set goes with the sets released closest to it, so Star Trek leads to
  Reality Fracture and Nauctis; one about Magic in general goes with the others like it, the same kinds of product first.
- **`dated: true`** on a guide about one moment (Black Friday): it is never offered as the next thing to read. It stays in the list below
  and in the guides index.
- **Every other guide is a line in a folded list** ("Every other guide", one tap). The links are all still in the page, so a search engine
  or an assistant finds each guide from every other as before (`tests/more-guides.test.ts` counts them).
- The same page is now 11,200 px long on a phone, 419 KB of HTML instead of 584. The home page's shelf looks as it did. The same change is
  in DexCompare. Undo: draw `guidesFor(r.region)` as `GuideCard`s again in the guide page.

## 2026-12-23: a ranked guide, "best MTG booster boxes to buy right now", redone from the prices at every read

The owner, 23 Dec: "the more new strategies we adopt and the more things we fix … we can bounce back … extensive research, A/B
testing, and learning from others as well". ChatGPT's links have moved to "best of" lists: 66% of them in the first ten days of
November 2026 against 38% a year before, and it favours pages with the year in the title (iPullRank, 416 prompts a day:
ppc.land/best-of-lists-climb-to-65-of-ai-black-friday-toy-links-ipullrank-finds). We had price lists and no page that says which box
to buy. DexCompare got the same kind of page the same day.

`/<region>/guides/best-mtg-booster-boxes-to-buy`, in all seven regions. Rules: `content/guides/ranked.ts`, pinned by
`tests/ranked-guide.test.ts`.

- **"Best" is a rule a reader can check:** price per pack today, among released boxes that 5 or more of the country's stores have in
  stock (3 where fewer than eight boxes of that kind reach it). A tie goes to the one more stores have. No opinion, no paid place.
- **Play and Collector Booster boxes are two lists,** never one: a Collector Booster costs several times a Play Booster and is another
  pack. The Aftermath and Assassin's Creed are left out, because their boosters hold fewer cards (`SMALL_PACKS`).
- **Then a pick for each reason to buy one:** Magic's own worlds or Universes Beyond (whichever the best one is not), the newest set, the
  best Collector box, an older set's Draft box, one well under its typical price, the next set on pre-order. Never the same box twice. A
  pick 10% or more over its own 30-day typical price says that it has been cheaper lately.
- **One odd listing can't win:** a price more than a third below what the middle store asks counts only when a second seller asks within
  10% of it (`SOUND`, `BACKED`). DexCompare simply leaves such boxes out; here that would have dropped Europe's three real best buys
  (€94.95, with €99.99 at the next shop, against €149.95 at the middle one), while Australia's A$135 at one shop, A$174.95 at the next, is
  rightly out.
- **The month in the title and "Updated" come from the prices' own date, never the clock,** and never go in the address. This is the one
  exception to "`published` and `updated` are set by hand" (`ranked: true`, `guidePageTitle`). The sitemap gives it the import's day.
- **The answer is the first line under the h1** (`bestAnswer`, `lib/answer-lines.ts`): the box, its price and store, the two after it, the
  best Collector box.
- **Europe, New Zealand and Singapore are held back from Google alone** (`noindex: "google"`), as product pages there are: each
  country's list is its own, so other engines and assistants may show it.
- **Its neighbours keep their jobs and their titles:** "MTG booster box prices" is every set's price, "The best Magic sets to buy" helps to
  choose a set. Both link it, and so do the lists of Play, Collector and Draft Booster boxes and their product pages.
- **Read about 21 January 2027:** its visitors over 28 days against "MTG booster box prices" (figures in the data loop log). Under it, no
  more of them. Undo: take the entry out of `index.ts`, `modules.ts`, `photos.ts` and `data.ts`, and redirect the address to
  `mtg-booster-box-prices`.

## 2026-12-23: the guides index on a phone is one row a guide, with its photo

The covers had been hidden on phones to keep the index short, so a phone saw a list of words, against the owner's rule of 18 December (every
guide shows a real product photo). A guide is one row there now: its kind and title, and its first product photo at 80 pixels beside them. The
description and the date show from tablet size up. 45 guides take 13 phone screens instead of 21. DexCompare's index, 37 screens of full
cards, has the same rows. The tiles and plates ask TCGplayer for the 400-pixel photo, not the 1,000-pixel one: they show it at 110 to 250.

## 2026-12-23: Every file a link picture opens is named in next.config.js

As on DexCompare the same day. On 22 and 23 December Rift Compare's links to its posts, sets and lists showed no picture for 15 hours: a
release had not packed the typeface with the functions that draw them, and each answered with an error. Next packs a file with a function
by itself only when it can follow the read in that function's own code. Our pictures open their typeface in shared code
(`lib/og-card.tsx`), so it is down to how a build happens to be divided.

- `outputFileTracingIncludes` now names the typefaces for `/og/**` and every `opengraph-image`. A trial build holds them for all nine
  pictures.
- `tests/picture-files.test.ts` follows each picture's code and fails when it opens a file that is not named there.

## 2026-12-23: a set's pre-order page is a price list, and after release it is the launch board

What a link post, a search or an assistant sends to `/<region>/preorders/<set>` comes for prices. The page drew every product's whole table
one after another, under a sign-up box, four tiles and a release card, with a second table of the same prices above them: 64 phone screens
for Nauctis' 20 products, the first price list on the third. After release the tables went, and the launch board that replaced them hid its
prices on a phone.

- **One list** (`components/SetPriceList.tsx`), right under the answer line: a row a product, with its photo, its name without the set's,
  its cheapest store and price before shipping, a pack's price, and how many stores have it. The same page is 16 phone screens now.
- **A tap opens every store's price in place:** the same table as before, eBay and TCGplayer first, then the stores in order. The tables are
  in the page's HTML from the server, so find-in-page, search engines and assistants read every price without a tap. An opened product's row
  stays under the header while its stores scroll by; closed from there, the page goes back to the row (`RowSummary.tsx`).
- **The order is what can be bought, then what no store has.** The sign-up boxes come after the first four products, never above the prices.
- **After release the same list is the launch board:** in stock instead of on pre-order. The launch alert is offered only while what it
  promises is not already on the list (`launchAlertMet`).
- **At the same price the store with the lower measured postage is named** (`cheaperDeliveryFirst`), on every page that names a cheapest
  store. The list said Galactic Toys for a box that Over the Brick, first in the opened table, sells at the same $119.95 with free shipping.
- **eBay and TCGplayer are one line each on a phone,** the button beside the words (`PreorderMarketplaces`): with their buttons on rows of
  their own, no store was on the screen an opened product starts with, against the owner's rule of 20 December for the quick views.
- No "pre-order at <store>" button on a row: the owner had such buttons taken out of the quick views, and an opened row has every store's.
- `tests/set-price-list.test.ts`. DexCompare's page is the same. Undo: revert this change; no address, title or structured data changed.

## 2026-12-23: the Star Trek Beginner Box is no product, and the week's falls come first on /price-moves

- **Wizards cancelled the Star Trek Beginner Box "in all regions" on 21 September 2026**
  (magic.wizards.com/en/news/announcements/statement-on-the-cancellation-of-the-star-trek-beginner-box), and one store still listed it in
  stock, so we did. A buyer would have paid for a box nobody can ship. `CANCELLED` (`lib/sealed-title.ts`) holds such products by key, only on
  their maker's own word: no store title is one, and the exporter gives them no page (`lib/focus.ts`), so the address goes to the Starter Kits
  and Beginner Boxes. The set's page keeps its note that it was cancelled, now with the right date.
- **`/<region>/price-moves` opens with its lists.** Two paragraphs on how a move is counted stood above them, and the rises above the falls. A
  fall is what a shopper can act on, and `#down` is where the weekly price-drop posts lead: falls first, then rises, then the method. A week
  with only rises opens with those. Titles, headings and addresses are unchanged. DexCompare's page is the same.

## 2026-12-23: Link pictures are light enough for WhatsApp, and a pre-order page's shows the set's products

A shared link shows its picture before anybody reads a word of the page.

- **WhatsApp asks for link pictures under 600 KB** and may show none above it
  (developers.facebook.com/documentation/business-messaging/whatsapp/link-previews). `next/og` writes PNG only, and a photo makes a heavy
  PNG. The products' pictures, the giveaway's, the Hot 100's and the pre-order pages' go out as JPEGs of quality 88 (`lib/og/jpeg.ts`, plain
  JavaScript, so the build has no program file to forget). The drawings of words alone stay PNG.
- **A photo that cannot be drawn** no longer costs the link its picture: the card without a photo goes out for a minute, as it does when the
  photo server does not answer.
- **A pre-order page's picture takes four of the set's products from the day's data, in TCGplayer's photos** (`lib/preorder-og.ts`): the
  play booster box in front, the collector box, the bundle and a pack. It showed no product for any set, because the photos were files
  somebody had to add, and it still carried DexCompare's first logo and red. The pages come by themselves for every new set, and now their
  pictures do too. Never a shop's photo: before a set is out those can be blank stand-ins.
- **The white around each product is cut off first** (`lib/og/trim.ts`), so a box and a bundle stand there at one size. With no photo at all
  the words go out alone, for a minute.
- **"Store prices" once the set is out.** Star Trek's still said "pre-order prices" six weeks after its release.
- Drawn with the real photos and looked at one by one: eleven products, the giveaway, three Hot 100s and the three pre-order pages weigh 115
  to 185 KB. As PNGs, 25 products asked on 23 December had weighed up to 608 KB and the giveaway 467.
  `tests/og-jpeg.test.ts`, `tests/preorder-og.test.ts`. DexCompare's are the same. Undo: revert this change. No address, title or text on a
  page changed.

## 2026-12-23: the guides list the booster boxes that are in stock

Six guides said "None in stock right now" of Play and Collector Booster boxes that up to 123 US stores had, the by-country guide said it of the
United States, and two posts on the dearest boxes had no Collector box in them. AI assistants quote these pages, so the answer went further
than the page.

- **Why.** `familyIn` (`src/content/live.ts`) reads a market's products by a word of their name ("Play Booster") and then picks out the boxes.
  The read was cut to four times the rows a page shows before the boxes were picked out, and a market's cheapest "Play Booster" rows are all
  loose packs. It worked while the catalogue was small. **A read's cap goes after the filter that decides, or stands far above what a market
  lists** (`NAME_ROWS`, 2,000; the widest name brings 230 rows today).
- **By country:** one read for each market and kind of box, instead of 280 rows for all seven markets together.
- **A pre-order is not in stock.** The same read leaves out sets that are not out yet, and a table that does list one says "Pre-order · 8
  stores" (`whereText`), as the deals pages do.
- **One pack count.** These guides divided by one count per kind of box (36 for every Draft Booster box), the rest of the site by
  `src/lib/packs.ts`, set by set. Sixteen older boxes were divided by a count that is wrong or not confirmed: Double Masters 2022's Collector
  box by 12 (it holds four packs: Wizards' Collecting article, read 2026-12-23), and The Aftermath's Set box stood at $3.30 a pack in a table
  under a tile that said $4.12. The guides use `packs.ts` now: a box whose count is not certain shows no price per pack, and Play Booster
  boxes and Bundles have one. Sentences that gave one count for every set are corrected.
- `tests/guide-boxes.test.ts` reads every kind of box in every market against the whole catalogue. Undo: revert this change; no address,
  title or heading changed.

## 2026-12-23: a page's shop photo follows its shop, and TCGplayer's catalogue gives its photo before anybody sells there

A page kept the first photo it got until TCGplayer had one. Shops open a pre-order with a stand-in and put the real picture up later: the page
never noticed. Of the 109 products that show a shop's photo, Nauctis' two booster box cases (on pre-order) showed a blank white box with the
set's name on it, and Darkhold Destiny's case a photo that no longer loads. The same as DexCompare's, where it was 22 pages.

- **When the shop whose photo it is shows another one of this product now, and no shop shows the old one, the page takes the new one**
  (`nextPhoto`, `photoOwner` in `lib/importer.ts`; full runs only). On the day's data those three pages change, each looked at beside the
  photo it replaces. Never the largest photo of any shop: on DexCompare that would have put a shop's banner on a page that was right.
- **A shop that stops listing a product leaves its photo**, which is fine while it loads. Those (nine a run) are asked for with a HEAD, and only
  one the server says is gone makes way for the best on offer.
- **TCGplayer's photo without a TCGplayer price.** A product TCGplayer catalogues before anybody sells it there (nine Secret Lair x Star Trek
  drops today), one nobody sells, or one whose ask was refused as a placeholder gives its photo to the page we already have of it, never a price
  or a new page (`tcgPhotoProducts`, `photosFromCatalogue`, `dropPlaceholderAsks`). Two catalogue products read as one give neither. With the
  photo goes the product's number, by which TCG Prices reads our shop prices. Read against TCGplayer's whole catalogue of the day (2,998
  products): 80 photos, four of them of products that have a page here, all four the right product.
- `tests/importer.test.ts`, `tests/tcgplayer.test.ts`. Undo: revert this change. No address, title, text or price changed.

## 2026-12-23: a product that sells under its type's floor is shown at its own price

A floor (`floorCents`) is one guess for each KIND of product: a scene box US$25, a pair of Commander decks US$100. A price under it was
dropped without a word. Marvel's and Star Trek's scene boxes sell at US$19 to 25 now, so their US pages stood at exactly US$25.00, up to
three weeks long. The Commander deck pairs of Edge of Eternities (US$88.73) and Lorwyn Eclipsed (US$79.46) said that nobody had them, and
Aetherdrift's (US$62.23) showed one shop at US$104.99.

- **TCGplayer's market price is what that very product sold for lately.** Where it says the guess is too high, the floor is 60% of it (80%
  for a pair of decks, of which one alone costs up to three quarters), never more than the type's (`believableFloor`,
  `admitUnderFloor` in `lib/importer.ts`). Only for scene boxes, Commander decks and pairs, other decks, bundles, prerelease packs and
  starter kits. **Secret Lair keeps its floor**: single promo cards are titled as drops and sell for US$3 to 18. So do boxes, cases and
  packs. Two catalogue products read as one speak for neither.
- Tried on TCGplayer's whole catalogue of the day (2,998 products): seven products come in, each the right one, and twelve stay out: eleven
  Secret Lair titles and one box of another kind. The import's log names every listing it lets in, and every one it still leaves out.
- A run that does not read TCGplayer uses the market prices of the last one that did, or those rows would come and go.
- **The price history starts again for such a product** (`forgetFloorDays`): the floor had recorded US$25.00, or nobody in stock, and the
  first real price would have read as a fall or a comeback that no shop made. On today's files it changes nothing: no price is under a floor.
- Deals and price alerts' deals keep the type's floor: a deal is left out, never a wrong one. (Changed the same day: the next
  entry.)
- `tests/importer.test.ts`, `tests/price-history.test.ts`. Undo: revert this change. No address, title or text changed.

## 2026-12-23: the deals lists believe a price the import has checked

The first import with real prices under the type floors (the entry before) let in 148 listings of 12 products, read by eye: each the right
product. Then 15 of those prices were missing from the deals: the lists asked the type's floor a second time. Star Trek's Divergent Timeline
scene box at US$20.95, where 66 shops ask US$34.99 in the middle, was a deal at US$25.00 the day before and none at its real price.

- `listFloorCents` (`lib/sealed-title.ts`) is the floor of the lists: deals, price per pack, the sale pages and the alert feed's deals. It is none
  for the kinds the import judges product by product (`MARKET_FLOOR_SHARE`), and the type's floor for the rest. Until this day no price on the
  site was under its type's floor (0 of 3,911), so the second check had never left out anything.
- Under half the median is still no deal: the two Marvel scene boxes in the US (US$15.99 against US$34.99) come back when the shops in the
  middle follow.
- `tests/deals.test.ts`, `tests/alert-feed.test.ts`. Undo: revert this change. No address, title or text changed.

## 2026-12-24: five shop spellings that hid or misfiled a product

Read from the pages only one shop fills and from `data/sets/unknown-preorders.json` (pre-orders that name no set we know).

- "Modern Horizons II" (and III) is the set; the plain "Modern Horizons" pattern refused it and nothing took it up. Four Boards & Swords boxes.
- "Drakhold Destiny", "Dark Hold Destiny" and "Darkhold Fantasy" are Marvel: Darkhold Destiny. Five Card Dynasty (CA) pre-orders.
- A "Strixhaven" Draft Night is Secrets of Strixhaven's: the 2021 set never had one, and the photo of the one filed there (tokenmtg) is named
  `mtgsos`. Its old address leads to the right page. An option of a listing is read the same way (`isOther`, `lib/listing-options.ts`).
- "Nauctis: The Sunken Realm Destiny Bundle" mixes two sets' names, so it is refused as vague; it had a page of its own.

Replayed on every title we hold (58,488 with eBay's): 12 change, each read. Still unfiled on purpose: Kamigawa Titanbreach, Zhalfir and Star
Wars, which Scryfall does not list yet; set discovery takes them when it does.

## 2026-12-24: a shop that renames its Magic collection is found again

26 of 882 shops gave "no products read", some for weeks. Asked again by `probe-stores-eu.yml`, nine still sell sealed Magic, under another
collection name: Maine Phase Hobbies (85 in stock), Boss Minis (35), Legends and Collectables (25), Got Item! Games (24), Gear Gaming
Bentonville and Fayetteville (13 each), 1st Capital Gaming (10), Creatorpult Games (8), Old School Games and Cards (45, all sold out that day).
`src/data/stores.json` has the new names beside the old ones (a shop's pre-orders come back). Creatorpult keeps only its old, empty one: it has a
collection per set, so the import looks them up again each run. The others answer with no sealed Magic or no longer answer as a shop we can read, and are left as they are.

- **Why the import never found them itself:** it does look in a shop's sitemap, but `HANDLE_EXCLUDE` (`lib/feeds.ts`) was still DexCompare's
  list and refused every collection named "magic" or "mtg". Those words are off it, and "pokemon" is on it.
- Some sitemaps name no collections, so after the sitemap the import asks for the usual names (`CONVENTIONAL_MAGIC`), up to the first that holds
  three sealed products (`findMagicCollections`). Only for a shop whose own collections came back empty, never one that turned us away.
- **Two pages of one listing each were another page's product**, by the listing's own photo: Avatar's "Starter Kit" is the Beginner Box, and the 2022 Arena kit named after the two cards on its box is the 2022 kit
  (`SAME_PRODUCT`). Their addresses lead to the right page.
- `tests/feeds.test.ts`, `tests/sealed-title.test.ts`. Undo: revert this change.

## 2026-12-25: the daily Bing submission failed for three days, and every check was green

On 22 December (#603) `lib/indexnow.ts` took `productNoindex` from `lib/index-tiers.ts`. That file read its list of headline types from
`lib/stock.ts`, which leads over `format.ts` and `regions.ts` to `next/navigation`. The job (`indexnow-submit.yml`) installs no packages, so from
23 to 25 December it stopped before its first line, and Bing and Yandex were told of no page.

- The list lives in `lib/index-tiers.ts` now, which imports nothing, and `lib/stock.ts` takes it from there. The same six types as before.
- `tests/no-install-jobs.test.ts` loads every script whose workflow installs nothing, from a copy of `scripts/` and `src/` with no
  `node_modules` above it. Before this change it failed with the job's own error.
- Not an install step in the job: that would take longer than the submission and be one more thing that can fail.
- What was sent when (`.indexnow-state.json`) had never been saved, because the first run that would have done so was the first to fail. So every
  page is new to the job: 1,000 a run, hubs first, about five days to go round once (some 5,000 pages).
- Undo: revert this change. No address, title or text changed.

## 2026-12-25: a partner store's dated sale takes the season bar's place in its own market

Owner: "Cardboard Hero ... 20% off on both stores ... advertise on our site ... we need like a time period on it as well." `lib/store-offers.ts` holds the
offers (empty until the store's own terms and dates are read), `StoreOfferBar` draws the running one on that market's pages in place of the Boxing Day bar,
so no second line is stacked. Both ends are checked in the browser, so it leaves on time with no build. Links carry our referral and an Ad label
(placement `store-offer-bar`). It never changes a price, a rank, an alert or a feed (`tests/store-offers.test.ts`).

Later the same day, the terms from its email and two banners: 25 and 26 December, online at both shops, off at checkout with no code,
items already on sale excluded. Entered in `lib/store-offers.ts`; it ends by itself at midnight Atlantic time on the 26th. Each shop's own
banner shows on that shop's page only (`StoreOfferBanner.tsx`), while the offer runs; the bar across the Canadian pages stays one line of text.

## 2026-12-25: One product's prices no longer load every price

Bill, 25 Dec: "when I click the pricing, it takes ages to load". A day of Vercel's request log showed that most real openings of the price
pop-up are worked out by a server, not answered from the CDN (Dex 70%, MTG 97%: a long tail of products, six edge regions with a copy each, and
every release empties them all). The first of them on each server instance, and again after each new price snapshot, read and parsed all of
`offers.json` (64,000 rows, 27 MB) to show one product, and held up every other visitor of that instance meanwhile.
`lib/public-data/sorted-file.ts` now finds one product's rows (and one eBay feed's) by a binary search on the file, which the export has always
written sorted, one row per line; a store's rows by a pass over the bytes. A file in any other shape, or a query over every row, loads it whole
as before, and `tests/sorted-file.test.ts` holds both ways to the same rows. The engine also narrows `productId_store`, and a downloaded
snapshot is unpacked off the main thread, with 3 s at most (20 before) for GitHub to name the newest one.
First pop-up on a fresh local server: 0.2 s (DexCompare, the same engine: 1.17 s before, 0.26 s after). So keep reads in pages and routes keyed by product; a new read over every offer brings the wait back.

## 2026-12-25: m1, the quick view's "Compare with another product" button, cut early (owner's 20 Dec cut rule)

Read from the stored A/B counts on 25 Dec (Dex + MTG pooled): buy clicks per quick view 43.3% without the button vs 38.9% with it
(-10%, p 0.049), paid clicks -15%, and on MTG alone buy -21% (p 0.001) with visitors split evenly (195 vs 196). The button pulled
people away from the prices. m1 ends 25 Dec 05:00 UTC in `lib/xp.ts`, so everyone gets "off" from the next release.

## 2026-12-25: One lost script file blanked the page for Google

Google's live test of a DexCompare product page (Search Console, 25 Dec) came out as an empty `<body>`: 2 of 48 files did not load, React threw
error 423 and wiped the page the server had sent. A second test was fine, so it comes and goes. Repeated on a local build: any one of 28 of the page's
33 script files, failing after the loader has started, left a blank page (25) or "Something went wrong" (3). `lib/keep-page.ts` is an inline script, first in
`<head>`: when a `/_next/` script fails it keeps the page as sent and puts it back if it is wiped (`app/error.tsx` draws the kept page too). After it, all 33 can fail and the page stays.
It treats every browser alike and costs nothing while nothing fails. Whether this is why Google dropped DexCompare pages is not proven: MTG Compare had the
same weakness and kept its pages. Read again: the 120 most-visited pages, 23 Dec (Dex 16 of 45) and 25 Dec (9 of 45).

## 2026-12-25: A bold Boxing Day deals block, with its own TCGplayer row

Bill, 25 Dec: "boxing day deals need to be more fancy and more ads for the websites to maximise our earning potential - we dont want to
miss it". From Christmas Eve in the first time zone to New Year's Eve (`lib/boxing-push.ts`, read from the offer calendar), the home page
carries `BoxingDayDeals` under the hero: one solid red band with today's real numbers (deals 10%+ under the store median, the biggest gap,
the cheapest of the four shown), the four best deals, and a TCGplayer and eBay tile pair under their own placements (`boxing-tcg`, `boxing-ebay`),
shown at every width even though the other inline banners stay off. The Boxing Day page leads with the same band and row. No pop-up,
overlay, countdown or "was" price (his 20-22 Dec removals stand). The CSS is one block, `boxing-deals:start … end`; delete it and the two
mounts to undo. Read the boxing-* placements on 27 Dec and 2 Jan.

## 2026-12-25: The home page opens on one full screen again, with scroll motion and one light for every page

Bill, 25 Dec: "I like the old hero was better, where it's just one massive screen, and it filled up the entire screen. And I want more scroll
animations"; the home page, "all the other pages as well, and the theme"; Premium, the giveaway and ads must be there. This reverses the short,
words-only hero of 2026-11-13 ("get rid of the products on the hero") and the no-glow part of the 22 Dec clean look.

- `Hero.tsx`: `min-height` is the screen less the header. The words and the search, the five most popular products as a hand of lit cards
  (`HeroHand.tsx`, each a link with its cheapest price; `SoftHeroHand.tsx` moves the landing page's to the visitor's region on the grid's own
  request), the six ways in on a glass bar, four chase cards in the air at the sides from 1200px (decoration, lazy, never loaded on a phone).
- All of the look is ONE block at the end of `globals.css`, `show:start … show:end`. The motion is CSS only and transform only: the hand opens as the
  page scrolls, sections rise, cards tilt under the pointer. Nothing starts invisible, and `prefers-reduced-motion` turns all of it off.
- Set pages carry three of the set's own products beside the heading (`PageFan.tsx`), wide windows only.
- The page's one ad block shows at every width again, below the first products (`InlineAds` / `LandingAds` `home`), except while the Boxing Day
  block carries its own.
- Premium is on the home page: `HomePeek` (the plans' own component, below) sits after the first products, two rows readable and the rest blurred.
- Unchanged on purpose: every URL, title, h1, h2 and JSON-LD; the search; the paid rows. Still off: pop-ups, the top banner, side rails.

## 2026-12-25: Bronze, Silver, Gold and Diamond

Bill, 25 Dec: people should want Premium and pay for it; four plans ("bronze is free tier ... diamond is the LGS functionality, and it
should be quite a lot more expensive"), the plan page laid out like MTGStocks', a Premium drop-down with every feature in the header and on
phones, our own names for the tools, and no solid colour block. The full entry is RiftCompare's (TCGEmpire DECISIONS.md, same date).

- **Plans and prices** (US$): Bronze free; Silver is the Premium people already pay for, 4.99 a month or 39.99 a year (5.99 / 49.99 for new
  members from 1 January); Gold 9.99 / 79.99; Diamond 79.99 / 799.99. RiftCompare's shared account and Stripe do the billing. `lib/plans.ts`
  and everything in `components/plans/` except `plan-adapter.ts`, `MemberPlans.tsx` and `member.css` is the same file on every site; what this site
  says is `lib/plan-config.ts`. Nobody already paying is re-priced and nothing they had moved up a level (Market Insights stays in Silver).
- **Eleven new tools** at `/<region>/premium/<tool>` (noindex): nine Gold, two Diamond. Everyone sees the top five rows; a member's browser
  loads the rest from `/api/gold/<market>`. The cheapest price, the price table and its order are free and untouched.
- **Only independent stores' own prices go in**, from the store-only history Market Insights already uses (`lib/store-history.ts`, `lib/gold-file.ts`):
  TCGplayer, eBay, Amazon and Cardmarket do not allow a paid tool built on their data. `scripts/export-public-data.ts` writes the files with every import.
- A weekly rise a real market does not make (over 75%, or over 35% with 8 stores or more) shows as no figure: it is one changed listing.
- The styles are imported by the root layout, because the header needs them everywhere.

## 2026-12-25: card pages show each marketplace's own price, in its own currency (owner)

Owner: "get some card prices on MTG compare and Dex compare ... like MTG stocks ... TCG player, they show it in USD currency. And card
market, they show it in Euro currency ... it's just a reference price". The card page's finish table is now one row per marketplace
(`RefPrices.tsx`, `lib/ref-prices.ts`): TCGplayer's market price (US$), Card Kingdom's shelf price (US$, Near Mint, in stock) and
Cardmarket's trend price (€). Nothing is converted, so no row is ever called the cheapest. The headline, movers, history and lists stay
TCGplayer's market price.

- **No new requests but one.** `scripts/buylist.ts` already downloads Card Kingdom's price list and Scryfall's bulk file; the only
  addition is Cardmarket's public price guide file, once a day. It writes `data/ref-prices/` (every card, no price floor).
- **Matched by id only** (Scryfall's `tcgplayer_id` and `cardmarket_id`). A TCGplayer id claimed with two Cardmarket ids gets no
  Cardmarket price; a figure ten times off TCGplayer's (from US$2) is refused. A source unread for 72 hours disappears, and the freshness
  job goes red.
- **What we checked and left out.** We have no TCGplayer API key: its prices come from TCGCSV's public daily copy. Cardmarket's support
  wrote on 2026-09-04 that its public price files may be used "however you see fit". Mana Pool's price export is open, but its terms forbid
  storing or distributing site content without its written consent. CardTrader gives market data on request only. Star City Games publishes
  no price list. Add one of these only after it says yes.
- Card Kingdom and Cardmarket links are plain and unpaid; TCGplayer's keeps its tag (placement `card-ref`).

## 2026-12-25: a TCGplayer price stays in US$ in every region (owner)

Owner: "even let's say if rifcompare is in Australian mode ... you can only buy it in USD and it ships to Australia. We should keep the
USD there. Like we should indicate it like in the native currency." TCGplayer's ad tiles (rails, inline block, phone strips, dock,
takeover, deals bubble) show the US$ price TCGplayer charges, written "US$" outside the US, and say so in the block's note. This reverses
the ≈ conversion of 2026-12-10 (his earlier ask); a price in a currency the shop does not charge is not a price anyone pays. The history
chart's TCGplayer line is still converted, and labelled so: two currencies cannot share one axis. `tests/ad-native-currency.test.ts`.

## 2026-12-25: One flat sitemap, and one page per guide (owner: "completely redesign the way we get SEO")

**One flat sitemap.** `/sitemap.xml` was an index of numbered files (`/sitemap/0.xml` …). Search Console, 25 Dec: Google fetched the index
within a second of each submission, but every file it named was still "pending", never read, and no inspected page showed a sitemap. For the index it
still counted 41,703 pages, the old singles site's.
Our sites whose sitemap Google reads daily (One Piece, TCG Prices, Yu-Gi-Oh!, Gundam) put the pages in the file itself, so MTG Compare now does too:
the same pages, most important first, only `<loc>` and an honest `<lastmod>`. The numbered files still answer, but nothing names them, and
they are taken out of Search Console. We do not know why Google left them: they answered 200 with valid XML, to Googlebot as well.

**One page per guide.** A guide was up to seven copies with the same words, one per country, and Google showed one or two of them at random.
`guideHome` names one copy; the others stay live for visitors and give it as their canonical (no noindex beside it, no hreflang). The home is the US
copy, or the British one for the three guides where that is the copy on page 1 or 2 (`GUIDE_HOME`). Guides whose title names the country and
ranked guides are a different page in each country and keep every copy.

Not changed: product, set and type pages in each country (they list that country's shops and earn there), every URL, and the titles.
Read: sitemap status and pages indexed after a week, guide clicks per copy in mid January. `tests/sitemap.test.ts`.

## The sign-in page: a pale, drawn panel and a Google button that is there from the start (2026-12-25)

Owner: "I hate the block on the left where it's just one solid color … it should be a lighter color … even in like dark mode". The panel beside the sign-in form is pale in both themes, with drawings (`JoinArt.tsx`: sealed boxes, cards, an alert envelope) on layered washes of colour; its palette is the `--join-*` list in the `join:start … join:end` block at the end of globals.css. Never one flat colour, never red. On a phone the form comes first and the panel after it.

Owner: "continue with Google always takes a couple milliseconds longer to load … it needs to be the same size". Google's script draws its button inside an iframe, late and at most 400px wide. So our own "Continue with Google" link, the same size as Discord's, is in the page from the start and works by itself (the redirect sign-in); once Google's in-page button has loaded it is laid over the link at the same size (`GoogleLayer.tsx`), and nothing moves. `tests/signin-page.test.ts`.

## The product lists: the photo is the tile (2026-12-25)

Owner: "the other pages can be designed so it's much nicer … probably a better one for SEO as well … we got to redesign all the other pages". On
the browse, type, deals, set and sets-index pages: a product is its photo on a lit plate, with no box around the plate, and the plate's floor takes
the colour of the product's shape (`shapeOf`, `components/list/TypeArt.tsx`). Product types are pills with a small drawing of the shape (ours, never
a maker's box). One slim bar holds the search and the filters. `WallView` switches between pictures and a price list (CSS from `html[data-wall]`,
remembered in the browser). "View deals" stays on every tile: it won its A/B test. The sets index is a wall of tiles with a photo per set (`setPhotos`, from
the committed files, no query). All of the styling is one block in `globals.css`, `wall:start … wall:end`.

Unchanged: every URL, title, h1, h2 and JSON-LD, the ads and their places, the filters and what they do.

The older-sets page keeps photos for its first 8 sets and lists the rest as rows, every product still linked: 1,043 KB of HTML became 589 KB.

## 2026-12-25: US visitors read "After-Christmas deals", not "Boxing Day"

Owner: "I'm really focused on the US." Americans do not shop "Boxing Day"; the days after Christmas are after-Christmas sales. The deals
band and the offer bar keep their dates, deals, links and placements, and only the name changes for the US (`pushForMarket` by the
market on the page, `usTimeZone` in the offer bar, which knows no market). Canada and every other market keep Boxing Day and Boxing
Week. The page stays `/boxing-day`. `tests/boxing-push.test.ts`.

## 2026-12-25: Nauctis has its own sourced pre-order guide, and US list prices

The next set's pre-order page ran on a blank guide: prices only, no prerelease date, no contents. `lib/preorder-guides.ts` now holds what
Wizards published ("Collecting Nauctis", 13 November; "Updating Our Boosters in 2027", 5 October).

- **"Booster Pack" is our Play Booster.** Wizards renamed the pack from Nauctis on and shops use both names. Product names, types, URLs and
  matching keep "Play Booster": the old name is what 25 US shops' listings already join on. The pages say the two are one.
- **US list prices in `lib/rrp.ts`:** pack $5.49, Collector Booster $26.99, Bundle $57.99, Draft Night $89.99, so US pages can say
  "below US MSRP". Commander decks carry none (the regular and Premium Edition share a type), nor does the Secret Lair Bundle (store-made
  bundles share its type). No box price is worked out.
- **Side effect, checked:** the import drops a TCGplayer ask over three times list price before release. None of today's 19 asks is.
- **Bundles by era** (9 Play, 8 Set, 10 Draft Boosters) are stated in the pack count guide with sources. `lib/packs.ts` still gives old Bundles
  no count, because the Aftermath and special Bundles differ.

## 2026-12-25: /premium is a member's dashboard (owner)

Owner: "for users who are already premium ... Can we design the premium dashboard a bit better? And like when they click premium, they
immediately enter the dashboard, and then within the dashboard, they have the option to like change the plan as well."

- **A member's /premium is their home** (`components/plans/MemberHome.tsx`, the same file on every site): their plan and its next date, four
  counts and a board from today's Gold file, their own watches, and every tool their plan opens. A visitor and a free member still see the plans.
- **Premium goes straight there.** In the header the word is a link for a member (hovering still opens the list of tools); the phone menu
  opens with "Premium dashboard".
- **"Change plan" opens the plans in place.** Up to Gold, over to yearly, down from Gold to Silver, and keeping a plan that is set to end all
  happen on the subscription the member already has, behind a second press that says what happens to the money. Never a second checkout.
  RiftCompare's `/api/sister-premium/plan` does the step and says which steps are open; a step it does not offer is not shown.
- A Silver member sees the free top rows of the Gold tools, labelled so. Only shops' own prices and shop counts, as in the tools.

## 2026-12-25: Product, set and guide pages: the photo leads

Bill, 25 Dec: "Now we've got to focus on our other pages ... So yeah, we got to redesign all the other pages of our websites now
that we got the homepage right."

- **Product page.** The photo stands on a lit plate with a soft shadow, and is larger beside the name on phones. The price card is unchanged.
- **Set page.** Rebuilt with the lists earlier today (the set's products fanned beside its title).
- **Guide page.** The heading runs the width of the page with the guide's own products (`GUIDE_PHOTOS`) fanned beside it on wide screens.
- **Unchanged:** addresses, titles, headings, structured data, price tables, paid rows and their order, ads.
- Styles are one block, `stage:start ... stage:end`, near the end of `globals.css`.

## 2026-12-25: One set's stores no longer load every store price

The pre-order pages ask how many stores list a set (`setStoreReach`: offers `where product.setCode`). The files reader narrowed a read
only when the WHERE named an indexed field itself, so this one loaded the whole offers file: 1.8 s on /preorders/<set> on a fresh server, the slowest
page a visitor could click to. `candidateRows` (`src/lib/public-data/engine.ts`) now resolves the related products first and reads those
products' offers alone (200 at most, or the whole file as before). Every row is still tested against the whole WHERE, so the answer is
the same: `tests/sorted-file.test.ts` compares the two on the committed data.

## 2026-12-25: A click answers at once

Links are never fetched ahead (cost), so between a click and the new page nothing on the screen moved. Measured on the live site from
a US runner: 0.2 to 0.5 s on a desktop, 0.6 to 1 s on a mid-range phone, longer from Asia. `src/lib/click-bar.ts` is an inline script
in `<head>` that draws a thin bar in the brand colour from the click until the address changes. It waits 120 ms first, so a quick page
never flashes it; it is fixed, so nothing moves; it stays still for visitors who ask for less motion; and it draws nothing for the
quick view, a button inside a tile, a new tab or another site. No library, no request, no prefetching. Rift Compare and OP Compare
already had one. `tests/click-bar.test.ts`.

## 2026-12-25: Boxing Day guides that answer "is it cheaper than Black Friday?"

Owner: "We need some boxing day guides to capture SEO for our websites that should be indexed ASAP". Two guides from one module
(`src/content/guides/boxing-day-sales.tsx`): `magic-boxing-day-sales-2026` (Australia, UK, Canada, New Zealand) and `magic-after-christmas-sales-2026` (US), because nobody in
the US searches "Boxing Day". `/<region>/boxing-day` already lists the deals; the guide answers the buying question from our own daily
price history (`lib/black-friday-check.ts`): today's cheapest in-stock price against the lowest from 27 to 30 November, only for products
three or more stores had then and have now, a gap of 40% or more left out as a changed listing. The shops' sale terms were read on their
own pages on 25 December and carry that date. The Boxing Day page and the guide link to each other.

## 2026-12-26: the Premium button on a phone

Owner: "the premium button on mobile is still a bit glitchy". Tapped on every site in an iPhone browser. Rules that came out of it:

- **An open menu survives a small scroll.** It used to shut after 3px, which is a thumb resting on the screen. It shuts after 80px of page scroll, a tap outside, Escape or a second tap on the button.
- **On a phone the menu is a sheet from the header to the foot of the screen.** Its own list scrolls, never the page under it, and "See Premium plans" stays in reach above any bottom bar.
- **A star button opens the same menu;** it does not jump to the plan page. The button never sits on another control or disappears on a common phone size.
- Check it by tapping and scrolling at 360, 393 and 430px, not from a photo. `tests/premium-menu-phone.test.ts` pins the parts a test can read.

## 2026-12-26 — One Boxing Day page for every region, with its own link picture (owner)

Owner, 26 Dec: posts must link to "a Boxing Day like landing page … very nice, very cool … very understandable, and very artistic and graphic", and
"the link thumbnail should also mention Boxing Day". `/boxing-day` (no region) is that page; `/<region>/boxing-day` keeps its own list and address.

- `components/boxing/` draws it (the same files on every card site; styles in `boxing.css`, imported by the page, never by the component).
  `content/boxing-day.json` holds each product's cheapest in-stock shop, read on the shop's own page on 26 December, beside our lowest price of
  Black Friday weekend. From 27 December 06:00 UTC the site's own lowest price stands in (`withLivePrices`); one far from what we read is left out.
- Never a "was" price, a countdown or a converted price: a higher price says so ("Cheaper on Black Friday").
- `/bd26/link.jpg` is one fixed picture (the open box, "Boxing Day", the site's name) and names no price. The cut-out product photos in
  `public/bd26/` are drawn once for this page, like the other share pictures; product pages still hotlink theirs.

Same day (owner: "make each thumbnail a different graphic rather than a standard one"): this site's link picture is its own drawing (`public/bd26/link.jpg`), under a new file name so no app keeps the first one. Never reuse another site's.

## 2026-12-26: a product's title names its set, never the set's code

241 of the 1,589 US product pages (1,117 of 5,703 over the seven regions) were titled like "MTG LTR Collector Booster Box price, US": past 60
characters the set's name gave way to its code, so a search for "Lord of the Rings" or "Nauctis" found no such word in the title. The change was
ready on 22 December and waited for the end of the title freeze after Google's December update.

- **A product's title may run to 70 characters**, as on DexCompare; every other page's stays at 60. Google may cut the last word or two ("price, US").
- **Shortened a step at a time** (`baseProductTitle`): the whole name; the set as players say it (`SPOKEN_NAME`: "Lord of the Rings", "Baldur's
  Gate"; a set the import found brings its own, "Nauctis"); no "Edition", no dash, "Deck" for "Commander Deck"; then "<set> … <the product's own
  name>". The deck's own name and its print ("Collector's") always stay. "Warhammer 40K" is what players call that set, not a code.
- A Secret Lair's title keeps the drop's words whole while 70 characters hold them and is never cut inside a word.
- A kind word said twice in a row is said once ("Jumpstart Jumpstart Booster Box", `saidOnce`). Titles only: the page's heading is unchanged.
- No address, sitemap date, canonical, heading or text changed. No two pages of a region share a title (`tests/product-titles-unique.test.ts`).
- **Read on 19 January:** Google clicks and position of `/us/p/nauctis-the-sunken-realm-collector-booster-box` (123 views, 3 clicks, position 15 in
  the 90 days to 19 December) and of the Lord of the Rings, Avatar and Final Fantasy boxes. The flat sitemap went live a day earlier: judge the titles
  on position and clicks per view, not on pages indexed.

## 2026-12-26 · The phone header is one row, and Premium is one steady button

Owner: "Premium is still super glitchy on mobile phones and also I don't want two rows for the header. Fix pls".

- The header was already one row on a phone; only the button changes here.
- What glitched: the button was a `<button>` until the account answered, then a wider link in its place, so it moved under the finger
  and a tap in between was lost; and its panel was fixed inside a blurred header, which is the box such a child is placed in.
- `PremiumMenu` is now ONE link for everyone, the same width before and after the account answers (this browser remembers the last
  plan). For a visitor a tap opens the list; a member goes to the dashboard. A tap before the scripts arrive still leads there. The
  list hangs from `<body>` and on a phone is a sheet under the header with its own scroll. `tests/premium-menu-phone.test.ts`.

## 2026-12-26: a guide opens with its answer, right under its title

ChatGPT's own index keeps a page's address, its title and about 200 characters counted from the h1. On 23 December that was, for 101 of
the 105 guides and posts here and on DexCompare, "By MTG Compare · Updated … · prices checked 5 hours ago · On this page 6 sections": the
byline and the contents, not a word of the answer. It reads the guides and posts of this site about 270 times a day.

- **The opening comes first.** The guide pages (`guides/[slug]` in both `[region]` and `(site)`) and the blog page draw `outline.intro`
  between the h1 and the byline. The ranked guide keeps its own answer line there and its opening in the body. Titles, descriptions,
  headings and the order of the sections are as they were.
- **Its first sentence is the answer**: a price, the country and the day (`OnDay`, "on 23 Dec 2026", never "today": the text is kept for
  weeks). On the data of 23 December 42 of the 47 US guides have a price and the day inside those 200 characters (14 and 1 before), and 12
  of the 13 posts (1 before). A post is one page for every country, so its dollars say whose they are (`moneyAnywhere`).
  `tests/guides.test.ts` holds every guide in every region and every post to it, except the ones whose answer is words
  (`ANSWER_IN_WORDS`, and the Star Trek mechanics).
- **What it may name.** What a store can send today; a pre-order only when nothing else is open, and then called one (`leadOf`).
- **The chase card posts give card prices.** They, the About page and the note on the guides index (`SinglesNote`) said that this site has
  no prices for single cards. Every card has had one since 17 November (`data/cards`, TCGplayer's market price). The two posts now open with
  the set's three dearest cards, with the day those prices were read, and show the five dearest as tiles; the note leads to the price list.
- **Found on the way.** The Black Friday guide still told readers to get ready for it (`LAST_DAY`: it now says that it is over and leads to
  the sale in season). "How Universes Beyond took over" wrote of Star Trek as still to come; its text follows the date now.
- **Read about 9 January:** how often ChatGPT's index reads the guides and posts and ChatGPT opens them, against 273 and 13 on 22 December.
  Undo: draw `outline.intro` at the head of `GuideBody` and of the blog article again instead of under the h1.

## 2026-12-26 · The pack count guide leads on to today's price per pack

Google's AI answers showed `/us/guides/how-many-packs-in-magic-products` 134 times in four weeks (26 Nov to 23 Dec) and nobody opened it;
`/us/cheapest-packs` got 13 clicks from 570. The guide's opening keeps the counts first, then says what the cheapest Play and Collector
Booster box cost a pack that day and links to the list of every set by price per pack. A box whose count is not certain is not named
(`perPackOf`). The address, title and headings are unchanged. Read about 23 January.

## 2026-12-27 · A guide to the 2027 Standard rotation

`/guides/mtg-standard-rotation-2027` (owner's pick from the daily ideas): the seven sets that leave Standard with Nauctis and today's cheapest
box, Collector box and Bundle of each. The sets and the trigger are Wizards' announcement of 12 October 2026; the dates are its Nauctis
article (prerelease from 29 January, Arena 2 February, stores 5 February). Several sites print one rotation day; Wizards' two articles do
not, so the page gives the set's dates and says that. It says nothing about what prices will do. The text turns to the past tense on
5 February 2027. The Big Score has no row: it had no box of its own.

## 2026-12-27 · Box worth takes the reader's own price

The box price on `/<region>/box-value/<set>` is a field now. It opens on the cheapest US price as before; typing the price a reader was offered
re-runs the verdict, the share of boxes that beat it and the line in the chart. Nothing is stored and the server's HTML is unchanged. Competing
value calculators all let you do this (owner, 27 Dec: copy the good parts).

## 2026-12-27 · "Suggested for you": the pop-up comes back friendly, with no timer, and minimises to the side (test sg1)

Owner, 27 Dec: pop-ups may be good after all, without a timer, "more friendly, like, you know, suggested products for you", and "something
that like people can minimize off to the side" on phone and PC. No earlier pop-up was ever compared with its absence on total earnings, so
this one is.

- `lib/suggest-panel.ts` (rules, storage, the test's dates) and `components/SuggestPanel.tsx` are the same files on RiftCompare, DexCompare,
  MTG Compare and TCG Prices; `components/SuggestedForYou.tsx` is each site's own tiles: the sets this browser opened first, then what is
  popular. The list of what was opened stays in the browser. US visitors get TCGplayer, everyone else their own eBay.
- It opens itself once a visit, never on the visit's first page, never on top of one of the page's own buy buttons (it waits as a tab until
  the button has scrolled away), never while typing or beside another prompt, never for Premium members. No timer, no backdrop, no scroll lock. Minimised or
  scrolled past, it is a tab on the right edge; closed, it is gone for the visit; "Don't show again" is for good.
- Test sg1 (`sg1p` phones, `sg1d` desktops), 29 Dec to 11 Jan, half the visitors get nothing. Both arms are counted from the visit's second page.
  It is judged on buy clicks and estimated earnings of the whole visit, never on the panel's own clicks: earlier pop-ups mostly moved sales
  from the price rows. After 11 Jan nobody sees it unless the test is won. `?sfy=1` shows it at any time, uncounted.

## 2026-12-27 · Boxing Day look off, and the in-page ad where people decide

The owner, 27 Dec: "boxing day is now over so the sites should now go back to default theme with smarter ad placements".

- **Look:** the Boxing Day and Boxing Week dressing ends on 26 Dec (it was set to run on to 31 Dec, then a January sales bar). The deal band and its ad row on the home page are gone; the usual hero leads again, with the home page's ordinary ad row.
  The `/boxing-day` and January sales pages keep their addresses and plain text links: Reddit posts point at them.
- **Ads, what was wrong:** the side rails and the phone top strip went off on 21 Dec, but the in-page TCGplayer block still hid itself on
  phones (for the top strip) and on wide windows (for the rails). Neither was there, so those visitors had no in-page ad at all.
- **Ads, now:** the block hides only while another TCGplayer block really shows (`phoneTcgHide`). On a product or set page it leads with
  that set's own products and names the set when three or more are from it, else "Popular sealed". One block a page, moved from the very end to
  right after the prices and their chart (product; the chart keeps it apart from the gw1 test's "Goes with this" row) or the products (set). Never above prices or content, never beside a buy button, never floating.
- **Kept off:** the top banner, the side rails and the eBay strips. Tags are unchanged (`phone-tcg`), so clicks compare by date: before 27 Dec
  against after. No A/B test.

## 2026-12-28: Filters are all in view on a phone

A RiftCompare visitor on a phone could not get at the card filters ("il est plutôt difficile d'accéder aux différents filtres des cartes en
haut"). Checked on every site at 360 and 390px: the rows of pills over the lists scrolled sideways with a hidden scrollbar, so only two or three of them showed and nothing said there were more (on a mouse, some could not be reached at all). Bill asked for the fix on every site at once.

A row that does not fit now ends in a "More" button that opens all of it, wrapped (`src/components/MoreRow.tsx`); a row that fits has none.
Nothing moves on load, every link stays in the HTML, headings and addresses are unchanged. Not chosen: wrapping every row from the start,
which pushed the products down up to 400px. A new row of pills goes inside `MoreRow` (`tests/filters-in-view.test.ts`).

## 2026-12-28 · Nauctis guide: what the boxes cost when pre-orders opened, and now

The owner picked this from the daily ideas ("All"). The guide gave today's price only, while the usual question about a pre-order is
whether it has come down.

- One section, US only: TCGplayer's market price on the day it first priced each product and on 27 Dec 2026, beside today's cheapest store
  (live). The figures are dated records in `src/content/nauctis.ts`, from TCG Prices' daily reads by TCGplayer id.
- It says the rise as well as the fall (the box went back up in early December; the Secret Lair Bundle is dearer), and it forecasts nothing.
- No new page; address, title and description are unchanged.

## 2026-12-28 · Links to our other sites stop counting for Google

The owner's card, 28 Dec: "Yes, one site per game" (YGO, SWU, Fab, Gundam cards and release-date product pages hidden from Google only;
links between our sites stop counting; all stay open, and it can be undone). Why: a dozen of our sites carry the same prices of the same
products and mostly link to each other, and Google has taken most of them out whole. That this is the cause is our best reading, not proven.

- **Links between our own sites are `nofollow`** (the sister row under the home hero, the footer cluster and `/our-sites`). They look and work the same for people. Rift Compare's change waits for
  February (its release push). Undo: take `nofollow` off again; the tests that pin it say where.
- This site itself stays in Google as it is: it is the one site for its game.

## 2026-12-28 · "Suggested for you" gives way to buy buttons at every width

Asked by the ExCo before test sg1 starts: the panel must not cover the best-price button. Measured on built sites by scrolling product pages:
the card only looked for buy buttons at the moment it opened, so a short scroll brought them under it up to 1440px wide and on phones (from
1840px it stands beside the page and covered none), and the small tab lay on price rows' buttons at 1280px and on phones.

- A card that opened itself becomes the tab as soon as a buy button is under it, and it opens only with none just below the screen either
  (`CLEAR_BELOW`). The tab hides while it would lie on one. A card the visitor opened stays until they minimise it or, on a phone, scroll on.
- After: no buy button covered at 390, 1280, 1440 or 1920px on RiftCompare, DexCompare, MTG Compare and TCG Prices. The price is that the
  card shows less on pages full of prices, on phones above all; sg1 counts both arms alike, so its result stays fair.

## 2026-12-28 · A box for people who want our prices

The owner's card, 28 Dec: "Yes, add the box". The paid data offer on TCG Prices had been seen by a few dozen people, while the real interest
came from people who wrote to us first. So the four main card sites (RiftCompare, DexCompare, MTG Compare, OP Compare) now ask.

- **Where:** one form at `/advertise#use-our-prices`, with a link from the footer and the contact page. No new page, no sitemap entry, no pop-up.
- **What it offers:** a free sample for a visible credit link, or a price the person names (owner: "whatever price they want to pay"). The
  owner approves any price before we answer; the form says nothing is agreed until then.
- **What we may hand over:** only shop prices we collected ourselves. Never eBay, TCGplayer or Amazon figures, never visitor data.
- **How:** it posts to RiftCompare's `/api/sister-ads/enquiry` with `kind: "data"` (same origins, limit and honeypot). Nothing is stored; the
  company inbox gets it. `tests/use-our-prices.test.ts`.
- The contact page's line that we keep no price history was out of date and is gone.
- **Not linked from the box:** `/prices.json`. Its US price can be TCGplayer's (`lib/alert-feed.ts`), so it is not a shop-only sample.

## 2026-12-28 · Premium, quieter (owner)

"i feel like premium has too much now and looks way too flashy. I want it more subtle and the same vibe as mtgstocks". Newer than, and in
place of, the gradients, medals and graphics of 25 Dec. The same change on every site.

- **Header:** plain "Premium" text with a small arrow. The menu is one column of about ten names, a line, then "See Premium plans". The other
  tools are one press away, on the plan page, the dashboard and along the top of every tool.
- **Plan page:** a headline, two lines, the billing switch and four flat cards. Only Gold has a solid button. The full comparison is folded under
  the cards, and the questions are down to four. The art, the photo fan, the ribbon, the medals and "What's inside" are gone.
- **Home page:** one tool, two real rows and two faded ones, one button. No tabs.
- **Dashboard:** a plain heading, and the tools as a list of names.
- **The header's own Premium link** below the menu's width is plain text; its gold pill and star, and the bordered box around "Premium", are gone.
- Plans, prices, what each plan includes, checkout, and every address are unchanged. `tests/premium-quiet.test.ts` keeps the look.

## 2026-12-28 · The middle search box suggests as you type (owner)

"the middle search bar should also have that suggestions effect as the top search bar". The front page's big box was a plain form that only
opened the results page. It is now the header's own box (`SoftHeroSearchBox`, the same component a region home has used all along): photos,
prices and stock as you type, in the visitor's region. Without script it is still a plain form to `/<region>/sealed?q=…`.

## 2026-12-28 · Quick view: the ad listings first (owner)

"why did they add listings at the very bottom of the quick view now? They should be at the very, very top ... we should do like the ad
listings, then we should have the price history, and then we have the price rows ... for TCG Player it can be on the left side, under the
image of the product, and then the eBay live ad listing should be on the actual right side."

- **Computer:** left, the photo, name, cheapest price, then TCGplayer's listings (this product first, then its set). Right, up to eight eBay
  live listings, four in view, then a shorter price history, then every store's price.
- **Phone:** the same in one column: photo beside name and cheapest price, eBay, TCGplayer, history, rows.
- The cheapest price is one line beside the name, the same winner the table crowns; TCGplayer's US$ is never compared with another currency.
- A block with no listing is not drawn. No new eBay calls, no Amazon in the ad blocks. The same order on every site.
- Reverses, for the quick view only: 22 December (eBay under the photo, the rows first) and 17 November (history below the rows). Paid
  clicks on Dex, MTG and Rift fell from 55% of buy clicks (11-17 Dec) to 19-23% (26-27 Dec).

## 2026-12-28 · Ads right under the hero, falling cards, a small giveaway sign, and "Suggested for you" for everyone (owner)

"let's also move the ad positions to the very, very top ... browse on eBay, browse on TCG Player ... like right under the hero", "maybe we can
have some ads in the hero somewhere that actually look really really cool". Of the hero: "I like more of like the falling cards and like the
gradients ... blur and unblurred kind of effect. And it should cover more of the side of the hero." Of the giveaway: "just like a very small
section on the top right of the hero". Of the pop-up: "let's bring back the pop-up ads for non-premium users". Newer than, and in place of, the
rule that nothing paid sits above a home page's own content (19 Nov, 21 Dec).

- **`HomeAds.tsx` (drawn by `HomeAdsKit.tsx` and `home-ads.css`, the same two files on DexCompare and MTG Compare).** `BrowseAds` right under every
  home page's hero: "Browse Magic on TCGplayer" and "Live Magic listings on eBay", four to six real products each. `HeroAd` inside the hero:
  one product of each shop in a display case at either side from 1200px, one slim strip under that; never over the words, the search or a button.
  TCGplayer stays in US$. eBay shows the listings the import already holds, with the seller's price; with none, tagged searches with no price.
  No new eBay call, no Amazon, browser only, heights held. Placements `home-browse-*`, `home-hero-*` (DEPLOY.md). The banners lower down stay.
- **The hero.** The hand of today's most popular products falls in blurred and sharpens as it settles, and spreads across the page; up to eight chase
  cards fall slowly behind it at different depths (three on a phone) and two soft lights breathe. Scrolling lets it all drift apart and out of
  focus. Transform, opacity and filter only, no script, a still picture under reduced motion.
- **The giveaway** is a small sign at the hero's top right (`GiveawaySign`): the prize while a round is open, "see who won" after it, nothing
  between rounds. The wide band is gone from the home pages, and with it the sign-in slides that filled in for it.
- **"Suggested for you"** ends its half-and-half test (sg1, before it had a result to read) and shows to every visitor who isn't Premium, TCGplayer
  and eBay taking turns in every market. Its rules stand: no timer, no backdrop, never on the page a visit starts on, never while typing, never
  over a buy button, one prompt a visit, no Amazon, nothing in the server's HTML.
- Titles, descriptions, headings, addresses and structured data are unchanged. `tests/home-ads.test.ts`, `tests/suggest-panel.test.ts`.

## 2026-12-28 · "See what's moving before you buy": one moving section in place of three (owner)

"more scroll animations where it's shifting between the movers, vanishing stock, price gaps", "have all of that inside the see what's moving
before you buy", and of the boxes that led the page: it "doesn't draw people in".

- **`HomeMoving` on every home page, right under the ads.** Up to six boards of four real products side by side: Movers, Vanishing stock and Price
  gaps (the prepared Gold files), Biggest savings (/deals), Price drops (/price-moves) and Back in stock (/back-in-stock). As the page scrolls the next
  board slides into focus. Tabs, arrow keys and swipes work, and the visitor's first choice stops the shifting. Nothing is pinned, nothing runs on
  a timer, and under reduced motion they are plain tabs. A board with fewer than two real products is not drawn.
- **What it replaced:** the Premium block and "What changed this week", whose rows are now boards here. Free visitors read two rows of each Gold
  tool as before, then "Full lists with Premium". There is no board of rising single cards: this site's home reads sealed products only.
- **The in-stock products moved down, not out.** The region home's "In stock today" sits under the guides and the landing page's grid near the foot,
  with every link they had. Every row of the new section is a real link in the server's HTML too.
- No new query or price: only what the page already read, and on the landing page each region's own deals (read before only in the sale season). `tests/home-moving.test.ts`.

## 2026-12-28 · Reasons to come back: your account (owner)

"I want to focus a lot on retention on dex compare and mtg compare now ... make our accounts like better ... have more incentive for people to
come back and keep using our website." On phones about 30% of this site's visitors have been here before, about as many as on RiftCompare (22%).
The gap is in accounts: few members here have anything set up, and members who watch or own something come back far more often (58% and 56% after
a week, against 20% with neither).

- **The collection follows the member.** It was in one browser only. It is now kept with the account by RiftCompare's service, as on TCG Prices
  (`lib/vault-sync.ts`; site key `mtg` in TCGEmpire's `STASH_SITES`, which must be live first: until then the page says it is saved on this device).
- **"Since you last looked"** (`lib/since-visit.ts`, `account/SinceLastVisit.tsx`): what fell, came back in stock or rose on the products a member
  opened, watches or owns. The browser remembers the price it last showed and compares it with the region's cached price list. Nothing is sent.
  At least 3% and 50 cents; a fall past 70% is left out as a likely wrong listing.
- **A small number on the header's account button** for members, because returning visitors land on the home and product pages, almost never on
  /account. It counts good news only, reads the list when the browser is idle, at most every six hours, and only if an earlier visit left a price.
  Never a pop-up, never for a signed-out visitor.
- **"You were looking at these"** on the account page (`account/JustLooked.tsx`): one tap to watch a price or say "I own this" on what they just
  opened. With nothing opened, a member with no alert gets today's popular picks.
- **"I own this" tapped signed out** is finished after they sign in and come back, within two hours.
- **No new email.** The weekly value email is the shared service's own, off until the member switches it on.
- **Read:** `since_visit` {k: shown, click, watch, own, error}. No split test: too few members for one to tell us anything.

## 2026-12-28 · A shop's own page tells its owner about the Store spotlight

The owner asked for more partners. Cold pitches to shops have brought no paying customer; the shops that were interested wrote to us first. A shop
owner reading their own store page was offered a badge to paste and never told the Spotlight exists. The badge section now ends with two sentences
and a link to `/advertise#store-spotlight`, the same on RiftCompare, DexCompare, MTG Compare, OP Compare and TCG Prices. Existing pages only: no pop-up,
no email, and the order of stores never changes. Read it by visits to `/advertise` and applications in the inbox.

## 2026-12-28 · "We found this cheaper": a region's real finds, picked in the browser

Owner: "if we can tailor ads for them, that slide into the page, or have like something like, we found this product on eBay for you for much cheaper".
`lib/cheaper-find.ts` holds the rules and `/api/cheaper/<region>` the list, for the "Suggested for you" panel. It gets no pop-up of its own.

- **What counts.** A real listing at least 10% and 2.00 under the cheapest of two or more shops with it in stock, in the shops' own currency, never a
  pre-order, never under 75% of the shops' median. eBay must state its postage, which is counted, and must beat TCGplayer too. TCGplayer: US only.
- **One shop alone is no yardstick.** Without that rule the largest "savings" were all against a single very dear shop, and some were another product.
- **Nothing about the visitor is sent.** /privacy says the products a browser opened never leave it. So everybody in a region gets the same list from
  the CDN (six hours), and the browser puts what it opened first, then the same sets.
- **How many (28 Dec):** US 70, AU 5, UK 4, CA 2, EU 0, none in NZ, SG and AE (shops and eBay there use different currencies). Where there is no real find the panel shows its usual suggestions: never an estimate in its place.

## 2026-12-28 · "Suggested for you" opens with the finds under the shops' prices (owner)

The owner's "we found this product on eBay for you for much cheaper", in the panel that already exists: no second pop-up, no new prompt.

- **Up to three finds go first** (`withFinds`, `lib/cheaper-find.ts`): what this browser opened, then the same sets, then the largest savings. The
  panel's usual suggestions follow, no product twice. With no find in the region the panel is unchanged.
- **Each find says what it rests on:** its price, "on eBay, shipped" (postage counted) or "on TCGplayer, + shipping", and "15% under shops", which is
  measured against the cheapest of two or more shops. The line under the title says "What you viewed, for less" only when the first find is that
  product. No "clearance" or "steal": a gap between two sellers is not a sale.
- The choice is made in the browser, as /privacy promises. Clicks read as `suggest` {k: click, v: …:<place>-find}.

## 2026-12-29 · The home page says what we are, and stops lagging on phones (owner)

"I want people to know we are a price comparison website not a store"; "the dynamic home page is quite laggy on phone so make it better".

- **A line above the headline at every width:** "Price comparison site · N stores" (`components/home/CompareTag.tsx`). Above the h1, not after it: assistants
  keep about 200 characters from the h1, and those stay today's price.
- **Every product in the hero says how many stores its price was picked from** ("lowest of 38 stores"; a phone's side cards say "16 stores"), in the visitor's market.
- **Phones and tablets (under 1024px) draw the same picture for less work.** The cards never stop falling, and a photo enlarged six times under a blur
  filter, masks over the stage and floor, the glass bar's backdrop blur and two breathing lights were all drawn again for every frame. Plain
  gradients stand in for them there; the falling cards, their blur-in and the scroll motion stay. A computer is unchanged.
- Measured on a phone screen with a processor slowed four times: Gundam 13 to 60 frames a second at rest and 26 to 42 while scrolling the hero, Rift 10 to 60
  and 22 to 44. Never put a filter, mask or backdrop blur back on the stage under 1024px: `tests/hero-phone.test.ts`.

## 2026-12-29 · The free price file holds independent stores' prices only (owner)

Bill's yes to making the free price files shop prices only. `/prices.json` said "store prices only", but its US price was TCGplayer's
whenever TCGplayer was the cheapest. People reuse this file on their own sites, and TCGplayer's prices are not ours to hand on.

- Where TCGplayer sells a product, the file now takes the cheapest independent store from the store-only history (`lib/store-history.ts`).
  A product only TCGplayer has in the US has no US price there. Other markets are unchanged.
- The made-up alert items (launch boxes and the like) are out of the file: it lists products only.
- `/collection` and the profile read a new static `/collection-prices.json` with the prices our product pages show, so a member's total
  does not change. It is for our own pages: not open to other origins and not advertised.
- The alert feed is unchanged. `tests/price-api.test.ts` checks every price in the file against a store's own listing.

## 2026-12-29 · The year in boxes: a guide with moving blocks (owner)

Bill asked for "2026 in review, what to look for in 2027" guides with scroll animations on every site.

- `/us/guides/magic-2026-sets-ranked-by-box-price`: a live table of the seven 2026 sets, then frozen US shop prices of 31 October and 29 December from
  `data/public/store-history.json` (independent stores only), then the 2027 dates Wizards has given. US only: seven copies of one comparison add nothing.
- The moving blocks are `src/lib/story.ts` + `src/styles/story.css`: plain HTML and CSS scroll timelines, no script. All text is in the page and readable
  with motion off; only transforms and, on a computer, blur move, and nothing moves for a reader who asked for less motion.
- No forecast of any price: the page says what happened and what is announced.

## 2026-12-29 · "See what's moving" changes calmly, in place (owner)

"the scoll animation that swaps the tabs from deals to movers etc is way too crazy and shifts way too fast and doesnt look modern." The boards
slid sideways, tilted and blurred, one every 480 ms, and a fast scroll played every one of them.

- The boards now lie on one stage that stands still while the page scrolls a stretch below it (38% of a screen a board). One fades into the
  next where it is, over about a second, with a short upward drift; the pictures follow a beat apart. Only opacity and transform move.
- `components/home/use-moving-stage.ts` (the same file on every site that has the section) decides: at least 0.9 s between two changes, none
  while the page is only passing through, straight to the board the scroll rests on. The line under the chosen tab fills with the scroll.
- A tap, an arrow key or a sideways swipe goes straight to a board. Nothing is pinned under reduced motion or where the stage does not fit the
  window (short phones): plain tabs then. Without scripts every board shows. All rows stay real links in the server's HTML.
- On a phone the four products are a list, so a whole board is in sight at once. `tests/home-moving.test.ts`.

## 2026-12-29 · The home page shows what the site does while you scroll, and the search box can be tried with a tap (owner)

"when you scroll down, it visually like shows you like what our website does ... like the price rows and everything in a very, very like very cool
dynamic visual way", and "some suggestions in the search bar for people to click on ... it kind of auto fills it".

- `components/home/PriceStory.tsx`, right after the ads under the hero: one still stage, four steps set by the scroll (`use-moving-stage.ts`). A
  search is typed, the shops' prices arrive, they fall into order with the cheapest on top, then the price line draws. It answers "is this a shop?"
  by showing: you buy from the store, never from us.
- Every figure is real and in the shop's own currency: a product four or more independent shops have in stock today, five of them spread from the
  cheapest up (none over 1.6 times it, so the gap is not flattering), and its recorded daily prices. No eBay, TCGplayer or Amazon price is in it. No
  such product in a market: no section.
- Only opacity and transform move (the line is revealed by a clip). Nothing is pinned under reduced motion or in a window it does not fit: the steps
  are buttons then. The scene is hidden from screen readers; the four steps and the link to all the prices are words in the HTML.
- `components/home/SearchTries.tsx`: up to four searches under the hero's box. A tap types one letter by letter, as keys would, so the box's own list
  opens. It never sends the search. On a phone the box is not focused, because the keyboard would cover the list.
- Counted as `home_moving` `story:step:N`, `story:open` and `story:try:N`. The shared files are the same on every site; `story-site.tsx` and
  `HomeStory.tsx` are each site's own. `tests/price-story.test.ts`.

## 2026-12-29 · The scroll story sits after the ads and the products (owner)

"the scroll through demo should come after and all the ads and everything should still be the main focus on the homepage"

- `HomeStory` moves from right under the hero to below the ads, the moving prices, the product rows and the guides, just above the page's closing
  text and questions. This replaces the place given in the entry above. The story itself and the searches under the search box are unchanged.
- Never put it above an ad, a price row or a product row again. `tests/home-story-place.test.ts`.

## 2026-12-29 · Amazon's API is shared out by buy clicks (owner)

Bill: "We should give the API based on the ratio of buy clicks a site gets." Every site shares one Amazon allowance per country, and
since about 8 December Amazon sizes it by what the API's links sell. The 28 days to 28 December set each site's share of about 3,300
US calls and 1,000 calls in each other country (searches in one import plus price calls in one build). Here: US 860 searches and 70 price calls, 230 and 50 elsewhere (was 400/70 and 100/70). MTG Compare has the second most buy clicks among the sites on this budget. To make the larger share count, a miss is searched again after 3 days when people click the product and 14 days otherwise (30 for all before), and the most-clicked products go first, as on DexCompare.
The numbers are ceilings: an environment variable can only lower them, and prices, matching and links work as before. This replaces the
splits of 2026-11-19 and later. To change it, take fresh buy-click totals for all sites and change every site together.

## 2026-12-30 · Price charts: 1 and 7 days free, the full history is Premium (owner)

Bill: "for non-premium accounts, they can only see like a 1-day change and a 7-day change. Whereas for premium users, they get the full
price history data. So the site should default to a 7-day change", and a press on 30 days, 3 months or All should "show like, get premium now".

- Every chart opens on 7 days, for members too. 30D, 3M and All are shown with a small padlock; a press opens one quiet line in place with a
  link to `/premium?from=price_history`. It never opens by itself. A range the record cannot fill yet is not offered (3M needs more than 91
  recorded days), and a product with a week or less has nothing locked. Rules: `src/lib/history-access.ts`, `components/premium/HistoryGate.tsx`.
- Pages and the quick view's data are one CDN copy for everyone, so they carry only the last week and the number of recorded days. A member's
  browser asks for the rest from its own CDN-cached route. The lock is on the page, like the Gold tools: the record itself is no secret.
- **The paid ranges draw the shops' own prices only.** TCGplayer's line stays in the free 1 and 7 days: its terms do not let us sell its data.
  A product with no shop price recorded therefore has no locked range.
- Market index charts, a member's own collection chart and guide texts are not changed.

## 2026-12-30 · The product page follows the quick view (owner)

Bill: "I really like that change for the quick view open. I think we need to have that change for the card or the item pages as well, for all of
our websites ... Right now we have the best price on the item page. I don't like that. We don't need to have that there. Yeah, have the same format."

- Left column: the photo, the name and the first lines, TCGplayer's listings (`QuickTcgListings`), then the price alert. Right column: eBay's live
  listings (`MiniSealedAds`), the price history, then the price rows. A block with nothing in it is not drawn.
- A phone draws the same blocks in one column: product, eBay, TCGplayer, price history, alert, price rows.
- The best-price box, the phone's price-and-button block and the row of jump links are gone. The price is in the first sentence, the price rows and
  the buy bar, which now appears once the photo and name have scrolled away. "See every store's price" jumps to the rows.
- Unchanged: every price row and its order, the h1, title, description, structured data, tests still running and every tracking tag. The eBay and
  TCGplayer blocks use the retired product page tags `listings-product-mini` and `tcgplayer-strip-mini`, so their clicks read from today.
- `BestPriceCard`, `TcgAlso` and (Dex) `PriceHistoryStats` are kept in the repo and drawn nowhere. `tests/item-page-order.test.ts`.

## 2026-12-30 · Premium opens at once, a dashboard anyone can see, and a 7-day trial (owner)

"if I hover over it, it should have the drop down, yes, but if I click on it, it should take me to the page"; "Let's give people a 7-day trial ...
we can just say like $0 today"; "a premium dashboard that even non-premium users can see ... a really cool scroll animation"; "it just says my
watches. It doesn't have any details there."

- The header's Premium is a plain link to `/premium` for everyone. A mouse over it still shows the list; a visitor's Silver lines there open that
  feature on the dashboard, which says what it does and how to get it.
- `/premium` opens with the trial button, then every feature with its icon, then the scroll show (`components/plans/PremiumShow.tsx`): one feature
  at a time on a still stage, moved by opacity and transform (soft focus on a computer only), drawn plainly under reduced motion. Its figures are the shops' own prices.
- The trial is 7 days, card required, one per person, on Silver and Gold, given by RiftCompare's shared checkout, which also tells us when an
  account has had it. This replaces "no trials" (11 December).
- Locked controls lead straight to `/premium`. The signed-out alerts page says what alerts do, what is free and both ways in. One line about
  Premium follows a set alert (and the deals list, where there is one). No new pop-up.
- The collection is free, so it is no longer sold as a Premium feature. `tests/premium-open.test.ts`.

## 2026-12-30: Premium in the phone menu opens the page

The live check after the Premium release found that on sites whose phone header has no Premium link, pressing "Premium" in the phone menu
still only opened a list. The owner asked for the page ("if I click on it, it should take me to the page"), so the word is now a link to
`/premium` and only the arrow beside it opens the list (`PremiumMenuList`, `tests/premium-menu-phone.test.ts`).

## 2026-12-30: A free day of Premium for coming back (owner)

Bill: "we need a better loyalty system [...] there should be like a progress bar towards like 1 day of premium, and they can claim it".

- One slim row (`components/plans/DayBar.tsx`) shows the points toward a day of Premium, today's check-in and the claim: on the home page under the
  ads, on the account page and on the Premium pages. 28 points is a day (seven check-ins in a row), one a week at most. The rules live with
  the shared account service (TCGEmpire `lib/loyalty.ts`, DECISIONS.md same date); this site only draws them and keeps no balance.
- `DayBar.tsx` and `day-bar.css` are the same file on every site with accounts; only `day-bar-adapter.ts` differs. Change all of them.
- Nothing opens by itself and nothing is checked in without a press. The page is served with the signed-out row, and every state is as tall.
  The answer is kept in the browser for an hour, so it costs at most one request an hour and only for someone signed in. A dot on the
  account link says today's check-in is waiting.
- Points are never given for pressing an eBay, Amazon or TCGplayer link: Amazon's programme bans it and eBay has not approved it.
- `tests/day-bar.test.ts`.

## 2026-12-30 · A card gallery for the next set: every spoiler, large, on one page (owner)

Bill: "we got to have like a card gallery that has pretty much all the leaks that is formatted in a much nicer way ... the best quality card
gallery ... and those have to be indexed as well ... and same with the other card games."

- `/us/guides/nauctis-card-gallery`: every Nauctis card with a published picture, large, with filters and a full-screen viewer
  (`components/launch-gallery/`, the same file as RiftCompare's; only its colours differ). It is a guide, not a new page type, and the US copy is
  the one Google sees. The pre-order page links to it.
- The cards come from Scryfall's public API once a day (`scripts/launch-cards.ts` in `card-prices.yml`, `lib/launch-cards.ts` `LAUNCHES`), into
  `data/launch/`. Pictures are linked from Scryfall uncut, as it asks. The page fills itself through January and stops being read a month after release.
- **Leaked cards are named in text with who reported them, never pictured.** A name leaves the list once the card is officially shown.
- Special printings are drawn beside the main ones until the main list passes 160 cards, then left out, so the page stays a few hundred pictures.
- The next set: add a line to `LAUNCHES` and `SET_GALLERIES`, and a guide.

## 2026-12-30 · No page spotlights the best price or the store that has it (owner)

"we should not have like an area saying like just specifically spotlighting the best price, like buy from, like cheapest at this site [...] It should be like
a non-biased price row where you have all the price rows, and we still just have eBay and TCG Play at the very top [...] I think it should be like global
standard."

- Gone everywhere: a box, sticky bar, button, tile line, answer sentence, FAQ answer, share text or link picture that names one store as the cheapest.
- In their place: "From $X · N stores" and a link to the price rows. On a phone the bar at the bottom says "See all prices" and goes to the rows.
- Kept: the rows themselves with the small Best price tag, paid rows on top, lists of deals on several products, carts and basket plans, price alerts.
- Expect fewer one-tap clicks to stores from the release date: the short cuts to one store are gone. It is not a fault.
- `tests/no-price-spotlight.test.ts`.

## 2026-12-30 · TCGplayer's listings lead every page: down the sides on computers, under the title elsewhere (owner)

"Why are the TCGPlayer ads listings at the bottom of every page. They should be higher up or on the sides." And: "for pages like the homepage where we
already have the ads we should probably put it on the sides."

- **Why they were at the bottom:** on 21 December the side rails and the top banner went off ("too much of us, repels people"), which left only the block
  under each page's content. This entry reverses the rails half of that day; the banner above the title stays gone, and its code with it.
- **Computers with room beside the page: both side rails** are on again, on every page. They stand still (never follow the scroll). On a home page
  they start under the hero and its two shop ads, which already carry the listings there (`lib/use-rail-top.ts`).
- **Narrower (phones, tablets, small laptops): one compact strip right under the page's title** (`TitleAds.tsx`), and no second block below that page's
  content. A set page's strip leads with the set's own products.
- **Item pages on computers:** a smaller photo, so TCGplayer's own listings under it are in the first screen.
- Watch: people leaving after one page, and TCGplayer clicks per 100 visits, against 21-30 December. Undo: `GUTTER_ADS_ON` and `TITLE_ADS_ON`.
- `tests/phone-tcg-ads.test.ts`.

## 2026-12-30 · The Premium page has one order (owner: "the scroll organisation is messy")

Every feature was told twice before the plans, and the plans started more than six screens down on a computer. The page is now, on every site:

- The offer with the price note; "What Premium does"; the four plans; "Not ready for a plan?" (the ways in without one); "Every feature, by plan" with the
  folded comparison under it; the questions. One heading each, one gap between them.
- The scroll show keeps the list of its features in view and changes only what is inside one still card. One feature leaves before the next arrives, and each
  takes about half a screen of scroll. A screen under 620px high, no scripts or reduced motion: plain cards one under the other.
- `PremiumShow.tsx` and `show.css` are the same files on every site (OP Compare's import differs). `tests/premium-open.test.ts` pins the order.

## 2026-12-30 · eBay's ads get the attention TCGplayer's had (owner)

"Why are we sending triple the buy clicks to TCGPlayer than eBay can we fix that pls - get more eBay ads more attention"

- eBay's row was already first in every price list, and most boxes have an eBay listing, so neither was the cause. What was: TCGplayer's listings came first
  in the home page's ads and the "Suggested for you" panel, and eBay's tiles in the quick view and on product pages had no button.
- Each eBay tile there now shows its name, price and a solid "View on eBay" button (`EbayStrip.tsx`).
- eBay comes first in the home page's ads and in "Suggested for you" (`mixStores`, the same file on every card site); the two still take turns.
- The tg1 test ended on 30 December, three days early: half of all visitors saw TCGplayer's row lit up in blue, and eBay's never was.
- No row moved, no price changed, no eBay call was added, and nothing names a cheapest shop. TCGplayer keeps every spot it has: the aim is more eBay
  clicks, not fewer TCGplayer ones. Read both together two weeks after release.
- **The new side rails and the strip under the title carry both shops:** eBay on the left with a solid button, TCGplayer on the right; in the strip they take
  turns, eBay first, and each tile names its shop. eBay's tiles are the listings the daily import holds, with their own prices; with too few, or on a set's own page, the same products as eBay
  searches with no price (`components/ebay-tiles.ts`). No eBay call added, and the strip keeps its height, so nothing moves.
- `tests/ebay-attention.test.ts`.

## 2026-12-30: the quick view says "From $X" too

The no-best-price rule of this day covered the item pages, but the quick view still said "Cheapest price $X <store>" beside the photo. It now
says "From $X" and the price rows name the stores, as on every sister site. `tests/quickview-no-hero-button.test.ts`.

## 2026-12-30: 185 shops' main Magic collection was never read

Every Shopify and WooCommerce shop we list was asked, once, what it sells in Magic collections we do not read. 249 of 878 had in-stock sealed
products there: about 8,200 listings against the 27,000 we show, 7,670 of them of products that already have a page. Their middle price is
the market's median. Cause: until 24 December the collection finder refused "magic" and "mtg" in a collection's name (feeds.ts), so shops
were set up on whatever else was found ("pre-orders", "new-arrivals", one old set). 223 collections of 185 shops are added to
`stores.json`, the fewest that cover each shop, only where they add three products or more.

The importer now also looks again when a shop's known collections sell nothing we list, not only when all are empty: a renamed collection
often keeps a sold-out box. Not at "fewer than three": 112 shops really sell that little, and the search costs them up to 14 requests a run.
A shop's Magic collections are read before its general ones, because "Aetherdrift - Bundle" in "new-arrivals" was refused for not saying Magic
and then skipped in the Magic collection. `tests/store-rediscovery.test.ts`. Hololive, Rush of Ikorr and Altered are refused by title.
npcollectibles and npcollectiblesca are one shop on two domains: only the first got the new collection.

## 2026-12-30 · /price-report: one dated page other sites can quote

What has earned us links from outside is a dated fact with a number in it, never a request by email. `/price-report` (and `.csv`) says what
Magic Play and Collector Booster boxes, Bundles and Commander decks cost in the US now, 30 and 60 days before, and since release week.

- Ported from DexCompare. Built from `store-history.json`, so independent shops' prices only: never TCGplayer, eBay or Amazon (owner, 29 Dec).
- Each figure is the middle of seven days; a day counts with two shops in stock. A product is named as the biggest rise or fall only with
  five shops behind it. No shop is named (no best-price spotlight).
- `CopyCredit` puts the page's name, date and address on the clipboard in one tap. `tests/price-report.test.ts`.

## 2026-12-30 · Our widgets' credit line is our name, nofollow

Google counts a keyword-rich, followed link handed out inside a widget as link spam, and every snippet we gave away had one ("X price on
MTG Compare"). The line under each widget now names only MTG Compare, with `rel="nofollow"`, and so does the store badge. It still brings readers; it no
longer asks search engines for anything. Links worth having come from pages people quote, not from widgets.

## 2026-12-30: the Secret Lair guide says which drops are newest (owner: "take a look at google trends and lets target some important keywords")

Secret Lair was the steadiest Magic search on Google Trends this month (US), above Star Wars, Doom and Nauctis on most days, and our guide only said what
a drop is. It now lists the last three (Doomsdrop, Dune, Star Trek) with the sale day, Wizards' price and the shipping window, each with its source, and says
that no 2027 sale had a date. Same address. `DROPS` in the guide is updated by hand when Wizards dates the next one.

## 2026-12-31 · Weekly catalogue check: wrong pages after the big read of 30 December

The 185 shops added on 30 December brought a few titles onto the wrong page. Each rule only refuses or joins, and was run over all 54,832
titles in `data/public/offers.json`: 14 changed product.

- Scene Boxes sold together ("Final Fantasy Scene Bundle") are refused. Four of them were the cheapest "Bundle Case" at US$209.99, and three
  listings stood on the plain Bundle's page. So is thehallofheroes' "Mega Bundle", a mix of its own.
- "Nauctis: The Sunken City" is Nauctis: The Sunken Realm, and its "Booster Bundle" the Bundle.
- "Reality Fracture" is also a theme deck of 2006's Time Spiral. That title carries no set now, since we list no Time Spiral.
- A card or deck count, "Universed Beyond", "Single" and "My Arrakis, My Superdrop" no longer make a second page of one product.
- A name never ends on "EN", "ENG", "Englisch" or "Neu & OVP". Addresses do not change, and joined pages redirect (`lib/focus.ts`).

## 2026-12-31 · A fast scroll speeds the home page's scroll animations up and skips none (owner)

"if I scroll relatively or moderately fast then it skips a lot of the animations which sucks - it should just speed it up but not skip them".
Measured: even a steady 500 pixels a second showed step 1 and then nothing until the scroll rested, because a passing scroll was kept from
changing anything (2026-12-29) and then went straight to the last. That rule is gone.

- `components/home/use-moving-stage.ts` (the same file on every site): the steps follow the scroll one after another, up or down, none left out.
  When the scroll is quicker than they are, every animation on the stage runs quicker (its playback rate, at most 6 times, no step under 240 ms)
  and is back at its calm pace once it has caught up. A tap still goes straight there; reduced motion is unchanged.
- The stage stands still a little longer (56% of a screen for a step of the story, was 42; 44% for a board of moving prices where there is one,
  was 38), so that a quick scroll has room for all of them.
- The story's search results had been there before the search was typed (the CSS variable they wait for was out of their reach). They now arrive as
  it is typed, and the typing is a fifth quicker.
- Checked at 500 to 5,000 pixels a second, with thumb flicks on a slowed phone and with a wheel: every step shows up to about 1,500 a second and
  on repeated flicks. A single sweep of three or more screens a second can carry the stage off the screen before its last step.
  `tests/price-story.test.ts`.

## 2026-12-31 · Cases first, and a push for items at US$600 and up (owner)

"More booster boxes and cases need buy click links pls. We need to advertise those. Cases first as well. Big ticket items. One case purchase can reach
out entire day target." Then: "we need a big push for big ticket items worth $600+ like cases and try to get the buy_clicks there and users to purchase
those items."

- **One rule for every shop ad** (`lib/case-first.ts`, the same file on every card site): sealed items at US$600 and up lead, then cheaper cases, a box or
  another product between each; anything past US$4,000 waits at the end. The home page's ads show a case in one shop and a box in the other. "Suggested for
  you" and the browse row follow the same order. It replaces "nobody is met by a US$1,000 case first".
- **"Get the sealed case"** (`components/CaseBuy.tsx`): on a box's page and in its quick view, one slim band between the price history and the price rows, with
  a buy button at eBay and one at TCGplayer. Everyone sees it. The same set's case only; each price is that shop's own, in its own currency, or "See price".
  A price per box appears only when the case's own title says how many boxes it holds. Tagged Ad; never a store row, "the cheapest", an alert or the feed.
- Every case's ad tile says "Case" on the photo, because the name under it is cut off and a US$700 case read as a dear box.
- "Booster Display Case" was read as a storage case, so those cases ranked as boxes (`lib/sealed-rank.ts`). Fixed. So is
  the count: "Vol.2 - Booster Box Case" read as two boxes, and the box price came out wrong.
- eBay's general sealed feed held no case at all, while the cases' own listings were already stored: `lib/ebay-cases.ts` joins them.
- The one-line test cm1, due to start on 2 January for half of visitors, is replaced by the band and never ran.
- No eBay call was added and no price changed. Read it by `buy_click` / placement `case-buy` and tier `case`, mid-January.
- `tests/case-first.test.ts`, `tests/case-buy.test.ts`.
- **Round two, the same day (owner: "the big push for this shouldn't just be for TCG prices, but for all of our TCG websites"):** "Cases" is a way in under
  the home search and, where three real cases can be bought, the first board of "See what's moving"; the cases list and a set's page open with sealed cases, each
  with its own eBay and TCGplayer button and tag. US$600 and up first, then what most stores have; none past US$4,000; with none to buy, nothing is drawn.

## 2026-12-31 · A light trim of what Google reads (owner: "less is more")

- Bill: "lets cut down on stuff to make our SEO better - less is more". MTG Compare is growing in Google, so only pages Google has had and hardly ever shown go: the Secret
  Lair drop pages (616 listed, 42 shown in 90 days, one click), and the copies outside the US of sets released before 2023 and their products.
- They say noindex to Google by name only and leave `/sitemap.xml` and hreflang; Bing, ChatGPT and the others keep them, and IndexNow still sends the products.
- One rule, `lib/google-core.ts`: type and release date, never stock or price. 53 pages under the rule that Google did show keep their place (a frozen list). Every other
  US page, every set from 2023 on in every region, the guides and the type pages are untouched. Off switch `GOOGLE_CORE_ONLY`. `tests/google-core.test.ts`.

## 2026-12-31: Edit values, and a pack that opens like a pack (owner: "a little button where it says like edit values ... adjust the calculators based on people's own odds"; "make it feel like a real pack opening experience")

- `components/rip/` is ONE kit, the same files on every site with a pack opener (first copy: `compare-empire/ripthebox`; change it there first). The site's own part is
  `lib/box-ev/rip.ts` (odds, cards, price) and the colours on `.rip` in `globals.css`.
- `/box-value/<set>`: "Open virtual packs" under the answer. A box of packs, a foil pack you tear by swiping, cards turned one by one, a hit kept face down until pressed.
  Sound, Fast and Motion are switches; reduced motion turns the 3D off. The wrapper is our own drawing: never Wizards' art or logo. Its cards load only when it comes near
  the screen (`/api/opener/<set>/<kind>`, held by the CDN).
- **Edit values** on the same page: odds of every line, packs, price paid, smallest card worth counting, what cards sell for. Wizards' published odds stay the defaults, sit
  beside every changed value, and come back with one press. Kept in the visitor's browser per box; the average, the 2,000 boxes, the slots, the best pulls and the opener all
  follow. What a slot holds most often fills what is left. The defaults did not change.
- The product page's small opener (test p1, ended 29 December) is gone; Play and Collector booster pages link to the set's opener instead.
- `tests/pack-opener.test.ts` (the opener's average is the page's own, for every box), `tests/rip-kit.test.ts` (the same file on every site).

## 2026-12-31 · The collection opens as a binder (owner)

Bill: "for the collection as well, I kind of want it to like, feel like a binder ... You can kind of like click on a button and it opens it as a
binder and like makes it look nice." `/collection` has an "Open my binder" button: a cover that opens, pages that turn by drag, arrow or key, nine card
pockets or four box pockets a page, set tabs, and a card that comes out of its pocket with its links. The list below is unchanged.

- `components/binder/Binder.tsx`, `binder.css` and `lib/binder.ts` are the same files on all 11 card sites with a collection: change every copy. `binderItem` in `components/vault/VaultView.tsx` hands it the list the page already drew;
  the binder fetches and prices nothing of its own.
- It never opens by itself. Motion is transforms only, no blur or mask (they lag phones), and off for reduced motion. The phone's Back button closes it.
- A sheet's `z-index` is React's: a drag must put its own value back, never "", or a sheet let go half way drops under the pile.
- Event `binder_open` (items). `tests/binder.test.ts`.

## 2027-01-01 · The product you last looked at, in place of "Suggested for you" (owner)

Owner, on the "Suggested for you" panel's read: "Find a better way to show these ads then that you think will actually get clicks". The panel
opened itself about 1,349 times on DexCompare, MTG Compare and RiftCompare from 29 to 31 December and got 8 clicks, while half of all paid
clicks on Dex and MTG came from listings of the very product a visitor had open. So the panel is gone from these three sites, and one slim bar
at the foot of the screen shows the product they just opened (quick view closed, or product page left) with its own eBay and TCGplayer price.

- Rules: `lib/last-looked.ts`; bar: `components/LastLooked.tsx` (both the same file on the three sites); each site's product:
  `components/LastLookedBar.tsx`. Nothing opened, nothing shown. It goes once they click through to any shop, after three hours, or for the
  visit after two presses of ✕.
- Never on a product page, over a dialog or another prompt, while typing, on one of the page's own buy buttons, or for Premium. No timer, no
  lock, no Amazon, no server HTML.
- An eBay price is a held listing's own; without one the button is a search and says so. No price from either shop, no bar.
- It is a judgement, not a tested result. Event `looked` {k: shown|click|open|close, v: "<site>:l1-<shop or bar>:<phone|desk>"}; buy clicks
  carry placements `looked-ebay` and `looked-tcg` (a held eBay listing keeps the import's own customid, so count that button by its placement). Read about a week after release; if it earns no more than the panel did, take it off.
- "We found this cheaper" (2026-12-28) lives on in it: a product opened on an earlier visit that a listing now sells clearly under the shops is
  shown with "N% under shops".

## 2027-01-01: the side ads are off; the listings lead from under the title (owner)

Owner: "are the ads on the sides doing anything? if not we can get rid of them".
- They were not. From their return on 30 December to 1 January (under two days, over New Year) the side rails took 4 of about 720 computer buy
  clicks on DexCompare, MTG Compare, RiftCompare, OP Compare and TCG Prices together. In two weeks of December they made A$128 on five orders, A$117
  of it one order.
- `GUTTER_ADS_ON` is false on every card site (`components/GutterAds.tsx`). The strip under a page's title (`TitleAds`), eBay and TCGplayer taking
  turns, now shows at every width, where wide windows used to hide it. Home pages keep their hero and browse ads.
- The rail's code stays, unused, so the switch can go back. `tests/phone-tcg-ads.test.ts` pins it off.

## 2027-01-01 · Two reveal-season guides for Nauctis, and the routine for the next set (owner)

Owner: "every time a new set comes out, we can create guides and blog posts that can give us a lot more like traffic ... can we fix the other ones".
Search Console, 1 June to 31 December: RiftCompare's Radiance pages took 2,202 clicks, most of them on what people ask BEFORE a set is out (its
new mechanics 719, its special cards 566, its spoilers 436). Ours answered "which product" and "what does it cost", and Nauctis had 5 clicks.
Two of its Commander deck pages already stood at place 6 with no guide behind them.

- `/guides/nauctis-commander-decks` (the four decks compared) and `/guides/nauctis-mechanics-explained`. Linked from the pre-order page
  (`SET_REVEAL_GUIDES`), the card gallery and each other. Two, not more: each answers a question nothing of ours answered.
- Commander names, Dive, schooling, flow and Reefs are REPORTED, not Wizards': labelled, linked to the reporter, no decklist, no value. When
  Wizards publishes its mechanics article and the decklists (due in January), rewrite those parts from them the same day.
- For each coming set, eight weeks out: card gallery, mechanics, the special cards, the decks; then "which product to buy". Full routine:
  the project's SEO playbook.

## 2027-01-01: Standard rotates on 29 January, and TCGplayer's shipping to Canada and the UK

Both from the daily ideas, picked by the owner ("All").

- The rotation guide said that Wizards gave rotation no day of its own. It does: "Collecting Nauctis" lists "Standard Rotation: January 29".
  The guide, its search description and the 2026 sets ranking now say so, and the guide turns to the past tense on that day (`ROTATION_DAY`),
  not on 5 February.
- Single-card pages tell visitors in Canada (US$7.99 flat) and the UK (US$9.99 flat) that TCGplayer Direct ships there, duties extra
  (`DIRECT_ABROAD`, `lib/au-direct.ts`). A plain line, not a test, with its own shared id per country; the Australian 50/50 test is unchanged.
  Singles only: Direct does not ship sealed product abroad.

## 2027-01-01: The region row is on the phone home page (owner)

Owner: "On mobile phone we should include the region switcher on the home page to pick a region".

- It replaces the phone rule that hid the row (26 November and 21 December, to cut clutter above the products): one line under the
  search, flag and code, every region in view, no second row and no sideways scroll.
- `globals.css` `region-strip` is the same block on every site; the header keeps its own region menu. Nothing changes at 640px and up.
  `tests/phone-region-row.test.ts`.

## 2027-01-01: Two pages just under Google's top results answer the search itself (owner: "I need to rank higher on google")

28 days of Search Console: `/us/cheapest-packs` sat at place 8.5 for "cheapest mtg booster box" and its spellings, and the pack-count guide at
9 to 12 for "how many packs in a booster box mtg" (2,941 views, 4 clicks). Both are pages we have; no new page was made.

- `/cheapest-packs` ranked only by price PER PACK, so nobody could read which box costs least. It now opens with the cheapest box in stock and a
  table of the ten cheapest booster boxes by the price of the box (`cheapestBoxes`, from the same capped read), then per pack as before.
- The guide says MTG, as people type it, leads with the Play Booster box, and gains the Jumpstart box and a table of cards a pack and cards a box
  (`CARDS_PER_PACK`), from Wizards' own pages. Read both again in Search Console about 1 February.

## 2027-01-01: 20% off the first year of Premium until 10 January (owner)

Owner: "lets give a new year discount for premium".

- 20% off the first 12 months of a new Silver or Gold plan, monthly or yearly, after the free trial. Silver US$4.79 a month or US$39.99 a
  year, Gold US$7.99 or US$63.99, then the normal price. Not Diamond, not passes, not a member's change of plan.
- It ends at midnight US Pacific after 10 January 2027 and switches itself off (`lib/premium-sale.ts`, the same file on every site). Pages
  are stored for hours, so the browser reads the clock (`components/plans/sale.tsx`).
- Why 20%: it brings back last year's yearly price without going under what members who joined before 1 January pay.
- RiftCompare's checkout takes it off for this site, so this must not go live before RiftCompare's. `tests/premium-sale.test.ts`.

## 2027-01-01: One pop-up per new visitor, "Shop on TCGplayer", against none (owner)

Owner, offered this in place of a click anywhere opening TCGplayer: "Sure, let's just do that", then "give them incentive to click a link and
open a tab ... like shop on TCG Player. If they click that, it closes the ads". Test nv1, MTG Compare only, 2 to 15 January, half of new visitors.

- A tab nobody asked for stays ruled out, tagged or not: networks treat it as forced clicks and browsers as abuse. Only a press on a link opens one.
- The card (`components/WelcomeTcg.tsx`, rules in `lib/welcome-tcg.ts`): three sealed products of different sets, cases first, at TCGplayer's own price, one button, a plain ✕. Once
  ever per browser, on its first day here. A computer meets it after most of a screen of scrolling; a phone never on the visit's first page. No
  timer, lock or backdrop; never on a product page, over a buy button, while typing, beside another prompt, or for Premium.
- Both arms are counted at the moment the card would open. Judged on paid clicks per visitor and estimated earnings, with all buy clicks as the
  guard: clicks it only takes from the rows are no gain. Placement `welcome-tcg`; event `welcome` {k: shown|click|close|left}.
- Up with buy clicks holding: it stays and is offered to the sister sites. Otherwise it goes (`XP_TESTS` nv1, end date).

## 2027-01-01: Product pages answer "MSRP", and the MSRP table covers every set since Foundations (owner: "I want like the individual card pages and the individual product pages to rank in the highest positions as well on Google")

28 days of Search Console: 349 product pages sat at places 4 to 10 and 178 at 11 to 20, and "<product> msrp" searches landed on them at 8 to 23 with no answer
on the page. `lib/rrp.ts` held two sets and the MSRP guide said Wizards publishes none for most sets. It has published them again since Foundations
(November 2024), in US dollars.

- `BY_SET` gains the other sets, each read from Wizards' own article on 1 January 2027. A line whose products differ in price is left out.
- US product pages gain one question, "What is the MSRP of ...?" (`productFaq`), only where Wizards gave a price. Wizards prices no booster box: a box page says
  so, gives the single booster's price and today's price a pack. Never multiply a pack's price into a box's.
- The "under MSRP" marks and the deals list now cover these sets too. The guide gains one table of them all.
- No title changed (the titles of 26 December are read on 19 January) and no page was added. Read again about 1 February.

## 2027-01-01: Shops and TCGplayer are read eight times a day, not four

Owner: "can we update our price that are not ebay prices twice as frequently as currently pls? expecially tcgplayer".

- `sealed-import.yml` gains four runs (05:17, 11:17, 17:17, 23:17 UTC) between the four it had. TCGplayer's own search is read live each time.
- The added runs put prices live and never release: one build a day stays (20:47 UTC). They skip Amazon's search, whose
  limits are counted by the day. No eBay call is added: this job holds no eBay key.
- eBay's import shares the concurrency group and only one run can wait, so a waiting eBay run can now and then be replaced; the next one catches up.
- The pages' own words about how often prices are read stay as they are (they promise less than this) until a week of runs shows what GitHub's
  late scheduler really delivers.
- Undo: delete the one cron line. Watch Vercel's cost: each price change makes the CDN draw the pages again.

## 2027-01-01: The launch alert stands where launch readers land (owner: "yep lets do all of these then")

The offer he answered: a bigger "alert me" sign-up before the 29 January launches, so visitors come back.

- It stood only on the pre-order pages: no sign-up from 18 December to 1 January.
- It is now also one slim row, with one email box, on the home page under "See what's moving" (from 45 days before the street date), at the top of a
  guide about a coming set, and on that set's page just above its product list (under it, a phone had 5,900 px to scroll). Never above the prices, never floating, never a pop-up.
- Same alert, same promise: one email once a store has the box in stock after release, never for a pre-order. From release day the rows go and the
  pre-order page keeps the form.
- `place` on `launch_alert_submit` and `alert_created` says which spot earned the sign-up. Read 15 and 29 January; a spot with none goes.
  `tests/launch.test.ts`.

## 2027-01-01: Silver's next price rise is 1 March 2027, and product pages say what Premium does (owner)

Owner: "lets get more people to pay for premium. Also the prices should have increased by now. Can we schedule the next price increase for
March 2027 please?" He set the month; the figures and the day are ours, and the 1 January rise (to US$5.99 / 49.99) did happen on time.

- From 1 March 2027, 00:00 Sydney, a NEW Silver member pays US$6.99 a month or US$59.99 a year, and a Month Pass is US$7.99 (it must cost more
  than a month of the plan). Gold, Diamond and the other passes stay. Nobody already paying is re-priced.
- It happens by the clock, with no release that day: `lib/plans.ts` (the same file on every site). RiftCompare's checkout charges for this site by the same clock.
- The note about it shows from 1 to 28 February only. Two months of "going up soon" is noise, and January already has the New Year offer.
- Why so few paid: the plan page sells, but hardly anyone saw it (RiftCompare 42, MTG Compare 33, DexCompare 28 visitors in two weeks). Most
  visitors only see a product page, so one quiet line sits under its price rows (`PremiumLine at="item"`). Never above a price, no pop-up, gone
  for a member.
- `premium_press` in Vercel counts a press on any Premium link, with where it was. Google's count misses visitors who refuse its cookies.
- Read two weeks after it goes live: presses, visits to /premium, checkouts. No presses on the line, and it goes. `tests/premium-item-line.test.ts`.

## 2027-01-01: The March rise is 30%, and it is said now with what waiting costs (owner)

Owner: "we should make this price rise quite significant as well. We should make it like a 30% price rise. ... it's called cost of delay. So people are
more incentivized to pay for something now if there is a cost for the delay", and "maybe we should say like, we'll be increasing the price every 3 months,
every quarter". This replaces the figures and the February start in the entry above.

- From 1 March 2027, 00:00 Sydney, a NEW Silver member pays US$7.79 a month or US$64.99 a year (30% more on both), and a Month Pass is US$8.99 (it must
  cost more than a month of the plan). Gold, Diamond and the other passes stay. Nobody already paying is re-priced.
- The note on the plan page shows from now until that day: today's price, the March price and day, and what waiting costs over a year (US$21.60 on the
  monthly plan). One quiet line, no countdown, no pop-up. Its figures are worked out from the prices (`RISE_HEADLINE`, `RISE_LINE`).
- It says the price for new members goes up every three months. That must stay true: the next rises are due 1 June, 1 September and 1 December 2027, and each
  is set before the one ahead of it happens. If a rise is ever skipped, take the sentence out the same day.

## 2027-01-01: Common Crawl may read the sealed pages, and a Google favorites link on guides

Owner, 1 Jan: "we need to capture all of these AEO opportunities and DeepSeek". DeepSeek documents no crawler and no index of its own; the
one source it names is Common Crawl, whose crawler (CCBot) this site alone of ours turned away. It now reads what the other training
crawlers read: everything but the single-card pages, which cost money to draw.
Guides and posts end with a plain "Add MTG Compare to your Google favorites" link (`GoogleFavorite`): Google shows a favorite site more
often in Top Stories, Discover, AI Overviews and AI Mode. No script, no pop-up, no reward. Clicks are `share {kind: "google_favorite"}`.
Under 20 clicks by 1 March 2027: take it out.

## 2027-01-01: Members: one tap after sign-up, what changed on the home page, a member mark on buy clicks (owner)

Owner: "we need a better strategy for our users now that we have 1300 accounts", then "Go with all of this" to the plan. Of 1,302 shared accounts 58% were only
ever active on one day and 21% have anything saved; of those with something saved 58% were back a week or more after joining, against 26%
of the rest (a link, not proof). MTG Compare's part:

- **After sign-up:** an account with nothing saved opens `/account` on the products it was just looking at, each with "Watch price" and "I own this"
  (`JustLooked first`). Those sent back to the giveaway or to an empty `/watches` get the same: their own two newest products lead the three
  picks (`ownFirst`). Inline, never a pop-up.
- **Home:** "Better since you last looked" (`account/SinceHome.tsx`), up to three products that fell in price or came back, for signed-in members only. It was on
  `/account` alone, and returning members land on the home page. Drawn only while its place is below the screen, so nothing moves; seen only once on
  screen. Rises stay on `/account`.
- **Buy clicks:** `buy_member` {k: member | visitor, placement} beside each `buy_click`. Yes or no, never who. Until now nobody could say whether members buy more.
- **Regulars:** after today's check-in, someone on a 5-day streak or with 50 points sees "What should we build next?" in the row's small line, until they
  open it. Their notes arrive as `/feedback/regular`.
- Not done on purpose: no email to the quiet accounts, no reward for pressing a shop link.
- Read at the end of January and February: half of new accounts with something saved, and 250 active a week (162 on 1 January). `tests/member-plan.test.ts`.

## 2027-01-01: Searches one step from the top get the page that answers them (owner: "fix and get more visitors")

Search Console, 28 days to 30 December. No new page; four we have were answering the wrong question or answering late.

- "best magic sets to buy (right now)" stood at place 6 with no click, because Google showed the beginners' guide, which is about product kinds.
  Our guide on that very question had not been shown once: only two pages linked to it, and it opened by declining to pick. It now opens with a
  pick for each want, each by a stated rule (newest Standard set, newest franchise set, cheapest recent box, all at 3+ stores), lists recent sets by their
  dearest card (TCGplayer's market price), and is linked from the beginners' guide, the sets list and `/cheapest-packs`.
- The beginners' guide (1,210 views, 5 clicks, place 9.9) names what its own searches ask for: Beginner Box, Starter Kit.
- The two chase-card posts (1,640 views, places 8.5 and 11) show the dearest cards before the long mythic grid, and the titles say prices.
- `/guides/best-mtg-booster-boxes-to-buy` (place 8.6 in its first days) answers "best MTG Collector Booster box" in words.
- Read all five in Search Console about 1 February: clicks, and whether the sets guide has taken over its own search. `tests/best-sets-guide.test.ts`.

## 2027-01-01: Deck prices and opened Commander decks (owner: "we need to be offering more valuable resources for Pokemon", "Same with MTG")

Two tools a Magic player comes back to, from card prices we already read. No new page type: two entries in `src/content/tools`, and one block on
the sealed Commander deck pages we already have.

- **Deck price checker** (`/<region>/tools/deck-price-checker`, `lib/deck.ts`): a pasted list, the cheapest printing of every card, and the named
  printings where the list has set codes. A card is found by its full English name or not at all. Gold-bordered, oversized, playtest and foreign
  printings never count as the cheapest. POST `/api/cards/deck` answers from the committed files; nothing pasted is stored.
- **Commander deck value** (`/<region>/tools/commander-deck-value`, `lib/precons.ts`): MTGJSON's decklists (free, weekly, `precon-decks.yml`) as
  TCGplayer ids; a deck joins our product by its sealed box's id and a card its price by its own id and finish, never by name.
  `scripts/precon-values.ts` prices them daily after the card import. Cards under US$1 count as nothing; a deck with more than five unpriced
  copies is left out. The ratio is US against US only; other regions see the value, never a converted price.
- On a Commander deck's page the block replaces "The cards worth pulling", which spoke of the set's booster cards: a precon has no pulls.
- Market prices only (TCGplayer, owner 25 Dec). It says plainly that selling one by one costs fees and postage, and names no store.
- Read in Search Console about 1 February: both tools, and the Commander deck product pages. `tests/deck.test.ts`, `tests/precons.test.ts`.

## 2027-01-02: The free day leads to a plan, and a padlock is one press from the free trial

Bill, 2 Jan 2027: "I like the retention idea ... check in to get like a day of premium. But we also want to try to get more people to pay for
premium because that's our stable source of income ... do everything in our power to, you know, get people to pay for premium."

- **A free day that ends somewhere.** While an earned day or a pass is on, the check-in row names its end and, once today's check-in is done,
  offers "Keep it" with the price after the free days, straight to checkout. When it is over one quiet link stays until the next one opens. The
  member's own Premium page has the same button at its top. Checkout already took these members, with the trial; no page had told them.
- **One press from a padlock.** The offer under a locked chart range starts the free trial itself (`plans/trial-start.tsx`), with "See plans"
  beside it. It used to open /premium, where the same button waited. An account that has had its free days is no longer told "7 days free" there.
- **Nothing more is given away.** The day still takes 28 points, one a week, never for a member on a plan. No pop-up, no email. Presses are
  counted as `nudge:free-day` and `gate:price-history`. `tests/keep-the-day.test.ts`.

## 2027-01-02: TCGplayer first, eBay second, Amazon third (owner)

Owner: "If there was a priority, it would be number 1 TCG Player, number 2 would be eBay, and then number 3 would be Amazon ... make all the
changes you need." This replaces every older "eBay first" and "cheaper of the two on top" rule (27 October, 6 and 17 November, 30 December).

- One order wherever the three sit together: the pinned rows above the shops, the strip under a page's title, the home page's ads, the sealed
  case offer, the "last viewed" bar, the quick view and the item page. The strip and the home ads still take turns; TCGplayer has the first.
- On a phone TCGplayer's listings now come before eBay's in the quick view and on item pages. A computer keeps the two columns (TCGplayer
  left, eBay right).
- Unchanged: shop rows stay sorted by price, the Best price tag stays on the real cheapest, paid rows keep their small Ad tag, and no Amazon
  in strips or pop-ups.

## 2027-01-02: Local events near you (/events)

Owner: "we should probably have events on our individual compare websites ... happening like locally within the region".

- One page, `/events`: what local shops run, by region, state and day, with the price, the ticket link and a calendar file, then the big events where the
  organiser has published dates. No page per city or event: those would be thin.
- The list is the shops' own tickets, read once a day for every site by `Specifxx/tcgcompare` (`events.yml`, its `events` branch); this site copies its game's file
  (`scripts/events-sync.ts` to `data/events.json`) and visits no shop. The publisher's event finder is linked, never copied.
- Big events are typed by hand in `src/content/major-events.ts` with the page that says each date. A list over seven days old is hidden.
- `lib/events/kit.ts` and `components/events/` are RiftCompare's, the same on every site but `adapter.tsx` and `look.ts`. The ops checks are on tcgcompare and TCGEmpire.
- One address for every region (`/events`, not `/us/events`): the reader picks the region on the page, so there are not seven near-copies.

## 2027-01-02: Fetch TCG is no priority row

Owner: "don't make fetch TCG like a priority price row. It shouldn't be at the very top if it's not cheap."

- Single-card pages are the only place Fetch TCG shows here (Australia and New Zealand). Its row is now last in "where to buy", under TCGplayer, eBay and
  graded copies. There are no shop rows on those pages to sort it among, and the other prices there are US$ estimates.
- It keeps its small Ad tag, its referral link and its click count.

## 2027-01-02: TikTok's tracking code, for visitors from our TikTok ad only (owner)

Owner, 2 January: one TikTok ad each for DexCompare, RiftCompare and MTG Compare instead of three for Dex ("Yes, all three, same budget").

- `lib/tiktok-pixel.ts` and `TikTokPixel.tsx` are DexCompare's: TikTok's script loads only in a tab that landed from a paid TikTok link. Nobody else's page
  changes, and it is off under Global Privacy Control and in European time zones. The privacy page says so while it is on.
- A buy button is sent as `InitiateCheckout`, an opened product as `ViewContent`. No price, name or search words. The same pixel as Dex: one ad account.
- Undo: empty `TIKTOK_PIXEL_ID`. `tests/tiktok-pixel.test.ts`.

## 2027-01-02: The search box finds sets and card numbers

Owner, on mydextcg.com's search bar: "if you like search a set or a card number, like the search bar should also still work as well."

- The box lists the sets the words name ("obsidian flames", "blb"), then sealed products, then single cards, then "See all N cards". A printed number ("199/165", "fdn 101") finds
  the card; a mistyped name is put right and the page says what it read. Enter goes to the card results when only cards match.
- `lib/card-find.ts` (set names, codes, mistyped words) is the same file on DexCompare, MTG Compare and the sealed card sites; change all of them.
- The words typed go to this site's own card search only (one CDN copy per query), never anywhere else.
- `tests/card-find.test.ts`, `tests/card-suggest.test.ts`.

## 2027-01-02: A page that compares one card (`/card-prices/compare`)

Owner, on Google's results for "compare mtg card prices": "have a look at the top 10 websites that like perform well ... and kind of like copy them what they're doing for MTG compare."

- **What those pages share:** one job, done on the page itself. Type a card, see every printing at more than one shop, with a few plain questions answered under it. Our answer
  to that search was a page about sealed boxes. The prices were already here (TCGplayer, Card Kingdom, Cardmarket, `data/ref-prices/`), but only on single-card pages Google is not shown.
- **The page:** every printing and finish of the card typed (name, mistyped name, or "FDN 101"), lowest TCGplayer market price first, each figure in its marketplace's own currency. No marketplace
  is called the cheapest and nothing is converted. Without a card it prices 28 staples daily and says how far Card Kingdom's shelf prices sit from TCGplayer's sale prices, counted from our own data each day.
- **One address for Google.** `/card-prices/compare` is in the sitemap; `?card=` pages are noindex, so no page per card is added to the index.
- It went live between the SEO reads of 10 and 24 January: count it in when reading them.
- `lib/card-compare.ts` (rules), `lib/card-compare-data.ts` (reader), placements `card-compare` and `card-compare-ebay`. `tests/card-compare.test.ts`.

## 2027-01-02: TCGplayer, eBay and Amazon always lead, one "View deal" button

Owner: "even if there isnt any ebay price there should be a link - check on ebay"; "ALL OTHER VIEW DEALS SHOULD BE GREY - BUT THE EBAY AND TCG PLAYER AND AMAZON ONES
ARE GREEN"; "even if the price is under the ebay barrier, we should still have some ebay ads and the ebay price row - just not using the API". This site was his model for the quick view.

- Every price table and quick view opens with TCGplayer, eBay, Amazon. With no price the row is a tagged search, "Check on TCGplayer / eBay / Amazon", and shows no number.
- With no eBay listing stored, the eBay block shows tagged searches for this product and its set's others (`searchTiles`, `components/EbayStrip.tsx`). No API call was added.
- One wording and two colours: "View deal", green (`.btn-buy`) for the three, grey (`.btn-store`) for every other store, the cheapest included. This ends the filled button on the
  cheapest store, the "Buy now" and "Go to checkout" wordings and the rule that left Amazon's row out of some product types.
- Card pages have the three rows too.
- Amazon's row shows a number only when Amazon's API gives one. Singapore has no Amazon programme, so no row there.
- `tests/ebay-offer-row.test.ts`, `tests/amazon-button.test.ts`.
## 2027-01-02: Timeline, market page, budget shopper, checklists and chain shop guides

Owner, on cardwatch.net, mydextcg.com, tcgcompare.com and pokeprice.gg: "I want you to implement all of these features in one pass and deploy it in one go."

- **Release calendar as a timeline:** what is coming, month by month, soonest first, with a countdown to the next date and links that jump to a month.
- **`/<region>/market`:** the week in one page, counted from our own history: how many products are in stock, how many cost less or more than seven days ago, the sets and the biggest
  moves. A week's change needs two shops on both days; a move over 40% is left out as a listing mistake. It counts and dates, and never says where a price will go. Seven days
  only, because longer history is a member feature. No shop is named as the cheapest.
- **`/uk/market` (and au, ca, eu, sg) used to 301 to the sealed list** for the old singles site. That address is the new page's now; only what lies under it still redirects.
- **`/<region>/budget`** (DexCompare's): what fits a budget, scored by a formula printed on the page. Here a pick spends at least 40% of the budget, or US$100 is answered with
  five single packs.
- **Card set pages:** what one copy of every card adds up to, the ten dearest cards' share, and a checklist file (`checklist.csv`) with no prices in it.
- **Two chain shop guides** (US: Target, Walmart, Best Buy, GameStop; UK: HMV, Smyths, Argos), each for its own market only. Every rule in them was read on the shop's own page;
  what could not be read is left out. `content/guides/retailers.ts`.
- All of it went live between the SEO reads of 10 and 24 January. `tests/market-timeline.test.ts`, `tests/budget.test.ts`, `tests/set-checklist.test.ts`, `tests/short-addresses.test.ts`.

## 2027-01-02: My collection works like RiftCompare's, and is one tap away (owner)

"WE NEED TO IMPROVE THE COLLECTION TO BE SIMILAR TO HOW RIFTCOMPARE DOES IT ... WE NEED TO BE ABLE TO QUICKLY NAVIGATE TO IT AS WELL".

- The page: value today with this week's change, "Since you bought" (an item's paid price can be typed in), "What moved this week", a search that
  adds without leaving the page, then a picture of everything owned, dearest first.
- The way in: a Collection link in the header (icon from 768px, the word from 1440px, where the row has room), the phone's bottom bar, the menu.
- `w` in `/collection-prices.json` is the price a week ago on the SAME basis as today's, or absent. A price with no such record (often
  TCGplayer's own low) says nothing rather than comparing two different kinds of price; a change over 3x is a wrong listing and is left out. The
  week's total is said only when the items it covers are at least half of the value.
- `lib/vault-board.ts`, `components/vault/VaultBoard.tsx`, `board.css` and `CollectionHeaderLink.tsx` are the same files on nine card sites
  (Dex, MTG, TCG Prices, Gundam, Lorcana, YGO, Cyberpunk, Fab, SWU): change all nine. `tests/vault-board.test.ts`.
- A card's week-ago price comes from `data/card-history/` (`weekAgoPrices`), sent by `/api/cards/prices/<set>`.

## 2027-01-02: No page draws its TCGplayer and eBay strip at the bottom any more

Owner: "why is the tcgplayer ad still at the bottom for some pages".

Cause: on 30 December the strip went under the title page by page. A region page not given it (the sale pages, the Price Duel, the member tools) still fell back to the
layout's block under the content.

- Those pages have `TitleAds` under the title, and the layout's block is deleted. `tests/phone-tcg-ads.test.ts` fails on a region page without the strip.
- On pages with no region (events, the compare page) the strip was an empty box: their layout hands down no products. It now asks `/api/ad-tiles` (kept six hours by the
  CDN), so the collection, the shortlist, alerts and the price report have the strip too.

## 2027-01-02: Three collector guides and the first monthly price record

The rival card sites win long collector questions (is it fake, what condition, what does the set cost) and dated posts from their own prices. MTG Compare had
neither. Added `how-to-spot-fake-magic-cards`, `magic-card-condition-guide`, `what-a-complete-magic-set-costs` (live, `lib/set-costs.ts`) and
`magic-sealed-prices-december-2026` (US only, a record: never refresh its figures).

- "Ordinary" cards in the set cost guide are the ones TCGplayer writes without brackets; its special versions all carry them. Commander, Jumpstart and tiny
  sets are left out. The "every version" total moves with one serialized card's price, so it is a warning there, never a headline.
- December compares the two ends only (2 December, 2 January; three or more US shops on both days). The chart between them stays Premium.
- A monthly record is worth a page only when the month has a finding. No card pages were added to Google: that hold stands (CLAUDE.md).
- `tests/guide-photos.test.ts` accepts Unlimited Edition cards as photos: a guide about single cards should show one.

## 2027-01-02: 149 more UK and EU shops

Owner: "can we get some more eu and UK stores on our websitre please?"

MTG Compare gains 60 UK and 89 EU shops (`src/data/stores.json`), from one sweep of about 1,500 shops for all the card sites. Each was asked through this site's own
reader and had at least three products of ours in stock, in pounds or euros.

- Left out: shops under three months old, under a year old with no second sign of life, with no contact details, that take crypto only, that only hand
  over at a counter, or that are a second address of a shop we list. A shop that refused us was not asked again.
- English product only, as before. A euro-priced shop whose unmarked titles mostly mean German, French, Spanish or Italian boxes was left out of this
  site: our readers can't tell those from English ones. No matching rule was changed.

## 2027-01-02: The home page shows the rest of the site in moving tiles

Owner: "can we also copy some of the homepage animations that https://dextcg.com/#features and put it on our card engine for all our tcg websites?"
Only the idea is taken (feature tiles whose pictures move as you scroll): no code, picture or wording of theirs.

- `components/home/MovingTiles.tsx` (the same file on the eleven card sites) sits under the price story, low on the page: two drifting rows of real products, an
  alert on a real box, a collection filling up, the same box in each country at its own price, and a card under the scanner. Every picture and price is today's data.
- The pictures follow the scroll (CSS view timelines, transform and opacity only), so a fast scroll plays them faster and skips none. Without support for that, or
  under reduced motion, every tile simply stands finished. No words are ever hidden. `tests/moving-tiles.test.ts`.

## 2027-01-02: A card scanner page (/card-scanner)

Owner: "can we have a page for our card scanners on each website and make it cool and scroll animations just like how https://dextcg.com/#pricing does it".
It is on the three sites that have a scanner app: RiftCompare, DexCompare and MTG Compare.

- `components/scanner/*` is the same on the three; the words, cards and links of each are in `scanner-site.ts`. The screens are our own app's.
- It says "Coming to iPhone" until the app's number is in `lib/app-store.ts`; then the App Store badge takes its place. It never claims an accuracy figure.
- The pinned phone uses the home page's stage (`use-moving-stage.ts`): a fast scroll plays the steps quicker and leaves none out. `tests/scanner-page.test.ts`.
- The cards in the drifting rows are real ones with no price on them. When the app changes, take new screens (`public/img/scanner`).

## 2027-01-02: small region switches where prices are read

Bill: "there should be some more small areas that helps the users switch regions in our websites". The header and the home page had the switch; someone who
landed on a list, an item or a quick view had to scroll back up for it. `src/components/RegionLine.tsx` is one line, a flag and the region's name with the browser's own
menu behind it, and it now stands on lists, by the price rows, in the quick view and in the footer wherever one was missing. It is 25 files here.

- The choices are the site's own `REGION_LIST`: a region added or closed changes every switch with no edit.
- It uses the header's own way of switching, so the pick is remembered and the page reprices or moves to the same page in that region.
- Never a pop-up, a banner or a heading, and no price is converted. 32px to the eye, 44px to a finger.

## 2027-01-02: the ads nobody pressed show the visitor's own product

Owner: "Find a better way to show these ads then that you think will actually get clicks"; then "big issue - we need to fix this", on falling buy clicks. Over two
weeks the listings of the product on screen (quick view, product page) got about one click in 25 showings. Ads of other products got about one in 200 or none: the
home hero, the two cards under it and the two bare buttons in the search results. So those three now show live listings of the product the visitor is looking for.

- `components/own-listings.ts`: TCGplayer's price and eBay's held listings of one product, from `/api/quick` and its own eBay feed, picked as its price table picks
  them. No eBay call, no estimate, never Amazon, never a stale row. The "last looked at" bar reads through it too.
- Home hero: the newest product this browser opened, TCGplayer's price on one side and eBay's on the other. The two cards open with its other listings and the other
  products opened. Nothing opened: the case and the box as before (cases first, 2026-12-31). The boxes keep their height while the prices are read.
- Search results: the first two results' own listings in place of the two search buttons, which stay for a search whose products neither shop sells.
- "Goes with this" (gw1) ends by itself on 4 January with no click and is not replaced: the product's own listings already lead its page.
- Same placement ids, so before and after compare. Read 16 January: under one click in 100 showings on a surface and it goes. `tests/own-listings.test.ts`.

## 2027-01-02: Visitor counting starts when a person does something

Bill: "whats going on today? This is a huge issue can we fix please? I cant sustain this amount of cost"; "make sure you fix the other sites too". On 1 January a fleet of
robots running real Chrome opened some 200,000 TCG Prices card pages; each fired paid Vercel Web Analytics events, US$25 in a day. Of its sampled visits 73,000
loaded a page and 177 ever moved a mouse, scrolled, tapped or typed.

- `components/HumanAnalytics.tsx` and `lib/human-visit.ts` (the same files on every site) load Vercel's script only at the first real tap, key, scroll or mouse
  move. What came before (the page view, its source, test exposures) is held and sent then. A tab sends at most 300 events.
- Nobody is blocked and no link, tag, price or page waits for it. A person who leaves without touching anything is no longer counted, so visitor numbers step down
  on the day this goes live; buy clicks do not. Compare rates across that day with care.
- `tests/human-analytics.test.ts` fails a bare `<Analytics>`.

## 2027-01-02: the visitor counting fix went out at once

Owner, 2027-01-02: "make urgent releases just in case our other sites get flooded tomorrow". So the change that makes visitor counting
wait for a real person was released out of turn, with `[owner-now] [urgent] [deploy]`, instead of riding the next price release. That yes
covered this one release only.

## 2027-01-02: Vercel counts buy clicks only

Owner: "I only care about the buy-click events really. So can we remove all of the useless analytics across all of our websites so that it's only the
buy-click events that are showing through Versal analytics?" Vercel bills every page view and event, and buy clicks were under 2% of them.

- `lib/human-visit.ts` `KEEP_EVENTS` (`buy_click`, and `buy_product`, the same click with its product named) is the whole list. `guardCalls` stands in front
  of Vercel's `window.va`, so every other `track()` call is dropped in the browser and costs nothing; the calls themselves were left in the code.
  `COUNT_PAGE_VIEWS` is false: page views and visitors are no longer counted. Turning it on counts people who did something again.
- A server-side `track()` would skip that gate, so there is none (`tests/human-analytics.test.ts`).
- What stops: visitor and page view numbers, A/B test results (they need the "seen" event), visit steps, page speed, AI referrals, search words, ad views.
