// A card set's checklist file and the sums over its cards (2027-01-02, after the set pages people like on other sites). Pure.

const cell = (v: string | null | undefined): string => {
  const s = v ?? "";
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Number, card, rarity, and an empty "Have" column to fill in. Opens in any spreadsheet. Never a price: it would be old the next day. */
export function checklistCsv(cards: readonly { number: string; name: string; rarity: string | null }[]): string {
  return ["Number,Card,Rarity,Have", ...cards.map((c) => `${cell(c.number)},${cell(c.name)},${cell(c.rarity)},`)].join("\r\n") + "\r\n";
}

export interface SetSum {
  /** One copy of every priced card, each in its cheapest finish. */
  cents: number;
  priced: number;
  /** How much of that the ten dearest cards are, whole percent. */
  topShare: number;
}

/** null when fewer than 20 cards have a price: a sum of a handful says nothing about a set. */
export function setSum(prices: readonly (number | null)[]): SetSum | null {
  const v = prices.filter((x): x is number => x != null && x > 0).sort((a, b) => b - a);
  if (v.length < 20) return null;
  const cents = v.reduce((a, b) => a + b, 0);
  return { cents, priced: v.length, topShare: Math.round((v.slice(0, 10).reduce((a, b) => a + b, 0) / cents) * 100) };
}
