"use client";

// The collection page's blocks, as RiftCompare's binder page has them (owner, 2027-01-02): what you paid against what it is worth, what
// moved this week, a picture of everything you own with its value, and a search that adds to the list without leaving the page.
// The same file on every card site with a browser collection (lib/vault.ts); the numbers are lib/vault-board.ts's. Port by hand.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { formatMoney, itemKey, pctChange, readVault, setItemCost, setItemQty, writeVault, type VaultItem } from "@/lib/vault";
import { byValue, movers, parsePaid, sinceBought, type BoardItem, type Mover } from "@/lib/vault-board";

const signed = (cents: number, currency: string) => `${cents > 0 ? "+" : cents < 0 ? "−" : ""}${formatMoney(Math.abs(cents), currency)}`;
const tone = (n: number) => (n > 0 ? "is-up" : n < 0 ? "is-down" : "");
const signedPct = (pct: number) => `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct)}%`;

/** Since you bought: paid, worth now, up or down, change. */
export function SinceBoughtPanel({ items, market, currency }: { items: BoardItem[]; market: string; currency: string }) {
  const s = sinceBought(items, market);
  if (!s) return null;
  return (
    <section className="ce-board-panel">
      <h2>Since you bought</h2>
      <dl className="ce-board-stats">
        <div>
          <dt>You paid</dt>
          <dd className="tabular">{formatMoney(s.paid, currency)}</dd>
        </div>
        <div>
          <dt>Worth now</dt>
          <dd className="tabular">{formatMoney(s.now, currency)}</dd>
        </div>
        <div>
          <dt>{s.diff < 0 ? "Down" : "Up"}</dt>
          <dd className={`tabular ce-vault-change ${tone(s.diff)}`}>{formatMoney(Math.abs(s.diff), currency)}</dd>
        </div>
        {s.pct != null && (
          <div>
            <dt>Change</dt>
            <dd className={`tabular ce-vault-change ${tone(s.pct)}`}>{signedPct(s.pct)}</dd>
          </div>
        )}
      </dl>
      <p className="ce-vault-muted">
        {s.counted < s.lines ? `${s.counted} of ${s.lines} items counted: the rest have no price today or no price paid. ` : ""}
        Paid starts as the price on the day you added an item. Tap it below to put in what you really paid.
      </p>
    </section>
  );
}

function MoverRow({ m, href }: { m: Mover; href: (i: BoardItem) => string }) {
  return (
    <li>
      <a href={href(m.item)}>
        {m.item.image ? <img src={m.item.image} alt={m.item.name} width={40} height={40} loading="lazy" decoding="async" /> : <span className="ce-board-ph" aria-hidden="true" />}
        <span className="ce-board-mname">{m.item.name}</span>
        <span className={`ce-vault-change tabular ${tone(m.diff)}`}>
          {signed(m.diff, m.item.currency)} <small>{signedPct(m.pct)}</small>
        </span>
      </a>
    </li>
  );
}

/** What moved most this week, up and down. Nothing when nothing did. */
export function MoversPanel({ items, market, href = (i) => i.href }: { items: BoardItem[]; market: string; href?: (i: BoardItem) => string }) {
  const { up, down } = movers(items, market);
  if (!up.length && !down.length) return null;
  return (
    <section className="ce-board-panel">
      <h2>What moved this week</h2>
      <ul className="ce-board-movers">
        {[...up, ...down].map((m) => (
          <MoverRow key={m.key} m={m} href={href} />
        ))}
      </ul>
    </section>
  );
}

