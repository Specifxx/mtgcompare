import { test } from "node:test";
import assert from "node:assert/strict";
import { BASKET_LIMIT, pendingBasket, restoreQuantities, signature } from "../src/lib/basket-return";

test("checkout returns to the same regional shortlist with edited quantities", () => {
  const cart = [{ slug: "alpha", qty: 1 }, { slug: "beta", qty: 2 }];
  const saved = { region: "us", expires: Date.now() + 60000, lines: [{ slug: "alpha", qty: 20 }, cart[1]], base: signature(cart) };
  let raw = JSON.stringify(saved);
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: () => raw } });
  assert.deepEqual(restoreQuantities("us", [...cart].reverse()), { alpha: 20, beta: 2 });
  assert.deepEqual(restoreQuantities("ca", cart), {});
  assert.deepEqual(restoreQuantities("us", cart.slice(1)), {});
  assert.deepEqual(restoreQuantities("us", [{ slug: "alpha", qty: 2 }, cart[1]]), {});
  for (const patch of [{ region: "//other" }, { expires: 0 }, { lines: [{slug:"a", qty:21}] }, { lines: Array(BASKET_LIMIT + 1).fill(cart[0]) }]) {
    raw = JSON.stringify({ ...saved, ...patch });
    assert.equal(pendingBasket(), null);
  }
  raw = "invalid";
  assert.equal(pendingBasket(), null);
  Reflect.deleteProperty(globalThis, "sessionStorage");
  assert.equal(pendingBasket(), null);
});
