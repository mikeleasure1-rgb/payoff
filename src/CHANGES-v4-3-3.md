# V4.3.3: display-only polish (parallel prebuild while V4.3.2 is in QA)

Written Dec 2, 2026. Source: V4.3.2 (d5e04559). Cache name and in-page tag: payoff-v4-3-3. Carries every V4.3.1 and V4.3.2 fix.

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15, app.js ba750b095ddfdcb7e4c93fb84dae5730, tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical. Display code only.

## Changes
- V433-01 status.js (v433Tiny/v433Paid/v433Of, v41PaidOff), ui1.js renderRing, ui2.js milestones.
- V433-02 v39.js v39RenameDeps; v40.js oneLineShortfall.
- V433-03 ui_win.js (window Progress), ui1.js renderPayCard (Paid so far).
- V433-04 v39.js v39PrepSpecs chip; v391.js v391AriaPaid.
- V433-05 phase2.js winsHead.
- V433-06 ui1.js renderPayCard (checklist amount).
