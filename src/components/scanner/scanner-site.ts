import type { ScannerSite } from "./ScannerPage";

// MTG Compare's words, cards and screens for the scanner page. Facts are the app's own App Store text (TCGEmpire scanner-ios/store/listings.json).
const card = (id: number, name: string) => ({ name, img: `https://tcgplayer-cdn.tcgplayer.com/product/${id}_200w.jpg` });

export const SCANNER: ScannerSite = {
  site: "MTG Compare",
  h1: "Magic card scanner",
  lead: "Point your iPhone at a Magic card. It finds the printing and shows what that card has been selling for.",
  now: { href: "/card-prices", label: "Look up a card price now" },
  tour: "From a pile of cards to a priced list",
  steps: [
    { title: "Point it at a card", body: "It reads the name, the set and the number. When printings look alike, it shows you the choices.", screen: "scan", alt: "The scan screen: the card Duress from Urza's Saga, found and priced" },
    { title: "Keep what you scan", body: "Copies, finish and value, line by line, with the total on top. Export it as a spreadsheet any time.", screen: "collection", alt: "The collection screen: a list of cards, each with its price, and their total" },
    { title: "Price a decklist", body: "Paste a list. It ticks off what you own and adds up the rest, each at its cheapest printing.", screen: "deck", alt: "The deck check screen: a pasted decklist and what the missing cards cost" },
    { title: "Find any printing", body: "Search by name and see every version side by side, with normal, foil and etched prices.", screen: "search", alt: "The search screen: many printings of one card, each with its price" },
  ],
  cards: [
    card(6853, "Duress"), card(7357, "Rhystic Study"), card(66473, "Cyclonic Rift"), card(38415, "Umezawa's Jitte"), card(67398, "Lotus Cobra"), card(67399, "Primeval Titan"), card(95054, "Griselbrand"),
    card(15655, "Thoughtseize"), card(126331, "Fatal Push"), card(6836, "Dark Ritual"), card(504559, "Smothering Tithe"), card(38436, "Path to Exile"), card(9204, "Shivan Dragon"), card(38360, "Serra Angel"),
  ],
  cardsTitle: "More than 100,000 printings",
  cardsBody: "From the newest set back to the oldest, each with its own price for normal, foil and etched.",
  free: ["Unlimited scans", "No account and no subscription", "Your whole collection, with its value", "Deck check for any decklist", "Spreadsheet export", "Cards are read on your phone; a picture is sent for a second look only if you say yes"],
  faq: [
    ["When can I get it?", "The iPhone app is built and is not in the App Store yet. The download button will show on this page the day it is. It is for iPhone only for now."],
    ["Where do the prices come from?", "They are TCGplayer market prices in US dollars: what a card has been selling for lately. The app gets a fresh list from MTG Compare."],
    ["Can it tell a foil from a normal card?", "You pick the finish on the result. A stamped promo can look the same as the plain card too, so the app lets you choose that version as well."],
    ["Does it work without a signal?", "Yes, for scanning. The card list is kept on your phone, and the card is read there."],
  ],
  screens: "1 January 2027",
  credit: "MTG Compare is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.",
};
