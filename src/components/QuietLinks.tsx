import type { ReactNode } from "react";
import { REL_SPONSORED, type Placement } from "@/lib/affiliate";
import { OutboundLink } from "./OutboundLink";

// The test kit's q1 (lib/xp.ts, owner 2026-12-14: "sometimes we can have paid links in the most subtle of areas and people will be
// happy to click"). Quiet paid links: plain text links in places a reader already looks for "where else" (the jump links, Quick facts,
// the About text), never a button, a tile, a picture or a price of ours, never above or beside the best price. Each is tagged, rel
// sponsored, and carries a small "Ad". Drawn only in the "on" arm (<XpShow>); "off" is the holdout, today's page.

export interface QuietTarget {
  href: string;
  retailer: string;
}

const LINK = "font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink";

/** One quiet text link with its small Ad mark. */
export function QuietLink({ to, placement, children, className = LINK }: { to: QuietTarget; placement: Placement; children: ReactNode; className?: string }) {
  return (
    <>
      <OutboundLink href={to.href} rel={REL_SPONSORED} retailer={to.retailer} placement={placement} className={className}>
        {children}
      </OutboundLink>
      <span className="ml-1 align-[1px] text-[10px] font-normal uppercase tracking-wide text-faint">Ad</span>
    </>
  );
}

/** The jump links' last chip: "On TCGplayer ↗" (or eBay where TCGplayer has nothing to link). */
export function QuietNavChip({ to, label }: { to: QuietTarget; label: string }) {
  return (
    <OutboundLink href={to.href} rel={REL_SPONSORED} retailer={to.retailer} placement="quiet-nav" className="chip min-h-9 whitespace-nowrap">
      {label} <span aria-hidden="true">↗</span>
      <span className="ml-1 text-[10px] font-normal uppercase tracking-wide text-faint">Ad</span>
    </OutboundLink>
  );
}

/** The About text's last sentence: "You can also check it on TCGplayer or browse eBay listings." */
export function QuietAbout({ name, tcg, ebay }: { name: string; tcg: QuietTarget | null; ebay: QuietTarget }) {
  return (
    <p className="mt-3" data-quiet="about">
      {tcg ? (
        <>
          You can also check {name} on{" "}
          <QuietLink to={tcg} placement="quiet-about">
            TCGplayer
          </QuietLink>{" "}
          or browse{" "}
        </>
      ) : (
        <>You can also browse </>
      )}
      <QuietLink to={ebay} placement="quiet-about">
        eBay listings
      </QuietLink>{" "}
      from sellers near you.
    </p>
  );
}
