# V4.3: sensible Today hierarchy (paycheck clarity)

Written Dec 2, 2026 (America/New_York). Incremental UX polish on the V4.2.1 generate-once Today surface after a ~20‑minute study of competing finance apps. Not a V5 rewrite. No math changes. Look B default / Look C high contrast only. Share/QR (`v37`) untouched.

Cache name and in-page tag: **payoff-v4-3**.

Study: `/cursor/stores/self/docs/payoff-finance-app-study.md`

## Must not change
- engine.js `31bc1a85fa01e22e3ba0390687174d15`, app.js `ba750b095ddfdcb7e4c93fb84dae5730`, tax-withholding.js `c0b739a8faef07d8eeeaad45f6433ea4`: byte-identical.
- Save format, example data only, no new libraries, no network calls.
- Look B default unchanged; Look A stays cut.
- `v37.js` / `v37.css` (Share / QR) untouched.
- No new MutationObservers.

## V43-01 this-check primacy
`v39EmitToday` always leads with big `#pdAmt` take-home (phone + rail). Quiet `#v39Hero` is standings-only (“left on cards and loans”), moved after the action surface. Win banner (`#v39Win`) follows the list/CTA instead of competing with coach.

## V43-02 coach / next-action speech
Coach copy: **Next up** / **Short this check** / **You’re clear**. Plan-match phrase: **On Plan pace**. Primary `#pdNext` stays generate-once and sits directly under the checklist (before Free to spend).

## V43-03 less dense rail / detail on demand
Month-vs-check essay (`#v39Whole`) wraps in `<details id="v39WholeDet">`. Detail summary shortened to **Where this check goes**; legacy checklist heading **Due checklist**. CSS: always-visible `pdp-top`, tighter coach/win/prog, quieter rail standings.

## V43-04 version stamp
`src/static/sw.js` VERSION → `payoff-v4-3`. Assembled page `payoff-build` meta matches.

## Carried from V4.2.1
All V42-01…V42-05 and prior V41 fixes still apply. Today remains `v39EmitToday` / `pdRowSpecs` generate-once.
