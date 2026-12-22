"use client";

// "Report a wrong price", "Suggest a store", "List your store" and "Report a store":
// the visitor forms every Compare Empire site shares. All POST to /api/report, which
// files them in the site's reports branch (src/lib/reports-github.ts). Inline only: the price form
// opens in place under a quiet link, never as a pop-up (owner, 2026-10-27).
// Nothing asks for an email address, and the hint says reports are public. Styling is inherited (currentColor and
// translucent borders) so the same file sits on light and dark sites; a site
// passes its own button class.
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

export interface ReportStore {
  /** the store's name as the page shows it */
  name: string;
  /** the price the page shows for it, with currency ("A$12.95") */
  price?: string | null;
}

const box: CSSProperties = { border: "1px solid rgba(127,127,127,.35)", borderRadius: 10, padding: "12px 14px", marginTop: 8 };
const field: CSSProperties = { width: "100%", boxSizing: "border-box", padding: "8px 10px", border: "1px solid rgba(127,127,127,.45)", borderRadius: 8, background: "transparent", color: "inherit", font: "inherit", fontSize: 14 };
const label: CSSProperties = { display: "block", fontSize: 13, fontWeight: 600, margin: "10px 0 4px" };
const hint: CSSProperties = { fontSize: 12, opacity: 0.75, margin: "8px 0 0" };
const defaultButton: CSSProperties = { marginTop: 12, padding: "8px 16px", borderRadius: 8, border: "1px solid currentColor", background: "transparent", color: "inherit", font: "inherit", fontWeight: 600, cursor: "pointer" };
const hidden: CSSProperties = { position: "absolute", left: -10000, width: 1, height: 1, overflow: "hidden" };

const ISSUES: [string, string][] = [
  ["wrong-price", "The price is wrong"],
  ["out-of-stock", "It's out of stock"],
  ["wrong-product", "It's a different product"],
  ["broken-link", "The link doesn't work"],
  ["store-problem", "I don't trust this store / had a problem ordering"],
  ["other", "Something else"],
];

type State = { status: "idle" | "sending" } | { status: "sent"; ref?: string } | { status: "error"; message: string };

async function send(body: Record<string, unknown>): Promise<State> {
  try {
    const r = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, page: location.pathname }) });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; ref?: string };
    return r.ok && j.ok ? { status: "sent", ...(typeof j.ref === "string" && /^[A-Z0-9]{4,10}$/.test(j.ref) ? { ref: j.ref } : {}) } : { status: "error", message: j.error || "Couldn't send that. Please try again." };
  } catch {
    return { status: "error", message: "Couldn't send that. Check your connection and try again." };
  }
}

/** "?product=…&region=…&store=…" on the page's own URL: how a product page's "Suggest a store" link prefills the form. */
export function prefillFromQuery(search: string): { product: string; region: string; store: string } {
  const q = new URLSearchParams(search);
  const get = (k: string) => (q.get(k) ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 160);
  return { product: get("product"), region: get("region").toUpperCase().slice(0, 12), store: get("store") };
}

function Result({ state, sentText }: { state: State; sentText: string }) {
  if (state.status === "sent")
    return (
      <p role="status" style={{ ...hint, opacity: 1, fontWeight: 600 }}>
        {sentText}
        {/* The acknowledgement (Reddit feedback, 2026-12-21): a reference the visitor can quote, and when a fix shows. */}
        {state.ref ? ` Your reference: ${state.ref}.` : ""}
      </p>
    );
  if (state.status === "error") return <p role="alert" style={{ ...hint, opacity: 1, color: "#c0392b" }}>{state.message}</p>;
  return null;
}

