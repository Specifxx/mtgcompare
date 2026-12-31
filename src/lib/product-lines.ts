// Products read by Wizards' own list: a set's Commander decks, Scene Boxes, named bundles, Prerelease Packs and Theme Decks, the Challenger
// and Starter Commander Decks, and the Secret Lair drops shops name in several ways; then the single products two names lead to
// (SAME_PRODUCT).
//
// Any other product of these types is identified by the words left in its title (signatureTokens in lib/sealed-title.ts), which holds
// while shops use the same words. For these they didn't (22 December 2026): Final Fantasy's Revival Trance deck was sold by 105 listings
// as "Revival Trance" and by 91 as "VI Revival Trance", on two pages that each missed the other's shops; the four Fallout decks had a
// second page for "Out of the Vault", the four PlayStation drops for "PlayStation Superdrop". 520 more deck listings sat on one-shop
// pages, for a misspelling ("Counter Intel") or a hero's name ("(Tidus, Yuna's Guardian)"). So a title that names one of a set's
// products is that product, whatever else it says; one that names two is neither, and neither is one that names none of a whole list
// ("Commander Deck (4 varianten)", "Holiday Scene Box").
//
// The signatures are the ones each product's biggest page already had, so those pages keep their address and the small ones join them.

import type { TypeKey } from "./sealed-title";

/** One product of a line: the words its key is made of, and how shops name it. */
type Named = readonly [signature: string, is: RegExp];

// ── Commander decks ──────────────────────────────────────────────────────────

