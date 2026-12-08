#!/bin/bash
# Build V4.3.6 from /workspace/v436-work/src into /workspace/v436-work/assembled/ (scratch), then stage the 7 shipped files + BUILD-ID/HANDOFF to
# /workspace/payoff-builder/staged/v4.3.6/. Writes nowhere else.
set -euo pipefail
W=/workspace/v436-work; VER=v4.3.6; CACHE=payoff-v4-3-6
OUT=/workspace/payoff-builder/staged/$VER
case "$OUT" in /workspace/payoff-builder/staged/v4.3.6) ;; *) echo bad out; exit 1;; esac
rm -rf "$W/assembled" "$OUT.tmp"; mkdir -p "$W/assembled"
grep -q "^var VERSION='$CACHE';" "$W/src/static/sw.js"
python3 "$W/tools/assemble.py" "$W/src" "$W/assembled"
mkdir -p "$OUT.tmp"
for f in index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png icon-maskable-512.png; do cp "$W/assembled/$f" "$OUT.tmp/$f"; done
ID="$(md5sum "$OUT.tmp/index.html" | cut -c1-8)"; echo "$ID" > "$OUT.tmp/BUILD-ID.txt"
{
echo "HANDOFF  $VER"
echo "Built:   $(date '+%Y-%m-%d %H:%M %Z') from /workspace/v436-work/src (V4.3.5 source bdf7ac83 + V4.3.6 whole-dollar rule F4 and sweep)"
echo "BUILD ID: $ID   (first 8 of index.html md5; the ID is not written inside index.html because that would change its md5)"
echo
echo "== md5 of every shipped file =="
( cd "$OUT.tmp" && md5sum $(ls | grep -v -e HANDOFF.txt -e BUILD-ID.txt) )
echo "(HANDOFF.txt and BUILD-ID.txt are notes, not shipped. Ship only the 7 files above; never src/ or docs/.)"
echo
echo "== Math files byte-identical check (pins in src/MATH-FILES.txt) =="
OK=1
while read -r md f; do
  case "$md" in \#*|"") continue;; esac
  now="$(md5sum "$W/src/$f" | cut -d' ' -f1)"
  if [ "$now" = "$md" ]; then echo "IDENTICAL  $f  $now"; else echo "CHANGED!!  $f  now $now  pinned $md"; OK=0; fi
done < "$W/src/MATH-FILES.txt"
[ $OK = 1 ] && echo "RESULT: all three math files byte-identical to the pins." || echo "RESULT: MATH FILE CHANGED - STOP, needs Finance Dude review."
echo
echo "== Service worker cache name =="
echo "sw.js VERSION = $(grep -o "VERSION='[^']*'" "$OUT.tmp/sw.js")  (folder prefix added at runtime: payoff-<folder>-<version>)"
echo
echo "== Files changed vs V4.3.5 (src) =="
( cd "$W/src" && for f in $(ls); do [ -f "$f" ] && if [ -f "/workspace/v435-work/src/$f" ]; then cmp -s "$f" "/workspace/v435-work/src/$f" || echo "M	$f"; else echo "A	$f"; fi; done; cmp -s static/sw.js /workspace/v435-work/src/static/sw.js || echo "M	static/sw.js" )
echo "index.html md5: v4.3.5 $(md5sum /workspace/payoff-builder/staged/v4.3.5/index.html | cut -d' ' -f1)  ->  $VER $(md5sum "$OUT.tmp/index.html" | cut -d' ' -f1)"
echo
echo "== Trigger fields (for QA / push / live-check scripts) =="
echo "BUILD_ID=$ID"
echo "VERSION=$VER"
echo "CACHE_NAME_IN_BUILD=$(grep -o "VERSION='[^']*'" "$OUT.tmp/sw.js" | cut -d"'" -f2)"
echo "CACHE_NAME_AT_PUSH=$CACHE"
echo "PAGE_BUILD_TAG=$(grep -o "payoff-v[0-9][0-9a-z-]*" "$OUT.tmp/index.html" | head -1)"
echo "ROLLBACK_FOLDER=/v4-0-2/"
echo "ROLLBACK_TAG=v4.0.2"
echo
echo "== For QA (everything needed to test this build) =="
echo "BUILD_FOLDER=$OUT"
echo "QA_COMMAND=/workspace/app-starter-kit/hooks/qa-test.sh $OUT"
echo "PROMISED_FIXES (test each one; from CHANGES-v4-3-6.md):"; sed 's/^/  /' "$W/src/CHANGES-v4-3-6.md"
echo
echo "== FIXES (one line per promised change, for QA's script) =="
echo "# format: FIX <id> | tab | example set | widths | what QA should see"
grep -E '^FIX ' "$W/src/FIXES-v4-3-6.txt"
echo "END FIXES"
} > "$OUT.tmp/HANDOFF.txt"
rm -rf "$OUT"; mv "$OUT.tmp" "$OUT"
echo "Built $VER -> $OUT   BUILD ID $ID"
