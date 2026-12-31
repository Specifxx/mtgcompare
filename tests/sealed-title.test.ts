// Real store titles and what identify() must make of them. Read 2026-10-21 from Good Games (AU), The Games Capital (AU), GAP Games
// (AU), Metro Hobbies (AU), Face to Face Games (CA) and TCGplayer's sealed catalogue (productLineName "magic"). Wrong merges are the
// expensive failure, so many of these assert that two different products do NOT share a groupKey.
import { test } from "node:test";
import assert from "node:assert/strict";
import { boxOfPack, CANCELLED, canonicalName, classify, cleanName, detectSet, floorCents, foreignByHandle, identify, isIdentity, PRODUCT_TYPES, titleCase, TYPE_BY_SLUG, type SealedIdentity } from "../src/lib/sealed-title";
import { SETS, SET_BY_CODE } from "../src/lib/sets";

function key(title: string, strict = false): string {
  const id = identify(title, { strict });
  return isIdentity(id) ? id.groupKey : `REJECT:${id}`;
}

test("set products group by set + type across store wordings", () => {
  for (const t of ["Bloomburrow - Play Booster Box", "Magic: The Gathering - Bloomburrow Play Booster Box", "Bloomburrow - Play Booster Display"]) assert.equal(key(t), "blb|play-booster-box", t);
  for (const t of ["Magic: The Gathering - Foundations Play Booster Display", "Foundations - Play Booster Box"]) assert.equal(key(t), "fdn|play-booster-box", t);
  assert.equal(key("Magic Reality Fracture - Play Booster Display"), "fra|play-booster-box");
  assert.equal(key("Magic: The Gathering - Outlaws of Thunder Junction Collector Booster Box"), "otj|collector-booster-box");
  assert.equal(key("Star Trek - Collector Booster Display"), "trk|collector-booster-box");
  assert.equal(key("Magic: The Gathering Final Fantasy Bundle"), "fin|bundle");
  assert.equal(key("FINAL FANTASY - Bundle"), "fin|bundle");
  assert.equal(key("The Hobbit - Play Booster Pack"), "hob|play-booster");
  assert.equal(key("Magic: The Gathering - Bloomburrow Play Booster"), "blb|play-booster");
  assert.equal(key("Outlaws of Thunder Junction Play Booster (In sleeve)"), "otj|play-booster");
  assert.equal(key("Reality Fracture - Sleeved Play Booster"), "fra|play-booster");
  assert.equal(key("Aetherdrift - Collector Booster Pack"), "dft|collector-booster");
  assert.equal(key("Magic: The Gathering - Foundations Collector Booster"), "fdn|collector-booster");
  assert.equal(key("Star Trek - Draft Night"), "trk|draft-night");
  assert.equal(key("Magic: The Gathering - The Hobbit Draft Night"), "hob|draft-night");
});

test("Universes Beyond sets are Magic: Final Fantasy, Spider-Man, Avatar, Star Trek, the Lord of the Rings, Doctor Who, Fallout, Warhammer, Assassin's Creed", () => {
  assert.equal(key("Magic: The Gathering Final Fantasy Play Booster Box"), "fin|play-booster-box");
  assert.equal(key("Magic: The Gathering Spider-Man Play Booster Box"), "spm|play-booster-box");
  assert.equal(key("Marvel's Spider-Man - Play Booster Box"), "spm|play-booster-box");
  assert.equal(key("Avatar: The Last Airbender - Play Booster Box"), "tla|play-booster-box");
  assert.equal(key("Star Trek - Play Booster Display"), "trk|play-booster-box");
  assert.equal(key("Magic: The Gathering - Lord of the Rings Collector Booster Box"), "ltr|collector-booster-box");
  assert.equal(key("Universes Beyond: Doctor Who - Commander Deck - Timey Whimey"), "commander-deck|who|timey-wimey");
  assert.equal(key("Magic: The Gathering - Universes Beyond Fallout Collector Booster Box"), "pip|collector-booster-box");
  assert.equal(key("Universes Beyond: Warhammer 40,000 - Commander Deck - Forces of the Imperium"), "commander-deck|40k|forces-imperium");
  assert.equal(key("Magic: The Gathering - Universes Beyond: Assassins Creed Collector Booster Box"), "acr|collector-booster-box");
  assert.equal(key("Magic: The Gathering Teenage Mutant Ninja Turtles Play Booster Box"), "tmt|play-booster-box");
  // In a non-Magic collection a Universes Beyond name alone is not enough, but a Magic-only product word is.
  assert.equal(key("Marvel's Spider-Man - Play Booster Box", true), "spm|play-booster-box");
  assert.equal(key("FINAL FANTASY - Bundle", true), "REJECT:not-magic");
  assert.equal(key("Magic: The Gathering Final Fantasy Bundle", true), "fin|bundle");
});

test("longest set name wins; prefix names match only on their own", () => {
  assert.equal(detectSet("Magic Secrets of Strixhaven - Play Booster Display")?.code, "sos");
  assert.equal(detectSet("Strixhaven: School of Mages Draft Booster Pack")?.code, "stx");
  assert.equal(detectSet("Commander 2021 (Strixhaven) - Commander Deck - Silverquill Statement")?.code, "stx");
  assert.equal(detectSet("Magic: The Gathering - Modern Horizons 3 Play Booster Box")?.code, "mh3");
  assert.equal(detectSet("Modern Horizons 2 - Draft Booster Box")?.code, "mh2");
  assert.equal(detectSet("Double Masters 2022 - Draft Booster Box")?.code, "2x2");
  assert.equal(detectSet("Double Masters Booster Pack")?.code, "2xm");
  assert.equal(detectSet("Magic: The Gathering - Dominaria United Set Booster")?.code, "dmu");
  assert.equal(detectSet("Magic: The Gathering - Dominaria Bundle")?.code, "dom");
  assert.equal(detectSet("Magic: The Gathering - Foundations Jumpstart Booster Box")?.code, "j25");
  assert.equal(detectSet("Jumpstart Booster Pack")?.code, "jmp");
  assert.equal(detectSet("March of the Machine: The Aftermath - Collector Booster Box")?.code, "mat");
  assert.equal(detectSet("March of the Machine - Collector Booster Box")?.code, "mom");
  assert.equal(detectSet("Commander Legends: Battle for Baldur's Gate - Draft Booster Box")?.code, "clb");
  assert.equal(detectSet("Commander Legends Collector Booster Pack")?.code, "cmr");
  assert.equal(detectSet("Magic: The Gathering - Lord of the Rings Tales of MiddleEarth Prerelease Pack")?.code, "ltr");
  assert.equal(detectSet("Magic The Hobbit - Bundle")?.code, "hob");
  assert.equal(detectSet("Magic: the Gathering The Brothers War Prerelease Packs (Pair)")?.code, "bro");
  // Pre-2018 sets are not in the list: their names must not fall into a newer set's.
  assert.equal(detectSet("Ixalan Booster Box"), null);
  assert.equal(detectSet("Innistrad Booster Pack"), null);
  assert.equal(detectSet("Theros Booster Pack"), null);
});

test("a bare 'Booster Box' is read through the set's booster lines, and refused when the set had two", () => {
  // Play Booster era: the only main line.
  assert.equal(key("Magic: The Gathering - Duskmourn: House of Horror Play Booster Box"), "dsk|play-booster-box");
  // 2018–2019: Draft Boosters only.
  assert.equal(key("War of the Spark Booster Box"), "war|draft-booster-box");
  assert.equal(key("Ultimate Masters Booster Box"), "uma|draft-booster-box");
  assert.equal(key("Masters 25 Booster Pack"), "a25|draft-booster");
  assert.equal(key("Throne of Eldraine Booster Box"), "eld|draft-booster-box", "Eldraine sold no Set Boosters");
  // Zendikar Rising to Lost Caverns: Draft AND Set Boosters. Which one? Refused.
  assert.equal(key("Zendikar Rising Booster Box"), "REJECT:vague");
  assert.equal(key("Zendikar Rising Collector Booster Box"), "znr|collector-booster-box");
  assert.equal(key("Innistrad: Crimson Vow - Set Booster Box"), "vow|set-booster-box");
  assert.equal(key("Innistrad: Crimson Vow - Draft Booster Box"), "vow|draft-booster-box");
  assert.notEqual(key("Modern Horizons 2 - Draft Booster Box"), key("Modern Horizons 2 - Set Booster Box"));
  // A line the set never had is a mis-listing (Assassin's Creed sold Beyond Boosters and Collector Boosters only).
  assert.equal(key("Assassin's Creed - Beyond Booster Box"), "REJECT:vague");
  // Jumpstart displays are their own product whatever else the set sold.
  assert.equal(key("Magic: The Gathering - Marvel Super Heroes - Jumpstart Booster Box"), "msh|jumpstart-booster-box");
  assert.equal(key("Magic: The Gathering - Lord of the Rings Jumpstart Booster Box"), "ltr|jumpstart-booster-box");
  assert.equal(key("Jumpstart Booster Pack"), "jmp|jumpstart-booster");
});

test("a play box, a collector box, a pack and a case of the same set never merge", () => {
  const keys = [
    "The Hobbit - Play Booster Display",
    "The Hobbit - Collector Booster Display",
    "The Hobbit - Play Booster Pack",
    "The Hobbit - Collector Booster Pack",
    "The Hobbit - Play Booster Display Case",
    "Reality Fracture - Collector Booster Display Case",
    "The Hobbit - Bundle",
    "The Hobbit - Gift Bundle",
    "The Hobbit - Draft Night",
    "The Hobbit - Prerelease Pack",
  ].map((t) => key(t));
  assert.equal(new Set(keys).size, keys.length, keys.join("\n"));
  assert.equal(key("The Hobbit - Play Booster Display Case"), "hob|play-booster-box-case");
  assert.equal(key("Magic: The Gathering - Lord of the Rings Collector Booster Box Case"), "ltr|collector-booster-box-case");
});

test("variant boxes with other contents are never the set's box", () => {
  assert.equal(key("Magic: The Gathering - The Lord of the Rings: Tales of Middle-earth Special Edition Collector Booster Box"), "REJECT:unclassified");
  assert.equal(key("Double Masters 2022 - VIP Collector Booster Box"), "REJECT:unclassified");
  assert.equal(key("Magic: The Gathering - VIP Double Masters Booster"), "REJECT:unclassified");
  assert.equal(key("Magic The Gathering - Phyrexia All Will Be One - Collector Booster Omega Box"), "REJECT:not-sealed");
  assert.equal(key("Reality Fracture - Collector Booster Omega Pack"), "REJECT:not-sealed");
  assert.equal(key("FINAL FANTASY - Collector Booster Sample Pack"), "REJECT:not-sealed");
  // Collector Store (US) opens these on its stream; it sells the sealed pack under the plain title.
  assert.equal(key("*BREAK* Magic the Gathering: Final Fantasy Play Booster Pack"), "REJECT:not-sealed");
  assert.equal(key("*Break* Magic the Gathering: Star Trek Collector Booster Pack"), "REJECT:not-sealed");
  assert.notEqual(key("Final Fantasy Commander Deck (Limit Break) | Magic: The Gathering"), "REJECT:not-sealed");
  assert.equal(key("The Hobbit - Box Topper"), "REJECT:not-sealed");
});

test("Bundles: the Bundle, the Gift Bundle and a set's named bundles are three kinds of product", () => {
  assert.equal(key("Magic: The Gathering Final Fantasy Gift Bundle"), "fin|gift-bundle");
  assert.equal(key("FINAL FANTASY - Bundle - Gift Edition"), "fin|gift-bundle");
  assert.equal(key("Magic: The Gathering - Modern Horizons 3 Gift Bundle"), key("Modern Horizons 3 - Bundle - Gift Edition"));
  assert.equal(key("Secrets of Strixhaven - Codex Bundle"), "special-bundle|sos|codex");
  assert.equal(key("Magic: The Gathering - Secrets of Strixhaven Codex Bundle"), "special-bundle|sos|codex");
  assert.equal(key("Duskmourn: House of Horror - Nightmare Bundle"), "special-bundle|dsk|nightmare");
  assert.equal(key("Star Trek - Beam Me Up Bundle"), "special-bundle|trk|beam-me");
  assert.equal(key("FINAL FANTASY - Chocobo Bundle"), "special-bundle|fin|chocobo");
  assert.equal(key("Reality Fracture - Secret Lair Bundle"), "special-bundle|fra|lair-secret", "a set's Secret Lair Bundle is a bundle, not a drop");
  assert.equal(key("Magic: The Gathering Aetherdrift Finish Line Bundle"), key("Aetherdrift - Finish Line Bundle"));
  assert.notEqual(key("Magic: The Gathering Teenage Mutant Ninja Turtles Pizza Bundle"), key("Magic Teenage Mutant Ninja Turtles - Turtle Team-Up Bundle"));
  assert.notEqual(key("Teenage Mutant Ninja Turtles - Pizza Bundle"), "tmt|bundle");
  // The Fat Pack is the Bundle's old name.
  assert.equal(key("Magic: The Gathering - Hour of Devastation Fat Pack"), "REJECT:no-set");
});

