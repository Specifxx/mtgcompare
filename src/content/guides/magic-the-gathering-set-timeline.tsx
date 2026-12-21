// Guide: every Magic: The Gathering set with sealed product, in release order (Search Recovery, 2026-11-29). Its searches are
// "magic the gathering timeline" (position 5), "mtg sets", "mtg set release dates" and "mtg release schedule", which the pre-order
// calendar (last twelve months only) answers only in part. Everything here is sets.ts: TCGplayer's group dates (Wizards' street
// dates), the series, and the booster lines each set was sold in. The booster history is worked out from those lines, never typed,
// and the open counts are the region's today (more-data.ts setCountsOf).
import type { RegionInfo } from "@/lib/regions";
import { formatRelease, isPreorderSet } from "@/lib/release";
import { SETS, type BoosterLine, type MtgSet } from "@/lib/sets";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { GuideBody, guideHref, Lede, LiveBlock, NextLinks, Prose, StackTable, storesPhrase, whereToBuy, type BodyProps, type GuideOutline, type GuideSection } from "./kit";
import { faqSection, SetLink } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("magic-the-gathering-set-timeline")!;

const LINE: Record<BoosterLine, string> = { play: "Play", draft: "Draft", set: "Set", collector: "Collector", jumpstart: "Jumpstart" };
const linesOf = (s: MtgSet) => (s.boosters?.length ? s.boosters.map((b) => LINE[b]).join(", ") : "No boosters");

/** The first set, oldest first, sold in a booster line: worked out from sets.ts, so it can only say what the list holds. */
export function firstWith(line: BoosterLine, sets: readonly MtgSet[] = SETS): MtgSet | null {
  return [...sets].reverse().find((s) => s.boosters?.includes(line)) ?? null;
}

/** The sets of each year, newest year first, each year's sets newest first (SETS order). */
export function byYear(sets: readonly MtgSet[] = SETS): [string, MtgSet[]][] {
  const m = new Map<string, MtgSet[]>();
  for (const s of sets) {
    const y = s.releaseDate.slice(0, 4);
    m.set(y, [...(m.get(y) ?? []), s]);
  }
  return [...m.entries()];
}

const SERIES_NOTE: Record<string, string> = {
  Standard: "Wizards of the Coast’s premier sets, designed to be drafted and played in the Standard format when they come out.",
  "Universes Beyond": "Sets built on other franchises (games, films, books and TV), from Warhammer 40,000 to Final Fantasy and Star Trek.",
  "Masters & Horizons": "Reprint-heavy Masters and Remastered sets, and the Modern Horizons sets made for older formats.",
  Commander: "Releases made for the Commander format: the Commander Legends and Commander Masters booster sets, and the yearly Commander decks before them.",
  Supplemental: "Everything else with its own sealed line: Jumpstart, Unfinity, Battlebond, Double Feature.",
};

