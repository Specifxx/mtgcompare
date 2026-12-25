import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SitePlans } from "@/components/premium/SitePlans";
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from "@/lib/site";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";
import { planPhotos } from "@/lib/plan-photos";

// MTG Compare Premium (owner, 2026-12-25: Bronze, Silver, Gold and Diamond, one page of plans; DECISIONS.md). Static; the browser asks
// the shared Premium service who is signed in. Every price, the cheapest row, the collection and the deals stay free. Premium never
// hides a price row or a buy button. Only what really ships is listed (lib/plan-config.ts).
const DESCRIPTION = `Premium for ${SITE_NAME}: 200 price alerts, a year of collection value history, and Gold tools that show what is selling out and which prices are moving. ${PREMIUM_PRICE_LINE}. Prices, your collection and rising cards stay free.`;
export const metadata: Metadata = {
  title: `${SITE_NAME} Premium: Silver, Gold and Diamond plans`,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/premium` },
};

export default function PremiumPage() {
  return (
    <div className="page py-6 sm:py-8">
      <Breadcrumbs items={[{ href: "/", label: SITE_NAME }, { label: "Premium" }]} />
      <div className="mt-4">
        <SitePlans photos={planPhotos()} />
      </div>
      <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-muted">
        Free for everyone: price alerts and the weekly biggest-drops email. Premium does not change which stores are shown or in what order. Questions?{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a>
      </p>
    </div>
  );
}
