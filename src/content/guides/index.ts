// The guides: evergreen, plain-English answers to what people ask before they buy Magic: The Gathering sealed product, each backed by
// the site's own live prices. A guide is a typed module, not MDX: src/content/guides/<slug>.tsx holds its prose and its live blocks,
// which render the region's current prices (src/content/guides/data.ts). This file is the registry. It is pure (no database, no
// React), so the sitemap (src/lib/sitemap.ts) and the tests read it as it stands.
//
// The writing rules (tests/guides.test.ts checks what can be checked):
//   • Facts are only those we are sure of: what a product holds as Wizards of the Coast lists it, pack counts only where every
//     product of the kind has the same one (src/content/live.ts FAMILIES), US MSRPs only with their source (src/content/star-trek.ts).
//     If a figure is not certain, the guide leaves it out.
//   • No pull rates, expected value, investment, trend or "best time to buy" claims, no quotes, no invented dates or numbers.
//   • Live numbers say "today" or "right now", with when the prices were checked. Nothing may match BANNED_COPY.
//   • `published` and `updated` are editorial dates, set by hand when a guide is written or substantively edited. The one exception is a
//     `ranked` guide (ranked.ts, 2026-12-23): its whole list is redone from the prices at every read, so its page says "Updated" on the
//     day they were read.
//
// ADDING A GUIDE: an entry here, a module beside this file (export `outline` and `Body`, see kit.tsx), its line in modules.ts and its
// reads in data.ts (READS). The page, the index, the sitemap and the tests pick it up from here.
import type { Region, RegionInfo } from "../../lib/regions";
import { REGION_LIST, X_DEFAULT_REGION } from "../../lib/regions";
import { titleIn as regionalTitle } from "../../lib/regional-copy";

export type GuideSlug =
  | "play-booster-vs-collector-booster-vs-bundle"
  | "how-many-packs-in-magic-products"
  | "magic-sealed-products-explained"
  | "is-a-collector-booster-box-worth-it"
  | "where-to-buy-magic-sealed-online"
  | "how-to-preorder-magic-sets"
  | "how-to-avoid-resealed-magic-products"
  | "magic-msrp"
  | "cheapest-way-to-buy-magic-packs"
  | "play-vs-collector-booster-box-value-by-set"
  | "universes-beyond-sealed-price-guide"
  | "commander-precon-price-guide"
  | "secret-lair-drops-explained"
  | "magic-sealed-gifts-under-50"
  | "magic-release-dates-preorder-calendar"
  | "magic-sealed-market-wrap"
  | "mtg-booster-box-prices"
  | "collector-booster-box-prices"
  | "mtg-bundle-prices"
  | "mtg-prerelease-pack-prices"
  | "best-commander-precons-australia"
  | "where-to-buy-mtg-booster-boxes-australia"
  | "best-magic-product-for-beginners"
  | "final-fantasy-mtg-sealed-prices"
  | "lord-of-the-rings-mtg-sealed-prices"
  | "avatar-last-airbender-mtg-sealed-prices"
  | "magic-black-friday-2026"
  | "magic-boxing-day-sales-2026"
  | "magic-after-christmas-sales-2026"
  | "star-trek-mtg-which-product-to-buy"
  | "spider-man-mtg-which-product-to-buy"
  | "reality-fracture-mtg-which-product-to-buy"
  | "secrets-of-strixhaven-mtg-which-product-to-buy"
  | "lorwyn-eclipsed-mtg-which-product-to-buy"
  | "aetherdrift-mtg-which-product-to-buy"
  | "teenage-mutant-ninja-turtles-mtg-which-product-to-buy"
  | "the-hobbit-mtg-which-product-to-buy"
  | "marvel-super-heroes-mtg-which-product-to-buy"
  | "edge-of-eternities-mtg-which-product-to-buy"
  | "guilds-of-ravnica-mtg-sealed-prices"
  | "nauctis-mtg-which-product-to-buy"
  | "marvel-darkhold-destiny-mtg-which-product-to-buy"
  | "how-to-identify-rare-magic-cards"
  | "how-to-spot-fake-magic-cards"
  | "magic-card-condition-guide"
  | "what-a-complete-magic-set-costs"
  | "magic-sealed-prices-december-2026"
  | "foundations-mtg-sealed-prices"
  | "magic-the-gathering-set-timeline"
  | "best-magic-sets-to-buy"
  | "magic-2026-sets-ranked-by-box-price"
  | "mtg-standard-rotation-2027"
  | "mtg-draft-booster-box-prices"
  | "mtg-jumpstart-box-prices"
  | "magic-bundle-vs-gift-bundle"
  | "magic-draft-night-vs-play-booster-box"
  | "best-mtg-booster-boxes-to-buy"
  | "nauctis-card-gallery"
  | "nauctis-commander-decks"
  | "nauctis-mechanics-explained"
  | "magic-cards-at-target-walmart-best-buy-gamestop"
  | "magic-cards-at-hmv-smyths-argos";

