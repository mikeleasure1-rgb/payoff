#!/usr/bin/env node
/**
 * V4.3 smoke harness (no external npm deps).
 * Static checks + Chrome headless CDP runtime checks.
 *
 * Usage: node tools/smoke.mjs [outdir]
 * Default outdir: ./out
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { createHash } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'out'));
const INDEX = path.join(OUT, 'index.html');
const BUILD_TAG = 'payoff-v4-3';

function fail(msg) {
  console.error('SMOKE FAIL:', msg);
  process.exit(1);
}
function ok(msg) { console.log('OK:', msg); }

async function freePort() {
  return await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

function contentType(p) {
  if (p.endsWith('.html')) return 'text/html; charset=utf-8';
  if (p.endsWith('.js')) return 'application/javascript';
  if (p.endsWith('.webmanifest')) return 'application/manifest+json';
  if (p.endsWith('.png')) return 'image/png';
  return 'application/octet-stream';
}

function startServer(port) {
  const server = http.createServer((req, res) => {
    let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    if (urlPath === '/') urlPath = '/index.html';
    const file = path.normalize(path.join(OUT, urlPath));
    if (!file.startsWith(OUT)) { res.writeHead(403); res.end('forbidden'); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('missing'); return; }
      res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

async function waitJson(url, tries = 50) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 100));
  }
  fail('Chrome DevTools endpoint never came up: ' + url);
}

function openCdp(wsUrl) {
  const WS = globalThis.WebSocket;
  if (!WS) fail('No global WebSocket in this Node runtime');
  return new Promise((resolve, reject) => {
    const ws = new WS(wsUrl);
    let id = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.addEventListener('open', () => {
      const api = {
        on(method, fn) {
          if (!listeners.has(method)) listeners.set(method, []);
          listeners.get(method).push(fn);
        },
        send(method, params = {}, sessionId) {
          const mid = ++id;
          const msg = { id: mid, method, params };
          if (sessionId) msg.sessionId = sessionId;
          return new Promise((res, rej) => {
            pending.set(mid, { res, rej });
            ws.send(JSON.stringify(msg));
          });
        },
        close() { try { ws.close(); } catch (_) {} }
      };
      resolve(api);
    });
    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString()); } catch (_) { return; }
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
        return;
      }
      if (msg.method && listeners.has(msg.method)) {
        listeners.get(msg.method).forEach((fn) => fn(msg.params || {}, msg.sessionId));
      }
    });
    ws.addEventListener('error', (e) => reject(e.error || e));
  });
}

async function main() {
  if (!fs.existsSync(INDEX)) fail('missing assembled page: ' + INDEX);

  const html = fs.readFileSync(INDEX, 'utf8');
  if (!new RegExp(`name="payoff-build" content="${BUILD_TAG}"`).test(html)) {
    fail('page tag not ' + BUILD_TAG);
  }
  ok('page meta payoff-build=' + BUILD_TAG);

  const sw = fs.readFileSync(path.join(OUT, 'sw.js'), 'utf8');
  if (!new RegExp(`^var VERSION='${BUILD_TAG}';`, 'm').test(sw)) {
    fail('sw.js VERSION not ' + BUILD_TAG);
  }
  ok('sw.js VERSION=' + BUILD_TAG);

  if (!/pd-match/.test(html)) fail('assembled page has no pd-match');
  ok('pd-match present in assembled page');
  if (/_pdRows38/.test(html)) fail('assembled page still contains _pdRows38');
  ok('no _pdRows38 in assembled page');
  if (!/function v39EmitToday/.test(html)) fail('v39EmitToday missing — generate-once Today fold not assembled');
  ok('v39EmitToday present (Today generate-once)');
  if (!/function pdRowSpecs/.test(html)) fail('pdRowSpecs missing');
  ok('pdRowSpecs present');
  if (!/v39coach/.test(html)) fail('v39coach styles/markup missing from assemble');
  ok('v39coach present');
  if (/box\.innerHTML=h;var sec=box\.firstElementChild/.test(html) && /function v39TodayCard\(P,h\)\{[\s\S]*box\.innerHTML=h/.test(html)) {
    fail('legacy v39TodayCard DOM parse/patch body still present');
  }
  ok('no legacy v39TodayCard DOM parse body');
  if (/data-look-pick="a"/.test(html)) fail('Look A picker still present');
  if (!/data-look-pick="b"/.test(html) || !/data-look-pick="c"/.test(html)) fail('Look B/C pickers missing');
  ok('Look B+C only in markup');
  // v37 Share/QR left alone — still present, not deleted
  if (!/shNeedLink|shRefreshLink|shQrBtn/.test(html)) fail('v37 Share/QR symbols unexpectedly missing');
  ok('v37 Share/QR symbols still present (untouched)');

  const m = html.match(/<script>\s*"use strict";([\s\S]*?)<\/script>\s*<\/body>/);
  if (!m) fail('could not extract assembled script');
  const tmpJs = path.join(OUT, '.smoke-script.js');
  fs.writeFileSync(tmpJs, '"use strict";' + m[1]);
  const check = spawn('node', ['--check', tmpJs], { stdio: ['ignore', 'pipe', 'pipe'] });
  const checkCode = await new Promise((resolve) => check.on('close', resolve));
  fs.unlinkSync(tmpJs);
  if (checkCode !== 0) fail('node --check failed on assembled script');
  ok('node --check assembled script');

  const math = fs.readFileSync(path.join(ROOT, 'src/MATH-FILES.txt'), 'utf8');
  for (const line of math.split(/\n/)) {
    const mm = line.match(/^([a-f0-9]{32})\s+(\S+)/);
    if (!mm) continue;
    const got = createHash('md5').update(fs.readFileSync(path.join(ROOT, 'src', mm[2]))).digest('hex');
    if (got !== mm[1]) fail('math pin mismatch for ' + mm[2] + ': ' + got);
  }
  ok('math md5 pins unchanged');

  const port = await freePort();
  const dbgPort = await freePort();
  const server = await startServer(port);
  const chromePath = process.env.CHROME_PATH || 'google-chrome';
  const userData = fs.mkdtempSync('/tmp/payoff-smoke-');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${dbgPort}`,
    `--user-data-dir=${userData}`,
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let chromeErr = '';
  chrome.stderr.on('data', (d) => { chromeErr += d.toString(); });

  try {
    const version = await waitJson(`http://127.0.0.1:${dbgPort}/json/version`);
    const cdp = await openCdp(version.webSocketDebuggerUrl);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const S = (method, params) => cdp.send(method, params, sessionId);

    await S('Runtime.enable');
    await S('Page.enable');

    const loaded = new Promise((resolve) => {
      cdp.on('Page.loadEventFired', (_p, sid) => {
        if (!sid || sid === sessionId) resolve();
      });
    });
    await S('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
    await Promise.race([
      loaded,
      new Promise((r) => setTimeout(r, 5000))
    ]);
    await new Promise((r) => setTimeout(r, 500));

    const eval1 = await S('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(() => {
        const errors = [];
        window.addEventListener('error', e => errors.push(String(e.message || e.error || e)));
        window.addEventListener('unhandledrejection', e => errors.push(String(e.reason || e)));
        try {
          if (typeof loadSample !== 'function') throw new Error('loadSample missing');
          loadSample();
        } catch (e) { errors.push('loadSample: ' + (e && e.message ? e.message : e)); }
        return new Promise(resolve => setTimeout(() => {
          const look = document.documentElement.getAttribute('data-look');
          const themeBtns = [...document.querySelectorAll('[data-look-pick]')].map(b => b.getAttribute('data-look-pick'));
          const payCard = document.getElementById('payCard') || document.getElementById('rail');
          const text = (payCard && (payCard.innerText || payCard.textContent)) || '';
          const hasPayday = /paycheck|check|payday|Free to spend|Extra to|Set aside|Matches the Plan/i.test(text)
            || !!document.querySelector('#pdList, #v39Hero, .pdp-hd, #payCard');
          const pdMatch = !!document.querySelector('.pd-match, #pdMatch');
          const build = (document.querySelector('meta[name="payoff-build"]') || {}).content || '';
          const coach = document.getElementById('v39Coach');
          const coachText = (coach && (coach.innerText || coach.textContent) || '').replace(/\\s+/g, ' ').trim();
          const splitBtn = document.querySelector('.pdp-set');
          const splitLabel = splitBtn ? (splitBtn.textContent || '').trim() : '';
          const title = document.getElementById('pdH');
          const titleText = title ? (title.textContent || '').trim() : '';
          const hero = document.getElementById('v39Hero');
          const heroText = (hero && (hero.innerText || hero.textContent) || '').replace(/\\s+/g, ' ').trim();
          const prog = document.getElementById('v39Prog');
          const pin = document.getElementById('v39Pin');
          const freeSub = document.querySelector('#pdFree .pd-fs');
          const freeSubText = freeSub ? (freeSub.textContent || '').trim() : '';
          const amt = document.getElementById('pdAmt');
          const amtText = amt ? (amt.textContent || '').trim() : '';
          const pdpTop = document.querySelector('.pdp-top');
          let pdpTopDisplay = '';
          if (pdpTop) pdpTopDisplay = getComputedStyle(pdpTop).display;
          const list = document.getElementById('pdList');
          const paidChips = list ? list.querySelectorAll('.v39paid').length : 0;
          const hiddenRows = list ? list.querySelectorAll('li[data-v39x][hidden]').length : 0;
          const visibleRows = list ? [...list.children].filter(li => !li.hidden).length : 0;
          const more = document.getElementById('v39More');
          let moreExpanded = null;
          if (more) {
            more.click();
            moreExpanded = more.getAttribute('aria-expanded');
          }
          const afterMoreHidden = list ? list.querySelectorAll('li[data-v39x][hidden]').length : 0;
          const wholeDet = document.getElementById('v39WholeDet');
          const payDet = document.getElementById('payDet');
          const payDetSum = payDet && payDet.querySelector('summary');
          const payDetSumText = payDetSum ? (payDetSum.textContent || '').trim() : '';
          const dueH = [...(payCard ? payCard.querySelectorAll('h2') : [])].map(el => (el.textContent || '').trim());
          const nextBtn = document.getElementById('pdNext');
          const nextBeforePin = !!(nextBtn && pin && (nextBtn.compareDocumentPosition(pin) & Node.DOCUMENT_POSITION_FOLLOWING));
          const section = document.getElementById('pdPlan');
          let orderOk = false;
          if (section && amt && coach && list) {
            const kids = [...section.querySelectorAll('#pdAmt, #v39Coach, #pdList, #pdNext, #v39Pin, #v39Win, #v39Hero')];
            const ids = kids.map(el => el.id);
            const iAmt = ids.indexOf('pdAmt');
            const iCoach = ids.indexOf('v39Coach');
            const iList = ids.indexOf('pdList');
            orderOk = iAmt >= 0 && iCoach > iAmt && iList > iCoach;
          }
          let lookAfter = look;
          try {
            const pickC = document.querySelector('[data-look-pick="c"]');
            const pickB = document.querySelector('[data-look-pick="b"]');
            if (pickC) pickC.click();
            lookAfter = document.documentElement.getAttribute('data-look');
            if (pickB) pickB.click();
          } catch (e) { errors.push('theme toggle: ' + e.message); }
          const lookFinal = document.documentElement.getAttribute('data-look');
          const zeroAmt = [...document.querySelectorAll('.pdr-v, .pd-fv, .num')].some(el => {
            const t = (el.textContent || '').trim();
            return t === '$0' || t === '$0.00';
          });
          resolve({
            errors, look, lookAfter, lookFinal, themeBtns, hasPayday, pdMatch, build,
            coachText, splitLabel, titleText, heroText, freeSubText, amtText, pdpTopDisplay,
            hasHero: !!hero, hasProg: !!prog, hasPin: !!pin, hasWholeDet: !!wholeDet,
            payDetSumText, dueH, nextBeforePin, orderOk,
            paidChips, hiddenRows, visibleRows, moreExpanded, afterMoreHidden, zeroAmt,
            sampleTextSnippet: text.replace(/\\s+/g, ' ').slice(0, 240)
          });
        }, 900));
      })()`
    });

    if (eval1.exceptionDetails) fail('Chrome evaluate exception: ' + JSON.stringify(eval1.exceptionDetails));
    const result = eval1.result && eval1.result.value;
    if (!result) fail('no runtime result from Chrome');
    if (result.errors && result.errors.length) fail('page errors: ' + result.errors.join(' | '));
    ok('no throw on example-data render');
    if (result.build !== BUILD_TAG) fail('runtime build meta = ' + result.build);
    ok('runtime payoff-build=' + BUILD_TAG);
    if (!result.hasPayday) fail('Today paycheck UI not detected. Snippet: ' + result.sampleTextSnippet);
    ok('Today paycheck DOM/text present');
    if (!result.hasHero) fail('v39Hero missing after generate-once');
    ok('v39Hero present');
    if (!/left on cards/i.test(result.heroText || '')) fail('v39Hero should be quiet standings, got: ' + result.heroText);
    ok('v39Hero quiet standings: ' + (result.heroText || '').slice(0, 60));
    if (!result.hasProg) fail('v39Prog missing');
    ok('v39Prog present');
    if (!result.hasPin) fail('v39Pin missing');
    ok('v39Pin present');
    if (!result.coachText) fail('v39Coach empty/missing');
    if (!/Next up:|Short this check|You’re clear|You're clear/i.test(result.coachText)) {
      fail('coach speech not V4.3: ' + result.coachText);
    }
    ok('v39Coach: ' + result.coachText.slice(0, 80));
    if (result.titleText !== 'This paycheck') fail('title = ' + JSON.stringify(result.titleText));
    ok('title This paycheck');
    if (result.splitLabel !== 'Split this check') fail('Split this check label = ' + JSON.stringify(result.splitLabel));
    ok('Split this check emitted generate-once');
    if (!result.amtText || !/^\$/.test(result.amtText)) fail('pdAmt missing/invalid: ' + result.amtText);
    ok('pdAmt take-home: ' + result.amtText);
    if (result.pdpTopDisplay === 'none') fail('pdp-top still display:none (this-check primacy)');
    ok('pdp-top visible (' + result.pdpTopDisplay + ')');
    if (!/safe until the next payday/i.test(result.freeSubText || '')) fail('Free-to-spend subcopy: ' + result.freeSubText);
    ok('Free-to-spend payday wording');
    if (result.payDetSumText !== 'Where this check goes') fail('payDet summary = ' + JSON.stringify(result.payDetSumText));
    ok('payDet summary shortened');
    if (!(result.dueH || []).some((t) => /Due checklist/i.test(t))) fail('Due checklist heading missing: ' + JSON.stringify(result.dueH));
    ok('Due checklist heading');
    if (!result.orderOk) fail('IA order expected pdAmt → coach → list');
    ok('IA order: amount → coach → list');
    if (result.nextBeforePin === false) fail('#pdNext should precede #v39Pin when both exist');
    else if (result.nextBeforePin === true) ok('#pdNext before Free-to-spend pin');
    else ok('no #pdNext (clear check)');
    if (!(result.paidChips > 0)) fail('no .v39paid chips in list');
    ok('.v39paid chips: ' + result.paidChips);
    if (!(result.hiddenRows >= 0)) fail('hidden row count broken');
    ok('collapsed hidden rows: ' + result.hiddenRows + ', visible: ' + result.visibleRows);
    if (result.moreExpanded != null) {
      if (result.moreExpanded !== 'true') fail('v39More did not expand');
      if (result.afterMoreHidden !== 0) fail('expanded list still has hidden data-v39x rows');
      ok('v39More expand reveals collapsed rows');
    } else {
      ok('no v39More (list short enough)');
    }
    if (!(result.themeBtns || []).includes('b') || !(result.themeBtns || []).includes('c')) {
      fail('theme buttons missing: ' + JSON.stringify(result.themeBtns));
    }
    if ((result.themeBtns || []).includes('a')) fail('Look A button present at runtime');
    if (result.lookAfter !== 'c') fail('Look C toggle failed (got ' + result.lookAfter + ')');
    if (result.lookFinal !== 'b') fail('Look B restore failed (got ' + result.lookFinal + ')');
    ok('Look B/C toggle works');
    if (result.pdMatch) ok('pd-match node present after render');
    else console.log('NOTE: .pd-match not in DOM for this example snapshot (only on Plan-matching Extra-to)');
    // hasWholeDet is optional (only when month vs check diverge)
    if (result.hasWholeDet) ok('v39WholeDet collapsed explanation present');
    else ok('no month-vs-check details needed for this snapshot');

    cdp.close();
    console.log('SMOKE PASS');
  } finally {
    try { chrome.kill('SIGKILL'); } catch (_) {}
    try { server.close(); } catch (_) {}
    try { fs.rmSync(userData, { recursive: true, force: true }); } catch (_) {}
    if (chromeErr && process.env.SMOKE_VERBOSE) console.error(chromeErr);
  }
}

main().catch((e) => fail(e && e.stack ? e.stack : String(e)));
