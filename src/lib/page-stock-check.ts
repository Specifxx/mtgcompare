// What a shop's own pages say about buying from it. A feed cannot say it: the listings stay "available" and the cart button works.
// DexCompare's rules (its src/lib/page-stock-check.ts), ported by hand on 2026-12-22, when Larry's Game Store, Cosmic Games and Gamer's
// Gauntlet were the cheapest US store on 187 products here and posted nothing. A page that cannot be read is believed.
//
// THE WHOLE SHOP takes no orders online, or posts none (shopRefusal, policyPostsNothing; demoteShopsThatPostNothing in src/lib/importer.ts).
// ONE ITEM is for the shop counter, behind an account, or sold out on its own page (pageStockVerdict; verifyCheapestPages). Those rules read
// only the item's own part of the page (lib/shop-page.ts): on DexCompare they once read all of it, and Gameology, which posts nationwide, had
// 224 listings written as sold out for an "in store only" block it hides on every page.
import { readShopPage } from "./shop-page";

// Page text outside scripts, styles, svg and comments. The wording of a theme's script must not count; only what the server
// rendered into the page does.
export function visiblePageText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/\s+/g, " ");
}

// The whole shop cannot take an order online: the same banner shows on every product page.
const SHOP_CLOSED_ONLINE = new RegExp(
  [
    String.raw`\bonline\s+(?:ordering|orders|shopping|store|checkout)\s+(?:is\s+|are\s+)?(?:currently\s+|temporarily\s+)?(?:unavailable|disabled|closed|paused|suspended|offline|not\s+available)\b`,
    String.raw`\bwebsite\s+(?:is\s+)?(?:currently\s+)?(?:closed|not\s+taking\s+orders)\b`,
    String.raw`\bnot\s+(?:currently\s+)?(?:accepting|taking)\s+(?:any\s+)?online\s+orders\b`,
    // Columbus Card Shop, 2026-12-22: "Our online store is not currently accepting orders until we can ensure the shop is adequately stocked!"
    String.raw`\b(?:online\s+store|online\s+shop|web\s?store|website)\s+is\s+(?:not\s+currently|currently\s+not|not)\s+(?:accepting|taking)\s+(?:any\s+)?orders\b(?!\s+(?:from|for|to|on|over|under|below|outside|with|in)\b)`,
  ].join("|"),
  "i",
);

// The whole shop hands orders over at the counter and posts nothing: a visitor anywhere else cannot buy. Whole sentences about the shop's
// own orders only, each from a real shop: Larry's Game Store ("We are currently doing in-store pickup only. We are not shipping any
// orders."), Dark Vassal Gaming ("All online orders are for in-store pickup at Cedar Falls or Cedar Rapids."), Collection House Cafe
// ("In-store pickup only — we do not ship."), Common Ground Games ("Shipping Methods: We do not ship"), Game Realm ("All items are in-store
// pick up only."), Total Escape Games ("All orders are in-store pickup only."). "Pickup available", a menu's "(Pickup Only)", one item's "local pick-up only" and "we do not ship internationally" are
// not a shop that posts nothing.
const PICKUP = String.raw`(?:in[- ]?store|local|store)\s+pick[- ]?up`;
// What follows decides: "we do not ship to Hawaii", "not shipping orders until 2 January", "pickup only on cases" and "for store pickup or
// delivery" are a shop that posts.
const NO_BUT = String.raw`(?!\s+(?:any\s+\w+\s+)?(?:to|on|out|over|outside|internationally|overseas|abroad|worldwide|directly|tracked|until|till|before|during|from|with|without|via|by|after|every|this|today|tomorrow|between|for|at|in|due|because|while|as|again|next|if|when|through|unless|except)\b)`;
const ONLY = String.raw`(?!\s*[/&])(?!\s+(?:or|and|unless|except|for|on|until|till|through|during|this|today|between|from|while|due|if|when)\b)`;
const SHOP_PICKUP_ONLY = new RegExp(
  [
    String.raw`\bwe\s+are\s+(?:currently\s+)?(?:doing|offering)\s+${PICKUP}\s+only\b${ONLY}`,
    String.raw`\bwe\s+are\s+(?:currently\s+)?only\s+offering\s+${PICKUP}\b${ONLY}`,
    String.raw`\bwe\s+(?:currently\s+)?only\s+offer\s+${PICKUP}\b${ONLY}`,
    String.raw`\bwe\s+are\s+(?:currently\s+)?not\s+(?:currently\s+)?shipping\s+(?:any\s+)?orders\b${NO_BUT}`,
    String.raw`\ball\s+(?:online\s+)?orders\s+are\s+(?:for\s+)?${PICKUP}\b${ONLY}`,
    String.raw`\ball\s+items\s+are\s+(?:for\s+)?${PICKUP}\s+only\b${ONLY}`,
    String.raw`\bpick[- ]?up\s+only\s*(?:[—–,.;:-]|&[a-z]+;)?\s*we\s+do(?:\s+not|n['’]t)\s+ship\b${NO_BUT}`,
    String.raw`\bshipping\s+methods?\s*:?\s*we\s+do(?:\s+not|n['’]t)\s+ship\b${NO_BUT}`,
  ].join("|"),
  "i",
);

