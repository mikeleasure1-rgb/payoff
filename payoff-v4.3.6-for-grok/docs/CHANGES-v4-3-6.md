# V4.3.6: one whole-dollar rule for the whole app (F4 and the sweep)

Written Dec 2, 2026. Source: V4.3.5 (bdf7ac83). Cache name and in-page tag: payoff-v4-3-6. Carries every V4.3.1 to V4.3.5 fix.

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15, app.js ba750b095ddfdcb7e4c93fb84dae5730, tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical. Display code only.

## Changes
- status.js: money0 (defined in locked app.js) is re-bound after load: real amounts under $1 show cents, $0 and $1 and up are unchanged. moneyWhole keeps the original.
- cal32.js: calShort (day cells), countTo wrapper. ui1.js: roll(). v39.js: restore-preview m().
