import Link from "@/components/Link";
import { money } from "@/lib/format";
import { thumb, thumbSet } from "@/lib/images";
import { REGIONS, type Region } from "@/lib/regions";

/** One product in the hero's hand: what a product card and the landing page's picks both carry. */
export interface HandItem {
  slug: string;
  name: string;
  img: string | null;
  cents: number | null;
  /** Independent stores with it in stock, for "lowest of 14 stores". */
  stores?: number;
}

export const HAND = 5;

/** The hand: products with a photo and a price, in the given order, the first in the middle and the rest outwards. Empty under three. */
export function handOf(items: readonly HandItem[]): HandItem[] {
  const top = items.filter((p) => p.img && p.cents != null).slice(0, HAND);
  if (top.length < 3) return [];
  const out: HandItem[] = [];
  top.forEach((p, n) => (n % 2 ? out.unshift(p) : out.push(p)));
  return out;
}

/**
 * The hero's hand of products (owner, 2026-12-25: "one massive screen … much better scroll animations"): today's most popular, the shops' own
 * photos on lit cards fanned in 3D, each a link to its page with its cheapest price here. The hand opens as the page scrolls. The motion is
 * CSS only (globals.css, `show:start`).
 */
export function HeroHand({ items, region }: { items: readonly HandItem[]; region: Region }) {
  const hand = handOf(items);
  if (!hand.length) return null;
  const r = REGIONS[region];
  const mid = Math.floor(hand.length / 2);
  return (
    <ul className="show-hand" aria-label={`Most popular in ${r.inName} today`}>
      {hand.map((p, n) => (
        <li key={p.slug} style={{ "--i": n - mid, "--a": Math.abs(n - mid) } as React.CSSProperties}>
          <Link href={`/${region}/p/${p.slug}`} prefetch={false} className="show-card">
            {/* On a phone only the middle card asks for the 400px copy, so the five together stay near 100 KB. */}
            <img src={thumb(p.img, 400)!} srcSet={thumbSet(p.img, [200, 400]) ?? undefined} sizes={`(max-width: 767px) ${n === mid ? 100 : 66}px, 240px`} alt={p.name} width={240} height={240} decoding="async" />
            <span className="show-name" aria-hidden="true">
              {p.name}
            </span>
            <span className="show-price">{money(p.cents, r.market)}</span>
            {!!p.stores && (
              <span className="show-stores">
                {p.stores > 1 && <span>lowest of </span>}
                {p.stores} {p.stores === 1 ? "store" : "stores"}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