export interface Guide {
  slug: GuideSlug;
  /** The H1, the Article headline and the <title>. With " | MTG Compare" it should fit in 60 characters; past that it goes out as title.absolute. */
  title: string;
  /**
   * The title as the region's copy says it, with "{in}" for the region ("MTG booster box prices in {in}" → "… in Australia"): the
   * H1, the <title> and the Article headline of /<region>/guides/<slug>, for guides that answer a "… price <country>" query. Absent:
   * `title` everywhere.
   */
  titleIn?: string;
  /** Meta description, Article description and the index card's text: at most 160 characters. */
  description: string;
  /** The index card's eyebrow: two or three words. */
  kicker: string;
  /** Editorial dates (YYYY-MM-DD). */
  published: string;
  updated: string;
  /** Where the guide is offered: every region, or a list (the MSRP guide is US-only: Wizards sets US list prices). */
  regions: "all" | readonly Region[];
  /** A list ranked anew from every read of the prices (ranked.ts): its page's title names the country and the month of that read
   *  (guidePageTitle), and that day is its "Updated". */
  ranked?: true;
  /** The product type keys (lib/sealed-title.ts) its Related block links to; a key the type table does not have is skipped. */
  topic: { types?: readonly string[] };
  /**
   * Its own drawn cover (public/guides/<slug>.jpg, 1200x630, prices dated and labelled US): the share image and the index card's
   * picture. Absent: the title card at /og/guides/<slug>.
   */
  thumb?: { src: string; alt: string };
  /** About one moment (a sale, a holiday, a piece of news): not offered as the next thing to read (nearGuides). */
  dated?: true;
  /** The guide's one eBay strip: its heading, and the words of its eBay search. */
  ebay: { heading: string; query: string };
}

const D = "2026-10-21";
/** The data-driven guides' first edition, and the MSRP guide's refresh. */
const D2 = "2026-10-23";
/** The sealed price guides (booster box, Collector Booster box, Bundle), first edition. */
const D3 = "2026-10-23";
/** The Australian guides, first edition. */
const D4 = "2026-10-25";
/** The upcoming sets' buying guides (MTG-2). */
const D6 = "2026-11-10";
/** The set sealed price guides (set-sealed-prices.tsx). */
const D5 = "2026-11-05";
const D7 = "2026-11-21";
/** Search Recovery's batch (2026-11-29): guides for searches Search Console shows with no page of their own. */
const D8 = "2026-11-29";
const D9 = "2026-11-30";
/** Search Recovery's weekly guide batch (2026-12-02). */
const D12 = "2026-12-02";
const D13 = "2026-12-07";
/** Blog batch (owner, 2026-12-17: more guides on every site). */
const D14 = "2026-12-17";
/** Guide batch (owner, 2026-12-22: two more on each flagship). */
const D15 = "2026-12-22";
const SEALED_EBAY = { heading: "Sealed Magic on eBay", query: "Magic the Gathering sealed" };

