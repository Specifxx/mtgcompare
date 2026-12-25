/** The shape a product type is sold in, from its label or slug: one drawing and one light per shape (globals.css, the `wall` block). */
export type Shape = "case" | "etb" | "blister" | "pack" | "bundle" | "tin" | "deck" | "collection" | "box";

export function shapeOf(type: string): Shape {
  const t = type.toLowerCase().replace(/-/g, " ");
  if (/\bcases?\b/.test(t)) return "case";
  if (/elite trainer|build & battle|build and battle|starter|prerelease/.test(t)) return "etb";
  if (/bundle/.test(t)) return "bundle";
  if (/collection|premium|secret lair|scene/.test(t)) return "collection";
  if (/\btins?\b/.test(t)) return "tin";
  if (/deck/.test(t)) return "deck";
  if (/blister/.test(t)) return "blister";
  if (/\bbox(es)?\b|draft night/.test(t)) return "box";
  return "pack";
}

/** Each shape as flat faces: which light (1 front, 2 lid, 3 highlight, 4 shaded side) and the path. */
const DRAWN: Record<Shape | "all", [1 | 2 | 3 | 4, string][]> = {
  box: [
    [2, "M4 15l14-5 14 5-14 6z"],
    [3, "M9 14.5V8l5-1.5v7zM16 13V5.5l5-1.5v8z"],
    [1, "M4 15l14 6v12L4 27z"],
    [4, "M32 15l-14 6v12l14-6z"],
  ],
  etb: [
    [2, "M7 8l12-4 10 3-12 4z"],
    [1, "M7 8l10 3v22L7 29z"],
    [4, "M29 7L17 11v22l12-5z"],
    [3, "M7 16l10 3v5L7 21zM29 15l-12 4v5l12-4z"],
  ],
  bundle: [
    [2, "M6 12l12-4 12 4-12 5z"],
    [1, "M6 12l12 5v14L6 26z"],
    [4, "M30 12l-12 5v14l12-5z"],
    [3, "M11 10.3l12 4.6v14l-3 1.2v-14l-12-4.7z"],
  ],
  tin: [
    [1, "M7 11v16c0 3 5 5 11 5V11z"],
    [4, "M29 11v16c0 3-5 5-11 5V11z"],
    [2, "M7 11a11 5 0 1 0 22 0a11 5 0 1 0 -22 0z"],
    [3, "M11 10.5a7 2.8 0 1 0 14 0a7 2.8 0 1 0 -14 0z"],
  ],
  pack: [
    [1, "M10 8h16v20H10z"],
    [4, "M20 8h6v20H15z"],
    [2, "M9 4h18v4H9zM9 28h18v4H9z"],
    [3, "M13.5 18a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z"],
  ],
  blister: [
    [2, "M7 4h22v28H7z"],
    [1, "M10 11h7v17h-7z"],
    [4, "M19 11h7v17h-7z"],
    [3, "M15 6h6v2.5h-6z"],
  ],
  deck: [
    [4, "M14 6l15 4-5 21-15-4z"],
    [2, "M10 6l16 1-1 22-16-1z"],
    [1, "M7 7h15v23H7z"],
    [3, "M10 10h9v9h-9z"],
  ],
  collection: [
    [1, "M3 8h30v21H3z"],
    [4, "M19 8h14v21H12z"],
    [3, "M7 12h8v12H7z"],
    [2, "M19 12h10v2.5H19zM19 17h10v2.5H19zM19 22h7v2.5h-7z"],
  ],
  case: [
    [2, "M3 12l15-6 15 6-15 6z"],
    [1, "M3 12l15 6v15L3 27z"],
    [4, "M33 12l-15 6v15l15-6z"],
    [3, "M9 9.6l15 6V22l3-1.2v-6.4L12.5 8.2z"],
  ],
  all: [
    [1, "M4 4h12v12H4z"],
    [2, "M20 4h12v12H20z"],
    [3, "M4 20h12v12H4z"],
    [4, "M20 20h12v12H20z"],
  ],
};

/** A product type's own small drawing: never a maker's box, only the shape of one. Decorative, the name stands beside it. */
export function TypeArt({ type }: { type?: string }) {
  const shape = type ? shapeOf(type) : "all";
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="type-art" data-k={shape}>
      {DRAWN[shape].map(([face, d]) => (
        <path key={face} className={`ta-${face}`} d={d} />
      ))}
    </svg>
  );
}
