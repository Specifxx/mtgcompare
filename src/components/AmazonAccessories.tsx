import { OutboundLink } from "./OutboundLink";
import { ACCESSORY_PICKS, accessoryUrl, showsAccessories } from "@/lib/amazon-accessories";
import { AMAZON_DISCLOSURE, REL_AMAZON, amazonRetailer } from "@/lib/amazon";
import type { Region } from "@/lib/regions";

/**
 * "Protect your pulls" (lib/amazon-accessories.ts, ported from DexCompare 2026-12-10): four card-care picks on the region's
 * Amazon under the price table, in the page's own card style. No price anywhere (we have none), an "Ad" label, the
 * Associates statement. Renders nothing outside the US, the UK and Canada.
 */
export function AmazonAccessories({ region, page, className = "" }: { region: Region; page: string; className?: string }) {
  if (!showsAccessories(region)) return null;
  const picks = ACCESSORY_PICKS.flatMap((p) => {
    const href = accessoryUrl(region, p);
    return href ? [{ p, href }] : [];
  });
  if (!picks.length) return null;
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
              placement="amazon-accessory"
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