export const GUIDES: readonly Guide[] = [
  {
    slug: "best-mtg-booster-boxes-to-buy",
    title: "Best MTG Booster Boxes to Buy Right Now",
    description: "The best MTG Play Booster and Collector Booster boxes to buy, ranked by today's price per pack among boxes plenty of stores have in stock.",
    kicker: "Ranked today",
    published: "2026-12-23",
    updated: "2026-12-23",
    regions: "all",
    ranked: true,
    topic: { types: ["play-booster-box", "collector-booster-box", "draft-booster-box"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG play booster box sealed" },
  },
  {
    slug: "magic-bundle-vs-gift-bundle",
    title: "Magic Bundle vs Gift Bundle: which one to buy",
    description: "A Gift Bundle is a Bundle plus one Collector Booster. What each holds, what the extra costs set by set today, and when the plain Bundle is enough.",
    kicker: "Comparison",
    published: D15,
    updated: D15,
    regions: "all",
    topic: { types: ["gift-bundle", "bundle"] },
    ebay: { heading: "Magic Gift Bundles on eBay", query: "MTG gift bundle sealed" },
  },
  {
    slug: "magic-draft-night-vs-play-booster-box",
    title: "Magic Draft Night or a booster box: which for a home draft?",
    description: "Draft Night seats four with lands included; a Play Booster box holds 30 packs. What each holds and costs per player today, set by set.",
    kicker: "Drafting at home",
    published: D15,
    updated: D15,
    regions: "all",
    topic: { types: ["draft-night", "play-booster-box"] },
    ebay: { heading: "Magic Draft Night on eBay", query: "MTG draft night box" },
  },
  {
    slug: "mtg-draft-booster-box-prices",
    title: "Old Magic Draft Booster boxes: which are still worth buying",
    titleIn: "Old MTG Draft Booster box prices in {in}",
    description: "Out-of-print Magic Draft Booster boxes still in stock today: each set's cheapest box, its price per pack, and when one beats a new Play Booster box.",
    kicker: "Older boxes",
    published: D14,
    updated: D14,
    regions: "all",
    topic: { types: ["draft-booster-box", "play-booster-box"] },
    thumb: { src: "/guides/mtg-draft-booster-box-prices.jpg", alt: "Old Magic Draft Booster boxes: the cheapest in stock in the US and the price per pack, 17 December 2026" },
    ebay: { heading: "Magic Draft Booster boxes on eBay", query: "MTG draft booster box sealed" },
  },
  {
    slug: "mtg-jumpstart-box-prices",
    title: "Magic Jumpstart boxes compared: which one to buy",
    titleIn: "MTG Jumpstart box prices in {in}",
    description: "Avatar, Marvel and Foundations Jumpstart compared: each release's cheapest box and pack today, which to pick, and when packs beat a box.",
    kicker: "Jumpstart",
    published: D14,
    updated: D14,
    regions: "all",
    topic: { types: ["jumpstart-booster-box", "jumpstart-booster"] },
    thumb: { src: "/guides/mtg-jumpstart-box-prices.jpg", alt: "Magic Jumpstart boxes compared: Avatar, Marvel Super Heroes and Foundations Jumpstart, cheapest US prices on 17 December 2026" },
    ebay: { heading: "Magic Jumpstart on eBay", query: "MTG jumpstart booster box" },
  },
  {
    slug: "best-magic-product-for-beginners",
    title: "Best MTG Beginner Box, Starter Kit or Deck to Buy First",
    description: "New to Magic: The Gathering? Which Starter Kit, Beginner Box or Commander deck to buy first, who each one suits, and the cheapest of each today.",
    kicker: "Getting started",
    published: "2026-11-01",
    updated: "2027-01-01",
    regions: "all",
    topic: { types: ["starter", "commander-deck", "play-booster"] },
    ebay: { heading: "Magic Starter Kits on eBay", query: "MTG starter kit" },
  },
  {
    slug: "play-booster-vs-collector-booster-vs-bundle",
    title: "Play Booster vs Collector Booster vs Bundle: which to buy",
    description: "What a Magic Play Booster, Collector Booster and Bundle each hold, what they cost in your region today, and which one suits how you play or collect.",
    kicker: "Comparison",
    published: D,
    updated: D,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "how-many-packs-in-magic-products",
    // Search Recovery, 2026-11-26: its searches name the products ("how many packs in a collector booster box", "how many packs
    // in a mtg booster box", both ~9.5 with 0 clicks), so the title names them too.
    title: "How many packs in an MTG booster box, Collector box or Bundle?",
    description: "Play Booster boxes hold 30 or 36 packs, Collector Booster boxes 12, a recent Bundle 9. Every Magic product's count, and the price per pack today.",
    kicker: "Pack counts",
    published: D,
    updated: "2027-01-01", // cards in a pack and a box, Jumpstart
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "magic-sealed-products-explained",
    title: "Magic: The Gathering sealed products explained",
    description: "Every kind of Magic sealed product, from Play and Collector Booster boxes to Bundles and Commander decks: what each is, and what's in stock today.",
    kicker: "Product types",
    published: D,
    updated: D,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "is-a-collector-booster-box-worth-it",
    title: "Is a Magic Collector Booster box worth it? Price per pack",
    description: "What a Collector Booster box holds, what one costs per pack in your region today against loose Collector Boosters, and the questions to ask before you buy.",
    kicker: "Collector Boosters",
    published: D,
    updated: D,
    regions: "all",
    topic: { types: ["collector-booster-box", "collector-booster"] },
    ebay: { heading: "Collector Booster boxes on eBay", query: "MTG collector booster box" },
  },
  {
    slug: "where-to-buy-magic-sealed-online",
    title: "Where to buy Magic: The Gathering sealed product online",
    description: "The independent stores that sell Magic sealed product online in your region, who has the most in stock today, and what to check before you order.",
    kicker: "Where to buy",
    published: D,
    updated: D,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "how-to-preorder-magic-sets",
    title: "How to pre-order Magic: The Gathering sets",
    description: "What a Magic pre-order means, how to compare pre-order prices across stores, what to check before you pay, and the next set's dates.",
    kicker: "Pre-orders",
    published: D,
    updated: "2026-11-25", // freshness sweep: Star Trek is out; the next set's buying guide is linked
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "magic-black-friday-2026",
    dated: true,
    title: "Magic Black Friday 2026: the prices to beat",
    description: "Magic: The Gathering Black Friday and Cyber Monday 2026: the dates, today's cheapest boxes, Bundles and Commander decks, and five checks before you pay.",
    kicker: "Black Friday",
    published: "2026-11-07",
    updated: "2026-11-07",
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  // Boxing Day where people shop it, after-Christmas in the US (boxing-day-sales.tsx). Each country's copy has its own prices and shops,
  // so each keeps its own page in search (titleIn).
  {
    slug: "magic-boxing-day-sales-2026",
    dated: true,
    title: "MTG Boxing Day Sales 2026: Worth It?",
    titleIn: "MTG Boxing Day Sales 2026 in {in}: Worth It?",
    description: "Is the Magic: The Gathering Boxing Day sale worth it? Today's booster box, Bundle and Commander deck prices against Black Friday, and the shops with a sale.",
    kicker: "Boxing Day",
    published: "2026-12-25",
    updated: "2026-12-25",
    regions: ["au", "uk", "ca", "nz"],
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "magic-after-christmas-sales-2026",
    dated: true,
    title: "MTG After-Christmas Sales 2026: Cheaper Than Black Friday?",
    description: "Magic: The Gathering after-Christmas sales, checked: today's booster box, Bundle and Commander deck prices against what they cost over Black Friday weekend.",
    kicker: "After Christmas",
    published: "2026-12-25",
    updated: "2026-12-25",
    regions: ["us"],
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "how-to-avoid-resealed-magic-products",
    title: "How to avoid resealed or fake Magic sealed product",
    description: "How to spot a resealed or fake Magic booster box or pack: what to check on the listing, the price and the wrap, with today's typical prices to compare.",
    kicker: "Buying safely",
    published: D,
    updated: D,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "magic-msrp",
    title: "Magic: The Gathering MSRP: US list prices for sealed product",
    description: "US MSRP for every Magic set since Foundations: Play and Collector Booster, Bundle and Commander deck list prices from Wizards, and what stores charge today.",
    kicker: "US list prices",
    published: D,
    updated: "2027-01-01",
    regions: ["us"],
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "magic-cards-at-target-walmart-best-buy-gamestop",
    title: "Magic cards at Target, Walmart, Best Buy and GameStop",
    description: "Which US chains sell Magic: The Gathering, what each has in stock, Walmart's limit, GameStop's returns rule, and today's prices at other stores.",
    kicker: "Chain stores",
    published: "2027-01-02",
    updated: "2027-01-02",
    regions: ["us"],
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "magic-cards-at-hmv-smyths-argos",
    title: "Magic cards at HMV, Smyths and Argos",
    description: "Which UK high street shops sell Magic: The Gathering, what a pack costs at HMV, how Smyths charges a pre-order, and today's prices at card shops.",
    kicker: "High street shops",
    published: "2027-01-02",
    updated: "2027-01-02",
    regions: ["uk"],
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "cheapest-way-to-buy-magic-packs",
    title: "Cheapest way to buy Magic packs: cost per pack",
    description: "What a Magic booster pack costs in each kind of product today, from Play and Collector Booster boxes to Bundles and loose packs, ranked by price per pack.",
    kicker: "Price per pack",
    published: D2,
    updated: D2,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "play-booster"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "play-vs-collector-booster-box-value-by-set",
    title: "Play vs Collector Booster box: price per pack by set",
    description: "Set by set, what a pack costs in the cheapest Play Booster box and the cheapest Collector Booster box at the stores we compare today, side by side.",
    kicker: "Set by set",
    published: D2,
    updated: D2,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "universes-beyond-sealed-price-guide",
    title: "Universes Beyond sealed price guide",
    description: "Every Universes Beyond Magic set, from Warhammer 40,000 to Star Trek: release dates, what stores have in stock today and the cheapest sealed product of each.",
    kicker: "Universes Beyond",
    published: D2,
    updated: D2,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "commander-deck", "bundle"] },
    ebay: { heading: "Universes Beyond on eBay", query: "MTG Universes Beyond sealed" },
  },
  {
    slug: "commander-precon-price-guide",
    title: "Commander precon price guide: Magic decks today",
    description: "What Magic Commander precons cost at the stores we compare today: the cheapest decks in stock, how many are open, and what to check before you buy one.",
    kicker: "Commander decks",
    published: D2,
    updated: D2,
    regions: "all",
    topic: { types: ["commander-deck", "commander-deck-set"] },
    ebay: { heading: "Commander decks on eBay", query: "MTG Commander deck sealed" },
  },
  {
    slug: "secret-lair-drops-explained",
    title: "MTG Secret Lair: newest drops and today’s prices",
    description: "The newest Magic Secret Lair drops (Doomsdrop, Dune, Star Trek): sale days, Wizards’ prices and shipping, and what drops cost at stores today.",
    kicker: "Secret Lair",
    published: D2,
    updated: "2026-12-30",
    regions: "all",
    topic: { types: ["secret-lair"] },
    ebay: { heading: "Secret Lair on eBay", query: "MTG Secret Lair sealed" },
  },
  {
    slug: "magic-sealed-gifts-under-50",
    title: "Magic sealed gifts under $50: what’s in stock",
    description: "Magic: The Gathering sealed gifts under a round local price cap ($50 in the US): Bundles, Commander decks, starter kits and packs in stock today.",
    kicker: "Gift ideas",
    published: D2,
    updated: D2,
    regions: "all",
    topic: { types: ["bundle", "commander-deck", "starter", "play-booster"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "magic-release-dates-preorder-calendar",
    title: "Magic release dates & pre-order calendar",
    description: "Magic: The Gathering English release dates for every upcoming set and the last twelve months, with what's open for pre-order or in stock today.",
    kicker: "Release calendar",
    published: D2,
    updated: D2,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "magic-sealed-market-wrap",
    title: "Magic sealed market wrap: this week’s price moves",
    description: "This week's real moves in Magic sealed prices: products whose cheapest in-stock price is lower or higher than seven days ago, from our daily snapshots.",
    kicker: "Weekly wrap",
    published: D2,
    updated: D2,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "mtg-booster-box-prices",
    title: "MTG booster box prices today, set by set",
    titleIn: "MTG booster box prices in {in}",
    description: "What a Magic Play Booster box costs today at the stores we compare: the cheapest in stock, the cheapest box of every recent set and the price per pack.",
    kicker: "Booster boxes",
    published: D3,
    updated: D3,
    regions: "all",
    topic: { types: ["play-booster-box", "draft-booster-box", "set-booster-box"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  {
    slug: "collector-booster-box-prices",
    title: "Collector Booster box prices, set by set",
    titleIn: "Cheapest MTG Collector Booster box prices in {in}",
    description: "What a Magic Collector Booster box costs today: the cheapest and dearest in stock, and each recent set's cheapest box with its price per pack.",
    kicker: "Collector boxes",
    published: D3,
    updated: D3,
    regions: "all",
    topic: { types: ["collector-booster-box", "collector-booster"] },
    ebay: { heading: "Collector Booster boxes on eBay", query: "MTG collector booster box" },
  },
  {
    slug: "mtg-bundle-prices",
    title: "Magic Bundle prices: every set's Bundle today",
    titleIn: "MTG Bundle prices in {in}",
    description: "MTG Bundle prices today: the cheapest Magic Bundles in stock, the newest set's Bundle, and each recent set's Bundle priced beside its Play Booster box.",
    kicker: "Bundles",
    published: D3,
    updated: "2026-11-25",
    regions: "all",
    topic: { types: ["bundle", "play-booster-box"] },
    ebay: { heading: "Magic Bundles on eBay", query: "MTG bundle sealed" },
  },
  {
    slug: "mtg-prerelease-pack-prices",
    title: "Magic Prerelease pack prices: what a kit costs today",
    titleIn: "MTG Prerelease pack prices in {in}",
    description: "What a Magic Prerelease pack or take-home kit costs today at the stores we compare: the cheapest in stock and each recent set's kit beside its Bundle.",
    kicker: "Prerelease packs",
    published: D7,
    updated: D7,
    regions: "all",
    topic: { types: ["prerelease-pack", "bundle"] },
    ebay: { heading: "Magic Prerelease packs on eBay", query: "MTG prerelease pack sealed" },
  },
  // Australia-only guides (2026-10-25): AU stores' live prices, each product row with an Amazon AU link (lib/amazon.ts).
  {
    slug: "best-commander-precons-australia",
    title: "Best Commander precon decks in Australia",
    description: "The Magic Commander precon decks Australian stores have in stock today, cheapest first, with each deck's lowest AUD price and how many stores carry it.",
    kicker: "Commander decks",
    published: D4,
    updated: D4,
    regions: ["au"],
    topic: { types: ["commander-deck", "commander-deck-set"] },
    ebay: { heading: "Commander decks on eBay", query: "MTG Commander deck sealed" },
  },
  {
    slug: "where-to-buy-mtg-booster-boxes-australia",
    title: "Where to buy MTG booster boxes in Australia",
    description: "Which Australian stores have Magic booster boxes in stock today, the cheapest Play and Collector Booster boxes in AUD, and what to check before you order.",
    kicker: "Where to buy",
    published: D4,
    updated: D4,
    regions: ["au"],
    topic: { types: ["play-booster-box", "collector-booster-box"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
  // One set each (2026-11-05): everything the region's stores list of a set, by kind, drawn from the set's own open products.
  {
    slug: "final-fantasy-mtg-sealed-prices",
    title: "Final Fantasy MTG sealed prices today",
    titleIn: "Final Fantasy MTG sealed prices in {in}",
    description: "What Magic's Final Fantasy sealed product costs today: every kind stores list, from Play Booster boxes to the four Commander decks, cheapest first.",
    kicker: "Final Fantasy",
    published: D5,
    updated: D5,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "commander-deck", "bundle"] },
    ebay: { heading: "Final Fantasy sealed on eBay", query: "MTG Final Fantasy sealed" },
  },
  {
    slug: "lord-of-the-rings-mtg-sealed-prices",
    title: "Lord of the Rings MTG sealed prices today",
    titleIn: "Lord of the Rings MTG sealed prices in {in}",
    description: "What The Lord of the Rings: Tales of Middle-earth sealed product costs today: boxes, Commander decks, Scene Boxes and bundles still in stock, cheapest first.",
    kicker: "Lord of the Rings",
    published: D5,
    updated: D5,
    regions: "all",
    topic: { types: ["collector-booster-box", "set-booster-box", "draft-booster-box", "commander-deck"] },
    ebay: { heading: "Lord of the Rings sealed on eBay", query: "MTG Lord of the Rings Tales of Middle-earth sealed" },
  },
  {
    slug: "avatar-last-airbender-mtg-sealed-prices",
    title: "Avatar: The Last Airbender MTG sealed prices",
    titleIn: "Avatar MTG sealed prices in {in}",
    description: "What Magic's Avatar: The Last Airbender sealed product costs today: Play and Collector Booster boxes, bundles, Scene Boxes and the Starter Kit, cheapest first.",
    kicker: "Avatar",
    published: D5,
    updated: D5,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "scene-box"] },
    ebay: { heading: "Avatar MTG sealed on eBay", query: "MTG Avatar The Last Airbender sealed" },
  },
  {
    slug: "star-trek-mtg-which-product-to-buy",
    title: "Star Trek MTG: which product should you buy?",
    titleIn: "Star Trek MTG: which product to buy in {in}",
    description: "Play Booster box, Collector Booster box, Bundle or a Commander deck? What each Star Trek product is for, with today's cheapest store price for each.",
    kicker: "Star Trek",
    published: D6,
    updated: D6,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Star Trek MTG sealed on eBay", query: "MTG Star Trek sealed" },
  },
  {
    slug: "edge-of-eternities-mtg-which-product-to-buy",
    title: "Edge of Eternities MTG: which product should you buy?",
    titleIn: "Edge of Eternities MTG: which product to buy in {in}",
    description: "Play Booster box, Collector Booster box, Bundle or a Commander deck? What each Edge of Eternities product is for, with today's cheapest store price.",
    kicker: "Edge of Eternities",
    published: D13,
    updated: D13,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Edge of Eternities sealed on eBay", query: "MTG Edge of Eternities sealed" },
  },
  {
    slug: "guilds-of-ravnica-mtg-sealed-prices",
    title: "Guilds of Ravnica booster box price: where it is still in stock",
    titleIn: "Guilds of Ravnica booster box price in {in}",
    description: "Guilds of Ravnica is out of print. Which stores still have the Draft Booster box and bundle today, what each asks, and what to check before paying.",
    kicker: "Guilds of Ravnica",
    published: D13,
    updated: D13,
    regions: "all",
    topic: { types: ["draft-booster-box", "bundle"] },
    ebay: { heading: "Guilds of Ravnica sealed on eBay", query: "MTG Guilds of Ravnica booster box" },
  },
  {
    slug: "marvel-super-heroes-mtg-which-product-to-buy",
    title: "Marvel Super Heroes MTG: which product should you buy?",
    titleIn: "Marvel Super Heroes MTG: which product to buy in {in}",
    description: "Play Booster box, Collector Booster box, Bundle or something else? What each Marvel Super Heroes product is for, with today's cheapest store price for each.",
    kicker: "Marvel Super Heroes",
    published: D9,
    updated: D9,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Marvel Super Heroes MTG on eBay", query: "MTG Marvel Super Heroes sealed" },
  },
  {
    slug: "the-hobbit-mtg-which-product-to-buy",
    title: "The Hobbit MTG: which product should you buy?",
    titleIn: "The Hobbit MTG: which product to buy in {in}",
    description: "Play Booster box, Collector Booster box, Bundle or something else? What each The Hobbit product is for, with today's cheapest store price for each.",
    kicker: "The Hobbit",
    published: D9,
    updated: D9,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "The Hobbit MTG sealed on eBay", query: "MTG The Hobbit sealed" },
  },
  {
    slug: "teenage-mutant-ninja-turtles-mtg-which-product-to-buy",
    title: "TMNT MTG: which product should you buy?",
    titleIn: "TMNT MTG: which product to buy in {in}",
    description: "Play Booster box, Collector Booster box, Bundle or something else? What each TMNT product is for, with today's cheapest store price for each.",
    kicker: "TMNT",
    published: D9,
    updated: D9,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "TMNT MTG sealed on eBay", query: "MTG TMNT sealed" },
  },
  {
    slug: "spider-man-mtg-which-product-to-buy",
    title: "Spider-Man MTG: which product should you buy?",
    titleIn: "Spider-Man MTG: which product to buy in {in}",
    description: "Play Booster box, Collector Booster box, Bundle or something else? What each Spider-Man product is for, with today's cheapest store price for each.",
    kicker: "Spider-Man",
    published: D9,
    updated: D9,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Spider-Man MTG sealed on eBay", query: "MTG Spider-Man sealed" },
  },
  {
    slug: "reality-fracture-mtg-which-product-to-buy",
    title: "Reality Fracture MTG: which product should you buy?",
    titleIn: "Reality Fracture MTG: which product to buy in {in}",
    description: "Reality Fracture: Play Booster box, Collector Booster box, Bundle or Commander deck? What each is for, with today's cheapest store price for each.",
    kicker: "Reality Fracture",
    published: D12,
    updated: D12,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Reality Fracture sealed on eBay", query: "MTG Reality Fracture sealed" },
  },
  {
    slug: "secrets-of-strixhaven-mtg-which-product-to-buy",
    title: "Secrets of Strixhaven MTG: which product should you buy?",
    titleIn: "Strixhaven MTG: which product to buy in {in}",
    description: "Secrets of Strixhaven: Play Booster box, Collector Booster box, Bundle or Commander deck? What each is for, with today's cheapest store price for each.",
    kicker: "Strixhaven",
    published: D12,
    updated: D12,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Strixhaven sealed on eBay", query: "MTG Secrets of Strixhaven sealed" },
  },
  {
    slug: "lorwyn-eclipsed-mtg-which-product-to-buy",
    title: "Lorwyn Eclipsed MTG: which product should you buy?",
    titleIn: "Lorwyn Eclipsed MTG: which product to buy in {in}",
    description: "Lorwyn Eclipsed: Play Booster box, Collector Booster box, Bundle or Commander deck? What each is for, with today's cheapest store price for each.",
    kicker: "Lorwyn Eclipsed",
    published: D12,
    updated: D12,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Lorwyn Eclipsed sealed on eBay", query: "MTG Lorwyn Eclipsed sealed" },
  },
  {
    slug: "aetherdrift-mtg-which-product-to-buy",
    title: "Aetherdrift MTG: which product should you buy?",
    titleIn: "Aetherdrift MTG: which product to buy in {in}",
    description: "Aetherdrift: Play Booster box, Collector Booster box, Bundle or Commander deck? What each is for, with today's cheapest store price for each.",
    kicker: "Aetherdrift",
    published: D12,
    updated: D12,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Aetherdrift sealed on eBay", query: "MTG Aetherdrift sealed" },
  },
  {
    slug: "nauctis-mtg-which-product-to-buy",
    title: "Nauctis: The Sunken Realm, which product to buy?",
    titleIn: "Nauctis MTG: which product to buy in {in}",
    description: "Nauctis: The Sunken Realm pre-orders: Play Booster box, Collector box, Bundle, or a regular or Premium Commander deck? Today's cheapest store price for each.",
    kicker: "Nauctis",
    published: D6,
    updated: "2026-12-28",
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Nauctis MTG sealed on eBay", query: "MTG Nauctis sealed" },
  },
  {
    slug: "nauctis-card-gallery",
    title: "Nauctis card gallery: all MTG spoilers and leaks",
    description: "Every Nauctis: The Sunken Realm card shown so far, full size and searchable, with the leaked names, the preview dates and today's box prices.",
    kicker: "Nauctis",
    published: "2026-12-30",
    updated: "2026-12-30",
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Nauctis MTG sealed on eBay", query: "MTG Nauctis sealed" },
  },
  {
    slug: "nauctis-mechanics-explained",
    title: "Nauctis mechanics explained: Dive, schooling and flow",
    description: "What every Nauctis: The Sunken Realm mechanic does in plain words: Dive, schooling, flow, Reefs, descend, sea monsters and Blood tokens.",
    kicker: "Nauctis",
    published: "2027-01-01",
    updated: "2027-01-01",
    regions: "all",
    topic: { types: ["play-booster-box"] },
    ebay: { heading: "Nauctis booster boxes on eBay", query: "MTG Nauctis booster box" },
  },
  {
    slug: "nauctis-commander-decks",
    title: "Nauctis Commander decks: all 4 precons compared",
    description: "The four Nauctis Commander decks side by side: colors, how each plays, the reported commanders, Premium Edition and today's prices.",
    kicker: "Nauctis",
    published: "2027-01-01",
    updated: "2027-01-01",
    regions: "all",
    topic: { types: ["commander-deck"] },
    ebay: { heading: "Nauctis Commander decks on eBay", query: "MTG Nauctis Commander deck" },
  },
  {
    slug: "marvel-darkhold-destiny-mtg-which-product-to-buy",
    title: "Marvel Darkhold Destiny MTG: which product to buy?",
    titleIn: "Darkhold Destiny MTG: which product to buy in {in}",
    description: "Marvel: Darkhold Destiny pre-orders: Play or Collector Booster box, Bundle, Commander deck or Scene Box? What each is for, with today's cheapest price.",
    kicker: "Marvel",
    published: D6,
    updated: D6,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "commander-deck"] },
    ebay: { heading: "Darkhold Destiny sealed on eBay", query: "MTG Marvel Darkhold Destiny sealed" },
  },
  {
    slug: "how-to-identify-rare-magic-cards",
    title: "How to identify rare Magic: The Gathering cards",
    description: "Set symbol colours, the collector line and the printing: how to tell a rare or mythic Magic card, with what each rarity sells for today.",
    kicker: "Card basics",
    published: "2026-11-20",
    updated: "2026-11-20",
    regions: "all",
    topic: {},
    ebay: { heading: "Rare Magic cards on eBay", query: "MTG mythic rare card" },
  },
  {
    slug: "how-to-spot-fake-magic-cards",
    title: "How to spot fake Magic cards: 6 checks",
    description: "Green dot, black ink, foil stamp and card stock: how to check a Magic card with a cheap loupe, and the tests that ruin real cards.",
    kicker: "Card basics",
    published: "2027-01-02",
    updated: "2027-01-02",
    regions: "all",
    topic: {},
    ebay: { heading: "Magic cards on eBay", query: "MTG card near mint" },
  },
  {
    slug: "magic-card-condition-guide",
    title: "Magic card condition guide: NM, LP, MP, HP",
    description: "What Near Mint to Damaged looks like on a Magic card, how TCGplayer, Cardmarket and eBay grades line up, and which one to buy.",
    kicker: "Card basics",
    published: "2027-01-02",
    updated: "2027-01-02",
    regions: "all",
    topic: {},
    ebay: { heading: "Near Mint Magic cards on eBay", query: "MTG near mint card" },
  },
  {
    slug: "what-a-complete-magic-set-costs",
    title: "What a complete Magic set costs, every set ranked",
    description: "One of every card in each main Magic set since 2023, added up at today’s prices, and how few cards carry the cost.",
    kicker: "Card basics",
    published: "2027-01-02",
    updated: "2027-01-02",
    regions: "all",
    topic: {},
    ebay: { heading: "Complete Magic sets on eBay", query: "MTG complete set" },
  },
  {
    slug: "magic-sealed-prices-december-2026",
    title: "Magic box prices in December 2026: what moved",
    description: "Our own price record, 2 December to 2 January: 15 of 22 Play Booster boxes rose in US shops, and Collector Booster boxes went nowhere.",
    kicker: "Price record",
    published: "2027-01-02",
    updated: "2027-01-02",
    regions: ["us"],
    topic: {},
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG play booster box" },
  },
  {
    slug: "foundations-mtg-sealed-prices",
    title: "MTG Foundations price list: sealed prices today",
    titleIn: "MTG Foundations sealed prices in {in}",
    description: "What Magic: The Gathering Foundations sealed product costs today: Play and Collector Booster boxes, Bundles, Starter Kits and more, cheapest first.",
    kicker: "Foundations",
    published: D8,
    updated: D8,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle", "starter"] },
    ebay: { heading: "Foundations sealed on eBay", query: "MTG Foundations sealed" },
  },
  {
    slug: "magic-the-gathering-set-timeline",
    title: "Magic: The Gathering set timeline: every set in order",
    description: "Every Magic: The Gathering set with sealed product since 2018, in release order by year, with its booster lines and what stores have open today.",
    kicker: "Every set",
    published: D8,
    updated: D8,
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "magic-2026-sets-ranked-by-box-price",
    title: "Every 2026 Magic set, ranked by box price",
    description: "The seven Magic: The Gathering sets of 2026 by what a sealed booster box costs today, what moved since Halloween, and the 2027 release dates so far.",
    kicker: "2026 in review",
    published: "2026-12-29",
    updated: "2026-12-29",
    regions: ["us"],
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "2026 Magic booster boxes on eBay", query: "MTG play booster box 2026" },
  },
  {
    slug: "mtg-standard-rotation-2027",
    title: "MTG Standard rotation 2027: sets leaving, box prices",
    description: "Standard rotates on 29 January 2027, and seven Magic sets leave. Which ones, the dates from Wizards, and today's cheapest box of each.",
    kicker: "Standard rotation",
    published: "2026-12-27",
    updated: "2027-01-01",
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: SEALED_EBAY,
  },
  {
    slug: "best-magic-sets-to-buy",
    title: "Best Magic Sets to Buy Right Now, Compared",
    description: "The best Magic set to play at a store, for a franchise and for the cheapest box, with every recent set's box prices and dearest card side by side.",
    kicker: "Which set",
    published: D8,
    updated: "2027-01-01",
    regions: "all",
    topic: { types: ["play-booster-box", "collector-booster-box", "bundle"] },
    ebay: { heading: "Magic booster boxes on eBay", query: "MTG booster box" },
  },
];

