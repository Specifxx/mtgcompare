// Which of a listing's options is the product its title names (src/lib/listing-options.ts). Every case is a real listing of a shop we
// read, as it stood on 2026-12-22: title, then each option with what is wrong with it (null: it is the product). Add one per rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { optionFaults, otherProducts, type OptionFault } from "../src/lib/listing-options";
import { identify, isIdentity } from "../src/lib/sealed-title";

type Case = [title: string, options: Record<string, OptionFault | null>];

function check(cases: Case[]) {
  for (const [title, options] of cases) {
    const names = Object.keys(options);
    const id = identify(title, { strict: false, options: names });
    assert.ok(isIdentity(id), `${title}: not read as a product`);
    const faults = optionFaults(names, id);
    assert.deepEqual(Object.fromEntries(names.map((n, i) => [n, faults[i]])), options, title);
  }
}

test("a box, a case of them and a loose pack are three products", () => {
  check([
    ["MTG Teenage Mutant Ninja Turtles Play Booster Box", { "Play Booster Box": null, "Sealed Case (6 Play Booster Boxes)": "other" }],
    ["MTG: Nauctis The Sunken Realm Play Booster Display", { "1 Display": null, "3 Displays": "other", "1 Case [6 Displays]": "other" }],
    ["The Hobbit Play Booster Display", { "Hobbit Display": null, "Hobbit Booster": "other" }],
    ["Magic: The Gathering | Marvel Super Heroes – Play Booster / Play Booster Box (English)", { "2x Booster Pack": "other", Boosterbox: null }],
    ["Magic The Gathering: Streets Of New Capenna Collector Booster Box (12 Packs)", { "Booster Pack": "other", "Booster Box (12 Boosters)": null }],
    ["MTG · Star Trek · Collector Booster Box (12 paquets)", { "Boîte de 12 paquets": null, "1 paquet": "other" }],
    ["Magic The Gathering - Collector Box Marvel Super Heroes (Inglés)", { "Caja Sellada": null, Sobre: "other" }],
    ["Star Trek - Play Booster Display", { "Booster pack": "other", Box: null }],
  ]);
});

test("a case is six; a case of 24 and the box beside it are not", () => {
  check([
    ["MTG: Nauctis: The Sunken Realm - Booster Packs (Pack, Box or Case)", { "Booster Pack": "other", "Booster Box (30 Packs)": "other", "Booster Case (6 Boxes)": null }],
    ["MTG: Nauctis: The Sunken Realm - Collector Boosters (Pack, Box or Case)", { "Booster Pack": "other", "Booster Box (12 Packs)": "other", "Booster Case (24 Boxes)": "other" }],
    ["Magic The Gathering Duskmourn: House of Horror Collector’s Booster Box / Case", { "Box [12 packs]": "other", "Case [24 box]": "other" }],
    ["Magic the Gathering: Dominaria United - Collector Booster Packs, Boxes & Cases", { "1 Collector Booster Pack": "other", "1 Collector Booster Box (12 Packs + Box Topper Card)": "other", "Factory Sealed Case of 6 Collector Boxes (FREE SHIPPING*)": null }],
  ]);
});

test("one booster of the line its title names: what is inside is not how many are sold", () => {
  check([
    ["Magic: The Gathering | TCG: Secrets of Strixhaven | Play Booster", { "Booster Pack (x14 Cards)": null, "Booster Box (x30 Packs)": "other" }],
    ["MTG: Time Spiral Remastered - Draft Booster", { "1 pack (15 cards)": null, "36 packs (sealed box)": "other" }],
    ["Kaldheim Collector Booster", { Pack: null, "Box (12ct)": "other" }],
    ["Magic the Gathering: Kamigawa: Neon Dynasty - Set Booster Packs & Boxes", { "1 Set Booster Pack": null, "1 Set Booster Box (30 Packs)": "other", "Factory Sealed Case of 6 Set Boxes (FREE SHIPPING*)": "other" }],
    ["MTG - Commander Masters Collector Booster", { "Single Box": "other", "8 Box Bundle Deal": "other" }],
    ["Magic Core Set 2021 Booster Product", { Collector: "other", Draft: null }],
    ["Double Masters 2022 Booster Packs", { Booster: null, Collector: "other" }],
    // Where a shop keeps its stock is no product.
    ["Aetherdrift - Play Booster Pack", { Annex: null, Central: null, Main: null }],
  ]);
});

