// A guide or tool offered in several regions had one <title> and one meta description for all of them, so Google and Bing saw four
// to seven copies with nothing to tell them apart. Outside the US the copy names its own country (the US copy is unchanged).
// DECISIONS.md, 2026-12-22; tests/regional-copy.test.ts.
import type { RegionInfo } from "./regions";

type R = Pick<RegionInfo, "region" | "name" | "inName" | "short" | "adjective">;

const names = (text: string, r: R) => new RegExp(`\\b(${[r.name, r.inName.replace(/^the /, ""), r.adjective, r.short].map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`).test(text);

/** "Cheapest way to buy Magic packs: cost per pack (UK)". Unchanged in the US, when it names the country already, or past 65 characters. */
export function titleIn(title: string, r: R): string {
  if (r.region === "us" || names(title, r)) return title;
  const out = `${title} (${r.short})`;
  return out.length <= 65 ? out : title;
}

/** The description plus "For buyers in Australia." when that fits, else led by the country name. Unchanged in the US or when it names the country. */
export function descriptionIn(description: string, r: R): string {
  if (r.region === "us" || names(description, r)) return description;
  const out = `${description.trim()} For buyers in ${r.inName}.`;
  if (out.length <= 165) return out;
  const lead = `${r.name}: ${description.trim()}`;
  return lead.length <= 175 ? lead : description;
}