/** Upcoming sets' buying guides by set code (MTG-2, 2026-11-10): the pre-order page and the region homes link them. */
export const SET_BUYING_GUIDES: Readonly<Record<string, GuideSlug>> = {
  trk: "star-trek-mtg-which-product-to-buy",
  nau: "nauctis-mtg-which-product-to-buy",
  mdd: "marvel-darkhold-destiny-mtg-which-product-to-buy",
};

/** Upcoming sets with a card gallery guide (lib/launch-cards.ts), by set code: linked from the pre-order page. */
export const SET_GALLERIES: Readonly<Record<string, GuideSlug>> = { nau: "nauctis-card-gallery" };

/** The other reveal-season guides of an upcoming set (its decks, its mechanics), by set code: linked from the pre-order page. */
export const SET_REVEAL_GUIDES: Readonly<Record<string, readonly { slug: GuideSlug; label: string }[]>> = {
  nau: [
    { slug: "nauctis-commander-decks", label: "The four Nauctis Commander decks compared" },
    { slug: "nauctis-mechanics-explained", label: "Nauctis mechanics explained" },
  ],
};

export const GUIDE_BY_SLUG: ReadonlyMap<string, Guide> = new Map(GUIDES.map((g) => [g.slug, g]));

/** The regions a guide is offered in, in REGION_LIST order (hreflang, the sitemap, the index pages). */
export function guideRegions(g: Guide): Region[] {
  return REGION_LIST.map((r) => r.region).filter((r) => g.regions === "all" || g.regions.includes(r));
}

