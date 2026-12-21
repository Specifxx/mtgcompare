"use client";
import { useEffect } from "react";
import { REL_SPONSORED, TCGPLAYER_RETAILER } from "@/lib/affiliate";
import type { CaseLineData } from "@/lib/case-line";
import { xpSeen } from "@/lib/xp";
import { OutboundLink } from "./OutboundLink";
import { XpShow } from "./Xp";

/** cm1 (lib/case-line.ts, lib/xp.ts): one line under the paid rows for the "line" arm; exposure counted for both arms when it can draw. */
export function CaseLine({ data }: { data: CaseLineData }) {
  useEffect(() => xpSeen("cm1"), [data.slug]);
  return (
    <XpShow id="cm1" arm="line">
      <div data-ad="case-line" data-tier="case" className="px-4 py-2 text-sm sm:px-5">
        <OutboundLink href={data.href} rel={REL_SPONSORED} retailer={TCGPLAYER_RETAILER} placement="case-line" className="group flex min-h-11 items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="font-semibold group-hover:underline">{data.count ? `Case of ${data.count}` : data.name}</span>
            <span className="text-muted">
              : {data.price} at TCGplayer{data.perBox ? ` (≈ ${data.perBox} a box)` : ""}
            </span>
          </span>
          <span className="shrink-0 text-[11px] text-muted">Ad ↗</span>
        </OutboundLink>
      </div>
    </XpShow>
  );
}
