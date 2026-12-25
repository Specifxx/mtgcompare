"use client";
// A partner store's dated sale (lib/store-offers.ts), in the slot of the season's bar (`children`) for the market it sells in.
// Drawn in the server HTML from the server's clock, read again in the browser, so it leaves on time on a page the CDN kept.
// Never a pop-up, never fixed. The ✕ hides it for this visit and does not bring the season's bar up in its place.
import { useEffect, useState, type ReactNode } from "react";
import { OutboundLink } from "@/components/OutboundLink";
import { REL_SPONSORED } from "@/lib/affiliate";
import { directReferralUrl } from "@/lib/awin";
import { activeStoreOffer } from "@/lib/store-offers";

const CLOSED_KEY = "store-offer-closed";

export function StoreOfferBar({ market, now: serverNow, children }: { market: string; now: number; children: ReactNode }) {
  const [offer, setOffer] = useState(() => activeStoreOffer(market, serverNow));
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const read = () => setOffer(activeStoreOffer(market, Date.now()));
    read();
    try {
      if (sessionStorage.getItem(CLOSED_KEY) === "1") setClosed(true);
    } catch {
      /* storage refused: the bar shows */
    }
    // A page left open across the end drops the offer within a minute.
    const t = window.setInterval(read, 60_000);
    return () => window.clearInterval(t);
  }, [market]);
  if (!offer) return <>{children}</>;
  if (closed) return null;
  return (
    <div data-store-offer={offer.id} className="relative" style={{ background: "#eef8ff", color: "#14532d", borderBottom: "1px solid #bfe3f7" }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 pr-11 text-center text-sm">
        <span>
          <span className="mr-2 rounded px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider" style={{ background: "#c0392b", color: "#fff" }}>
            {offer.label}
          </span>
          <b>{offer.title}</b>
          <span style={{ color: "#475569" }}>
            {" "}until {offer.ends}
            {offer.code ? <> · code <b>{offer.code}</b></> : null}
          </span>
        </span>
        <span className="inline-flex items-center gap-x-3">
          {offer.shops.map((s) => (
            <OutboundLink
              key={s.url}
              href={directReferralUrl(s.url) ?? s.url}
              rel={REL_SPONSORED}
              retailer={`${s.name} (${offer.market})`}
              placement="store-offer-bar"
              aria-label={`Shop the sale at ${s.name}`}
              className="py-1 font-semibold underline underline-offset-2"
            >
              <span style={{ color: "#166534" }}>{s.short} →</span>
            </OutboundLink>
          ))}
          <span style={{ fontSize: 9, lineHeight: 1, letterSpacing: "0.05em", textTransform: "uppercase", color: "#64748b" }}>Ad</span>
        </span>
        {offer.terms ? <span className="basis-full text-xs" style={{ color: "#475569" }}>{offer.terms}</span> : null}
      </div>
      <button
        type="button"
        aria-label={`Hide the ${offer.title} offer`}
        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full"
        style={{ color: "#64748b" }}
        onClick={() => {
          try {
            sessionStorage.setItem(CLOSED_KEY, "1");
          } catch {
            /* storage refused: it hides for this page */
          }
          setClosed(true);
        }}
      >
        ✕
      </button>
    </div>
  );
}
