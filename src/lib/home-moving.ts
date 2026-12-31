// "See what's moving before you buy" (owner, 2026-12-28; components/home/HomeMoving.tsx): the home page's one section of moving prices, up to
// six boards of real products. Pure: the page hands in the market's prepared Gold file, its deals, its price drops and its restocks, and
// nothing here reads or computes a price. A visitor without a plan reads the first two rows of each Gold tool, as in the Premium block this
// replaced; deals, drops and restocks are free pages and stay free.
import type { ProductCardData } from "./data";
import { money } from "./format";
import { previewOf, type GoldFile, type ToolId } from "./gold-tools";
import { PLAN_SITE } from "./plan-config";
import { isPreorderSet } from "./release";
import type { RegionInfo } from "./regions";
import { SET_BY_CODE } from "./sets";
import type { BackInStock, PriceMove } from "./stock";

export const MOVING_ROWS = 4;
/** A board with fewer real products than this is not drawn. */
export const MOVING_MIN = 2;
/** The Cases board opens the section, so it asks for more. */
const CASES_MIN = 3;

export type MovingId = "cases" | "movers" | "vanishing-stock" | "price-gaps" | "savings" | "price-drops" | "back";
export interface MovingRow {
  slug: string;
  title: string;
  sub: string | null;
  img: string | null;
  price: string;
  /** What moved, in two or three words: "+34%", "9 → 4 stores", "44% under typical". */
  badge: string;
  tone: "up" | "down" | "warn" | "plain";
}
export interface MovingBoard {
  id: MovingId;
  label: string;
  line: string;
  /** Rows readable without the Gold plan; null = free, every row. */
  free: number | null;
  all: { href: string; text: string };
  rows: MovingRow[];
}
export interface MovingData {
  gold: GoldFile | null;
  deals: readonly ProductCardData[];
  /** Sealed cases to buy here (lib/home-cases.ts), in order. */
  cases?: readonly ProductCardData[];
  drops?: readonly { card: ProductCardData; move: PriceMove }[];
  backs?: readonly { card: ProductCardData; back: BackInStock }[];
}

const FREE_ROWS = 2;
const GOLD: { id: ToolId & MovingId; label: string; line: string; text: string; row: (cells: string[]) => Pick<MovingRow, "price" | "badge" | "tone"> }[] = [
  { id: "movers", label: "Movers", line: "Up the most in the last 7 days", text: "Open Movers", row: ([now, week]) => ({ price: now, badge: week.replace(/\.\d+%$/, "%"), tone: "up" }) },
  { id: "vanishing-stock", label: "Vanishing stock", line: "Selling out across stores in the last 14 days", text: "Open Vanishing Stock", row: ([stores, , now]) => ({ price: now, badge: `${stores} stores`, tone: "warn" }) },
  { id: "price-gaps", label: "Price gaps", line: "One store far below all the others", text: "Open Price Gaps", row: ([now, , under]) => ({ price: now, badge: `${under} under typical`, tone: "down" }) },
];

/** The slug in a prepared row's address ("/:r/p/<slug>"), or null. */
const slugOf = (href: string | undefined) => /\/p\/([a-z0-9-]+)$/.exec(href ?? "")?.[1] ?? null;

export function movingBoards(r: RegionInfo, d: MovingData): MovingBoard[] {
  const out: MovingBoard[] = [];
  const row = (p: ProductCardData, badge: string, tone: MovingRow["tone"]): MovingRow => ({ slug: p.slug, title: p.name, sub: (p.setCode && SET_BY_CODE.get(p.setCode)?.name) || p.productType, img: p.imageUrl, price: money(p.lowestPriceCents, r.market), badge, tone });
  const board = (id: MovingId, label: string, line: string, path: string, text: string, rows: MovingRow[]) => out.push({ id, label, line, free: null, all: { href: `/${r.region}/${path}`, text }, rows });
  // Cases first (owner, 2026-12-31: "a big push for big ticket items worth $600+ like cases").
  if ((d.cases?.length ?? 0) >= CASES_MIN) board("cases", "Cases", "Sealed cases you can order today", "type/play-booster-box-cases", "All booster box cases", d.cases!.map((p) => row(p, p.inStockStores > 0 ? `${p.inStockStores} ${p.inStockStores === 1 ? "store" : "stores"}` : "On TCGplayer", "plain")));
  for (const g of d.gold ? GOLD : []) {
    // The prepared file writes "US$"; the US pages say "$" everywhere.
    const cell = (v: string) => (r.region === "us" ? v.replace(/^US\$/, "$") : v);
    const rows = previewOf(g.id, d.gold!).rows.flatMap((x): MovingRow[] => {
      const slug = slugOf(x.href ?? undefined);
      return slug ? [{ slug, title: x.title, sub: x.sub ?? null, img: x.img ?? null, ...g.row(x.cells.map((c) => cell(c.v))) }] : [];
    });
    out.push({ id: g.id, label: g.label, line: g.line, free: FREE_ROWS, all: { href: PLAN_SITE.toolHref(g.id, r.region), text: g.text }, rows });
  }
  board(
    "savings",
    "Biggest savings",
    "Below what the other stores ask",
    "deals",
    "All deals",
    d.deals.flatMap((p) => {
      const off = p.lowestPriceCents && p.medianOpenCents ? Math.round((1 - p.lowestPriceCents / p.medianOpenCents) * 100) : 0;
      return off > 0 ? [row(p, `Save ${off}%`, "down")] : [];
    }),
  );
  board("price-drops", "Price drops", "Cheaper than a week ago", "price-moves", "All price moves", (d.drops ?? []).filter((x) => x.card.lowestPriceCents != null).map((x) => row(x.card, `−${Math.abs(x.move.pct)}%`, "down")));
  // A set still on pre-order never "came back in stock".
  board("back", "Back in stock", "Sold out everywhere, open again", "back-in-stock", "Everything back in stock", (d.backs ?? []).filter((x) => x.card.lowestPriceCents != null && !isPreorderSet(x.card.setCode)).map((x) => row(x.card, "Back in stock", "up")));
  return out.map((b) => ({ ...b, rows: b.rows.slice(0, MOVING_ROWS) })).filter((b) => b.rows.length >= MOVING_MIN);
}

/** Which board stands in the middle for how far the section has travelled up the window: 0 as it comes into view, 1 as it leaves. */
export function boardAt(progress: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.floor(progress * count)));
}
