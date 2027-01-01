// THE NEW-VISITOR POP-UP, nv1 (owner, 2027-01-01, on one pop-up per new visitor with a clear "Shop on TCGplayer" button: "Sure, let's
// just do that"; then: "give them incentive to click a link and open a tab ... If they click that, it closes the ads"). MTG Compare only,
// shown to half of new visitors (lib/xp.ts nv1). The card is components/WelcomeTcg.tsx.
//
//   • Who: a browser on its first day here (lib/return-visit.ts `rv`), once ever. Never Premium.
//   • When: on a computer once the visitor has scrolled most of a screen; on a phone never on the visit's first page (Google marks that
//     down), from the second page on. Never while typing, over a dialog, in a hidden tab, over one of the page's own buy buttons, or in a
//     visit where another prompt has had its turn (lib/prompt-slot.ts).
//   • What: three sealed products with TCGplayer's own price, a case first (lib/case-first.ts), and one button. The link opens a new tab
//     and the card goes. ✕, Escape or opening another page closes it too: nobody has to visit TCGplayer to get rid of it.
//   • Never: a click anywhere but on a link opens nothing. No window.open, no countdown, no lock, no backdrop, no made-up discount.
// Pure.
import { casesFirst } from "./case-first";
import { lookedPathAllowed } from "./last-looked";
import { dayOf, parseRecord } from "./return-visit";
import { sameSet, suggestOrder } from "./suggest-panel";

export const WELCOME_ID = "nv1";
/** localStorage: this browser met the test (either arm), so never again. */
export const WELCOME_MET = "nv1-met";
/** sessionStorage: pages opened in this visit. */
export const WELCOME_PAGES = "nv1-pages";
export const WELCOME_TILES = 3;
/** Share of a screen scrolled before it may show on a computer's first page. */
export const WELCOME_SCROLL = 0.6;
export const WELCOME_PHONE_MAX_W = 767;
/** The card's size, for keeping it off buy buttons before it is drawn (both arms are held to the same check). */
export const WELCOME_BOX = { w: 372, h: 314, rest: 16, phoneRest: 8 } as const;

/** First day here. Pure. */
export function isNewVisitor(rv: string | null, now: Date): boolean {
  return parseRecord(rv)?.f === dayOf(now);
}

/** Product pages have their own TCGplayer row; the rest of the list is where no ad belongs. Pure. */
export const welcomePathAllowed = (path: string): boolean => lookedPathAllowed(path);

/** Its moment has come, as far as the page goes. Pure. */
export function welcomeDue(s: { page: number; phone: boolean; scrolled: number }): boolean {
  return s.page > 1 || (!s.phone && s.scrolled >= WELCOME_SCROLL);
}

interface Tile {
  slug: string;
  name: string;
  priceCents: number;
  kind?: string;
}
/** Sealed only: what this visitor opened and its set first, a case leading, a box after it. Pure. */
export function welcomePicks<T extends Tile>(pool: readonly T[], seen: readonly string[], max = WELCOME_TILES): T[] {
  const sealed = pool.filter((t) => t.kind !== "single" && t.priceCents > 0);
  const { items, personal } = suggestOrder(sealed, seen);
  const near = personal ? items.slice(0, Math.max(max, 6)) : items;
  const order = casesFirst(near, (t) => t.name, (t) => t.priceCents);
  // With no set of theirs to go by, three different sets rather than three products of one.
  const own: T[] = [];
  if (!personal) for (const t of order) if (!own.some((o) => sameSet(o.slug, t.slug))) own.push(t);
  const picks = [...own, ...order.filter((t) => !own.includes(t))].slice(0, max);
  return picks.length === max ? picks : [];
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** Where the card sits in a window, `lift` above whatever is fixed at the foot of the screen. Pure. */
export function welcomeBox(vw: number, vh: number, lift: number, h: number = WELCOME_BOX.h): Box {
  const phone = vw <= WELCOME_PHONE_MAX_W;
  const rest = phone ? WELCOME_BOX.phoneRest : WELCOME_BOX.rest;
  const bottom = vh - rest - lift;
  return { left: phone ? rest : vw - rest - WELCOME_BOX.w, right: vw - rest, top: bottom - h, bottom };
}
export const overlaps = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
