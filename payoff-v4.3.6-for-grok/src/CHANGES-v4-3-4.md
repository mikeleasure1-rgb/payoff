# V4.3.4: display-only fixes from the V4.3.3 QA (N3 to N8)

Written Dec 2, 2026. Source: V4.3.3 (890dfc54). Cache name and in-page tag: payoff-v4-3-4. Carries every V4.3.1 to V4.3.3 fix.

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15, app.js ba750b095ddfdcb7e4c93fb84dae5730, tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical. Display code only.

## Changes
- N8 status.js v434Bal (cents under $1); used in ui2.js (Wins first-win line), v391.js (smallest-balance why), ui_win.js (Today you owe), cal32.js (balance put back / lowered messages).
- N3 v40.css: rail Due checklist heading keeps full width, row wraps instead of cutting it.
- N4 v39.js v39PrepSpecs: no labOverride on the first unpaid row.
- N5 v39.js pdTick wrapper: toast count uses the same rows as the list header.
- N6 v39.js v39MonthPaydays: "Partner’s pay, Dec 26".
- N7 ui1.js itemSub: fm() for the extra and minimum.