test("the Bundle, the Gift Bundle and the Draft Night are three products", () => {
  check([
    ["Zendikar Rising Bundle", { Regular: null, "Gift Bundle": "other" }],
    ["Marvel's Spider-Man - Gift Bundle", { "Preorder - 1 Per Person": null, "Gift Bundle Inverell": null, Adelaide: null }],
    ["MTG NAUCTIS sunken realms BUNDLE / DRAFT NIGHT / SECRET LAIR", { "Bundle 2027-01-29": "other", "Draft Night 2027-01-29": null, "Secret Lair 2027-02-26": "other" }],
    ["MTG - Avatar: The Last Airbender - Bundle", { "Magic: The Gathering": null }],
    // The option names its set as the title does, short, and is read the same way (2026-12-24).
    ["Strixhaven - Draft Night", { "Strixhaven Draft Night": null, "Strixhaven Bundle": "other" }],
  ]);
});

test("a deck is one deck, the set's decks together are the set of them", () => {
  check([
    ["Magic: The Gathering - Fallout - Commander Deck Set (4 decks) | ENG", { "Complete Set 4 Decks": null, "Scrappy Survivors": "other", "Hail, Caesar": "other" }],
    ["MTG - Outlaws Of Thunder Junction Commander Deck Set", { "Case of all 4": null, "Quick Draw": "other" }],
    ["Magic: The Gathering - Lorwyn Eclipsed Commander Deck - 1 of Each", { "1 of Each": null }],
    ["MTG: Universes Beyond- Final Fantasy FFVII Video Game Commander Deck (FIC)", { Deck: null, "Case of 4": "other" }],
    ["MTG: Foundations Starter Commander Deck - Calling All Angels (Mono-White)", { "Deck 1 / White": null }],
    ["Secrets of Strixhaven Theme Deck", { Eerie: null, "Life Gain": null, "Set of 2 decks": "other" }],
    ["Secrets of Strixhaven – 60-Card Theme Deck – Magic: The Gathering", { "Lifegain + Eerie (2 Decks)": "other", Eerie: null, Lifegain: null }],
    ["60 Card Theme Deck - Lorwyn Eclipsed - Magic The Gathering", { Angels: null, Pirates: null, "Both Decks": "other" }],
    ["MTG - Lorwyn Eclipsed - Theme Decks", { "Pair of Both Decks": "other", Pirates: null }],
    ["Lorwyn Eclipsed Precon Theme Deck", { Angels: null, "1 of Each (Angles and Pirates)": "other" }],
    ["Avatar: The Last Airbender Beginner Box", { "Avatar: The Last Airbender": null, "Marvel Super Heroes": "other" }],
  ]);
});

test("a Prerelease Pack to keep is not a seat at the event, nor all five of them", () => {
  check([
    ["MTG Reality Fracture - Prerelease Pack", { "FRA Prerelease – Friday, 6pm": "event", "FRA Prerelease – 2HG Sunday, 1:30pm": "event" }],
    ["MTG Murders at Karlov Manor In-Store Prerelease", { "2/2 Fri 2pm": "event", "2/3 Sat 12pm": "event" }],
    ["Magic: The Gathering Nauctis Prerelease", { "1/29 - 6:30": "event", "1/30 - 1:30 - 2HG": "event" }],
    ["Magic the Gathering Final Fantasy prerelease at Dragon's Lair Edwardstown", { "Friday 645pm": "event" }],
    ["Magic The Hobbit Prerelease Pack", { Event: "event", "At-Home": null }],
    ["March of the Machine Pre-Release Kit", { "Take Home Kit [Delivery - USA/International]": null }],
    ["Avatar: The Last Airbender Prerelease Kit", { "6 Packs, Promo Card (Random Art)": null }],
    ["Magic The Gathering: Tarkir Dragonstorm: Prerelease Pack", { "Set of 5": "other", Abzan: null, Jeskai: null }],
    ["Prerelease Pack - Secrets of Strixhaven - Magic The Gathering", { "Lorehold Prerelease": null, "All 5 Kits": "other" }],
    ["Secrets of Strixhaven (SOS) Prerelease Kit", { Lorehold: null, "Case of 15": "other" }],
    ["[PRE-RELEASE] Magic Star Trek - Prerelease", { Prerelease: null, "Prerelease+": "other" }],
  ]);
});