/** "Paid $12.00": tap to say what you really paid for one. */
function Paid({ item, onSave }: { item: BoardItem; onSave: (cents: number) => void }) {
  const [v, setV] = useState<string | null>(null);
  if (v == null)
    return (
      <button
        type="button"
        className="ce-board-paid"
        onClick={() => setV(item.addedCents > 0 ? (item.addedCents / 100).toFixed(2) : "")}
        aria-label={item.addedCents > 0 ? `${item.name}: paid ${formatMoney(item.addedCents, item.currency)} each. Change` : `${item.name}: add what you paid`}
      >
        {item.addedCents > 0 ? `Paid ${formatMoney(item.addedCents, item.currency)}${item.qty > 1 ? " each" : ""}` : "Add what you paid"}
      </button>
    );
  const save = () => {
    onSave(parsePaid(v));
    setV(null);
  };
  return (
    <form
      className="ce-board-paidform"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        inputMode="decimal"
        autoFocus
        value={v}
        placeholder="0.00"
        aria-label={`Paid for one, ${item.currency}`}
        onChange={(e) => setV(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Escape" && setV(null)}
      />
    </form>
  );
}

const FIRST = 24;

export interface GridProps {
  items: BoardItem[];
  /** today's prices have arrived: an item without one really has none */
  ready: boolean;
  /** where a tile goes; `paid` is an affiliate link and opens its own tab */
  link?: (i: BoardItem) => { href: string; paid?: boolean };
  title?: (i: BoardItem) => string;
  sub?: (i: BoardItem) => string;
  none?: (i: BoardItem) => string;
  extra?: (i: BoardItem) => ReactNode;
}

/** Everything you own as pictures, dearest first: how many, what it is worth, and the change since you bought it. */
export function CollectionGrid({ items, ready, link = (i) => ({ href: i.href }), title = (i) => i.name, sub = (i) => `${i.market} stores`, none = () => "Not in stock", extra }: GridProps) {
  const [all, setAll] = useState(false);
  const [gone, setGone] = useState<VaultItem | null>(null);
  // The order holds while you edit: a tile never jumps from under a thumb. It settles again when the list or the prices change.
  const keys = items.map(itemKey).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const order = useMemo(() => new Map(byValue(items).map((i, n) => [itemKey(i), n])), [keys, ready]);
  const sorted = [...items].sort((a, b) => (order.get(itemKey(a)) ?? 0) - (order.get(itemKey(b)) ?? 0));
  const shown = all ? sorted : sorted.slice(0, FIRST);

  const setQty = (i: BoardItem, qty: number) => {
    const list = readVault();
    if (qty < 1) setGone(list.find((x) => itemKey(x) === itemKey(i)) ?? null);
    writeVault(setItemQty(list, itemKey(i), qty));
  };
  const undo = () => {
    if (gone && !readVault().some((x) => itemKey(x) === itemKey(gone))) writeVault([gone, ...readVault()]);
    setGone(null);
  };

  return (
    <section aria-label="What you own">
      <div className="ce-board-head">
        <h2>What you own</h2>
        <span className="ce-vault-muted">{items.length === 1 ? "1 line" : `${items.length} lines`}, dearest first</span>
      </div>
      <p className="ce-board-undo" role="status" hidden={!gone}>
        {gone && (
          <>
            Removed {gone.name}.{" "}
            <button type="button" onClick={undo}>
              Undo
            </button>
          </>
        )}
      </p>
      <ul className="ce-board-grid">
        {shown.map((i) => {
          const key = itemKey(i);
          const to = link(i);
          const a = to.paid ? { href: to.href, rel: "sponsored noopener", target: "_blank" } : { href: to.href };
          const diff = i.nowCents != null && i.addedCents > 0 ? (i.nowCents - i.addedCents) * i.qty : null;
          const pct = diff != null ? pctChange(i.addedCents, i.nowCents!) : null;
          return (
            <li key={key} className="ce-board-tile">
              <a {...a} className="ce-board-pic" tabIndex={-1} aria-hidden="true">
                {i.image ? <img src={i.image} alt={i.name} loading="lazy" decoding="async" /> : <span className="ce-board-ph" />}
                {i.qty > 1 && <span className="ce-board-x tabular">×{i.qty}</span>}
              </a>
              <a {...a} className="ce-board-name">
                {title(i)}
              </a>
              <span className="ce-vault-muted ce-board-sub">{sub(i)}</span>
              <span className="ce-board-value tabular">
                {i.nowCents != null ? <strong>{formatMoney(i.nowCents * i.qty, i.currency)}</strong> : <span className="ce-vault-muted">{ready ? none(i) : "…"}</span>}
                {diff != null && pct != null && diff !== 0 && (
                  <span className={`ce-vault-change ${tone(diff)}`}>
                    {signed(diff, i.currency)} ({signedPct(pct)})
                  </span>
                )}
              </span>
              <span className="ce-board-edit">
                <Paid item={i} onSave={(c) => writeVault(setItemCost(readVault(), key, c))} />
                {extra?.(i)}
                <span className="ce-vault-qty" role="group" aria-label={`How many ${i.name} you own`}>
                  <button type="button" onClick={() => setQty(i, i.qty - 1)} aria-label={i.qty === 1 ? `Remove ${i.name}` : "One fewer"}>
                    {i.qty === 1 ? "×" : "−"}
                  </button>
                  <span className="tabular">{i.qty}</span>
                  <button type="button" onClick={() => setQty(i, i.qty + 1)} aria-label="One more">
                    +
                  </button>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {sorted.length > shown.length && (
        <button type="button" className="ce-vault-btn ce-board-all" onClick={() => setAll(true)}>
          Show all {sorted.length}
        </button>
      )}
    </section>
  );
}

/** One thing the search can add. */
export type AddHit = Omit<VaultItem, "qty" | "addedAt"> & { sub: string };

/** Search and add in place: a tap adds one, and the box stays ready for the next. */
export function AddBox({ search, onAdd, placeholder, hint }: { search: (q: string) => Promise<AddHit[]>; onAdd: (hit: AddHit) => void; placeholder: string; hint?: string }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<AddHit[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [added, setAdded] = useState<Record<string, number>>({});
  const run = useRef(search);
  run.current = search;
  const term = q.trim();

  useEffect(() => {
    setFailed(false);
    if (term.length < 2) return setHits(null);
    let live = true;
    const t = setTimeout(() => {
      run.current(term).then(
        (h) => live && setHits(h),
        () => live && (setHits(null), setFailed(true)),
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term]);

  return (
    <section className="ce-board-add">
      <label htmlFor={id}>Add to your collection</label>
      <input id={id} type="search" autoComplete="off" enterKeyHint="search" value={q} placeholder={placeholder} onChange={(e) => setQ(e.target.value)} />
      <div role="status" className="ce-vault-muted">
        {failed ? "The search didn't answer. Try again in a moment." : hits && !hits.length ? `Nothing found for “${term}”.` : !term && hint ? hint : null}
      </div>
      {!!hits?.length && (
        <ul>
          {hits.map((h) => {
            const key = itemKey(h);
            const n = added[key] ?? 0;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => {
                    onAdd(h);
                    setAdded((x) => ({ ...x, [key]: n + 1 }));
                  }}
                  aria-label={`Add ${h.name}`}
                >
                  {h.image ? <img src={h.image} alt={h.name} width={44} height={44} loading="lazy" decoding="async" /> : <span className="ce-board-ph" aria-hidden="true" />}
                  <span className="ce-board-hit">
                    <strong>{h.name}</strong>
                    <span>{h.sub}</span>
                  </span>
                  <span className="tabular ce-board-hitprice">{h.addedCents > 0 ? formatMoney(h.addedCents, h.currency) : ""}</span>
                  <span className={`ce-board-plus ${n ? "is-in" : ""}`}>{n ? `✓ ${n}` : "+ Add"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