test("Commander decks: one product per deck, the Collector's Edition apart, the set's decks together a product of their own", () => {
  const a = key("FINAL FANTASY: Commander - Commander Deck - VII Limit Break");
  assert.equal(a, "commander-deck|fin|break-limit");
  assert.equal(key("FINAL FANTASY Commander Deck - FINAL FANTASY VII Limit Break"), a, "TCGplayer's wording");
  const ce = key("FINAL FANTASY: Commander - Commander Deck: Collector's Edition - VII Limit Break");
  assert.equal(ce, "commander-deck|fin|break-collector-limit");
  assert.notEqual(ce, a);
  assert.equal(key("Modern Horizons 3: Commander - Commander Deck - Creative Energy - Collector's Edition"), "commander-deck|mh3|collector-creative-energy");
  assert.notEqual(key("FINAL FANTASY: Commander - Commander Deck - XIV Scions & Spellcraft"), a);
  assert.equal(key("Foundations: Commander - Commander Deck - Calling All Angels"), key("Foundations Commander Deck - Calling All Angels"));
  assert.equal(key("Magic Edge of Eternities - Commander Deck World Shaper"), key("Edge of Eternities Commander Deck - World Shaper"));
  assert.equal(key("Universes Beyond: Fallout - Mutant Menace Commander Deck"), "commander-deck|pip|menace-mutant");
  assert.equal(key("Commander Masters - Commander Deck - Eldrazi Unbound"), "commander-deck|cmm|eldrazi-unbound");
  assert.equal(key("Commander 2019 - Commander Deck - Merciless Rage"), "commander-deck|c19|merciless-rage");
  assert.equal(key("Magic: The Gathering - Commander 2019 Deck - Mystic Intellect"), "commander-deck|c19|intellect-mystic");
  assert.equal(key("Commander 2020 - Commander Deck - Enhanced Evolution"), "commander-deck|iko|enhanced-evolution");
  // A deck that names no deck is any of the set's four or five.
  assert.equal(key("Magic: The Gathering - Bloomburrow Commander Deck"), "REJECT:vague");
  assert.equal(key("Magic Reality Fracture - Commander Deck"), "REJECT:vague");
  // The set of decks: TCGplayer's "[Set of 5]" and the stores' "- Set of 5".
  assert.equal(key("Foundations Commander Decks [Set of 5]"), "fdn|commander-deck-set");
  assert.equal(key("Foundations: Commander - Commander Deck - Set of 5"), "fdn|commander-deck-set");
  assert.equal(key("Star Trek: Commander - Commander Decks - Set of 4"), "trk|commander-deck-set");
  // …but never the Collector's Editions together, a display, a case, a pair or a combo.
  assert.equal(key("Marvel Super Heroes: Commander - Commander Decks: Collector's Edition - Set of 4"), "REJECT:unclassified");
  assert.equal(key("Magic: The Gathering - Murders at Karlov Manor Commander Deck Display"), "REJECT:unclassified");
  assert.equal(key("Reality Fracture Commander Deck - Multiverse Reforged Case"), "REJECT:unclassified");
  assert.equal(key("Magic Edge of Eternities - Commander Deck Pair"), "REJECT:multiple");
  assert.equal(key("Magic: The Gathering Lorwyn Eclipsed Commander Deck Combo"), "REJECT:multiple");
  // Older Commander lines than the list holds are refused, not filed under a newer set.
  assert.equal(key("Magic The Gathering - Commander 2017 Commander Deck - Vampiric Bloodlust"), "REJECT:no-set");
});

test("Prerelease Packs: one per set, or one per faction when the set has several", () => {
  assert.equal(key("Magic: The Gathering - Murders at Karlov Manor Pre Release Kit"), "prerelease-pack|mkm|");
  assert.equal(key("Murders at Karlov Manor - Prerelease Pack"), "prerelease-pack|mkm|");
  const colleges = ["Lorehold", "Prismari", "Quandrix", "Silverquill", "Witherbloom"].map((c) => key(`Secrets of Strixhaven - Prerelease Pack - ${c}`));
  assert.equal(new Set(colleges).size, 5);
  assert.equal(colleges[3], "prerelease-pack|sos|silverquill");
  assert.notEqual(key("Magic: The Gathering - Secrets of Strixhaven Prerelease Pack"), colleges[0]);
  // An event ticket, a prerelease playmat or a pair of packs is not a Prerelease Pack.
  assert.equal(key("Magic Star Trek - Prerelease Ticket - 6 November"), "REJECT:not-sealed");
  assert.equal(key("Magic: The Gathering Murders at Karlov Manor Pre Release Playmat"), "REJECT:accessory");
  assert.equal(key("Magic the Gathering The Brothers War Prerelease Packs (Pair)"), "REJECT:multiple");
});

test("a product its maker cancelled is no product, however a store still lists it; the other Beginner Boxes and the set's own products stay", () => {
  // Wizards of the Coast, 21 September 2026: the Star Trek Beginner Box is cancelled in all regions.
  for (const t of [
    "Magic: The Gathering - Star Trek Beginner Box",
    "Star Trek - Beginner Box [TRK]",
    "MTG - Star Trek - Beginners Box",
    "MTG Star Trek\u2122 Beginner Box (EN)",
    "Magic The Gathering - Star Trek - Beginner Box",
    "Magic the Gathering Star Trek Beginner Box (Approx 20th Nov 2026)",
  ])
    assert.equal(identify(t), "cancelled", t);
  for (const [t, k] of [
    ["Foundations - Beginner Box", "starter|fdn|beginner"],
    ["Magic: The Gathering \u2013 Star Trek Bundle (VVK - 06.11.2026)", "trk|bundle"],
  ]) {
    const id = identify(t);
    assert.equal(isIdentity(id) ? id.groupKey : id, k, t);
  }
  for (const k of CANCELLED) assert.match(k, /^[a-z-]+\|[a-z0-9]+\|[a-z0-9-]+$/, "a product's own key");
});

test("Scene Boxes, Starter Kits and Beginner Boxes", () => {
  assert.equal(key("FINAL FANTASY - Scene Box - Camp Comrades"), "scene-box|fin|camp-comrades");
  assert.notEqual(key("FINAL FANTASY - Scene Box - Camp Comrades"), key("FINAL FANTASY - Scene Box - Children of Fate"));
  assert.equal(key("The Hobbit Scene Box - Treasures of Smaug"), key("Magic: The Gathering - The Hobbit Scene Box - Treasures of Smaug"));
  assert.equal(key("Magic The Hobbit - Scene Box Display"), "REJECT:unclassified");
  assert.equal(key("Magic: The Gathering - The Hobbit Scene Box Combo"), "REJECT:multiple");
  assert.equal(key("Star Trek - Scene Boxes - Set of 2"), "REJECT:multiple");
  assert.equal(key("Foundations - Beginner Box"), "starter|fdn|beginner");
  assert.equal(key("Foundations - Starter Collection"), "starter|fdn|collection");
  assert.equal(key("Magic: The Gathering - Bloomburrow Starter Kit"), "starter|blb|kit");
  assert.equal(new Set([key("Foundations - Beginner Box"), key("Foundations - Starter Collection")]).size, 2);
  assert.equal(key("Magic: The Gathering - Starter Kit 2023"), "starter|-|2023-kit");
  assert.notEqual(key("Magic the Gathering - Starter Kit 2022"), key("Magic: The Gathering - Starter Kit 2023"));
});

// 2026-12-22: "[FOIL]", "(FOIL)" and "*FOIL*" were thrown away with the shop codes and sellers' notes that brackets and stars usually hold,
// so a foil opened the non-foil's price table on 20 drops. eBay cuts a title at 80 characters, sometimes inside "Rainbow Foil".
test("Secret Lair drops: the foil written in brackets or between stars, or cut off by eBay after 'Rainbow', is still the foil", () => {
  for (const [title, words] of [
    ["Fallout : Beyond Vault 33 [ FOIL ] Secret Lair MTG Sealed", "33-foil-vault"],
    ["MTG Secret Lair x Fallout: Greet the Dog *FOIL* FAST SHIP", "dog-fallout-fast-foil-greet"],
    ["Secret Lair - Diabolical Dioramas (FOIL) | Sealed | Magic The Gathering MTG", "diabolical-dioramas-foil"],
    ["MTG Secret Lair x Sonic the Hedgehog: Turbo Gear *Foil* SEALED - Magic", "foil-gear-sonic-turbo"],
    ["Magic: The Gathering TCG: Secret Lair Tome of the Astral Sorceress - Rainbow Foi", "astral-foil-sorceress-tome"],
    ["Magic: The Gathering TCG: Secret Lair - Secret Lair High: Class of 87 - Rainbow", "87-class-foil-high"],
    ["Magic: The Gathering TCG: Secret Lair x Furby - Furbys The Gathering - Rainbow F", "foil-furby"],
    // and the note that says it is not
    ["Deadpool Secret Lair *Non- FOIL Edition* (NEW) (SEALED)", "deadpool-nonfoil"],
    ["Magic the Gathering (MTG) Secret Lair: Diabolical Dioramas (Non Foil)", "diabolical-dioramas-nonfoil"],
  ])
    assert.equal(key(title), `secret-lair|-|${words}`, title);
  const name = (t: string) => {
    const id = identify(t, {});
    return isIdentity(id) ? id.name : id;
  };
  assert.match(String(name("Fallout : Beyond Vault 33 [ FOIL ] Secret Lair MTG Sealed")), /foil/i, "the page's name says it too");
});

test("Secret Lair drops: by name, foil and non-foil apart, volumes apart, never filed under a set they mention", () => {
  const foil = key("Secret Lair Drop Series - Secret Lair x Marvel's Black Panther - Foil Edition");
  const plain = key("Secret Lair Drop Series - Secret Lair x Marvel's Black Panther");
  assert.equal(foil, "secret-lair|-|black-foil-panther");
  assert.notEqual(foil, plain);
  assert.equal(key("Secret Lair Drop: Secret Lair x Stardew Valley: Welcome to Stardew Valley - Traditional Foil Edition"), "secret-lair|-|foil-stardew-valley-welcome");
  assert.equal(key("Secret Lair Drop: Secret Lair x Stardew Valley: Welcome to Stardew Valley - Non-Foil Edition"), "secret-lair|-|nonfoil-stardew-valley-welcome");
  assert.equal(key("Magic Secret Lair x God of War: Greek"), key("Secret Lair Drop Series - Secret Lair x God of War: Greek"));
  assert.notEqual(key("Magic Secret Lair x God of War: Greek"), key("Magic Secret Lair x God of War: Norse"));
  assert.notEqual(
    key("Secret Lair Drop Series - Secret Lair x Monty Python and the Holy Grail: Vol. 1"),
    key("Secret Lair Drop Series - Secret Lair x Monty Python and the Holy Grail: Vol. 2"),
  );
  assert.notEqual(key("Magic Secret Lair x The Last of Us: Part II"), key("Secret Lair Drop Series - Secret Lair x The Last of Us Part I"));
  // "Secret Lair x Final Fantasy", "x Fallout", "x The Hobbit": a drop, not the set.
  assert.equal(identify("Secret Lair Drop: Secret Lair x Fallout: Rad - Traditional Foil Edition", {}) && key("Secret Lair Drop: Secret Lair x Fallout: Rad - Traditional Foil Edition").split("|")[1], "-");
  assert.equal(key("Secret Lair Drop: Secret Lair x The Hobbit: Desolation - Traditional Foil Edition").split("|")[0], "secret-lair");
  assert.equal(key("Secret Lair Commander Deck: Odds and Ends"), "secret-lair|-|ends-nonfoil-odds");
  // Japanese-language drops are another edition.
  assert.equal(key("Secret Lair Drop Series - Secret Lair x Hatsune Miku: Winter Diva - Japanese"), "REJECT:foreign");
});

test("other decks and collections: Duel Decks, Starter Commander decks, theme decks, From the Vault, Commander Collection", () => {
  assert.equal(key("Duel Decks: Jace vs. Vraska"), key("Magic: The Gathering - Duel Deck Jace Vs Vraska"));
  assert.equal(key("Starter Commander Deck - First Flight"), key("Starter Commander Decks - Commander Deck - First Flight"));
  assert.notEqual(key("Starter Commander Deck - First Flight"), key("Starter Commander Deck - Grave Danger"));
  assert.equal(key("Secrets of Strixhaven - 60-Card Theme Deck - Eerie"), key("Magic: The Gathering - Secrets of Strixhaven Theme Deck - Eerie"));
  assert.equal(key("Secrets of Strixhaven - 60-Card Theme Decks - Set of 2"), "REJECT:multiple");
  assert.equal(key("Commander Collection: Green"), key("Magic: The Gathering - Commander Collection: Green"));
  assert.notEqual(key("Commander Collection: Green"), key("Magic: The Gathering - Commander Collection: Green (Foil)"));
  assert.notEqual(key("From the Vault: Angels"), key("From the Vault: Lore"));
});

test("singles, slabs, accessories and store-made products are refused", () => {
  assert.equal(key("Magic the Gathering Spider Man Legends - Agent Anti-Venom"), "REJECT:unclassified");
  assert.equal(key("Sheoldred, the Apocalypse (Borderless) - Dominaria United"), "REJECT:not-sealed");
  assert.equal(key("Black Lotus PSA 9 Alpha"), "REJECT:not-sealed");
  assert.equal(key("Gamermats Avatar: The Last Airbender Playmat"), "REJECT:accessory");
  assert.equal(key("Magic The Gathering - Wall Scroll - Innistrad Crimson Vow V2"), "REJECT:accessory");
  assert.equal(key("Beadle & Grimm's Avatar: The Last Airbender Token Set (MTG)"), "REJECT:accessory");
  assert.equal(key("Magic: The Gathering Good Games Instant Collection – Small (New)"), "REJECT:not-sealed");
  assert.equal(key("Magic: The Gathering Repack Booster"), "REJECT:not-sealed");
  assert.equal(key("Magic: The Gathering - Bloomburrow Play Booster Combo"), "REJECT:multiple");
  assert.equal(key("Magic: The Gathering - Bloomburrow Play Booster Deluxe Combo"), "REJECT:multiple");
  assert.equal(key("Magic The Gatherig Outlaws Of Thunder Junction Play Booster Multipack (3 Booster Packs Per Sleeve)"), "REJECT:multiple");
  assert.equal(key("Magic The Gathering - Ikoria: Lair of Behemoths Complete Set - Factory Sealed (Premium Foiled)"), "REJECT:unclassified");
  assert.equal(key("Magic: the Gathering - Lord of the Rings: Tales of Middle Earth - Holiday Release Jumpstart Boosters Volume 2 Multipack"), "REJECT:multiple");
  // A set's name is not a count: "Masters 25", "Modern Horizons 3".
  assert.equal(key("Masters 25 Booster Pack"), "a25|draft-booster");
  assert.equal(key("Modern Horizons 3 - Play Booster Box"), "mh3|play-booster-box");
});