export function outline(r: RegionInfo, data: GuideData, now: Date = new Date()): GuideOutline {
  const counts = data.sets ?? {};
  const upcoming = SETS.filter((s) => isPreorderSet(s.code, now)).reverse();
  const oldest = SETS[SETS.length - 1];
  const newestOut = SETS.find((s) => !isPreorderSet(s.code, now)) ?? null;
  const years = byYear(SETS.filter((s) => !isPreorderSet(s.code, now)));
  const series = [...new Set(SETS.map((s) => s.series))].map((name) => ({ name, n: SETS.filter((s) => s.series === name).length }));
  const play = firstWith("play");
  const setB = firstWith("set");
  const coll = firstWith("collector");
  const ub = [...SETS].reverse().find((s) => s.series === "Universes Beyond") ?? null;
  const thisYear = data.today.slice(0, 4);
  const row = (s: MtgSet) => ({
    key: s.code,
    // A set this region lists nothing of has no page here (a 404): its name is shown unlinked (setCountsOf is the set page's own query).
    th: <SetLink r={r} slug={s.slug} linked={!data.sets || (counts[s.code]?.products ?? 0) > 0}>{s.name}</SetLink>,
    cells: [
      formatRelease(s.releaseDate),
      s.series,
      linesOf(s),
      <span key="n">{counts[s.code]?.open ? `${counts[s.code].open} open` : "—"}</span>,
    ],
  });
  const yearSections: GuideSection[] = years.map(([y, sets], i) => ({
    id: `y${y}`,
    title: `Magic sets of ${y}`,
    ...(i === 0 ? { live: true } : {}),
    body: (
      <LiveBlock r={r} checked={data.checked}>
        <StackTable caption={`Magic: The Gathering sets released in ${y}, with their booster lines and products open in ${r.inName} today`} head={["Set", "English release", "Series", "Boosters", "Open today"]} rows={sets.map(row)} />
      </LiveBlock>
    ),
  }));
  return {
    intro: (
      <Lede>
        Here is every Magic: The Gathering set with its own sealed product since {oldest.name} ({formatRelease(oldest.releaseDate)}): <strong>{SETS.length} sets</strong>, newest
        first, with the booster lines each was sold in and what {storesPhrase(r)} have open of each today.
        {newestOut ? (
          <>
            {" "}
            The newest set out is <strong>{newestOut.name}</strong> ({formatRelease(newestOut.releaseDate)})
            {upcoming[0] ? (
              <>
                , and the next is <strong>{upcoming[0].name}</strong> on {formatRelease(upcoming[0].releaseDate)}
              </>
            ) : null}
            .
          </>
        ) : null}
      </Lede>
    ),
    sections: [
      {
        id: "boosters",
        title: "How Magic’s boosters changed",
        body: (
          <Prose>
            <p>
              Older sets in this list were sold in Draft Boosters.
              {coll ? <> Collector Boosters first appear with {coll.name} ({formatRelease(coll.releaseDate)}).</> : null}
              {setB ? <> Set Boosters were added with {setB.name} ({formatRelease(setB.releaseDate)}), sold beside Draft and Collector Boosters.</> : null}
              {play ? (
                <>
                  {" "}
                  From {play.name} ({formatRelease(play.releaseDate)}) the Play Booster replaced both the Draft and the Set Booster, so a recent set is sold as Play and
                  Collector Boosters.
                </>
              ) : null}
            </p>
            <p>
              This matters when you buy an older box: a &ldquo;booster box&rdquo; of a set from before {play?.name ?? "the Play Booster"} is a Draft or Set Booster box, not a
              Play Booster box, and the two hold different packs. The Boosters column below lists the lines each set was sold in, and{" "}
              <a href={guideHref(r, "how-many-packs-in-magic-products")}>how many packs each box holds</a> has the counts.
            </p>
          </Prose>
        ),
      },
      ...(upcoming.length
        ? [
            {
              id: "upcoming",
              title: "Coming next",
              body: (
                <>
                  <LiveBlock r={r} checked={data.checked}>
                    <StackTable caption="Upcoming Magic sets and their English release dates" head={["Set", "English release", "Series", "Boosters", "Open today"]} rows={upcoming.map(row)} />
                  </LiveBlock>
                  <NextLinks links={[{ href: guideHref(r, "magic-release-dates-preorder-calendar"), label: "Release dates and the pre-order calendar", icon: "calendar" as const }]} />
                </>
              ),
            },
          ]
        : []),
      ...yearSections,
      {
        id: "series",
        title: "The five kinds of Magic set",
        body: (
          <Prose>
            <ul>
              {series.map((s) => (
                <li key={s.name}>
                  <strong>{s.name}</strong> ({s.n} in this list). {SERIES_NOTE[s.name] ?? ""}
                </li>
              ))}
            </ul>
            <p>
              Commander decks are filed under the set they came out with, and sub-sets such as a set’s Commander cards or bonus sheet have no sealed product of their own,
              so neither appears as a row. Secret Lair drops are their own product, explained in{" "}
              <a href={guideHref(r, "secret-lair-drops-explained")}>Secret Lair drops explained</a>.
            </p>
          </Prose>
        ),
      },
      faqSection([
        { q: "What is the newest Magic: The Gathering set?", a: newestOut ? `${newestOut.name}, out in English on ${formatRelease(newestOut.releaseDate)}.` : "No set in our list is out yet." },
        { q: "What is the next Magic set?", a: upcoming[0] ? `${upcoming[0].name}, out in English on ${formatRelease(upcoming[0].releaseDate)}.` : "No upcoming set is in our list right now." },
        { q: `How many Magic sets come out in ${thisYear}?`, a: `${SETS.filter((s) => s.releaseDate.startsWith(thisYear)).length} sets with their own sealed product are dated ${thisYear} in this list, every kind counted.` },
        ...(ub ? [{ q: "When did Universes Beyond sets start?", a: `The earliest Universes Beyond set with its own sealed line in this list is ${ub.name}, ${formatRelease(ub.releaseDate)}.` }] : []),
      ]),
      whereToBuy(r),
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
