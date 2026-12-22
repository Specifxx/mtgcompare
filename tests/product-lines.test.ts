// The product lines read by Wizards' own list (lib/product-lines.ts), and the single products shops name in two ways. Every title is a
// real shop's, from the listings of 22 December 2026, and most of them stood on a page of their own beside the product's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LISTED_PRODUCTS, SAME_PRODUCT_PAIRS } from "../src/lib/product-lines";
import { identify, isIdentity, TYPE_BY_KEY, type TypeKey } from "../src/lib/sealed-title";
import { SET_BY_CODE } from "../src/lib/sets";

function key(title: string): string {
  const id = identify(title, { strict: false });
  return isIdentity(id) ? id.groupKey : `REJECT:${id}`;
}

/** Every title is that product, or refused for that reason. */
function all(expected: string, titles: readonly string[]) {
  for (const t of titles) assert.equal(key(t), expected, t);
}

test("a set's Commander decks: by the deck's name, however it is spelled and whatever else the title says", () => {
  all("commander-deck|sos|pestilence-witherbloom", [
    "Secrets of Strixhaven Commander Deck - Witherbloom Pestilence",
    "MTG Secrets of Strixhaven – Commander deck - WHITERBLOOM PESTILENCE",
    "Secrets of Strixhaven Commander Deck: Witherebloom Pestilence (SoS)",
  ]);
  all("commander-deck|eoe|counter-intelligence", ["MTG Edge of Eternities Commander Deck - Counter Intel", "MTG Edge of Eternities Commander Deck Counter Intelligence – Englisch – Neu & OVP"]);
  all("commander-deck|blb|away-squirreled", ["MTG - Bloomburrow - Commander Deck - Squirrelled Away", "Magic: the Gathering Bloomburrow Commander Deck - Squirrled Away"]);
  all("commander-deck|lci|ramp-tor-veloci", ["Lost Caverns of Ixalan Veloci-Raptor Commander Deck", "MTG The Lost Caverns of Ixalan Velociramptor – Commander Deck – ENG"]);
  all("commander-deck|clb|flayarrrs-mind", ["MTG - Battle for Baldur's Gate - Commander Deck (Mind Flayarrrs)", "Commander Legends Battle for Baldur's Gate Commander Deck - Mind Flayarrs EN"]);
  // By its hero, its colours beside its name, or its name in the shop's language on an English print.
  all("commander-deck|pip|scrappy-survivors", ["Magic the Gathering: Fallout Commander Deck- Dog Meat", "Fallout: Out of the Vault - Scrappy Survivors Commander Deck", "Magic Fallout – Commander Deck Sopravvissuti Agguerriti (ENG)"]);
  all("commander-deck|cmm|party-planeswalker", ["Commander Masters Commander Deck - Commodore Guff"]);
  all("commander-deck|fdn|ranks-wretched", ["MTG — Foundations Commander Deck: Wretched Ranks (Black)", "MTG: Foundations Starter Commander Deck - Wretched Ranks (Mono-Black)"]);
  all("commander-deck|msh|doom-prevails", ["Magic: The Gathering – Marvel Super Heroes Commander Deck: Doom obsiegt (EN)"]);
  // The Turtles have one deck; every other set has several, and a title that names none is none of them.
  all("commander-deck|tmt|power-turtle", ["Magic The Gathring - Teenage Mutant Ninja Turtles - Commander Deck"]);
  all("REJECT:vague", ["Aetherdrift Commander Deck DRC", "Mtg Bloomburrow Commander Deck (Single Deck)", "MtG: Star Trek Commander deck (4 varianten)"]);
  // The Collector's Edition is another product than the deck.
  all("commander-deck|msh|collector-fantastic-four", ["MtG: Marvel Super Heroes - CE Commander Deck : Fantastic Four", "MTG Marvel Super Heroes Commander Deck - Fantastic Four (Gold)"]);
});

test("Final Fantasy's Commander decks: by name, hero or the game's number, and Limit Break's Game Edition apart", () => {
  all("commander-deck|fin|revival-trance", ["Final Fantasy VI Commander Deck", "Final Fantasy VI Revival Trance Commander Deck", "Final Fantasy Commander Deck - Revival Trance"]);
  all("commander-deck|fin|break-limit", ["Final Fantasy VII Limit Break Commander Deck", "MTG Final Fantasy Holiday FFVII Commander Deck"]);
  all("commander-deck|fin|blitz-counter", ["Magic the Gathering Final Fantasy Commander Deck - FFX", "MTG Final Fantasy - Commander Deck - FFX: Counter Blitz"]);
  all("commander-deck|fin|scions-spellcraft", ["Final Fantasy Commander Deck - FFXIV Scions & Spellcraft"]);
  all("commander-deck|fin|collector-revival-trance", ["Magic: The Gathering - Final Fantasy Collector Commander Deck (Terra)", "FINAL FANTASY: Commander - Collector Commander Deck - VI Revival Trance"]);
  all("commander-deck|fin|break-collector-limit", ["Magic: The Gathering - Final Fantasy Collector Commander Deck (Cloud)"]);
  // With a code for the video game, at about twice the price (TCGplayer 656732).
  all("commander-deck|fin|break-game-limit", ["Final Fantasy VII Game Edition Commander Deck", "MTG: Universes Beyond- Final Fantasy FFVII Video Game Commander Deck (FIC)"]);
});

