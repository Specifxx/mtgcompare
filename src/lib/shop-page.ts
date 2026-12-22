// A shop's product page, read the way a visitor sees it: which words are about the item it sells, and what its order button says.
// DexCompare's src/lib/shop-page.ts, the same file: port a change to both.
//
// A page's text as one string misleads (2026-12-22, 21,000 pages read). "In store only" stood on pages of things the shop posts: in text the
// shop itself hides (Gameology: every page), in a menu (Goblin Games: "Spray Primer (In Store Only)"), in a banner about another product
// (Gamelandia) and on another product's card (Nova Games, Mana Market). So every piece of text is read with its place on the page. No
// dependency: the tags are walked once, a few milliseconds a page.

interface El {
  name: string;
  attrs: string;
  up: El | null;
  hidden: boolean; // the shop hides it, here or further up
  site: boolean; // the site's menu, header, footer or banner, here or further up
  main: El | null; // the page's <main> it sits in
  form: El | null;
  button: El | null;
  own: boolean; // holds the listing's own title or order form
  other: boolean; // holds a link to another product
}

interface Button {
  el: El;
  label: string;
}

export interface ShopPage {
  shop: string; // everything a visitor can read
  item: string; // only what the page says about its own product
  itemClasses: string[]; // the class names of the elements that hold it
  button: "open" | "sold out" | null; // the product's own order button; null when it could not be told
  allOutOfStock: boolean; // the page's own product data knows no other stock state than "out of stock"
  country: string | null; // Shopify: the visitor's country the page answers for
}

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const UNREAD = new Set(["script", "style", "svg", "noscript", "template"]);
const CLOSES_ITSELF = new Set(["li", "option", "p", "td", "th", "tr", "dt", "dd"]); // <li>a<li>b: the second ends the first
const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+|<)/g;

// "hidden md:block" is shown on a wider screen; "modal fade" is Bootstrap's closed dialog.
const HIDDEN_CLASS = /(?:^|\s)(?:hidden|hide|is-hidden|u-hidden|js-hidden|d-none|display-none|visually-hidden(?:--inline)?|sr-only)(?=\s|$)/i;
const SHOWN_WIDER = /(?:^|\s)(?:[\w-]+:|d-(?:sm|md|lg|xl|xxl)-)(?:block|flex|grid|inline|inline-block|inline-flex|contents|table|table-cell|table-row)(?=\s|$)/i;
const CLOSED_DIALOG = /(?=.*(?:^|\s)modal(?:\s|$))(?=.*(?:^|\s)fade(?:\s|$))/i;
const SITE_CLASS = /announcement|marquee|top-?bar|menu-drawer|mega-?menu|cart-?drawer|site-(?:header|footer)/i;