// The same, in the words shops use on their own shipping policy page, where every sentence is about the shop: Balance Gaming ("We
// currently do not ship orders. All orders placed online are for pick-up only."), Cosmic Games ("Shipping is not available at this time."),
// Common Ground Games ("does not ship and our website orders are for in-store pickup only").
const POLICY_POSTS_NOTHING = new RegExp(
  [
    // The sentence starts with "Shipping": "International shipping is not available at this time" is another matter.
    String.raw`(?<=(?:^|[.!?:|•]|\bpolicy)\s*)shipping\s+is\s+(?:currently\s+)?not\s+(?:currently\s+)?available\s+at\s+this\s+time\b`,
    String.raw`\bwe\s+(?:currently\s+)?do(?:\s+not|n['’]t)\s+(?:currently\s+)?ship\s+(?:any\s+)?orders\b${NO_BUT}`,
    String.raw`\b(?:all|website|web|online)\s+orders\s+(?:placed\s+online\s+)?are\s+for\s+(?:(?:in[- ]?store|local|store)\s+)?pick[- ]?up\s+only\b${ONLY}`,
  ].join("|"),
  "i",
);

// This listing is collected, never posted (Top Deck Gaming, Strathfield: "This item cannot be shipped."). "Cannot be shipped to PO boxes" is a
// shipping policy.
const ITEM_NOT_POSTED = new RegExp(String.raw`\bthis\s+(?:item|product)\s+(?:can\s*not|can['’]t|will\s+not|won['’]t)\s+be\s+(?:shipped|posted|mailed)\b${NO_BUT}(?!\s+(?:separately|together|prior)\b)`, "i");