/**
 * Regional copies of a guide kept live for visitors but `noindex`, out of the sitemap and out of hreflang (Job D, the page scorecard
 * of 2026-11-23: 28 days of Search Console to 20 Nov). Each copy here ranked past Google's page 3 (position 32 to 46), had no clicks
 * and no visits, while the US copy of the same text is the one that can rank: seven near-identical copies split the signal. The
 * region's guide index still lists them and they keep their own canonical. Take a copy off this list once its region has outside
 * links or the US copy ranks on page 1. NZ, SG and EU guides are already noindex (lib/index-tiers.ts INDEXED_DETAIL_REGIONS).
 */
export const GUIDE_NOINDEX_IN: Readonly<Partial<Record<GuideSlug, readonly Region[]>>> = {
  "mtg-booster-box-prices": ["uk"],
  "mtg-bundle-prices": ["uk"],
};

/**
 * ONE COPY OF A GUIDE FOR SEARCH (2026-12-25, DECISIONS.md "One page per guide"). Seven countries carry the same words, and Google showed
 * one or two copies of each, picked at random: ten guides had only their British copy in Google while most searchers are American. So a
 * guide has one home copy; the others stay live for visitors and name it as their canonical, which adds their links to it instead of
 * splitting them. A guide whose title names the country (`titleIn`) or that ranks the country's own prices (`ranked`) is a different
 * page in each country and has no home copy.
 *
 * The home is the US copy, except here: the British copy is the one Google ranks on page 1 or 2 (Search Console, the 28 days to 24 Dec).
 */
