import { OutboundLink } from "./OutboundLink";
import { ACCESSORY_PICKS, accessoryUrl, accessoryXmas, showsAccessories, type AccessoryPlacement } from "@/lib/amazon-accessories";
import { AMAZON_DISCLOSURE, REL_AMAZON, amazonRetailer } from "@/lib/amazon";
import type { Region } from "@/lib/regions";

/**
 * (variant "quickview", 2026-12-16: the strip under the quick view's price rows, placement amazon-accessory-quickview.)
 * Card-care picks on the region's Amazon (lib/amazon-accessories.ts, ported from DexCompare), in the page's own card style. No
 * price anywhere (we have none), an "Ad" label, the Associates statement. Renders nothing outside the US, the UK and Canada.
 *   • variant "card" (2026-12-10): four-up grid under the price table, placement amazon-accessory.
 *   • variant "strip" (2026-12-16): one compact row of chips between the buy box and the price table, scrolling sideways on a
 *     phone, placement amazon-accessory-top. Worded as stocking stuffers until 26 Dec.
 */
export function AmazonAccessories({ region, page, className = "", variant = "card", now }: { region: Region; page: string; className?: string; variant?: "card" | "strip" | "quickview"; now?: number }) {
  if (!showsAccessories(region)) return null;
  const placement: AccessoryPlacement = variant === "strip" ? "amazon-accessory-top" : variant === "quickview" ? "amazon-accessory-quickview" : "amazon-accessory";
  const all = ACCESSORY_PICKS.flatMap((p) => {
    const href = accessoryUrl(region, p, placement);
    return href ? [{ p, href }] : [];
  });
  if (!all.length) return null;
  if (variant === "strip" || variant === "quickview") {
    const xmas = accessoryXmas(now);
    return (
      <aside aria-label={xmas ? "Stocking stuffers for collectors" : "Protect your pulls"} className={`card px-4 py-3 ${className}`} data-amazon-accessories={variant}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-sm font-semibold text-ink">{xmas ? "Stocking stuffers for collectors" : "Opening it? Protect your pulls"}</p>
          <p className="text-xs text-muted">Sleeves, holders and binders on {amazonRetailer(region)}</p>
          <span className="ad-pill ml-auto">Ad</span>
        </div>
        <ul className="scroller mt-2 gap-2">
          {all.map(({ p, href }) => (
            <li key={p.key} className="shrink-0">
              <OutboundLink
                href={href}
                rel={REL_AMAZON}
                retailer={amazonRetailer(region)}
                placement={placement}
                amazon={{ product: `accessory:${p.key}`, region, page }}
                className="ad-chip min-h-10 whitespace-nowrap text-sm"
              >
                {p.label} <span className="text-muted">↗</span>
              </OutboundLink>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-[11px] text-muted">{AMAZON_DISCLOSURE}</p>
      </aside>
    );
  }
  const picks = all.slice(0, 4);
  return (
    <aside aria-labelledby="pulls-h" className={`card p-4 sm:p-5 ${className}`} data-amazon-accessories>
      <div className="flex items-baseline justify-between gap-3">
        <p id="pulls-h" className="text-base font-semibold text-ink">
          Protect your pulls
        </p>
        <span className="text-[11px] uppercase tracking-wide text-muted">Ad</span>
      </div>
      <p className="mt-1 text-sm text-muted">Opening this? Sleeve the hits before they get scratched. Each opens on {amazonRetailer(region)}.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {picks.map(({ p, href }) => (
          <li key={p.key}>
            <OutboundLink
              href={href}
              rel={REL_AMAZON}
              retailer={amazonRetailer(region)}
              placement={placement}
              amazon={{ product: `accessory:${p.key}`, region, page }}
              className="block h-full rounded-lg border border-line px-3 py-2.5 hover:border-ink"
            >
              <span className="block text-sm font-semibold text-ink">{p.label}</span>
              <span className="mt-0.5 block text-xs text-muted">{p.note}</span>
              <span className="mt-1.5 block text-xs font-semibold text-ink underline decoration-line underline-offset-2">link</span>
            </OutboundLink>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted">{AMAZON_DISCLOSURE}</p>
    </aside>
  );
}