test("a Secret Lair drop in foil is another product than its non-foil", () => {
  check([
    ["Magic the Gathering, Secret Lair: Secret Lair x Marvel's Deadpool", { "Non-Foil": null, "Rainbow Foil": "other" }],
    ["Magic the Gathering, Secret Lair: Through the Wormhole", { "Non-Foil": null, "Galaxy Foil": "other" }],
    ["Magic the Gathering, Secret Lair: Alien Auroras", { "Galaxy Foil": "other" }],
    ["Magic: The Gathering Secret Lair x FINAL FANTASY: Weapons", { "Non-Foil / English": null, "JP Non-Foil / English": "language", "JP Rainbow Foil / English": "language", "Rainbow Foil / English": "other" }],
    ["Magic the Gathering Commander Collection: Green", { Regular: null, Premium: "other" }],
    ["Commander Collection: Black", { Standard: null, Foil: "other" }],
  ]);
});

test("another language is another product, an English word for the shop's own is not", () => {
  check([
    ["Magic the Gathering: Fallout Commander Deck Ave, Caesar", { deutsch: "language", englisch: null }],
    ["MTG – Starter Commander deck - Grave Danger", { Inglés: null, Español: "language" }],
    ["Magic: The Gathering Adventure in the Forgotten Realms Collector's Booster Display (12 Packs)", { EN: null, DE: "language" }],
    ["Magic: The Gathering | Avatar: The Last Airbender Beginner Box - Magic: The Gathering | Avatar: The Last Airbender", { "English / Normal": null, "German / Normal": "language" }],
    ["Magic: The Gathering – Star Trek Play Booster Display (30 Boosters)", { French: "language", German: "language", Italian: "language", Spanish: "language" }],
    ["Magic: The Gathering – Nauctis: The Sunken Realm Prerelease Pack", { "Kit / English": null, "Kit / Spanish": "language", "Display (15 Kits) / English": "other" }],
    ["Final Fantasy: Collector Pack", { "Full Display": "other", "Single Pack": null, "Japanese Pack": "language" }],
    ["Magic: the Gathering - Ikoria Lair of Behemoths Booster", { Pack: null, Box: "other", "Pack (Japanese)": "language" }],
  ]);
});

test("a title in the shop's language is the English product only when an option says so", () => {
  const key = (title: string, ...options: string[]) => {
    const id = identify(title, { strict: false, market: "EU", options });
    return isIdentity(id) ? id.groupKey : id;
  };
  assert.equal(key("Avatar La Leyenda de Aang: Black Sun Scene Box", "Inglés"), "scene-box|tla|black-invasion-sun");
  assert.equal(key("Avatar La Leyenda de Aang: Bundle", "Inglés"), "tla|bundle");
  assert.equal(key("Avatar La Leyenda de Aang: Black Sun Scene Box", "Default Title"), "foreign");
  assert.equal(key("Magic: The Gathering - Duskmourn: Haus des Schreckens Play Booster", "Deutsch"), "foreign");
  assert.equal(key("Magic the Gathering: Fallout Commander Deck Ave, Caesar", "deutsch", "englisch"), "commander-deck|pip|caesar-hail");
  // A code in the title is the print's, whatever the options are called.
  assert.equal(key("Magic the Gathering - Teenage Mutant Ninja Turtles Bundle DE (SEALED)", "Englisch"), "foreign");
});

test("opened or returned is not the sealed product, and collecting it at the shop is no price to send a visitor to", () => {
  check([
    ["Magic: The Gathering: Star Trek Play Booster Box", { Sealed: null, "Opened Live": "unsealed" }],
    ["Planechase Anthology - Box", { Opened: "unsealed" }],
    ["Modern Horizons 3 Commander Deck - Graveyard Overdrive", { New: null, "A Grade": "damaged" }],
    ["Magic the Gathering: The Hobbit Collector Booster Box", { "In-Store Pick Up": "pickup", "Home Delivery": null }],
    ["Marvel's Spider-Man - Play Booster Display", { "Inverell In-Store": "pickup", "Spider-Man Play Booster Box [Greenacre]": null }],
  ]);
});

test("a single card titled after its product is no sealed product, whatever the option", () => {
  check([
    ["MTG: Okaun, Eye of Chaos - Secret Lair Drop Series (TCG)", { "Near Mint (NM)": "card" }],
    ["MTG: Underground Mortuary Prerelease Foil - Murders at Karlov Manor (TCG)", { "Near Mint (NM)": "card" }],
  ]);
});

