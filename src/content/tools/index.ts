// The tools (ported from DexCompare 2026-10-23; only the two that fit sealed Magic: no grading, trade or deck tools): small calculators and checkers at /<region>/tools/<slug>, each a standalone page with its own copy and FAQ, so a search for
// "mtg booster box price checker" lands on a page that answers it. The registry is pure (no database, no React): the sitemap, the
// footer and the tests read it as it stands. The pages are src/app/[region]/tools; each tool's interactive part is a client component
// (src/components/tools/), so the page's copy, FAQ and links are in the server HTML a crawler reads.
//
// The writing rules are the guides' (src/content/guides/index.ts): nothing may match BANNED_COPY, no pull rates, no claims about
// what a card or product will be worth, and every fee figure comes from lib/fees.ts with the day it was checked.
import type { Region } from "../../lib/regions";
import { REGION_LIST } from "../../lib/regions";

export type ToolSlug = "is-this-a-good-price" | "value-checker" | "selling-fee-calculator" | "deck-price-checker" | "commander-deck-value";

export interface ToolFaq {
  q: string;
  a: string;
}

export interface Tool {
  slug: ToolSlug;
  /** The H1 and the <title> (with " | MTG Compare" where it fits in 65 characters). */
  title: string;
  /** Meta description and the index card's text: at most 160 characters. */
  description: string;
  /** The index card's eyebrow. */
  kicker: string;
  /** The answer in a sentence, under the H1. */
  lede: string;
  /** What the tool does and how to read it: the page's running copy, a paragraph each. */
  about: readonly string[];
  /** How to use it, step by step. */
  steps: readonly string[];
  faq: readonly ToolFaq[];
  /** The guides it pairs with (guide slugs; the page links the ones offered in the region). */
  guides: readonly string[];
  /** Editorial date (YYYY-MM-DD). */
  updated: string;
}

