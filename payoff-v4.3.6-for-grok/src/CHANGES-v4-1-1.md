# V4.1.1: debt card mini bars show paid-off, not share of total
Written Dec 1, 2026. Mike (Payoff App Team room, 7:11 PM ET): Look B stays the default, with no change. The debt card mini bars (V41-13) must show how much of each debt is PAID OFF, not its share of total debt. Finance Dude checks the math against the rules below.

This version is V4.1 plus V411-01. Cache name and in-page tag: payoff-v4-1-1 (build.sh stamps both). Look B (calm dark) is still the default; Look C is still High contrast. Tokens live in src/tokens.css (not parts/tokens.css).

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15, app.js ba750b095ddfdcb7e4c93fb84dae5730, tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical. Numbers are read in display code only.
- Save format, example data only, no new libraries, no network calls.
- Look B default is unchanged.

## V411-01 paid-off mini bar
paid% = (start - current) / start, clamped to 0–100%. If current > start, show 0% and never a negative number (paid amount shown as $0).
Current is the debt’s current balance, the same number the card and the Plan tab already show.
Start is the user-entered Original loan amount (loans) or Starting balance (cards and other debts) stored as v3ui `orig` (`v32Orig`). The locked `d.start` field is auto-filled from the current balance when missing, so it is not used and is never guessed.

Every bar has words beside it in this format: "42% paid off ($2,100 of $5,000)". Paid amount = start − current. Amounts use the same money0 formatting as the Plan tab.

If there is no starting balance, the card shows the text "Add starting balance to track progress" with NO bar. An optional Starting balance field is on the debt edit form for cards, promo cards, and mortgage/fixed (loans already have Original loan amount). Leaving it blank does not block save.

## Example debts (for HANDOFF / QA)
These are the example-data debts in every set. Starting balances are only the ones already stored; none were guessed or filled in.

- Sample Auto Loan (s3): HAS a starting balance of $18,000 (original loan amount already in example v3ui). Current balance $12,400, same as the Plan tab. Bar words: "31% paid off ($5,600 of $18,000)" because (18000 - 12400) / 18000 = 31.111…%, rounded to 31%, paid $5,600.
- Example Visa (s1): NO starting balance. Shows "Add starting balance to track progress" and no bar.
- Sample Store Card (s2): NO starting balance. Shows "Add starting balance to track progress" and no bar.
- Example Mortgage (s4): NO starting balance and no tracked balance. Shows "Add starting balance to track progress" and no bar.

## Carried from V4.1
All V41-01 through V41-17 fixes still apply, except the V41-13 bar metric is now paid-off (V411-01) instead of share of total. Truth colors, Looks B and C, labels, and squeeze fixes are unchanged.
