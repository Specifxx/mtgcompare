// Each guide's body module, by slug: what /[region]/guides/[slug] renders. Kept apart from the registry (index.ts), which the
// sitemap imports and which must stay free of React and the database.
import type { GuideSlug } from "./index";
import type { GuideModule } from "./kit";
import * as compare from "./play-booster-vs-collector-booster-vs-bundle";
import * as howManyPacks from "./how-many-packs-in-magic-products";
import * as explained from "./magic-sealed-products-explained";
import * as collector from "./is-a-collector-booster-box-worth-it";
import * as whereToBuy from "./where-to-buy-magic-sealed-online";
import * as preorder from "./how-to-preorder-magic-sets";
import * as resealed from "./how-to-avoid-resealed-magic-products";
import * as blackFriday from "./magic-black-friday-2026";
import * as msrp from "./magic-msrp";
import { retailerModule } from "./retailer-kit";
import * as cheapestPacks from "./cheapest-way-to-buy-magic-packs";
import * as bundleVsGift from "./magic-bundle-vs-gift-bundle";
import * as draftNightVsBox from "./magic-draft-night-vs-play-booster-box";
import * as playVsCollector from "./play-vs-collector-booster-box-value-by-set";
import * as universesBeyond from "./universes-beyond-sealed-price-guide";
import * as commander from "./commander-precon-price-guide";
import * as secretLair from "./secret-lair-drops-explained";
import * as gifts from "./magic-sealed-gifts-under-50";
import * as calendar from "./magic-release-dates-preorder-calendar";
import * as wrap from "./magic-sealed-market-wrap";
import * as boxPrices from "./mtg-booster-box-prices";
import * as collectorPrices from "./collector-booster-box-prices";
import * as bundlePrices from "./mtg-bundle-prices";
import * as prereleasePrices from "./mtg-prerelease-pack-prices";
import * as commanderAu from "./best-commander-precons-australia";
import * as boxesAu from "./where-to-buy-mtg-booster-boxes-australia";
import * as beginners from "./best-magic-product-for-beginners";
import * as finPrices from "./final-fantasy-mtg-sealed-prices";
import * as ltrPrices from "./lord-of-the-rings-mtg-sealed-prices";
import * as tlaPrices from "./avatar-last-airbender-mtg-sealed-prices";
import * as trkWhich from "./star-trek-mtg-which-product-to-buy";
import * as spmWhich from "./spider-man-mtg-which-product-to-buy";
import * as rfWhich from "./reality-fracture-mtg-which-product-to-buy";
import * as sosWhich from "./secrets-of-strixhaven-mtg-which-product-to-buy";
import * as eclWhich from "./lorwyn-eclipsed-mtg-which-product-to-buy";
import * as dftWhich from "./aetherdrift-mtg-which-product-to-buy";
import * as tmtWhich from "./teenage-mutant-ninja-turtles-mtg-which-product-to-buy";
import * as hobWhich from "./the-hobbit-mtg-which-product-to-buy";
import * as mshWhich from "./marvel-super-heroes-mtg-which-product-to-buy";
import * as eoeWhich from "./edge-of-eternities-mtg-which-product-to-buy";
import * as grnPrices from "./guilds-of-ravnica-mtg-sealed-prices";
import * as draftBoxes from "./mtg-draft-booster-box-prices";
import * as jumpstartBoxes from "./mtg-jumpstart-box-prices";
import * as nauWhich from "./nauctis-mtg-which-product-to-buy";
import * as nauGallery from "./nauctis-card-gallery";
import * as nauDecks from "./nauctis-commander-decks";
import * as nauMechanics from "./nauctis-mechanics-explained";
import * as mddWhich from "./marvel-darkhold-destiny-mtg-which-product-to-buy";
import * as identifyRare from "./how-to-identify-rare-magic-cards";
import * as spotFakes from "./how-to-spot-fake-magic-cards";
import * as cardCondition from "./magic-card-condition-guide";
import * as setCost from "./what-a-complete-magic-set-costs";
import * as december2026 from "./magic-sealed-prices-december-2026";
import * as fdnPrices from "./foundations-mtg-sealed-prices";
import * as timeline from "./magic-the-gathering-set-timeline";
import { afterChristmas, boxingDay } from "./boxing-day-sales";
import * as ranked2026 from "./magic-2026-sets-ranked";
import * as rotation2027 from "./mtg-standard-rotation-2027";
import * as bestSets from "./best-magic-sets-to-buy";
import * as bestBoxes from "./best-mtg-booster-boxes-to-buy";

