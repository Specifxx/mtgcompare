// The public changelog (/changelog) and the "You asked, we built it" list on /feedback (2026-12-21). Newest first. Only changes a
// shopper can see, written plainly, each dated by the day it reached the live site or the day its pull request was opened for it.
// `from` names who asked when a visitor did (never a username: "a reader on r/mtgfinance" is enough); left out for our own changes.
// Add a line with every visible change; never invent one.
export interface Change {
  /** YYYY-MM-DD */
  date: string;
  what: string;
  from?: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "21 Dec 2026", the same for every visitor and the server (no locale, no time zone). */
export function changeDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** The changes a visitor asked for, for /feedback. */
export const fromVisitors = (list: readonly Change[]) => list.filter((c) => c.from);

export const CHANGES: readonly Change[] = [
  { date: "2027-01-01", what: "Price a whole deck: paste a decklist from Moxfield, Archidekt, Arena or MTGO and see the cheapest printing of every card, the total and the cards that cost the most." },
  { date: "2027-01-01", what: "Commander decks, opened: what the cards inside each precon sell for beside its sealed US price, ranked on one page, with each deck's ten most valuable cards on its own page." },
  { date: "2027-01-01", what: "Signed in? The home page shows what got cheaper or came back in stock since you last looked, and a new account starts with the products you just opened: watch the price or mark it as yours in one tap." },
  { date: "2026-12-26", what: "Every guide and blog post opens with its answer right under its title: today's price, the country and the day we checked. The author line and the contents come after it." },
  {
    date: "2026-12-26",
    what: "The Star Trek and Reality Fracture chase card posts show what each set's most valuable cards sell for on TCGplayer. They still said that we have no card prices, though every card has had its own price page since 17 November.",
  },
  { date: "2026-12-23", what: "Several guides said no booster box was in stock while more than a hundred stores had one. They list the boxes again, keep pre-orders apart, and work out the price per pack from the packs each box really holds." },
  { date: "2026-12-22", what: "The compare, cheapest packs, box worth, release dates and older sets pages open with their answer: today's price, who has it and the day we checked." },
  { date: "2026-12-22", what: "The Black Friday and Cyber Monday pages open with two of the day's deals and their prices, before the number of deals." },
  { date: "2026-12-22", what: "The first line of a product page names the cheapest store and, when a TCGplayer seller asks less, gives that price beside it. It used to name the store alone." },
  { date: "2026-12-22", what: "Shops that only hand orders over at the counter, or that have stopped taking orders, show as sold out and no longer count as the cheapest." },
  { date: "2026-12-22", what: "Decks, Secret Lairs and Scene Boxes that stores name differently were split over several pages. Each is one page now, with every store's price on it, and the old links lead there." },
  { date: "2026-12-22", what: "The home pages, All sealed, the deals pages and the Boxing Day page open with a price: the product most people want, the store or the saving, and the day we checked." },
  {
    date: "2026-12-21",
    what: "Selling a card? Card pages now show what Card Kingdom pays for that exact printing, in cash or store credit, by condition, and what you keep after your own postage. A first version, read from Card Kingdom's buylist once a day.",
    from: "a reader on r/mtgfinance who asked to compare selling offers",
  },
  { date: "2026-12-21", what: "The side ads beside the page are gone, and so are the Amazon card-care picks above the price table." },
  { date: "2026-12-21", what: "About 200 links that led to missing pages now go where they should, and the Methodology and Feedback pages open again." },
  {
    date: "2026-12-20",
    what: "No more pop-up ads. The countdown timer went first, then the pop-up itself. Sponsored rows (eBay, TCGplayer) stay in the price table, marked Ad.",
    from: "visitors, including readers on r/mtgfinance, who said the pop-ups made the site hard to use",
  },
  { date: "2026-12-20", what: "Every store shows on a product page again, instead of the cheapest one and a \"Compare more stores\" button." },
  { date: "2026-12-17", what: "Card pages show Fetch TCG's listings of the same card for visitors in Australia and New Zealand." },
  { date: "2026-12-03", what: "New prices reach the site within minutes of each price read, without waiting for the next site release." },
  { date: "2026-11-07", what: "A case page compares six-box cases only: a smaller lot is never shown as the best price.", from: "an eBay seller" },
];
