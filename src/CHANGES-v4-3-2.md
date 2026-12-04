# V4.3.2: two label fixes from the V4.3.1 QA

Written Dec 2, 2026. Source: V4.3.1 (322d27e5). Cache name and in-page tag: payoff-v4-3-2. Carries every V4.3.1 fix (CHANGES-v4-3-1.md).

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15, app.js ba750b095ddfdcb7e4c93fb84dae5730, tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical. Label code only.

## Fixes
- N1 v36.js pdBuild (before list: debt rows use the minimum, extra kept as xtra) and v39.js (Before then line: required total, separate extra sentence). Calendar is unchanged.
- N2 status.js v432PastDue (new) + v41DebtSoon; cal32.js dueHtml35 (lower Today alert card); v40.js (Accounts debt cards show the real date after Past due).
