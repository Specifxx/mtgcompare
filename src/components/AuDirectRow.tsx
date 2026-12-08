"use client";

import { useEffect, useState } from "react";
import { OutboundLink } from "./OutboundLink";
import { AU_DIRECT_KEY, AU_DIRECT_NOTE, AU_DIRECT_SHAREDID, auDirectArm, visitorRegion, withSharedId, type AuDirectArm } from "@/lib/au-direct";
import { REL_SPONSORED, TCGPLAYER_RETAILER } from "@/lib/affiliate";

/** The card page's TCGplayer row (lib/au-direct.ts). Server HTML is the plain row; only an Australian visitor's browser changes it. */
export function AuDirectRow({ href, sub }: { href: string; sub: string }) {
  const [arm, setArm] = useState<AuDirectArm | null>(null);
  useEffect(() => {
    try {
      let tz: string | undefined;
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        /* no Intl time zone */
      }
      if (visitorRegion(localStorage.getItem("mtg-region"), tz) !== "au") return;
      const a = auDirectArm(localStorage.getItem(AU_DIRECT_KEY), Math.random());
      localStorage.setItem(AU_DIRECT_KEY, a);
      setArm(a);
    } catch {
      /* storage blocked: no test */
    }
  }, []);
  const link = arm ? withSharedId(href, AU_DIRECT_SHAREDID[arm]) : href;
  return (
    <li className="card flex items-center justify-between gap-3 px-4 py-3">
      <span className="min-w-0">
        <span className="block font-semibold">TCGplayer</span>
        <span className="text-xs text-muted">{sub}</span>
        {arm === "note" && <span className="block text-xs text-muted">{AU_DIRECT_NOTE}</span>}
      </span>
      <OutboundLink href={link} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="card-tcgplayer" className="btn-ghost min-h-11 shrink-0">
        View on TCGplayer <span aria-hidden="true">↗</span>
      </OutboundLink>
    </li>
  );
}
