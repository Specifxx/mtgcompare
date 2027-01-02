// Guide: Magic card condition (NM, LP, MP, HP, DMG), and the same card on TCGplayer, Cardmarket and eBay. The scales were read on 2 Jan
// 2027 on each site's own help page (linked) and paraphrased. We hold no prices by condition, so none is given: ours are for Near Mint.
import Link from "next/link";
import type { RegionInfo } from "@/lib/regions";
import { CARDS_HUB } from "@/lib/cards";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, Decisions, GuideBody, guideHref, Lede, NextLinks, Note, Prose, StackTable, type BodyProps, type GuideOutline } from "./kit";
import { faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("magic-card-condition-guide")!;
const TCG = "https://help.tcgplayer.com/hc/en-us/articles/221430307";
const CARDMARKET = "https://help.cardmarket.com/en/CardCondition";
const EBAY = "https://pages.ebay.com/cardconditions/";

const Ref = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

export function outline(r: RegionInfo, _data: GuideData): GuideOutline {
  return {
    intro: (
      <Lede>
        <strong>Near Mint cards look unplayed. Lightly Played cards have small edge wear. Moderately Played cards are plainly worn, Heavily Played ones are creased or badly whitened, and Damaged cards
        are torn, inked, wet or bent out of shape.</strong> Grade by the worst flaw on the card, front or back.
      </Lede>
    ),
    sections: [
      {
        id: "scale",
        title: "What each condition looks like",
        live: true,
        body: (
          <>
            <StackTable
              align="left"
              caption="Magic card conditions and what to look for"
              head={["Condition", "Edges and corners", "Surface", "In a deck"]}
              rows={[
                { key: "nm", th: "Near Mint (NM)", cells: ["Clean, or one tiny white speck", "No scratches you notice", "Fine without sleeves"] },
                { key: "lp", th: "Lightly Played (LP)", cells: ["Light whitening in places", "A few faint scuffs", "Fine in any sleeve"] },
                { key: "mp", th: "Moderately Played (MP)", cells: ["White along most edges", "Clear scratches, maybe a light crease", "Fine in a solid-back sleeve"] },
                { key: "hp", th: "Heavily Played (HP)", cells: ["Worn all the way round", "Creases, deep scratches", "Usually, in a solid-back sleeve"] },
                { key: "dmg", th: "Damaged (DMG)", cells: ["Torn, split or trimmed", "Ink, water, stickers, bends", "Ask the judge"] },
              ]}
            />
            <Prose>
              <p>
                The names are the ones <Ref href={TCG}>TCGplayer uses</Ref>, and most shops copy them. Its rules treat an artist’s signature as damage. So do crimped edges and bad miscuts, although some
                collectors go looking for exactly those.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "how",
        title: "Check a card in this order",
        body: (
          <>
            <Checklist
              items={[
                <>
                  <strong>Take it out of the sleeve.</strong> You are grading the card, not the plastic.
                </>,
                <>
                  <strong>Look at the back edges.</strong> Magic’s back is dark brown, so white wear shows there long before it shows on the front.
                </>,
                <>
                  <strong>Then the front border.</strong> Black borders show wear. White borders, common in the 1990s and early 2000s, hide it, so look twice.
                </>,
                <>
                  <strong>Tilt it under a lamp.</strong> Scratches, clouding and shuffle marks appear at an angle, above all on foils.
                </>,
                <>
                  <strong>Lay it flat.</strong> A foil that curls isn’t creased. Most foils curl a little and press flat in a binder. A crease stays.
                </>,
              ]}
            />
            <Note>
              Ink over a worn black border is the one to watch for on old cards. Somebody has gone round the edge with a marker to hide white. It counts as Damaged, or Poor on Cardmarket, however good it
              looks in a photo. Look at the side of the card, where the ink soaks in.
            </Note>
          </>
        ),
      },
      {
        id: "sites",
        title: "TCGplayer, Cardmarket and eBay don’t mean the same thing",
        body: (
          <>
            <Prose>
              <p>
                An American buying from Europe for the first time usually gets caught by “Light Played”. On Cardmarket that sits three steps under Near Mint. This is a rough guide to how the scales line
                up. The edges are our reading of each site’s rules.
              </p>
            </Prose>
            <StackTable
              align="left"
              caption="Roughly matching conditions on TCGplayer, Cardmarket and eBay"
              head={["TCGplayer", "Cardmarket", "eBay"]}
              rows={[
                { key: "nm", th: "Near Mint", cells: ["Mint or Near Mint", "Near mint or better"] },
                { key: "lp", th: "Lightly Played", cells: ["Excellent", "Excellent"] },
                { key: "mp", th: "Moderately Played", cells: ["Good or Light Played", "Very good"] },
                { key: "hp", th: "Heavily Played", cells: ["Played", "Poor"] },
                { key: "dmg", th: "Damaged", cells: ["Poor", "Poor"] },
              ]}
            />
            <Prose>
              <p>
                <Ref href={CARDMARKET}>Cardmarket’s page</Ref> has photos of every grade, and it’s the best free lesson in grading we know, wherever you live. <Ref href={EBAY}>eBay’s</Ref> is short and
                asks sellers to describe the worst flaw.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "buy",
        title: "Which condition should you buy?",
        body: (
          <>
            <Decisions
              rows={[
                { when: "You’ll play it in a sleeve", then: <>Lightly Played. It looks the same across the table and costs less.</> },
                { when: "You want it cheap for Commander", then: <>Moderately Played is fine. Ask whether it’s creased.</> },
                { when: "You collect sets in a binder", then: <>Near Mint for new cards. For anything before about 1998, take Lightly Played and be happy.</> },
                { when: "You might sell it again", then: <>Near Mint. It’s the easiest to sell and the hardest to argue about.</> },
                { when: "You plan to grade it", then: <>See it in person or in very good photos. A shop’s Near Mint is a wide band, and a grader’s ten is a narrow one.</> },
              ]}
            />
            <Prose>
              <p>
                The prices on <Link prefetch={false} href={CARDS_HUB}>our card pages</Link> are TCGplayer’s market price, for Near Mint copies. We don’t have prices for played ones, so we won’t quote a
                discount. For a worn card, look at what copies in that condition have sold for on eBay in the last few weeks.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "sell",
        title: "Grading your own cards to sell",
        body: (
          <Prose>
            <p>
              Everyone grades their own cards too kindly. When you can’t decide, go one lower. A buyer who expected Lightly Played and got something nicer comes back, and one who expected Near Mint sends it
              back. Shops that buy cards will check every one against their own scale, so sort yours into clean and not clean before you go and you’ll save half an hour at the counter.
            </p>
            <p>
              Before you grade anything valuable, make sure it’s real. <Link prefetch={false} href={guideHref(r, "how-to-spot-fake-magic-cards")}>That takes a loupe and five minutes</Link>.
            </p>
          </Prose>
        ),
      },
      faqSection([
        { q: "What does NM mean on a Magic card?", a: "Near Mint. The card looks unplayed, with at most a tiny speck of wear you have to look for." },
        { q: "What is the difference between LP and MP?", a: "Lightly Played has small, scattered wear. Moderately Played is worn all over: white along most edges, clear scratches, perhaps a light crease." },
        { q: "Can I play a damaged card in a tournament?", a: "Only if it can’t be told apart from the rest of your deck in its sleeves. The head judge decides." },
        { q: "Is a signed Magic card worth more?", a: "To some collectors. On TCGplayer a signature counts as damage, so a signed card is usually sold with its own photo." },
      ]),
      {
        id: "next",
        title: "Next",
        body: (
          <NextLinks
            links={[
              { href: CARDS_HUB, label: "Near Mint prices: search any card", icon: "search" },
              { href: guideHref(r, "how-to-identify-rare-magic-cards"), label: "Which printing have you got?", icon: "arrow-right" },
              { href: guideHref(r, "what-a-complete-magic-set-costs"), label: "What a complete set costs", icon: "arrow-right" },
            ]}
          />
        ),
      },
    ],
  };
}

export function Body({ r, data }: BodyProps) {
  return <GuideBody guide={GUIDE} r={r} outline={outline(r, data)} />;
}
