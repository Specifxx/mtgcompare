#!/usr/bin/env bash
# Commits data/public/ (just written by scripts/export-public-data.ts) to main and pushes it. With the second
# argument "release", that commit is what puts the new prices live: its subject carries [deploy], so Vercel builds it
# (scripts/vercel-ignore-build.sh) and the build bundles the files the site reads. Without it (the eBay import) the commit rides the
# next release, which carries the newest snapshot anyway: production builds once per sealed import, twice a day, not once per
# workflow (DEPLOY.md, "Where the data lives"). Run from the repository root, in a checkout of main,
# after the export.
#
# Another workflow may have pushed meanwhile (the sealed and eBay imports both publish): on a rejected push the fresh files are set
# aside, main is fetched again, the files go back on top and the push is retried. A snapshot is a whole-database export, so the
# latest one simply wins.
set -euo pipefail
DIR="data/public"
WHY="${1:-export}"
MARK=""
[ "${2:-}" = "release" ] && MARK=" [deploy]"
git config user.name "mtgcompare-data[bot]"
git config user.email "mtgcompare-data@users.noreply.github.com"
# data/sets/discovered.json (scripts/discover-sets.ts, run before the import) rides the same commit.
SETS_DIR="data/sets"
# data/amazon/ (scripts/amazon-asins.ts: ASINs and the run's status, never prices) rides the same commit.
AMAZON_DIR="data/amazon"
# data/barcodes/ (scripts/tcg-barcodes.ts: TCGplayer's barcodes for sealed product) rides the same commit.
BARCODE_DIR="data/barcodes"
# The shops' own event tickets for /events (scripts/events-sync.ts, 2027-01-02): one file, same commit.
EVENTS="data/events.json"
if git diff --quiet -- "$DIR" "$SETS_DIR" "$AMAZON_DIR" "$BARCODE_DIR" "$EVENTS" && [ -z "$(git ls-files --others --exclude-standard -- "$DIR" "$SETS_DIR" "$AMAZON_DIR" "$BARCODE_DIR" "$EVENTS")" ]; then
  echo "[publish] data/public and data/sets unchanged — nothing to commit."
  exit 0
fi
TMP="$(mktemp -d)"
cp -r "$DIR/." "$TMP/"
TMP_SETS="$(mktemp -d)"
[ -d "$SETS_DIR" ] && cp -r "$SETS_DIR/." "$TMP_SETS/"
# data/amazon/ (ASINs and status) must survive the reset below too, or every run's finds are lost (2026-11-08).
TMP_AMAZON="$(mktemp -d)"
[ -d "$AMAZON_DIR" ] && cp -r "$AMAZON_DIR/." "$TMP_AMAZON/"
TMP_BARCODE="$(mktemp -d)"
[ -d "$BARCODE_DIR" ] && cp -r "$BARCODE_DIR/." "$TMP_BARCODE/"
TMP_EVENTS="$(mktemp)"
cp "$EVENTS" "$TMP_EVENTS"
for attempt in 1 2 3 4 5; do
  git fetch -q origin main
  git reset -q --hard origin/main
  mkdir -p "$DIR"
  rm -f "$DIR"/*.json
  cp -r "$TMP/." "$DIR/"
  if [ -n "$(ls -A "$TMP_SETS")" ]; then mkdir -p "$SETS_DIR"; cp -r "$TMP_SETS/." "$SETS_DIR/"; fi
  if [ -n "$(ls -A "$TMP_AMAZON")" ]; then mkdir -p "$AMAZON_DIR"; cp -r "$TMP_AMAZON/." "$AMAZON_DIR/"; fi
  if [ -n "$(ls -A "$TMP_BARCODE")" ]; then mkdir -p "$BARCODE_DIR"; cp -r "$TMP_BARCODE/." "$BARCODE_DIR/"; fi
  cp "$TMP_EVENTS" "$EVENTS"
  git add -A -- "$DIR" "$SETS_DIR" "$AMAZON_DIR" "$BARCODE_DIR" "$EVENTS"
  if git diff --cached --quiet; then
    echo "[publish] main already has this snapshot."
    exit 0
  fi
  git commit -q -m "MTG Compare data: $(date -u +%Y-%m-%dT%H:%MZ) ($WHY)$MARK" -m "Public data export (data/public/), the files the site reads instead of the database."
  if git push -q origin HEAD:main; then
    echo "[publish] pushed $(git rev-parse --short HEAD) on attempt $attempt."
    exit 0
  fi
  sleep $((attempt * 5))
done
echo "[publish] could not push after 5 attempts." >&2
exit 1
