"use client";

import { useEffect, useState } from "react";
import { OutboundLink } from "./OutboundLink";
import { AU_DIRECT_KEY, AU_DIRECT_NOTE, AU_DIRECT_SHAREDID, auDirectArm, DIRECT_ABROAD, visitorRegion, withSharedId } from "@/lib/au-direct";
import { REL_SPONSORED, TCGPLAYER_RETAILER } from "@/lib/affiliate";

/** The card page's TCGplayer row (lib/au-direct.ts). Server HTML is the plain row; only the browser of a visitor in Australia
 *  (a 50/50 test), Canada or the UK changes it. */
export function AuDirectRow({ href, sub }: { href: string; sub: string }) {
  const [direct, setDirect] = useState<{ note: string | null; sharedId: string } | null>(null);
  useEffect(() => {
    try {
      let tz: string | undefined;
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        /* no Intl time zone */
      }
      const region = visitorRegion(localStorage.getItem("mtg-region"), tz);
      if (region !== "au") {
        setDirect((region && DIRECT_ABROAD[region]) || null);
        return;
      }
      const a = auDirectArm(localStorage.getItem(AU_DIRECT_KEY), Math.random());
      localStorage.setItem(AU_DIRECT_KEY, a);
      setDirect({ note: a === "note" ? AU_DIRECT_NOTE : null, sharedId: AU_DIRECT_SHAREDID[a] });
    } catch {
      /* storage blocked: no test */
    }
  }, []);
  const link = direct ? withSharedId(href, direct.sharedId) : href;
  return (
    <li className="card flex items-center justify-between gap-3 px-4 py-3">
      <span className="min-w-0">
        <span className="block font-semibold">TCGplayer</span>
        <span className="text-xs text-muted">{sub}</span>
        {direct?.note && <span className="block text-xs text-muted">{direct.note}</span>}
      </span>
      <OutboundLink href={link} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="card-tcgplayer" className="btn-buy min-h-11 shrink-0">
        {/market price/.test(sub) ? "View deal" : "Check on TCGplayer"} <span aria-hidden="true">↗</span>
      </OutboundLink>
    </li>
  );
}