export const TOOLS: readonly Tool[] = [
  {
    slug: "deck-price-checker",
    title: "MTG deck price checker",
    description: "Paste a Magic decklist and see what the whole deck costs with the cheapest printing of every card, plus the cards that cost the most.",
    kicker: "Deck prices",
    lede: "Paste a decklist from Moxfield, Archidekt, Arena or MTGO. You get the cheapest printing of every card, the deck’s total and the cards that cost the most.",
    about: [
      "Most Magic cards have been printed many times, and the copies can differ by several dollars while playing exactly the same. The checker looks up every printing of each card on your list and prices the cheapest one, so the total is what the deck costs to play, not what its fanciest copies cost.",
      "If your list names its printings, as exports with a set code and number do, switch to “The versions on my list” to see what those exact cards sell for. The gap between the two totals is what the special versions add.",
      "Prices are TCGplayer’s market price in US dollars: what copies sold for recently, read once a day. Postage is not included, and a deck bought from many sellers can cost several parcels. Gold-bordered, oversized, playtest and foreign printings are left out, because they are not what most people want in an English deck.",
    ],
    steps: [
      "Copy your decklist as text. In Moxfield, Archidekt and Arena that is the export button.",
      "Paste it into the box and press Price this deck.",
      "Look at the dearest cards first: swapping one or two often saves the most.",
      "Open the whole list on TCGplayer, or press a card to see all its printings.",
    ],
    faq: [
      { q: "Which decklist formats work?", a: "One card a line, with or without a number: “1 Sol Ring”, “4x Lightning Bolt” or “1 Sol Ring (C21) 263”. Exports from Moxfield, Archidekt, Arena and MTGO all work. Maybeboards and tokens are skipped; the sideboard is counted." },
      { q: "Why is a card marked as not found?", a: "The name has to match the printed English name. A spelling slip or a nickname won’t match, and the checker says so instead of guessing at another card." },
      { q: "Is the sideboard part of the total?", a: "Yes. Every card in the main deck, sideboard and command zone counts. Delete lines from the box to leave them out." },
      { q: "Do you keep my decklist?", a: "No. The list is priced and forgotten. Your own browser remembers the last one so you can come back to it." },
    ],
    guides: ["commander-precon-price-guide", "where-to-buy-magic-sealed-online"],
    updated: "2027-01-01",
  },
  {
    slug: "commander-deck-value",
    title: "Commander precon value: the cards inside vs the price",
    description: "Every Magic Commander precon ranked by what the cards inside sell for against the sealed deck's US price, with each deck's most valuable card.",
    kicker: "Commander decks",
    lede: "What the 100 cards in each Commander precon sell for one by one, beside the cheapest US price for the sealed deck. Cards under US$1 count as nothing.",
    about: [
      "A Commander precon is a fixed list of 100 cards, so unlike a booster box there is no luck in it: you can add up what is inside before you buy. We take each deck’s published list, price the exact printing and finish that comes in the box, and compare the total with what US stores ask for the sealed deck today.",
      "Over 100% means the cards sell for more than the sealed deck costs. That makes the deck a cheap way to get cards you already want. It is not the same as profit: selling 100 cards one at a time takes fees, postage and weeks, and prices often fall once many people open the same deck.",
      "Card prices are TCGplayer’s market price, what copies sold for recently. The cards worth less than US$1 are left out of the total because they rarely sell alone. A deck is missing when its list has not been published yet or when too many of its cards have no recent sale.",
    ],
    steps: [
      "Search a deck or a set, or sort by the value of the cards.",
      "Compare the cards’ value with the sealed price beside it.",
      "Open the deck to see its ten most valuable cards and every store’s price.",
    ],
    faq: [
      { q: "Is it cheaper to buy the precon or the single cards?", a: "If you want most of the deck, the precon wins whenever it shows over 100%. If you want three or four cards from it, add those up first: buying them alone is often cheaper." },
      { q: "Where do the decklists come from?", a: "From MTGJSON, a free public record of every Magic product. Each card is matched by its TCGplayer number, so the price is for the same printing and finish that comes in the box." },
      { q: "Why are cards under US$1 left out?", a: "Most of a precon is basic lands and common cards that cost more to post than they sell for. Counting them would make every deck look better than it is." },
      { q: "How often does this change?", a: "Card prices are read once a day, and sealed prices several times a day. New decks are added once their lists are published." },
    ],
    guides: ["commander-precon-price-guide", "where-to-buy-magic-sealed-online"],
    updated: "2027-01-01",
  },
  {
    slug: "is-this-a-good-price",
    title: "Is this a good price? MTG sealed link checker",
    description: "Paste a store's link to a Magic booster box, bundle or Commander deck and see if it's a good price against every store we compare.",
    kicker: "Price check",
    lede: "Paste the link to a sealed Magic product at any store and see how its price compares with the cheapest and the typical in-stock price today.",
    about: [
      "Found a booster box at a store and not sure the price is right? Paste the link to its product page. If it is one of the independent stores MTG Compare reads, the checker finds that listing in our own records, reads the price we last saw there, and puts it beside the cheapest and the median in-stock price at every other store in the same region.",
      "The answer is one line: the cheapest we found, a fair price under what most stores ask, a typical price, or one you can beat, with how much less the cheapest store asks. Prices change, so the price we saw is filled in for you and you can type the one the page shows now.",
      "A link from eBay, Amazon, a marketplace or a store we don't read yet still works: the checker reads the product's name from the link, shows the matching products, and you type the price you see. We never open the page you paste; we only compare it with listings we already read.",
    ],
    steps: [
      "Copy the address of the store's product page (in a phone browser: Share, then Copy).",
      "Paste it into the box. The checker looks it up straight away.",
      "Read the verdict and the cheapest and median in-stock prices beside it.",
      "If the page shows a different price now, type it to check again.",
    ],
    faq: [
      { q: "Which links does it work with?", a: "Product pages at any independent store MTG Compare reads in your region, and in other regions too (it compares with that store's own region). For eBay, Amazon and stores we don't read, it finds the product from the link's words and you type the price." },
      { q: "Do you open the page I paste?", a: "No. The checker only reads the store's address and the product's part of the link, then looks it up in the listings we already read from that store, about every six hours." },
      { q: "Why is the store's price different from the page?", a: "We read each store about every six hours, so a price can change in between. Type the price the page shows now and the verdict updates." },
      { q: "What counts as a good price?", a: "The cheapest in-stock price at the stores we compare, or within 1% of it. Under the median (the middle in-stock store price) is fair; about the median is typical; above it, you can usually pay less elsewhere." },
      { q: "Does it include shipping?", a: "No. Every price is the store's own listed price before shipping, the same way the rest of MTG Compare compares them. Check postage at checkout." },
    ],
    guides: ["where-to-buy-magic-sealed-online", "how-to-avoid-resealed-magic-products"],
    updated: "2026-11-08",
  },
  {
    slug: "value-checker",
    title: "MTG sealed value checker",
    description: "Check what a Magic booster box, Collector box, bundle or Commander deck costs at stores today: the cheapest in-stock price, the median, per pack.",
    kicker: "Value checker",
    lede: "Search any Magic: The Gathering sealed product to see what independent stores charge for it today, and how a price you were quoted compares.",
    about: [
      "The value checker reads the same data as the rest of MTG Compare: every independent store we track in your region, read about every six hours, with each store's own listed price and whether it has the product in stock. Search a Play Booster box, Collector Booster box, bundle or Commander deck, and it shows the cheapest in-stock price, the median of the stores that have it in stock, how many stores have it, and, where the pack count is certain, what a single booster works out to inside it.",
      "Type a price into the box under the result and the checker tells you where that price sits: under the cheapest store, between the cheapest and the median, or above what most stores ask. That makes it useful when a local game store quotes a price, a friend offers you a box, or a marketplace listing looks cheap: you can see in a few seconds what the same product costs from a store right now.",
      "Sealed product only. For single cards, use the deck price checker. The checker never guesses what a product will be worth later: it reports what stores ask today, and says when they were last checked.",
    ],
    steps: [
      "Pick your region at the top of the site: prices are in its currency.",
      "Search the product by set and type, such as “Foundations Play Booster Box”.",
      "Read the cheapest in-stock price, the median and, where it is known, the price per pack.",
      "Optional: type the price you were offered to see how it compares.",
    ],
    faq: [
      { q: "Where do the prices come from?", a: "From the independent online stores MTG Compare reads in your region, about every six hours. Each price is the store's own listed price, excluding shipping, and the result says when the stores were last checked." },
      { q: "What does the median mean here?", a: "The middle price of the stores that have the product in stock today. Half of those stores ask less and half ask more. It needs at least two stores in stock; with fewer, the checker shows the cheapest price alone." },
      { q: "Can it value a single card?", a: "No. MTG Compare compares sealed product: booster boxes, Collector boxes, bundles, Commander decks and other sealed Magic. For single cards, paste their names into the deck price checker." },
      { q: "Does a price under the median mean it is a good buy?", a: "It means it is cheaper than most stores ask today. Check the seller, the shipping cost and the shrink-wrap before you pay, especially when a price is far below every store's." },
      { q: "Why is a product missing?", a: "The checker lists products that at least one store in your region has in stock or that two or more stores list. A product no store we track sells in your region won't appear." },
    ],
    guides: ["play-booster-vs-collector-booster-vs-bundle", "is-a-collector-booster-box-worth-it", "how-to-avoid-resealed-magic-products"],
    updated: "2026-10-23",
  },
  {
    slug: "selling-fee-calculator",
    title: "MTG selling fee calculator for eBay",
    description: "Work out eBay's fees on a Magic: The Gathering card or sealed product sale, and what you keep after postage, with eBay's published rates or your own.",
    kicker: "Selling fees",
    lede: "Enter the sale price and postage to see eBay's final value fee, the per-order fee, and what the sale leaves you after your own costs.",
    about: [
      "eBay takes a final value fee on the whole amount the buyer pays, postage included, plus a small fee per order. The calculator applies eBay's published rates (in Australia, and in the US for the Collectible Card Games category Magic sells in) to your sale, then subtracts what you paid for postage and for the item, so you see the money that is actually left.",
      "Rates depend on the seller. In Australia, eBay lets Australia-based sellers with up to A$25,000 in sales a year sell for free, and Pro plans pay by tier; in the US, card games pay a different rate with a Basic Store or higher. Pick the preset that matches you, or choose Custom and type the rate from your Seller Hub. Every preset says the day we checked eBay's page and links to it. Elsewhere, Custom is the only choice: we print no rate we have not read.",
      "Selling a sealed box? The value checker shows what stores charge for the same product today, which is the price most buyers will compare yours with.",
    ],
    steps: [
      "Choose the preset that matches how you sell, or Custom.",
      "Enter the item price and the postage you charge the buyer.",
      "Enter what the postage costs you and what you paid for the item.",
      "Read the fees, what eBay pays you and what you keep.",
    ],
    faq: [
      { q: "Does eBay charge its fee on postage?", a: "Yes. eBay's final value fee is a percentage of the total the buyer pays, which includes the postage you charge (and, in the US, sales tax). The calculator includes postage for that reason." },
      { q: "Do private sellers in Australia pay eBay fees?", a: "eBay's Australian fee page says Australia-based sellers with up to A$25,000 in sales over the past 12 months can sell for free. Above that, or on a Pro plan, fees apply. Check your own rate in Seller Hub." },
      { q: "Why does my fee differ from the calculator's?", a: "Your plan, store subscription, category, promotions and any optional listing upgrades all change it. Use Custom with the rate your Seller Hub shows to match your account exactly." },
      { q: "When were these rates checked?", a: "Each preset shows the date we read eBay's fee page and links to it. eBay changes its fees from time to time, so confirm before you price a big sale." },
    ],
    guides: ["where-to-buy-magic-sealed-online", "how-to-avoid-resealed-magic-products"],
    updated: "2026-10-23",
  },
];

export const TOOL_BY_SLUG: ReadonlyMap<string, Tool> = new Map(TOOLS.map((t) => [t.slug, t]));

/** Every tool is offered in every region (each page reads its region's currency, prices and eBay site). */
export function toolRegions(_t: Tool): Region[] {
  return REGION_LIST.map((r) => r.region);
}

export const toolHref = (region: Region, slug: ToolSlug) => `/${region}/tools/${slug}`;

/** The <title>: " | MTG Compare" when it still fits in 65 characters. */
export function toolMetaTitle(title: string): string | { absolute: string } {
  return title.length + " | MTG Compare".length <= 65 ? title : { absolute: title };
}
