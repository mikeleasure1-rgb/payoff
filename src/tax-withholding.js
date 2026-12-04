/* tax-withholding.js — Payoff paycheck withholding estimator (2026 tax year)
 * Pure, dependency-free, no network. Works in browsers (window.estimateWithholding)
 * and node (module.exports). Estimates only; a real W-4 / payroll system can differ.
 *
 * Sources (all fetched 2026-11-17):
 *  - IRS Pub 15-T (2026), Worksheet 1A (p.10) + 2026 Percentage Method Tables (p.12)
 *  - IRS Pub 15 (2026), pp.2, 29-30: SS 6.2% / wage base $184,500, Medicare 1.45%, +0.9% over $200,000
 *  - Virginia Tax, Employer Withholding Instructions (Rev. 10/26), p.21 formula
 * See TAX-WITHHOLDING-SPEC.md.
 */
(function (root) {
  'use strict';

  // ---- Pub 15-T (2026) p.12 — rows are [A "at least" (also col E), C "tentative amount", D rate].
  // Row applies while adjusted annual wage >= A and < next row's A. Last row has no upper bound.
  var FED = {
    standard: {          // Step 2 box NOT checked
      MFJ: [[0, 0, 0], [19300, 0, 0.1], [44100, 2480, 0.12], [120100, 11600, 0.22], [230700, 35932, 0.24], [422850, 82048, 0.32], [531750, 116896, 0.35], [788000, 206583.5, 0.37]],
      SINGLE: [[0, 0, 0], [7500, 0, 0.1], [19900, 1240, 0.12], [57900, 5800, 0.22], [113200, 17966, 0.24], [209275, 41024, 0.32], [263725, 58448, 0.35], [648100, 192979.25, 0.37]],
      HOH: [[0, 0, 0], [15550, 0, 0.1], [33250, 1770, 0.12], [83000, 7740, 0.22], [121250, 16155, 0.24], [217300, 39207, 0.32], [271750, 56631, 0.35], [656150, 191171, 0.37]]
    },
    step2: {             // Step 2 box checked
      MFJ: [[0, 0, 0], [16100, 0, 0.1], [28500, 1240, 0.12], [66500, 5800, 0.22], [121800, 17966, 0.24], [217875, 41024, 0.32], [272325, 58448, 0.35], [400450, 103291.75, 0.37]],
      SINGLE: [[0, 0, 0], [8050, 0, 0.1], [14250, 620, 0.12], [33250, 2900, 0.22], [60900, 8983, 0.24], [108938, 20512, 0.32], [136163, 29224, 0.35], [328350, 96489.63, 0.37]],
      HOH: [[0, 0, 0], [12075, 0, 0.1], [20925, 885, 0.12], [45800, 3870, 0.22], [64925, 8077.5, 0.24], [112950, 19603.5, 0.32], [140175, 28315.5, 0.35], [332375, 95585.5, 0.37]]
    }
  };
  var STEP1G = { MFJ: 12900, SINGLE: 8600, HOH: 8600 };   // Worksheet 1A line 1g (0 if Step 2 checked)

  // ---- FICA 2026 (Pub 15 (2026))
  var SS_RATE = 0.062, SS_WAGE_BASE = 184500, MED_RATE = 0.0145, ADDL_MED_RATE = 0.009, ADDL_MED_THRESHOLD = 200000;

  // ---- Virginia withholding formula (VA Employer Withholding Instructions, Rev. 10/26, p.21)
  var VA_STD_DED = 8750, VA_EXEMPTION = 930;
  var VA_BRACKETS = [[0, 0, 0.02], [3000, 60, 0.03], [5000, 120, 0.05], [17000, 720, 0.0575]]; // [over, base tax, rate on excess]

  var STATUSES = { SINGLE: 'SINGLE', MFJ: 'MFJ', HOH: 'HOH' };
  var PERIODS = { 52: 1, 26: 2, 24: 52 / 24, 12: 52 / 12 };  // weeks per pay period
  var DEFAULT_OTHER_STATE_PCT = 4; // labeled estimate in the UI; user-editable

  function cents(x) { return Math.round(x * 100 + 1e-9) / 100; }
  function tableTax(rows, annual) {
    var r = rows[0];
    for (var i = 0; i < rows.length; i++) { if (annual >= rows[i][0]) r = rows[i]; }
    return r[1] + (annual - r[0]) * r[2];
  }

  // Gross pay for the period. With otOver40, hours beyond 40 x (weeks in the period) are paid at 1.5x.
  function grossPay(hourly, hours, periodsPerYear, otOver40) {
    if (!otOver40) return hourly * hours;
    var cap = 40 * PERIODS[periodsPerYear];
    var straight = Math.min(hours, cap), ot = Math.max(0, hours - cap);
    return hourly * straight + hourly * 1.5 * ot;
  }

  function federalPerPeriod(gross, P, status, step2) {
    var annual = gross * P;                                            // 1c
    var adjusted = Math.max(0, annual - (step2 ? 0 : STEP1G[status])); // 1g, 1i (no Step 4 entries)
    var rows = step2 ? FED.step2[status] : FED.standard[status];
    return tableTax(rows, adjusted) / P;                               // 2h (no credits, no extra)
  }

  function virginiaPerPeriod(gross, P, status, step2) {
    var e1 = (status === 'MFJ' && !step2) ? 2 : 1;   // self (+ spouse when MFJ and spouse isn't claiming their own)
    var t = Math.max(0, gross * P - (VA_STD_DED + e1 * VA_EXEMPTION));
    return tableTax(VA_BRACKETS, t) / P;
  }

  /**
   * @param {Object} o
   * @param {number} o.hourly           hourly pay rate ($)
   * @param {number} o.hoursPerPeriod   hours worked per pay period
   * @param {number} o.periodsPerYear   52 weekly | 26 biweekly | 24 semimonthly | 12 monthly
   * @param {string} o.filingStatus     'SINGLE' (Single or MFS) | 'MFJ' | 'HOH'
   * @param {boolean} [o.step2]         W-4 Step 2 box checked (two jobs / spouse works)
   * @param {string} o.state            'VA' (exact formula) | 'OTHER' (flat estimate)
   * @param {number} [o.otherStatePct]  flat state % of gross when state === 'OTHER' (default 4)
   * @param {boolean} [o.otOver40]      pay hours over 40/week at 1.5x
   * @param {number} [o.ytdGross]       gross paid earlier this year (for SS wage base / Addl Medicare); default 0
   * @returns {{gross,federal,ss,medicare,state,total,pct,net}} dollars per pay period; pct = total / gross x 100, 1 decimal
   */
  function estimateWithholding(o) {
    var P = o.periodsPerYear, status = o.filingStatus || 'SINGLE', step2 = !!o.step2, st = o.state || 'VA';
    var ytd = o.ytdGross > 0 ? o.ytdGross : 0;
    if (!PERIODS[P]) throw new Error('periodsPerYear must be 52, 26, 24 or 12');
    if (!STATUSES[status]) throw new Error('filingStatus must be SINGLE, MFJ or HOH');
    if (!(o.hourly >= 0) || !(o.hoursPerPeriod >= 0)) throw new Error('hourly and hoursPerPeriod must be >= 0');
    var gross = grossPay(o.hourly, o.hoursPerPeriod, P, !!o.otOver40);
    if (gross <= 0) return { gross: 0, federal: 0, ss: 0, medicare: 0, state: 0, total: 0, pct: 0, net: 0 };

    var federal = federalPerPeriod(gross, P, status, step2);
    var ssWages = Math.max(0, Math.min(gross, SS_WAGE_BASE - ytd));
    var ss = ssWages * SS_RATE;
    var overAddl = Math.max(0, Math.min(gross, ytd + gross - ADDL_MED_THRESHOLD));
    var medicare = gross * MED_RATE + overAddl * ADDL_MED_RATE;
    var state;
    if (st === 'VA') state = virginiaPerPeriod(gross, P, status, step2);
    else if (st === 'OTHER') {
      var pct = (o.otherStatePct === undefined || o.otherStatePct === null) ? DEFAULT_OTHER_STATE_PCT : o.otherStatePct;
      if (!(pct >= 0)) throw new Error('otherStatePct must be >= 0');
      state = gross * pct / 100;
    } else throw new Error("state must be 'VA' or 'OTHER'");

    var f = cents(federal), s = cents(ss), m = cents(medicare), x = cents(state);
    var total = cents(f + s + m + x), g = cents(gross);
    return { gross: g, federal: f, ss: s, medicare: m, state: x, total: total,
             pct: Math.round(total / g * 1000) / 10, net: cents(g - total) };
  }

  var api = { estimateWithholding: estimateWithholding, DEFAULT_OTHER_STATE_PCT: DEFAULT_OTHER_STATE_PCT,
              _tables: { FED: FED, STEP1G: STEP1G, VA_BRACKETS: VA_BRACKETS, SS_WAGE_BASE: SS_WAGE_BASE } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PayoffTax = api, root.estimateWithholding = estimateWithholding;
})(typeof window !== 'undefined' ? window : this);
