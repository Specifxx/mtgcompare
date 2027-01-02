import { AppStoreBadge } from "@/components/AppStoreBadge";
import Link from "@/components/Link";
import { COUNTRY_GUIDE } from "@/content/guides/country-prices";
import { REGION_LIST, REGIONS, type Region } from "@/lib/regions";
import { menuSets } from "@/lib/release";
import { SET_BY_CODE } from "@/lib/sets";
import { CONTACT_EMAIL, DISCORD_INVITE, INSTAGRAM, FAN_CONTENT_DISCLAIMER, OPERATOR, SITE_NAME, sectionHref, type SectionKey } from "@/lib/site";
import { AMAZON_DISCLOSURE, AMAZON_TRADEMARK } from "@/lib/amazon";
import { LogoMark } from "./Logo";
import { footerSeoSections } from "./seo/HubLinks";
import { RateUsLink } from "./site-reviews/SiteReviews";
import { Flag } from "@/components/Flag";
import { FeedbackAsk } from "@/components/FeedbackAsk";
import { DiscordCta } from "@/components/DiscordCta";

type FooterLink = { href: string; label: string };

/** The footer's link columns. Region pages get Shop, Latest sets, Explore and MTG Compare; pages with no region, Regions and MTG Compare. Pure (no database). */
export function footerColumns(region: Region | null, listed?: ReadonlySet<string> | null): { title: string; links: FooterLink[] }[] {
  // Nine links, not fifteen (2026-11-19, core-update quality pass: fewer links on every page). The rest stay one click
  // away from /about, /contact and the header.
  const site: FooterLink[] = [
    { href: "/about", label: "About & how it works" },
    { href: "/how-we-pick-stores", label: "How we pick stores" },
    { href: "/price-report", label: "Price report" },
    { href: "/methodology", label: "Methodology" },
    { href: "/blog", label: "Blog" },
    { href: "/collection", label: "My collection" },
    { href: "/contact", label: "Contact" },
    { href: "/advertise", label: "Advertise" },
    { href: "/advertise#use-our-prices", label: "Use our prices" },
    { href: "/contact#suggest", label: "Suggest a store" },
    { href: "/affiliate-disclosure", label: "Affiliate disclosure" },
    { href: "/terms", label: "Terms" },
    { href: "/privacy", label: "Privacy" },
  ];
  if (!region) {
    return [
      { title: "Regions", links: [...REGION_LIST.map((r) => ({ href: `/${r.region}`, label: r.name })), { href: COUNTRY_GUIDE.path, label: "Prices by country" }] },
      { title: "MTG Compare", links: site },
    ];
  }
  const s = (key: SectionKey, label: string) => ({ href: sectionHref(region, key), label });
  return [
    {
      title: "Shop",
      links: [s("boosterBoxes", "Play Booster Boxes"), s("collectorBoxes", "Collector Booster Boxes"), s("bundles", "Bundles"), s("commanderDecks", "Commander decks"), s("secretLair", "Secret Lair"), s("perPack", "Cheapest boxes & packs")],
    },
    // The newest released set first, the one on pre-order second (release.ts featureOrder): never a pre-order at the top.
    { title: "Latest sets", links: menuSets(6, undefined, listed).map((c) => SET_BY_CODE.get(c)!).map((set) => ({ href: `/${region}/sets/${set.slug}`, label: set.name })) },
    {
      title: "Explore",
      links: [s("deals", "Deals"), s("compareSealed", "Compare sealed prices"), s("backInStock", "Back in stock"), s("market", "The market this week"), s("releases", "Releases"), s("sealed", "All sealed"), s("stores", "Where to buy"), s("guides", "Guides"), s("tools", "Tools")],
    },
    // The region's newest six guides (components/seo/HubLinks), not every one (2026-11-19): the rest are on the guides index.
    ...footerSeoSections(region).filter((sec) => sec.title === "Guides").map((sec) => ({ ...sec, links: sec.links.slice(0, 6) })),
    { title: "MTG Compare", links: site },
  ];
}

/**
 * The site footer: where to go next (by region when the page has one), what the site is, and how it is paid for, in two lines.
 * Static: no database read, so it costs nothing on the pages it closes. Rendered by the [region] and (site) layouts, the 404 and
 * the error page (each after its <main>).
 *
 * The address (CONTACT_EMAIL, compareempire@gmail.com) is shown on every page beside a link to /contact (owner, 2026-10-30 and
 * 2026-11-01: contact information "really clear", the sites without their own inbox on compareempire@gmail.com).
 */
// A footer link: a 40px row on a phone (32px from sm), and a title that wraps keeps 6px above and below it, so two long guide titles
// one under the other read as two links, not one paragraph.
const FOOT_LINK = "flex min-h-10 items-center py-1.5 leading-5 text-muted transition-colors hover:text-ink sm:min-h-8";
// The guides (twenty sentence-long titles) get a row of their own under the short columns, set in one, two or three columns as the
// width allows, so most titles fit on a line. As one of four narrow columns they were a ribbon 1,000px tall on a phone and 1,500px on
// a desktop, with the last column pushed onto a row of its own beneath it. The short column after them moves up beside the others
// (dense flow); the HTML's order is unchanged.
const WIDE_COLUMN = "Guides";