export const GUIDE_HOME: Readonly<Partial<Record<GuideSlug, Region>>> = {
  "commander-precon-price-guide": "uk",
  "how-to-avoid-resealed-magic-products": "uk",
  "play-booster-vs-collector-booster-vs-bundle": "uk",
};

/** The one region whose copy search engines are asked to show, or null when each country's copy is a page of its own. */
export function guideHome(g: Guide): Region | null {
  const regions = guideRegions(g);
  if (g.ranked || g.titleIn || regions.length < 2) return null;
  const home = GUIDE_HOME[g.slug] ?? X_DEFAULT_REGION;
  return regions.includes(home) ? home : regions[0];
}

/** False for a copy on GUIDE_NOINDEX_IN, or one that names another copy as its canonical. Callers also need the region detail-indexed. */
export function guideCopyIndexable(g: Guide, region: Region): boolean {
  const home = guideHome(g);
  return home ? home === region : !(GUIDE_NOINDEX_IN[g.slug] ?? []).includes(region);
}

/** The guides offered in a region, in registry order. */
export function guidesFor(region: Region): Guide[] {
  return GUIDES.filter((g) => guideRegions(g).includes(region));
}

/** The guides offered in a region, newest first (by `published`; a later registry entry first on the same day). */
export function latestGuides(region: Region): Guide[] {
  const list = guidesFor(region);
  const at = new Map(list.map((g, i) => [g.slug, i]));
  return [...list].sort((a, b) => b.published.localeCompare(a.published) || at.get(b.slug)! - at.get(a.slug)!);
}

