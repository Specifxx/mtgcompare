"use client";
// "Selling this card?" (prototype, 2026-12-21; rules and sources in lib/buylist.ts). Card Kingdom's NM cash buy price for this exact
// printing, then what the seller's own condition, cash or store credit, copies and postage leave. Every figure is Card Kingdom's list
// price or its published rule; postage is whatever the seller types (Card Kingdom states none). The link to Card Kingdom is unpaid and
// nofollow: nothing here earns, it answers a reader's question. Event `sell_calc` {k: change | go} so the prototype's use reads
// in Vercel before anything more is built.
import { useMemo, useState } from "react";
import { track } from "@/lib/track";
import { BUYERS, CONDITIONS, CONDITION_NAMES, CREDIT_BONUS, conditionCents, payout, type BuyRow, type Condition, type Printing } from "@/lib/buylist";

const field = "min-h-11 rounded-lg border border-line bg-surface px-2.5 text-sm";
const usd = (c: number) => `$${(c / 100).toFixed(2)}`;

export function SellCalculator({ cardName, setName, rows, readAt, market }: { cardName: string; setName: string; rows: BuyRow[]; readAt: string; market: Partial<Record<Printing, number>> }) {
  const printings = rows.map((r) => r[1]);
  const [printing, setPrinting] = useState<Printing>(printings[0]);
  const [cond, setCond] = useState<Condition>("NM");
  const [credit, setCredit] = useState(false);
  const [copies, setCopies] = useState(1);
  const [postage, setPostage] = useState("");
  const row = rows.find((r) => r[1] === printing) ?? rows[0];
  const [, , nm, wanted] = row;
  const postageCents = Math.round((Number.parseFloat(postage) || 0) * 100);
  const out = useMemo(() => payout({ nmCents: nm, cond, printing: row[1], setName, copies, wanted, credit, postageCents }), [nm, cond, row, setName, copies, wanted, credit, postageCents]);
  const each = conditionCents(nm, cond, row[1], setName);
  const mk = market[row[1]];
  const ck = BUYERS.ck;
  const changed = () => track("sell_calc", { k: "change" });
  const day = readAt.slice(0, 10);

  return (
    <div className="card p-4 sm:p-5">
      <p className="text-sm text-muted">
        {ck.name} buys {wanted > 1 ? `up to ${wanted} copies` : "1 copy"} at <strong className="tabular text-ink">{usd(nm)}</strong> cash for Near Mint
        {mk ? ` (${Math.round((nm / mk) * 100)}% of TCGplayer's market price)` : ""}. Read from {ck.name}&apos;s buylist on {day}.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {printings.length > 1 && (
          <label className="grid gap-1 text-sm">
            <span className="text-muted">Printing</span>
            <select className={field} value={printing} onChange={(e) => (setPrinting(e.target.value as Printing), changed())}>
              {printings.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Condition</span>
          <select className={field} value={cond} onChange={(e) => (setCond(e.target.value as Condition), changed())}>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {CONDITION_NAMES[c]} ({c})
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Copies</span>
          <input className={`${field} tabular`} type="number" min={1} max={wanted} value={copies} onChange={(e) => (setCopies(Math.max(1, Math.min(wanted, Number(e.target.value) || 1))), changed())} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-muted">Your postage to send it (US$, optional)</span>
          <input className={`${field} tabular`} inputMode="decimal" placeholder="0.00" value={postage} onChange={(e) => (setPostage(e.target.value.replace(/[^0-9.]/g, "")), changed())} />
        </label>
      </div>
      <fieldset className="mt-3 flex flex-wrap gap-4 text-sm">
        <legend className="sr-only">Payment</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="sell-pay" checked={!credit} onChange={() => (setCredit(false), changed())} /> Cash (PayPal or check)
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="sell-pay" checked={credit} onChange={() => (setCredit(true), changed())} /> Store credit (+{Math.round(CREDIT_BONUS * 100)}%)
        </label>
      </fieldset>
      <table className="mt-4 w-full max-w-md text-sm">
        <tbody>
          <tr className="border-b border-line">
            <th scope="row" className="py-2 text-left font-medium text-muted">
              Each, {CONDITION_NAMES[cond]}
            </th>
            <td className="tabular py-2 text-right">{usd(each)}</td>
          </tr>
          <tr className="border-b border-line">
            <th scope="row" className="py-2 text-left font-medium text-muted">
              {out.copies} {out.copies === 1 ? "copy" : "copies"}, {credit ? "store credit" : "cash"}
            </th>
            <td className="tabular py-2 text-right">{usd(out.grossCents)}</td>
          </tr>
          {postageCents > 0 && (
            <tr className="border-b border-line">
              <th scope="row" className="py-2 text-left font-medium text-muted">
                Less your postage
              </th>
              <td className="tabular py-2 text-right">−{usd(postageCents)}</td>
            </tr>
          )}
          <tr>
            <th scope="row" className="py-2 text-left font-semibold">
              You keep
            </th>
            <td className="tabular py-2 text-right font-display text-lg font-extrabold">{usd(out.netCents)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted">
        {ck.name} grades every card it receives and pays by{" "}
        <a href={ck.rulesUrl} rel="nofollow noopener" target="_blank" className="underline">
          its own condition table
        </a>
        ; cards below Good are sent back. The{" "}
        <a href={ck.creditUrl} rel="nofollow noopener" target="_blank" className="underline">
          credit bonus
        </a>{" "}
        applies to a whole order. Buylist prices change during the day. We are not paid for this link.
      </p>
      <a
        href={ck.sellUrl(cardName)}
        rel="nofollow noopener"
        target="_blank"
        onClick={() => track("sell_calc", { k: "go" })}
        className="btn-ghost mt-3 inline-flex"
      >
        Check {ck.name}&apos;s buylist
      </a>
    </div>
  );
}
