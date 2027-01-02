// Site-wide constants. SITE_URL is the canonical origin (no trailing slash):
// every canonical, hreflang, JSON-LD, robots and sitemap URL is built on it, so
// a wrong value here is a wrong value in every one of them. NEXT_PUBLIC_SITE_URL
// in Vercel overrides the default; DEPLOY.md, "Domains" says what to set.
export const SITE_NAME = "MTG Compare";
export const SITE_URL = normaliseOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? "https://mtgcompare.app";
// The mailbox the footer, contact, terms and privacy pages (and the scrapers' From header) give: the Compare Empire
// family inbox, compareempire@gmail.com, for every site without its own (owner, 2026-11-01: "the sites that they don't,
// just use compareempire@gmail.com"). NEXT_PUBLIC_CONTACT_EMAIL overrides it.
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "compareempire@gmail.com";
export const CONTACT_EMAIL_SET: string | null = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;
export const SITE_TAGLINE = "Magic: The Gathering sealed prices and stock, compared across independent stores.";

// Who runs the site, for the Terms and the footer. Set NEXT_PUBLIC_OPERATOR in
// Vercel to the trading name (a person or a company); until then the site name
// stands in. Nothing here invents a legal entity or an address.
// Wizards of the Coast's Fan Content Policy wording, shown in the footer and on /about.
export const FAN_CONTENT_DISCLAIMER = `${SITE_NAME} is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.`;

export const OPERATOR = process.env.NEXT_PUBLIC_OPERATOR?.trim() || SITE_NAME;

// The owner's other sites: lib/family-network.ts (FAMILY_SITES), shared by every Compare Empire site.

// This site's own never-expiring invite to the family's Discord hub "TCG Deals & Restocks" (lands in #magic), so the
// server's Invites list counts the members MTG Compare brings (owner, 2026-11-20: grow the Discord). DECISIONS.md 2026-11-20.
export const DISCORD_INVITE = "https://discord.gg/6pTeNX8Y5k";
/** Our Instagram (owner, 2026-11-29): one account for every card game. */
export const INSTAGRAM = "https://www.instagram.com/riftcompare/";

// Public profiles for Organization.sameAs. Only profiles the footer already links (AEO, 2026-12-08: answer engines tie a
// brand to its profiles through sameAs; an empty list had left MTG Compare with none). Add one only once it exists.
export const SOCIAL_LINKS: string[] = [INSTAGRAM, DISCORD_INVITE];

// The site's sections under /<region>, as the header's nav, the phone menu and the footer link to them: one list of paths,
// so the three never disagree. Labels differ by place ("Stores" in the nav, "Where to buy" in the menu) and live there.
export type BottomNavMode = "off" | "optin" | "on";
/** The phone bottom nav (components/BottomNav.tsx, DECISIONS.md 2026-11-18): "optin" = only a visitor who opens any page with ?bn=1
 *  sees it (kept in localStorage; ?bn=0 clears it); "on" = every phone visitor; "off" = the rollback (ignores ?bn=1 too). */
export const BOTTOM_NAV: BottomNavMode = "on";

export const SECTION_PATHS = {
  deals: "/deals",
  blackFriday: "/black-friday",
  cyberMonday: "/cyber-monday",
  boxingDay: "/boxing-day",
  januarySales: "/january-sales",
  lunarNewYear: "/lunar-new-year",
  thisWeek: "/this-week",
  backInStock: "/back-in-stock",
  priceMoves: "/price-moves",
  market: "/market",
  outOfPrint: "/out-of-print",
  sealed: "/sealed",
  compareSealed: "/compare-magic-sealed-prices",
  cases: "/type/play-booster-box-cases",
  boosterBoxes: "/type/play-booster-boxes",
  collectorBoxes: "/type/collector-booster-boxes",
  bundles: "/type/bundles",
  commanderDecks: "/type/commander-decks",
  secretLair: "/type/secret-lair",
  perPack: "/cheapest-packs",
  sets: "/sets",
  releases: "/releases",
  guides: "/guides",
  budget: "/budget",
  tools: "/tools",
  daily: "/daily",
  stores: "/stores",
} as const;
export type SectionKey = keyof typeof SECTION_PATHS;

/** "/au" + a section's path: `sectionHref("au", "deals")` → "/au/deals". */
export function sectionHref(region: string, key: SectionKey): string {
  return `/${region}${SECTION_PATHS[key]}`;
}

/** "https://mtgcompare.app/" → "https://mtgcompare.app"; garbage → null. */
function normaliseOrigin(v: string | undefined): string | null {
  if (!v) return null;
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.origin;
  } catch {
    return null;
  }
}

// A production build whose canonical host is not the host it deploys to
// tells every crawler to index some other site. Say so in the build log, loudly,
// but never throw: a mis-set variable must not take the site down.
if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  const deployed = process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, "").toLowerCase();
  const canonical = new URL(SITE_URL).host.toLowerCase();
  if (deployed !== canonical) {
    console.error(
      `\n[site] NEXT_PUBLIC_SITE_URL is ${SITE_URL} but this production deployment serves ${deployed}.\n` +
        `[site] Every canonical/hreflang/sitemap URL will point at ${canonical}. Fix NEXT_PUBLIC_SITE_URL in Vercel (DEPLOY.md, "Domains").\n`,
    );
  }
}
