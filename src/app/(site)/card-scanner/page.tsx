import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ScannerPage } from "@/components/scanner/ScannerPage";
import { SCANNER } from "@/components/scanner/scanner-site";
import { TitleAds } from "@/components/TitleAds";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Magic card scanner for iPhone",
  description: "A free Magic: The Gathering card scanner: point your iPhone at a card, see its market price, keep your collection and price a decklist. Coming to the App Store.",
  alternates: { canonical: `${SITE_URL}/card-scanner` },
};

export default function CardScannerPage() {
  return (
    <div className="page pt-4">
      <Breadcrumbs items={[{ href: "/", label: SITE_NAME }, { label: "Card scanner" }]} />
      <ScannerPage s={SCANNER} ads={<TitleAds />} />
    </div>
  );
}
