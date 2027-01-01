// Guide: the Nauctis card gallery (2026-12-30, owner: "a card gallery that has pretty much all the leaks ... formatted in a much nicer
// way ... they need to capture SEO terms"). The pictures and the cards' words come from data/launch/nauctis.json (scripts/launch-cards.ts,
// daily), so the page fills itself through January's previews. One page in Google: the US copy (index.ts guideHome).
//
// Leaks: names only, as text, with where they were reported. Pictures of cards Wizards has not shown are never copied here.
//
// Facts, read 30 December 2026: Wizards' "Collecting Nauctis: The Sunken Realm" (dates, frames and their numbers); Draftsim's two Nauctis
// spoiler pages, main set and Commander (which cards were seen early; reprints left out); the mechanics are from the MagicCon: Atlanta
// panel as NerdSnack reported it.
import { dayMonthYear } from "@/lib/format";
import { launchGallery } from "@/lib/launch-data";
import type { RegionInfo } from "@/lib/regions";
import { WIZARDS_COLLECTING_NAUCTIS } from "../nauctis";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { GuideBody, guideHref, Lede, LiveBlock, NextLinks, Prose, StackTable, whereToBuy, type BodyProps, type GuideOutline } from "./kit";
import { CardTable, faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("nauctis-card-gallery")!;
export const NAUCTIS_CARD_SETS = ["nauctis-the-sunken-realm", "commander-nauctis-the-sunken-realm"];
const RELEASE = "2027-02-05";

const LEAKS_READ = "2026-12-30";
/** Seen early and not shown by Wizards on that day. A name leaves the list by itself once the gallery has the card. */
export const NAUCTIS_LEAKS: readonly { name: string; what: string; from: "main" | "deck" }[] = [
  { name: "Apex Extortionist", what: "Creature, Shark Pirate, uncommon", from: "main" },
  { name: "Chordatan Shallows", what: "Land, Reef, common", from: "main" },
  { name: "Deepwater Prowler", what: "Creature, Shark Pirate, common", from: "main" },
  { name: "Disciple of Scales", what: "Creature, Merfolk Druid, uncommon", from: "main" },
  { name: "Kraken Sentinel", what: "Creature, Kraken, uncommon", from: "main" },
  { name: "Restrained Brute", what: "Creature, Shark Berserker, uncommon", from: "main" },
  { name: "Ship in a Bottle", what: "Artifact, uncommon", from: "main" },
  { name: "Vengeful Monstrosity", what: "Creature, Octopus, uncommon", from: "main" },
  { name: "Unflinching Shark", what: "Creature, Shark Pirate", from: "deck" },
  { name: "Feastmount Arbiter", what: "Creature, Shark Sorcerer", from: "deck" },
  { name: "Spawn of Kalekao", what: "Legendary Creature, Shark", from: "deck" },
  { name: "Riptide Rider", what: "Creature, Shark Pirate", from: "deck" },
  { name: "Wobbegong", what: "Creature, Shark Shapeshifter", from: "deck" },
  { name: "Chum Casters", what: "Creature, Shark Pirate", from: "deck" },
  { name: "Captain of the Onslaught", what: "Creature, Shark Pirate", from: "deck" },
  { name: "Thrashing Triad", what: "Creature, Shark", from: "deck" },
  { name: "Shark Pup", what: "Creature, Shark Pirate", from: "deck" },
  { name: "Harnessed Typhoon", what: "Sorcery", from: "deck" },
  { name: "Carcha, War-Blooded", what: "Legendary Creature, Shark Pirate", from: "deck" },
  { name: "Shredmouth, Captain's Shark", what: "Legendary Creature, Shark", from: "deck" },
  { name: "Catamarine Covenant", what: "Enchantment", from: "deck" },
  { name: "Ral, Charting a Course", what: "Legendary Planeswalker", from: "deck" },
  { name: "Lure of Riches", what: "Sorcery", from: "deck" },
  { name: "Careful Crafter", what: "Creature, Seal Artificer", from: "deck" },
  { name: "Anthrozoan", what: "Artifact Creature, Construct", from: "deck" },
  { name: "Hulldown Artisan", what: "Creature, Seal Artificer", from: "deck" },
  { name: "Ruptra, the Righteous Fury", what: "Legendary Creature, Whale God", from: "deck" },
  { name: "Acolyte of Cambra", what: "Creature, Seal Cleric", from: "deck" },
  { name: "Mobile Emporium", what: "Artifact Creature, Crab Construct", from: "deck" },
  { name: "Pinneon Negotiators", what: "Creature, Seal Advisor", from: "deck" },
  { name: "Gallorte, Hard Bargainer", what: "Legendary Creature, Seal Rogue", from: "deck" },
  { name: "The Cephaloporium", what: "Legendary Creature, Octopus", from: "deck" },
  { name: "Turbulent Fields", what: "Land, Forest Plains", from: "deck" },
  { name: "Maratheon Spectacle", what: "Enchantment", from: "deck" },
  { name: "Commander's Rally", what: "Sorcery", from: "deck" },
  { name: "Synchronized Swim", what: "Sorcery", from: "deck" },
  { name: "Pelagic Standard", what: "Kindred Artifact, Merfolk", from: "deck" },
  { name: "Diluvian Gyreblade", what: "Kindred Artifact, Merfolk Equipment", from: "deck" },
  { name: "Wildwater Druid", what: "Creature, Merfolk Druid", from: "deck" },
  { name: "Tideturner Lyrist", what: "Creature, Merfolk Bard", from: "deck" },
  { name: "Reven's Strategist", what: "Creature, Merfolk Advisor", from: "deck" },
  { name: "Bala, Hammer of Halsia", what: "Legendary Creature, Leviathan", from: "deck" },
  { name: "Captain Hanno Corolean", what: "Legendary Creature, Merfolk Warrior", from: "deck" },
  { name: "Hulking Kelpshell", what: "Creature, Leviathan Crab", from: "deck" },
  { name: "Vivien, Stranders' Hope", what: "Legendary Planeswalker", from: "deck" },
  { name: "Rise from Below", what: "Sorcery", from: "deck" },
  { name: "Relic of Dominance", what: "Artifact", from: "deck" },
  { name: "Lodea, the Storied Grave", what: "Legendary Creature, Whale God", from: "deck" },
  { name: "Incarnation Technique", what: "Sorcery", from: "deck" },
  { name: "Envelop in Darkness", what: "Instant", from: "deck" },
  { name: "Deepdrinker", what: "Creature, Leech Serpent", from: "deck" },
  { name: "Call Forth the Deep", what: "Enchantment", from: "deck" },
  { name: "Beckoned Monstrosity", what: "Creature, Kraken", from: "deck" },
  { name: "Drown in Ink", what: "Sorcery", from: "deck" },
  { name: "Spiny Shipwrecker", what: "Creature, Octopus", from: "deck" },
];
const SOURCE = {
  main: "https://draftsim.com/mtg-spoilers/nauctis/",
  deck: "https://draftsim.com/mtg-spoilers/nauctis-commander/",
};

const SWATCHES = { White: "#f3ecc9", Blue: "#3a8fd6", Black: "#5a5160", Red: "#d9503c", Green: "#3f9a5a", Colorless: "#a9b0b8" };

const FRAMES: readonly [string, string, string][] = [
  ["Ocean panorama", "24", "Salinae 321, Goramou 329, Tecton 341"],
  ["Coral frame", "38", "Calmwater Mentor 281, Goramou 311, Abyssal Lotus 316"],
  ["Borderless rare lands", "7", "Shimmering Citadel 346"],
  ["Sunken treasures Box Toppers", "15 classic cards and 5 new ones", "Crucible of Worlds 345 and 365"],
  ["Japan Showcase", "10", "Salinae 369, Tecton 370"],
  ["Secret Lair Bundle promos", "10", "Salinae 409, Tecton 410"],
];

export function outline(r: RegionInfo, data: GuideData): GuideOutline {
  const g = launchGallery("nauctis", NAUCTIS_CARD_SETS);
  const out = data.today >= RELEASE;
  const shown = new Set((g?.rows ?? []).map((c) => c.name.replace(/,/g, "").toLowerCase()));
  const leaks = NAUCTIS_LEAKS.filter((l) => !shown.has(l.name.replace(/,/g, "").toLowerCase()));
  const want = ["Play Booster Box", "Collector Booster Box", "Bundle", "Commander Deck"];
  const boxes = want.flatMap((t) => (data.byType?.set ?? []).filter((p) => p.productType === t).slice(0, 1));
  return {
    intro: (
      <Lede>
        {g ? (
          <>
            <strong>
              {g.names} Nauctis cards have been shown so far, in {g.cards.length} versions
            </strong>
            , and all of them are below at full size. {leaks.length > 0 && !out ? <>{leaks.length} more names have leaked. </> : null}
          </>
        ) : null}
        Nauctis: The Sunken Realm {out ? "came" : "comes"} out on <strong>5 February 2027</strong>.
      </Lede>
    ),
    gallery: g
      ? {
          cards: g.cards,
          colourLabel: "Color",
          swatches: SWATCHES,
          altSuffix: "Magic: The Gathering Nauctis card",
          label: "Nauctis card gallery",
          note: (
            <>
          Read again every day; last on {dayMonthYear(g.readAt.slice(0, 10))}. Card images and text via{" "}
          <a href="https://scryfall.com/sets/nau" rel="nofollow noopener" className="underline">
            Scryfall
          </a>
          . © Wizards of the Coast.
            </>
          ),
        }
      : undefined,
    sections: [
      ...(leaks.length > 0 && !out
        ? [
            {
              id: "leaks",
              title: "Nauctis leaks: the cards seen early",
              body: (
                <>
                  <Prose>
                    <p>
                      <strong>These names are not confirmed by Wizards of the Coast.</strong> They were seen before their official preview, and the final card can
                      differ. We list the names and where they were reported, and add each picture above once the card is officially shown.
                    </p>
                  </Prose>
                  {(["main", "deck"] as const).map((from) => {
                    const list = leaks.filter((l) => l.from === from);
                    return list.length ? (
                      <div key={from} className="my-6">
                        <h3 className="font-display text-lg font-bold tracking-tight">
                          {from === "main" ? "Main set" : "The four Commander decks"} <span className="text-sm font-normal text-muted">· {list.length} leaked</span>
                        </h3>
                        <ul className="mt-3 grid grid-cols-2 gap-x-4 sm:gap-x-8">
                          {list.map((l) => (
                            <li key={l.name} className="border-t border-line py-2 text-[15px] leading-6">
                              <span className="font-semibold text-ink">{l.name}</span>
                              <span className="block text-sm text-muted">{l.what}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-sm text-muted">
                          Reported by{" "}
                          <a href={SOURCE[from]} rel="nofollow noopener" className="underline underline-offset-2">
                            Draftsim
                          </a>
                          {from === "deck" ? "; reprints are left out" : ""}. List checked {dayMonthYear(LEAKS_READ)}.
                        </p>
                      </div>
                    ) : null;
                  })}
                </>
              ),
            },
          ]
        : []),
      {
        id: "dates",
        title: out ? "Nauctis dates" : "When are more Nauctis cards shown?",
        body: (
          <Prose>
            <p>
              The story starts on 4 January 2027 and most cards should be shown during January. Wizards had not published a day-by-day preview calendar when
              we last looked, on {dayMonthYear(LEAKS_READ)}.
            </p>
            <ul>
              <li>
                <strong>29 January to 4 February:</strong> Prerelease events
              </li>
              <li>
                <strong>2 February:</strong> Magic: The Gathering Arena
              </li>
              <li>
                <strong>5 February:</strong> in stores
              </li>
            </ul>
            <p>
              Dates: <a href={WIZARDS_COLLECTING_NAUCTIS.url} rel="noopener">{WIZARDS_COLLECTING_NAUCTIS.label}</a>.
            </p>
          </Prose>
        ),
      },
      {
        id: "frames",
        title: "Why does the same card appear more than once?",
        body: (
          <>
            <Prose>
              <p>
                <strong>Each special frame has its own collector number.</strong> Pick &ldquo;Special printing&rdquo; in the gallery to see only those.
              </p>
            </Prose>
            <StackTable
              align="left"
              caption="Nauctis special frames"
              head={["Frame", "Cards", "Shown so far"]}
              rows={FRAMES.map(([a, b, c]) => ({ key: a, th: <span className="font-semibold">{a}</span>, cells: [<span key="b">{b}</span>, <span key="c">{c}</span>] }))}
            />
            <Prose>
              <p>Abyssal Lotus also has a textless raised foil version: about 500 were printed, in English, in Collector Boosters only.</p>
            </Prose>
          </>
        ),
      },
      {
        id: "prices",
        title: out ? "Nauctis boxes: today’s cheapest" : "Nauctis pre-orders: today’s cheapest",
        live: true,
        body: (
          <LiveBlock r={r} checked={data.checked}>
            <CardTable r={r} caption={`The cheapest Nauctis products in ${r.inName} today`} products={boxes} empty="No store we compare has a Nauctis product open right now." />
          </LiveBlock>
        ),
      },
      faqSection([
        {
          q: "How many Nauctis cards have been revealed?",
          a: g ? `${g.names} different cards, in ${g.cards.length} versions, as of ${dayMonthYear(g.readAt.slice(0, 10))}.` : "None we can show yet.",
        },
        {
          q: "Does Nauctis have creatures with flying?",
          a: "Not in the main set, the designers said at MagicCon: Atlanta. Its new ability is called Dive.",
        },
        {
          q: "What are the four Nauctis Commander decks?",
          a: "Merfolk Regiment (merfolk), Terrors of the Abyss (sea monsters), Blood in the Water (sharks) and Seal the Deal (seals).",
        },
      ]),
      whereToBuy(r, {
        tcg: { query: "Magic Nauctis Sunken Realm", label: "Nauctis on TCGplayer" },
        links: [{ href: `/${r.region}/preorders/nauctis-the-sunken-realm`, label: "Every Nauctis pre-order price" }],
      }),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return (
    <>
      <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />
      <NextLinks
        links={[
          { href: guideHref(r, "nauctis-commander-decks"), label: "The four Nauctis Commander decks compared", icon: "search" },
          { href: guideHref(r, "nauctis-mechanics-explained"), label: "Nauctis mechanics explained", icon: "search" },
          { href: guideHref(r, "nauctis-mtg-which-product-to-buy"), label: "Which Nauctis product should you buy?", icon: "tag" },
          { href: guideHref(r, "mtg-standard-rotation-2027"), label: "The sets that leave Standard with Nauctis", icon: "calendar" },
        ]}
      />
    </>
  );
}
