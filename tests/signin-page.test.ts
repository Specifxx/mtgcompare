import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (p: string) => readFileSync(new URL(`../src/components/${p}`, import.meta.url), "utf8");

test("the Google button is in the page from the start, the same size as Discord's", () => {
  const buttons = read("premium/OAuthButtons.tsx");
  assert.match(buttons, /<div className="relative h-11 overflow-hidden rounded-full">\s*<a href=\{href\("google"\)\}/, "our own link, never behind a condition");
  assert.match(buttons, /<GoogleLayer /, "Google's own button is laid over it, not put beside it");
  assert.doesNotMatch(read("premium/SignIn.tsx"), /renderButton|accounts\.google\.com/, "SignIn draws no second Google button");
});

test("the panel beside the form is the pale drawn one, never the solid block", () => {
  const slides = read("account/SignInSlides.tsx");
  assert.match(slides, /join-panel/);
  assert.doesNotMatch(slides, /signin-panel/);
});
