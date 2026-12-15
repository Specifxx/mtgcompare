// The data jobs' own database (owner, 2026-12-15: Neon's "mtgcompare" project was at 82% of its monthly transfer; DECISIONS.md
// 2026-12-15): both jobs run on a Postgres service inside the runner, loaded from and saved back to the mtgcompare-db branch by
// scripts/db-snapshot.sh, in ONE concurrency group, and Neon is only ever the one-time seed (read, never written).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const read = (p: string) => fs.readFileSync(p, "utf8");
const SCRIPT = read("scripts/db-snapshot.sh");

for (const wf of ["sealed-import.yml", "ebay-import.yml"]) {
  test(`${wf} runs on the job's own Postgres, loaded and saved by db-snapshot.sh`, () => {
    const y = read(`.github/workflows/${wf}`);
    assert.match(y, /concurrency:\s*\n(\s*#.*\n)*\s*group: mtgcompare-data\s*\n\s*cancel-in-progress: false/, "one group for both data jobs");
    assert.match(y, /services:\s*\n\s*postgres:\s*\n\s*image: postgres:18/);
    assert.match(y, /LOCAL_URL: postgresql:\/\/postgres:postgres@localhost:5432\/mtg/);
    assert.match(y, /DATABASE_URL=\$LOCAL_URL\?schema=sealed&options=-c%20search_path%3Dsealed/);
    // Neon reaches the job only as SEED_URL, never as DATABASE_URL
    assert.ok(!/DATABASE_URL=\$(DIRECT|URL|SEED)/.test(y), "Neon is never the job's DATABASE_URL");
    assert.match(y, /SEED_URL=\$SEED/);
    const load = y.indexOf("bash scripts/db-snapshot.sh restore");
    const save = y.indexOf("bash scripts/db-snapshot.sh save");
    const imp = y.indexOf(wf === "ebay-import.yml" ? "npx tsx scripts/ebay-import.ts" : "npx tsx scripts/import.ts");
    const exp = y.indexOf("npx tsx scripts/export-public-data.ts");
    const push = y.indexOf("prisma db push");
    assert.ok(push > 0 && push < load && load < imp && imp < save && save < exp, "schema, load, import, save, export in that order");
    assert.match(y, /name: Save the database\n\s*if: always\(\) && steps\.load\.outcome == 'success'/, "saved after a failed import, never after a failed load");
  });
}

test("db-snapshot.sh only writes the job's own Postgres and the snapshot branches", () => {
  assert.match(SCRIPT, /BRANCH="\$\{MTG_DB_BRANCH:-mtgcompare-db\}"/);
  assert.match(SCRIPT, /SCHEMA="sealed"/);
  assert.match(SCRIPT, /\*@localhost:\*\|\*@127\.0\.0\.1:\*\|\*@postgres:\*\) ;;/, "refuses a non-local LOCAL_URL");
  // every write targets LOCAL_URL (pg_restore -d) or a branch push; the seed is only ever dumped and counted
  assert.ok(!/pg_restore[^\n]*\$seed/.test(SCRIPT) && !/psql "\$seed"[^\n]*(insert|delete|update|drop|truncate)/i.test(SCRIPT));
  assert.match(SCRIPT, /pg_restore --data-only[^\n]*-d "\$LOCAL_URL"/);
  assert.match(SCRIPT, /refs\/heads\/\$BRANCH-prev/, "the previous snapshot is kept");
  for (const t of ["Product", "Offer", "ProductStat", "StoreStat", "EbayListing", "EbayCallDay", "EbayEmptyFeed"]) assert.ok(SCRIPT.includes(` ${t}`) || SCRIPT.includes(`(${t}`), t);
  // every model in the schema is in the snapshot
  for (const m of read("prisma/schema.prisma").matchAll(/^model (\w+)/gm)) assert.match(SCRIPT, new RegExp(`TABLES=\\([^)]*\\b${m[1]}\\b`), `${m[1]} is saved`);
});

test("libpq_url drops Prisma's parameters and the pooler, keeps the connection's", () => {
  const fn = /^libpq_url\(\) \{[\s\S]*?^\}/m.exec(SCRIPT)![0];
  const run = (u: string) => execFileSync("bash", ["-c", `${fn}\nlibpq_url "$1"`, "_", u], { encoding: "utf8" }).trim();
  assert.equal(
    run("postgresql://u:p@ep-x-pooler.us-east-2.aws.neon.tech/db?sslmode=require&schema=sealed&options=-c%20search_path%3Dsealed&channel_binding=require"),
    "postgresql://u:p@ep-x.us-east-2.aws.neon.tech/db?sslmode=require&channel_binding=require",
  );
  assert.equal(run("postgresql://u:p@h/db?pgbouncer=true&connection_limit=1"), "postgresql://u:p@h/db");
  assert.equal(run("postgresql://u:p@h/db"), "postgresql://u:p@h/db");
});
