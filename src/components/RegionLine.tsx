"use client";
// A small region switch for the places a visitor reads prices: under a list page's title, above a product's price rows and in the quick view
// (owner, 2027-01-02: "there should be some more small areas that helps the users switch regions in our websites").
// It opens the same page in the region picked, exactly as the header's switcher does (RegionSwitcher.tsx regionSwitchHref), but it is a menu and
// not links: the header already carries the crawlable ones. The regions are the site's own list, so one added or dropped needs no change here.
import { usePathname } from "next/navigation";
import { REGIONS, REGION_LIST, isRegion, type Region } from "@/lib/regions";
import { gaEvent } from "@/lib/gtag";
import { regionSwitchHref } from "./RegionSwitcher";
import { Flag } from "./Flag";

/** The header switcher's own event, with the place it was pressed. */
function told(from: Region, to: Region, place: string) {
  gaEvent("region_select", { region: to, from, placement: place });
}

/** The flag and name of a region, with the browser's own menu laid over them: 44px to a finger, 32px to the eye. */
export function RegionSelect({ region, place, onPick }: { region: Region; place: string; onPick: (to: Region) => void }) {
  return (
    <label data-region-select={place} title="Change region" className="relative inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-2.5 text-xs font-semibold text-ink transition-colors focus-within:border-ink hover:border-ink/40">
      <Flag code={REGIONS[region].short} />
      {REGIONS[region].name}
      <svg viewBox="0 0 20 20" className="h-3 w-3 text-muted" aria-hidden="true">
        <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <select
        aria-label="Change region"
        value={region}
        onChange={(e) => {
          const to = e.target.value as Region;
          told(region, to, place);
          onPick(to);
        }}
        className="absolute inset-x-0 -inset-y-1.5 w-full cursor-pointer text-base opacity-0"
      >
        {REGION_LIST.map((r) => (
          <option key={r.region} value={r.region}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * "Your region 🇺🇸 United States ▾" on a list, "Prices for" above a product's rows.
 * Nothing on a page with no region of its own: there the header's switcher says it all.
 */
export function RegionLine({ place = "list", className = "mt-3" }: { place?: string; className?: string }) {
  const pathname = usePathname() || "/";
  const region = pathname.split("/")[1];
  if (!isRegion(region)) return null;
  return (
    <div data-region-line={place} className={`flex min-h-8 items-center gap-2 text-sm text-muted ${className}`}>
      <span>{place === "list" ? "Your region" : "Prices for"}</span>
      <RegionSelect region={region} place={place} onPick={(to) => window.location.assign(regionSwitchHref(pathname, to, region))} />
    </div>
  );
}