// This item is for the shop counter only. "In-store only items cannot be shipped" and 'Products labeled "In-Store Only"' (Gootzy Gaming, on every
// page) are the shop's terms, not this item. "En magasin seulement" stands beside the price (Remi Card Trader); "Retours en magasin seulement" is another
// matter.
const ITEM_NOT_ONLINE =
  /(?<!\b(?:labell?ed|marked|tagged)\s+["'“‘]?)\bin[- ]?store\s+only\b(?!["'”’]?\s+(?:items|products)\b)|\bnot\s+(?:sold|available(?:\s+to\s+buy)?)\s+online\b|\bavailable\s+(?:to\s+buy\s+)?in[- ]?(?:store|person)\s+only\b|\bin[- ]?(?:store|person)\s+purchase\s+only\b|\bnot\s+available\s+for\s+(?:online\s+)?(?:purchase|shipping|delivery)\b|(?<!(?:retours?|changes?|paiements?|rabais)\s+)\ben\s+magasin\s+seulement\b/i;
// Its own sentence, by the capital: "Please contact us for more information on this product. Only available in-store." (Mega Games Penrith), not "a
// promo only available in-store".
const ONLY_IN_STORE = /\bOnly\s+available\s+in[- ]?(?:store|person)(?=\s*(?:[.!]|$))/;

// The one stock the shop posts from has none left (Geekery: "Warehouse - Shipping Only Out of stock Flagstaff - In Store Pickup Only In stock").
const NONE_TO_POST = /\bshipping\s+only\s+out\s+of\s+stock\b/i;

// Markup a theme renders for a held-for-the-shop product (Wulf Gaming: `<form class="wsc-form ... is-instore">`). A whole class name: a wish
// list's `default-wishbutton-<address>-in-store-only` (From the Deep Games) is only the address the product had.
const ITEM_HELD_CLASS = /^(?:is-instore|in-?store-only(?:[-_].*)?)$/i;

// Its own page says it is sold out, in a sentence (Versus Gamecenter: "Este produto encontra-se Temporariamente Esgotado").
const ITEM_SOLD_OUT = /\beste\s+produto\s+(?:em\s+pr[eé]-encomenda\s+)?encontra-se\s+(?:temporariamente\s+)?esgotado\b|\bthis\s+(?:item|product)\s+is\s+(?:currently\s+|temporarily\s+)?(?:sold\s+out|out\s+of\s+stock|unavailable|no\s+longer\s+available)\b/i;

// The page gates the sale behind an account, a raffle or an invitation: a price a visitor cannot simply pay (2026-11-12, Reddit on the
// Delta Reign ETB: "most of the cheapest prices are invite only", raffles, lotteries, "play at the shop's card events a few times" to
// qualify). GameOn.games' Gatekeeper says "Please sign in to view this release", "Account at least 7 days old", "At least 1 prior
// order", "Raffle Entry" and carries `gate_keeper` in its markup. Wording only a gate uses; a bare "raffle" in a footer does not count.
const SALE_GATED = new RegExp(
  [
    String.raw`\braffle\s+entr(?:y|ies)\b|\benter\s+(?:the\s+|our\s+)?(?:raffle|lottery|draw)\b|\blottery\s+(?:entry|sale)\b`,
    String.raw`\ballocated\s+via\s+the\s+lottery\b|\blottery\s+system\b|\brestricted\s+product\b|\bqualify\s+you\s+as\s+a\s+local\s+player\b`,
    String.raw`\bsign\s*in\s+to\s+view\s+(?:this|the)\s+(?:release|product|item)\b`,
    String.raw`\baccount\s+(?:must\s+be\s+|needs\s+to\s+be\s+)?at\s+least\s+\d+\s+(?:days?|weeks?|months?)\s+old\b`,
    String.raw`\bat\s+least\s+\d+\s+prior\s+orders?\b|\bspent\s+at\s+least\s+[£$€]\s?\d`,
    String.raw`\binvit(?:e|ation)[- ]?only\b|\bby\s+invitation\b|\binvitation\s+(?:required|only)\b|\brequest\s+(?:an?\s+)?invit(?:e|ation)\b`,
    // Not "everything you need to play in a Prerelease sealed event", which only says what is in the box.
    String.raw`(?<!\b(?:everything|all|what)\s+(?:that\s+)?you\s+)\b(?:must|need\s+to|required\s+to)\s+(?:have\s+)?(?:attend(?:ed)?|play(?:ed)?)\b[^.]{0,80}\bevents?\b`,
    String.raw`\bto\s+(?:qualify|be\s+eligible)\s+(?:to\s+(?:buy|purchase)|for\s+(?:purchase|this\s+release))\b`,
    String.raw`\brequires\s+\d+\s+promotional\s+points\b`, // Trove of Collectibles
    String.raw`\bthis\s+content\s+is\s+protected\b`, // Kollect Korner: the whole page asks for a customer account
  ].join("|"),
  "i",
);
// Markup of the Gatekeeper app (present without JavaScript).
const GATE_MARKUP = /\bgate_keeper\b|\bgatekeeper\.[a-z0-9.-]+|data-verify-checkout-releases-only/i;

export type PageVerdict = { ok: true } | { ok: false; reason: string; shopWide: boolean };

const refuse = (reason: string, shopWide = false): PageVerdict => ({ ok: false, reason, shopWide });

/**
 * What a product page says about buying it online. Pure. `url` is the listing's own address (its product and its option), `country` the one the
 * page was asked for: a Shopify shop tells a visitor from a country it does not sell to "Sold out" and one from home "Add to cart".
 */
export function pageStockVerdict(html: string, url = "", country = ""): PageVerdict {
  const page = readShopPage(html, url);
  if (SHOP_CLOSED_ONLINE.test(page.shop)) return refuse("online ordering unavailable", true);
  if (SHOP_PICKUP_ONLY.test(page.shop)) return refuse("in-store pickup only, nothing is posted", true);
  if (ITEM_NOT_ONLINE.test(page.item) || ONLY_IN_STORE.test(page.item)) return refuse("in store only");
  if (ITEM_NOT_POSTED.test(page.item) || NONE_TO_POST.test(page.item)) return refuse("collected from the shop, never posted");
  if (page.itemClasses.some((c) => ITEM_HELD_CLASS.test(c))) return refuse("held for the shop");
  if (SALE_GATED.test(page.item) || GATE_MARKUP.test(html)) return refuse("sale gated (raffle, invite or account rules)");
  if (page.button === "open" || (country && page.country && page.country !== country)) return { ok: true };
  if (page.button === "sold out" || page.allOutOfStock || ITEM_SOLD_OUT.test(page.item)) return refuse("sold out on its own page");
  return { ok: true };
}

/** Why a visitor cannot order from this shop online, in its own words on any page of it (the same banner is on all of them); else null. */
export function shopRefusal(html: string): string | null {
  const text = visiblePageText(html);
  if (SHOP_CLOSED_ONLINE.test(text)) return "takes no orders online";
  if (SHOP_PICKUP_ONLY.test(text)) return "in-store pickup only";
  return null;
}

/** Whether a shop's own shipping policy says it posts nothing at all. A policy that says anything else is believed. */
export function policyPostsNothing(html: string): boolean {
  const text = visiblePageText(html);
  return SHOP_PICKUP_ONLY.test(text) || POLICY_POSTS_NOTHING.test(text);
}

// How long a shop stays on the shared list after its own pages last said so: a run may fail to open it, or find nothing in stock to open.
const CLOSED_SHOP_MS = 72 * 3600_000;

/**
 * data/public/closed-shops.json: shop key -> when its own pages last said a visitor cannot order from it. TCG Prices reads it (its
 * lib/import/sisters.ts closedShopHosts): a shop that posts none of its Magic posts none of its other games either.
 */
export function nextClosedShops(prev: Record<string, string>, closed: readonly string[], now = new Date()): Record<string, string> {
  const kept = Object.entries(prev).filter(([, at]) => now.getTime() - Date.parse(at) <= CLOSED_SHOP_MS);
  return Object.fromEntries([...kept, ...closed.map((key) => [key, now.toISOString()] as const)].sort(([a], [b]) => a.localeCompare(b)));
}
