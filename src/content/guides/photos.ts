// Guide thumbnails show the real products (owner, 2026-12-17: "thumbnails should feature actual products"): up to three TCGplayer
// product photos per guide, hotlinked (product photos are TCGplayer's own, never copied). Ids are TCGplayer product ids of the
// boxes, bundles and decks the guide is about. EVERY guide and post needs an entry (owner, 2026-12-18: "all the guides we output
// have an image thumbnail of an actual product or card"): tests/guide-photos.test.ts fails one without. The first photo is also its
// link preview (photoOg).
const CBB = [723266, 675606, 706142]; // newest Collector Booster Boxes
const set = (...ids: number[]) => ids;

export const GUIDE_PHOTOS: Record<string, number[]> = {
  "magic-bundle-vs-gift-bundle": set(692971, 675617, 675615),
  "magic-draft-night-vs-play-booster-box": set(706162, 706138, 692975),
  "mtg-draft-booster-box-prices": set(484924, 166550, 173362),
  "mtg-jumpstart-box-prices": set(648679, 562156, 287815),
  "final-fantasy-mtg-sealed-prices": set(618893, 618897),
  "lord-of-the-rings-mtg-sealed-prices": set(484912, 484917, 488295),
  "avatar-last-airbender-mtg-sealed-prices": set(648650, 648643, 648684),
  "star-trek-mtg-which-product-to-buy": set(706142, 706150, 706167),
  "edge-of-eternities-mtg-which-product-to-buy": set(619672, 619674, 619673),
  "guilds-of-ravnica-mtg-sealed-prices": set(173362, 173365),
  "marvel-super-heroes-mtg-which-product-to-buy": set(675606, 675615, 675634),
  "the-hobbit-mtg-which-product-to-buy": set(692963, 692960, 692966),
  "teenage-mutant-ninja-turtles-mtg-which-product-to-buy": set(657852, 657849, 657856),
  "spider-man-mtg-which-product-to-buy": set(621110, 621107, 621115),
  "reality-fracture-mtg-which-product-to-buy": set(692983, 692985, 692989),
  "secrets-of-strixhaven-mtg-which-product-to-buy": set(675558, 675561, 675570),
  "lorwyn-eclipsed-mtg-which-product-to-buy": set(656322, 656312, 656340),
  "aetherdrift-mtg-which-product-to-buy": set(604253, 604250, 604256),
  "marvel-darkhold-destiny-mtg-which-product-to-buy": set(723266, 723269, 723292),
  "foundations-mtg-sealed-prices": set(562122, 562125, 693140),
  "magic-boxing-day-sales-2026": set(706138, 675606, 706150),
  "magic-after-christmas-sales-2026": set(706138, 675606, 706150),
  "commander-precon-price-guide": set(675634, 693140, 619677),
  "best-commander-precons-australia": set(675634, 693140, 619677),
  "mtg-bundle-prices": set(723269, 675615, 706150),
  "mtg-prerelease-pack-prices": set(619675, 692973, 656336),
  "collector-booster-box-prices": CBB,
  "is-a-collector-booster-box-worth-it": CBB,
  "play-vs-collector-booster-box-value-by-set": set(619672, 619674, 656322),
  "play-booster-vs-collector-booster-vs-bundle": set(656312, 656322, 656340),
  "mtg-booster-box-prices": set(656312, 723266, 619674),
  "universes-beyond-sealed-price-guide": set(706142, 675606, 618893),
  "best-magic-product-for-beginners": set(656340, 619675, 693140),
  "best-magic-sets-to-buy": CBB,
  "magic-2026-sets-ranked-by-box-price": set(692960, 675555, 706138),
  "mtg-standard-rotation-2027": set(541235, 557241, 529964),
  "best-mtg-booster-boxes-to-buy": set(675603, 706142, 656312),
  "magic-black-friday-2026": CBB,
  "cheapest-way-to-buy-magic-packs": set(656312, 619674, 604250),
  "where-to-buy-mtg-booster-boxes-australia": set(656312, 723266, 619674),
  "where-to-buy-magic-sealed-online": CBB,
  "magic-sealed-products-explained": set(656312, 656340, 693140),
  "magic-msrp": set(656312, 656340, 723266),
  "magic-cards-at-target-walmart-best-buy-gamestop": set(706150, 692983, 675634),
  "magic-cards-at-hmv-smyths-argos": set(733551, 733554, 706167),
  "how-to-preorder-magic-sets": CBB,
  "magic-release-dates-preorder-calendar": CBB,
  "magic-sealed-market-wrap": CBB,
  "magic-sealed-gifts-under-50": set(656340, 619675, 675634),
  "how-to-avoid-resealed-magic-products": set(656312, 723266),
  "how-many-packs-in-magic-products": set(562118, 562122, 562125),
  "secret-lair-drops-explained": set(599975, 454314, 733602),
  "nauctis-card-gallery": set(733519, 733541, 733526), // Salinae, Abyssal Lotus and Tecton: the cards themselves
  "nauctis-commander-decks": set(733583, 733585, 733587),
  "nauctis-mechanics-explained": set(733541, 733526, 733551),
  "nauctis-mtg-which-product-to-buy": set(733551, 733554, 733559),
  "how-to-spot-fake-magic-cards": set(8989, 9232, 619696),
  "magic-card-condition-guide": set(221322, 733553),
  "what-a-complete-magic-set-costs": set(618890, 562118, 541235),
  "magic-sealed-prices-december-2026": set(557241, 618890, 692963),
  "how-to-identify-rare-magic-cards": set(619696, 733553, 221322),
  "magic-the-gathering-set-timeline": set(733551, 619674, 541235),
  "magic-booster-box-prices-by-country": set(733551, 619674, 562118),
};

// The blog's posts (src/lib/blog) need the same: TCGplayer photos of the products each post is about.
export const POST_PHOTOS: Record<string, number[]> = {
  "universes-beyond-took-over-magic-sealed": set(706142, 675606, 618893),
  "star-trek-mtg-chase-cards": set(706142, 706138, 706150),
  "star-trek-collector-booster-contents": set(706142, 706150),
  "reality-fracture-chase-cards": set(692983, 692980, 692985),
  "reality-fracture-collector-booster-products": set(692983, 692985),
  "magic-star-trek-release-date-products": set(706138, 706142, 706150),
  "magic-star-trek-commander-decks": set(706167, 706169, 706171),
  "magic-star-trek-mechanics-explained": set(706138, 706168),
  "where-to-buy-magic-star-trek": set(706142, 706138, 706150),
  "cheapest-magic-booster-boxes": set(733551, 619674, 562118),
  "magic-booster-box-prices": set(733551, 733554, 619674),
  "where-to-buy-magic-cards": set(733551, 562125, 693140),
  "are-magic-cards-cheaper-abroad": set(733551, 619674, 562118),
};

export function guidePhotoUrls(slug: string): string[] {
  return (GUIDE_PHOTOS[slug] ?? []).map((id) => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_in_1000x1000.jpg`);
}

export function postPhotoUrls(slug: string): string[] {
  return (POST_PHOTOS[slug] ?? []).map((id) => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_in_1000x1000.jpg`);
}

/** A guide's or post's link preview: its first real product photo (TCGplayer's 1000-pixel square), or null. */
export function photoOg(slug: string, alt: string, kind: "guide" | "post" = "guide"): { url: string; width: number; height: number; alt: string } | null {
  const url = (kind === "post" ? postPhotoUrls(slug) : guidePhotoUrls(slug))[0];
  return url ? { url, width: 1000, height: 1000, alt } : null;
}
