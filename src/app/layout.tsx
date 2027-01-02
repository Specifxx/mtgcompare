import { APP_STORE_ID } from "@/lib/app-store";
import type { Metadata, Viewport } from "next";
import { CLICK_BAR_SCRIPT } from "@/lib/click-bar";
import { KEEP_PAGE_SCRIPT } from "@/lib/keep-page";
import localFont from "next/font/local";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import { PaidVisitTagger } from "@/components/PaidVisitTagger";
import { TikTokPixel } from "@/components/TikTokPixel";
import { ShareArrival } from "@/components/ShareArrival";
import { QuickView } from "@/components/QuickView";
import { ReturnNudge } from "@/components/ReturnNudge";
import { BottomNav } from "@/components/BottomNav";
import { RateCard } from "@/components/site-reviews/RateCard";
import { SignInCorner } from "@/components/account/SignInCorner";
import { IMPACT_SITE_VERIFICATIONS } from "@/lib/affiliate";
import { ADSENSE_CLIENT } from "@/lib/adsense";
import { BOTTOM_NAV, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import { jsonLd, siteJsonLd } from "@/lib/seo";
import { CHRISTMAS_FESTIVE_LAYER, SEASON_BOOT_SCRIPT } from "@/lib/season";
import { THEME_BOOT_SCRIPT, TH1_IN } from "@/lib/theme";
import { REGION_BOOT_SCRIPT } from "@/lib/regions";
import "./globals.css";
import "@/components/home-ads.css";
import "@/components/plans/plans.css";
import "@/components/plans/member.css";
// The cart list's styles (components/cart): imported here, never from a component, so node tests can load them.
import "@/components/cart/cart.css";
import "@/components/cart/cart-drawer.css";
import "@/components/store-vote.css";
import "@/components/vault/vault.css";
import "@/components/vault/board.css";
import "@/components/site-reviews/site-reviews.css";
import "@/components/plans/day-bar.css";
import { ReturnBeacon } from "@/components/ReturnBeacon";
import { VisitSignals } from "@/components/VisitSignals";
import { AiReferralTracker } from "@/components/AiReferralTracker";
import { XpRoot, XpSeen } from "@/components/Xp";
import { XP_BOOT_SCRIPT } from "@/lib/xp";
import { BX_BOOT_SCRIPT } from "@/lib/bx-boot";
import { BxTracker } from "@/components/BxTracker";
import { ImageFallback } from "@/components/ImageFallback";
import { EbayPopArm } from "@/components/EbayPopArm";
import { EbayTakeover } from "@/components/EbayTakeover";
import { LastLookedBar } from "@/components/LastLookedBar";
import { WelcomeTcg } from "@/components/WelcomeTcg";
import { NavBoost } from "@/components/NavBoost";
import { PartnerRef } from "@/components/PartnerRef";

// Font display is optional, not swap: both faces are preloaded, so a warm visit renders in them from the first paint, and a slow
// first visit keeps the size-adjusted fallback for that page instead of re-wrapping every line when the font lands (that swap
// measured CLS 0.209 on /us/type/booster-boxes; 0 with "optional").
// Empire design v2 "Ledger" (2026-11-27): Geist for words and headings, Geist Mono for figures, bundled (OFL, fonts/Geist-OFL.txt).
const sans = localFont({ src: "./fonts/Geist-Variable.woff2", weight: "100 900", variable: "--font-sans", display: "optional" });
const display = localFont({ src: "./fonts/Geist-Variable.woff2", weight: "100 900", variable: "--font-display", display: "optional" });
const mono = localFont({ src: "./fonts/GeistMono-Variable.woff2", weight: "100 900", variable: "--font-mono", display: "optional" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} — Magic: The Gathering sealed prices & stock`, template: `%s | ${SITE_NAME}` },
  description: SITE_TAGLINE,
  applicationName: SITE_NAME,
  // Safari's own "open in the App Store" banner on an iPhone, once the scanner app is live (lib/app-store.ts).
  itunes: APP_STORE_ID ? { appId: APP_STORE_ID } : undefined,
  // Large image previews and full snippets in Google (Search, Discover, Images), as RiftCompare does.
  // A page that sets its own `robots` (noindex) replaces this whole object.
  robots: { googleBot: { "max-image-preview": "large", "max-snippet": -1 } },
  // Search Console ownership of mtgcompare.app (owner, 2026-10-16); GOOGLE_SITE_VERIFICATION replaces it.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || "N0wgTl_HUriBqcifrYzMsLDL2KYnnzOY7q8AG0XUS_U" },
};

export const viewport: Viewport = {
  // Dark by default (lib/theme.ts); the browser bar follows the default, not a saved light choice.
  themeColor: "#17181d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The season and theme boot scripts below stamp data-season and data-theme on this element before React hydrates; React must not report that.
    <html lang="en" className={`${sans.variable} ${display.variable} ${mono.variable}`} data-festive={CHRISTMAS_FESTIVE_LAYER ? "on" : undefined} suppressHydrationWarning>
      <head>
        {/* A script file that fails to load never blanks the page (lib/keep-page.ts): first, so it hears every failure. */}
        <script dangerouslySetInnerHTML={{ __html: KEEP_PAGE_SCRIPT }} />
        {/* A thin bar from a click on a link to the next page (lib/click-bar.ts). */}
        <script dangerouslySetInnerHTML={{ __html: CLICK_BAR_SCRIPT }} />
        {/* Address-bar search: lets a browser add this site as a search engine (lib/opensearch.ts). */}
        <link rel="search" type="application/opensearchdescription+xml" title="MTG Compare" href="/opensearch.xml" />
        <link rel="alternate" type="application/rss+xml" title={`${SITE_NAME} guides`} href="/feed.xml" />
        {/* Seasonal theme (Halloween, 16-31 October): data-season on <html> from the visitor's own date, before first paint, so the
            one CDN copy of every page serves everyone and the theme goes on 1 November with no deploy. lib/season.ts. */}
        <script dangerouslySetInnerHTML={{ __html: SEASON_BOOT_SCRIPT }} />
        {/* The visitor's own region (owner, 2026-11-01): a person, never a crawler, on another region's page goes to theirs. lib/region-boot.ts. */}
        <script dangerouslySetInnerHTML={{ __html: REGION_BOOT_SCRIPT }} />
        {/* The test kit (lib/xp.ts): each live test's coin, and the CSS that draws the visitor's arm, before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: XP_BOOT_SCRIPT }} />
        {/* Theme (lib/theme.ts): data-theme on <html> from the visitor's saved choice, else th1's arm, else dark, before first paint.
            After the kit's script, which marks data-xp-th1. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        {/* Boxes and cases programme holdout (lib/bx-boot.ts): 80% on, 20% hold, from 22 Dec; `bx-only` blocks hide for the hold. */}
        <script dangerouslySetInnerHTML={{ __html: BX_BOOT_SCRIPT }} />
        {/* Product photos: 96% are on Shopify's CDN, most of the rest on TCGplayer's.
            Warming those two connections is the cheapest LCP win there is. */}
        <link rel="preconnect" href="https://cdn.shopify.com" />
        <link rel="dns-prefetch" href="https://tcgplayer-cdn.tcgplayer.com" />
        {/* Impact / TCGplayer affiliate site-ownership verification. Impact looks for
            the non-standard `value` attribute, so spread it past the meta typing. */}
        {IMPACT_SITE_VERIFICATIONS.map((value) => (
          <meta key={value} {...({ name: "impact-site-verification", value } as React.MetaHTMLAttributes<HTMLMetaElement>)} />
        ))}
        {/* Google AdSense (lib/adsense.ts): only the account meta stays. The AdSense script is gone (owner, 2026-11-18: AdSense is
            off): it was about 250 kB of third-party JavaScript on every page, the largest weight before the first paint on a phone. */}
        {ADSENSE_CLIENT && <meta name="google-adsense-account" content={ADSENSE_CLIENT} />}
      </head>
      <body className="flex min-h-screen flex-col">
        {/* wt1, the winter look (lib/xp.ts): a light snowfall in the top band, shown only with data-xp-wt1="on" (globals.css). */}
        <div className="wt-snow" aria-hidden="true">
          <i />
          <i />
        </div>
        <PartnerRef />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
          Skip to content
        </a>
        {/* Faster page changes on the real URLs: the page starts loading on touch-down, a line on tap (NavBoost.tsx). */}
        <NavBoost />
        {/* Each layout under this one (and the 404 and error pages) draws the Header, its <main> and the Footer itself: the
            footer's links depend on the page's region. */}
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteJsonLd()) }} />
        <QuickView />
        {/* Rate us (owner, 2026-11-03): the corner card, asking only after real use; RiftCompare keeps the ratings. */}
        <RateCard />
        <ReturnNudge />
        <SignInCorner />
        {/* The phone bottom nav (DECISIONS.md 2026-11-18): outside the quick view, browser only, BOTTOM_NAV is its rollback. */}
        {BOTTOM_NAV !== "off" && <BottomNav mode={BOTTOM_NAV} />}
        <SiteAnalytics />
        <PaidVisitTagger />
        {/* Loads nothing unless the visit came from our own TikTok ad (lib/tiktok-pixel.ts). */}
        <TikTokPixel />
        <ShareArrival />
        <ReturnBeacon />
        <VisitSignals products={["p"]} />
        <ImageFallback />
        <BxTracker />
        <AiReferralTracker />
        <XpRoot />
        <XpSeen id="wt1" deep />
        {/* th1, the default theme: only browsers that met it with no saved theme (lib/theme.ts). */}
        <XpSeen id="th1" deep gate={TH1_IN} />
        {/* The eBay stand-out A/B (lib/ebay-pop.ts, 2026-11-19): sets <html data-ebaypop> in the browser. */}
        <EbayPopArm />
        {/* The eBay takeover test (owner, 2026-12-11; lib/ebay-takeover.ts): 11-25 Dec, every visitor once a visit, off switches there. */}
        <EbayTakeover />
        {/* The product just opened, with its eBay and TCGplayer price (owner, 2027-01-01): browser only, never Premium (lib/last-looked.ts). */}
        <LastLookedBar />
        {/* nv1: one pop-up per new visitor, "Shop on TCGplayer", for half of them (owner, 2027-01-01; lib/welcome-tcg.ts). */}
        <WelcomeTcg />
      </body>
    </html>
  );
}
