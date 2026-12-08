/* V4.0 layout and wording-restore only. No math, no engine/app/tax edits. */
(function () {
  'use strict';
  if (window.__v4layout) return;
  window.__v4layout = 1;

  function txt(el, s) { if (el) el.textContent = s; }
  function has(el, sel) { return el && el.querySelector(sel); }

  function debtFreeUnderHero() {
    /* Dead after V3.9/V4: nothing creates .v4-df-under anymore.
       Keep a one-shot remover so any stale node from older sessions is gone. */
    var card = document.getElementById('ringCard');
    if (!card) return;
    var existing = card.querySelector('.v4-df-under');
    if (existing) existing.remove();
  }

  function oneLineShortfall(raw) {
    var t = (raw || '').replace(/\s+/g, ' ').trim();
    var m = t.match(/(Partner’s pay,\s+[A-Z][a-z]{2}\s+\d{1,2})\s+will be\s+(\$[\d,.]+)\s+short/i);   /* V4.3.3: partner-only deposit */
    if (m) return m[1] + ' is ' + m[2] + ' short';
    m = t.match(/Your\s+([A-Z][a-z]{2}\s+\d{1,2})\s+check will be\s+(\$[\d,.]+)\s+short/i);
    if (m) return m[1] + ' check is ' + m[2] + ' short';
    m = t.match(/This check is\s+(\$[\d,.]+)\s+short/i);
    if (m) return 'This check is ' + m[1] + ' short';
    m = t.match(/Tight check:\s+(\$[\d,.]+)\s+short/i);
    if (m) return 'This check is ' + m[1] + ' short';
    m = t.match(/([A-Z][a-z]{2}\s+\d{1,2})\s+check will be\s+(\$[\d,.]+)\s+short/i);
    if (m) return m[1] + ' check is ' + m[2] + ' short';
    return '';
  }

  function shortfallUnderHero() {
    var card = document.getElementById('ringCard');
    if (!card) return;
    var hero = card.querySelector('#heroLeft, .hero-n');
    var existing = card.querySelector('.v4-short-under');
    var note = document.getElementById('pdAhead') || document.getElementById('pdTight');
    if (!hero || !note) {
      if (existing) existing.remove();
      return;
    }
    var bold = note.querySelector('b');
    var line = oneLineShortfall((bold && bold.textContent) || note.textContent || '');
    if (!line) {
      if (existing) existing.remove();
      return;
    }
    var el = existing;
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'pd-tight v4-short-under';
      el.addEventListener('click', function () {
        var t = document.getElementById('pdAhead') || document.getElementById('pdTight');
        if (!t) return;
        try { if (typeof showTab === 'function') showTab('today'); } catch (e) {}
        try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {
          t.scrollIntoView(true);
        }
      });
      hero.insertAdjacentElement('afterend', el);
    }
    el.textContent = line;
    el.setAttribute('aria-label', line + '. Show the full warning.');
  }

  function calendarKey() {
    var tab = document.getElementById('tab-cal');
    var card = document.getElementById('calCard');
    if (!tab || !card) return;
    var existing = tab.querySelector('.v4-cal-key');
    var payday = '';
    var chip = card.querySelector('.v39np');
    if (chip) payday = (chip.textContent || '').replace(/\s+/g, ' ').trim();
    if (!payday) {
      var all = card.innerText || '';
      var m = all.match(/Next payday[^\n]*/i);
      if (m) payday = m[0].replace(/\s+/g, ' ').trim();
    }
    /* Prefer the weekday+date from Today's payday heading when we only have "Nov 26". */
    var payHead = document.querySelector('#payCard h2, #payCard .hd .num, #rail h2, #rail .hd .num, #payCard .pdp-t, #rail .pdp-t');
    var headTxt = '';
    var pc = document.getElementById('payCard') || document.getElementById('rail');
    if (pc) {
      var hm = (pc.innerText || '').match(/Next payday\s+((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+[A-Z][a-z]{2},?\s+\d{1,2})/i);
      if (hm) headTxt = hm[1];
    }
    var pills = [];
    document.querySelectorAll('#payCard .v39paid, #rail .v39paid').forEach(function (el) {
      var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      var m = t.match(/^Set aside (\$[\d,]+(?:\.\d+)?) for (.+)$/i);
      if (m) pills.push('Set aside ' + m[1] + ' for ' + m[2].trim());
    });
    var sa = pills.join(' · ');
    if (!payday) {
      if (existing) existing.remove();
      card.classList.remove('v4-has-key');
      return;
    }
    var el = existing;
    if (!el) {
      el = document.createElement('div');
      el.className = 'card v4-cal-key';
      var header = tab.querySelector('header.sh');
      if (header && header.parentNode === tab) header.insertAdjacentElement('afterend', el);
      else tab.insertBefore(el, tab.firstChild);
    }
    var dateBit = payday.replace(/^Next payday\s*·?\s*/i, '');
    if (headTxt) dateBit = headTxt;
    el.innerHTML = '<div class="lab">Next payday</div><div class="num v4-cal-main"></div>' +
      (sa ? '<p class="note v4-cal-sa"></p>' : '');
    txt(el.querySelector('.v4-cal-main'), dateBit);
    if (sa) txt(el.querySelector('.v4-cal-sa'), sa + ' from this check');
    card.classList.add('v4-has-key');
  }

  function annotateDebts() {
    if (typeof data === 'undefined' || !data || !data.debts) return;
    data.debts.forEach(function (d) {
      if (!d || !d.id) return;
      var tile = document.querySelector('#debts .tile[data-open="' + d.id + '"], #debts button[data-open="' + d.id + '"]');
      if (!tile) return;
      var bal = tile.querySelector('.t-bal');
      if (!bal) return;
      /* Credit-use % beside the balance (cards with a limit only). Display only. */
      var useEl = bal.querySelector('.v4-use');
      if (d.kind === 'card' && d.limit && d.balance != null) {
        var pct = Math.round((Number(d.balance) / Number(d.limit)) * 100);
        if (!isFinite(pct)) {
          if (useEl) useEl.remove();
        } else {
          if (!useEl) {
            useEl = document.createElement('span');
            useEl.className = 'muted small v4-use';
            bal.appendChild(useEl);
          }
          useEl.textContent = pct + '% of limit';
        }
      } else if (useEl) useEl.remove();
      /* Promo end date on the card row. */
      var pr = bal.querySelector('.v4-promo');
      var end = d.promoEnd || d.promo || '';
      if (end) {
        var label = String(end);
        try {
          var dt = (typeof parseISO === 'function') ? parseISO(String(end).slice(0, 10)) : null;
          var when = '';
          if (dt && typeof dMY === 'function') when = dMY(dt);
          else if (dt && typeof dMYs === 'function') when = dMYs(dt);
          else if (dt && typeof dShort === 'function') when = dShort(dt);
          else if (/^\d{4}-\d{2}-\d{2}/.test(String(end))) when = String(end).slice(0, 10);
          var rate = (d.apr === 0 || d.apr === '0') ? '0%' : '';
          if (when) label = rate ? (rate + ' ends ' + when) : ('Promo ends ' + when);
        } catch (e) {}
        if (!pr) {
          pr = document.createElement('span');
          pr.className = 'muted small v4-promo';
          bal.appendChild(pr);
        }
        pr.textContent = label;
      } else if (pr) pr.remove();
      /* V411-01: the paid-off mini bar is rendered on the tile in ui2.js (v41PaidBar). Do not rebuild it here. */
      var subs = tile.querySelectorAll(':scope > .t-sub');
      /* V41-16: a debt due within 0 to 3 days says so in words (amber), on top of "due the 12th" */
      var oldDue = tile.querySelector('.v41-due'); if (oldDue) oldDue.remove();
      var soon = (!d.balance || d.balance > 0.005) ? v41DebtSoon(d) : null;
      if (soon && subs.length) subs[0].insertAdjacentHTML('beforeend', ' <span class="v41-due">' + v41Pill(soon.st, soon.word) + (soon.date ? ' ' + esc(dWk(soon.date)) : '') + '</span>');
    });
  }


  function billsKeyAndLines() {
    var host = document.getElementById('billMonths');
    if (!host) return;
    if (!host.querySelector('.v4-bills-key')) {
      var text = host.innerText || '';
      var tot = text.match(/Total\s+(\$[\d,]+(?:\.\d+)?)/i);
      var left = text.match(/Left this month\s+(\$[\d,]+(?:\.\d+)?)/i);
      var month = text.match(/((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/);
      if (tot || left) {
        var key = document.createElement('div');
        key.className = 'v4-bills-key';
        var amt = (left && left[1]) ? left[1] : (tot ? tot[1] : '');
        var lab = left ? 'Left to pay this month' : 'Bills this month';
        if (month) lab += ' · ' + month[1];
        key.innerHTML = '<div class="lab"></div><div class="hero-n num"></div>';
        key.querySelector('.lab').textContent = lab;
        key.querySelector('.hero-n').textContent = amt;
        var h = host.querySelector('h2, .hd, .lbl');
        if (h) h.insertAdjacentElement('afterend', key);
        else host.insertBefore(key, host.firstChild);
      }
    }
    /* Amount sits on the same line as the due day. */
    host.querySelectorAll('.mb-row .ci-b').forEach(function (btn) {
      var small = btn.querySelector('.ci-t .small');
      var amt = btn.querySelector(':scope > .ci-a, .ci-t > .ci-a');
      if (!amt) amt = btn.querySelector('.ci-a');
      if (small && amt && amt.parentElement !== small) small.appendChild(amt);
    });
  }

  function setupBarTop() {
    var top = Infinity;
    var lb = document.getElementById('liveBar');
    var foot = document.querySelector('.onb-foot');
    if (lb && !lb.hidden) {
      var r = lb.getBoundingClientRect();
      if (r.height) top = Math.min(top, r.top);
    }
    if (foot) {
      var fr = foot.getBoundingClientRect();
      if (fr.height) top = Math.min(top, fr.top);
    }
    return isFinite(top) ? top : 0;
  }

  function inOnboarding() {
    /* Bill editor reuses #obBody / #bRows / .chip-btn inside #sheet.
       Setup-only scroll must not run there: scrolling the tall .brow
       mid-click (focusin) moves the frequency chip so mouseup misses
       it and Save never sees a frequency. */
    var onb = document.getElementById('onb');
    return !!(onb && onb.open);
  }

  function clearSetupBar() {
    if (!inOnboarding()) return;
    var body = document.getElementById('obBody');
    if (!body) return;
    var barTop = setupBarTop();
    if (!barTop) return;
    /* SUP-3: first typical-bill row (Rent or mortgage / $1,300) fully above the bar. */
    var first = body.querySelector('#v392TypL .v392line, #v392y-0, #bRows li, .v392lines > li');
    if (first) {
      var row = first.closest ? (first.closest('.v392line, li') || first) : first;
      var br = row.getBoundingClientRect();
      if (br.bottom > barTop - 12) body.scrollTop += (br.bottom - barTop + 20);
    }
    /* SUP-5: last review hint fully above "Looks right, start." */
    var hints = body.querySelectorAll('p, .note, .rvhint, .small, li, div');
    var last = null;
    for (var i = 0; i < hints.length; i++) {
      var t = (hints[i].textContent || '');
      if (/change any of this later from the Accounts tab|Quick start fills your bills/i.test(t)) {
        last = hints[i];
      }
    }
    if (last) {
      var lr = last.getBoundingClientRect();
      if (lr.bottom > barTop - 12) body.scrollTop += (lr.bottom - barTop + 20);
    }
  }


  function bindSetupWatch() {
    if (window.__v4setupWatch) return;
    window.__v4setupWatch = 1;
    var run = function () { try { clearSetupBar(); } catch (e) {} };
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest && e.target.closest('[data-chip="tbq"], [data-chip="v392dq"], #obNext, .chip-btn');
      if (!t) return;
      setTimeout(run, 0);
      setTimeout(run, 200);
      setTimeout(run, 450);
    }, true);
    var root = document.getElementById('onb') || document.body;
    if (root && window.MutationObserver) {
      var mo = new MutationObserver(function () { setTimeout(run, 0); });
      mo.observe(root, { childList: true, subtree: true });
    }
  }

  function bindSetupFocus() {
    if (window.__v4setupFocus) return;
    window.__v4setupFocus = 1;
    document.addEventListener('focusin', function (e) {
      if (!inOnboarding()) return;
      var body = document.getElementById('obBody');
      if (!body || !body.contains(e.target)) return;
      var barTop = setupBarTop();
      if (!barTop) return;
      var row = e.target.closest ? (e.target.closest('.v392line, li, p, .f, .row') || e.target) : e.target;
      var r = row.getBoundingClientRect();
      if (r.bottom > barTop - 12) body.scrollTop += (r.bottom - barTop + 20);
      r = row.getBoundingClientRect();
      var top = body.getBoundingClientRect().top + 8;
      if (r.top < top) body.scrollTop -= (top - r.top);
    }, true);
  }



  function splitPaydayLeftover() {
    /* TOD-1: leftover total gets its own line, still the same words and numbers. */
    var el = document.getElementById('v39Hero');
    if (!el || el.querySelector('.v4-hero-left')) return;
    var html = el.innerHTML;
    var m = html.match(/^(Debt-free <b>[^<]+<\/b>)\s*·\s*(<b>[^<]+<\/b> left)\s*·\s*([\s\S]+)$/i);
    if (!m) return;
    el.innerHTML = '<span class="v4-hero-left">' + m[2] + '</span>' +
      '<span class="v4-hero-df">' + m[1] + '</span>' +
      '<span class="v4-hero-rest">' + m[3] + '</span>';
  }

  function sheetScrollPort() {
    var sheet = document.getElementById('sheet');
    if (!sheet || !sheet.open) return null;
    var form = document.getElementById('eForm');
    if (form && form.scrollHeight > form.clientHeight + 1) return form;
    return sheet;
  }

  function resetSheetToTop() {
    /* SH-1 open: Name (required) and Balance must be visible, scrolled to top. */
    var port = sheetScrollPort();
    if (port) port.scrollTop = 0;
  }
  function clearSheetBar() {
    /* When a lower field is focused, keep it above the docked footer.
       Do not run this on open — that hid the Name / Balance labels. */
    var port = sheetScrollPort();
    var sheet = document.getElementById('sheet');
    if (!port || !sheet) return;
    var btns = sheet.querySelector('.btns');
    var hint = Array.prototype.find.call(sheet.querySelectorAll('p, .hint, .small, .muted, label, div'), function (el) {
      return /day of the month it/i.test(el.textContent || '') && el.children.length < 3;
    });
    if (!hint || !btns) return;
    var margin = 12;
    var hr = hint.getBoundingClientRect();
    var pr = port.getBoundingClientRect();
    var br = btns.getBoundingClientRect();
    var limit = Math.min(pr.bottom, br.top) - margin;
    if (hr.bottom > limit) port.scrollTop += (hr.bottom - limit);
  }

  function bindSheetFocus() {
    if (window.__v4sheetFocus) return;
    window.__v4sheetFocus = 1;
    document.addEventListener('focusin', function (e) {
      var port = sheetScrollPort();
      var sheet = document.getElementById('sheet');
      if (!port || !sheet || !sheet.contains(e.target)) return;
      var t = e.target;
      var btns = sheet.querySelector('.btns');
      var pr = port.getBoundingClientRect();
      var limitTop = pr.top + 8;
      var limitBot = (btns ? Math.min(pr.bottom, btns.getBoundingClientRect().top) : pr.bottom) - 12;
      var r = t.getBoundingClientRect();
      if (r.top < limitTop) port.scrollTop -= (limitTop - r.top);
      r = t.getBoundingClientRect();
      if (r.bottom > limitBot) port.scrollTop += (r.bottom - limitBot);
    }, true);
  }

  function planUtilJump() {
    var util = document.getElementById('planUtil');
    if (!util) return;
    var existing = util.querySelector('.v4-plan-cards-jump');
    if (existing) return;
    var a = document.createElement('button');
    a.type = 'button';
    a.className = 'lnk v4-plan-cards-jump';
    a.textContent = 'See your cards';
    a.addEventListener('click', function () {
      try { if (typeof showTab === 'function') showTab('money'); } catch (e) {}
      var jump = document.querySelector('.accjump [data-jump="h-debts"]');
      if (jump) jump.click();
      var target = document.getElementById('h-debts') || document.getElementById('debts');
      if (target && target.scrollIntoView) {
        try { target.scrollIntoView({ block: 'start' }); } catch (e) { target.scrollIntoView(true); }
      }
    });
    var cards = document.getElementById('planUtilCards');
    if (cards) cards.insertAdjacentElement('beforebegin', a);
    else {
      var tog = util.querySelector('.crtog');
      if (tog) tog.insertAdjacentElement('beforebegin', a);
      else util.appendChild(a);
    }
  }


  function balanceSidebarLabel() {
    var el = document.querySelector('.side-sum .l-long');
    if (!el) return;
    var t = (el.textContent || '').replace(/\s+/g, ' ').replace(/\u00a0/g, ' ').trim();
    var parts = t.split(' ');
    if (parts.length < 2) return;
    /* Keep the last two words together so "loans" does not sit alone. */
    el.textContent = parts.slice(0, -2).join(' ') + ' ' + parts.slice(-2).join('\u00a0');
  }

  function enhance() {
    /* Removed dead post-render stubs (V4.2): relabelLeft, freeToSpendReason,
       hideSettingsPeek, trimDupAmount — all no-ops after V4.1.1 generate-once. */
    try { debtFreeUnderHero(); } catch (e) {}
    try { shortfallUnderHero(); } catch (e) {}
    try { planUtilJump(); } catch (e) {}
    try { balanceSidebarLabel(); } catch (e) {}
    try { calendarKey(); } catch (e) {}
    try { annotateDebts(); } catch (e) {}
    try { billsKeyAndLines(); } catch (e) {}
    try { splitPaydayLeftover(); } catch (e) {}
    try { bindSetupFocus(); } catch (e) {}
    try { bindSetupWatch(); } catch (e) {}
    try { clearSetupBar(); } catch (e) {}
    try { bindSheetFocus(); } catch (e) {}
  }

  function hook() {
    if (window.__v4hooked) return;
    var names = ['renderAll', 'renderTab', 'renderPayCard', 'renderRing', 'renderDebts', 'renderCal', 'deskSync', 'openDebt', 'openSheet', 'renderStep', 'renderOnb', 'pdHtml', 'v39TodayCard'];
    names.forEach(function (n) {
      var orig = window[n];
      if (typeof orig !== 'function') return;
      window[n] = function () {
        var r = orig.apply(this, arguments);
        try { enhance(); } catch (e) {}
        if (n === 'openDebt' || n === 'openSheet') {
          setTimeout(function () { try { resetSheetToTop(); } catch (e) {} }, 0);
          setTimeout(function () { try { resetSheetToTop(); } catch (e) {} }, 200);
        }
        if (n === 'renderStep' || n === 'renderOnb') {
          setTimeout(function () { try { clearSetupBar(); } catch (e) {} }, 0);
          setTimeout(function () { try { clearSetupBar(); } catch (e) {} }, 200);
        }
        return r;
      };
    });
    window.__v4hooked = 1;
  }

  hook();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { hook(); enhance(); });
  } else {
    enhance();
  }
  /* One late pass after the first compute/render at the bottom of the page script. */
  setTimeout(function () { hook(); enhance(); }, 0);
  setTimeout(enhance, 250);
})();
