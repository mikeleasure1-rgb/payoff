# Payoff V4.3.6 — for Grok

Offline debt-payoff PWA (vanilla JS, one `index.html` plus a service worker). Example data only. No real finances.

- Build ID: `1d5eae91` (first 8 of `index.html` md5)
- Cache / page tag: `payoff-v4-3-6`
- This is the live source. `./build.sh` must reproduce the 7 files in `out/` exactly.

## Layout

- `src/` — every source file. Edit here. `BUILD-ORDER.txt` is the join order. Order matters.
- `tools/assemble.py` — `python3 tools/assemble.py src out/` writes `out/index.html` plus `sw.js`, the manifest, and the icons from `src/static/`.
- `tools/smoke.mjs` — older V4.3 harness. See the warning below. Do not change the app to make it pass.
- `out/` — already-assembled live V4.3.6. Open it, or serve it.
- `docs/` — HANDOFF, expected md5s, math pins, V4.3.6 changes and fixes. `builder-make.sh.txt` is the original builder-computer script (hard-wired paths). Do not run it. Use `./build.sh`.
- `rollback-v4-0-2/` — previous live version. Not part of this build.

## Build (works on any computer)

```bash
chmod +x build.sh
./build.sh
# or: python3 tools/assemble.py src out/
python3 -m http.server 8765 --bind 127.0.0.1 --directory out
```

Expected:

```
1d5eae919c8089b63f79413a05f827e4  index.html
5ca61b518189317503735a6bde5a9ef5  sw.js
0bf347b6f1b148184f16e5a1a6dd30db  manifest.webmanifest
44219f0107e48eb2a0a6964871a15577  apple-touch-icon.png
bb4089e336b9dc296b36187bf67eb08f  icon-192.png
9f1224813b0e54464a5fa59ea09482ec  icon-512.png
9f1224813b0e54464a5fa59ea09482ec  icon-maskable-512.png
```

## Do not change

Math files must stay byte-identical (`src/MATH-FILES.txt`):

- `engine.js` `31bc1a85fa01e22e3ba0390687174d15`
- `app.js` `ba750b095ddfdcb7e4c93fb84dae5730`
- `tax-withholding.js` `c0b739a8faef07d8eeeaad45f6433ea4`

Also leave `sampleData`, `loadSample`, and `pdPlanPace` as they are. Example data only. Keep it one self-contained page plus the service worker. No new libraries, trackers, or outside requests.

V4.3.6 display change (already in this source, in `status.js` and a few UI files): amounts under $1 show cents. Do not revert it, and do not change the math files to get it.

## Warning about `tools/smoke.mjs`

It still has `BUILD_TAG = 'payoff-v4-3'`. This build's tag is `payoff-v4-3-6`, so that check will fail. That is not an app bug. Do not edit `src/` or `out/` to make the old tag pass. If you run smoke, change only that one constant, or skip smoke. `./build.sh` is the check that matters: it rebuilds and compares to the live md5s.

## How it's put together

- `head.html` is the page shell. `/*V32CSS*/` gets the CSS, `/*FONT*/` the font, `/*BUILD*/` the cache name from `src/static/sw.js`.
- CSS and JS are joined in `BUILD-ORDER.txt` order into one page.
- Later UI layers override earlier ones. That is intentional.