/** A quiet "Report a wrong price" link that opens a short form in place. */
export function ReportPrice({
  product,
  stores = [],
  region,
  className,
  buttonClassName,
  summary = "Report a wrong price",
  defaultIssue = "wrong-price",
}: {
  /** the product's name (and id, if useful to us) */
  product: string;
  stores?: ReportStore[];
  region?: string;
  className?: string;
  buttonClassName?: string;
  summary?: string;
  /** The issue picked when the form opens: "wrong-price", "out-of-stock", "broken-link", … */
  defaultIssue?: string;
}) {
  const [state, setState] = useState<State>({ status: "idle" });
  const uniq = stores.filter((s, i) => s.name && stores.findIndex((x) => x.name === s.name) === i).slice(0, 60);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const store = String(fd.get("store") || "");
    const picked = uniq.find((s) => s.name === store);
    setState({ status: "sending" });
    setState(
      await send({
        kind: "wrong-price",
        product,
        region,
        store: store || null,
        shown: picked?.price ?? null,
        issue: fd.get("issue"),
        actual: fd.get("actual"),
        note: fd.get("note"),
        website: fd.get("website"),
      }),
    );
  }

  return (
    <details className={className} style={{ marginTop: 12, fontSize: 14 }} data-report-price>
      <summary style={{ cursor: "pointer", opacity: 0.8, textDecoration: "underline", textUnderlineOffset: 3, width: "fit-content" }}>{summary}</summary>
      {state.status === "sent" ? (
        <div style={box}>
          <Result state={state} sentText="Thanks, we've got it. We check every report, usually within a day; when the price or stock was wrong, the page is fixed at our next price read." />
        </div>
      ) : (
        <form onSubmit={submit} style={box}>
          <label style={label} htmlFor="rp-store">Which store?</label>
          {uniq.length ? (
            <select id="rp-store" name="store" style={field} defaultValue="">
              <option value="">Not sure / several</option>
              {uniq.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                  {s.price ? ` (${s.price})` : ""}
                </option>
              ))}
            </select>
          ) : (
            <input id="rp-store" name="store" style={field} maxLength={160} placeholder="Store name" />
          )}
          <label style={label} htmlFor="rp-issue">What&apos;s wrong?</label>
          <select id="rp-issue" name="issue" style={field} defaultValue={ISSUES.some(([v]) => v === defaultIssue) ? defaultIssue : "wrong-price"}>
            {ISSUES.map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
          <label style={label} htmlFor="rp-actual">The store&apos;s real price (optional)</label>
          <input id="rp-actual" name="actual" style={field} maxLength={40} inputMode="decimal" placeholder="e.g. 54.95" />
          <label style={label} htmlFor="rp-note">Anything else? (optional)</label>
          <textarea id="rp-note" name="note" style={{ ...field, minHeight: 64 }} maxLength={1000} />
          <div style={hidden} aria-hidden="true">
            <label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <button type="submit" className={buttonClassName} style={buttonClassName ? { marginTop: 12 } : defaultButton} disabled={state.status === "sending"}>
            {state.status === "sending" ? "Sending…" : "Send report"}
          </button>
          <Result state={state} sentText="" />
          <p style={hint}>No sign-up and no email needed. Reports are kept in our public records, so please don&apos;t include personal details.</p>
        </form>
      )}
    </details>
  );
}

