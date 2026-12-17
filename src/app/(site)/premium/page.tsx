import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PremiumPanel } from "@/components/premium/PremiumPanel";
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from "@/lib/site";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";

// MTG Compare Premium (owner, 2026-11-10: a RiftCompare Premium account works here; 2026-11-19: collector-first, "very easy to get",
// as attractive as RiftCompare's). Static; the browser asks RiftCompare. Freemium: every price, the cheapest row, the collection
// and the rising cards stay free. Premium never hides a price row or a buy button. Only what really ships is listed here.
const DESCRIPTION = `Premium for ${SITE_NAME}: a year of collection value history and a spreadsheet export, up to 200 price alerts, a watch list. ${PREMIUM_PRICE_LINE}. Prices, your collection and rising cards stay free.`;
export const metadata: Metadata = {
  title: `${SITE_NAME} Premium`,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/premium` },
};

const TILES: { icon: string; title: string; body: string; free?: boolean }[] = [
  { icon: "▦", title: "Your collection, valued daily", body: "Tap I own this on any card (normal, foil or etched) or sealed product. Premium keeps a year of value history and exports it to a spreadsheet.", free: false },
  { icon: "◔", title: "Market Insights", body: "Every product our three back-tested signals flag today (under its 28-day level, stock thinning, ran up), with each signal's past hit rate and a public scoreboard. Free visitors see the top three of each. Not financial advice." },
  { icon: "🔔", title: "200 price alerts", body: "An email when a box drops to your price or a sold-out product is back. Free accounts get 25; Premium gets 200 and sets each with one tap." },
  { icon: "%", title: "Advanced filters", body: "On every product list: only products priced 10% or 20% or more under the market median, and the % under median sort. Free visitors see these controls with a padlock." },
  { icon: "★", title: "Saved views", body: "Keep your favourite filter and sort combinations on a list, one tap away (saved in this browser)." },
  { icon: "👁", title: "A watch list", body: "Every alert you've set in one place, with today's lowest in-stock price beside it and a button to stop each." },
  { icon: "⇄", title: "One account, all our sites", body: "The same sign-in and membership work across all our price comparison sites." },
  { icon: "↗", title: "Rising and falling cards", body: "The cards whose TCGplayer price moved most today and this week. Free for everyone, members included.", free: true },
];

const ROWS: [string, string, string][] = [
  ["Every store price and the cheapest row", "✓", "✓"],
  ["Card prices for every Magic card", "✓", "✓"],
  ["My collection, valued today", "✓", "✓"],
  ["Rising and falling cards", "✓", "✓"],
  ["Back-in-stock emails", "✓", "✓ one tap"],
  ["Price alerts", "25", "200"],
  ["Release week watchlists", "—", "Included"],
  ["Advanced filters: % under median sort and 10% / 20% floors", "Padlocked", "✓"],
  ["Saved views", "Padlocked", "✓"],
  ["Collection value history", "Since your last look", "A year, with a chart"],
  ["Collection spreadsheet export", "—", "✓"],
  ["Watch list", "—", "✓"],
];

const FAQ: [string, string][] = [
  ["Is there a free trial?", "No. Premium is charged when you subscribe through Stripe's checkout, and you can cancel any time from your account and keep access to the end of the period you paid for. Rather not subscribe? A one-off Day, Week or Month pass gives every Premium feature for that time, charged once, and never renews. And a monthly or yearly plan's first payment has a 30-day money-back guarantee: email us within 30 days and we refund it in full."],
  ["How do I cancel?", "Sign in, open this page and tap Manage billing. It opens Stripe's own portal, where one tap cancels. Your free alerts and your collection keep working."],
  ["Does Premium change which store is cheapest?", "Never. Every visitor sees the same stores, prices and order. Premium adds tools around them; it never hides a price row or a buy button."],
  ["Where is my collection kept?", "In this browser, so it works without an account. Premium keeps up to a year of daily values there and lets you export it."],
];

export default function PremiumPage() {
  return (
    <div className="page max-w-5xl py-6 sm:py-10">
      <Breadcrumbs items={[{ href: "/", label: SITE_NAME }, { label: "Premium" }]} />
      {/* THE PLAN IS ON THE FIRST SCREEN (owner, 2026-12-11: "the actual prices and plan and note that premium is increasing is
          at the very top so people can see it without scrolling … it should look like how riftcompare does it"). The plan
          card (the price-rise note, Monthly / Yearly / One-off pass, the price and the button) sits beside a short hero on a
          desktop and straight under the title on a phone; the features and the comparison follow it. */}
      <div id="plans" className="mt-4 grid scroll-mt-24 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-8">
        <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#7a2ec4] to-[#3b0f6b] px-5 py-4 text-white sm:px-10 sm:py-10">
          <p className="hidden text-xs font-bold uppercase tracking-widest text-white/80 sm:block">Cancel any time</p>
          <h1 className="page-title text-white sm:mt-2">
            {SITE_NAME} <span className="text-amber-300">Premium</span>
          </h1>
          <p className="mt-3 hidden max-w-2xl text-lg text-white/90 sm:block">
            For collectors: watch what your Magic collection is worth, get told the moment a price drops or a box is back.
            Comparing prices stays free for everyone.
          </p>
        </section>
        <PremiumPanel />
      </div>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TILES.map((t) => (
          <li key={t.title} className="card p-5">
            <span aria-hidden className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-lg text-brand-strong">
              {t.icon}
            </span>
            <h2 className="mt-3 font-display text-lg font-bold">
              {t.title}
              {t.free && <span className="ml-2 rounded-full border border-line px-2 py-0.5 align-middle text-[11px] font-semibold text-muted">Free</span>}
            </h2>
            <p className="mt-1 text-sm text-muted">{t.body}</p>
          </li>
        ))}
      </ul>

      <div className="mt-10">
        <h2 className="font-display text-xl font-bold">Free and Premium</h2>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
              <th className="py-2 font-semibold"> </th>
              <th className="py-2 font-semibold">Free</th>
              <th className="py-2 font-semibold text-brand-strong">Premium</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([what, free, prem]) => (
              <tr key={what} className="border-b border-line">
                <th scope="row" className="py-2 pr-2 text-left font-medium">{what}</th>
                <td className="py-2 pr-2 text-muted">{free}</td>
                <td className="py-2 font-semibold">{prem}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="prose-dex mt-10">
        <h2>How it works</h2>
        <p>
          Sign in on {SITE_NAME} with an emailed link (no password), pick monthly or yearly, and subscribe through Stripe&rsquo;s secure
          checkout. {PREMIUM_PRICE_LINE}.
        </p>
        <h2>Questions</h2>
        {/* Folded (owner, 2026-11-24: "I hate text heavy pages"): each answer is
            in the server HTML, closed until tapped. */}
        {FAQ.map(([q, a]) => (
          <details key={q} className="border-b border-line py-1">
            <summary className="cursor-pointer py-2 font-semibold">{q}</summary>
            <p className="mt-0">{a}</p>
          </details>
        ))}
        <p className="text-sm text-muted">
          Prices are the lowest in-stock store price before postage, and card prices are TCGplayer&rsquo;s market price. Alerts use the same store feeds as the
          site, so a product that sells out within hours can be gone by the time you click. Questions?{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </div>
    </div>
  );
}
