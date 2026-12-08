# V4.3.5: F1 plus a cents nit from the V4.3.4 QA

Written Dec 2, 2026. Source: V4.3.4 (6c272bec). Cache name and in-page tag: payoff-v4-3-5. Carries every V4.3.1 to V4.3.4 fix.

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15, app.js ba750b095ddfdcb7e4c93fb84dae5730, tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical. Display code only.

## Changes
- F1 cal32.js lowAsk / lowYes / the not-paid message: amt35() for the paid amount and both balances.
- N1 ui2.js, v36.js (toasts), v36.js pdRow/pdRowSpecs and ui1.js checklist (aria): cents only when there are cents.