export function Footer({ region, listed }: { region: Region | null; listed?: ReadonlySet<string> | null }) {
  const r = region ? REGIONS[region] : null;
  const cols = footerColumns(region, listed);
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      {/* "Was this page useful?" (owner, 2026-11-18: more feedback). One inline line, never a pop-up. */}
      <div className="page pt-8"><FeedbackAsk email={CONTACT_EMAIL} /></div>
      <div className="page pt-6"><DiscordCta href={DISCORD_INVITE} className="max-w-2xl" /></div>
      <div className={`page grid gap-x-6 gap-y-10 py-12 ${r ? "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,3fr)]" : "md:grid-cols-[minmax(0,1.35fr)_minmax(0,1.5fr)]"}`}>
        <div className="max-w-sm">
          <Link href={r ? `/${r.region}` : "/"} className="inline-flex min-h-10 items-center gap-2 font-display text-lg font-extrabold tracking-tight">
            <LogoMark className="h-7 w-7" />
            <span>
              MTG <span className="text-brand">Compare</span>
            </span>
            {r && (
              <span className="ml-1 rounded-full border border-line px-2 py-0.5 font-sans text-xs font-semibold text-muted">
                <Flag code={r.short} /> {r.short}
              </span>
            )}
          </Link>
          <p className="mt-3 text-sm leading-6 text-muted">
            Magic: The Gathering sealed — booster boxes, bundles, Commander decks and more — compared across independent stores, in stock and
            cheapest first.
          </p>
          <p className="mt-4 text-xs leading-5 text-muted">
            eBay and TCGplayer links are affiliate links and are marked where they appear.
            <br />
            No store pays to be listed or to rank.{" "}
            <Link href="/about#money" className="whitespace-nowrap font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
              How we make money&nbsp;→
            </Link>
          </p>
          <p className="mt-2 text-xs leading-5 text-muted" data-amazon-disclosure="">
            {AMAZON_DISCLOSURE} {AMAZON_TRADEMARK}{" "}
            <Link href="/affiliate-disclosure" prefetch={false} className="whitespace-nowrap font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
              Affiliate disclosure
            </Link>
          </p>
          <p className="mt-3 text-xs text-muted">
            <Link href="/contact" prefetch={false} className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
              Contact us
            </Link>
            : <a href={`mailto:${CONTACT_EMAIL}`} className="underline decoration-line underline-offset-2 hover:decoration-ink">{CONTACT_EMAIL}</a>
          </p>
          {/* Our Instagram (owner, 2026-12-25: back to @riftcompare, @tcgprices.app from 29 Nov). A plain
              link, never a prompt. Not one of our sites, so the one-footer-link rule is untouched. */}
          <p className="mt-3 text-xs text-muted">
            <a href={INSTAGRAM} rel="noopener" className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
              Follow @riftcompare on Instagram
            </a>
            : prices, releases and giveaways for every card game.
          </p>
          <AppStoreBadge place="footer" className="-ml-3 mt-3 text-muted" />
        </div>

        <div className={`grid grid-cols-2 gap-x-6 gap-y-8 grid-flow-row-dense ${r ? "sm:grid-cols-4" : ""}`}>
          {cols.map((c) => (
            <nav key={c.title} aria-label={`Footer: ${c.title}`} className={c.title === WIDE_COLUMN ? "col-span-2 sm:col-span-4" : undefined}>
              <h2 className="eyebrow mb-2">{c.title}</h2>
              <ul className={c.title === WIDE_COLUMN ? "gap-x-6 text-sm sm:columns-2 lg:columns-3" : "text-sm"}>
                {c.links.map((l) => (
                  <li key={l.href} className="break-inside-avoid">
                    <Link href={l.href} prefetch={false} className={FOOT_LINK}>
                      {l.label}
                    </Link>
                  </li>
                ))}
                {c.links.some((l) => l.href === "/contact") && (
                  <li>
                    <RateUsLink className={FOOT_LINK}>Rate us</RateUsLink>
                  </li>
                )}
              </ul>
            </nav>
          ))}
        </div>
        {/* One link to the page that lists our other sites (2026-11-08): eight keyword-titled links to them on every page were
            ~9,000 site-wide links between our own sites, the pattern Google's link-spam policy warns about. */}
        <nav aria-label="Sister sites" className={r ? "lg:col-span-2" : "md:col-span-2"}>
          <h2 className="eyebrow mb-2">Compare Empire</h2>
          <p className="text-sm text-muted">
            <Link href="/our-sites" prefetch={false} className="font-semibold hover:text-ink">
              Our other price comparison sites →
            </Link>
          </p>
        </nav>
      </div>

      {r && (
        <div className="page pb-8">
          <nav aria-label="Regions" className="flex flex-wrap items-center gap-2 border-t border-line pt-6">
            <span className="eyebrow mr-1">Regions</span>
            {REGION_LIST.map((x) => (
              <Link
                key={x.region}
                href={`/${x.region}`}
                prefetch={false}
                aria-current={x.region === r.region ? "true" : undefined}
                className={`chip min-h-10 ${x.region === r.region ? "chip-on" : ""}`}
              >
                <Flag code={x.short} /> {x.name}
              </Link>
            ))}
          </nav>
        </div>
      )}

      <div className="border-t border-line">
        <div className="page flex flex-col gap-1 py-5 text-xs leading-5 text-muted sm:flex-row sm:flex-wrap sm:justify-between sm:gap-x-6">
          <p>
            Prices and stock are read from each store about every six hours; the store&rsquo;s own page is final.
            {OPERATOR !== SITE_NAME && ` Operated by ${OPERATOR}.`}
          </p>
          <p>
            {SITE_NAME} is an independent site, not affiliated with Wizards of the Coast, Hasbro or any store it lists. {FAN_CONTENT_DISCLAIMER}
          </p>
          <p>This product uses TCGplayer data but is not endorsed or certified by TCGplayer.</p>
        </div>
      </div>
    </footer>
  );
}