// Each set's Commander decks, all of them: a set goes in once every deck of it is known. The patterns take the misspellings shops really
// use ("Veloci-Raptor", "Withebloom", "Squirrelled").
const COMMANDER_DECKS: Record<string, readonly Named[]> = {
  trk: [
    ["fury-klingon", /\bk(?:li|il)ngon\b/],
    ["federation-fleet", /\bfederation\b|\bfleet\b/],
    ["landing-party", /\blanding\s*party\b/],
    ["are-borg-we", /\bborgs?\b|\bwe\s*are\s*the\s*bog\b/],
  ],
  mdd: [
    ["hel-lords", /\blords?\s*of\s*hels?\b/],
    ["asgard-gods", /\bgods?\s*of\s*asgard\b/],
    ["academy-strange", /\bstrange\s*academy\b/],
    ["midnight-sons", /\bmidnight\s*sons?\b/],
  ],
  nau: [
    ["merfolk-regiment", /\bmerfol[kf]\b|\bregimen[t]?\b/],
    ["abyss-terrors", /\bterrors?\s*of\s*the\s*abyss?\b/],
    ["seal", /\bseal\s*the\s*deal\b/],
    ["blood-water", /\bblood\s*in\s*the\s*water\b/],
  ],
  fra: [["multiverse-reforged", /\breforged\b/]],
  msh: [
    ["forever-wakanda", /\bwakanda\b/],
    ["fantastic-four", /\bfantas(?:t?ic|tischen)\b/],
    ["assemble-avengers", /\bavenger[sa]?\b/],
    ["doom-prevails", /\bdoom\b/],
  ],
  sos: [
    ["lorehold-spirit", /\blorehold\b/],
    ["artistry-prismari", /\bprisma(?:ri|ry|tic)\b/],
    ["quandrix-unlimited", /\bquandrix\b/],
    ["influence-silverquill", /\bsilverquill?\b/],
    ["pestilence-witherbloom", /\bwh?ith?er?e?l?bloom\b/],
  ],
  tmt: [["power-turtle", /\bturtle\s*power\b/]],
  ecl: [
    ["dance-elements", /\bdance\b|\belement(?:al)?s?\b/],
    ["blight-curse", /\bblight\b/],
  ],
  eoe: [
    ["counter-intelligence", /\bcounter\s*-?\s*intel/],
    ["shaper-world", /\bworld\s*shaper\b/],
  ],
  // By the deck's name, else its hero's, else the game's number alone ("Final Fantasy VII Commander Deck": finalFantasyDeck).
  fin: [
    ["revival-trance", /\brevi(?:v)?al\b|\btrance\b|\bterra\b/],
    ["break-limit", /\blimit\s*break\b|\bcloud\b/],
    ["blitz-counter", /\b(?:counter|konter)\s*blitz\b|\btidus\b/],
    ["scions-spellcraft", /\bscions?\b|\bspellcraft\b|\by'?\s*shtola\b/],
  ],
  tdm: [
    ["jeskai-striker", /\bjeskai\b/],
    ["mardu-surge", /\bmar?du\b/],
    ["arisen-sultai", /\bs[ua]ltai\b/],
    ["abzan-armor", /\ba(?:bz|zb)an\b/],
    ["roar-temur", /\btemur\b/],
  ],
  dft: [
    ["energy-living", /\bliving\s*energy\b/],
    ["eternal-might", /\beternal\s*(?:might|night)\b/],
  ],
  // Sold again beside Reality Fracture as "Foundations Starter Commander Decks".
  fdn: [
    ["ranks-wretched", /\bwretched\s*ranks\b/],
    ["engineering-keen", /\bke(?:en|ep)\s*engineer(?:ing)?\b/],
    ["all-angels-calling", /\bcalling\s*all\s*ang(?:el|le)s\b/],
    ["dragons-reign", /\breign\s*of\s*(?:the\s*)?dragons?\b/],
    ["rex-tramplesaurus", /\btramplesaur[uo]s\b/],
  ],
  dsk: [
    ["death-toll", /\bdeath\s*toll\b/],
    ["jump-scare", /\bjump\s*-?\s*scare\b/],
    ["miracle-worker", /\bmiracle\s*worker\b/],
    ["endless-punishment", /\bendless\s*punishment\b/],
  ],
  blb: [
    ["family-matters", /\bfamili?y\s*matters\b/],
    ["offering-peace", /\bpeace\s*offering\b/],
    ["animated-army", /\banimated\s*army\b/],
    ["away-squirreled", /\bsquirr(?:el)?l?ed\s*away\b/],
  ],
  mh3: [
    ["creative-energy", /\bcreative\s*energy\b/],
    ["graveyard-overdrive", /\bgraveyard\b/],
    ["terrain-tricky", /\btricky\s*terrain\b/],
    ["eldrazi-incursion", /\beldrazi\s*incursion\b/],
  ],
  otj: [
    ["bloom-desert", /\bdess?ert\s*bloom\b/],
    ["most-wanted", /\bmost\s*wanted\b/],
    ["grand-larceny", /\bgrand\s*larceny\b/],
    ["draw-quick", /\bquick\s*-?\s*draw\b/],
  ],
  pip: [
    ["science", /\bscien(?:ce|za)\b/],
    ["caesar-hail", /\bhail\b|\bc(?:ae|ea|e)sare?\b/],
    ["scrappy-survivors", /\bscrapp?y\b|\bsopravvissuti\b|\bdog\s*-?\s*meat\b/],
    ["menace-mutant", /\bmutante?\b|\bmothman\b/],
  ],
  mkm: [
    ["clue-deep-sea", /\bdeep\s*clue\s*sea\b/],
    ["blame", /\bblame\s*game\b/],
    ["deadly-disguise", /\bdeadly\s*disguise\b/],
    ["recon-revenant", /\brevenant\b/],
  ],
  lci: [
    ["ahoy-mateys", /\bahoy\b/],
    ["deep-explorers", /\bexplorers?\s*of\s*the\s*deep\b/],
    ["ramp-tor-veloci", /\bveloci/],
    ["blood-rites", /\bblood\s*rites\b/],
  ],
  who: [
    ["blast-past", /\bblast\s*from\s*the\s*past\b/],
    ["paradox-power", /\bparadox\s*power\b/],
    ["timey-wimey", /\btimey\b/],
    ["evil-masters", /\bmasters?\s*of\s*evil\b/],
  ],
  woe: [
    ["valor-virtue", /\bvirtue\b/],
    ["dominion-fae", /\bfae\s*dominion\b/],
  ],
  cmm: [
    ["party-planeswalker", /\bplaneswalker\s*party\b|\bcommodore\s*guff\b/],
    ["enchantments-enduring", /\benduring\s*enchantments?\b|\banikthea\b/],
    ["sliver-swarm", /\bsliver\s*swarm\b/],
    ["eldrazi-unbound", /\beldrazi\s*unbound\b/],
  ],
  ltr: [
    ["council-elven", /\belven\s*council\b/],
    ["riders-rohan", /\briders\s*of\s*rohan\b/],
    ["fellowship-food", /\bfood\s*(?:&|and)\s*fellowship\b/],
    ["hosts-mordor", /\bhosts?\s*of\s*mordor\b/],
  ],
  mom: [
    ["backup-call", /\bback\s*-?\s*up\b/],
    ["time-tinker", /\btinker\s*time\b/],
    ["cavalry-charge", /\bcavalry\s*charge\b/],
    ["growing-threat", /\bgrowing\s*threat\b/],
    ["convocation-divine", /\bdivine\s*convocation\b/],
  ],
  one: [
    ["rebellion-rising", /\brebellion\s*rising\b/],
    ["corrupting-influence", /\bcorrupting\s*influence\b/],
  ],
  bro: [
    ["banner-burnished-mishra", /\bburnished\s*banner\b/],
    ["alliance-iron-urza", /\biron\s*alliance\b/],
  ],
  "40k": [
    ["forces-imperium", /imperium/],
    ["powers-ruinous", /ruinous/],
    ["dynasties-necron", /necron/],
    ["swarm-tyranid", /tyranid/],
  ],
  dmu: [
    ["painbow", /\bpainbow\b/],
    ["legacy-legends", /\blegend'?s?'?\s*legacy\b/],
  ],
  clb: [
    ["flayarrrs-mind", /\bmind\s*flay/],
    ["party-time", /\bparty\s*time\b/],
    ["dissent-draconic", /\bdraconic\s*dissent\b/],
    ["exile-exit", /\bexit\s*from\s*exile\b/],
  ],
  snc: [
    ["cabaretti-cacophony", /\bcabaretti\b/],
    ["obscura-operation", /\bobscura\b/],
    ["rampage-riveteers", /\brivet(?:eer|err)s?\b/],
    ["bedecked-brokers", /\bbrokers?\b/],
    ["maestros-massacre", /\bmaestros?\b/],
  ],
  neo: [
    ["buckle", /\bbuckle\s*up\b/],
    ["unleashed-upgrades", /\bupgrades?\s*unleashed\b/],
  ],
  vow: [
    ["spirit-squadron", /\bspirit\s*squadron\b/],
    ["bloodline-vampiric", /\bvampiric\s*bloodline\b/],
  ],
  mid: [
    ["undead-unleashed", /\bundead\s*unleashed\b/],
    ["counters-coven", /\bcoven\s*counters?\b/],
  ],
  afr: [
    ["draconic-rage", /\bdraconic\s*rage\b/],
    ["aura-courage", /\baura\s*of\s*courage\b/],
    ["planar-portal", /\bplanar\s*portal\b/],
    ["death-dungeons", /\bdu\s*n?geons?\s*of\s*death\b/],
  ],
  stx: [
    ["witchcraft-witherbloom", /\bwitherbloom\b/],
    ["performance-prismari", /\bprismari\b/],
    ["silverquill-statement", /\bsilverquill\b/],
    ["quandrix-quantum", /\bquan(?:drix|tum)\b/],
    ["legacies-lorehold", /\blorehold\b/],
  ],
  khm: [
    ["elven-empire", /\belven\s*empire\b/],
    ["phantom-premonition", /\bphantom\s*premonition\b/],
  ],
  cmr: [
    ["arm-battle", /\barm\s*for\s*battle\b/],
    ["reap-tides", /\breap\s*the\s*tides?\b/],
  ],
  znr: [
    ["land-wrath", /\bland'?s?\s*wrath\b/],
    ["attack-sneak", /\bsneak\s*attack\b/],
  ],
  iko: [
    ["regiment-ruthless", /\bruthless\s*regiment\b/],
    ["timeless-wisdom", /\btimeless\s*wisdom\b/],
    ["swarm-symbiotic", /\bsymbiotic\s*swarm\b/],
    ["enhanced-evolution", /\benhanced\s*evolution\b/],
    ["arcane-maelstrom", /\barcane\s*ma?el?str?[ou]r?m\b/],
  ],
  c19: [
    ["intellect-mystic", /\bmystic\s*intellect\b/],
    ["genesis-primal", /\bprimal\s*genesis\b/],
    ["faceless-menace", /\bfaceless\s*menace\b/],
    ["merciless-rage", /\bmerciless\s*rage\b/],
  ],
  c18: [
    ["adaptive-enchantment", /\badaptive\s*enchantment\b/],
    ["exquisite-invention", /\bexquisite\s*inventions?\b/],
    ["reality-subjective", /\bsubjective\s*reality\b/],
    ["nature-vengeance", /\bnature'?s?\s*ven?gea?nce\b/],
  ],
};

// The number of the Final Fantasy a deck is from, for the titles that say nothing else. "FF X", "FFXIV", "Final Fantasy 7".
const FINAL_FANTASY_NUMBERS: readonly Named[] = [
  ["revival-trance", /\b(?:ff\s*|final\s*fantasy\s*)(?:vi|6)\b/],
  ["break-limit", /\b(?:ff\s*|final\s*fantasy\s*)(?:vii|7)\b/],
  ["blitz-counter", /\b(?:ff\s*|final\s*fantasy\s*)(?:x|10)\b/],
  ["scions-spellcraft", /\b(?:ff\s*|final\s*fantasy\s*)(?:xiv|14)\b/],
];
// Limit Break is also sold in a "Game Edition", with a code for the video game: another product (TCGplayer 656732) at about twice the price.
const GAME_EDITION = /\bgame\s*edition\b|\bvideo\s*game\b/;

// The Turtles have one deck, so a title that names none is that one ("Teenage Mutant Ninja Turtles Commander Deck Englisch"). Reality
// Fracture has one too, but shops sell the five Foundations decks beside it under its name.
const ONLY_COMMANDER_DECK = new Set(["tmt"]);

function commanderDeck(t: string, set: string): string[] | "several" | null {
  const decks = COMMANDER_DECKS[set];
  if (!decks) return null;
  let hits = decks.filter(([, is]) => is.test(t));
  if (set === "fin") {
    if (!hits.length) hits = FINAL_FANTASY_NUMBERS.filter(([, is]) => is.test(t));
    if (GAME_EDITION.test(t) && hits.every(([sig]) => sig === "break-limit")) return ["break", "game", "limit"];
  }
  if (!hits.length && ONLY_COMMANDER_DECK.has(set)) hits = [decks[0]];
  if (hits.length !== 1) return "several";
  const words = hits[0][0].split("-");
  // "(Minimal Packaging)": the deck in a plain box, which TCGplayer lists and prices apart.
  return /\bminimal\s*packaging\b/.test(t) ? [...words, "minimal", "packaging"] : words;
}

// ── a product under another set's name ───────────────────────────────────────

// A deck's own name says which set it is from when the rest of the title names another, or none: "Strixhaven Commander Deck: Witherbloom
// Pestilence" (rollnplay) and "Strixhaven Codex Bundle Gift" are Secrets of Strixhaven's, not the 2021 set's; the five Foundations decks are
// sold beside Reality Fracture under its name ("MTG Réalité Fracturée – Starter Commander Deck EN – Wretched Ranks"); and the two pairs of
// 60-card Theme Decks go by the deck's name alone ("Eerie Theme Deck", "Standard Theme Deck Pirates"). 22 December 2026.
const SET_BY_PRODUCT: readonly { named: readonly (string | undefined)[]; set: string; is: RegExp }[] = [
  {
    named: ["stx"],
    set: "sos",
    is: /\bprismari\s*artistry\b|\bquandrix\s*unlimited\b|\bsilverquill\s*influence\b|\blorehold\s*spirit\b|\bwitherbloom\s*pestilence\b|\bcodex\b.*\bbundle\b|\bbundle\b.*\bcodex\b/,
  },
  // Draft Night is newer than the 2021 set, which never had one: "Strixhaven - Draft Night" (tokenmtg, US$100, its photo named mtgsos) had a
  // page of its own under School of Mages. Whatever else the title says, so that the old page's own name leads to the right one (mergedPages in
  // lib/focus.ts). 24 December 2026.
  { named: ["stx"], set: "sos", is: /\bdraft\s*night\b/ },
  {
    named: [undefined, "fra"],
    set: "fdn",
    is: /\bcalling\s*all\s*angels\b|\breign\s*of\s*(?:the\s*)?dragons\b|\bkeen\s*engineering\b|\bwretched\s*ranks\b|\btramplesaurus\b/,
  },
  { named: [undefined, "ecl"], set: "sos", is: /^(?=.*\btheme\s*deck).*\b(?:eerie|life\s*-?\s*gain)\b/ },
  { named: [undefined], set: "ecl", is: /^(?=.*\btheme\s*deck).*\b(?:angels|pirates)\b/ },
];

/** The code of the set a title's product is from, where its own name says so and the set the title names (`set`) is another or none. */
export const setByProduct = (title: string, set: string | undefined): string | undefined =>
  SET_BY_PRODUCT.find((s) => s.named.includes(set) && s.is.test(title))?.set ?? set;

// ── Scene Boxes ──────────────────────────────────────────────────────────────

// Sold for the holidays, so half the shops say "Holiday" and half of Final Fantasy's add the game's number. Each list is whole: a title
// that names none of them ("Scene Box (4 Variants)", "Holiday Scene Box") is any of them, except where the set has only one.
const SCENE_BOXES: Record<string, readonly Named[]> = {
  mdd: [
    ["asgard-assault", /\bassault\b/],
    ["at-sanctum-skirmish", /\bskirmish\b/],
  ],
  trk: [
    ["divergent-timeline", /\bdivergent\b/],
    ["enterprise", /\bent[er]+pr[ie]+se\b/],
  ],
  hob: [
    ["crack-plates", /\bcrack\b/],
    ["smaug-treasures", /\bsm(?:au|ua)g\b/],
  ],
  msh: [
    // "(Choose one Heroes or Villans)" names both.
    ["heroes-united", /\bheroe?s?\s*united?\b|\bscene\s*box\s*[-:(]*\s*heroes\b|\bheroes\s*or\s*vill/],
    ["unleashed-villains", /\bvill[ai]+ns?\b/],
  ],
  tla: [
    ["at-dragon-jasmine-tea-time", /\bjasmine?\b|\btea\s*time\b/],
    ["black-invasion-sun", /\bblack\s*s[ou]n\b/],
  ],
  fin: [
    ["at-chaos-garland-shrine", /\bgarland\b/],
    ["alexandria-siege", /\bal(?:ex|ess)andr?i?a\b/],
    ["camp-comrades", /\bcomrades\b|\bcompagni\b/],
    ["children-fate", /\bchildren\s*of\s*(?:the\s*)?fate\b|\bfigli\s*del\s*destino\b/],
  ],
  ltr: [
    ["aragorn-at-deep-helm", /\baragorn/],
    ["fields-gandalf-pelennor", /\bgandalf\b/],
    ["flight-king-witch", /\bwitch\s*-?\s*king\b/],
    ["galadriel-might", /\bgaladriel\b/],
  ],
};
// Marvel's Spider-Man has one, named "Spidey's Spectacular Showdown" on some boxes and "Sensational" on others.
const ONLY_SCENE_BOX: Record<string, string> = { spm: "showdown-spectacular-spidey" };

// ── bundles with a name of their own ─────────────────────────────────────────

// The bundle sold beside a set's plain one. `gift`: Wizards files it under "Gift and Special Bundles" and the set has no other, so a shop's
// "Star Trek Gift Bundle" (35 listings at the price of 199 on the Beam Me Up Bundle's page) is that one. Marvel, The Hobbit, Final Fantasy,
// Modern Horizons 3 and the sets before them have a real Gift Bundle.
const NAMED_BUNDLES: Record<string, { gift?: true; named: readonly Named[] }> = {
  trk: { gift: true, named: [["beam-me", /\bbe[ea]m\s*(?:me\s*)?up\b/]] },
  fra: { gift: true, named: [["lair-secret", /\bsecret\s*lair\b/]] },
  nau: { gift: true, named: [["lair-secret", /\bsecret\s*lair\b/]] },
  mdd: { gift: true, named: [["arcanum", /\bar[ck]anum\b/]] },
  sos: { gift: true, named: [["codex", /\b[ck]odex\b/]] },
  tmt: {
    gift: true,
    named: [
      ["pizza", /\bpizza\b/],
      ["team-turtle", /\bteam\s*-?\s*up\b/],
    ],
  },
  one: { gift: true, named: [["compleat", /\bcompleat\b/]] },
  dsk: { named: [["nightmare", /\bnigh?t?mare\b/]] },
  dft: { named: [["finish-line", /\bfinish\s*line\b/]] },
  fin: { named: [["chocobo", /\bchocobo?x?\b/]] },
};
// A Secret Lair superdrop sold whole is called a bundle too ("Secret Lair Chaos Vault: Reality Fracture Secret Lair Bundle Bundle").
const DROP_BUNDLE = /\bsuper\s*-?\s*drop\b|\bchaos\s*vault\b/;

/** Is this "Gift Bundle" the set's named one? */
export const giftIsNamedBundle = (set: string | undefined): boolean => !!(set && NAMED_BUNDLES[set]?.gift);

function namedBundle(t: string, set: string): string[] | "several" | null {
  const line = NAMED_BUNDLES[set];
  if (!line || DROP_BUNDLE.test(t)) return null;
  // "Nauctis: The Sunken Realm Destiny Bundle" (speldorado, 43.99 euros): half of it is Darkhold Destiny's name, so it names neither set's bundle.
  if (set === "nau" && /\bdestiny\b/.test(t)) return "several";
  const hits = line.named.filter(([, is]) => is.test(t));
  if (hits.length > 1) return "several";
  if (hits.length) return hits[0][0].split("-");
  return line.gift && /\bgift\b/.test(t) ? line.named[0][0].split("-") : null;
}

// ── Prerelease Packs sold by faction ─────────────────────────────────────────

// A set's Prerelease Pack is one product, except where the box itself says which college, clan, family, guild or hero is in it. A title that
// names none of them, or all ("Assorted", "1 Per Person chosen at random"), is any of them: the set's plain page.
const PRERELEASE_KINDS: Record<string, readonly Named[]> = {
  sos: [
    ["lorehold", /\blorehold\b/],
    ["quandrix", /\bquandrix\b/],
    ["prismari", /\bprismari\b/],
    ["witherbloom", /\bwh?ith?er?e?l?bloom\b/],
    ["silverquill", /\bsilverquill?\b/],
  ],
  // Avatar's five say both the hero and the colour, and shops write either.
  tla: [
    ["red-zuko", /\bzuko\b|\bred\b/],
    ["blue-katara", /\bkatara\b|\bblue\b/],
    ["green-toph", /\btoph\b|\bgreen\b/],
    ["azula-black", /\bazula\b|\bblack\b/],
    ["aang-white", /(?<!\bleyenda\s*de\s*)\baang\b|\b(?:white|yellow)\b/],
  ],
  tdm: [
    ["temur", /\btemur\b/],
    ["mardu", /\bmar?du\b/],
    ["jeskai", /\bjeskai\b/],
    ["sultai", /\bs[ua]ltai\b/],
    ["abzan", /\ba(?:bz|zb)an\b/],
  ],
  bro: [
    ["banner-burnished-mishra", /\bmishra'?s?\b/],
    ["alliance-iron-urza", /\burza'?s?\b/],
  ],
  snc: [
    ["riveteers", /\brivet(?:eer|err)s?\b/],
    ["obscura", /\bobscura\b/],
    ["maestros", /\bmaestros?\b/],
    ["cabaretti", /\bcabaretti\b/],
    ["brokers", /\bbrokers?\b/],
  ],
  stx: [
    ["lorehold", /\blorehold\b/],
    ["witherbloom", /\bwitherbloom\b/],
    ["silverquill", /\bsilverquill\b/],
    ["quandrix", /\bquandrix\b/],
    ["prismari", /\bprismari\b/],
  ],
  rna: [
    ["gruul", /\bgruul\b/],
    ["orzhov", /\borzhov\b/],
    ["azorius", /\bazorius\b/],
    ["rakdos", /\brakdos\b/],
    ["simic", /\bsimic\b/],
  ],
  grn: [
    ["selesnya", /\bselesnya\b/],
    ["izzet", /\bizzet\b/],
    ["boros", /\bboros\b/],
    ["golgari", /\bgolgari\b/],
    ["dimir", /\bdimir\b/],
  ],
};

// ── Theme, Challenger and Starter Commander Decks ────────────────────────────

// The two 60-card Theme Decks of a set. A title that names neither, or both ("Angels / Pirates – 1 deck au choix"), is either of them.
const THEME_DECKS: Record<string, readonly Named[]> = {
  sos: [
    ["eerie-theme", /\beerie\b/],
    ["lifegain-theme", /\blife\s*-?\s*gain\b/],
  ],
  ecl: [
    ["angels-theme", /\bangels\b/],
    ["pirates-theme", /\bpirates\b/],
  ],
};

// Every Challenger Deck was made once, so its name is enough where a title leaves out the year or the format ("Challenger Deck – Allied
// Fires"), but for 2022's Dimir Control and Gruul Stompy: one of each for Standard and another for Pioneer.
const CHALLENGER_DECKS: readonly Named[] = [
  ["2018-aggro-challenger-hazoret", /\bhazoret\b/],
  ["2018-challenger-control-second-sun", /\bsecond\s*sun\b/],
  ["2018-challenger-counter-surge", /\bcounter\s*surge\b/],
  ["2018-challenger-rush-vehicle", /\bvehicle\s*rush\b/],
  ["2019-aggro-challenger-lightning", /\blightning\s*aggro\b/],
  ["2019-arcane-challenger-tempo", /\barcane\s*tempo\b/],
  ["2019-assault-challenger-united", /\bunited\s*assault\b/],
  ["2019-challenger-deadly-discovery", /\bdeadly\s*discovery\b/],
  ["2020-adventure-challenger-final", /\bfinal\s*adventure\b/],
  ["2020-allied-challenger-fires", /\ballied\s*fires\b/],
  ["2020-cavalcade-challenger-charge", /\bcava\w+\s*charge\b/],
  ["2020-challenger-ferocity-flash", /\bflash\s*of\s*ferocity\b/],
  ["2021-aggro-challenger-mono-red", /\bmono\s*-?\s*red\s*aggro\b/],
  ["2021-azorius-challenger-control", /\bazorius\s*control\b/],
  ["2021-challenger-dimir-rogues", /\bdimir\s*rogues?\b/],
  ["2021-challenger-green-mono-stompy", /\bmono\s*-?\s*green\s*stompy\b/],
  ["2021-auras-challenger-orzhov-pioneer", /\borzhov\s*auras?\b/],
  ["2021-azorius-challenger-pioneer-spirits", /\bazorius\s*spirits?\b/],
  ["2021-burn-challenger-mono-pioneer-red", /\bmono\s*-?\s*red\s*burn\b/],
  ["2021-challenger-combo-field-lotus-pioneer", /\blotus\s*field\b/],
  ["2022-aggro-challenger-mono-white", /\bmono\s*-?\s*white\s*aggro\b/],
  ["2022-challenger-rakdos-vampires", /\brakdos\s*vampires?\b/],
  ["2022-challenger-humans-orzhov-pioneer", /\borzhov\s*humans?\b/],
  ["2022-challenger-izzet-phoenix-pioneer", /\bizzet\s*ph(?:oe|eo)nix\b/],
  ["2022-challenger-control-dimir", /^(?!.*\bpioneer\b).*\bdimir\s*control\b/],
  ["2022-challenger-control-dimir-pioneer", /^(?=.*\bpioneer\b).*\bdimir\s*control\b/],
  ["2022-challenger-gruul-stompy", /^(?!.*\bpioneer\b).*\bgru[ue]l\s*stompy\b/],
  ["2022-challenger-gruul-pioneer-stompy", /^(?=.*\bpioneer\b).*\bgru[ue]l\s*stompy\b/],
];

// The five Starter Commander Decks of 2022, sold since as "Evergreen". Foundations' five are Commander decks (sealed-title.ts).
const STARTER_COMMANDER_DECKS: readonly Named[] = [
  ["starter-token-triumph", /\btoken\s*triumph\b/],
  ["first-flight-starter", /\bfirs?t?\s*flight\b/],
  ["danger-grave-starter", /\bgrave\s*danger\b/],
  ["chaos-incarnate-starter", /\bchaos\s*incarnate\b/],
  ["destruction-draconic-starter", /\bdra(?:c|g)onn?ic\s*destruction\b/],
];

/** The decks of the two Commander Anthologies, by name. */
export const ANTHOLOGY_DECK =
  /\b(?:heavenly\s*inferno|evasive\s*maneuvers|guided\s*by\s*nature|plunder\s*the\s*graves|built\s*from\s*scratch|devour\s*for\s*power|breed\s*lethality|wade\s*into\s*battle)\b/;

function otherDeck(t: string, set: string | undefined): string[] | "several" | null {
  if (/\bchallenger\b/.test(t)) {
    // One that names no deck is any of its year's ("Challenger Deck 2021"), by its own words.
    const hits = CHALLENGER_DECKS.filter(([, is]) => is.test(t));
    return hits.length === 1 ? hits[0][0].split("-") : hits.length ? "several" : null;
  }
  if (/\bstarter\b/.test(t) && /\bcommander\b/.test(t)) {
    const hits = STARTER_COMMANDER_DECKS.filter(([, is]) => is.test(t));
    return hits.length === 1 ? hits[0][0].split("-") : "several";
  }
  // The two Commander Anthologies, four decks each: "Commander Anthology Volume I", "Commander Anthology 2018 Volume II Set: 4 Decks". One of
  // their decks alone keeps its own words.
  if (/\bcommander'?s?\s*anthology\b/.test(t) && !ANTHOLOGY_DECK.test(t)) return /\b(?:ii|2|2018)\b/.test(t) ? ["anthology", "ii", "volume"] : ["anthology"];
  const themes = set && /\btheme\s*decks?\b/.test(t) ? THEME_DECKS[set] : undefined;
  if (!themes) return null;
  const hits = themes.filter(([, is]) => is.test(t));
  return hits.length === 1 ? hits[0][0].split("-") : ["theme"];
}

// ── Secret Lair drops ────────────────────────────────────────────────────────

// The lines whose drops shops name in several ways: by the game alone, by its subtitle, by a number, with or without the superdrop's name.
// PlayStation's Last of Us drops sat on 16 pages and Dune's two on 17, one of them with 126 listings and the rest with one or two
// (22 December 2026).
interface DropLine {
  is: RegExp;
  /**
   * The other words its titles are written with. A title that says anything else is left to its own words, so a new drop of the line gets a
   * page of its own, and a single card from one of these never lands on the drop's ("Ellie, Vengeful Hunter - Secret Lair x The Last of Us
   * Part II").
   */
  words: string;
  drops: readonly Named[];
  /** The drop that a title naming none of them means. */
  only?: string;
}

const DROP_LINES: readonly DropLine[] = [
  // The seven of October 2025 (magic.wizards.com, "Secret Lair: The PlayStation Superdrop"). "God of War" and "The Last of Us" with no part
  // or name are either of two.
  {
    is: /\bplay\s*sta(?:i?t)?ion\b|\b(?:uncharted|last\s*of\s*us|god\s*of\s*war|tsushima|horizon|zero\s*dawn|forbidden\s*west)\b/,
    words:
      "playstation playstaion saga thieves theives pt one two chasing hope ellie joel carte esclusive path retribution redemption ragnarok " +
      "vengeance zero dawn huntress machines west ghosts shadow shahdow samurai special sets single last part god war horizon",
    drops: [
      ["uncharted", /\buncharted\b/],
      ["i-last-part", /\blast\s*of\s*us\b(?:.*\b(?:part|pt))?[\s:.,#-]*(?:i|0?1|one)\b|\bchasing\s*hope\b/],
      ["ii-last-part", /\blast\s*of\s*us\b(?:.*\b(?:part|pt))?[\s:.,#-]*(?:ii|0?2|two)\b|\bpath\s*of\s*retribution\b/],
      ["god-norse-war", /\b(?:norse|redemption|ragnarok)\b/],
      ["god-greek-war", /\b(?:greek|vengeance)\b/],
      ["forbidden-horizon-into-west", /\bhorizon\b|\bzero\s*dawn\b|\bforbidden\s*west\b/],
      ["ghost-tsushima", /\btsushima\b/],
    ],
  },
  {
    is: /\bdune\b|\barr?akis\b|\bbalance\s*of\s*power\b/,
    // "My Arrakis, My Superdrop: Secret Lair x Dune: Balance of Power … (Special)" (fireanddice, nordiclegends) names the superdrop too.
    words: "dune arrakis arakis desert deserts my special",
    drops: [
      ["balance-dune-power", /\bbalance\s*of\s*power\b|\bdune\s*0?1\b/],
      ["arrakis-deserts", /\bdeserts?\s*of\s*arr?akis\b|\bdune\s*0?2\b/],
      ["dune-spice", /\bspice\b/],
    ],
  },
  {
    is: /\bfallout\b|\bva(?:ul|lu)t\s*33\b|\bnew\s*vegas\b/,
    words: "fallout valut rad i", // "S.P.E.C.I.A.L. - Beyond Vault 33"
    drops: [
      ["33-vault", /\bva(?:ul|lu)t\s*33\b/],
      ["fallout-i", /\bs\.\s*p\.\s*e\.\s*c\.\s*i\.\s*a\.\s*l\b(?!.*\bvault\s*33\b)/],
      ["dog-fallout-greet", /\bgreet\b/],
      ["fallout-vegas-welcome", /\bnew\s*vegas\b/],
      ["boy-fallout-vault", /\bvault\s*boy\b/],
      ["fallout-interest-points", /\bpoints?\s*of\s*interest\b/],
      ["fallout-rad", /\bfallout\s*[:-]?\s*rad\b(?!\s*super)/],
    ],
  },
  // 2020's box held the five enemy fetch lands; Ultimate Edition 2 the ten Pathways, in a black or a grey box that TCGplayer prices apart.
  {
    is: /\bultimate\s*edition\b|\bpathways?\b/,
    words: "ultimate enemy fetch fetches fetchlands lands pathway gray toys",
    drops: [
      ["2-black-ultimate", /^(?=.*\b(?:edition\s*(?:2|ii)|pathways?)\b).*\bblack\b/],
      ["2-grey-ultimate", /^(?=.*\b(?:edition\s*(?:2|ii)|pathways?)\b).*\bgr[ae]y\b/],
      ["2-hidden-pathways-ultimate", /^(?!.*\b(?:black|gr[ae]y)\b).*\b(?:edition\s*(?:2|ii)|pathways?)\b/],
      ["ultimate", /^(?!.*\b(?:edition\s*(?:2|ii)|pathways?)\b)/],
    ],
  },
  {
    is: /\btheros\s*stargazing\b/,
    words: "theros stargazing volume heliod thassa erebos purphoros nylea xenagos",
    drops: [
      ["i-stargazing-theros-vol", /\bvol(?:ume)?\b[\s.:]*(?:i|1)\b/],
      ["ii-stargazing-theros-vol", /\bvol(?:ume)?\b[\s.:]*(?:ii|2)\b/],
      ["iii-stargazing-theros-vol", /\bvol(?:ume)?\b[\s.:]*(?:iii|3)\b/],
      ["iv-stargazing-theros-vol", /\bvol(?:ume)?\b[\s.:]*(?:iv|4)\b/],
      ["stargazing-theros-v-vol", /\bvol(?:ume)?\b[\s.:]*(?:v|5)\b/],
    ],
  },
  // Shops were only sold Friends & Foes (wpn.wizards.com, "Secret Lair x Sonic: Friends and Foes Coming to WPN Stores"), and only Welcome to
  // Stardew Valley (wpn.wizards.com/products/secret-lair-stardew-valley).
  {
    is: /\bsonic\b/,
    words: "sonic hedgehog legends",
    drops: [
      ["foes-friends-sonic", /\bfriends\b/],
      ["adventure-chasing-sonic", /\bchasing\b/],
      ["gear-sonic-turbo", /\bturbo\b/],
    ],
    only: "foes-friends-sonic",
  },
  {
    is: /\bstardew\b/,
    words: "stardew valley velley tba moonlight jellies",
    drops: [
      ["stardew-valley-welcome", /\bwelcome\b/],
      ["life-pelican-stardew-town-valley", /\bpelican\b/],
      ["deep-flicker-stardew-valley", /\bflicker\b/],
    ],
    only: "stardew-valley-welcome",
  },
  // "April Pool's Day" is the day the Deadpool drop was sold, "Marvel 6" its number. "I Fixed It (You're Welcome)" is a later one.
  {
    is: /\bdeadpool\b|\bapril\s*pool|\bfixed\s*it\b|\bmarvel\s*6\b/,
    words: "deadpool marvel april pool pools day",
    drops: [
      ["deadpool-fixed-i-it-party-pool-re-welcome-you", /^(?=.*\bpool\s*party\b).*\bfixed\s*it\b/],
      ["deadpool-fixed-i-it-re-welcome-you", /^(?!.*\bpool\s*party\b).*\bfixed\s*it\b/],
    ],
    only: "deadpool",
  },
];

// Superdrops and licences: a title with nothing else left names no drop ("Secret Lair - Marvel's Spider-Man Superdrop", "Marvel Secret Lair",
// "Secret Lair June Superdrop 2022").
const WHOLE_SUPERDROP = new Set("marvel spider man avatar last airbender final fantasy spongebob squarepants perfectly normal lofi others assorted sets single wpn".split(" "));
// A count, a part or a year, never a card's own number.
const SMALL_NUMBER = /^(?:\d{1,2}|20\d\d)$/;

/**
 * The drop a Secret Lair title names, given the words left of it (signatureTokens): the words that drop is known by, [] when it names a line
 * or a superdrop and no drop, or two, and null when the title's own words are to say which drop it is. Without the finish either way.
 */
export function dropSignature(title: string, words: readonly string[]): string[] | null {
  const line = DROP_LINES.find((l) => l.is.test(title));
  if (!line) return words.every((w) => WHOLE_SUPERDROP.has(w) || SMALL_NUMBER.test(w)) ? [] : null;
  const hits = line.drops.filter(([, is]) => is.test(title));
  const known = new Set([...line.words.split(" "), ...hits.flatMap(([signature]) => signature.split("-"))]);
  if (words.some((w) => !known.has(w) && !SMALL_NUMBER.test(w))) return null;
  if (hits.length === 1) return hits[0][0].split("-");
  return !hits.length && line.only && !/\bsuper\s*-?\s*drop\b/.test(title) ? line.only.split("-") : [];
}

// Words that say which superdrop, shelf, artist or edition a drop came in, never which drop it is. Taken away only when the title still
// names a drop without them: "Avatar: The Last Airbender Superdrop" alone is the superdrop, and "Extra Life 2022" is a drop.
const SEASON = "(?:winter|spring|summer|fall|autumn|festive|holiday|secretversary|january|february|march|april|may|june|july|august|september|october|november|december)";
const DROP_LABELS: readonly RegExp[] = [
  new RegExp(`\\b(?:20\\d\\d\\s*)?(?:${SEASON}\\s*)?(?:20\\d\\d\\s*)?super\\s*-?\\s*drops?\\b(?:\\s*series\\b|\\s*20\\d\\d\\b)*`, "g"),
  /\b(?:our\s*)?boss\s*is\s*on\s*vacation(?:\s*super\s*-?\s*drop)?\b/g,
  /\bchaos\s*vault\b/g,
  /\bsecretversary(?:\s*20\d\d)?\b/g,
  /[(\[]?\s*\bwpn(?:\s*store)?\s*(?:exclusive|only)\b(?:\s*20\d\d)?\s*[)\]]?/g,
  /\b(?:showcase|artist\s*series|special\s*guest|featuring|introducing)\b/g,
  /\bsecret\s*lair\s*series\b|\bx\s*series\b|\bcollector'?s?\s*drop\b/g,
  /\bextra\s*life(?:\s*20\d\d)?\b/g,
  /\bmarvel'?s?\b/g,
  /\b(?:standard|normal|limited|reg)\b\.?\s*(?:edition|edt)\b|-\s*normal\s*$/g,
  // The shelf code, and the year papajoeys puts in front: "SLD: Secret Lair x Horizon", "2026 Magic: The Gathering Secret Lair x Dune".
  /\bsld\b|^\s*20\d\d(?=\s*(?:magic|mtg)\b)/g,
  // What is in it: "(5 cards)", "– 8 English Foil Cards", ", 5 Full-Art Basic Land Trading Cards".
  /[-,(\[]\s*\d+\s*(?:[a-z-]+\s+){0,6}cards?\b\s*[)\]]?/g,
];

// One drop's name as shops write it.
const DROP_NAMES: readonly (readonly [RegExp, string])[] = [
  [/\bbob\s*ross\b(?=.*\bhappy\s*little\b)|(?<=\bhappy\s*little\b.*)\bbob\s*ross\b/g, " "],
  [/\bheat\s*of\s*the\s*mountain\b/g, "heart of the mountain"],
  [/\bfurbys\b/g, "furby"],
  // Two drops of the same five words: "Dogs Are Better Than Cats" keeps them (Chaos Vault, March 2025).
  [/\bcats\s*are\s*better\s*than\s*dogs\b/g, "cats over dogs"],
  [/\bsaturday\s*morning\s*d(?:and|n)?d\b/g, "saturday morning"],
  [/\bair\s+bender\b/g, "airbender"],
  // "Li'l'est Planeswalkers", "Lil'l'est Walkers" and plain "Li'l'est" (videogametrader).
  [/\bli(?:'?l)+'?est\b(?:\s*(?:planes)?walkers\b)?/g, "li'l'est walkers"],
  [/\bsponge\s*bob\b(?:\s*square\s*-?\s*pants\b)?/g, "spongebob squarepants"],
  [/(?<!\bhigh\s*)\bclass\s*of\s*'?87\b/g, "high class of 87"],
  [/\bcalling\s*all\s*hydra\b(?!\s*heads)/g, "calling all hydra heads"],
  // Warhammer's three: "40k" for the whole of it, "Orcs" for Orks, and a "40k" on the two that are not Warhammer 40,000's.
  [/\b(?:warhammer\s*)?40\s*k\b(?=.*\b(?:age\s*of\s*sigmar|blood\s*bowl)\b)(?:\s*warhammer\b)?/g, "warhammer"],
  [/\bwarhammer\s*(?=blood\s*bowl\b)/g, " "],
  [/\b(?:warhammer\s*)?40\s*k\b/g, "warhammer 40,000"],
  [/(?<=\b40,000\b.*)\borcs\b/g, "orks"],
];

/** The words of a Secret Lair title without the labels shops add to a drop's name. */
export function dropText(title: string): string {
  let t = title;
  for (const [re, to] of DROP_NAMES) t = t.replace(re, to);
  let bare = t;
  for (const re of DROP_LABELS) bare = bare.replace(re, " ");
  return namesADrop(bare) ? bare : t;
}

/** Is a Secret Lair title's drop the foil one? A title that says neither is the non-foil: every foil says so, in full or as "Rainbow" (the finish of a drop's foils; no drop is named that). */
export const isFoilDrop = (t: string): boolean => /\b(?:foil(?:s|ed)?|rainbow)\b/.test(t) && !/\bnon?\s*-?\s*foi(?:l(?:s|ed)?)?\b/.test(t);

// What is left of a title once the shop's own words are gone still has to name something.
const NO_DROP = new Set("secret lair drop drops series x the of a and magic gathering mtg tcg foil non nonfoil rainbow traditional galaxy etched edition english en eng sealed card cards box set universes beyond".split(" "));
const namesADrop = (t: string): boolean => (t.match(/[a-z0-9]+/g) ?? []).some((w) => w.length > 1 && !NO_DROP.has(w));

// ── the one door ─────────────────────────────────────────────────────────────

/**
 * The words a title's product is known by when it is one of a set's listed ones, "several" when the title names more than one of them or
 * none of a whole list, or null when the set has no list or the title is of something beside it (the plain Bundle): the title's own
 * words then say which product it is. `title` is the normalised title in lower case.
 */
export function lineSignature(title: string, type: TypeKey, set: string | undefined): string[] | "several" | null {
  if (type === "deck") return otherDeck(title, set);
  if (!set) return null;
  if (type === "commander-deck") return commanderDeck(title, set);
  if (type === "bundle" || type === "special-bundle" || type === "gift-bundle") return namedBundle(title, set);
  if (type === "scene-box") {
    if (ONLY_SCENE_BOX[set]) return ONLY_SCENE_BOX[set].split("-");
    const boxes = SCENE_BOXES[set];
    if (!boxes) return null;
    const hits = boxes.filter(([, is]) => is.test(title));
    return hits.length === 1 ? hits[0][0].split("-") : "several";
  }
  if (type === "prerelease-pack") {
    // A set with no list here has one Prerelease Pack, or kinds nobody has listed yet: its titles' own words tell those apart.
    const kinds = PRERELEASE_KINDS[set];
    if (!kinds) return null;
    const hits = kinds.filter(([, is]) => is.test(title));
    return hits.length === 1 ? hits[0][0].split("-") : "several";
  }
  return null;
}

// ── two names of one product ─────────────────────────────────────────────────

// Pages that a word only some shops use had kept apart. A list and not a rule, because the same word is another product elsewhere: 2022's
// Dimir Control and Gruul Stompy each exist as a Challenger Deck and as a Pioneer one. Every title of each pair was read (22 December 2026).
const SAME_PRODUCT = new Map<string, string>([
  // "Nuestra Magia" without the NALAC it was made with, "International Women's Day" without its year, the exhibition without "The Art of",
  // the artist without his first name, and the one foil "Everyone's Invited!" there is (TCGplayer: "Double Rainbow Foil Edition").
  ["secret-lair|-|foil-magia-nuestra", "secret-lair|-|foil-magia-nalac-nuestra"],
  ["secret-lair|-|magia-nonfoil-nuestra", "secret-lair|-|magia-nalac-nonfoil-nuestra"],
  ["secret-lair|-|day-foil-international-women", "secret-lair|-|2020-day-foil-international-women"],
  ["secret-lair|-|day-international-nonfoil-women", "secret-lair|-|2020-day-international-nonfoil-women"],
  ["secret-lair|-|exhibition-foil-frank-frazetta-second", "secret-lair|-|art-exhibition-foil-frank-frazetta-second"],
  ["secret-lair|-|exhibition-frank-frazetta-nonfoil-second", "secret-lair|-|art-exhibition-frank-frazetta-nonfoil-second"],
  ["secret-lair|-|adame-foil-minguez", "secret-lair|-|adame-foil-minguez-victor"],
  ["secret-lair|-|adame-minguez-nonfoil", "secret-lair|-|adame-minguez-nonfoil-victor"],
  ["secret-lair|-|everyone-foil-invited", "secret-lair|-|double-everyone-foil-invited"],
  // The Signature Spellbooks without "Signature", and the Commander Collections' foil edition, sold as the Premium Edition.
  ["collection|-|chandra-spellbook", "collection|-|chandra-signature-spellbook"],
  ["collection|-|gideon-spellbook", "collection|-|gideon-signature-spellbook"],
  ["collection|-|gidon-signature-spellbook", "collection|-|gideon-signature-spellbook"],
  ["collection|-|angel-vault", "collection|-|angels-vault"],
  ["collection|-|black-collection-foil-non", "collection|-|black-collection"],
  ["collection|-|black-collection-foil-premium", "collection|-|black-collection-premium"],
  ["collection|-|collection-foil-green", "collection|-|collection-green-premium"],
  // Two old Starter Decks.
  ["deck|-|1999-curse-starter-time", "deck|-|1999-curse-starter-theme-time"],
  ["deck|-|4ed-fourth-starter", "deck|-|fourth-starter"],
  // A shop's "Starter Kit" of a set that never had one (24 December 2026, by the listing's own photo): Avatar's is the Beginner Box, its only
  // starter product (racoonrises), and 2022's kit is named after the two cards on its box (mysterymtg). Not Foundations': one shop means the
  // Starter Collection by it, but there is a Beginner Box too, so the words alone don't say which.
  ["starter|tla|kit", "starter|tla|beginner"],
  ["starter|-|2022-kit-raiju-thundering-vampire-welcoming", "starter|-|2022-kit"],
]);

/** The key of the product a title's own words name, or of the one it is another wording of. */
export const sameProduct = (groupKey: string): string => SAME_PRODUCT.get(groupKey) ?? groupKey;

/** For tests/product-lines.test.ts. */
export const SAME_PRODUCT_PAIRS: ReadonlyMap<string, string> = SAME_PRODUCT;
export const LISTED_PRODUCTS: readonly { type: TypeKey; set?: string; signature: string }[] = [
  ...Object.entries(COMMANDER_DECKS).flatMap(([set, L]) => L.map(([signature]) => ({ type: "commander-deck" as const, set, signature }))),
  ...Object.entries(SCENE_BOXES).flatMap(([set, L]) => L.map(([signature]) => ({ type: "scene-box" as const, set, signature }))),
  ...Object.entries(ONLY_SCENE_BOX).map(([set, signature]) => ({ type: "scene-box" as const, set, signature })),
  ...Object.entries(NAMED_BUNDLES).flatMap(([set, b]) => b.named.map(([signature]) => ({ type: "special-bundle" as const, set, signature }))),
  ...Object.entries(PRERELEASE_KINDS).flatMap(([set, L]) => L.map(([signature]) => ({ type: "prerelease-pack" as const, set, signature }))),
  ...Object.entries(THEME_DECKS).flatMap(([set, L]) => L.map(([signature]) => ({ type: "deck" as const, set, signature }))),
  ...[...CHALLENGER_DECKS, ...STARTER_COMMANDER_DECKS].map(([signature]) => ({ type: "deck" as const, signature })),
  ...DROP_LINES.flatMap((l) => l.drops.map(([signature]) => ({ type: "secret-lair" as const, signature }))),
];