test("a title that names no one product is refused before its options are read: a card by its number, a whole superdrop", () => {
  assert.equal(identify("Angrath, Captain of Chaos (Stained Glass) (527) [Secret Lair Drop Series]", { options: ["Near Mint - Foil - EN"] }), "not-sealed");
  // Its options are its drops.
  assert.equal(identify("Magic: The Gathering: Secret Lair - Avatar: The Last Airbender Superdrop", { options: ["A Lot to Learn / Non Foil", "A Lot to Learn / Foil"] }), "vague");
  assert.equal(identify("Magic: The Gathering: Secret Lair x Stardew Valley: Superdrop of the Moonlight Jellies", { options: ["Life in Pelican Town / Non Foil"] }), "vague");
});

test("a sealed product graded like a card is still the product", () => {
  check([
    ["Star Trek Commander Deck - Klingon Fury (Collector's Edition) - Commander: Star Trek", { "Near Mint / foil / Raw": null }],
    ["Secrets of Strixhaven Commander Deck - Lorehold Spirit [SOC]", { "Near Mint / English / New": null }],
    ["Marvel's Spider-Man - Collector Booster Pack [SPM]", { "Near Mint / English / New": null, "Unopened / English / New": null }],
    ["FINAL FANTASY Commander Deck - Counter Blitz (FIC)", { "Normal - Unopened - EN": null }],
  ]);
});

test("one unnamed option is the product itself", () => {
  const box = identify("Reality Fracture - Play Booster Display");
  assert.ok(isIdentity(box));
  assert.deepEqual(optionFaults(["Default Title"], box), [null]);
  assert.deepEqual(optionFaults([undefined], box), [null]);
  assert.deepEqual(optionFaults([], box), []);
});

// ── the other products a listing sells ───────────────────────────────────────

/** Each option, and the product (its key) it is priced as: null when it is the title's own, or no product of ours. */
function placed(cases: [title: string, options: Record<string, string | null>][]) {
  for (const [title, options] of cases) {
    const names = Object.keys(options);
    const id = identify(title, { strict: false, market: "US", options: names });
    assert.ok(isIdentity(id), `${title}: not read as a product`);
    const others = otherProducts(names, title, id, "US");
    assert.deepEqual(Object.fromEntries(names.map((n, i) => [n, others.find((o) => o.options.includes(i))?.identity.groupKey ?? null])), options, title);
  }
}

test("the pack, the box and the case under one title are priced on their own pages", () => {
  placed([
    ["Reality Fracture (FRA) Collector Display", { Box: null, Pack: "fra|collector-booster" }],
    ["MTG Star Trek Play Booster", { "Booster Pack": null, "Booster Box": "trk|play-booster-box", "Case  (6 booster boxes)": "trk|play-booster-box-case" }],
    ["Magic: Modern Horizons 3 Play Booster", { Display: "mh3|play-booster-box", Pack: null }],
    ["Marvel Spider-man Collector Boosters", { "Individual Booster Pack": null, "Complete Box": "spm|collector-booster-box" }],
    ["The Hobbit - Collector Booster Display", { New: null, "Sealed Case": "hob|collector-booster-box-case" }],
    ["Magic the Gathering: Kamigawa: Neon Dynasty - Set Booster Packs & Boxes", { "1 Set Booster Pack": null, "1 Set Booster Box (30 Packs)": "neo|set-booster-box" }],
    ["Magic: The Gathering® | Marvel Super Heroes Collector Booster/ Display", { "Collectors Booster": "msh|collector-booster" }],
    // The option names the other booster, and sometimes only that: it is a pack of it where the title is a pack, a box where it is a box.
    ["March of the Machine The Aftermath Booster Packs", { "Epilogue Booster": null, "Collector Booster": "mat|collector-booster" }],
    ["March of the Machine The Aftermath Booster Boxes", { Epilogue: null, Collector: "mat|collector-booster-box" }],
  ]);
});