test("a deck, a bundle or a drop under another set's name is its own set's", () => {
  all("commander-deck|sos|lorehold-spirit", ["Commander Deck Strixhaven deck Lorehold Spirit"]);
  all("special-bundle|sos|codex", ["Strixhaven Codex Bundle Gift"]);
  // The 2021 set's own decks and its Bundle stay the 2021 set's.
  all("commander-deck|stx|legacies-lorehold", ["Magic The Gathering - Commander Deck - Strixhaven: School Of Mages - V2 Lorehold Legacies"]);
  // Sold beside Reality Fracture, under its name.
  all("commander-deck|fdn|engineering-keen", ["Magic The Gathering: Reality Fracture Foundations Starter Commander Deck - Keep Engineering", "Foundations Commander Deck: Keen Engineer"]);
});

test("the Scene Boxes: by the scene, the hero or the game", () => {
  all("scene-box|fin|children-fate", ["MTG Final Fantasy 8 VIII Children of Fate Scene Box", "Final Fantasy VIII Children of Fate Holiday Scene Box"]);
  all("scene-box|fin|alexandria-siege", ["Final Fantasy The Siege of Alexandra Scene Box", "Final Fantasy IX The Siege of Alexandria Holiday Scene Box"]);
  all("scene-box|tla|at-dragon-jasmine-tea-time", ["Avatar Scene Box Tea Time", "Avatar: The Last Airbender Scene Box (Tea time at the Jasmin Dragon)"]);
  all("scene-box|tla|black-invasion-sun", ["Magic: The Gathering - Avatar: The Last Airbender Scene Box - The Black Son Invasion", "SCENE BOX THE BLACK SUN INVASION - AVATAR LA LEYENDA DE AANG - MAGIC THE GATHERING (INGLÉS)"]);
  all("scene-box|msh|unleashed-villains", ["MTG MARVEL SUPER HEROES SCENE BOX (Villains)", "Marvel Super Heroes Scene Box - Villains Unleased"]);
  all("scene-box|trk|enterprise", ["MTG STAR TREK SCENE BOX - Entreprise Q"]);
  all("scene-box|ltr|flight-king-witch", ["Lord of the Rings: Tales of Middle-Earth - Holiday Scene Box - Witch-King"]);
  // Spider-Man has one; a title that names none of a set's, or a pack of both, is neither.
  all("scene-box|spm|showdown-spectacular-spidey", ["MTG Marvel Spiderman - Scene Box", "Scene Box de Marvel’s Spider-Man"]);
  all("REJECT:multiple", ["MTG – The Hobbit Scene Box – PACK de 2 – INGLES"]);
  all("REJECT:vague", ["MTG: Final Fantasy Holiday Scene Box", "MTG- MARVEL SUPER HEROES SCENE BOX (Choose one Heroes or Villans)"]);
});

test("a set's named bundle, which some shops call its Gift Bundle", () => {
  all("special-bundle|trk|beam-me", ["Star Trek - Gift Bundle", "Star Trek Beam Me Up Bundle"]);
  all("special-bundle|fra|lair-secret", ["MTG Reality Fracture Gift Bundle", "MtG: Reality Fracture - Secret Lair Gift Bundle"]);
  all("special-bundle|tmt|pizza", ["MTG Teenage Mutant Ninja Turtles - Gift Bundle", "Magic Teenage Mutant Ninja Turtles Pizza Bundle (Inverell)"]);
  all("special-bundle|tmt|team-turtle", ["MTG: TMNT Play Team Up Bundle"]);
  all("special-bundle|fin|chocobo", ["MTG FINAL FANTASY BUNDLE CHOCOBOX", "Final Fantasy Chocobo Holiday Bundle"]);
  all("special-bundle|dsk|nightmare", ["MTG Duskmourn House of Horrors Nightmare Bundle"]);
  // The plain Bundle is another product, and a set with no named one keeps its Gift Bundle.
  all("dsk|bundle", ["MTG Duskmourn House of Horrors Bundle"]);
  all("znr|gift-bundle", ["Zendikar Rising Gift Bundle"]);
});

