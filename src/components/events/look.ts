// This site's classes for the events kit (lib/events/kit.ts). The kit's own files never name a colour.
export const CX = {
  h2: "mb-3 font-display text-xl font-bold",
  strong: "text-ink",
  soft: "text-muted",
  faint: "text-faint",
  link: "link",
  chip: "rounded-full border px-3 py-2 text-sm font-semibold leading-none transition-colors",
  chipOn: "border-brand bg-brand-soft text-brand-strong",
  chipOff: "border-line text-muted hover:border-brand hover:text-ink",
  input: "rounded-lg border border-line bg-surface px-3 py-2.5 text-base text-ink placeholder:text-faint sm:text-sm",
  list: "divide-y divide-line rounded-xl border border-line bg-surface",
  row: "p-3 sm:p-4",
  date: "text-muted",
  ticket: "rounded-lg border border-line px-3 py-2 text-sm font-semibold leading-none text-ink hover:border-brand",
  button: "w-full rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:border-brand sm:w-auto",
  details: "rounded-xl border border-line bg-surface p-4",
} as const;
