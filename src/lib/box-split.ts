// SPLIT A BOX WITH FRIENDS (owner, 2026-12-16: "draw customers in … recommend our compare sites to a friend").
// The same file on DexCompare, MTG Compare and TCG Prices; port fixes by hand.
//
// Why: our share buttons send about 7 to 26 visits a WEEK across every site (growth report, Dec 2026): people do not forward a price
// comparison. They do forward a plan. Collectors split booster boxes and cases with friends all the time (stores write guides on how
// to split one fairly), and a split is planned in a group chat, so every use of this card is a message to two or more people, and the
// link lands them on the product page with every store's price (one of them buys). Nothing is stored: the group size rides in the
// link's #hash (#split=4), so the CDN's one copy of the page serves every visit and no function runs.
//
// Real numbers only: the cheapest IN-STOCK store price, in its own currency, never eBay, never converted, "before postage" (each
// store charges its own). The pack count is the product line's fixed count (lib/packs.ts or the site's own), never a guess: a
// product without one gets no card. Pure, so the card and the tests agree.

export const SPLIT_MIN = 2;
export const SPLIT_MAX = 8;
export const SPLIT_DEFAULT = 3;

export interface SplitPlan {
  /** People in the split. */
  people: number;
  /** Each person's share of the price, rounded UP to the cent (so the shares always cover the price). */
  eachCents: number;
  /** Whole packs each person gets. */
  packsEach: number;
  /** Packs left over after an even deal, to roll for. */
  leftover: number;
}

/** Clamp a group size to the card's range. */
export function clampPeople(n: number): number {
  if (!Number.isFinite(n)) return SPLIT_DEFAULT;
  return Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, Math.round(n)));
}

/** The plan for `people` sharing a product of `packs` packs at `priceCents`; null when the numbers can't make one. */
export function splitPlan(priceCents: number | null | undefined, packs: number | null | undefined, people: number): SplitPlan | null {
  if (!priceCents || priceCents <= 0 || !packs || packs < SPLIT_MIN) return null;
  const n = clampPeople(people);
  if (n > packs) return null;
  return { people: n, eachCents: Math.ceil(priceCents / n), packsEach: Math.floor(packs / n), leftover: packs % n };
}

/** Group sizes that deal the packs out with none left over (for the "even split" hint), within the card's range. */
export function evenSizes(packs: number): number[] {
  const out: number[] = [];
  for (let n = SPLIT_MIN; n <= SPLIT_MAX; n++) if (packs % n === 0) out.push(n);
  return out;
}

/** The group size a link's hash asks for (#split=4), or null. */
export function splitFromHash(hash: string | null | undefined): number | null {
  const m = /(?:^#|[#&])split=(\d{1,2})(?:&|$)/.exec(hash ?? "");
  if (!m) return null;
  const n = Number(m[1]);
  return n >= SPLIT_MIN && n <= SPLIT_MAX ? n : null;
}

/** The message the group gets. */
export function splitText(
  name: string,
  plan: SplitPlan,
  cheapest: { cents: number; store: string },
  fmt: (cents: number) => string,
  siteName: string,
): string {
  const left = plan.leftover ? ` (${plan.leftover} left to roll for)` : "";
  return `Split a ${name}? ${plan.people} of us = ${fmt(plan.eachCents)} each and ${plan.packsEach} packs each${left}. Cheapest right now: ${fmt(cheapest.cents)} at ${cheapest.store} (before postage). Every store compared on ${siteName}:`;
}

/** The shared link: the product page with the share tags and the group size in the hash. */
export function splitUrl(origin: string, path: string, people: number): string {
  const u = new URL(path, origin);
  u.searchParams.set("utm_source", "share");
  u.searchParams.set("utm_medium", "split");
  u.hash = `split=${clampPeople(people)}`;
  return u.toString();
}
