import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PageDirectory } from "../src/components/PageDirectory";

// tsx uses the classic transform for this project’s preserved JSX.
Object.assign(globalThis, { React });
const render = (page: number, total: number) => renderToStaticMarkup(PageDirectory({ base: "/us/sealed", page, total, size: 48 }));

test("all 35 catalogue pages reachable from server HTML, last range clipped", () => {
  const html = render(1, 1640);
  const links = [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(links, Array.from({ length: 34 }, (_, i) => "/us/sealed/page/" + (i + 2)));
  assert.match(html, /1633–1640/);
});

test("canonical first page, current page unlinked, short lists stay compact", () => {
  assert.equal(render(1, 192), "");
  const html = render(3, 200);
  assert.match(html, /href="\/us\/sealed"/);
  assert.doesNotMatch(html, /page\/[13]"/);
});
