// One layout for the chain-store guides (retailers.ts holds the facts): who sells Magic, today's prices at the stores we compare, what to do in
// order, each chain, a checklist, and every source with the day it was read.
import { Fragment, type ReactNode } from "react";
import Link from "@/components/Link";
import { money } from "@/lib/format";
import type { RegionInfo } from "@/lib/regions";
import type { GuideData } from "./data";
import { GUIDE_BY_SLUG } from "./index";
import { Checklist, GuideBody, guideHref, Lede, linesOf, LiveBlock, NoneYet, OnDay, PriceTable, Prose, whereToBuy, type BodyProps, type GuideModule, type GuideOutline } from "./kit";
import { READ, RETAILERS, type RetailerSlug } from "./retailers";

const readDay = new Date(`${READ}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** A facts string's markup: **bold**, [3] a source, [label](/path) a page of ours in the reader's region. */
export function rich(r: RegionInfo, s: string): ReactNode {
  return s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)]+\)|\s?\[\d+\])/).map((part, i) => {
    const bold = /^\*\*(.+)\*\*$/.exec(part);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\((.+)\)$/.exec(part);
    if (link) {
      return (
        <Link key={i} href={`/${r.region}${link[2]}`} prefetch={false} className="font-medium text-brand underline underline-offset-2">
          {link[1]}
        </Link>
      );
    }
    const ref = /^\s?\[(\d+)\]$/.exec(part);
    if (ref) return <sup key={i} className="ml-0.5 text-[0.7em] text-muted">[{ref[1]}]</sup>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function outline(slug: RetailerSlug, r: RegionInfo, data: GuideData): GuideOutline {
  const f = RETAILERS[slug];
  const shop = r.region === "uk" ? "shop" : "store";
  const box = data.rows["play-box"]?.[0] ?? null;
  const lines = [...linesOf(data.rows["play-box"], "Play Booster Box"), ...linesOf(data.rows["collector-box"], "Collector Booster Box"), ...linesOf(data.rows.bundle, "Bundle")].filter((l) => l.p);
  return {
    intro: (
      <Lede>
        {f.lead}{" "}
        {box && (
          <>
            At the {r.adjective} {shop}s we compare, a Play Booster box is from <strong>{money(box.lowestPriceCents, r.market)}</strong>
            <OnDay iso={data.checked} />.{" "}
          </>
        )}
        {f.then}
      </Lede>
    ),
    sections: [
      {
        id: "at-a-glance",
        title: "Each chain at a glance",
        body: (
          <dl className="my-6 grid gap-3 sm:grid-cols-2">
            {f.glance.map((g) => (
              <div key={g.k} className="rounded-xl border border-line bg-surface p-4">
                <dt className="text-sm font-semibold text-ink">{g.k}</dt>
                <dd className="mt-1 text-[15px] leading-6 text-muted">{rich(r, g.v)}</dd>
              </div>
            ))}
          </dl>
        ),
      },
      {
        id: "other-stores-today",
        title: `The same boxes at other ${shop}s today`,
        live: true,
        body: (
          <LiveBlock r={r} checked={data.checked} footer={<Link href={`/${r.region}/sealed`} prefetch={false} className="font-semibold text-brand hover:underline">Every sealed product →</Link>}>
            {lines.length ? <PriceTable r={r} caption={`Magic boxes and Bundles at ${r.adjective} ${shop}s today`} lines={lines} /> : <NoneYet />}
          </LiveBlock>
        ),
      },
      {
        id: "the-plan",
        title: "How to buy, step by step",
        body: (
          <ol className="my-6 grid gap-4">
            {f.plan.map((s, i) => (
              <li key={i} className="flex gap-4">
                <span aria-hidden="true" className="tabular flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-raised font-display text-base font-bold text-ink ring-1 ring-inset ring-line">{i + 1}</span>
                <p className="min-w-0 pt-1 text-base leading-7 text-ink/90">{rich(r, s)}</p>
              </li>
            ))}
          </ol>
        ),
      },
      ...f.sections.map((s) => ({ id: s.id, title: s.title, body: <Prose>{s.body.map((p, i) => <p key={i}>{rich(r, p)}</p>)}</Prose> })),
      { id: "before-you-pay", title: "Before you pay", body: <Checklist items={f.ready.map((x, i) => <Fragment key={i}>{rich(r, x)}</Fragment>)} /> },
      {
        id: "sources",
        title: "Sources",
        body: (
          <>
            <p className="text-[15px] leading-6 text-muted">
              Read on {readDay}. Stock, prices and rules change, so the product page has the last word. MTG Compare isn’t connected to these {shop}s.
            </p>
            <ol className="my-5 grid gap-2 text-[15px] leading-6">
              {f.sources.map((s, i) => (
                <li key={s.url} className="flex gap-2">
                  <span className="tabular shrink-0 text-muted">[{i + 1}]</span>
                  <span className="min-w-0">
                    <a href={s.url} target="_blank" rel="nofollow noopener noreferrer" className="font-medium text-brand underline underline-offset-2">{s.name}</a>
                    <span className="text-muted"> · {s.what}{s.official && " · its own page"}</span>
                  </span>
                </li>
              ))}
            </ol>
          </>
        ),
      },
      whereToBuy(r, {
        tcg: { query: "Magic booster box", label: "Magic booster boxes" },
        links: [
          { href: guideHref(r, "where-to-buy-magic-sealed-online"), label: "Where to buy sealed online" },
          { href: `/${r.region}/releases`, label: "What’s out next" },
        ],
      }),
    ],
  };
}

export function retailerModule(slug: RetailerSlug): GuideModule {
  const make = (r: RegionInfo, data: GuideData) => outline(slug, r, data);
  return { outline: make, Body: ({ r, data }: BodyProps) => <GuideBody guide={GUIDE_BY_SLUG.get(slug)!} r={r} outline={make(r, data)} /> };
}
