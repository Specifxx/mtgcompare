import { Ago } from "@/components/Ago";
import { timeAgo } from "@/lib/format";
import type { Part } from "@/lib/answer-lines";
import { SITE_NAME } from "@/lib/site";

/** A line's pieces, drawn: the price in ink, the day marked. Server or browser (components/home/HomeLine.tsx). */
export function AnswerParts({ parts }: { parts: readonly Part[] }) {
  return (
    <>
      {parts.map((p, i) =>
        typeof p === "string" ? (
          p
        ) : "price" in p ? (
          <strong key={i} className="font-semibold tabular-nums text-ink">
            {p.price}
          </strong>
        ) : (
          <span key={i} data-checked-date="">
            {p.date}
          </span>
        ),
      )}
    </>
  );
}

/** The answer at the head of a page's own opening paragraph, or nothing when there is none. */
export function AnswerLead({ parts }: { parts: readonly Part[] }) {
  if (!parts.length) return null;
  return (
    <>
      <AnswerParts parts={parts} />{" "}
    </>
  );
}

/**
 * The first line under a page's heading (lib/answer-lines.ts): today's answer, then that we checked, how many stores and when. It comes
 * straight after the h1 in the HTML, because an assistant's index keeps about 200 characters from there.
 */
export function AnswerLine({
  parts,
  stores,
  adjective,
  checked,
  tail,
  className = "page-lead mt-3",
}: {
  parts: readonly Part[];
  /** Stores we check in this market (storesInMarket). */
  stores: number;
  adjective: string;
  checked?: Date | null;
  /** One more short sentence, for a fact the page is asked for ("Out 5 February 2027."). */
  tail?: string;
  className?: string;
}) {
  if (!parts.length) return null;
  return (
    <p className={className} data-answer="">
      <AnswerParts parts={parts} />{" "}
      {SITE_NAME} {checked ? "checked" : "checks"} {stores.toLocaleString("en")} {adjective} stores
      {checked && (
        <>
          {" "}
          <Ago iso={checked.toISOString()} initial={timeAgo(checked)} />
        </>
      )}
      .{tail ? ` ${tail}` : ""}
    </p>
  );
}