test("other languages are refused: a language word, a code, another language's product word", () => {
  assert.equal(key("The Hobbit - Play Booster Pack - French"), "REJECT:foreign");
  assert.equal(key("FINAL FANTASY - Collector Booster Box - Japanese"), "REJECT:foreign");
  assert.equal(key("Magic: The Gathering Final Fantasy Collector Booster Pack Japanese"), "REJECT:foreign");
  assert.equal(key("Lorwyn Eclipsed: Commander - Commander Deck - Blight Curse - French"), "REJECT:foreign");
  assert.equal(key("Marvel Super Heroes - Jumpstart Booster Box - French"), "REJECT:foreign");
  assert.equal(key("FINAL FANTASY - Chocobo Bundle - Japanese"), "REJECT:foreign");
  // …but the English one beside it is kept.
  assert.equal(key("Lorwyn Eclipsed: Commander - Commander Deck - Blight Curse"), "commander-deck|ecl|blight-curse");
});

test("other games are refused, including the ones that share a Universes Beyond name", () => {
  assert.equal(key("Pokemon Surging Sparks Booster Box"), "REJECT:not-magic");
  assert.equal(key("Disney Lorcana Archazia's Island Booster Box"), "REJECT:not-magic");
  assert.equal(key("One Piece Card Game OP-09 Booster Box"), "REJECT:not-magic");
  assert.equal(key("Riftbound Origins Booster Display"), "REJECT:not-magic");
  assert.equal(key("Flesh and Blood Rosetta Booster Box"), "REJECT:not-magic");
  // In two shops' Magic collections, 30 December 2026.
  assert.equal(key("Hololive Card Game: Starter Deck - Tokino Sora & AZKi"), "REJECT:not-magic");
  assert.equal(key("Rush of Ikorr TCG: Act 1 Part 1 Starter Deck - Moonlit Magic (Canada Only)"), "REJECT:not-magic");
  assert.equal(key("Altered: Beyond the Gates Starter Deck: Bravos"), "REJECT:not-magic");
  assert.equal(key("Altered - Beyond the Gates Starter Deck: Bravos"), "REJECT:not-magic");
  assert.equal(key("hololive OCG Starter Deck - Tokino Sora & AZKi"), "REJECT:not-magic");
  assert.equal(key("Final Fantasy TCG Opus XXIII Booster Box"), "REJECT:not-magic");
  assert.equal(key("Final Fantasy Trading Card Game Booster Box"), "REJECT:not-magic");
  assert.equal(key("Magic: The Gathering Final Fantasy Play Booster Box"), "fin|play-booster-box");
});

test("a strict collection needs Magic in the title, or a product word only Magic has", () => {
  assert.equal(key("Bloomburrow Bundle", true), "REJECT:not-magic");
  assert.equal(key("MTG Bloomburrow Bundle", true), "blb|bundle");
  assert.equal(key("Bloomburrow - Play Booster Box", true), "blb|play-booster-box");
  assert.equal(key("Bloomburrow Commander Deck - Family Matters", true), "commander-deck|blb|family-matters");
  assert.equal(key("Secret Lair x Uncharted", true), "secret-lair|-|nonfoil-uncharted");
});

test("store notes and filler never change the identity", () => {
  assert.equal(key("Magic Reality Fracture - Secret Lair Bundle - Pre-Order"), key("Reality Fracture - Secret Lair Bundle"));
  assert.equal(key("Magic: The Gathering - Bloomburrow Bundle | Good Games"), "blb|bundle");
  assert.equal(key("Bloomburrow - Bundle (Pre-Order) [MAX 2 PER CUSTOMER]"), "blb|bundle");
});

test("cleanName drops the lead-in and the store's notes; titleCase keeps the acronyms", () => {
  assert.equal(cleanName("Magic: The Gathering - Secrets of Strixhaven Codex Bundle"), "Secrets of Strixhaven Codex Bundle");
  assert.equal(cleanName("Magic Secret Lair x God of War: Greek"), "Secret Lair x God of War: Greek");
  assert.equal(cleanName("Universes Beyond: Fallout - Mutant Menace Commander Deck"), "Fallout - Mutant Menace Commander Deck");
  assert.equal(cleanName(cleanName("Magic: The Gathering - Secrets of Strixhaven Codex Bundle")), "Secrets of Strixhaven Codex Bundle", "idempotent");
  assert.equal(cleanName("FINAL FANTASY - Scene Box - Camp Comrades"), "FINAL FANTASY - Scene Box - Camp Comrades", "FINAL FANTASY is the set's own capitals");
  assert.equal(titleCase("SECRET LAIR X MTG STARDEW VALLEY"), "Secret Lair x MTG Stardew Valley");
});

test("set product names and slugs come from sets.ts; multi products' from the title", () => {
  const box = identify("Magic: The Gathering - Bloomburrow Play Booster Box");
  assert.ok(isIdentity(box));
  assert.equal(box.name, "Bloomburrow Play Booster Box");
  assert.equal(box.slugBase, "bloomburrow-play-booster-box");
  assert.equal(box.typeLabel, "Play Booster Box");
  const deck = identify("Foundations: Commander - Commander Deck - Calling All Angels");
  assert.ok(isIdentity(deck));
  assert.equal(deck.typeLabel, "Commander Deck");
  assert.equal(deck.name, "Foundations: Commander - Commander Deck - Calling All Angels");
  assert.equal(canonicalName("commander-deck|fdn|all-angels-calling"), null);
});

test("classify, floors and the type list", () => {
  assert.equal(classify("Bloomburrow - Play Booster Box"), "play-booster-box");
  assert.equal(classify("Zendikar Rising Booster Box"), null, "ambiguous line: no type");
  assert.equal(classify("Magic: The Gathering - Lord of the Rings Collector Booster Box Case"), "collector-booster-box-case");
  assert.equal(floorCents("play-booster-box", "US"), 7000);
  assert.equal(floorCents("play-booster-box", "AU"), 10500);
  // Every type has a unique key, label and slug, and a floor.
  for (const f of ["key", "label", "slug"] as const) assert.equal(new Set(PRODUCT_TYPES.map((t) => t[f])).size, PRODUCT_TYPES.length, f);
  for (const t of PRODUCT_TYPES) assert.ok(t.floorUsdCents > 0, t.key);
  assert.equal(TYPE_BY_SLUG.get("commander-decks")?.kind, "multi");
});

