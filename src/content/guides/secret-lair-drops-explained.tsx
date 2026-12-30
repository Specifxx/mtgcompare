// Guide: Secret Lair drops explained. What a drop is (only what is certain: Wizards sells them direct for a set window, and stores
// resell them), which drops are newest and when they ship, and the region's cheapest and dearest open drops today, with how many are open
// (more-data.ts openOfType). Dates: Wizards' own production and shipping page (updated 16 December 2026); sale days and prices: BaseMTG's
// schedule; both read 30 December 2026. No sale had a 2027 date then. Update DROPS and READ together.
import Link from "@/components/Link";
import type { RegionInfo } from "@/lib/regions";
import { money, plural } from "@/lib/format";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { GuideBody, guideHref, Lede, LiveBlock, NextLinks, Note, OnDay, productHref, Prose, StackTable, storesPhrase, typeHref, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { CardTable, faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("secret-lair-drops-explained")!;

const READ = "30 December 2026";
const STATUS = "https://secretlair-support.wizards.com/hc/en-us/articles/5149533669652-Secret-Lair-Production-and-Shipping-Status";
const SCHEDULE = "https://www.basemtg.com/blog/secret-lair-december-2026-drops-schedule";

/** The newest drops, newest first: the day each went on sale, Wizards' price for one drop, and Wizards' US shipping window. */
export const DROPS: readonly { name: string; about: string; sale: string; price: string; ships: string }[] = [
  { name: "Marvel: Doomsdrop", about: "Doctor Doom and Squirrel Girl", sale: "16 Dec 2026", price: "US$29.99, foil US$39.99", ships: "18 Dec 2026 to 18 Mar 2027" },
  { name: "My Arrakis, My Superdrop", about: "Dune", sale: "30 Nov 2026", price: "US$39.99, foil US$49.99; Spice US$59.99", ships: "3 Dec 2026 to 3 Mar 2027" },
  { name: "Set Phasers to Superdrop", about: "Star Trek", sale: "9 Nov 2026", price: "US$29.99, foil US$39.99", ships: "17 Dec 2026 to 17 Mar 2027" },
];

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const cheap = data.byType?.cheapest ?? [];
  const dear = data.byType?.dearest ?? [];
  const n = data.openByType?.["Secret Lair Drop"] ?? cheap.length;
  return {
    intro: (
      <Lede>
        {cheap[0] ? (
          <>
            Secret Lair drops start at <strong>{money(cheap[0].lowestPriceCents, r.market)}</strong> in {r.inName}
            <OnDay iso={data.checked} />, for{" "}
            <Link href={productHref(r, cheap[0])} prefetch={false} className="font-semibold text-brand underline-offset-2 hover:underline">
              {cheap[0].name}
            </Link>
            .{" "}
          </>
        ) : null}
        A drop is a small, themed set of Magic cards that Wizards of the Coast sells directly, for a set window, through its Secret Lair store. Stores sell them too:{" "}
        {storesPhrase(r)} have <strong>{plural(n, "Secret Lair drop")}</strong> open.
      </Lede>
    ),
    sections: [
      {
        id: "newest",
        title: "The newest Secret Lair drops, and the next one",
        body: (
          <>
            <Prose>
              <p>
                <strong>Wizards had not dated the next Secret Lair sale when we looked on {READ}.</strong> These are the last three, with Wizards&rsquo; own price for one drop and when US orders ship.
              </p>
            </Prose>
            <StackTable
              align="left"
              caption="The newest Magic Secret Lair drops: sale day, price from Wizards and US shipping window"
              head={["Drop", "First sold", "Price from Wizards", "Ships in the US"]}
              rows={DROPS.map((d) => ({
                key: d.name,
                th: (
                  <span>
                    <span className="font-semibold">{d.name}</span> <span className="text-muted">({d.about})</span>
                  </span>
                ),
                cells: [d.sale, d.price, d.ships],
              }))}
            />
            <Note>
              Shipping windows from{" "}
              <a href={STATUS} rel="noopener">
                Wizards&rsquo; Secret Lair status page
              </a>
              ; sale days and prices from{" "}
              <a href={SCHEDULE} rel="noopener">
                BaseMTG&rsquo;s schedule
              </a>
              . UK and EU orders ship later. A drop sold out at Wizards can still be open at a store below.
            </Note>
          </>
        ),
      },
      {
        id: "what-it-is",
        title: "What a Secret Lair drop is",
        body: (
          <Prose>
            <p>
              Each drop is a handful of cards in its own art, often with a theme or a collaboration, sold sealed. Many come in foil and non-foil versions at different prices,
              so check which one a listing is. A drop holds cards, not booster packs, so it has no price per pack.
            </p>
          </Prose>
        ),
      },
      {
        id: "cheapest",
        title: "The cheapest Secret Lair drops today",
        live: true,
        body: (
          <>
            <LiveBlock r={r} checked={data.checked}>
              <CardTable r={r} caption={`The cheapest Secret Lair drops in ${r.inName} today`} products={cheap} perPack={false} />
            </LiveBlock>
            {typeHref(r, "secret-lair") && <NextLinks links={[{ href: typeHref(r, "secret-lair")!, label: `Every Secret Lair drop in ${r.inName}`, icon: "arrow-right" }]} />}
          </>
        ),
      },
      {
        id: "dearest",
        title: "The dearest open today",
        body: (
          <LiveBlock r={r} checked={data.checked}>
            <CardTable r={r} caption={`The dearest open Secret Lair drops in ${r.inName} today`} products={dear} perPack={false} />
          </LiveBlock>
        ),
      },
      faqSection([
        { q: "What is a Magic Secret Lair drop?", a: "A small, themed set of Magic cards that Wizards of the Coast sells directly through its Secret Lair store for a set window; stores resell them sealed." },
        { q: `How much is a Secret Lair drop in ${r.inName}?`, a: cheap[0] ? `From ${money(cheap[0].lowestPriceCents, r.market)} today at the stores MTG Compare checks, with ${n} drops open.` : "None is in stock at the stores we compare right now." },
        { q: "When is the next Secret Lair drop?", a: `Wizards had given no date for the next sale on ${READ}. The newest one, Marvel: Doomsdrop, first sold on 16 December 2026.` },
        { q: "Are foil and non-foil versions the same drop?", a: "They are the same cards in different finishes, sold as separate products at their own prices." },
      ]),
      whereToBuy(r, { tcg: { query: "Secret Lair", label: "Secret Lair drops" }, links: [{ href: guideHref(r, "magic-sealed-products-explained"), label: "Every kind of sealed product" }] }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
