// Guide: how to spot fake Magic CARDS (how-to-avoid-resealed-magic-products covers boxes). Each check was read on 2 Jan 2027 at its
// source: TCGplayer's seller guide, Draftsim on the green dot, MTG Wiki on the foil stamp and Wizards' own "Buyer Beware". All are
// linked. Destructive tests are named only to say don't. No seller is called a seller of fakes here.
import Link from "next/link";
import type { RegionInfo } from "@/lib/regions";
import { CARDS_HUB } from "@/lib/cards";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, Decisions, GuideBody, guideHref, Lede, NextLinks, Note, Prose, StackTable, type BodyProps, type GuideOutline } from "./kit";
import { faqSection } from "./kit-more";

const GUIDE = GUIDE_BY_SLUG.get("how-to-spot-fake-magic-cards")!;
const TCG = "https://seller.tcgplayer.com/blog/articles/how-to-identify-counterfeit-magic-the-gathering-cards";
const DOT = "https://draftsim.com/green-dot-test-mtg/";
const STAMP = "https://mtg.wiki/page/Foil_stamp";
const WIZARDS = "https://magic.wizards.com/en/news/feature/buyer-beware-2004-04-26";

const Ref = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

export function outline(r: RegionInfo, _data: GuideData): GuideOutline {
  return {
    intro: (
      <Lede>
        <strong>Compare it with a real card from the same set, under a magnifier.</strong> On the back, look in the green circle for four tiny red dots in an L shape. On the front, the black text
        should be solid with sharp edges, and a rare or mythic from 2014 on usually has an oval foil stamp at the bottom. One odd result proves nothing. Two or three do.
      </Lede>
    ),
    sections: [
      {
        id: "you-need",
        title: "What you need",
        body: (
          <Prose>
            <p>
              A cheap jeweller’s loupe, 30x or stronger, costs less than lunch and is the one tool worth owning. You also need a real card to compare with, from the same set if you can. A basic land or
              common from that set will do. Cards were printed in different factories over the years, so a 1995 card and a 2025 card look different under glass and both are real.
            </p>
          </Prose>
        ),
      },
      {
        id: "checks",
        title: "The checks, in order",
        live: true,
        body: (
          <>
            <StackTable
              align="left"
              caption="How to check a Magic card, and what a real one shows"
              head={["Look at", "On a real card", "Works on"]}
              rows={[
                { key: "back", th: "Colour of the back", cells: ["Same brown, blue and yellow as your comparison card", "Every card"] },
                { key: "dot", th: "The green dot", cells: ["Four red dots in an L inside the green circle", "Cards with the normal back"] },
                { key: "black", th: "Black text and lines", cells: ["Solid black with a clean edge, no coloured dots in it", "Nearly all cards"] },
                { key: "rosette", th: "The picture", cells: ["A regular flower-like pattern of dots", "Nearly all cards"] },
                { key: "stamp", th: "The foil stamp", cells: ["A small foil shape set into the card, bottom centre", "Most rares and mythics since Magic 2015"] },
                { key: "feel", th: "Feel and size", cells: ["Same stiffness, thickness and corners as its neighbour", "Every card"] },
              ]}
            />
            <Prose>
              <p>
                Do them in that order and stop as soon as you’re sure. Most bad fakes fail the first one. Wizards’ own advice, back in 2004, was to look at{" "}
                <Ref href={WIZARDS}>the colours on the back, above all the word Magic</Ref>, and it still holds.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "green-dot",
        title: "The green dot test",
        body: (
          <>
            <Prose>
              <p>
                Turn the card over and find the five coloured circles. Put the loupe on the green one. On a real card you’ll see four red specks: three in a column and the fourth beside the bottom one,
                to the right. They make a small L. The design of the back has hardly changed since 1993, so this works on old cards as well as new. <Ref href={DOT}>Draftsim has close-up photos</Ref>.
              </p>
              <p>It has two weak spots. A badly worn back can lose the dots and still be real. And a fake front glued on a real back will pass, which is the trick used on very expensive old cards.</p>
            </Prose>
            <Note>
              So treat the green dot as a way to catch fakes, not as proof that a card is real. Always check the front as well.
            </Note>
          </>
        ),
      },
      {
        id: "stamp",
        title: "The foil stamp, and why some real cards have none",
        body: (
          <Prose>
            <p>
              Since Magic 2015, rares and mythics carry a little foil oval below the text box. On a fake it’s often a flat grey print, a sticker, or foil that doesn’t change as you tilt it. The stamp
              isn’t always an oval: <Ref href={STAMP}>MTG Wiki lists the shapes</Ref>. Universes Beyond cards used a triangle for a few years, and Unfinity has an acorn on cards that aren’t legal in
              tournaments.
            </p>
            <p>
              Commons and uncommons have no stamp as a rule. Neither does anything printed before the summer of 2014. Look up what your exact printing should have before you panic.
            </p>
          </Prose>
        ),
      },
      {
        id: "black-ink",
        title: "Look at the black ink",
        body: (
          <Prose>
            <p>
              If you only learn one loupe check, learn this one. Real cards have the black printed as its own layer. Under the glass the letters of the card’s name are one solid black with a crisp edge.
              Most fakes are scanned and printed again, so the black is made of coloured dots and the edges look furry. Mana symbols show the same thing.{" "}
              <Ref href={TCG}>TCGplayer’s guide for sellers</Ref> has side-by-side pictures, and its advice is the same as ours: no single test settles it.
            </p>
          </Prose>
        ),
      },
      {
        id: "dont",
        title: "Tests that ruin real cards",
        body: (
          <Checklist
            items={[
              <>
                <strong>Bending.</strong> You’ll read that a real card springs back. Some fakes do as well, and some real cards crease.
              </>,
              <>
                <strong>Tearing.</strong> Real cards have a dark layer inside. You’ll have proved it and lost the card.
              </>,
              <>
                <strong>Shining a torch through it.</strong> Harmless, but real cards vary too much for it to mean anything by itself.
              </>,
              <>
                <strong>Water.</strong> People do suggest it. Don’t.
              </>,
            ]}
          />
        ),
      },
      {
        id: "buying",
        title: "Before you buy an expensive card",
        body: (
          <>
            <Decisions
              rows={[
                { when: "It’s well under the market price", then: <>Look up the card first. Sellers of real dual lands know what they have.</> },
                { when: "It’s a Reserved List card", then: <>Cards Wizards has promised not to reprint are the ones worth faking well. Buy from a shop that gives refunds, or buy it graded.</> },
                { when: "The listing says proxy, or “tournament quality”", then: <>That is a seller telling you it isn’t real.</> },
                { when: "There are no close-ups", then: <>Ask for the back, the name line and the stamp. If they won’t, move on.</> },
                { when: "You’re trading at an event", then: <>Ask to take it out of the sleeve. Nobody reasonable minds, and the shop running the event can check it with you.</> },
              ]}
            />
            <Prose>
              <p>
                Worried about a box and not a card? That’s a different problem with different signs, and it’s in{" "}
                <Link prefetch={false} href={guideHref(r, "how-to-avoid-resealed-magic-products")}>how to avoid resealed Magic products</Link>.
              </p>
            </Prose>
          </>
        ),
      },
      {
        id: "got-one",
        title: "If you’ve been sold a fake",
        body: (
          <Prose>
            <p>
              Photograph it next to a real one, through the loupe if your phone can manage it. Message the seller, then open a case with the marketplace or your card company and say “counterfeit”. Look up
              the deadline today, because some are only a few weeks. Keep the card until the case is closed. After that, don’t put it back into trade. Passing it on makes you the person this page warns
              about.
            </p>
          </Prose>
        ),
      },
      faqSection([
        {
          q: "How can you tell if a Magic card is fake?",
          a: "Compare it with a real card from the same set. Check the colour of the back, the four red dots in the green circle, solid black text under a loupe, and the foil stamp on rares printed since 2014. Trust several checks together, never one.",
        },
        { q: "Do all real Magic cards have a foil stamp?", a: "No. It is on most rares and mythic rares printed since Magic 2015. Commons, uncommons and older cards have none." },
        { q: "Is the green dot test reliable?", a: "It catches most fakes. It can fail a real card with a worn back, and a fake front glued on a real back will pass it, so check the front too." },
        { q: "Are proxies the same as fakes?", a: "A proxy made for your own casual games and marked as one is not pretending to be real. The same card sold as genuine is a counterfeit. Neither can be played in official tournaments." },
      ]),
      {
        id: "next",
        title: "Look up your card",
        body: (
          <NextLinks
            links={[
              { href: CARDS_HUB, label: "Magic card prices: search any card", icon: "search" },
              { href: guideHref(r, "how-to-identify-rare-magic-cards"), label: "How to tell which printing you have", icon: "arrow-right" },
              { href: guideHref(r, "magic-card-condition-guide"), label: "Judge its condition", icon: "arrow-right" },
              { href: `/${r.region}/stores`, label: `Stores in ${r.inName}`, icon: "store" },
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
