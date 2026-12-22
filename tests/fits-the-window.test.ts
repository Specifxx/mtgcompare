import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// No page is wider than its window (2026-12-22, found by opening the live pages at 29 widths). A page that scrolls sideways puts the menu
// button or a buy link outside the screen, and nothing else in the checks notices.
const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.tsx$/.test(e.name) ? [path.join(dir, e.name)] : []));

test("a phone's grid never lets one long word or button widen the page", () => {
  // `1fr` means "at least as wide as my longest word": the sale pages' row was 43px wider than a 320px phone. minmax(0,1fr) shrinks.
  const wide: string[] = [];
  for (const f of files("src")) {
    for (const [cls, tracks] of fs.readFileSync(f, "utf8").matchAll(/["`][^"`\n]*(?<![\w:-])grid-cols-\[([^\]]+)\][^"`\n]*["`]/g)) {
      // A table's head that only a wider screen shows ("hidden … sm:grid") is no phone's grid.
      if (/(?:^|_)[\d.]*fr(?:_|$)/.test(tracks) && !/["`\s]hidden\s/.test(cls)) wide.push(`${f}: ${tracks}`);
    }
  }
  assert.deepEqual(wide, []);
});

test("the header's seven things fit a phone from 320px up", () => {
  const account = fs.readFileSync("src/components/premium/AccountHeaderLink.tsx", "utf8");
  assert.match(account, /signedIn \? "" : "min-\[340px\]:max-\[390px\]:hidden"/, "the person steps aside for the words Sign in under 390px");
  assert.match(account, /hidden whitespace-nowrap min-\[340px\]:inline">Sign in</);
  const css = fs.readFileSync("src/app/globals.css", "utf8");
  assert.match(css, /@media \(max-width: 359\.98px\) \{\s*\.hdr \.page \{ gap: 0\.125rem; \}/);
});

test("a list whose rows hold a long name or a form keeps to the screen on a phone", () => {
  // A bare `grid` has one column as wide as its widest row: the email box widened the whole sale page, a long set name the compare page.
  const read = (f: string) => fs.readFileSync(f, "utf8");
  assert.match(read("src/components/SaleDeals.tsx"), /<ol className="mt-4 grid grid-cols-1 gap-2">/);
  assert.match(read("src/components/HomeRegionGrid.tsx"), /<ol className="mt-6 grid grid-cols-1 /);
  assert.equal(read("src/app/[region]/compare-magic-sealed-prices/page.tsx").match(/<ul className="[^"]*\bgrid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">/g)?.length, 2);
  // The "All ... →" link beside a section's title wraps when it is longer than the screen ("The Lord of the Rings: Tales of ...").
  assert.doesNotMatch(read("src/components/Section.tsx").match(/<Link href=\{href\}[^>]*>/)![0], /shrink-0/);
  assert.match(read("src/app/globals.css"), /\.set-tile \{\s*@apply [^;]*\bmin-w-0\b/);
});

test("the compare page counts products in stock, not \"in stocks\"", () => {
  const plurals = files("src").flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/plural\([^()]*, "(in stock|sold out|pre-order now)"\)/g)].map((m) => `${f}: ${m[1]}`));
  assert.deepEqual(plurals, []);
});