test("a Prerelease Pack sold by its colour, hero or house", () => {
  all("prerelease-pack|tla|red-zuko", ["Avatar: The Last Airbender Zuko Prerelease Pack", "Magic The Gathering - Avatar - Prerelease kit (Red)"]);
  // "La leyenda de Aang" is the set's Spanish name, not the white pack's hero.
  all("prerelease-pack|tla|aang-white", ["Avatar : The Last AirBender Box Prerelease Box Aang", "Magic The Gathering - Avatar - Prerelease kit (Yellow)"]);
  all("prerelease-pack|bro|alliance-iron-urza", ["Magic the Gathering - The Brothers War - Urzas Iron Alliance - Pre-release Kit"]);
  // One of five, whichever the shop sends.
  all("prerelease-pack|sos|", ["Secrets of Strixhaven Prerelease Kit (Multiple Types)", "Magic - Geheimnisse von Strixhaven Prerelease Pack – EN"]);
  all("prerelease-pack|dsk|", ["Duskmourn: House of Horrors - Pre Release Kit"]);
});

test("the 60-card Theme Decks and the Challenger, Pioneer Challenger and Starter Commander Decks go by the deck's name", () => {
  all("deck|sos|eerie-theme", ["Eerie Theme Deck", "60-Card Theme Deck - Eerie"]);
  all("deck|ecl|pirates-theme", ["Standard Theme Deck Pirates", "MTG – Pirates Theme Deck - Inglés"]);
  // Either deck of the set, or the two together.
  all("deck|ecl|theme", ["Lorwyn Eclipsed Theme Deck (Pirates or Angels)"]);
  all("REJECT:multiple", ["Magic: The Gathering Lorwyn Eclipsed Theme Deck Set (2 Decks)"]);
  // With no set and no name: any of forty years of them.
  all("REJECT:vague", ["Magic the Gathering 60-Card Theme Decks", "Magic the Gathering: Theme Deck"]);

  all("deck|-|2018-aggro-challenger-hazoret", ["Hazoret Aggro Challenger Deck (Magic the Gathering)", "Magic The Gathering - Challenger Deck - Hazoret Aggro"]);
  all("deck|-|2020-cavalcade-challenger-charge", ["Challenger Decks - Cavalcade Charge", "MtG Challenger Decks 2020: Cavaclade Charge"]);
  all("deck|-|2021-burn-challenger-mono-pioneer-red", ["Pioneer Challenger Deck Mono Red Burn"]);
  // 2022's Dimir Control and Gruul Stompy each exist twice: Standard's and Pioneer's.
  all("deck|-|2022-challenger-control-dimir", ["Dimir Control - Challenger Deck", "Magic The Gathering: Standard Challenger Decks 2022 - Dimir Control"]);
  all("deck|-|2022-challenger-control-dimir-pioneer", ["Magic The Gathering - Pioneer Challenger Deck - Dimir Control", "Pioneer Challenger Deck 2022: Pioneer Dimir Control [Q01 - 2022]"]);

  all("deck|-|starter-token-triumph", ["Starter Commander Deck 2022: Token Triumph", "Evergreen Starter Commander Deck 2022 - Token Triumph - EN"]);
  all("deck|-|destruction-draconic-starter", ["Magic the Gathering Starter Commander Deck -  Draconnic Destruction New"]);
});

