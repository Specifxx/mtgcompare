import { test } from "node:test";
import assert from "node:assert/strict";
import { notNewCondition, refusedForType, refusedListing } from "../src/lib/ebay-rules";
import type { TypeKey } from "../src/lib/sealed-title";

// The product's eBay listings sit at the TOP of its price list, lowest price first, so a part, a single card or the wrong variant
// would lead the page. The "kept" titles are real store and TCGplayer titles (read 2026-10-21), which eBay sellers copy; the
// "refused" ones are those titles with the wording sellers add for a lot, a part, a single or another edition. No live eBay read
// was made for these tests (eBay is called only from the import workflow, never from a test).
const refused = (t: string, type: TypeKey) => refusedListing(t) || refusedForType(t, type);

test("kept: ordinary sealed listings of each type", () => {
  for (const [t, type] of [
    ["Magic: The Gathering - Bloomburrow Play Booster Box", "play-booster-box"],
    ["Reality Fracture - Play Booster Display", "play-booster-box"],
    ["Star Trek - Collector Booster Display", "collector-booster-box"],
    ["Magic: The Gathering - Lord of the Rings Collector Booster Box Case", "collector-booster-box-case"],
    ["The Hobbit - Play Booster Display Case", "play-booster-box-case"],
    ["Magic: The Gathering Final Fantasy Bundle", "bundle"],
    ["Magic: The Gathering Final Fantasy Gift Bundle", "gift-bundle"],
    ["The Hobbit - Play Booster Pack", "play-booster"],
    ["Aetherdrift - Collector Booster Pack", "collector-booster"],
    ["Foundations: Commander - Commander Deck - Calling All Angels", "commander-deck"],
    ["Foundations Commander Decks [Set of 5]", "commander-deck-set"],
    ["Secret Lair Drop: Secret Lair x Stardew Valley: Welcome to Stardew Valley - Non-Foil Edition", "secret-lair"],
    ["Secrets of Strixhaven - Prerelease Pack - Silverquill", "prerelease-pack"],
    ["Magic: The Gathering - Bloomburrow Play Booster Box Factory Sealed - Never Opened", "play-booster-box"],
  ] as [string, TypeKey][])
    assert.ok(!refused(t, type), `${type}: ${t}`);
});

test("refused: lots, several units and the set's other products on a single product's page", () => {
  for (const [t, type] of [
    ["Lot of 3 Bloomburrow Play Booster Packs", "play-booster"],
    ["The Hobbit - Play Booster Pack x10", "play-booster"],
    ["5 Bloomburrow Play Boosters Sealed", "play-booster"],
    ["The Hobbit - Play Booster Display", "play-booster"],
    ["Bloomburrow Play Booster Box 2x Sealed", "play-booster-box"],
    ["36 Bloomburrow Play Boosters (loose, from a box)", "play-booster-box"],
    ["Star Trek - Collector Booster Display", "play-booster-box"],
    ["Star Trek - Play Booster Display", "collector-booster-box"],
    ["Aetherdrift - Collector Booster Pack", "play-booster"],
    ["Magic: The Gathering Final Fantasy Gift Bundle", "bundle"],
    ["Magic: The Gathering Final Fantasy Bundle", "gift-bundle"],
    ["Foundations Commander Decks [Set of 5]", "commander-deck"],
    ["Bloomburrow Play Booster Box Case Fresh", "play-booster-box-case"],
    ["Bloomburrow Play Booster Box with acrylic case", "play-booster-box-case"],
    ["Bloomburrow & Duskmourn Play Booster Box", "play-booster-box"],
  ] as [string, TypeKey][])
    assert.ok(refused(t, type), `${type}: ${t}`);
});

test("refused: parts, singles, opened, damaged, random and other languages", () => {
  for (const [t, type] of [
    ["Bloomburrow Bundle Box Only - No Packs", "bundle"],
    ["Bloomburrow Bundle Lands Only", "bundle"],
    ["Sheoldred, the Apocalypse 107/281 pulled from Dominaria United Set Booster Box", "set-booster-box"],
    ["Bloomburrow Play Booster Box PSA 10", "play-booster-box"],
    ["Bloomburrow Play Booster Box OPENED - empty", "play-booster-box"],
    ["Bloomburrow Play Booster Box Damaged Corner", "play-booster-box"],
    ["Random Bloomburrow Commander Deck", "commander-deck"],
    ["The Hobbit - Play Booster Pack - French", "play-booster"],
    ["FINAL FANTASY - Collector Booster Box - Japanese", "collector-booster-box"],
    ["FINAL FANTASY - Collector Booster Sample Pack", "collector-booster"],
    ["The Hobbit - Collector Booster Omega Pack", "collector-booster"],
    ["Magic Star Trek - Prerelease Ticket - 6 November", "prerelease-pack"],
  ] as [string, TypeKey][])
    assert.ok(refused(t, type), `${type}: ${t}`);
});

