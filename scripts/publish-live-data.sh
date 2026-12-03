#!/usr/bin/env bash
# Publishes data/public/ (just exported) to the `live-data` branch, where the RUNNING site picks it up without a release
# (src/lib/public-data/live.ts; owner, 2026-12-03). One orphan commit, force-pushed, so the branch is only ever the newest
# snapshot: manifest.json plus snap/<stamp>/<file>.gz for every file under data/public/. Then waits for GitHub's raw CDN to
# serve the new manifest and asks the live site to load it and purge its cached pages (/api/live-data?purge=1).
# Never deploys: vercel.json builds no branch but main. Run from the repository root, after the export.
set -euo pipefail
DIR="data/public"
SITE="${SITE_URL:-https://mtgcompare.app}"
RAW="https://raw.githubusercontent.com/${GITHUB_REPOSITORY:-Specifxx/mtgcompare}/live-data"
[ -f "$DIR/meta.json" ] || { echo "[live-data] no $DIR/meta.json: nothing to publish."; exit 0; }
GEN="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).generatedAt)' "$DIR/meta.json")"
FORMAT="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).format)' "$DIR/meta.json")"
STAMP="$(date -u -d "$GEN" +%Y%m%dT%H%M%SZ)-$(openssl rand -hex 3)"
OUT="$(mktemp -d)"
mkdir -p "$OUT/snap/$STAMP"
FILES=()
while IFS= read -r f; do
  rel="${f#"$DIR"/}"
  mkdir -p "$OUT/snap/$STAMP/$(dirname "$rel")"
  gzip -9 -n -c "$f" > "$OUT/snap/$STAMP/$rel.gz"
  FILES+=("$rel")
done < <(find "$DIR" -type f -name '*.json' | sort)
node -e '
  const [gen, format, stamp, ...files] = process.argv.slice(1);
  process.stdout.write(JSON.stringify({ v: 1, format: Number(format), generatedAt: gen, stamp, files }, null, 1) + "\n");
' "$GEN" "$FORMAT" "$STAMP" "${FILES[@]}" > "$OUT/manifest.json"
echo "[live-data] $GEN as $STAMP: ${#FILES[@]} files, $(du -sh "$OUT" | cut -f1)"

REMOTE="$(git remote get-url origin)"
(
  cd "$OUT"
  git init -q -b live-data
  git config user.name "mtgcompare-data[bot]"
  git config user.email "mtgcompare-data@users.noreply.github.com"
  # The checkout's auth header (actions/checkout persists it) goes with the push.
  git add -A
  git commit -q -m "Live prices $GEN" -m "The running site's price snapshot (src/lib/public-data/live.ts). Never merged, never deployed."
)
AUTH="$(git config --get http.https://github.com/.extraheader || true)"
for attempt in 1 2 3 4; do
  if git -C "$OUT" ${AUTH:+-c "http.https://github.com/.extraheader=$AUTH"} push -q -f "$REMOTE" live-data:live-data; then
    echo "[live-data] pushed on attempt $attempt."
    break
  fi
  [ "$attempt" = 4 ] && { echo "[live-data] push failed." >&2; exit 1; }
  sleep $((attempt * 5))
done

# GitHub's raw CDN can hold the old manifest a few minutes; the site's instances re-check every two. Wait until raw serves this
# stamp, then two more minutes, so no instance re-renders a purged page from the old snapshot.
for i in $(seq 1 30); do
  if curl -fsS "$RAW/manifest.json?t=$(date +%s%N)" | grep -q "\"$STAMP\""; then break; fi
  sleep 20
done
sleep 130
if [ "${LIVE_DATA_PURGE:-1}" = "1" ]; then
  echo "[live-data] site says: $(curl -fsS -m 60 "$SITE/api/live-data?purge=1" || echo 'no answer (the site may predate live data)')"
fi
