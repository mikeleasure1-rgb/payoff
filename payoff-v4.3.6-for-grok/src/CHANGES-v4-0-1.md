# V4.0.1 fix: vertical text in Today "This check" list on PC
Build dcf7d1d0 (index-v3-2.html md5 dcf7d1d04ec785b96486b6fbc9a75400), base V4.0 1ce73de4. Staging only, nothing pushed.
Only change: appended CSS at end of src-v3-2/v40.css (diff: fixwork/v40.css.diff). engine/app/tax md5 unchanged. stage-v3-2/v3/sw.js unchanged (still payoff-v4-0).

Root cause: V4.0's TOD-D1 desktop-rail grid (>=1100px) flattens .pdr-tx with display:contents but never placed
the "Extra to <debt>" row's .pd-match line ("✓ Matches the Plan tab: #1 is ..."); it got auto-placed into the
amount column, widened it to ~207px and left the name/note column at 0px -> one letter per line (row ~3,470px tall).
Second, smaller issue (QA): in the 212-258px rail at 1024-1440 the name column is only 86-158px beside the amount.

Fix: (1) place .pd-match under the note (grid row 3, Paid chip row 4); (2) container query on #rail .pdr:
rows <=280px wide stack the amount under the name so name+note get the full width (172-218px).

Shots: shots/compare-extra-rows-{390,1024,1280,1440}.png (row with the bug), shots/compare-rows-*.png (Show all open),
before/after-extra-row9-1280-crop.png. Phone 360/390 and 1920 normal list: pixel-identical. Plan/Calendar/Accounts at 1280/1920: pixel-identical.
Scripts: fixwork/*.py. Example data only.

---------------------------------------------------------------
# Rebuild 895e966e (index-v3-2.html md5 895e966ec81a13e16f4194eb45bcb865), supersedes dcf7d1d0. Staging only, not pushed.
Two separate changes on top of dcf7d1d0:

## 1. CSS (layout only) — TOD-D4c, appended to src-v3-2/v40.css
QA retest: the due checklist lower in the same "This check" card (#rail ul.ck > button.ckrow, text column .tx)
was still 78px at 1024 / 85px at 1280 (same as live). Same rule as the payday list: container query on
#rail .ck > li; rows <=330px wide put the amount (.am) under the name. CSS-only build was a414910c (intermediate, not handed off).
Phone 360/390: pixel-identical to V4.0 for sets A/B/C, light and dark (CSS-only build).

## 2. Wording (Finance Dude) — src-v3-2/v36.js line 268, pdPlanPace label on the "Extra to" row
pdPlanPace() returns mo = C.cur.payment (whole monthly payment incl. minimums), extraMo = payment - sum of
plan-debt minimums, per = extraMo * (months per check). So "per check" was already the EXTRA amount but "/mo" was the
TOTAL. Now both say extra and use the matching figure. Check: $1,749 x 26/12 = $3,790 = extraMo. No math change.
- before: Your Plan tab pace: about $1,749 per check ($4,208/mo).
- after:  Your Plan tab pace: about $1,749 extra per check ($3,790/mo extra).
Diff: fixwork/v36.js.diff. Every other visible string on Today/Plan/Calendar/Accounts (debts/bills/income/settings)
identical to V4.0 at 390 and 1280 for sets A/B/C (Plan count-up animation settles to identical).
Test note: tests-v3-2/test-v36.py F1k looks for '/mo)' and will need its expectation updated to '/mo extra)'.

Shots: shots/v2/{before,after3}-{A,B,C}-{light,dark}-{360..1920}.png (#payCard, Show all open), shots/v2/compare-*.png.
Measurements: fixwork/matrix-before_after2_after3.json.

## Tests on 895e966e (all suites pointed at staging; 0 test files reference /workspace/payoff-v40)
desktop 31/1, v3-2 142/2, tabbar 100/2, mobile-compat 158/13, phase2 152/0 = V4.0 baseline.
v36 102/10 vs 103/9: the one new fail is F1k (test still expects '/mo)'; the wording now ends '/mo extra)'). Expected, from change 2.
webkit 1/3 then 2/2 (baseline 3/1): same "conversion ''" fail on the 360-390 onboarding flow plus Page.tap timeouts; a V4.0 (1ce73de4)
run right after also crashed on a tap timeout, so this is a flaky WebKit environment, not the build.
sw.js: staged stage-v3-2/v3/sw.js unchanged, VERSION='payoff-v4-0' (needs a bump decision at push). Repo sw.js untouched.