// Visitor feedback 2026-11-07 (an eBay seller): the Marvel Super Heroes Play Booster Box Case page's cheapest offer was a 120-pack
// sleeved case, "26% below the median". A case is six boxes; real eBay and store titles read 2026-11-07.
test("cases: another quantity is another product", () => {
  const play = "play-booster-box-case" as const;
  for (const t of [
    "120x Sleeved Play Booster Packs 1x Case Magic the Gathering: Marvel Super Heroes",
    "Marvel Super Heroes Sleeved Play Booster Case 120 Packs MTG MAGIC THE GATHERING",
    "Magic the Gathering: Star Trek Sleeved Booster Case (120 Packs) SEALED CASE",
    "Play Booster Boxes (Case of 4) | Secrets of Strixhaven | Magic the Gathering TCG",
    "Sealed Magic MTG Final Fantasy Play Booster Display Box Case X 20 (120 Boxes)",
  ]) assert.equal(refused(t, play), true, t);
  for (const t of [
    "MASTER SEALED CASE! 24x Collector Booster Box Marvel Super Heroes MSH MTG",
    "MTG TARKIR DRAGONSTORM COLLECTOR BOOSTER BOX SEALED MASTER CASE (24 BOXES)",
  ]) assert.equal(refused(t, "collector-booster-box-case"), true, t);
  for (const t of ["MTG Pizza Bundle Sealed Case (4 Bundles) Teenage Mutant Ninja Turtles English", "Magic MTG: Teenage Mutant Ninja Turtles Special Bundle | Sealed Case of 4 Bundle"])
    assert.equal(refused(t, "bundle-case"), true, t);
  for (const t of [
    "SEALED CASE! 6x Play Booster Box Marvel Super Heroes MSH MTG",
    "Magic MTG Booster Marvel Super Heroes PLAY Booster 6-Box CASE SEALED!",
    "TEENAGE MUTANT NINJA TURTLES Magic Play Booster Box Sealed Case 6x Boosters MTG",
    "Secrets of Strixhaven Play Booster Box Case (6 Booster Boxes) New Sealed Magic",
    "Magic The Gathering Marvel Super Heroes Marvel Play Booster Case Factory Sealed",
  ]) assert.equal(refused(t, play), false, t);
  assert.equal(refused("Marvel Super Heroes Collector Booster Box Case 6 Boxes MTG Sealed English Magic", "collector-booster-box-case"), false);
  assert.equal(refused("Magic the Gathering: Modern Horizons 3 Bundle Case", "bundle-case"), false);
});

// 22 December 2026: every stored eBay title (10,818) was read against the page it stood on. Each of these led its page's prices, or could.
test("refused: one thing out of the box, a fake, two of them, a dinged one, another language", () => {
  for (const t of [
    "Magic The Gathering Marvel Secret Lair Deadpool Card (Foil)",
    "Saturday Morning D&D - Unbreakable Formation Magic: Secret Lair Drop Series",
    "MTG Secret Lair - Ultimate Bonus Card SEALED",
    "Anger Color Banding Secret Lair x MSCHF: The Zeta Set MTG (0296)",
    "Berserk - Wolverine Secret Lair Marvel - Mtg Magic The Gathering - Pack Fresh",
    "MTG Secret Lair Artist Series: Nils Hamm [Upick Foil/Non Foil]August Superdop 22",
    "Tifa Lockhart MTG Final Fantasy VII Chocobo Bundle Card (Tracked Foil)",
    "Magic The Gathering - Marvels Spider-Man Card Bundle, 8 Cards",
    "MTG Aetherdrift Finish Line Bundle Foil Land Pack Sealed w/ First Place Foils",
    "Fan Made Magic Booster Pack Foundations",
    "Magic: The Gathering – FINAL FANTASY Starter Kit – Englisch – 2 ×",
    "Magic MTG Doctor Who Sealed Commander Deck BLAST FROM THE PAST-Dinged",
    "MTG Universe Infinis Assassin's Creed Starter Kit FR Starter Kit",
    "Magic the Gathering / MTG - Arena Starter Kit / Deck (2021) - portugiesisch",
    "Magic Jenseits des Multiversums: Assassin’s Creed Einsteiger-Paket / Starter Kit",
  ]) assert.equal(refusedListing(t), true, t);
  // The same words on the product itself: cards in general, a seller's stock number, Warhammer's 40,000, an English kit in Germany.
  for (const t of [
    "Wizards of the Coast Magic The Gathering Dominaria Trading Card Bundle",
    "Duskmourn House Of Horror The Gathering Commander Deck Miracle Worker X-072",
    "MTG Warhammer 40 000 Tyranid Swarm Collector Commander Deck Sealed Brand New",
    "MTG Warhammer 40,000 Commander Deck Ruinous Powers, UNOPENED.",
    "Magic - Wilds of Ekdraine Starter Kit 2023 - Einsteigerpaket Englisch MTG",
  ]) assert.equal(refusedListing(t), false, t);
});

