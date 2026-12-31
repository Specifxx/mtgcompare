// Which product and set pages Google is asked to read (owner, 2026-12-31: "lets cut down on stuff to make our SEO better - less is more").
//
// Search Console, 90 days to 30 December: of 616 Secret Lair Drop pages Google showed 42, 170 times in all, for one click; of 101 pages of a set from before
// 2023 outside the US it showed 18, and of 320 products of those sets outside the US 42, for one click. Those pages say noindex to Google by name only
// (lib/seo.ts "google"): they stay live, linked and open to Bing, ChatGPT and every other engine, and are left out of /sitemap.xml and of hreflang.
//
// Rules by type and release date only, never today's stock or price, so a page never flips. EARNED is a frozen list: the pages under a rule that
// Google did show (a click, or three impressions) keep their place. The US copies of old sets all stay. Off switch: GOOGLE_CORE_ONLY.
// tests/google-core.test.ts.
import { SET_BY_CODE } from "./sets";

export const GOOGLE_CORE_ONLY: boolean = true;
/** Copies of a set outside the US are for Google only from this release date on. */
export const OTHER_REGIONS_FROM = "2023-01-01";
export const GOOGLE_SKIPS_TYPES: readonly string[] = ["Secret Lair Drop"];

const EARNED: ReadonlySet<string> = new Set([
  "/au/sets/strixhaven-school-of-mages",
  "/au/sets/unfinity",
  "/ca/p/adventures-in-the-forgotten-realms-set-booster-pack",
  "/ca/p/commander-2020-deck-enhanced-evolution",
  "/ca/p/commander-2020-deck-symbiotic-swarm",
  "/ca/p/commander-2020-deck-timeless-wisdom",
  "/ca/p/commander-2021-deck-witherbloom-witchcraft",
  "/ca/p/commander-legends-battle-for-baldurs-gate-party-time-commander-deck",
  "/ca/p/dominaria-united-draft-booster-pack",
  "/ca/p/dominaria-united-set-booster-box",
  "/ca/p/double-masters-2022-collector-booster-box",
  "/ca/p/ikoria-lair-of-behemoths-collector-booster-box",
  "/ca/p/innistrad-crimson-vow-collector-booster-box",
  "/ca/p/innistrad-crimson-vow-set-booster-box",
  "/ca/p/kaldheim-bundle",
  "/ca/p/kaldheim-collector-booster-pack",
  "/ca/p/kamigawa-neon-dynasty-collector-booster-box",
  "/ca/p/secret-lair-drop-explosion-sounds-non-foil-edition",
  "/ca/p/secret-lair-drop-secret-lair-x-marvels-deadpool-non-foil-edition",
  "/ca/p/secret-lair-ultimate-edition-box",
  "/ca/p/secret-lair-x-uncharted-non-foil-edition",
  "/ca/p/the-brothers-war-bundle",
  "/ca/p/ultimate-masters-draft-booster-box",
  "/ca/p/unfinity-collector-booster-box",
  "/ca/p/war-of-the-spark-draft-booster-pack",
  "/ca/p/war-of-the-spark-prerelease-pack",
  "/ca/p/warhammer-40-000-necron-dynasties-commander-deck",
  "/ca/sets/commander-2019",
  "/ca/sets/commander-legends",
  "/ca/sets/double-masters-2022",
  "/ca/sets/innistrad-midnight-hunt",
  "/ca/sets/strixhaven-school-of-mages",
  "/ca/sets/zendikar-rising",
  "/eu/sets/dominaria-united",
  "/eu/sets/innistrad-crimson-vow",
  "/eu/sets/warhammer-40-000",
  "/uk/p/innistrad-crimson-vow-collector-booster-box",
  "/uk/p/warhammer-40-000-tyranid-swarm-commander-deck",
  "/uk/p/zendikar-rising-collector-booster-box",
  "/uk/sets/the-brothers-war",
  "/uk/sets/unfinity",
  "/us/p/secret-lair-drop-artist-series-alayna-danner-traditional-foil-edition",
  "/us/p/secret-lair-drop-back-in-my-day-traditional-foil-edition",
  "/us/p/secret-lair-drop-featuring-gene-luen-yang-traditional-foil-edition",
  "/us/p/secret-lair-drop-lil-legends-rainbow-foil-edition",
  "/us/p/secret-lair-drop-notebook-genius-traditional-foil-edition",
  "/us/p/secret-lair-drop-omens-of-chaos-traditional-foil-edition",
  "/us/p/secret-lair-drop-secret-lair-x-marvels-iron-man-non-foil-edition",
  "/us/p/secret-lair-drop-secret-lair-x-masters-of-the-universe-sold-separately-traditional-foil-ed",
  "/us/p/secret-lair-drop-secret-lair-x-my-little-pony-the-lands-of-equestria-non-foil-edition",
  "/us/p/secret-lair-drop-secret-lair-x-stardew-valley-welcome-to-stardew-valley-non-foil-edition",
  "/us/p/secret-lair-drop-tobys-journey-by-gary-baseman-traditional-foil-edition",
  "/us/p/secret-lair-x-dune-deserts-of-arrakis-non-foil",
]);

const oldAbroad = (region: string, setCode: string | null | undefined): boolean => {
  const day = setCode ? SET_BY_CODE.get(setCode)?.releaseDate : undefined;
  return region !== "us" && !!day && day < OTHER_REGIONS_FROM;
};

/** Whether Google is asked to read /<region>/p/<slug>, on top of lib/index-tiers.ts. */
export function googleReadsProduct(region: string, p: { slug: string; productType: string; setCode: string | null }): boolean {
  if (!GOOGLE_CORE_ONLY || EARNED.has(`/${region}/p/${p.slug}`)) return true;
  return !GOOGLE_SKIPS_TYPES.includes(p.productType) && !oldAbroad(region, p.setCode);
}

/** Whether Google is asked to read /<region>/sets/<slug>. */
export function googleReadsSet(region: string, s: { slug: string; code: string }): boolean {
  return !GOOGLE_CORE_ONLY || EARNED.has(`/${region}/sets/${s.slug}`) || !oldAbroad(region, s.code);
}