const attr = (attrs: string, name: RegExp) => {
  const m = name.exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : "";
};
const named = (name: string) => new RegExp(String.raw`(?:^|\s)${name}\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))`, "i");
const [CLASS, ID, HREF, STYLE, ROLE, TYPE, NAME, VALUE, ACTION, FORM] = ["class", "id", "href", "style", "role", "type", "name", "value", "action", "form"].map(named);
/** Whether a bare attribute (hidden, disabled) is set. */
const flag = (attrs: string, name: "hidden" | "disabled") => new RegExp(String.raw`(?:^|\s)${name}(?=[\s=/]|$)`, "i").test(attrs.replace(/"[^"]*"|'[^']*'/g, '""'));

const ENTITIES: Record<string, string> = { nbsp: " ", "#160": " ", amp: "&", "#38": "&", "#39": "'", "#x27": "'", rsquo: "'", quot: '"', "#34": '"', mdash: "—", ndash: "–" };
const decode = (t: string) => t.replace(/&(#?\w+);/g, (all, e: string) => ENTITIES[e.toLowerCase()] ?? all).replace(/\s+/g, " ");

const slug = (part: string) => {
  try {
    return decodeURIComponent(part).toLowerCase();
  } catch {
    return part.toLowerCase(); // a stray "%"
  }
};
/** The product a shop's address names: Shopify's /products/<handle>, or the last part of the path under the listing's own folder. */
function productOf(path: string, own?: string): string | null {
  const shopify = /\/products\/([^/?#]+)/.exec(path);
  if (shopify) return slug(shopify[1]);
  const parts = path.split("/").filter(Boolean);
  if (!parts.length) return null;
  if (own === undefined) return slug(parts[parts.length - 1]);
  const mine = own.split("/").filter(Boolean);
  return parts.length === mine.length && parts.length > 1 && parts[0] === mine[0] ? slug(parts[parts.length - 1]) : null;
}

const NO_MORE = String.raw`\bsold[\s-]*out\b|\bout[\s-]+of[\s-]+stock\b|\b(?:currently|temporarily)\s+unavailable\b|\bunavailable\b|\bno\s+longer\s+available\b|\besgotad[oa]\b|\bagotad[oa]s?\b|\bsin\s+(?:existencias|stock)\b|\bausverkauft\b|\bvergriffen\b|\bnicht\s+(?:vorrätig|verfügbar|auf\s+lager|lieferbar)\b|\b(?:en\s+)?rupture(?:\s+de\s+stock)?\b|\bépuisée?\b|\bindisponible\b|\besaurit[oa]\b|\bnon\s+disponibile\b|\buitverkocht\b|\bniet\s+(?:op\s+voorraad|leverbaar)\b|\budsolgt\b|\butsolgt\b|\bslutsåld\b|\bloppuunmyyty\b|\bwyprzedan[eya]\b|\bniedostępn[aey]\b|\bbrak\s+(?:w\s+magazynie|towaru)\b|\bvyprod[aá]no\b|\bnení\s+skladem\b|\belfogyott\b`;
const SOLD_OUT = new RegExp(NO_MORE, "i");
// A button that carries every state it can have ("Add To Cart Added Sold Out Pre-Order", 1 Collectibles) says nothing.
const ORDER = /\badd\s+to\b|\bpre-?\s?order|\bbuy\b|\bpurchase\b|\bwarenkorb\b|\beinkaufswagen\b|\bkaufen\b|\bvorbestell|\bpanier\b|\bacheter\b|\bpr[ée]-?\s?command|\bcarrito\b|\bcesta\b|\bcomprar\b|\breserva|\bcarrello\b|\bacquista\b|\bpreordin|\bwinkel(?:wagen|mand)|\bbestellen\b|\bkopen\b|\bcarrinho\b|\bencomend|\bkoszyka\b|\bkup\b|\bkošíku\b|\bkurv\b|\bvarukorg|\bköp\b|\bostoskoriin\b|\bkosárba\b/i;
const NOT_AN_ORDER = /^[\s+\-−–×]*$|quantity|quantité|menge|cantidad|quantità|notif|e-?mail|remind|wish|wait(?:ing)?\s*list|compare|share|review/i;

/** Read a product page. `url` is the listing's own address: it tells its product from the others the page links to, and its option from the others. */
export function readShopPage(html: string, url = ""): ShopPage {
  const low = html.toLowerCase();
  const own = url ? new URL(url) : null;
  const ownPath = own?.pathname;
  const ownProduct = ownPath === undefined ? null : productOf(ownPath);
  const option = own?.searchParams.get("variant") ?? null;

  const texts: { t: string; el: El | null }[] = [];
  const titles: El[] = [];
  const cartForms: El[] = [];
  const holdsOption = new Set<El>();
  const buttons: Button[] = [];
  const all: El[] = [];
  const stack: El[] = [];
  const mark = (from: El | null, key: "own" | "other") => {
    for (let e = from; e && !e[key]; e = e.up) e[key] = true;
  };

  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(html); m; m = TOKEN.exec(html)) {
    const up = stack[stack.length - 1] ?? null;
    if (m[4] != null) {
      const t = decode(m[4]);
      if (!t.trim()) continue;
      texts.push({ t, el: up });
      if (up?.button && !up.hidden) buttons.find((b) => b.el === up.button)!.label += ` ${t}`;
      continue;
    }
    if (!m[2]) continue; // a comment
    const name = m[2].toLowerCase();
    if (m[1]) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name !== name) continue;
        stack.length = i;
        break;
      }
      continue;
    }
    if (UNREAD.has(name)) {
      const end = low.indexOf(`</${name}`, TOKEN.lastIndex);
      if (end < 0) break;
      TOKEN.lastIndex = html.indexOf(">", end) + 1 || html.length;
      continue;
    }
    if (CLOSES_ITSELF.has(name) && up?.name === name) stack.pop();
    const parent = stack[stack.length - 1] ?? null;
    const attrs = m[3];
    const cls = attr(attrs, CLASS);
    const role = attr(attrs, ROLE).toLowerCase();
    const el: El = {
      name,
      attrs,
      up: parent,
      hidden:
        !!parent?.hidden ||
        flag(attrs, "hidden") ||
        /display\s*:\s*none/i.test(attr(attrs, STYLE)) ||
        (HIDDEN_CLASS.test(cls) && !SHOWN_WIDER.test(cls)) ||
        CLOSED_DIALOG.test(cls),
      site:
        !!parent?.site ||
        name === "nav" ||
        role === "navigation" ||
        (!parent?.main && (name === "header" || name === "footer" || role === "banner" || role === "contentinfo" || (name !== "body" && name !== "html" && SITE_CLASS.test(`${cls} ${attr(attrs, ID)}`)))),
      main: parent?.main ?? null,
      form: parent?.form ?? null,
      button: parent?.button ?? null,
      own: false,
      other: false,
    };
    if (!el.main && (name === "main" || role === "main")) el.main = el;
    if (name === "form") {
      el.form = el;
      if (/\/cart\/add/i.test(attr(attrs, ACTION)) || /(?:^|\s)cart(?:\s|$)/i.test(cls)) cartForms.push(el);
    }
    if (option && el.form && attr(attrs, VALUE) === option) holdsOption.add(el.form);
    if (name === "button" || (name === "input" && /^(?:submit|button|image)$/i.test(attr(attrs, TYPE)))) {
      el.button = el;
      buttons.push({ el, label: name === "input" ? decode(attr(attrs, VALUE)) : "" });
    }
    if (name === "h1" && !el.site) titles.push(el);
    if (name === "a" && ownProduct) {
      const href = attr(attrs, HREF);
      if (href && !href.startsWith("#")) {
        try {
          const to = new URL(href, url);
          const product = to.host === own!.host ? productOf(to.pathname, ownPath) : null;
          if (product && product !== ownProduct) el.other = true;
        } catch {
          // not an address
        }
      }
    }
    all.push(el);
    if (el.other) mark(parent, "other");
    if (!VOID.has(name) && !/\/\s*$/.test(attrs)) stack.push(el);
  }
  for (const h1 of titles) mark(h1, "own");

  // What a piece of the page is about: the nearest thing around it that names a product, else the page's own.
  const ownMain = titles.find((h) => h.main)?.main ?? null;
  const place = (el: El | null): "item" | "other" | "site" => {
    if (ownMain && el?.main !== ownMain) return "site";
    for (let e = el; e; e = e.up) {
      if (e.own) return "item";
      if (e.other) return "other";
      if (e.site && !e.up?.site) return "site";
    }
    return "item";
  };
  // A form that holds the listing's own option is the one to believe: a page may give every option its own form and button.
  const formOf = (b: El) => {
    const id = attr(b.attrs, FORM);
    return id ? (cartForms.find((f) => attr(f.attrs, ID) === id) ?? null) : b.form;
  };
  const stateOf = (forms: El[]) => {
    let state: ShopPage["button"] = null;
    for (const { el, label } of buttons) {
      const f = formOf(el);
      if (el.hidden || !f || !forms.includes(f)) continue;
      if (SOLD_OUT.test(label) && !ORDER.test(label)) state = "sold out";
      else if (!NOT_AN_ORDER.test(label) && !flag(el.attrs, "disabled") && (ORDER.test(label) || !/^button$/i.test(attr(el.attrs, TYPE)))) return "open" as const;
    }
    return state;
  };
  const itsForms = cartForms.filter((f) => place(f) === "item");
  const button = stateOf(cartForms.filter((f) => holdsOption.has(f))) ?? stateOf(itsForms);
  for (const f of [...itsForms, ...holdsOption]) mark(f, "own");

  const states = new Set([...html.matchAll(/schema\.org\\?\/(InStock|OutOfStock|SoldOut|PreOrder|BackOrder|Discontinued|InStoreOnly|OnlineOnly|LimitedAvailability|PreSale)\b/g)].map((s) => s[1]));
  const visible = texts.filter(({ el }) => !el?.hidden);
  return {
    shop: visible.map(({ t }) => t).join(" ").replace(/\s+/g, " "),
    item: visible.filter(({ el }) => place(el) === "item").map(({ t }) => t).join(" ").replace(/\s+/g, " "),
    itemClasses: all.filter((e) => !e.hidden && place(e) === "item").flatMap((e) => attr(e.attrs, CLASS).split(/\s+/)),
    button,
    allOutOfStock: states.size > 0 && [...states].every((s) => s === "OutOfStock" || s === "SoldOut" || s === "Discontinued"),
    country: /\bShopify\.country\s*=\s*"([A-Z]{2})"/.exec(html)?.[1] ?? null,
  };
}
