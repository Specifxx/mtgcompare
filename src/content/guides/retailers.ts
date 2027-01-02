// The chain-store guides' facts (owner, 2027-01-02: "we don't have the retailer guides ... mainly for the UK, and mainly for the US"). Plain
// strings: **bold**, [3] a source, [label](/path) a page of ours in the reader's region. RULE: a line goes in only with the page it was read
// on; what another game's cards do at a store (Pokemon's queues and limits) is never said of Magic. No price of ours here: those are live.
export const READ = "2027-01-02";

export interface Source { name: string; what: string; url: string; official?: true }
export interface RetailerFacts {
  /** The chains, as a sentence names them. */
  name: string;
  lead: string;
  then: string;
  glance: readonly { k: string; v: string }[];
  plan: readonly string[];
  sections: readonly { id: string; title: string; body: readonly string[] }[];
  ready: readonly string[];
  sources: readonly Source[];
}

const US: RetailerFacts = {
  name: "Target, Walmart, Best Buy and GameStop",
  lead: "Best Buy, GameStop, Walmart and Target all sell Magic cards.",
  then: "Wizards itself names Best Buy, GameStop, Walmart and Amazon as places to buy its sets. Best Buy and GameStop hold the widest Magic range.",
  glance: [
    { k: "Best Buy", v: "The most Magic products: 48 of 68 tracked were in stock on 31 December [2]" },
    { k: "GameStop", v: "39 of 44 in stock, but trading cards can’t be returned [2] [6]" },
    { k: "Walmart", v: "37 of 53 in stock, with a limit of five packs or boxes a visit [2] [5]" },
    { k: "Target", v: "28 of 38 in stock; scarce products can go to a drawing [2] [4]" },
  ],
  plan: [
    "**Decide what you want first.** The chains carry packs, Bundles and Commander decks. For a full booster box, look at the card stores in the table above too.",
    "**Read “Sold by” on the product page.** Target and Walmart also list other sellers, who set their own price and returns.",
    "**Compare the price before you order.** A chain’s price isn’t always the list price. Here are [the US list prices](/guides/magic-msrp).",
    "**Check the returns rule at GameStop.** Trading cards, and products that contain them, can’t go back, online or in store [6].",
    "**On release day, ring the store.** Shelf stock is its own, and the website often shows only what ships.",
  ],
  sections: [
    {
      id: "best-buy",
      title: "Magic cards at Best Buy",
      body: [
        "Best Buy had more Magic products in stock than the other chains when we read a stock tracker’s page of 31 December 2026: 48 of the 68 it follows [2].",
        "Scarce boxes are another matter. The Hobbit Collector Booster Box was listed at $449.99, sold by Best Buy, and marked sold out [7]. Buyers wrote on that page that it went from “coming soon” to sold out without ever opening for them [7].",
      ],
    },
    {
      id: "gamestop",
      title: "Magic cards at GameStop",
      body: [
        "GameStop is one of the stores Wizards links from its own set pages [1], and 39 of the 44 Magic products tracked there were in stock on 31 December [2].",
        "Its help page lists “trading cards and products containing trading cards” among the things it won’t take back [6]. Look a box over at the counter, and take photos before you open a parcel.",
      ],
    },
    {
      id: "walmart",
      title: "Magic cards at Walmart",
      body: [
        "Walmart has limited customers to five packs or boxes of trading cards a visit, in stores and online, since 5 November 2025 [5]. The notice was about trading cards in general, so expect it to cover Magic.",
        "Walmart’s site also carries other sellers’ listings. Check the seller’s name before you judge a price, because an older box there is often a reseller’s.",
      ],
    },
    {
      id: "target",
      title: "Magic cards at Target",
      body: [
        "Target has a Magic page with Bundles, Commander decks, Beginner Boxes and single Collector Boosters [3].",
        "For products in high demand Target runs drawings: you sign in and enter once, free, and a winner has 24 hours to buy, by shipping only [4]. We found no record of one for Magic, so for most sets you can simply order.",
      ],
    },
    {
      id: "costco-and-amazon",
      title: "Costco and Amazon",
      body: [
        "The tracker followed two Magic kits at Costco, and both were sold out on 31 December [2]. It’s worth a look if you’re a member, but don’t plan on it.",
        "Amazon is on Wizards’ list [1]. Many sellers share one product page there, so check that the box ships from and is sold by Amazon, or that you know the seller. If a box does arrive looking wrong, [this is how to spot a resealed one](/guides/how-to-avoid-resealed-magic-products).",
      ],
    },
  ],
  ready: [
    "You know the list price, and today’s price at other stores.",
    "The page says who the seller is.",
    "You know whether it can be returned.",
    "You have checked the set and the kind of pack: a Play Booster and a Collector Booster look alike in a thumbnail.",
  ],
  sources: [
    { name: "Wizards of the Coast", what: "Marvel Super Heroes: “Select a retailer”", url: "https://magic.wizards.com/en/products/marvel/marvel-super-heroes", official: true },
    { name: "Restock Buddy", what: "Magic products in stock by store, 31 December 2026", url: "https://restockbuddy.app/collections/magic-the-gathering" },
    { name: "Target", what: "Its Magic: The Gathering page", url: "https://www.target.com/b/magic-the-gathering/-/N-q7urg", official: true },
    { name: "Target", what: "Help: how drawings work", url: "https://www.target.com/help/article/000229295", official: true },
    { name: "PokéBeach", what: "Walmart’s limit on trading cards, from 5 November 2025", url: "https://www.pokebeach.com/2025/11/walmart-imposing-purchase-limits-on-pokemon-cards-starting-november-5th" },
    { name: "GameStop", what: "Help: what can’t be returned", url: "https://gamestop-cs.freshdesk.com/support/solutions/articles/156000382589-what-items-can-t-be-returned-", official: true },
    { name: "Best Buy", what: "The Hobbit Collector Booster Box", url: "https://www.bestbuy.com/product/wizards-of-the-coast-magic-the-gathering-the-hobbit-collector-booster-box-12-packs/JJ8VP7KQJ9", official: true },
  ],
};