export const GUIDE_MODULES: Record<GuideSlug, GuideModule> = {
  "play-booster-vs-collector-booster-vs-bundle": compare,
  "how-many-packs-in-magic-products": howManyPacks,
  "magic-sealed-products-explained": explained,
  "is-a-collector-booster-box-worth-it": collector,
  "where-to-buy-magic-sealed-online": whereToBuy,
  "how-to-preorder-magic-sets": preorder,
  "how-to-avoid-resealed-magic-products": resealed,
  "magic-black-friday-2026": blackFriday,
  "magic-msrp": msrp,
  "magic-cards-at-target-walmart-best-buy-gamestop": retailerModule("magic-cards-at-target-walmart-best-buy-gamestop"),
  "magic-cards-at-hmv-smyths-argos": retailerModule("magic-cards-at-hmv-smyths-argos"),
  "cheapest-way-to-buy-magic-packs": cheapestPacks,
  "play-vs-collector-booster-box-value-by-set": playVsCollector,
  "universes-beyond-sealed-price-guide": universesBeyond,
  "commander-precon-price-guide": commander,
  "secret-lair-drops-explained": secretLair,
  "magic-sealed-gifts-under-50": gifts,
  "magic-release-dates-preorder-calendar": calendar,
  "magic-sealed-market-wrap": wrap,
  "mtg-booster-box-prices": boxPrices,
  "collector-booster-box-prices": collectorPrices,
  "mtg-bundle-prices": bundlePrices,
  "magic-bundle-vs-gift-bundle": bundleVsGift,
  "magic-draft-night-vs-play-booster-box": draftNightVsBox,
  "mtg-prerelease-pack-prices": prereleasePrices,
  "best-commander-precons-australia": commanderAu,
  "where-to-buy-mtg-booster-boxes-australia": boxesAu,
  "best-magic-product-for-beginners": beginners,
  "final-fantasy-mtg-sealed-prices": finPrices,
  "lord-of-the-rings-mtg-sealed-prices": ltrPrices,
  "avatar-last-airbender-mtg-sealed-prices": tlaPrices,
  "star-trek-mtg-which-product-to-buy": trkWhich,
  "spider-man-mtg-which-product-to-buy": spmWhich,
  "reality-fracture-mtg-which-product-to-buy": rfWhich,
  "secrets-of-strixhaven-mtg-which-product-to-buy": sosWhich,
  "lorwyn-eclipsed-mtg-which-product-to-buy": eclWhich,
  "aetherdrift-mtg-which-product-to-buy": dftWhich,
  "teenage-mutant-ninja-turtles-mtg-which-product-to-buy": tmtWhich,
  "the-hobbit-mtg-which-product-to-buy": hobWhich,
  "marvel-super-heroes-mtg-which-product-to-buy": mshWhich,
  "edge-of-eternities-mtg-which-product-to-buy": eoeWhich,
  "guilds-of-ravnica-mtg-sealed-prices": grnPrices,
  "mtg-draft-booster-box-prices": draftBoxes,
  "mtg-jumpstart-box-prices": jumpstartBoxes,
  "nauctis-mtg-which-product-to-buy": nauWhich,
  "nauctis-card-gallery": nauGallery,
  "nauctis-commander-decks": nauDecks,
  "nauctis-mechanics-explained": nauMechanics,
  "marvel-darkhold-destiny-mtg-which-product-to-buy": mddWhich,
  "how-to-identify-rare-magic-cards": identifyRare,
  "how-to-spot-fake-magic-cards": spotFakes,
  "magic-card-condition-guide": cardCondition,
  "what-a-complete-magic-set-costs": setCost,
  "magic-sealed-prices-december-2026": december2026,
  "foundations-mtg-sealed-prices": fdnPrices,
  "magic-the-gathering-set-timeline": timeline,
  "best-magic-sets-to-buy": bestSets,
  "magic-2026-sets-ranked-by-box-price": ranked2026,
  "mtg-standard-rotation-2027": rotation2027,
  "best-mtg-booster-boxes-to-buy": bestBoxes,
  "magic-boxing-day-sales-2026": boxingDay,
  "magic-after-christmas-sales-2026": afterChristmas,
};
