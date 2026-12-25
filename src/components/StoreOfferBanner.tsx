"use client";
// The store's own sale picture on its own store page while its offer runs (lib/store-offers.ts). Same clock rule as the bar:
// drawn from the server's time, read again in the browser, gone when the offer ends. The box keeps the picture's shape.
import { useEffect, useState } from "react";
import { OutboundLink } from "@/components/OutboundLink";
import { REL_SPONSORED } from "@/lib/affiliate";
import { directReferralUrl } from "@/lib/awin";
import { activeStoreOffer } from "@/lib/store-offers";

const host = (u: string) => new URL(u).host;

export function StoreOfferBanner({ market, base, now }: { market: string; base: string; now: number }) {
  const [offer, setOffer] = useState(() => activeStoreOffer(market, now));
  useEffect(() => {
    const read = () => setOffer(activeStoreOffer(market, Date.now()));
    read();
    const t = window.setInterval(read, 60_000);
    return () => window.clearInterval(t);
  }, [market]);
  const shop = offer?.shops.find((s) => host(s.url) === host(base));
  if (!offer || !shop?.banner) return null;
  return (
    <div className="mt-6 max-w-3xl">
      <OutboundLink
        href={directReferralUrl(shop.url) ?? shop.url}
        rel={REL_SPONSORED}
        retailer={`${shop.name} (${offer.market})`}
        placement="store-offer-bar"
        className="block overflow-hidden rounded-xl"
      >
        <img src={shop.banner.src} alt={shop.banner.alt} width={1568} height={523} className="block h-auto w-full" />
      </OutboundLink>
      <p className="mt-1 text-xs text-muted">Ad · {offer.label} until {offer.ends}. {offer.terms}</p>
    </div>
  );
}
