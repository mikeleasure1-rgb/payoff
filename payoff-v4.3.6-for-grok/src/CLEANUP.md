# Cleanup on top of V4.0.1 (build 895e966e)

Behavior-preserving only. Screens should match V4.0.1.

## Left untouched (md5 unchanged)
- engine.js `31bc1a85fa01e22e3ba0390687174d15`
- app.js `ba750b095ddfdcb7e4c93fb84dae5730`
- tax-withholding.js `c0b739a8faef07d8eeeaad45f6433ea4`
- CSS, head.html, service worker, manifest, icons, BUILD-ORDER.txt

## What was removed
56 earlier top-level `function` declarations. A later file in BUILD-ORDER.txt declares the same name, and that later copy is the one that actually runs (the script is one strict-mode block, so the last declaration wins). The kept copy of each name is byte-for-byte the same as in V4.0.1.

Dead copies were in: sheets_v1.js, ui2.js, input.js, phase2.js, v2.js, mobile.js, v3.js, cal32.js.
Not removed when the dead copy lives in engine.js or app.js (those files cannot change).

## What was not done
CSS layers still stack on purpose. An automatic pass deleted live rules (toggle size, grid columns, the V4.0.1 paycheck-row fix) and was reverted. Do not restack CSS without a pixel pass.

No new libraries, no network calls, assemble.py is unchanged.