test("sets.ts: unique codes and slugs, newest first, every set with a booster line or Commander decks", () => {
  assert.equal(new Set(SETS.map((s) => s.code)).size, SETS.length);
  assert.equal(new Set(SETS.map((s) => s.slug)).size, SETS.length);
  for (let i = 1; i < SETS.length; i++) assert.ok(SETS[i - 1].releaseDate >= SETS[i].releaseDate, `${SETS[i - 1].code} before ${SETS[i].code}`);
  for (const s of SETS) assert.match(s.releaseDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(SET_BY_CODE.get("trk")?.releaseDate, "2026-11-13");
  assert.equal(SET_BY_CODE.get("tla")?.slug, "avatar-the-last-airbender");
  assert.equal(SET_BY_CODE.get("clb")?.slug, "commander-legends-battle-for-baldurs-gate");
  // Every set's own name finds it, with a booster the set was sold in: "Double Masters Collector Booster" is Double Masters 2022's.
  for (const s of SETS) {
    const line = !s.boosters?.length || s.boosters.includes("collector") ? "Collector" : s.boosters[0];
    assert.equal(detectSet(`${s.name} ${line} Booster Box`)?.code, s.code, s.name);
  }
});

test("a plain Bundle with seller words is the set's Bundle; a named bundle stays its own product", () => {
  for (const t of ["Aetherdrift Bundle - Factory Sealed - Fast Ship", "IN HAND Edge of Eternities Bundle"]) {
    const r = identify(t);
    assert.ok(typeof r === "object" && r.type === "bundle", `${t} → ${JSON.stringify(r)}`);
  }
  const named = identify("Duskmourn Nightmare Bundle");
  assert.ok(typeof named === "object" && named.type === "special-bundle");
});

test("a store's own 'BUNDLE:' combo is refused, and a leading set code never names a bundle (real store titles, 2026-10-23)", () => {
  assert.equal(identify("BUNDLE: Reality Fracture Collector Pack, Marvel Play Booster, Reality Fracture Play Booster"), "multiple");
  for (const [t, key] of [["Fra Reality Fracture Bundle", "fra|bundle"], ["MSH Marvel Super Heroes Bundle", "msh|bundle"]] as const) {
    const r = identify(t);
    assert.ok(typeof r === "object" && r.groupKey === key, `${t} → ${JSON.stringify(r)}`);
  }
});

test("a box's own pack count in brackets is what is inside, not a lot (tcgdragon, 2026-10-25); a counted lot is still refused", () => {
  const key = (t: string) => {
    const r = identify(t);
    return typeof r === "string" ? r : r.groupKey;
  };
  assert.equal(key("Magic: The Gathering - Secrets of Strixhaven - Play Booster Box (30x Packs)"), "sos|play-booster-box");
  assert.equal(key("Magic: The Gathering - Secrets of Strixhaven - Collector Booster Box (12x Packs)"), "sos|collector-booster-box");
  assert.equal(key("Magic: The Gathering - Universes Beyond - Marvel Super Heroes - Jumpstart Booster Box (24x Packs)"), "msh|jumpstart-booster-box");
  assert.equal(key("Secrets of Strixhaven Play Booster Box (2x)"), "multiple");
  assert.equal(key("2x Secrets of Strixhaven Play Booster Box"), "multiple");
  assert.equal(key("Secrets of Strixhaven 30x Play Booster Packs"), "multiple");
});

test("store notes never split one product into two (2026-10-26 SEO audit: duplicate pages)", () => {
  const key = (t: string) => {
    const r = identify(t);
    return typeof r === "object" ? r.groupKey : r;
  };
  assert.equal(key("Edge of Eternities Bundle - One per customer"), key("Edge of Eternities Bundle"));
  assert.equal(key("Star Trek - Beam Me Up Bundle (releases Nov 6th)"), key("Star Trek - Beam Me Up Bundle"));
  assert.equal(key("Reality Fracture - Secret Lair Bundle - delayed until after release"), key("Reality Fracture - Secret Lair Bundle"));
  assert.equal(key("Tarkir: Dragonstorm Commander Deck - Mardu Surge (Limit One)"), key("Tarkir: Dragonstorm Commander Deck - Mardu Surge"));
});

test("Star Trek cleanup (2026-10-26): one product per real product; picked, event and lot titles refused", () => {
  const key = (t: string) => {
    const r = identify(t);
    return typeof r === "object" ? r.groupKey : r;
  };
  // A store picks the deck: no specific product.
  assert.equal(key("Star Trek - Commander Deck (Assorted) - PREORDER"), "vague");
  assert.equal(key("Star Trek - Collector Commander Deck (Assorted) - PREORDER"), "vague");
  assert.equal(key("Star Trek - Collector's Commander Decks LIMIT 1 ea. per customer (Preorder: Nov 6th)"), "vague");
  assert.equal(key("Star Trek - Commander Decks LIMIT 1 ea. per customer (Preorder: Nov 6th)"), "vague");
  assert.equal(key("Star Trek - Scene Box (Assorted) - PREORDER"), "vague");
  assert.equal(key("Star Trek TRK Commander Deck"), "vague");
  assert.equal(key("Star Trek TRK Commander Deck - Collector's Editions"), "vague");
  assert.equal(key("Magic: The Gathering – Star Trek Commander Deck: Collector's Edition (EN) (VVK - 06.11.2026)"), "vague");
  assert.equal(key("Magic: The Gathering – Star Trek Commander Decks (DE/EN) (VVK - 06.11.2026)"), "foreign");
  // The four decks together.
  // A bare Carton is priced as one deck by the store that lists it ($69.99): refused, never the set.
  assert.equal(key("Magic: The Gathering - Star Trek Commander Deck Carton"), "unclassified");
  assert.equal(key("Magic the Gathering Star Trek Scene Box - Set of All 2"), "multiple");
  assert.equal(key("Star Trek Commander Deck Set (1 of each) [PREORDER] (MAY BE DELAYED Available Nov 6, 2026)"), "trk|commander-deck-set");
  assert.equal(key("Magic: The Gathering - Star Trek - Commander Deck Set - Pre-Order Release Date: 13th of November 2026"), "trk|commander-deck-set");
  assert.equal(key("MARVEL SUPER HEROES - Commander Decks (1 Carton of 4 Decks, 1 of Each)"), "msh|commander-deck-set");
  // Release-date notes never split a product.
  const ff = key("Star Trek Commander Deck - Federation Fleet");
  assert.equal(ff, "commander-deck|trk|federation-fleet");
  assert.equal(key("Magic: The Gathering - Star Trek - Commander Deck - Federation Fleet - Pre-Order Release Date: 13th of November 2026"), ff);
  assert.equal(key("Star Trek Commander Deck - Federation Fleet (Collector's Edition)"), "commander-deck|trk|collector-federation-fleet");
  assert.equal(key("Magic the Gathering Star Trek Commander Deck - We Are The Bog"), key("Star Trek Commander Deck - We Are the Borg"));
  const beam = key("Star Trek - Beam Me Up Bundle");
  assert.equal(key("Magic: The Gathering – Star Trek „Beam Me Up“ Bundle (VVK - 06.11.2026)"), beam);
  assert.equal(key('Star Trek "Beam Me Up" Fat Pack Bundle'), beam);
  assert.equal(key("Magic: The Gathering: Star Trek ' BEAM ME UP' Special Bundle"), beam);
  assert.equal(key("Magic: The Gathering – Star Trek Bundle (VVK - 06.11.2026)"), "trk|bundle");
  assert.equal(key("Magic Star Trek Bundle (Delays Expected) (Preorder)"), "trk|bundle");
  assert.equal(key("(Preorder) Star Trek Scene Box - Divergent Timelines [TRK]"), key("Star Trek Divergent Timeline Scene Box"));
  // Prerelease events are entries, not the pack; "1 per event" is a purchase limit.
  assert.equal(key("Magic the Gathering Star Trek Pre Release - Friday November 6th 6:30pm"), "not-sealed");
  assert.equal(key("Magic: The Gathering - Star Trek Prerelease | Edinburgh | Sunday 8 November 2026, 12:30pm"), "not-sealed");
  assert.equal(key("Star Trek Magic The Gathering Prerelease events"), "not-sealed");
  assert.equal(key("MTG Magic The Gathering Star Trek Prerelease Pack"), "prerelease-pack|trk|");
  assert.equal(key("Secrets of Strixhaven - Lorehold Prerelease Pack (1 per event) Read Description"), "prerelease-pack|sos|lorehold");
  // Store lots of singles.
  assert.equal(key("Star Trek - Rare Bundle"), "not-sealed");
  assert.equal(key("Star Trek - Uncommon Bundle"), "not-sealed");
  // A set's own code is not a product name; a Fat Pack Bundle: Gift Edition is the Gift Bundle.
  assert.equal(key("Secrets of Strixhaven SOS Commander Deck - Lorehold Spirit"), key("Secrets of Strixhaven Commander Deck : Lorehold Spirit (SoS)"));
  assert.equal(key("The Hobbit Fat Pack Bundle: Gift Edition - The Hobbit"), "hob|gift-bundle");
});

test("a store's 'CCG:' category prefix is not part of the product (2026-11-03: 117 one-store twins)", () => {
  assert.equal(key("CCG: Aetherdrift Bundle"), key("Aetherdrift Bundle"));
  assert.equal(key("CCG: Aetherdrift Prerelease Kit"), key("Aetherdrift Prerelease Pack"));
  assert.equal(key("CCG: Lorwyn Eclipsed Commander Deck - Blight Curse"), key("Lorwyn Eclipsed Commander Deck - Blight Curse"));
  assert.equal(key("CCG: 2022 Pioneer Challenger Deck"), key("2022 Pioneer Challenger Deck"));
  const id = identify("CCG: Aetherdrift Bundle");
  assert.ok(isIdentity(id));
  assert.doesNotMatch(id.name, /^CCG/);
});

// Visitor feedback 2026-11-07: a store's 120-pack sleeved case or "Case of 4" is not the six-box case (store titles read 2026-11-07).
test("cases: a store's other quantity is not the case", () => {
  for (const t of [
    "Magic the Gathering: Marvel Super Heroes Sleeved Play Booster Case (120x Sleeved Boosters)",
    "MTG: The Hobbit Play Booster Sleeved Pack Case (120 Packs)",
    "Play Booster Boxes (Case of 4) | Secrets of Strixhaven | Magic the Gathering TCG",
    "Magic: The Gathering Teenage Mutant Ninja Turtles Pizza Bundle Case (4 Bundles)",
  ]) assert.ok(!["play-booster-box-case", "bundle-case"].includes(classify(t) as string), t);
  assert.equal(classify("Magic: The Gathering Marvel Super Heroes Play Booster Box Case (6 Boxes)"), "play-booster-box-case");
  assert.equal(classify("Teenage Mutant Ninja Turtles - Case da 6 Play Booster Box (ENG)"), "play-booster-box-case");
  assert.equal(classify("Magic the Gathering: Modern Horizons 3 Bundle Case"), "bundle-case");
});

// 2026-11-18 audit (real store titles): other-language store words and catalogue words made a second page of one product.
test("pre-order and language words in other languages, 'CCG' and store SKUs are not part of the product", () => {
  const same: [string, string][] = [
    ["Vorbestellung: MTG - Nauctis: The Sunken Realm - Commander Deck - Blood in the Water (EN)", "MTG: Nauctis: The Sunken Realm - Commander Deck - Blood in the Water (Preorder)"],
    ["Vorbestellung: MTG - Nauctis: The Sunken Realm - Premium Commander Deck - Seal the Deal (EN)", "Nauctis: The Sunken Realm - Premium Edition Commander Deck - Seal the Deal"],
    ["Vorbestellung: MTG - Nauctis: The Sunken Realm - Fat Pack Bundle (EN)", "Nauctis: The Sunken Realm Bundle"],
    ["Magic the Gathering CCG Nauctis The Sunken Realm Merfolk Regiment Commander Deck", "Nauctis: The Sunken Realm - Commander Deck - Merfolk Regiment"],
    ["MTG: Nauctis: The Sunken Realm - Commander Deck - Terrors of the Abys (Preorder)", "Nauctis: The Sunken Realm - Commander Deck - Terrors of the Abyss"],
    ["Marvel Super Heroes Beginner Box - Englisch", "Magic: The Gathering Marvel Super Heroes Beginner Box"],
    ["Bundle Marvel Super Heroes - Inglés", "Marvel Super Heroes Bundle"],
    ["(PREVENTA) Secret Lair Bundle Reality Fracture Inglés - Magic The Gathering", "Reality Fracture Secret Lair Bundle"],
    ["Reality Fracture - Secret Lair Bundle - PREORDINE", "Reality Fracture Secret Lair Bundle"],
    ["Magic: The Gathering: Star Trek Bundle - Englisch - ab 13.11.2026", "Star Trek Bundle"],
    ["Magic the Gathering CCG Universes Beyond Star Trek Bundle MTG-StarTrek-BNDL", "Star Trek Bundle"],
    ["Magic the Gathering CCG Foundations Starter Collection MTG-FND-STC", "Foundations Starter Collection"],
  ];
  for (const [a, b] of same) {
    assert.ok(!key(a).startsWith("REJECT"), a);
    assert.equal(key(a), key(b), a);
  }
  // The Premium deck stays apart from the deck, and the Collector Commander deck from both.
  assert.notEqual(key("Vorbestellung: MTG - Nauctis: The Sunken Realm - Premium Commander Deck - Seal the Deal (EN)"), key("Nauctis: The Sunken Realm - Commander Deck - Seal the Deal"));
  assert.notEqual(key("Vorbestellung: MTG - Marvel: Darkhold Destiny - Collector Commander Deck - Midnight Sons (EN)"), key("Marvel: Darkhold Destiny - Commander Deck - Midnight Sons"));
  // A trailing ITA is the Italian print; a display of three Beginner Boxes is a store's lot (and that box was cancelled). A case's own "(6 Boxes)" stays.
  assert.equal(key("Magic The Gathering Star Trek Prerelease Pack ITA"), "REJECT:foreign");
  assert.equal(key("Magic: The Gathering: Star Trek Beginner Box Display (3 Boxes) - Englisch - ab 13.11.2026"), "REJECT:multiple");
  assert.equal(key("Bloomburrow Play Booster Case (6 Boxes)"), "blb|play-booster-box-case");
  assert.equal(key("Final Fantasy Starter Kit (2 Decks)"), "starter|fin|kit");
});

// 2026-11-19 audit of one-store twins (real store titles): colour identities, "(New Arrival)", "(Single Pack)", misspellings and
// Nauctis's "Collector Edition" (Wizards' name: Premium Edition) each made a second page of a Commander deck other stores list.
test("Commander deck store notes, colours and misspellings join the deck's own page", () => {
  const same: [string, string][] = [
    ["Magic the Gathering: Universes Beyond - Star Trek Collector Commander Deck (Federation Fleet Blue-Red-White)", "Star Trek - Commander Deck - Federation Fleet (Collector's Edition)"],
    ["Magic the Gathering: Universes Beyond - Star Trek Commander Deck (We are the Borg White-Blue-Black)", "Star Trek Commander Deck - We Are the Borg"],
    ["Magic the Gathering: Universes Beyond - Star Trek Commander Deck (Landing Party Green-White-Blue)", "Star Trek Commander Deck - Landing Party"],
    ["MTG: Star Trek - Collector Commander Deck - Klingon Fury (New Arrival)", "Star Trek - Commander Deck - Klingon Fury (Collector's Edition)"],
    ["MTG: Star Trek - Commander Deck - Landing Party (New Arrival)", "Star Trek Commander Deck - Landing Party"],
    ["MTG: Star Trek Collector Commander Deck - Kilngon Fury", "Star Trek - Commander Deck - Klingon Fury (Collector's Edition)"],
    ["Magic the Gathering - Star Trek We Are The Borgs Commander Deck", "Star Trek Commander Deck - We Are the Borg"],
    ["Magic the Gathering Universes Beyond Marvel Darkhold Destiny Gods of Asgard Commander Deck, Collector Edition (Single Pack)", "Marvel Darkhold Destiny Commander Deck - Gods of Asgard (Collector's Edition)"],
    ["Nauctis: The Sunken Realm Commander Deck - Terror Of The Abyss", "Nauctis: The Sunken Realm Commander Deck: Terrors of the Abyss"],
    ["The Ruinous Power—Collector's Edition Warhammer 40,000 Commander Deck", "Warhammer 40,000 - The Ruinous Powers Commander Deck (Collector's Edition)"],
    ["MtG: Nauctis The Sunken Realm - Commander Deck, Collector Edition - Blood in the Water (presale)", "Nauctis: The Sunken Realm Premium Edition Commander Deck: Blood in the Water"],
    ["MtG: Nauctis The Sunken Realm - Commander Deck, Collector Edition - Terrors of the Abyss (presale)", "Nauctis: The Sunken Realm Commander Deck - Terrors of the Abyss (Premium Edition)"],
  ];
  for (const [a, b] of same) {
    assert.ok(!key(a).startsWith("REJECT"), a);
    assert.equal(key(a), key(b), a);
  }
  // Still apart: the plain deck from its foil edition, and before Nauctis a Collector's Edition keeps its own marker.
  assert.notEqual(key("Magic the Gathering: Universes Beyond - Star Trek Collector Commander Deck (Federation Fleet Blue-Red-White)"), key("Star Trek Commander Deck - Federation Fleet"));
  assert.notEqual(key("MtG: Nauctis The Sunken Realm - Commander Deck, Collector Edition - Seal the Deal (presale)"), key("Nauctis: The Sunken Realm Commander Deck: Seal the Deal"));
  assert.equal(key("Warhammer 40,000 - Necron Dynasties Commander Deck (Collector's Edition)"), "commander-deck|40k|collector-dynasties-necron");
});

test("a playmat in a dropped ' | ' segment, and a store's 3-pack bundle, are refused (wrong prices found 20 Nov 2026)", () => {
  assert.equal(identify("Edge of Eternities Commander Deck: World Shaper | Playmat for Magic: The Gathering"), "accessory");
  assert.equal(identify("Avatar: The Last Airbender - Play Booster Pack 3 Pack Bundle"), "multiple");
  // the real products still read
  const deck = identify("Edge of Eternities Commander Deck: World Shaper");
  assert.ok(typeof deck === "object" && deck.type === "commander-deck");
  const b = identify("Magic: The Gathering: Star Trek - Bundle");
  assert.ok(typeof b === "object" && b.type === "bundle");
  const fat = identify("Star Trek Beam Me Up Fat Pack Bundle");
  assert.ok(typeof fat === "object");
});

// 2026-11-20 audit of one-offer Star Trek and Hobbit pages (real store titles).
test("Italian deck names are foreign; 'pick one' listings are vague; store notes join the product's own page", () => {
  for (const t of [
    "Magic - Star Trek: Commander Deck - Flotta della Federazione",
    "Magic - Star Trek: Commander Deck - Furia Klingon",
    "Magic - Star Trek: Commander Deck - Noi Siamo i Borg",
    "Magic - Star Trek: Commander Deck - Squadra di Sbarco",
  ]) assert.equal(identify(t), "foreign", t);
  for (const t of [
    "MTG STAR TREK COMMANDER DECK (CHOOSE YOUR STYLE)",
    "MTG [TRK] Star Trek Commander Decks (4 options)",
    "MTG [TRK] Star Trek Collector Commander Decks (4 options)",
    "Magic The Gathering: Star Trek Commander Deck [Various]",
    "Magic The Gathering: Star Trek (Collector's Edition) Commander Deck [Various]",
    "MTG - Star Trek - Commander Decks (Various Styles)",
    "Magic: The Gathering | TCG: Star Trek | Commander Decks (See Variants)",
    "MTG · Star Trek · Commander Deck (au choix)",
    "Star Trek Individual Commander Decks (MTG)",
    "Magic: The Gathering Star Trek Commander Deck 1pc",
    "Magic: The Gathering Star Trek Commander Deck Standard Edition",
    "MTG Star Trek - Commander Deck (Assorted see instore for availability)",
    "MTG- STAR TREK SCENE BOX- Choose one",
    "MTG STAR TREK SCENE BOX (PICK YOUR SCENE!)",
    "MTG - Star Trek - Scene Box (Various Styles)",
    "Magic the Gathering: The Hobbit - Scene Box [Various]",
    "Magic the Gathering The Hobbit Scene Box 1pc",
  ]) assert.equal(identify(t), "vague", t);
  const same: [string, string][] = [
    ["Star Trek - Beam Me Up Bundle [PREORDER] (DELAYED NO ETA)", "Star Trek Beam Me Up Bundle"],
    ["Star Trek Beam Me Up Bundle (Delayed Availability)", "Star Trek Beam Me Up Bundle"],
    ["MTG: Star Trek - Bundle (New Arrival)", "Magic: The Gathering: Star Trek - Bundle"],
    ["MTG: Star Trek - Scene Box - Enterprise-Q (New Arrival)", "Magic: The Gathering - Star Trek Scene Box - Enterprise-Q"],
    ["MTG: Star Trek - Prerelease Pack (New Arrival)", "Magic: The Gathering Star Trek Prerelease Pack"],
    ["Magic: The Gathering Star Trek Prerelease Pack 1pc", "Magic: The Gathering Star Trek Prerelease Pack"],
    ["Magic the Gathering Marvel Super Heroes Beginner Box 1pc", "Marvel Super Heroes Beginner Box"],
    ["MTG: Reality Fracture - Secret Lair Bundle (New Arrival)", "Reality Fracture Secret Lair Bundle"],
  ];
  for (const [a, b] of same) {
    assert.ok(!key(a).startsWith("REJECT"), a);
    assert.equal(key(a), key(b), a);
  }
  // A named deck sold with a pick-one note still keys onto that deck.
  assert.equal(key("Star Trek Commander Deck - Federation Fleet Standard Edition"), key("Star Trek Commander Deck - Federation Fleet"));
});

test("Premium Edition decks with no deck name are vague; the four Premium decks are not the Commander Deck Set; PRÉCOMMANDE joins", () => {
  // 2026-11-21 audit of "Nauctis: The Sunken Realm - Premium Edition Commander Decks": store-picked single decks (US$80) on one page
  // with the four decks together (C$449.95, EUR329.90).
  for (const t of [
    "MTG Nauctis: The Sunken Realm - Premium Commander Decks",
    "Nauctis: The Sunken Realm - Premium Edition Commander Decks (Pre-Order)",
    "Nauctis: The Sunken Realm - Premium Edition Commander Deck",
    "Magic: The Gathering Nauctis: The Sunken Realm Premium Edition Commander Deck",
    "Magic: the Gathering – Premium Commander Deck – Nauctis: The Sunken Realm",
    "Magic: Magic the Gathering Nauctis the Sunken Realm Premium Commander Decks",
    "(PREORDINE) PREMIUM Commander Decks - Nauctis: The Sunken Realm - Magic: The Gathering - ENG",
  ]) assert.equal(identify(t), "vague", t);
  assert.ok(key("MTG Nauctis: The Sunken Realm Premium Edition Commander Deck Bundle").startsWith("REJECT"));
  assert.ok(key("Magic: The Gathering -  Nauctis: The Sunken Realm Premium Commander Deck - Set of 4").startsWith("REJECT"));
  assert.equal(key("Nauctis: The Sunken Realm Commander Decks (Set of 4) | Magic: The Gathering"), key("Nauctis The Sunken Realm Commander Deck Set of 4"));
  // A named Premium deck keeps its own page, apart from the regular deck.
  assert.equal(
    key("Nauctis: The Sunken Realm - Premium Edition Commander Deck - Seal the Deal"),
    key("Vorbestellung: MTG - Nauctis: The Sunken Realm - Premium Commander Deck - Seal the Deal (EN)"),
  );
  assert.notEqual(key("Nauctis: The Sunken Realm - Premium Edition Commander Deck - Seal the Deal"), key("Nauctis: The Sunken Realm - Commander Deck - Seal the Deal"));
  const same: [string, string][] = [
    ["Nauctis The Sunken Realm Commander Deck Merfolk Regiment (PRÉCOMMANDE) - 2027-02-05", "Nauctis: The Sunken Realm - Commander Deck - Merfolk Regiment"],
    ["Nauctis The Sunken Realm Commander Deck Terrors of the Abyss (PRÉCOMMANDE) - 2027-02-05", "Nauctis: The Sunken Realm - Commander Deck - Terrors of the Abyss"],
    ["Marvel Darkhold Destiny Commander Deck Lords of Hel (PRÉCOMMANDE) - 2027-04-09", "Marvel: Darkhold Destiny - Commander Deck - Lords of Hel"],
  ];
  for (const [a, b] of same) {
    assert.ok(!key(a).startsWith("REJECT"), a);
    assert.equal(key(a), key(b), a);
  }
});

test("One-store twins of 22 Nov: [Prerelease] tags, starter-kit wording, Scene Box spellings, consignment and foreign prints", () => {
  // 2026-11-22 audit of every product with one offer: each title below made its own page beside the product other stores list.
  const same: [string, string][] = [
    // alohacardshop's pre-order shelf tag is not the Prerelease Pack.
    ["Klingon Fury - Magic: The Gathering Star Trek Commander Deck [Prerelease]", "Star Trek Commander Deck - Klingon Fury"],
    ["Magic: The Gathering Star Trek Commander Deck - Federation Fleet [Prerelease]", "Star Trek Commander Deck - Federation Fleet"],
    ["[PRERELEASE] Star Trek Commander Deck - We Are the Borg", "Star Trek Commander Deck - We Are the Borg"],
    ["Magic: The Gathering Star Trek - Collector Booster Pack [Prerelease]", "Star Trek Collector Booster Pack"],
    // A set's kit is one product, however the store describes it.
    ["Magic: the Gathering: Foundations - Learn to Play Beginner Box", "Magic: The Gathering Foundations Beginner Box"],
    ["Magic the Gathering CCG Foundations Learn to Play Beginner Box Single Pack MTG-FND-BGBOX", "Foundations Beginner Box"],
    ["Magic: The Gathering - Bloomburrow Starter Kit - 2 Ready-to-Play Decks", "Bloomburrow Starter Kit"],
    ["MTG Bloomburrow - Starter Kit 2024", "Bloomburrow Starter Kit"],
    ["2024 Magic: The Gathering—Foundations Starter Collection", "Foundations Starter Collection"],
    ["Magic The Gatheing: Foundations - Starter Collection", "Foundations Starter Collection"],
    ["MTG The Lord of the Rings: Tales of Middle-Earth 2 Player Starter Kit", "The Lord of the Rings: Tales of Middle-earth Starter Kit"],
    ["Magic: The Gathering The Lord of the Rings: Tales from Middle Earth - Starter Kit", "The Lord of the Rings: Tales of Middle-earth Starter Kit"],
    ["MTG - Universe Beyond: Assassin's Creed - Beyond Starter Kit", "Assassin's Creed Starter Kit"],
    ["Magic: the Gathering - Final Fantasy Starterset", "Final Fantasy Starter Kit"],
    ["Magic the Gathering: Avater the Last Airbender Beginner Box", "Avatar: The Last Airbender Beginner Box"],
    ["[Special Deals] Magic The Gathering - Avatar The Last Airbender Beginner Box", "Avatar: The Last Airbender Beginner Box"],
    // Scene Box spellings and store notes.
    ["[Magic: The Gathering] The Hobbit Treasures of Smuag Scene Box", "The Hobbit Scene Box - Treasures of Smaug"],
    ["MTG THE HOBBIT SCENE BOX - TREASURE OF SMAUG", "The Hobbit Scene Box - Treasures of Smaug"],
    ["MTG The Hobbit Scene Box: Treasures of Smaug™", "The Hobbit Scene Box - Treasures of Smaug"],
    ["MTG The Hobbit: Scene Box: Crack The Plates (one per customer)", "The Hobbit Scene Box - Crack the Plates"],
    ["Magic: The Gathering TCG: The Hobbit Scene Box - Crack The Plate", "The Hobbit Scene Box - Crack the Plates"],
    ["Scene Box Magic: The Gathering | Lo Hobbit - Treasures of Smaug", "The Hobbit Scene Box - Treasures of Smaug"],
    ["Lo Hobbit - Bundle (ENG)", "The Hobbit Bundle"],
    // Commander deck names: spellings and a slash-separated colour identity.
    ["MTG Reality Fracture Multi Verse Reforged Commander Deck", "Reality Fracture Commander Deck - Multiverse Reforged"],
    ["Magic The Gathering: Reality Fracture - Multiverses Reforged Commander Deck", "Reality Fracture Commander Deck - Multiverse Reforged"],
    ["Magic the Gathering Teenage Mutant Ninja Turtles Commander Deck Turtle Power WHITE/BLUE/BLACK/RED/GREEN", "Teenage Mutant Ninja Turtles Commander Deck - Turtle Power"],
    // "Limit one per customer" is a store note (ettingames).
    ["MtG Teenage Mutant Ninja Turtles Commander Deck - Turtle Power! Limit one per customer", "Teenage Mutant Ninja Turtles Commander Deck - Turtle Power"],
    ["MtG Teenage Mutant Ninja Turtles Bundle Limit one per customer", "Teenage Mutant Ninja Turtles Bundle"],
  ];
  for (const [a, b] of same) {
    assert.ok(!key(a).startsWith("REJECT"), a);
    assert.equal(key(a), key(b), a);
  }
  // A set-less kit still keeps its year: the 2022 and 2023 Starter Kits are two products.
  assert.notEqual(key("Starter Kit (2022)"), key("Starter Kit 2023"));
  // "Masters of the Universe" is a Secret Lair drop's name, never "Universes Beyond".
  assert.ok(key("Secret Lair Drop: Secret Lair x Masters of the Universe: Sold Separately - Non-Foil Edition").includes("universe"));
  // Consignment is a second-hand sale; a pick-one Scene Box names none; Italian and Croatian prints are foreign.
  assert.equal(identify("Starter Kit (2022) (consignment)"), "not-sealed");
  assert.equal(identify("The Hobbit - Play Booster Pack (consignment)"), "not-sealed");
  assert.equal(identify("The Hobbit Scene Boxes (2 Varieties) (4)"), "vague");
  assert.equal(identify("Magic Mondi Altrove Assassin's Creed Starter Kit Mazzi"), "foreign");
  assert.equal(identify("Kutija za početnike (Beginner Box) - Avatar: The Last Airbender"), "foreign");
  // German stores' English packs ("14 Karten", "Englisch") stay English.
  assert.ok(!key("Magic: The Gathering – Star Trek Play Booster (14 Karten)").startsWith("REJECT"));
});

test("2026-11-23 audit: take-home Prerelease kits, Scene Box contents and villains spellings join their product", () => {
  const same: [string, string][] = [
    // A Prerelease Pack sold outside the event is the set's Prerelease Pack.
    ["Magic the Gathering - Aetherdrift - Prerelease Take Home Kit", "Aetherdrift Prerelease Pack"],
    ["MTG AETHERDRIFT PRERELEASE PACK TAKE HOME", "Aetherdrift Prerelease Pack"],
    ["Take Home Prerelease Kit | Universes Beyond: Teenage Mutant Ninja Turtles | Magic the Gathering TCG", "Teenage Mutant Ninja Turtles Prerelease Pack"],
    ["Take Home Pre-Release Kit | Star Trek | Magic the Gathering TCG", "Star Trek Prerelease Pack"],
    ["Magic: The Gathering – Reality Fracture At-Home Prerelease Kit", "Reality Fracture Prerelease Pack"],
    ["MTG The Hobbit Prerelease at Home Pack Kit (No Additional Packs)", "The Hobbit Prerelease Pack"],
    ["Magic: The Gathering – Reality Fracture Prerelease-Pack | 6 Play-Booster & exklusive Foil-Promokarte | ENG", "Reality Fracture Prerelease Pack"],
    // What a Scene Box holds is not which one it is; store spellings of one box.
    ["Magic: The Gathering - Star Trek Scene Box: Enterprise-Q (incl. 3 play boosters)", "Star Trek Scene Box - Enterprise-Q"],
    ["Magic: The Gathering - Star Trek Scene Box: Divergent Timeline (incl. 3 play boosters)", "Star Trek Scene Box - Divergent Timeline"],
    ["Marvel Super Heroes Villians Unleashed Scene Box", "Marvel Super Heroes Scene Box - Villains Unleashed"],
    ["MTG Marvel Super Heroes Scene Box - Villains United", "Marvel Super Heroes Scene Box - Villains Unleashed"],
    ["MTG - The Hobbit - Scene Box - Treasure's Of Smaug", "The Hobbit Scene Box - Treasures of Smaug"],
  ];
  for (const [a, b] of same) {
    assert.ok(!key(a).startsWith("REJECT"), a);
    assert.equal(key(a), key(b), a);
  }
  // The two Marvel Super Heroes Scene Boxes stay apart, and a faction Prerelease Pack keeps its faction.
  assert.notEqual(key("Marvel Super Heroes Scene Box - Heroes United"), key("MTG Marvel Super Heroes Scene Box - Villains United"));
  assert.notEqual(key("Tarkir: Dragonstorm Jeskai Prerelease Pack Take Home"), key("Tarkir: Dragonstorm Prerelease Pack"));
  // A kit with boosters the store added is the store's bundle.
  assert.equal(identify("Star Trek - Take-Home Prerelease Kit (Includes TWO Additional Star Trek Play Boosters)"), "multiple");
});

test("a discovered set's short names file the titles stores shorten it to, and never another set's (2026-11-26)", () => {
  assert.equal(key("MTG Nauctis Play Booster Box (Pre-Order)"), "nau|play-booster-box");
  assert.equal(key("Nauctis: The Sunken Realm Play Booster Box"), "nau|play-booster-box");
  assert.equal(key("Darkhold Destiny Collector Booster Box - Preorder"), "mdd|collector-booster-box");
  assert.equal(key("Nauctis Commander Deck - Merfolk Regiment"), key("Nauctis: The Sunken Realm Commander Deck: Merfolk Regiment"));
  assert.equal(key("Darkhold Destiny Commander Deck - Lords of Hel"), key("Marvel: Darkhold Destiny Commander Deck - Lords of Hel"));
  // "Marvel" alone is no set: Marvel Super Heroes and Marvel's Spider-Man keep theirs.
  assert.equal(key("Marvel Play Booster Box"), "REJECT:no-set");
  assert.equal(key("Magic the Gathering Marvel Super Heroes Play Booster Box"), "msh|play-booster-box");
});

test("Foundations Starter Commander Deck is the Foundations Commander Deck (2026-11-29 audit)", () => {
  assert.equal(key("MtG: Foundations - starter commander deck : Keen Engineering"), key("Foundations Commander Deck - Keen Engineering"));
  assert.equal(key("Magic: The Gathering Foundations Starter Commander Deck Wretched Ranks"), key("Foundations: Commander - Commander Deck - Wretched Ranks"));
  assert.equal(
    key("Magic The Gathering: Reality Fracture Foundations Starter Commander Deck - Tramplesaurus Rex"),
    key("Reality Fracture - Foundations Commander Deck - Tramplesaurus Rex"),
  );
  assert.equal(
    key("Magic The Gathering: Reality Fracture Foundations Starter Commander Deck - Keep Engineering"),
    key("Reality Fracture - Foundations Commander Deck - Keen Engineering"),
  );
  assert.equal(key("Magic: The Gathering – Reality Fracture Foundations Starter Commander Deck – 5 Deck Set"), "fdn|commander-deck-set");
  // Other sets' Starter Commander decks stay Decks, apart from each other.
  assert.equal(key("Starter Commander Deck - First Flight"), "deck|-|first-flight-starter");
});

test("Foundations Starter Commander Deck: word order, FDN code, and what it must not catch", () => {
  assert.equal(key("Magic: The Gathering Starter Commander Deck Foundations Keen Engineering"), key("Foundations Commander Deck - Keen Engineering"));
  assert.equal(key("Commander Deck Display 2 Deck Set"), key("Commander Deck Display 2 Deck Set"));
  assert.notEqual(key("Commander Deck - 2 Deck Set"), "fdn|commander-deck-set");
});

// 2026-11-30: NFKD turned "™" into the letters "TM" glued to the word ("Trek™" -> "TrekTM"), so no set was found and 22 pre-order
// offers (Star Trek, Nauctis) were left out as "no-set". Marks are stripped first; unpluggedgames also drops "Realm".
test("trademark marks do not hide the set; 'Nauctis: The Sunken' (no Realm) is Nauctis", () => {
  const same: Array<[string, string]> = [
    ["Magic: The Gathering® | Star Trek™ Draft Night  (PRE-ORDER)", "Star Trek Draft Night"],
    ["MTG Star Trek™ Beam Me Up Bundle (EN) (PRE ORDER)", "Star Trek Beam Me Up Bundle"],
    ["Magic: The Gathering® Star Trek™ Scene Boxes Enterprise-Q (Pre-Order)", "Star Trek Scene Box Enterprise-Q"],
    ["Magic: the Gathering Nauctis™: The Sunken Commander Deck - Seal the Deal - PRE ORDER", "Nauctis: The Sunken Realm - Commander Deck - Seal the Deal"],
    ["Magic: the Gathering Nauctis™: The Sunken PREMIUM Commander Deck - Merfolk Regiment", "Nauctis: The Sunken Realm - Premium Edition Commander Deck - Merfolk Regiment"],
  ];
  for (const [a, b] of same) assert.equal(key(a), key(b), a);
  assert.equal(detectSet("Star Trek™ Collector Booster")?.code, "trk");
  assert.notEqual(key("Magic: the Gathering Nauctis™: The Sunken PREMIUM Commander Deck - Seal the Deal"), key("Magic: the Gathering Nauctis™: The Sunken Commander Deck - Seal the Deal"));
});

test("Foundations Starter Collection: the spellbook box and the Italian store's English print join it (2026-12-04)", () => {
  const sc = key("Magic: The Gathering Foundations - Starter Collection");
  assert.equal(key("Magic The Gathering: Foundations Starter Collection Spellbook"), sc);
  assert.equal(key("Magic The Gathering: Foundations Starter Collection Spellbook (3 Packs)"), sc);
  assert.equal(key("Foundations - Starter Collection Spellbook"), sc);
  assert.equal(key("Magic: The Gathering Foundations Starter Spellbook"), sc);
  assert.equal(key("MTG - Foundations - Starter Spellbook"), sc);
  assert.equal(key("Magic Foundations: Fondamenti - Starter Collection Box (ENG)"), sc);
  assert.equal(key("Magic Foundations: Fondamenti - Beginner Box Kit (ENG)"), key("Magic: The Gathering Foundations Beginner Box"));
  assert.equal(key("Magic Foundations Fondamenti Beginner Box ENG"), key("Magic: The Gathering Foundations Beginner Box"));
  // What it must not catch: a Signature Spellbook, another set's spellbook, a Fondamenti title with no English marker or an Italian one.
  assert.notEqual(key("Signature Spellbook: Gideon"), sc);
  assert.equal(key("Foundations Starter Collection - Spellbook"), sc);
  assert.equal(key("Foundations Spellbook Starter Collection"), sc);
  assert.notEqual(key("Foundations Jumpstart Starter Spellbook"), sc);
  assert.doesNotMatch(key("Foundations Jumpstart Starter Spellbook"), /\|collection$/);
  // Italian or bilingual prints are foreign, like "(DE/EN)".
  assert.equal(key("Magic Foundations: Fondamenti - Beginner Box"), "REJECT:foreign");
  assert.equal(key("Foundations Fondamenti Beginner Box ENG/ITA"), "REJECT:foreign");
  assert.equal(key("Foundations: Fondamenti Beginner Box (ENG/IT)"), "REJECT:foreign");
  assert.equal(key("MTG - Foundations \\ Fondamenti - Play Booster Display ENG/ITA"), "REJECT:foreign");
});

test("Secret Lair drop with no foil word is its non-foil edition (2026-12-11: duplicate Dune pages)", () => {
  // The same product as the "Non-Foil" title, named by the drop alone (axionnow, gameshack vs bangerpack, tcgplayer).
  assert.equal(key("Secret Lair x Dune: Balance of Power"), key("Secret Lair x Dune: Balance of Power - Non-Foil Edition"));
  assert.equal(key("Secret Lair x Dune: The Balance of Power"), key("Secret Lair Drop: Secret Lair x Dune: Balance of Power - Non-Foil Edition"));
  assert.equal(key("Secret Lair x Dune: Deserts of Arrakis"), key("MTG Secret Lair x Dune: The Deserts of Arrakis (Non-Foil)"));
  // A foil edition stays its own product.
  assert.notEqual(key("Secret Lair x Dune: Balance of Power - Foil Edition"), key("Secret Lair x Dune: Balance of Power"));
  assert.notEqual(key("Secret Lair: Happy Little Gathering Foil Edition"), key("Secret Lair: Happy Little Gathering"));
});

test("foreignByHandle: the language hidden in the store's URL handle (17 Dec)", () => {
  const u = (h: string) => `https://shop.example/products/${h}`;
  assert.equal(foreignByHandle(u("mtg-ikoria-set-booster-box-japanese"), "Ikoria Set Booster Box"), true);
  assert.equal(foreignByHandle(u("der-herr-der-ringe-play-booster-display-de"), "Lord of the Rings Play Booster Display"), true);
  assert.equal(foreignByHandle(u("bloomburrow-bundle-fr"), "Bloomburrow Bundle"), true);
  assert.equal(foreignByHandle(u("foundations-play-booster-box-%E5%89%AF%E6%9C%AC"), "Foundations Play Booster Box"), true);
  // not a language
  assert.equal(foreignByHandle(u("secret-lair-the-eyes-have-it"), "Secret Lair: The Eyes Have It"), false);
  assert.equal(foreignByHandle(u("mtg-secret-lair-x-dune-the-de"), "Secret Lair x Dune"), false);
  // the title says English: the shop copied an old listing
  assert.equal(foreignByHandle(u("bloomburrow-bundle-de"), "Bloomburrow Bundle en"), false);
  assert.equal(foreignByHandle(u("bloomburrow-bundle-de"), "Bloomburrow Bundle (English)"), false);
  assert.equal(foreignByHandle(u("bloomburrow-play-booster-box"), "Bloomburrow Play Booster Box"), false);
});

test("Reality Fracture's own code is FRA: shops that write it are not selling the French print (2026-12-22)", () => {
  // Black Vault Gaming, PunkOuter and about fifteen more write TCGplayer's code behind every title.
  assert.equal(key("Reality Fracture - Play Booster Display [FRA]"), "fra|play-booster-box");
  assert.equal(key("Reality Fracture - Play Booster [FRA]"), "fra|play-booster");
  assert.equal(key("Reality Fracture - Collector Booster [FRA]"), "fra|collector-booster");
  assert.equal(key("Reality Fracture - Bundle [FRA]"), "fra|bundle");
  assert.equal(key("Reality Fracture - Draft Night [FRA]"), "fra|draft-night");
  assert.equal(key("Reality Fracture - Secret Lair Bundle [FRA]"), key("Reality Fracture Secret Lair Bundle"));
  const at = (t: string, market?: string) => {
    const id = identify(t, { market });
    return isIdentity(id) ? id.groupKey : `REJECT:${id}`;
  };
  // Round brackets are the code in the US and the other English-speaking markets, the language where a shop may mean French.
  assert.equal(at("Play Booster Pack - Reality Fracture (FRA)", "US"), "fra|play-booster");
  assert.equal(at("Play Booster Pack - Reality Fracture (FRA)", "EU"), "REJECT:foreign");
  assert.equal(at("Play Booster Pack - Reality Fracture (FRA)", "CA"), "REJECT:foreign");
  assert.equal(at("Play Booster Pack - Reality Fracture (FRA)"), "REJECT:foreign");
  assert.equal(at("Reality Fracture - Play Booster Display [FRA]", "CA"), "fra|play-booster-box");
  // Any other set's "[FRA]", the code at the end, and the word itself still mean French.
  for (const t of [
    "Bloomburrow - Play Booster Display [FRA]",
    "Reality Fracture Play Booster Display \u2013 FRA",
    "Reality Fracture Play Booster Display - French",
    "Reality Fracture - Play Booster Display [FRA] - Fran\u00e7ais",
  ]) assert.equal(at(t, "US"), "REJECT:foreign", t);
  // Its single cards carry the same code and stay out.
  for (const t of ["Hall of Echoes (Borderless) [FRA - 379]", "Liliana the Faultless [FRA - 200]", "Emrakul, the Exigent Doom [FRA - 1 - Mythic] - Reality Fracture"]) {
    assert.ok(at(t, "US").startsWith("REJECT"), t);
  }
});

test("a language the rules did not read: codes in front, in the middle and at the end, 'VF', bilingual prints (2026-12-22)", () => {
  // Each was filed as the English product; the first was the cheapest Final Fantasy Collector box in the US, US$799 beside US$1,792.
  for (const t of [
    "Final Fantasy Jpns Collector's Booster Display",
    "Ikoria Lair of Behemoths - Booster Box (Japaneses)",
    "MTG \u2013 FINAL FANTASY \u2013 FR \u2013 Display 30 boosters",
    "MTG - DE - StarTrek Play Booster Display",
    "MTG - DE - Marvel Super Heroes Bundle",
    "ES \u2013 Magic: The Gathering \u2013 Aetherdrift \u2013 Booster",
    "Magic - Duskmourn: House of Horror Play Booster Display (36 Boosters) - DE - TCG",
    "Lorwyn Eclipsed Play Booster Display \u2013 FRA",
    "Magic: The Gathering\u00ae | Avatar: The Last Airbender\u2122 Beginner Box \u2013 DEU",
    "Magic The Gathering \u2013 Strixhaven School of Mages Draft Booster Box \u2013 SP",
    "Foundations Commander Deck \u2013 Ingenieria Aplicada | Mazo Commander MTG \u2013 ES",
    "MTG \u2013 Edition de Base M21- Display 24 booster (VF)",
    "Booster Ikoria La Terre des B\u00e9h\u00e9moths VF \u2013 Magic the Gathering",
    "Magic the Gathering - Pre-Release: Avatar: The Last Airbender ITA (bianco)",
    "Magic Assassin\u2019s Creed Starter Kit Deck IT",
    "Magic Nauctis \u2013 Commander Deck Seal the Deal (ENG/ITA)",
    "DISPLAY MAGIC INNISTRAD REMASTERED BOOSTERS DE JEU",
  ]) assert.equal(key(t), "REJECT:foreign", t);
  // The English print, said in French or Spanish, stays.
  assert.equal(key("Display 30 Boosters de Jeu Magic: The Gathering - Reality Fracture - Anglais"), "fra|play-booster-box");
  assert.equal(key("Display de Boosters de jeu - Magic - Lorwyn Eclipsed - EN"), "ecl|play-booster-box");
  assert.equal(key("Foundations Commander Deck \u2013 Keen Engineering | Mazo Commander MTG \u2013 EN"), key("Foundations Commander Deck - Keen Engineering"));
  assert.ok(!key("Secret Lair: The Eyes Have It").startsWith("REJECT"));
});

test("'Jumpstart' is the 2020 set only when nothing else is named; a later set's Jumpstart boosters are its own (2026-12-22)", () => {
  // Filed as the 2020 set, Avatar's US$104.95 box was the cheapest "Jumpstart" box beside US$240 and more.
  for (const t of ["Avatar The Last Air Bender Jumpstart Booster Box", "Avatar: Last Airbender Jumpstart Booster Box", "Magic: The Gathering - Avatar The Last Airbender Jumpstart Booster Display"]) assert.equal(key(t), "tla|jumpstart-booster-box", t);
  assert.equal(key("Magic: The Gathering - March of the Machines Jumpstart Booster Box"), "mom|jumpstart-booster-box");
  assert.equal(key("Marvel Super Hero Jumpstart Booster Box"), "msh|jumpstart-booster-box");
  assert.equal(detectSet("Magic Foundation Jumpstart Booster")?.code, "j25");
  assert.equal(detectSet("March of the Machines: The Aftermath Collector Booster Box")?.code, "mat");
  for (const t of [
    "Tous Phyrexians - Booster Jumpstart  - Magic: The Gathering",
    "Magic: The Gathering - Core Set 2022 - Jumpstart Booster Pack",
    "Booster Pack ~ Jumpstart 2021 ~ Magic the Gathering MTG SEALED",
    "Magic The Gathering \u2013 Jumpstart 20022 Booster Box \u2013 EN",
    "Jumpstart - Booster Pack [JMP - 2022]",
  ]) assert.equal(key(t), "REJECT:vague", t);
  for (const t of ["Jumpstart - Booster Box", "2020 Wizards Magic MTG Jumpstart - Booster Box", "Jumpstart - Booster Box [JMP]"]) assert.equal(key(t), "jmp|jumpstart-booster-box", t);
  for (const t of ["Jumpstart - 2020 - Booster Pack", "Magic the Gathering Jumpstart Open Packs"]) assert.ok(!key(t).startsWith("REJECT:vague"), t);
});

test("'LIMIT 1 OF EACH' is a purchase limit, not the set of decks (gatorscardden, 2026-12-22)", () => {
  assert.equal(key("Magic The Gathering Fallout Commander Decks (LIMIT 1 OF EACH)"), "REJECT:vague");
  assert.ok(key("Star Trek Commander Deck Set (1 of each)").startsWith("trk|commander-deck-set"));
  assert.ok(key("MARVEL SUPER HEROES - Commander Decks (1 Carton of 4 Decks, 1 of Each)").startsWith("msh|commander-deck-set"));
});

test("Avatar's Commander's Bundle is its own product; any other set's 'Commander Bundle' is its decks together (2026-12-22)", () => {
  // 37 listings from US$125 to C$274 sat on the page of the plain Bundle (US$60 and up). Wizards made Avatar no Gift Bundle: a shop that
  // sells one means this box.
  for (const t of [
    "Avatar: The Last Airbender - Commander's Bundle [TLA]",
    "Magic The Gathering \u2013 Avatar: The Last Airbender Commander\u2019s Bundle (Englisch)",
    "MTG: Universes Beyond- Avatar the Last Airbender Commander Bundle TLA",
    "Commander's Bundle | Universes Beyond: Avatar The Last Airbender | Magic the Gathering TCG",
    "Magic x Avatar | Avatar: the Last Airbender Commander's Bundle",
    "Avatar La Leyenda de Aang: Commander Bundle (Inglés)",
    "MTG Avatar: The Last Airbender Commander's Bundle (Gift Bundle) Box",
    "Avatar The Last Airbender Commander's Gift Bundle",
    "Magic the Gathering - Avatar The Last Airbender - Gift Bundle",
    "Bundle Gift Edition Avatar: The Last Airbender Ingl\u00e9s - Magic The Gathering",
  ]) assert.equal(key(t), "special-bundle|tla|commander", t);
  assert.equal(canonicalName("special-bundle|tla|commander"), "Avatar: The Last Airbender Commander's Bundle");
  assert.equal(key("Avatar: The Last Airbender Commander's Bundle"), "special-bundle|tla|commander");
  assert.equal(key("Avatar: The Last Airbender - Bundle [TLA]"), "tla|bundle");
  assert.equal(key("Avatar: The Last Airbender - Bundle Case"), "tla|bundle-case");

  assert.equal(key("Final Fantasy - Bundle Commander - 4 Decks (ENG)"), "fin|commander-deck-set");
  assert.equal(key("Lorwyn Eclipsed - Bundle Commander - 2 Decks (ENG)"), "ecl|commander-deck-set");
  assert.equal(key("Magic: Nauctis the Sunken Realm Pre-order Commander Bundle [EARLY BIRD]"), "nau|commander-deck-set");
  assert.equal(key("Magic: The Gathering TCG: Universes Beyond Warhammer 40,000 Commander Bundle Set"), "40k|commander-deck-set");
  assert.equal(key("Magic: Nauctis the Sunken Realm Pre-order Premium Commander Bundle [EARLY BIRD]"), "REJECT:unclassified");
  // Paint sets; a set with no Bundle. Assassin's Creed had one.
  assert.equal(key("Warhammer: Bundles"), "REJECT:unclassified");
  assert.equal(key("Magic: The Gathering - Universes Beyond - Assassin's Creed - Bundle"), "acr|bundle");
  // Every other set's Gift Bundle stays one.
  assert.equal(key("Magic Marvel Super Heroes Bundle Gift Edition"), "msh|gift-bundle");
});

// 2026-12-22, skyfoxgames (Canada): two cards, not fifteen. A Commander deck that says it holds the sample is still the deck.
test("a sample of a Collector Booster is not a Collector Booster", () => {
  for (const t of ["DUSKMOURN - SAMPLE COLLECTOR'S BOOSTER PACK", "Outlaws of Thunder Junction Collector Booster Sample Pack", "Commander Masters Collector Booster Sample"])
    assert.ok(key(t).startsWith("REJECT:"), `${t}: ${key(t)}`);
  assert.equal(key("Duskmourn: House of Horror - Collector Booster Pack"), "dsk|collector-booster");
  assert.equal(classify("Commander Masters Commander Deck - Planeswalker Party with Collector Booster Sample"), "commander-deck");
});

test("Theme Boosters, Seeded Boosters and the Mythic Edition are not the set's boosters (2026-12-22)", () => {
  for (const t of [
    "Guilds of Ravnica - Theme Booster Display Box",
    "War of the Spark - Theme Booster Pack [White]",
    "Ikoria Lair of Behemoths - Theme Booster (Monsters)",
    "Magic: The Gathering Theros Beyond Death Red Theme Booster (35 Cards, Factory Sealed)",
    "MTG Throne of Eldraine Theme Boosters",
    'Secrets of Strixhaven: "Quandrix" Seeded Booster - Secrets of Strixhaven',
    "Ravnica Allegiance - Booster Box (Mythic Edition)",
  ]) assert.equal(key(t), "REJECT:unclassified", t);
  assert.equal(key("Guilds of Ravnica - Booster Box"), "grn|draft-booster-box");
  assert.ok(key("Magic | Lorwyn Eclipsed Theme Deck").startsWith("deck|ecl"));
});

test("two or more packs, decks or Prerelease Packs under one price are not one (2026-12-22)", () => {
  for (const t of [
    "MTG: Foundations Jumpstart Booster 2-Pack",
    "MTG: Foundations Jumpstart 2 Pack Box",
    "MTG FOUNDATIONS JUMPSTART 2-pack boosters",
    "Magic: The Gathering TCG: Avatar the Last Airbender Jumpstart Pack - 2-Packs",
    "Star Trek - Play Booster LEO x3 PACK",
    "Core Set 2020 - Booster LEO x3 PACK",
    "Magic: The Gathering - Secrets of Strixhaven Theme Deck 2-Pack",
    "Magic: The Gathering \u2013 Reality Fracture Prerelease Pack (15 Packs)",
    "MTG Secrets of Strixhaven \u2013 Commander (Mazos sueltos y/o Pack 5) - Ingl\u00e9s",
  ]) assert.equal(key(t), "REJECT:multiple", t);
  // A box, a kit and a bundle say how many packs are inside; a set's own number is no count.
  assert.equal(key("Magic the Gathering - Double Masters 2022 - Collector Booster Box (4 Packs)"), "2x2|collector-booster-box");
  assert.equal(key("Magic The Gathering Double Masters 2022 Collector Booster Box | 4 Packs"), "2x2|collector-booster-box");
  assert.equal(key("MTG MODERN HORIZONS 3 PACK"), "mh3|play-booster");
  assert.ok(key("Magic The Gathering: Foundations Prerelease Kit (6 Packs)").startsWith("prerelease-pack|fdn"));
  assert.ok(key("Lorwyn Eclipsed: Pre-Release Pack (15)").startsWith("prerelease-pack|ecl"));
});

test("a Spanish shop's 'sobres' and 'caja': thirty packs are the box, nine in a Bundle are the Bundle (2026-12-22)", () => {
  assert.equal(key("Magic Play Booster 30 Sobres Star Trek"), "trk|play-booster-box");
  assert.equal(key("Magic | Play Booster 30 Sobres Reality Fracture"), "fra|play-booster-box");
  assert.equal(key("PLAY BOOSTER EDGE OF ETERNITIES (30 SOBRES)"), "eoe|play-booster-box");
  assert.equal(key("Caja Play Booster The Hobbit 30 sobres - Ingl\u00e9s"), "hob|play-booster-box");
  assert.equal(key("Collector Booster Display (12 Sobres) Modern Horizons 3 Ingl\u00e9s - Magic The Gathering"), "mh3|collector-booster-box");
  assert.equal(key("Magic | Bundle 9 Sobres Reality Fracture"), "fra|bundle");
  assert.equal(key("Magic Bundle TCG Marvel Super Heroes (9 Sobres)"), "msh|bundle");
  assert.equal(key("SOBRE PLAY BOOSTER AETHERDRIFT - MAGIC THE GATHERING (INGL\u00c9S)"), "dft|play-booster");
});

test("Prerelease Packs, Scene Boxes and event seats named in other languages (2026-12-22)", () => {
  for (const t of [
    "MTG Star Trek \u2013 Present Pack",
    "MTG Reality Fracture \u2013 Pack Presentaci\u00f3n",
    "Avatar - Pack d'Avant-Premi\u00e8re - Magic: The Gathering",
    "Magic: The Gathering | Star Trek\u2122 Szenenbox | Foil-Szenenkarten, Play-Booster & Sammler-Aufsteller",
    "Magic: The Gathering \u2013 Avatar: The Last Airbender Sammler-Display & Booster (Englisch)",
  ]) assert.equal(key(t), "REJECT:foreign", t);
  for (const t of ["SAMEDI 30 JANVIER 2027 \u00b7 19H00 \u2013 MAGIC : NAUCTIS PRERELEASE (SEALED)", "VENDREDI 29 JANVIER 2027 \u00b7 19H00 \u2013 MAGIC : NAUCTIS PRERELEASE (SEALED)"]) assert.equal(key(t), "REJECT:not-sealed", t);
});

test("a card shop's collector number marks a single card, a shelf code does not (2026-12-22)", () => {
  for (const t of [
    "Damnation (121) - Secret Lair Drop (SLD)",
    "Garruk Wildspeaker (1) - Duel Decks: Garruk vs. Liliana (DDD)",
    "Venser, Shaper Savant (15) - From the Vault: Twenty (V13)",
    "Mind Flayer, the Shadow (SLD-340) [Secret Lair Drop] Foil",
    "Akroma's Vengeance (V13-011) [From the Vault: Twenty] Foil",
    "Eaten by Piranhas - Magic: The Gathering Foundations: Beginner Box (Uncommon) [BFDN-507]",
    "Pack Rat (RVR-455) - Ravnica Remastered",
    "Secret Lair Drop - (SLD-1738) - Berserk (1738) (Borderless)",
  ]) assert.equal(key(t), "REJECT:not-sealed", t);
  for (const t of ["Secret Lair: Purr Majesty [SLD - 33]", "Secret Lair x Chaos Vault Drop: Alien Auroras [Secret Lair Drop Series]", "Reality Fracture - Play Booster Pack [FRA - 2026]"]) assert.ok(!key(t).startsWith("REJECT"), t);
});

test("'Edt.' is Edition: a Collector's or regular Commander deck with no deck named is vague (2026-12-22)", () => {
  assert.equal(key('MTG- Modern Horizons 3 "Collectors Edt. "Commander decks'), "REJECT:vague");
  assert.equal(key("MTG- Warhammer 40K Commander Deck- Regular Edt."), "REJECT:vague");
});

test("'Booster Collector' is a Collector Booster (2026-12-23)", () => {
  assert.equal(key("Marvel Super Heroes - Booster Collector  - Magic: The Gathering"), "msh|collector-booster");
  assert.equal(key("Booster Collector - March of the Machine - The Aftermath - EN"), "mat|collector-booster");
  assert.equal(key("Pr\u00e9commande \u2013 Magic: The Gathering \u2013 Nauctis : le royaume des profondeurs \u2013 Display 12 boosters Collector (EN)"), "nau|collector-booster-box");
  assert.equal(key("Magic - Display Booster Collector - The Hobbit ENG"), "hob|collector-booster-box");
  assert.equal(key("Magic the Gathering: The Hobbit - Collector 6-Box Booster Display Case"), "hob|collector-booster-box-case");
  // Beside another line's name it is what comes with it (our own examples, from the code review).
  for (const t of ["Star Trek Play Booster Display (1 Booster Collector)", "Star Trek Play-Booster Display (1 Booster Collector)", "Star Trek Display Play (30 boosters, 1 Booster Collector)"]) assert.equal(key(t), "trk|play-booster-box", t);
});

test("the German print of a bundle is not the English one; 'alle 4 Decks' is the set of them (2026-12-23)", () => {
  for (const t of ["Marvel Super Heroes Bundle- DE - MTG", "The Hobbit Bundle- DE - MTG", "Magic: The Gathering Star Trek Bundle DE Booster 13+ Wizards of the Coast"]) assert.equal(key(t), "REJECT:foreign", t);
  assert.equal(key("Bundle de Star Trek"), "trk|bundle");
  assert.equal(key("Bundle de Magic: The Gathering X Star Trek \u2013 ENG"), "trk|bundle");
  assert.equal(key("Nauctis: The Sunken Realm Commander Deck - Englisch - Set (alle 4 Decks)"), "nau|commander-deck-set");
  // Our own examples, from the code review.
  for (const t of ["BUNDLE DE FINAL FANTASY MAGIC THE GATHERING", "MTG Final Fantasy Bundle DE (English)"]) assert.equal(key(t), "fin|bundle", t);
  for (const t of ["alle 4 Varianten", "alle 4 Decks verf\u00fcgbar", "Collector Edt. Set (alle 4 Decks)"]) assert.notEqual(key(`Star Trek Commander Deck (${t})`), "trk|commander-deck-set", t);
});

test("a booster box however its shop writes it: 'Boosters Box', 'Pack Box', 'Full Box', 'Sealed box of boosters', 'Box Collector' (2026-12-22)", () => {
  assert.equal(key("Magic The Gathering - Marvel Super Heroes - Play Boosters Box | ENG MTG"), "msh|play-booster-box");
  assert.equal(key("MTG - Innistrad Remastered - Collector Boosters Box ENG"), "inr|collector-booster-box");
  assert.equal(key("Lorwyn Eclipsed Play Booster Pack Box"), "ecl|play-booster-box");
  assert.equal(key("Final Fantasy | Play Booster Sealed Box | Magic: The Gathering"), "fin|play-booster-box");
  assert.equal(key("Marvel Super Heroes Play Booster Full Box"), "msh|play-booster-box");
  assert.equal(key("MARVEL: DARKHOLD DESTINY: Play Booster *Sealed box of boosters*"), "mdd|play-booster-box");
  assert.equal(key("NAUCTIS: THE SUNKEN REALM: Collector Booster *Sealed box of boosters*"), "nau|collector-booster-box");
  assert.equal(key("Magic the Gathering - Box Collector: Lorwyn Eclipsed (12 Booster) ENG"), "ecl|collector-booster-box");
  assert.equal(key("Magic: The Gathering | Teenage Mutant Ninja Turtles - Collector-boosterbox (English)"), "tmt|collector-booster-box");
  // Misspelt or run together.
  assert.equal(key("Outlaws of Thunder Junction Play Booster BoxMagic The Gathering:"), "otj|play-booster-box");
  assert.equal(key("MTG Collector Booster Dislay - Tarkir: Dragonstorm"), "tdm|collector-booster-box");
  assert.equal(key("Collecctor Booster TMNT"), "tmt|collector-booster");
  // "Aftrmath" (eventhorizonhobbies): The Aftermath's 24 five-card boosters led March of the Machine's draft box in Canada, C$149.99 beside C$249.99.
  assert.equal(key("March of the Machine The Aftrmath- Collectors Booster Box"), "mat|collector-booster-box");
  assert.equal(key("March of the Machine The Aftrmath- Draft Booster Box"), "REJECT:vague");
  assert.equal(key("March of the Machine The Aftrmath- Draft Booster Pack"), "REJECT:vague");
  // One pack stays one pack.
  assert.equal(key("Magic Duskmourn House of Horrors Collector Single Booster ENG"), "dsk|collector-booster");
  assert.equal(key("Lorwyn Eclipsed Play Booster Pack"), "ecl|play-booster");
});

test("titles read as one Play Booster that are another product (2026-12-22)", () => {
  for (const t of ["Magic \u2013 Star Trek: Pack d\u2019AP", "MTG : Le Hobbit \u2013 Pack d\u2019AP", "MTG \u2013 Ravnica Remastered : Boite Booster Draft (36)"]) assert.equal(key(t), "REJECT:foreign", t);
  assert.equal(key("MTG \u2013 Ravnica Remastered : Boite Booster collector (12) (Ang)"), "rvr|collector-booster-box");
  assert.equal(key("Magic The Gathering Marvel Super Heroes Premium Double Sleeving Pack 100- Comic Burst Red"), "REJECT:accessory");
  for (const t of [
    "Magic: The Gathering Star Trek Play Booster 3er-Pack Englisch",
    "Magic: The Gathering Double Masters 3-Booster Draft Pack (Factory Sealed)",
    "Magic: the Gathering Foundations Jumpstart 2-Booster Pack",
  ]) assert.equal(key(t), "REJECT:multiple", t);
  for (const t of [
    "MTG Theros Beyond Death Deckbuilder\u2019s Toolkit EN, 4 Booster",
    "Magic: The Gathering Teenage Mutant Ninja Turtles Booster Tin",
    "MTG Teenage Mutant Ninja Turtles - Booster Tin (Assorted)",
  ]) assert.equal(key(t), "REJECT:unclassified", t);
  // A set's decks together, and never the Collector's Edition four on the normal set's page (A$800 to A$1,000 beside A$300).
  assert.equal(key("MTG - Commander - Pack of 4 - FINAL FANTASY - EN"), "fin|commander-deck-set");
  assert.equal(key("PACK COMMANDER (5) \u2013 SECRETS OF STRIXHAVEN \u2013 INGL\u00c9S"), "sos|commander-deck-set");
  assert.notEqual(key("Secretos de Strixhaven: Commander Pack (Inglés)"), "sos|play-booster");
  assert.equal(key("Secretos de Strixhaven: Booster Box (Inglés)"), "sos|play-booster-box");
  for (const t of [
    "MTG Marvel Super Heroes Collector Commander Deck (Set of 4)",
    "Magic: The Gathering \u2014 Marvel Super Heroes - Collectors Commander Deck - Set of 4",
    "Magic the Gathering Marvel Super Heroes English Collector's Commander Deck - Set of 4",
  ]) assert.equal(key(t), "REJECT:unclassified", t);
  assert.equal(key("MTG Final Fantasy - Commander Deck [Collector's Edition] (Counter Blitz)"), "commander-deck|fin|blitz-collector-counter");
});

test("the box that holds a pack: boxOfPack (2026-12-22)", () => {
  const box = (t: string) => {
    const id = identify(t);
    const b = isIdentity(id) ? boxOfPack(id) : null;
    return b && [b.groupKey, b.name, b.slugBase].join(" / ");
  };
  assert.equal(box("Star Trek Play Booster"), "trk|play-booster-box / Star Trek Play Booster Box / star-trek-play-booster-box");
  assert.equal(box("Magic Avatar the Last Airbender Collector Single Booster ENG"), "tla|collector-booster-box / Avatar: The Last Airbender Collector Booster Box / avatar-the-last-airbender-collector-booster-box");
  for (const t of ["Star Trek Play Booster Box", "Star Trek Bundle", "Star Trek Prerelease Pack"]) assert.equal(box(t), null, t);
  // The same identity a box's own title gets, so its rows land on the box's page.
  assert.deepEqual(boxOfPack(identify("Star Trek Play Booster") as SealedIdentity), identify("Star Trek Play Booster Box"));
});

test("a set named by a Roman numeral, a misspelling or a product it never had (2026-12-24)", () => {
  assert.equal(key("Modern Horizons II Collector Booster Box (pre-order)"), "mh2|collector-booster-box");
  assert.equal(key("Modern Horizons II Draft Booster Box (pre-order)"), "mh2|draft-booster-box");
  assert.equal(key("MTG Modern Horizons Draft Booster Box"), "mh1|draft-booster-box");
  assert.equal(key("MTG Magic The Gathering Drakhold Destiny Bundle (Ships April 2027)"), "mdd|bundle");
  assert.equal(key("MTG Magic The Gathering Darkhold Fantasy Gods Of Asgard Commander Deck (Ship April 2027)"), key("Marvel: Darkhold Destiny Commander Deck - Gods of Asgard"));
  assert.equal(key("MTG Magic The Gathering Dark Hold Destiny x6 Collector Booster Box Sealed Case (Ships April 2027)"), "mdd|collector-booster-box-case");
  for (const by of ["Marvel", "Marvel:", "Marvel's", "Marvels", "Marvel’s"]) assert.equal(key(`${by} Darkhold Destiny Bundle`), "mdd|bundle", by);
  // The 2021 set never had a Draft Night; what both sets sold stays where it was, and what a title cannot settle stays refused.
  assert.equal(key("Strixhaven - Draft Night"), "sos|draft-night");
  assert.equal(key("Magic: The Gathering Strixhaven Draft Night Kit Sealed (FREE SHIPPING)"), "sos|draft-night");
  assert.equal(key("Strixhaven: School of Mages Draft Night"), "sos|draft-night");
  assert.equal(key("Strixhaven Collector Booster Pack"), "stx|collector-booster");
  assert.equal(key("Strixhaven Draft Booster Box - 36 Play Boosters"), "REJECT:vague");
  assert.equal(key("Strixhaven: School of Mages Draft Booster Pack"), "stx|draft-booster");
  assert.equal(key("Magic: The Gathering - Nauctis: The Sunken Realm Destiny Bundle: The Sunken Realm Destiny Bundle"), "REJECT:vague");
});

test("a shop's Starter Kit of a set that never had one is the product on its photo (24 December 2026)", () => {
  assert.equal(key("MTG – Avatar: The Last Airbender – Starter Kit – EN"), key("Avatar: The Last Airbender - Beginner Box")); // racoonrises
  assert.equal(key("2022 Arena Starter Kit (Welcoming Vampire & Thundering Raiju)"), key("2022 Arena Starter Kit")); // mysterymtg
  // Foundations has a Starter Collection and a Beginner Box: "Starter Kit" doesn't say which (cardmerchanthamilton).
  assert.notEqual(key("MTG Starter Kit - Foundations"), key("Foundations - Starter Collection"));
  // A set that has a Starter Kit keeps it.
  assert.notEqual(key("Final Fantasy Starter Kit"), key("Final Fantasy Beginner Box"));
});

test("wrong pages found by the weekly catalogue check (31 December 2026)", () => {
  // Scene Boxes sold together are not the set's Bundle, nor four of them the case of it (thegamestore, US$209.99 beside C$822).
  assert.equal(key("Final Fantasy Scene Bundle Sealed Case of Four"), "REJECT:unclassified");
  assert.equal(key("Magic The Gathering: Final Fantasy Scene Bundle"), "REJECT:unclassified");
  assert.equal(key("Magic the Gathering Spiderman Scene Bundle"), "REJECT:unclassified");
  assert.equal(key("FINAL FANTASY Bundle Case"), "fin|bundle-case");
  assert.equal(key("MTG - Nauctis: The Sunken City - Booster Bundle (Pre Order)"), "nau|bundle"); // redriotgames
  assert.equal(key("Magic: Nauctis the Sunken Realm Pre-order Mega Bundle"), "REJECT:multiple"); // thehallofheroes, AU$1,399
  // 2006's theme deck has the 2026 set's name; the set's own products keep it.
  assert.equal(key("Time Spiral Preconstructed Theme Deck - Reality Fracture"), "deck|-|fracture-reality-spiral-theme-time"); // facetofacegames
  assert.equal(key("Time Spiral Remastered Draft Booster Box"), "tsr|draft-booster-box");
  assert.equal(key("Reality Fracture Play Booster Box"), "fra|play-booster-box");
  // What is in the box, a typo and a stock code never make a second product.
  assert.equal(key("Magic: The Gathering Foundations Beginner Box (10 Jumpstart-decks)"), key("Foundations - Beginner Box"));
  assert.equal(key("Magic Foundations Starter Collection (387 kaarten)"), key("Foundations - Starter Collection"));
  assert.equal(key("Magic the Gathering CCG: Final Fantasy Starter Kit Single MTG-FinalFantasy-SKC-1P"), key("Final Fantasy Starter Kit"));
  assert.equal(key("Magic the Gathering: Universed Beyond - Final Fantasy Starter Kit"), key("Final Fantasy Starter Kit"));
  const dune = (drop: string) => `Secret Lair Drop Series: My Arrakis, My Superdrop: Secret Lair x Dune: ${drop} - Secret Lair Drop Series: My Arrakis, My Superdrop (Special)`;
  for (const drop of ["Balance of Power", "Deserts of Arrakis"]) assert.equal(key(dune(drop)), key(`Secret Lair x Dune: ${drop}`), drop);
});

test("a product's name never ends on the shop's word for English (31 December 2026)", () => {
  assert.equal(cleanName("Magic: The Gathering Return to Ravnica Intro Pack Azorius Advance Englisch"), "Return to Ravnica Intro Pack Azorius Advance");
  assert.equal(cleanName("Core Set 2014 - Intro Pack - Fire Surge - EN"), "Core Set 2014 - Intro Pack - Fire Surge");
  assert.equal(cleanName("MTG Final Fantasy Starter Kit – Englisch – Neu & OVP"), "Final Fantasy Starter Kit");
  assert.equal(cleanName("Teenage Mutant Ninja Turtles: Pizza Bundle (Englisch)"), "Teenage Mutant Ninja Turtles: Pizza Bundle");
  assert.equal(cleanName("Star Trek - Klingon Fury Commander Deck"), "Star Trek - Klingon Fury Commander Deck");
});
