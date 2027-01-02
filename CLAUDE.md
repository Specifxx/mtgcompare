# Working in this repo

MTG Compare is a **sealed-only** Magic: The Gathering price comparison site: booster boxes, bundles, Commander decks and other
sealed product, compared across independent stores in AU, US, UK, CA, NZ, EU and SG, with eBay and TCGplayer affiliate links. Since
2026-10-21 it is a port of DexCompare's sealed app (`Specifxx/CompareEmpire`, `apps/dexcompare-sealed`), not the old singles site:
no card database, no accounts, no Premium, no price history (price alerts run on RiftCompare's shared service).
**Single-card price pages came back on 2026-11-17 (owner: "we want all the cards"):** `/card-prices/<set>/<card>`, TCGplayer's market price only, no store prices, from
`scripts/card-import.ts` into `data/cards/` (`src/lib/cards.ts`). Every card has a page; Google sees only released ones (`ix`), and the back-catalogue release is held
until `INDEX_HOLD_UNTIL` (2027-01-15, December core update), and since 2026-12-10 no card page is shown to Google at all (`CARD_PAGES_IN_GOOGLE`, owner). Sealed is still the site's main job. Read `README.md`, then `DEPLOY.md`, then `DECISIONS.md`. The old
singles site is in git history before 2026-10-21; nothing of it is on `main`.

## Data: on GitHub, never a database read from a page

- The importers (`scripts/import.ts`, `scripts/ebay-import.ts`, run by `.github/workflows/sealed-import.yml` and `ebay-import.yml`)
  run on the job's own throwaway Postgres (schema `sealed`), loaded from and saved back to the `mtgcompare-db` branch by
  `scripts/db-snapshot.sh`, then export every public table to `data/public/` and commit it to `main`
  (`scripts/publish-public-data.sh`). The site reads those files (`src/lib/public-data/`). Both jobs share the concurrency group
  `mtgcompare-data`. **No hosted database since 2026-12-15** (owner: Neon at 82% of its monthly transfer; DECISIONS.md): Neon
  (`DATABASE_URL`) is only the one-time seed and the rollback, never written; never point a job back at it without the owner, and
  never write its default schema, which holds the old singles site's tables. `tests/db-snapshot.test.ts` pins it.
- Never edit `data/public/` by hand: it belongs to the workflows.
- **Prices go live without a release (owner, 2026-12-03):** each import also force-pushes the files to the `live-data` branch
  (`scripts/publish-live-data.sh`); running instances load the newest snapshot within minutes and the CDN's `prices` tag is purged
  (`src/lib/public-data/live.ts`, `/api/live-data`, `tests/live-data.test.ts`). Never write anything private there either.

## Price alerts: RiftCompare's shared service (owner, 2026-11-02)

The product page's "Email me when the price drops" form (`src/components/PriceAlertForm.tsx`) posts to
`https://riftcompare.com/api/sister-alerts`; RiftCompare keeps the address, confirms it and emails. It reads this site's
static `/alert-feed.json` (`src/lib/alert-feed.ts`) once a day. This site never stores an address or holds a mail key.
Keep the feed's price `lowestPriceCents` (never eBay, never converted) and the route `force-static`.

## Deploys

**One production build per 12 hours, and production only (owner, 2026-11-02: Vercel spend capped at $5–6 a
day).** `scripts/vercel-ignore-build.sh` skips a `[deploy]` commit within 12 hours of the last production
deployment (it rides the next release); `[urgent]` in the subject shortens that to 8 hours (never less: 2026-11-19, a network ceiling of 57 builds a day), only when the owner says
so. `vercel.json` disables every branch except production (`"**": false`), so no preview is ever built.
Never dispatch a manual release just to ship a merge. DECISIONS.md, 2026-11-02.
**No gap since 2026-12-04 (owner: "get rid of the limit"; "the daily price releases must always ignore the limits"):** the
12-hour and 8-hour gaps are 0 and a price data commit always builds; urgent code releases had kept every site's price release
out on 3 Dec. `[deploy]` in the subject still decides what builds.

Production builds only a commit whose SUBJECT carries `[deploy]` (`scripts/vercel-ignore-build.sh`,
`tests/vercel-ignore-build.test.ts`). The 20:47 UTC sealed import's data commit carries it: one release a day, for code, the bundled snapshot and Amazon prices; prices themselves go live without it (above) (the morning run's too on the day a new set's first pre-orders are read, `lib/new-set-release.ts`, inside the same 12-hour gate). **Never put `[deploy]`
in a code commit's subject on your own initiative**; code rides the next data release. "Ship it" means land on `main`. Use
`release.yml` (or `[deploy]`) only when the owner says it is urgent, and say so. Previews build only with `[preview]` in the
subject, only when the owner asks.

## Rules that keep prices on the right product

- `src/lib/sealed-title.ts` `identify()` decides what a store title is, and refuses rather than guesses: singles, graded,
  accessories, other games, other languages, store-made bundles and damaged product are left out. Wrongly merging two products is
  worse than missing one. Every rule changed gets a real store title in `tests/sealed-title.test.ts`.
- `src/lib/listing-options.ts` `optionFaults()` decides which of a listing's options (box or case, language, foil, opened, event seat) is
  the product its title names; only those are priced. An option that is another product of ours (the pack beside the box, a drop's foil)
  gets a row on that product's page (`otherProducts()`). Every rule changed gets a real listing in `tests/listing-options.test.ts`.
- A region compares only stores that charge in its currency; prices are never converted for display.
- Stores live in `src/data/stores.json` (Shopify or WooCommerce, the store's Magic sealed collections).
- Pages are `force-dynamic` and cached by Vercel's CDN through `next.config.js` headers, never ISR; no page reads a cookie, header
  or session (`tests/cache-ttl.test.ts`).

## Amazon's price on the product page (owner, 2026-11-05)

`scripts/amazon-asins.ts` (daily import) finds each product's ASIN on its region's own Amazon, kept only when
`identify()` reads the title as the same product; `scripts/fetch-amazon-prices.ts` (first in every build) fetches those
prices into the git-ignored `data/amazon-live/`; `lib/amazon-live.ts` gives the product page its pinned Amazon row's link and
24-hour price. Prices are never committed, never a sort, best price, deal, feed or quick view. Credentials
`AMAZON_CREATORS_AU_*` (GitHub + Vercel) serve every store; a store without API access is skipped. `tests/amazon-api.test.ts`.

## Product page order (owner, 2026-12-30: the quick view's order on item pages too)

Left: photo and name, TCGplayer's listings, the price alert. Right: eBay's live listings, price history, then the price rows. No best-price box and
no jump links; an empty block is not drawn. A phone keeps the order in one column. `tests/item-page-order.test.ts`.

## eBay

- Only `scripts/ebay-import.ts` (GitHub Actions) calls eBay's Browse API; the website never calls eBay and holds no eBay credential.
- The keyset in this repo's secrets has been shared with RiftCompare: the workflow caps itself at 1,500 calls a day unless
  `EBAY_DAILY_CAP` says otherwise. Never raise a cap on your own initiative.
- eBay rows are labelled ads, in their own block, never counted as a store and never re-ranked into store rows.

## Guide and blog thumbnails: a real product photo, always (owner, 2026-12-18)

"Make sure all the guides we output have an image thumbnail of an actual product or card or item ... a requirement for any guide
or blog we write in the future." Every guide and blog post gets one to three TCGplayer product ids in `src/content/guides/photos.ts`
(`GUIDE_PHOTOS`, `POST_PHOTOS`): the boxes, bundles, decks or cards it is about, hotlinked from TCGplayer's CDN, never copied. They
are its card thumbnail and its link preview (`photoOg`). Never a drawn text-only cover, a generic illustration or AI art as the
picture. `tests/guide-photos.test.ts` fails a guide or post without one.

## Legal copy

Wizards of the Coast's Fan Content Policy line (`FAN_CONTENT_DISCLAIMER`, `src/lib/site.ts`) stays in the footer, `/about` and
`/terms`. Product photos are the stores' (or TCGplayer's) own, hotlinked. Never invent a price, an MSRP, a pack count or a release
date: a fact we are not sure of is left out.

## URL freeze, and no surprise navigation (owner, 2026-11-17; Grok growth report, items 5 and 9)

- **Public URLs are frozen.** No mass path change (renaming a path pattern, moving a folder of pages, a new slug scheme) ships
  without a redirect map that 301s every old URL to its new one, and a test that pins it. An old URL never 404s.
- **Hosts never change.** An agent never flips a site's host or domain. The one change in force is DexCompare's move to
  dexcompare.io (owner); every other host stays as it is.
- **No pop-unders, no `window.open` on load, no cross-host redirects, no interstitials, no ad-network pop scripts.** The only
  automatic navigation is a same-host market choice, and a click never opens anything but what it names.
- **Two sides, one footer link.** The trading-card and wargame sites (tcgprices, Rift, OP, MTG, Dex, Gundam, Lorcana, YGO, Cyberpunk,
  Bandai, Wargame) are one side of the network; Scent, KaeYoung, Motor, Cam, Figure, Sports cards and Compare Empire are the other.
  A site never lists, tiles, searches or links a site on the other side (`sameSide` in `lib/family-network.ts`, the same file in every
  repo). A page carries at most ONE link to another site of ours, in the footer, to `/our-sites` (brand names, one URL each).
  **The one exception (owner, 2026-12-17: "our flagship website should have some really, really strong links to each other"):** the
  flagship card sites (DexCompare, MTG Compare, RiftCompare, OP Compare, TCG Prices) carry ONE thin row of 2-4 sister links under the
  home page's hero (`FlagshipSisters`, `tests/flagship-sisters.test.ts`): home pages only, card side only, `rel="nofollow"` since 2026-12-28 (one site per game in Google),
  event `cross_site_click` {from, to}. Never on product, set, browse or guide pages.
  A contextual link from a guide to another game is allowed when it is natural; a block repeated on every page is not.

## Price history is a Premium feature (owner, 2026-12-30)

Everyone sees 1D and 7D, 7D first; 30D, 3M and All are locked and a press opens a quiet Premium line in place, never by itself
(`lib/history-access.ts`, `components/premium/HistoryGate.tsx`). Never send more than the free week in a page or the quick view's data. A paid
range draws the shops' own prices only, never TCGplayer's, eBay's or Amazon's. `tests/history-access.test.ts`.

## No best-price spotlight (owner, 2026-12-30)

"We should not have like an area ... spotlighting the best price, like buy from, like cheapest at this site ... It should be like a non-biased price row where
you have all the price rows, and we still just have eBay and TCG Play at the very top." No box, sticky bar, button, tile, sentence, title or link picture
names ONE store as the cheapest or the place to buy. Say "From $X · N stores" and link to the rows. Only the rows name stores, with their small tag; a list
of deals on several products may name each row's store. `tests/no-price-spotlight.test.ts`.

## TCGplayer's and eBay's listings lead every page, under its title (owner, 2026-12-30; no side ads since 2027-01-01)

"Why are the TCGPlayer ads listings at the bottom of every page. They should be higher up or on the sides." One strip right UNDER the page's title at every width
(`TitleAds`), never above it, and then no block below the content. A new list or guide page gets `<TitleAds />`. `tests/phone-tcg-ads.test.ts`.
**No side rails (owner, 2027-01-01: "are the ads on the sides doing anything? if not we can get rid of them"):** 4 of ~720 computer buy clicks on five sites.
`GUTTER_ADS_ON` stays false. **TCGplayer first, eBay second, Amazon third (owner, 2027-01-02: "number 1 TCG Player, number 2 would be
eBay, and then number 3 would be Amazon"):** in every strip, ad, pinned row, listing block and buy button. The strip's tiles still take turns, TCGplayer's first. Replaces every older
"eBay first" line. Computer item pages keep their two columns; on a phone TCGplayer's block comes before eBay's. `tests/ebay-attention.test.ts`.

## Google reads a trimmed list (owner, 2026-12-31: "less is more")

`lib/google-core.ts`: Secret Lair drop pages, and pre-2023 sets and their products outside the US, say noindex to Google by name only and leave the sitemap and hreflang; other
engines keep them. By type and release date, never stock or price; pages Google shows are kept (frozen list). Off switch `GOOGLE_CORE_ONLY`. `tests/google-core.test.ts`.

## Three rows first, one button (owner, 2027-01-02)

"CAN WE MAKE THE BUTTON THE SAME - View Deal ... ALL OTHER VIEW DEALS SHOULD BE GREY - BUT THE EBAY AND TCG PLAYER AND AMAZON ONES ARE GREEN"; "EVEN IF THERE ISNT A
PRICE - THE TOP THREE ROWS SHOULD BE 1. TCGPLAYER, 2. EBAY, 3. AMAZON - AND IF THERE IS NO PRICE JUST MAKE THE BUTTON SAY "CHECK ON XXX"". Every price table and quick
view opens with those three rows, always. A price: "View deal". None: a tagged search with "Check on TCGplayer / eBay / Amazon" and no number. Those three buttons are
green, every other store's is grey. With no eBay listing stored, the eBay block shows tagged search tiles (never an API call, never a price). Amazon only ever shows its API's price.
Replaces every older line on button words and colours, "an empty block is not drawn" for eBay, and "no Amazon" in price rows. `tests/amazon-button.test.ts`.

## Cases first in every ad (owner, 2026-12-31)

"Cases first as well. Big ticket items"; "a big push for big ticket items worth $600+ like cases". Shop ads open with a sealed item at US$600 or more, then cheaper
cases, a box between each (`lib/case-first.ts`, the same file on every card site). A box's page and quick view offer the same set's sealed case between the
price history and the rows (`components/CaseBuy.tsx`): TCGplayer, then eBay (owner, 2027-01-02). Never guess a case's box count. The home, the cases list and set pages open with cases too. `tests/case-first.test.ts`.

## The home page's moving tiles (owner, 2027-01-02)

`components/home/MovingTiles.tsx` (the same file on all eleven card sites: change every one) sits under the price story, never above an ad or a product row. Real products
and today's prices only; motion follows the scroll and no words are hidden. `tests/moving-tiles.test.ts`.

## The card scanner page (owner, 2027-01-02)

`/card-scanner`: `components/scanner/*` is the same on Rift, Dex and MTG, words in `scanner-site.ts`. "Coming to iPhone" until `lib/app-store.ts` has the app's number; no
accuracy claims. `tests/scanner-page.test.ts`.

## Visitor counting waits for a person (owner, 2027-01-02)

Vercel bills every page view and event, and a bot flood cost US$25 in a day. `components/HumanAnalytics.tsx` (the same file on every site) sends nothing until the
visitor's first tap, key, scroll or mouse move. Never mount `<Analytics>` itself. `tests/human-analytics.test.ts`.
**Buy clicks only (owner, 2027-01-02: "only the buy-click events"):** `KEEP_EVENTS` in `lib/human-visit.ts` is all Vercel receives, no page views; any other
`track()` is dropped in the browser, and there is no server-side `track()`. Adding one to the list costs money: the owner's call.

## Checks

```
npx prisma generate
npm run typecheck
npm run lint
npm test
```

Record non-obvious decisions in `DECISIONS.md` (newest at the bottom).
