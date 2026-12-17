// Owner, 2026-12-17: "we dont need previews, we just need production". The data branches the jobs force-push are orphans with no app,
// and Vercel reads vercel.json from the pushed branch, so without one each push built a preview that errored (no Root Directory / no Next.js).
// Every script that publishes such a branch must put a vercel.json with deploymentEnabled false in it.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

for (const f of ["scripts/db-snapshot.sh", "scripts/publish-live-data.sh"]) {
  test(`${f} ships a vercel.json that turns deployments off`, () => {
    const s = fs.readFileSync(f, "utf8");
    assert.match(s, /vercel\.json/);
    assert.ok(s.includes('{"git":{"deploymentEnabled":false}}'));
  });
}