test("Secret Lair drops shops name with or without the superdrop, the brand or the artist", () => {
  all("secret-lair|-|33-nonfoil-vault", ["Secret Lair X Fallout: Vault 33", "Secret Lair: Drop Series - Secret Lair x Fallout (Beyond Vault 33 - Non-Foil Edition)", "MTG SECRET LAIR FALLOUT BEYOND VAULT 33 REGULAR"]);
  all("secret-lair|-|33-foil-vault", ["Secret Lair X Fallout Beyond Vault 33 Traditional Foil"]);
  all("secret-lair|-|nonfoil-uncharted", ["Secret Lair X Playstation - Uncharted", "Uncharted - Secret Lair x PlayStation"]);
  all("secret-lair|-|god-greek-nonfoil-war", ["Secret Lair x Playstation : God of War: Greek", "MTG - Secret Lair - God of War Vengeance(Greek)"]);
  all("secret-lair|-|i-last-nonfoil-part", ["Last of Us Part 1 - Secret Lair", "MTG : Secret Lair The Last of Us 01"]);
  all("secret-lair|-|forbidden-horizon-into-nonfoil-west", ["MTG Forbidden West Non-Foil Secret Lair", "Magic – Secret Lair – Horizon"]);
  all("secret-lair|-|arrakis-deserts-nonfoil", ["Magic – Secret Lair : Dune 02", "Dune Secret Lair Desert of Arakis"]);
  // Shops are sent one named drop of a superdrop, so the title without a drop's name is that one.
  all("secret-lair|-|nonfoil-stardew-valley-welcome", ["Secret Lair x Stardew Valley", "Stardew Valley Secret Lair"]);
  all("secret-lair|-|foes-friends-nonfoil-sonic", ["Secret Lair- Sonic The Hedgehog", "MTG Sonic Legends Secret Lair"]);
  all("secret-lair|-|gear-nonfoil-sonic-turbo", ["MTG- Secret Lair X Sonic: Turbo Gear- Reg. Edt"]);
  // Deadpool's drop and the April Fools' one with his name on it are two.
  all("secret-lair|-|deadpool-nonfoil", ["Secret Lair Marvel Deadpool", "Secret Lair: April Pools"]);
  all("secret-lair|-|deadpool-fixed-i-it-nonfoil-re-welcome-you", ["MTG - Secret Lair Marvel's Deadpool I Fixed It You're Welcome"]);
  all("secret-lair|-|black-foil-panther", ["Secret Lair x Marvel Black Panther FOIL", "Secret Lair Drop Series - Secret Lair x Marvel's Black Panther - Foil Edition"]);
  // The artist, with and without the series' name.
  all("secret-lair|-|baxa-nonfoil-thomas", ["Secret Lair: Artist Series: Thomas Baxa", "Secret Lair: Drop Series - Artist Series (Thomas Baxa)"]);
  all("secret-lair|-|bartel-foil-jen", ["Secret Lair - Special Guest- Jen Bartel - Foil"]);
  // Volumes of one drop stay apart.
  assert.notEqual(key("Secret Lair - Showcase: Kaldheim Part 2"), key("Secret Lair Drop: Showcase Kaldheim Part 1 (non foil)"));
});

test("a title that names a whole superdrop, or several of its drops, is no one drop", () => {
  all("REJECT:vague", [
    "Magic: The Gathering: Secret Lair - Avatar: The Last Airbender Superdrop",
    "Magic: The Gathering: Secret Lair x Stardew Valley: Superdrop of the Moonlight Jellies",
    "Magic: The Gathering: FINAL FANTASY Secret Lair Drop (English)",
    "Secret Lair X Playstation - God of War",
    "MTG: Secret Lair Drop- The Last of Us",
  ]);
  all("secret-lair|-|fantasy-final-foil-over", ["Secret Lair x Final Fantasy: Game Over | FOIL"]);
});

test("a single card named after its drop is not the drop", () => {
  for (const t of ["Angrath, Captain of Chaos (Stained Glass) (527) [Secret Lair Drop Series]", "MTG: Okaun, Eye of Chaos - Secret Lair Drop Series (TCG)"]) {
    const id = identify(t, { strict: false });
    assert.ok(!isIdentity(id) || !LISTED_PRODUCTS.some((p) => id.groupKey.startsWith(`${p.type}|${p.set ?? "-"}|${p.signature}`)), t);
  }
});

test("Double Masters had Draft Boosters only: a Collector one is Double Masters 2022's", () => {
  all("2x2|collector-booster", ["Magic the Gathering: Double Masters Collector Booster"]);
  all("2xm|draft-booster-box", ["Double Masters Draft Booster Box"]);
});

test("every listed product is a type and a set we have, its words written as the title rules write them, once", () => {
  const seen = new Set<string>();
  for (const p of LISTED_PRODUCTS) {
    const k = `${p.type}|${p.set ?? "-"}|${p.signature}`;
    assert.ok(TYPE_BY_KEY.has(p.type), k);
    assert.ok(!p.set || SET_BY_CODE.has(p.set), k);
    assert.equal(p.signature, [...new Set(p.signature.split("-"))].sort().join("-"), k);
    assert.ok(!seen.has(k), `${k} twice`);
    seen.add(k);
  }
  assert.ok(seen.size > 200);
});

test("SAME_PRODUCT leads to a page that stays, of a type and a set we have", () => {
  for (const [from, to] of SAME_PRODUCT_PAIRS) {
    assert.ok(!SAME_PRODUCT_PAIRS.has(to), `${from} leads to ${to}, which leads on`);
    for (const k of [from, to]) {
      const [type, set, signature, ...rest] = k.split("|");
      assert.equal(rest.length, 0, k);
      assert.ok(TYPE_BY_KEY.has(type as TypeKey), k);
      assert.ok(set === "-" || SET_BY_CODE.has(set), k);
      assert.equal(signature, [...new Set(signature.split("-"))].sort().join("-"), k);
    }
    assert.equal(from.split("|")[0], to.split("|")[0], `${from} and ${to} are two types`);
  }
});
