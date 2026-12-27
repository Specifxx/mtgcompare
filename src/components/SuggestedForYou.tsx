"use client";
// MTG Compare's tiles for "Suggested for you" (components/SuggestPanel.tsx; rules and test sg1 in lib/suggest-panel.ts, owner
// 2026-12-27). The page's own TCGplayer ad pool (components/TakeoverTcgFeed.tsx, 1 single card to 2 sealed), the sets this visitor
// opened first, never the product whose page this is. US: TCGplayer's own price through the usual tagged link. Elsewhere: a tagged
// search of the visitor's own eBay for the same product, with no price of ours.
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { TCGPLAYER_RETAILER, ebayRetailer, ebaySearchUrl, tcgplayerAffiliateUrl, tilePlacement } from "@/lib/affiliate";
import { isSingle, remix } from "@/lib/ad-singles";
import { tcgAdPrice } from "@/lib/ad-price";
import { parseRegion } from "@/lib/ebay-context";
import { getTcgPool, type TcgPoolTile } from "@/lib/ebay-takeover";
import { claimPromptSlot } from "@/lib/prompt-slot";
import type { Region } from "@/lib/regions";
import { SUGGEST, suggestOrder, withoutThisPage } from "@/lib/suggest-panel";
import { track } from "@/lib/track";
import { xpArm, xpSeen } from "@/lib/xp";
import { NoPopupsForPremium } from "@/components/premium/NoPopupsForPremium";
import { savedRegion } from "./EbayTakeover";
import { SuggestPanel, useSuggest } from "./SuggestPanel";

const TEST = { arm: (id: string) => xpArm(id), seen: (id: string) => xpSeen(id, Date.now(), true) };

function Suggested() {
  const path = usePathname() ?? "/";
  const region: Region = parseRegion(path.split("/")[1]) ?? savedRegion() ?? "us";
  const s = useSuggest(path, TEST);
  // The tiles as last loaded, so a click knows whether it was a single card (its own placement, lib/ad-singles.ts).
  const shown = useRef<TcgPoolTile[]>([]);
  if (!s) return null;
  const ebay = region !== "us";
  return (
    <SuggestPanel
      key={path}
      site="mtg"
      store={ebay ? "ebay" : "tcgplayer"}
      path={path}
      view={s.view}
      claim={() => claimPromptSlot("suggest")}
      load={async () => {
        const rows = withoutThisPage(getTcgPool(), path).filter((t) => t.imageUrl);
        const sealed = suggestOrder(rows.filter((t) => !isSingle(t)), s.seen);
        // eBay's half is sealed only, as every eBay strip is (lib/ad-singles.ts).
        shown.current = (ebay ? sealed.items : remix(rows, () => sealed.items)).slice(0, SUGGEST.MAX);
        return {
          personal: sealed.personal,
          items: shown.current.map((t) => ({
            key: t.slug,
            href: ebay ? ebaySearchUrl(t.name, region, "ebay-suggest") : tcgplayerAffiliateUrl(t.url, region, tilePlacement("tcgplayer-suggest", t)),
            image: t.imageUrl,
            name: t.name,
            price: ebay ? null : tcgAdPrice(t.priceCents, region),
          })),
        };
      }}
      onPick={(i) =>
        ebay
          ? track("buy_click", { retailer: ebayRetailer(region), placement: "ebay-suggest" })
          : track("buy_click", { retailer: TCGPLAYER_RETAILER, placement: tilePlacement("tcgplayer-suggest", shown.current[i]) })
      }
      onEvent={(k, v) => track("suggest", { k, v })}
    />
  );
}

/** Never for Premium members (owner, 2026-12-13): see NoPopupsForPremium. */
export function SuggestedForYou() {
  return (
    <NoPopupsForPremium>
      <Suggested />
    </NoPopupsForPremium>
  );
}