test("an option we have no page for, or cannot name, is priced nowhere", () => {
  placed([
    ["MTG: Nauctis The Sunken Realm Play Booster Display", { "1 Display": null, "3 Displays": null }],
    ["Magic The Gathering Teenage Mutant Ninja Turtles Play Booster", { "Bundle of 2": null }],
    // Our Collector Booster case is six boxes; a Set or Draft Booster has no case.
    ["MTG: Nauctis: The Sunken Realm - Collector Boosters (Pack, Box or Case)", { "Booster Pack": "nau|collector-booster", "Booster Box (12 Packs)": "nau|collector-booster-box", "Booster Case (24 Boxes)": null }],
    ["MTG: Lord of the Rings: Tales of Middle-Earth - Draft Booster", { Pack: null, "Booster Box": "ltr|draft-booster-box", "Booster Case": null }],
    // Thirty packs make a Set Booster box.
    ["Magic The Gathering: Streets Of New Capenna Set Booster", { "Booster Box (36 packs)": null }],
    ["Final Fantasy: Collector Pack", { "Full Display": "fin|collector-booster-box", "Single Pack": null, "Japanese Pack": null }],
    ["Magic: the Gathering - Ikoria Lair of Behemoths Booster", { Pack: null, Box: "iko|draft-booster-box", "Pack (Japanese)": null }],
    ["Magic: The Gathering: Star Trek Play Booster Box", { Sealed: null, "Opened Live": null }],
    ["MTG NAUCTIS sunken realms BUNDLE / DRAFT NIGHT / SECRET LAIR", { "Bundle 2027-01-29": null, "Draft Night 2027-01-29": null, "Secret Lair 2027-02-26": null }],
    ["MTG: Okaun, Eye of Chaos - Secret Lair Drop Series (TCG)", { "Near Mint (NM)": null, Foil: null }],
  ]);
});

test("a drop's other finish is priced on that edition's page, a finish we do not list is not", () => {
  placed([
    ["Magic the Gathering, Secret Lair: KEXP: Where the Music Matters", { "Rainbow Foil": "secret-lair|-|foil-kexp-matters-music-where" }],
    ["The Fairest Drop of All   MTG Secret Lair", { "Traditional Foil": "secret-lair|-|all-fairest-foil", "Non Foil": null }],
    ["Magic: The Gathering Secret Lair x Dungeons & Dragons: Death is in the Eyes of the Beholder I", { "Non-Foil / English": null, "Rainbow Foil / English": "secret-lair|-|beholder-death-dragons-dungeons-eyes-foil-i-is" }],
    ["Magic The Gathering, Secret Lair: PixelSnowLands.jpg", { "Non-Foil": null, "Foil Etched": null, "Traditional Foil": "secret-lair|-|foil-jpg-pixelsnowlands" }],
    ["Magic the Gathering, Secret Lair: Alien Auroras", { "Galaxy Foil": "secret-lair|-|alien-auroras-foil" }],
    ["Magic the Gathering, Secret Lair: EVERYTHING IS ON FIRE", { "Raised Foil": null }],
    ["Magic: The Gathering Secret Lair x FINAL FANTASY: Weapons", { "Non-Foil / English": null, "JP Rainbow Foil / English": null }],
  ]);
});

test("the row is called what the shop would call it alone", () => {
  const titleOf = (title: string, option: string) => {
    const id = identify(title, { strict: false, market: "US" });
    assert.ok(isIdentity(id));
    return otherProducts([option], title, id, "US")[0]?.title;
  };
  assert.equal(titleOf("Reality Fracture (FRA) Collector Display", "Pack"), "Reality Fracture Collector Booster Pack");
  assert.equal(titleOf("The Fairest Drop of All   MTG Secret Lair", "Traditional Foil"), "The Fairest Drop of All MTG Secret Lair - Traditional Foil Edition");
  assert.equal(titleOf("Magic: The Gathering Secret Lair x Dungeons & Dragons: Death is in the Eyes of the Beholder I", "Rainbow Foil / English"), "Magic: The Gathering Secret Lair x Dungeons & Dragons: Death is in the Eyes of the Beholder I - Rainbow Foil Edition");
});

test("the plain Bundle beside a set's named one (2026-12-23; our own examples, from the code review)", () => {
  check([
    ["Magic Star Trek Gift Bundle", { Bundle: "other", "Gift Bundle": null }],
    ["Star Trek - Beam Me Up Bundle", { Regular: "other", "Beam Me Up": null }],
    ["Reality Fracture Secret Lair Bundle", { "Preorder - 1 Per Person": null }],
    ["Star Trek - Bundle", { Bundle: null, "Beam Me Up Bundle": "other", "Bundle (Beam Me Up)": "other" }],
    ["Star Trek - Beam Me Up Bundle", { "Bundle (Beam Me Up)": null, Bundle: "other" }],
    ["Star Trek - Beam Me Up Bundle", { Bundle: null, "Case (6 Beam Me Up Bundles)": "other" }],
    ["Star Trek - Beam Me Up Bundle", { "1 Bundle": null, "2 Beam Me Up Bundles": "other" }],
  ]);
});
