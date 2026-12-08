# V4.1: truth colors, two Looks (B calm dark default, C high contrast), premium finish, label fixes, squeeze fixes
Written Dec 1, 2026 from /workspace/bot-status/specs/V4.1-SPEC.md (Mike: "yes to V4.1 spec", 6:28 PM, Payoff App Team room).
Looks decision (Mike, room, Dec 1, 6:52 PM): "all 3 look good, but I think B & C are the only ones that will stay." So V4.1 ships Look B (calm dark, default) and Look C (high contrast) only. Look A (warm light) is dropped.
Base: V4.0.2-draft cleaned code (branch grok-clean), which is V4.0.1 (895e966e) with no visible change. Built on this base.
Design preview: /workspace/payoff-mockups/v4-1/index.html (MOCKUP, not a build; its Look A is not in the app).
Cache name and in-page tag: payoff-v4-1 (build.sh stamps both).

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15 and tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical.
- app.js ba750b095ddfdcb7e4c93fb84dae5730: spec allows status-label changes only, diffed by Finance Dude. The plan is to keep it byte-identical too and do the label work in the screen layers (v36.js, v39.js, ui1.js, cal32.js).
- Save format, example data only, no new libraries, no network calls.

## 2a Truth colors
1. $0 amounts are plain text, never colored.
2. Past due = red, always with the word "Past due".
3. Due soon = amber, only when due in 0 to 3 days: "Due today", "Due tomorrow", "Due in 2 days", "Due in 3 days". 4 or more days out has no amber. Paid = green "Paid". (Mike, room, 5:59 PM Dec 1.)
4. "Needs extra $X/mo" (Plan tab) = red.
5. Income rows get their own style (green "Money in"; bonus income dashed and "not in total"; "Money out").
6. Short-check box: only the first line is red.
7. Amber and red are used for nothing else: "Estimate", "Needs info" and the Example data banner turn neutral.

## 2b Looks B / C (one setting, one set of color tokens)
B calm dark (navy + cyan, default), C high contrast (white, ink, indigo, 7 to 1). Look B replaces the old Dark; the old Auto and Light choices are removed. Setting is on Accounts > Settings > Look, survives reload. Saved choices from V4.0.x carry over: Light becomes C, everything else (Dark, Auto, none) becomes B.
Implementation: one `data-look` attribute on the page root swaps the `--p-*` tokens (src/tokens.css). No second stylesheet, no override layer.
Look C state colors use the darker values from the mockup so every text pair is at least 7 to 1. The old per-theme CSS rules (data-theme light / auto) now key off data-look instead; data-theme is gone.

## 2c Premium finish
Depth cards, colored left edge on bill rows and checklist rows, mini debt bar on each debt (Plan tab numbers), status pills in words, tabular numbers, ring fill and number count-up (off with reduced motion), soft "paid" confirmation.

## 2d Labels (every changed string is listed; Finance Dude signs each)
- Mock-only rows (Example Water, Example Trash pickup) are not in the app.
- Pace line shows once: "Plan tab pace: about $X extra per check on average ($Y/mo) across all debts. Minimums not included." Removed from each Extra row ("Your Plan tab pace: ..."). Finance Dude signed this wording Dec 1, 2026.
- Every money label says per check or per month, and whether minimums are included. Today matches Accounts: "Accounts, whole month: $Z per month left for debt, after bills and before minimums." Accounts Income keeps "Left for debt per month, before card + loan minimums." See the "Every changed word" table in the mockup page. Finance Dude signed these labels Dec 1, 2026.

## 2e Squeeze fixes
- "Card + loan minimums" and "Holds and cushion" in Where this check goes at 1024 to 1366.
- Phone checklist names at 360.

## 2f
No icons on bill rows.

## Tests Finance Dude owns
Due-soon date cases: today, tomorrow, day 3, day 4, already paid, the 31st in a 30-day month, February.
