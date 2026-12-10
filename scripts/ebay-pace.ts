// Prints how many Browse calls this run may spend, paced by the Pacific clock (src/lib/ebay-pace.ts): one integer on stdout,
// nothing else. The eBay workflow reads it; on any failure it prints nothing and exits 1, and the workflow keeps its fixed share.
//   DATABASE_URL=… EBAY_DAILY_CAP=4800 npx tsx scripts/ebay-pace.ts
process.env.MTGCOMPARE_SCRIPT = "1";

import { prisma } from "../src/lib/db";
import { budgetDay, prismaImportDb } from "../src/lib/ebay-store";
import { pacedRunCap, paceTarget } from "../src/lib/ebay-pace";

async function main() {
  const daily = Math.max(0, Math.floor(Number(process.env.EBAY_DAILY_CAP ?? "0")) || 0);
  const now = Date.now();
  const db = prismaImportDb(prisma);
  const used = await db.used(budgetDay(now));
  const cap = pacedRunCap({ daily, usedToday: used, nowMs: now });
  console.error(`Paced: day ${budgetDay(now)}, used ${used}, target now ${paceTarget({ daily, nowMs: now })} of ${daily}, this run ${cap}.`);
  console.log(String(cap));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(`ebay-pace failed: ${e instanceof Error ? e.message : String(e)}`);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  });
