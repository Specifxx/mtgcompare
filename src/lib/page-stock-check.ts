// A shop whose own pages say it takes no orders online, or posts none. Its feed cannot say so: the listings stay "available" and the cart
// button works. DexCompare's rules (its src/lib/page-stock-check.ts), the shop-wide ones only, ported by hand on 2026-12-22, when Larry's
// Game Store, Cosmic Games and Gamer's Gauntlet were the cheapest US store on 187 products here and posted nothing. Rules here may only
// refuse more, never loosen, and a page that cannot be read is believed (demoteShopsThatPostNothing, src/lib/importer.ts).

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
