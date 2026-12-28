"use client";

import { retargetHref } from "@/lib/nav";
import { REGIONS } from "@/lib/regions";
import { useSoftRegion } from "../RegionSuggest";
import { WaysIn, type Way } from "./Hero";

/**
 * The landing page's ways in (components/home/Hero.tsx WaysIn), in the visitor's region. The server's HTML has the default region's
 * (`links`, built for it), so they work without script and crawl; in the browser they move to the suggested or picked region with
 * the same labels, so nothing reflows.
 */
export function SoftWaysIn({ links }: { links: Way[] }) {
  const region = useSoftRegion();
  return <WaysIn links={links.map((l) => ({ ...l, href: retargetHref(l.href, region) }))} label={`Popular pages in ${REGIONS[region].inName}`} />;
}
