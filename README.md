# Payoff V4.3.6 source package

Build ID: `1d5eae91` (first 8 of `index.html` md5)
Shipped: Dec 2, 2026, 5:41 PM ET, git `6c3c3ae` on `mikeleasure1-rgb/payoff` (main)
Live copy also at `/v3/` and `/v4-3-6/`. Rollback folder: `/v4-0-2/`
Service worker cache: `payoff-v4-3-6`
Example data only.

## What's in here
- `src/` — the source that builds this version. Edit here.
- `tools/assemble.py` — glues `src/` into `index.html` and copies the static files.
- `tools/smoke.mjs` — the smoke script that shipped with this work tree.
- `make.sh` — the script used to stage this build. It is hard-wired to `/workspace/v436-work` and `/workspace/payoff-builder/staged/v4.3.6/` on the builder computer. Do not run it from this zip as-is.
- `site/` — the 7 files that are live: `index.html`, `sw.js`, `manifest.webmanifest`, and the 4 icons.
- `BUILD-ID.txt`, `HANDOFF.txt` — notes, not shipped. HANDOFF has every shipped md5, the math-file pin check, what changed vs V4.3.5, and the QA fix list.
- `MD5SUMS.txt` — md5 of every file in this package.

## Rebuild (should match live exactly)
```
python3 tools/assemble.py src rebuilt
md5sum rebuilt/index.html
# expect 1d5eae919c8089b63f79413a05f827e4
```

## Locked math files (byte-identical)
- `src/engine.js` `31bc1a85fa01e22e3ba0390687174d15`
- `src/app.js` `ba750b095ddfdcb7e4c93fb84dae5730`
- `src/tax-withholding.js` `c0b739a8faef07d8eeeaad45f6433ea4`

## Source changed vs V4.3.5
`status.js`, `cal32.js`, `ui1.js`, `v39.js`, `static/sw.js`, plus `CHANGES-v4-3-6.md` and `FIXES-v4-3-6.txt`.

Nothing in this package is a push. Pushing live is Finance Dude's job, on Mike's exact go-ahead.
