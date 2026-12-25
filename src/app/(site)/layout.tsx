import { SponsorAds } from "@/components/advertise/SponsorAds";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { HolidayStrip } from "@/components/HolidayStrip";
import { SoftRegionSlot } from "@/components/SoftRegionSlot";
import { REGION_LIST } from "@/lib/regions";

// The pages with no region of their own (the landing page, About, the blog, the legal pages) get the whole header too (owner,
// 2026-10-28), for the visitor's region (built for the default one on the server). ONE navigation since 2026-11-13 (owner: "we're
// making things too complicated"): the sidebar that repeated the header's menus down the left of every desktop page is gone; its
// links are the header's mega menus, the menu button's sheet and the footer.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header region={null} />
      {/* The landing page, About and the blog get the sale bar and TCGplayer's sale card too (owner, 2026-11-27: "on every
          single website"), for the default region (the US), as the header is built for it on the server. */}
      {/* Each region's bar, the visitor's shown (owner, 2026-12-25: "it says US for all regions"); the US one in the server's HTML. */}
      <SoftRegionSlot slots={Object.fromEntries(REGION_LIST.map((r) => [r.region, <HolidayStrip key={r.region} region={r.region} />]))} />
      <main id="main" className="relative min-h-[100svh] min-w-0 flex-1">
        {children}
        {/* Advertisers' box (owner, 2026-12-07): approved company ads, drawn in the browser; nothing while there are none. */}
        <SponsorAds site="mtg" />
      </main>
      <Footer region={null} />
    </>
  );
}