const UK: RetailerFacts = {
  name: "HMV, Smyths and Argos",
  lead: "HMV, Smyths and Argos all sell Magic cards in the UK.",
  then: "HMV has by far the widest range on the high street: packs, Bundles and Commander decks, with free Click & Collect on the pack we checked.",
  glance: [
    { k: "HMV", v: "117 Magic products online, with pre-orders for new sets [1]" },
    { k: "A Play Booster at HMV", v: "£4.45 for Reality Fracture and Nauctis, £5.99 for Star Trek [1] [2]" },
    { k: "Smyths", v: "Play Booster and Collector Booster packs of recent sets [3]" },
    { k: "Argos", v: "A few packs and Commander decks [5]" },
  ],
  plan: [
    "**Start with HMV for a pack or a deck.** It lists single packs, Bundles, Draft Night and Commander decks [1].",
    "**Use Click & Collect for one pack.** It was free on the pack we checked, while home delivery costs £2.99 on an order under £25 [2].",
    "**For a full booster box, compare card shops.** The table above has today’s prices at the UK shops we read.",
    "**Pre-order at Smyths with a card, not PayPal,** if you’d rather not pay until it’s sent: PayPal is charged when you order [4].",
    "**Add the delivery.** On one pack it can cost most of the pack’s price again.",
  ],
  sections: [
    {
      id: "hmv",
      title: "Magic cards at HMV",
      body: [
        "HMV’s Magic page had 117 products when we read it. Nauctis, out on 5 February 2027, was open to pre-order: a Play Booster at £4.45, a Collector Booster at £23.99, a Commander deck at £43.99 and a Bundle at £48.45 [1].",
        "UK delivery is £2.99 under £25 and free from £25, with some exclusions, and usually takes two to five working days [2]. You can also have the order sent to a store near you for nothing [2].",
        "For Star Trek the prices were higher: £5.99 for a Play Booster, £34.99 for a Collector Booster and £60.99 for the Bundle [1].",
      ],
    },
    {
      id: "smyths",
      title: "Magic cards at Smyths",
      body: [
        "Smyths has a Magic section among its toys, with Play Booster and Collector Booster packs from sets such as Reality Fracture, Star Trek and Teenage Mutant Ninja Turtles [3]. It’s a place for packs more than for boxes.",
        "If you pre-order by card you’re charged when the order is sent or collected. PayPal is charged straight away. If the price falls before release, you pay the lower one [4].",
      ],
    },
    {
      id: "argos",
      title: "Magic cards at Argos",
      body: [
        "Argos lists a small number of Magic packs and Commander decks beside its other trading cards [5]. Read the product’s name with care: a listing can be one pack, several, or a deck.",
      ],
    },
    {
      id: "amazon-uk",
      title: "Amazon UK",
      body: [
        "Many sellers can share one Amazon page. Check who the box is sold by before you pay, and compare the price with the shops above. If it arrives looking wrong, [this is how to spot a resealed one](/guides/how-to-avoid-resealed-magic-products).",
      ],
    },
  ],
  ready: [
    "You know what the same product costs at other UK shops today.",
    "You have added delivery, or picked Click & Collect.",
    "You have checked the set and the kind of pack.",
    "On a pre-order, you know when your card is charged.",
  ],
  sources: [
    { name: "HMV", what: "Its Magic: The Gathering page, 1 January 2027", url: "https://hmv.com/store/franchises/magic-the-gathering", official: true },
    { name: "HMV", what: "Reality Fracture Play Booster: price and delivery", url: "https://hmv.com/store/pop-culture/trading-cards/reality-fracture-play-booster-magic-the-gathering", official: true },
    { name: "Smyths Toys", what: "Its Magic: The Gathering section", url: "https://www.smythstoys.com/uk/en-gb/toys/action-figures-and-playsets/magic-the-gathering/c/SM06010110", official: true },
    { name: "Smyths Toys", what: "How pre-orders work", url: "https://www.smythstoys.com/uk/en-gb/pre-order", official: true },
    { name: "Argos", what: "Trading cards and card games", url: "https://www.argos.co.uk/browse/toys/family-games/trading-cards-and-card-games/c:30425/opt/page:3/", official: true },
  ],
};

export type RetailerSlug = "magic-cards-at-target-walmart-best-buy-gamestop" | "magic-cards-at-hmv-smyths-argos";
export const RETAILERS: Record<RetailerSlug, RetailerFacts> = { "magic-cards-at-target-walmart-best-buy-gamestop": US, "magic-cards-at-hmv-smyths-argos": UK };
