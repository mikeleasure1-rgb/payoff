#!/usr/bin/env bash
# Rebuild Payoff V4.3.6 from src/ into out/ (or a folder you pass).
# Works from any computer. No git, no /workspace paths.
# Usage: ./build.sh [outdir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
OUT="$(cd / && cd "$ROOT" && mkdir -p "${1:-out}" && cd "${1:-out}" && pwd)"
base="$(basename "$OUT")"
case "$base" in
  dist|build|coverage|target) echo "refusing output folder name: $base" >&2; exit 2 ;;
esac

python3 "$ROOT/tools/assemble.py" "$ROOT/src" "$OUT"

echo "== shipped files =="
( cd "$OUT" && md5sum index.html sw.js manifest.webmanifest apple-touch-icon.png icon-192.png icon-512.png icon-maskable-512.png )
ID="$(md5sum "$OUT/index.html" | cut -c1-8)"
echo "BUILD ID $ID"
echo "Expected live V4.3.6: 1d5eae91 / index.html 1d5eae919c8089b63f79413a05f827e4"

echo
echo "== math pins (must stay IDENTICAL) =="
ok=1
while read -r md f; do
  case "$md" in \#*|"") continue ;; esac
  now="$(md5sum "$ROOT/src/$f" | cut -d' ' -f1)"
  if [ "$now" = "$md" ]; then echo "IDENTICAL  $f  $now"
  else echo "CHANGED  $f  now $now  pinned $md"; ok=0
  fi
done < "$ROOT/src/MATH-FILES.txt"
if [ "$ok" != 1 ]; then echo "MATH FILE CHANGED. Stop." >&2; exit 1; fi

if [ -f "$ROOT/docs/EXPECTED-SHIPPED.md5" ]; then
  echo
  echo "== compare to live V4.3.6 =="
  ( cd "$OUT" && md5sum -c "$ROOT/docs/EXPECTED-SHIPPED.md5" )
fi