/** The guide at /<region>/guides/<slug>, or null: an unknown slug, or a guide not offered in that region. */
export function guideFor(slug: string, region: Region): Guide | null {
  const g = GUIDE_BY_SLUG.get(slug);
  return g && guideRegions(g).includes(region) ? g : null;
}

/** The <title>: the template adds " | MTG Compare" (13 characters) when the whole still fits in 60; otherwise the title alone. */
export function guideMetaTitle(title: string): string | { absolute: string } {
  return title.length + " | MTG Compare".length <= 60 ? title : { absolute: title };
}

/** A guide's title in one region's copy: `titleIn` with the region's "in" name, else `title`. */
export function guideTitleIn(g: Pick<Guide, "title" | "titleIn">, r: { inName: string }): string {
  return g.titleIn ? g.titleIn.replace("{in}", r.inName) : g.title;
}

/** "December 2026": the month a day falls in, in UTC. */
const monthOf = (iso: string, month: "long" | "short" = "long"): string => new Date(iso).toLocaleDateString("en-US", { month, year: "numeric", timeZone: "UTC" });

/**
 * A guide's <title> in one country. A ranked guide's carries the country and the month its prices were read: "Best MTG Booster Boxes to
 * Buy Right Now (December 2026)", "… to Buy in the UK (December 2026)". People and assistants look for this year's list, and this one is
 * redone at every read, so the month is the data's, never the clock's, and never in the address. It is that page's h1 and headline too;
 * everywhere else (cards, breadcrumb, links) a guide keeps its plain title.
 */
export function guidePageTitle(g: Pick<Guide, "title" | "titleIn" | "ranked">, r: Pick<RegionInfo, "region" | "name" | "inName" | "short" | "adjective">, checked: string | null): string {
  const title = guideTitleIn(g, r);
  if (!g.ranked || !checked) return regionalTitle(title, r);
  const here = r.region === "us" ? title : title.replace(/ Right Now$/, ` in ${r.inName}`);
  const whole = `${here} (${monthOf(checked)})`;
  return whole.length <= 65 ? whole : `${here} (${monthOf(checked, "short")})`;
}

/** The ranked guide about a product type in a region, or null: the type's own page links it. */
export const rankedGuideFor = (type: string, region: Region): Guide | null => guidesFor(region).find((g) => g.ranked && g.topic.types?.includes(type)) ?? null;