/** The "Suggest a store" form, for its own page. */
export function SuggestStore({
  regions,
  buttonClassName,
  what = "products",
}: {
  /** region codes and names the site covers, e.g. [["AU", "Australia"]] */
  regions?: [string, string][];
  buttonClassName?: string;
  /** what the stores sell, for the copy: "One Piece cards" */
  what?: string;
}) {
  const [state, setState] = useState<State>({ status: "idle" });
  // Prefilled from the link a product page carries (Reddit feedback, 2026-12-21: "with product and region prefilled").
  const [pre, setPre] = useState({ product: "", region: "", store: "" });
  useEffect(() => setPre(prefillFromQuery(location.search)), []);
  const regionValue = regions?.some(([v]) => v === pre.region) ? pre.region : undefined;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState({ status: "sending" });
    setState(await send({ kind: "suggest-store", store: fd.get("store"), storeUrl: fd.get("storeUrl"), region: fd.get("region"), product: fd.get("product") || null, note: fd.get("note"), website: fd.get("website") }));
  }

  if (state.status === "sent")
    return (
      <div style={box} data-suggest-store>
        <Result state={state} sentText="Thanks, we've got it. We check every suggested store (that it's real, sells this product and ships from that country) and add it if we can read its prices." />
      </div>
    );
  return (
    <form onSubmit={submit} style={{ ...box, maxWidth: 560 }} data-suggest-store key={`${pre.product}|${pre.region}|${pre.store}`}>
      {pre.product ? (
        <p style={{ ...hint, marginTop: 0 }}>
          For: <b>{pre.product}</b>
          <input type="hidden" name="product" value={pre.product} />
        </p>
      ) : null}
      <label style={{ ...label, marginTop: pre.product ? 10 : 0 }} htmlFor="ss-store">Store name</label>
      <input id="ss-store" name="store" style={field} maxLength={160} required defaultValue={pre.store} />
      <label style={label} htmlFor="ss-url">Website</label>
      <input id="ss-url" name="storeUrl" style={field} maxLength={300} placeholder="example.com" inputMode="url" autoCapitalize="none" />
      {regions?.length ? (
        <>
          <label style={label} htmlFor="ss-region">Where does it ship from?</label>
          <select id="ss-region" name="region" style={field} defaultValue={regionValue ?? regions[0]?.[0]}>
            {regions.map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
            <option value="OTHER">Somewhere else</option>
          </select>
        </>
      ) : null}
      <label style={label} htmlFor="ss-note">Anything we should know? (optional)</label>
      <textarea id="ss-note" name="note" style={{ ...field, minHeight: 64 }} maxLength={1000} placeholder={`e.g. which ${what} it sells`} />
      <div style={hidden} aria-hidden="true">
        <label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <button type="submit" className={buttonClassName} style={buttonClassName ? { marginTop: 12 } : defaultButton} disabled={state.status === "sending"}>
        {state.status === "sending" ? "Sending…" : "Suggest this store"}
      </button>
      <Result state={state} sentText="" />
      <p style={hint}>No sign-up and no email needed. Store owners are welcome too: listing is free. Suggestions are kept in our public records.</p>
    </form>
  );
}

/**
 * "Report a store": a shop that looks fake, never shipped, or treated a buyer
 * badly. Filed as kind "other" with issue "store-problem", which the daily triage
 * puts first (docs/store-vetting.md in RiftCompare's repo).
 */
export function ReportStore({ stores = [], buttonClassName }: { stores?: string[]; buttonClassName?: string }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const names = [...new Set(stores.filter(Boolean))].sort((a, b) => a.localeCompare(b)).slice(0, 2000);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState({ status: "sending" });
    setState(await send({ kind: "other", issue: "store-problem", store: fd.get("store"), storeUrl: fd.get("storeUrl"), note: fd.get("note"), website: fd.get("website") }));
  }

  if (state.status === "sent")
    return (
      <div style={box} data-report-store>
        <Result state={state} sentText="Thanks. We look at every store report first, and take a store off straight away if it isn't safe." />
      </div>
    );
  return (
    <form onSubmit={submit} style={{ ...box, maxWidth: 560 }} data-report-store>
      <label style={{ ...label, marginTop: 0 }} htmlFor="rs-store">Which store?</label>
      <input id="rs-store" name="store" style={field} maxLength={160} required list={names.length ? "rs-stores" : undefined} autoComplete="off" />
      {names.length ? (
        <datalist id="rs-stores">
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      ) : null}
      <label style={label} htmlFor="rs-url">Its website (optional)</label>
      <input id="rs-url" name="storeUrl" style={field} maxLength={300} placeholder="example.com" inputMode="url" autoCapitalize="none" />
      <label style={label} htmlFor="rs-note">What happened?</label>
      <textarea id="rs-note" name="note" style={{ ...field, minHeight: 80 }} maxLength={1000} required placeholder="e.g. never shipped, no reply, the site looks fake" />
      <div style={hidden} aria-hidden="true">
        <label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <button type="submit" className={buttonClassName} style={buttonClassName ? { marginTop: 12 } : defaultButton} disabled={state.status === "sending"}>
        {state.status === "sending" ? "Sending…" : "Report this store"}
      </button>
      <Result state={state} sentText="" />
      <p style={hint}>No sign-up and no email needed. Reports are kept in our public records, so please leave out order numbers and personal details.</p>
    </form>
  );
}