test("refused by type: a deck with a pack in it is no pack, half a box no box, one deck of an anthology not all four", () => {
  assert.equal(refusedForType("Final Fantasy VI Magic Deck - 100 Cards with Collector Booster Pack & Foil Cards", "collector-booster"), true);
  assert.equal(refusedForType("Magic The Gathering Avatar Jumpstart Booster Individual Decks Sealed", "jumpstart-booster"), false, "half a deck, and sold as one");
  assert.equal(refusedForType("Magic The Gathering Ikoria Lair Of Behemoths Draft Booster Box Set 18 Count", "draft-booster-box"), true);
  assert.equal(refusedForType("MTG The Brothers War Jumpstart Booster Box 18 Packs Magic Cards", "jumpstart-booster-box"), false, "a Jumpstart box holds 18");
  assert.equal(refusedForType("MTG Magic Breed Lethality Commander Anthology Sealed Deck w/ Box Foil Atraxa", "deck"), true);
});

// 2026-12-22: about 100 price tables on Dex and MTG opened with a listing that was not the product (the peak study read every first eBay row).
test("eBay's own condition: used, opened or graded is never a sealed product, in any language; ungraded and unspecified stay", () => {
  for (const c of ["Graded", "Bewertet", "Valutata", "Gradée", "Gecategoriseerd", "Used", "Gebraucht", "Usato", "Tweedehands", "Open Box/Used", "Geöffnete Box/Gebraucht"]) assert.ok(notNewCondition(c), c);
  for (const c of [
    "New/Factory Sealed",
    "Neu/Fabrikversiegelt",
    "Neuf/scellé en usine",
    "Nieuw/Verzegeld in fabriek",
    "New without tags",
    "Unspecified",
    "Ungraded",
    "Nicht bewertet",
    "Non gradé",
    "Niet gecategoriseerd",
    "",
    null,
    undefined,
  ])
    assert.ok(!notNewCondition(c), String(c));
});

test("refused: a deck without its box, a worn or opened one, the seller's READ!, a card of a drop, another game, a shop's display of packs", () => {
  for (const [t, type] of [
    ["MTG Star Trek Landing Party Commander Deck only (outerbox not included)", "commander-deck"],
    ["MTG Marvel Super Heroes Commander Deck Wakanda Forever SEALED DECK NO BOX", "commander-deck"],
    ["Scions & Spellcraft Final Fantasy Sealed Commander Deck Only Minimal, Magic MTG", "commander-deck"],
    ["Magic The Gathering March Of The Machine Commander Deck Tinker Time READ - 99%", "commander-deck"],
    ["Corrupting Influence Precon Phyrexia All Will Be One Commander Deck MTG Openned", "commander-deck"],
    ["Magic TCG: The Hobbit 'Treasures of Smaug' Scene Box - Brand New (read)", "scene-box"],
    ["MTG Avatar The Last Airbender Scene Box Tea Time at the Jasmine Dragon NEW READ!", "scene-box"],
    ["MtG Magic The Gathering Secret Lair Phyrexian Faves Selection", "secret-lair"],
    ["Deadpool, Trading Card Secret Lair: Marvel's Deadpool MTG SLD", "secret-lair"],
    ["Solforge Fusion Booster Kit NEW Sealed First Edition Stoneblade 2022 Starter Set", "starter"],
    ["Magic the Gathering Booster - Horizons Innistrad Ikoria Core Phyrexia MTG DE EN", "draft-booster"],
    ["MTG MARVEL SUPER HEROES PRERELEASE PACK (PACK OF 15)", "prerelease-pack"],
    ["MTG FOUNDATIONS PLAY BOOSTER (PACK OF 36)", "play-booster"],
  ] as [string, TypeKey][])
    assert.ok(refused(t, type), `${type}: ${t}`);
});

test("kept: what those rules came close to (a drop called Shades Not Included, one called Read the Fine Print, a set beside its world)", () => {
  for (const [t, type] of [
    ["MTG Secret Lair: Shades Not Included (Foil Edition) Sealed", "secret-lair"],
    ["MTG Secret Lair Read the Fine Print Foil Etched Sealed Magic the Gathering", "secret-lair"],
    ["MTG Sealed Secret Lair Drop: X Marvel's: Deadpool!!", "secret-lair"],
    ["Magic: The Gathering Strixhaven Collector Booster Pack - 15 Cards, Pack of 15", "collector-booster"],
    ["Magic: The Gathering Aetherdrift Collector Booster (1 Pack of 15 Cards)", "collector-booster"],
    ["MTG Lost Caverns of Ixalan Commander Deck - Blood Rites - Precon, Sealed", "commander-deck"],
    ["Magic Innistrad MTG Crimson Vow Draft Booster Box MTG", "draft-booster-box"],
    ["Magic the Gathering Murders at Karlov Manor Ravnica: Clue Edition Bundle English", "special-bundle"],
  ] as [string, TypeKey][])
    assert.ok(!refused(t, type), `${type}: ${t}`);
});
