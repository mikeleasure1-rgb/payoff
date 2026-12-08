# V4.2 / V4.2.1: payday generate-once + Today emit-once + version hygiene

Written Dec 1–2, 2026 (America/New_York). Sustain/maintainability release on top of V4.1.1 source. No math changes. Look B default / Look C high contrast only. Share/QR (`v37`) untouched.

Cache name and in-page tag: **payoff-v4-2-1** (source `sw.js` VERSION; `assemble.py` stamps the page meta from it). Line identity remains the V4.2 family.

## Must not change
- engine.js `31bc1a85fa01e22e3ba0390687174d15`, app.js `ba750b095ddfdcb7e4c93fb84dae5730`, tax-withholding.js `c0b739a8faef07d8eeeaad45f6433ea4`: byte-identical.
- Save format, example data only, no new libraries, no network calls.
- Look B default unchanged; Look A stays cut.
- `v37.js` / `v37.css` (Share / QR) untouched.

## V42-01 payday markup generate-once
Emit final Extra-to Plan-match HTML once from `pdRow` / `pdRows` in `v36.js` (`.pd-match`). Remove the `_pdRows38` string-splice wrapper in `v38.js`. F9 set-aside titles in `v39.js` no longer append `, $amount` (amount stays in `.pdr-v` only). Drop the live `trimDupAmount` body and its late timer in `v40.js`.

## V42-02 version / SW stamp
Source `src/static/sw.js` VERSION bumped from stale `payoff-v4-0` to `payoff-v4-2`, then **V4.2.1** to `payoff-v4-2-1`. Assembled page `payoff-build` meta matches.

## V42-03 dead Today post-render stubs
Remove no-op v40 enhance stubs that were already empty after V4.1.1: `relabelLeft`, `freeToSpendReason`, `hideSettingsPeek`, and the neutralized `trimDupAmount`. No new MutationObservers.

## V42-04 Today card generate-once (V4.2.1)
Replace `v39TodayCard` DOM parse/patch with `v39EmitToday` / `pdRowSpecs`: hero, win, progress, collapse, set-aside labels, Paid chips, fix buttons, pin, Split this check, and coach strip are emitted once from `P`. No new MutationObservers. `v39TodayCard` kept as a thin alias for the v40 hook list.

## V42-05 This-check hierarchy + coach (V4.2.1)
Coach strip (`#v39Coach`) leads the payday block with existing next-action / short / done copy. Heading emits **Split this check** generate-once. Row chips no longer duplicate the long next-action sentence (coach + `#pdNext` own it; first-row aria still names the next log). CSS: tighter payday rhythm; rail “Pay these / Log another” stays one row; Look C track contrast bumped slightly.

## Carried from V4.1.1
All V41-01 through V41-17 and V411-01 still apply.