/**
 * "List your store": the form on /list-your-store, for the owner of a store that
 * wants to be compared (owner, 2026-11-04: no more cold outreach; stores should
 * come to us, and the ones that ask are encouraged). Filed as kind "suggest-store"
 * with issue "owner", which the daily triage puts first and asks to be answered
 * within two days. The branch is public, so no email is asked for: we reply
 * through the contact details on the store's own website.
 */
export function ListStore({
  regions,
  buttonClassName,
  what = "products",
}: {
  /** region codes and names the site covers, e.g. [["AU", "Australia"]] */
  regions?: [string, string][];
  buttonClassName?: string;
  /** what the stores sell, for the copy: "One Piece cards" */
  what?: string;
}) {
  const [state, setState] = useState<State>({ status: "idle" });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const platform = String(fd.get("platform") || "unsure");
    const extra = String(fd.get("note") || "").trim();
    setState({ status: "sending" });
    setState(
      await send({
        kind: "suggest-store",
        issue: "owner",
        store: fd.get("store"),
        storeUrl: fd.get("storeUrl"),
        region: fd.get("region"),
        note: `Store owner request. Platform: ${platform}.${extra ? ` ${extra}` : ""}`,
        website: fd.get("website"),
      }),
    );
  }

  if (state.status === "sent")
    return (
      <div style={box} data-list-store>
        <Result state={state} sentText="Thanks! We'll check your store within a few days and reply through the contact details on your website. Once it's listed, your prices appear with the next daily update." />
      </div>
    );
  return (
    <form onSubmit={submit} style={{ ...box, maxWidth: 560 }} data-list-store>
      <label style={{ ...label, marginTop: 0 }} htmlFor="ls-store">Store name</label>
      <input id="ls-store" name="store" style={field} maxLength={160} required />
      <label style={label} htmlFor="ls-url">Store website</label>
      <input id="ls-url" name="storeUrl" style={field} maxLength={300} placeholder="example.com" inputMode="url" autoCapitalize="none" required />
      <label style={label} htmlFor="ls-platform">What runs the shop?</label>
      <select id="ls-platform" name="platform" style={field} defaultValue="unsure">
        <option value="unsure">Not sure</option>
        <option value="shopify">Shopify</option>
        <option value="woocommerce">WooCommerce</option>
        <option value="bigcommerce">BigCommerce</option>
        <option value="other">Something else</option>
      </select>
      {regions?.length ? (
        <>
          <label style={label} htmlFor="ls-region">Where does it ship from?</label>
          <select id="ls-region" name="region" style={field} defaultValue={regions[0]?.[0]}>
            {regions.map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
            <option value="OTHER">Somewhere else</option>
          </select>
        </>
      ) : null}
      <label style={label} htmlFor="ls-note">Anything we should know? (optional)</label>
      <textarea id="ls-note" name="note" style={{ ...field, minHeight: 64 }} maxLength={800} placeholder={`e.g. the link to your ${what}, or a product feed we can read`} />
      <div style={hidden} aria-hidden="true">
        <label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <button type="submit" className={buttonClassName} style={buttonClassName ? { marginTop: 12 } : defaultButton} disabled={state.status === "sending"}>
        {state.status === "sending" ? "Sending…" : "List my store"}
      </button>
      <Result state={state} sentText="" />
      <p style={hint}>No sign-up and no email needed: we reply through the contact details on your website. Requests are kept in our public records, so please leave out personal details.</p>
    </form>
  );
}
