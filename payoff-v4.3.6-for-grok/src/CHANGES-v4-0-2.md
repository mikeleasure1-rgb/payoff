# V4.0.2-draft: Grok cleanup of V4.0.1 (build 895e966e)

Candidate only — not a ship. Behavior-preserving cleanup so later V4.1 work starts from leaner source.
QA: compare every screen, phone and desktop, light and dark, against live/staged V4.0.1. Nothing visible should change.

## What changed
Removed 56 earlier top-level `function` declarations that a later file in BUILD-ORDER.txt already redeclares. In one strict-mode script the last declaration is the one that runs, so the earlier copies were dead. The kept copy of each name is byte-for-byte the same as in V4.0.1.

Dead copies were in: `sheets_v1.js`, `ui2.js`, `input.js`, `phase2.js`, `v2.js`, `mobile.js`, `v3.js`, `cal32.js`.
Source tree size 1,150,078 → 1,089,438 bytes (about 61 KB smaller), plus a short `CLEANUP.md`.

## What did not change
- Math files unchanged (pins in MATH-FILES.txt):
  - engine.js `31bc1a85fa01e22e3ba0390687174d15`
  - app.js `ba750b095ddfdcb7e4c93fb84dae5730`
  - tax-withholding.js `c0b739a8faef07d8eeeaad45f6433ea4`
- CSS, head.html, service worker, manifest, icons, BUILD-ORDER.txt, assemble.py: identical to V4.0.1.
- No new libraries, CDNs, or network calls. Still one self-contained page plus the service worker.
- Example data only.

## What QA should see
No visible change vs V4.0.1, pixel-identical on Today, Plan, Calendar, and Accounts, example sets A/B/C, widths 360, 390, 1024, 1280, 1440, 1920, light and dark.

CSS layers were left stacked on purpose. Do not restack CSS without a pixel pass.
