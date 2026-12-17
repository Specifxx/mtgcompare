// Guide thumbnails show the real products (owner, 2026-12-17: "thumbnails should feature actual products"): up to three TCGplayer
// product photos per guide, hotlinked (product photos are TCGplayer's own, never copied). Ids are TCGplayer product ids of the
// boxes, bundles and decks the guide is about. A guide with no entry keeps its drawn cover (app/og/guides/[slug]).
const CBB = [723266, 675606, 706142]; // newest Collector Booster Boxes
const set = (...ids: number[]) => ids;

export const GUIDE_PHOTOS: Record<string, number[]> = {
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
  "magic-black-friday-2026": CBB,
  "cheapest-way-to-buy-magic-packs": set(656312, 619674, 604250),
  "where-to-buy-mtg-booster-boxes-australia": set(656312, 723266, 619674),
  "where-to-buy-magic-sealed-online": CBB,
  "magic-sealed-products-explained": set(656312, 656340, 693140),
  "magic-msrp": set(656312, 656340, 723266),
  "how-to-preorder-magic-sets": CBB,
  "magic-release-dates-preorder-calendar": CBB,
  "magic-sealed-market-wrap": CBB,
  "magic-sealed-gifts-under-50": set(656340, 619675, 675634),
  "how-to-avoid-resealed-magic-products": set(656312, 723266),
};

export function guidePhotoUrls(slug: string): string[] {
  return (GUIDE_PHOTOS[slug] ?? []).map((id) => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_in_1000x1000.jpg`);
}
