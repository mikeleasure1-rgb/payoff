# V4.3.1: fixes for the 9 QA blockers (+1 judgment call) from the V4.3 report

Written Dec 2, 2026. Mike (Payoff App Team room): "Site factory, fix this!" Source: V4.3 (build 017d808f). Cache name and in-page tag: payoff-v4-3-1.

## Must not change
- engine.js 31bc1a85fa01e22e3ba0390687174d15, app.js ba750b095ddfdcb7e4c93fb84dae5730, tax-withholding.js c0b739a8faef07d8eeeaad45f6433ea4: byte-identical. Display and label code only.
- sampleData / loadSample / pdPlanPace unchanged. Save format, example data only, no new libraries, no network calls.

## Fixes (see FIXES-v4-3-1.txt for what QA should see)
- B1 status.js v431Pct (new, shared), v41PaidOff, ui1.js ringPct, v32.js ringInfo (loans), cal32.js pctPaid: floor, capped at 99 unless the balance is 0.
- B2 ui1.js cmpRow: Your pace row reads the plan's real months (sc.months) like the headline.
- B3 v39.js v39DeltaHtml: debt-free month from C.df.date and debtFree(makeCtx(...)) like ui_win.js; truthful same/sooner/later.
- B4 v36.js pdBuild: Before then uses calItems debt rows like Calendar.
- B5 v39.js renderInsight wrapper + v431ListedExtra: names the check the listed extra belongs to.
- B6 v40.css: .ckrow stacks the amount under the name in rows narrower than 360px.
- B7 v3.js v3Receipt, estItems, thisMonthHtml; ui2.js: a blank or Not sure due day reads "due day not set" (stored as the 1st with the guess flag, as before).
- B8 v39.js: "short on the <date> check" when a later check is the short one.
- B9 v40.css: phone Today order is paycheck card first, ring card second.
- B10 ui1.js checklist/itemSub: overdue payment shows Past due with its real due day (label only).
- X1 v36.js: pdXNote ids are unique per extra row.
