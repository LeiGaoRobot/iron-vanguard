// One-command regression for Iron Vanguard. Starts its own static servers and a headless Chrome, so nothing
// else has to be running and no port is fixed.
//
//   node tools/regress.mjs                    # dev build (site/): boot, UI tour, layout, 60 s x every mission
//   node tools/regress.mjs --quick            # 20 s a mission (about a minute in all)
//   node tools/regress.mjs --full             # 150 s a mission (reaches the bosses)
//   node tools/regress.mjs --target dist      # the single-file build (run build_dist.py first); also: docs
//   node tools/regress.mjs --target dev,dist  # both, one after the other
//   node tools/regress.mjs --only tloop,beh   # just these missions
//   node tools/regress.mjs --steps sweep      # boot,ui,layout,phone,leak,sweep,balance (default: all but balance)
//   node tools/regress.mjs --balance --runs 2 # autopilot win rates, no armour top-up (slow; see README)
//   node tools/regress.mjs --selftest         # break the game on purpose and check that every fault is reported
//
// Other flags: --secs N, --rot N (weapon rotation offset), --jobs N (parallel pages, default 3), --diff easy|normal|hard,
// --cap N (balance: seconds before a run counts as a timeout, default 420), --lang zh,en, --headed, --out <file>,
// --shots (a screenshot of every screen the UI tour visits, in tools/out/shots/), --leak-all (leak step on every mission),
// --why (leak step: list the source lines that created the geometries a run left behind).
// Exit code 1 if anything failed. The full result is written to tools/out/regress-<target>.json (git-ignored).
//
// What counts as a failure
//   boot    the page does not reach the title screen, or logs an error while loading
//   ui      a menu button throws, or does not land on the expected screen
//   layout  the title page scrolls at 1280x720 with any mission selected, a mission name is cut off, or a
//           button on any screen is off-screen with no scrollable ancestor (it cannot be reached)
//   phone   at 844x390 with touch: a menu that scrolls, a button that cannot be reached, a touch control off screen, an error
//           in a short fight
//   leak    a mission flown four times in a row holds more geometries, textures, scene nodes or heap after each of the
//           last two runs (a dozen missions by default, --leak-all or --only for more)
//   sweep   an exception (thrown by the run, or uncaught in the page's own frame loop), a console error, a dropped
//           non-finite hit (G.nanHits), a non-finite player or enemy position, or hits far above shots
//   balance never a failure by itself: it writes tools/out/balance-<target>.md and lists the outliers
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const OUT = join(HERE, 'out');
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p));
const W = 1280, H = 720;
const PHONE = { w: 844, h: 390, ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' };

// ------------------------------------------------------------------ arguments
const argv = process.argv.slice(2);
const flag = (k) => argv.includes('--' + k);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const list = (k, d) => String(opt(k, d)).split(',').map((s) => s.trim()).filter(Boolean);
const A = {
  targets: list('target', 'dev'),
  steps: flag('balance') ? ['boot', 'balance'] : list('steps', 'boot,ui,layout,phone,leak,sweep'),
  secs: +opt('secs', flag('quick') ? 20 : flag('full') ? 150 : 60),
  only: opt('only', '') ? list('only', '') : null,
  rot: +opt('rot', 0), jobs: Math.max(1, +opt('jobs', 3)), diff: opt('diff', 'normal'),
  runs: +opt('runs', 1), cap: +opt('cap', 420), langs: list('lang', 'zh,en'), headed: flag('headed'), shots: flag('shots'), leakAll: flag('leak-all'), why: flag('why'), selftest: flag('selftest'),
};
if (flag('help') || flag('h')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l, i, a) => a.slice(0, i + 1).every((x) => x.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const DIRS = { dev: join(ROOT, 'site'), dist: join(ROOT, 'dist'), docs: join(ROOT, 'docs') };

// ------------------------------------------------------------------ static server (no-store, one origin per page so saves never mix)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm' };
function serve(dir) {
  return new Promise((res) => {
    const srv = createServer((req, rsp) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = normalize(join(dir, p));
      if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': MIME[extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      createReadStream(f).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() }));
  });
}

// ------------------------------------------------------------------ Chrome over CDP (Node's built-in WebSocket; no dependencies)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function cdp(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url); let id = 0; const pending = new Map(), subs = [];
    ws.onopen = () => res({
      send: (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }),
      on: (fn) => subs.push(fn), close: () => ws.close(),
    });
    ws.onerror = rej;
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) for (const f of subs) f(m); };
  });
}
// messages that are not the game's fault
const NOISE = [/favicon\.ico/, /pointer ?lock/i, /The AudioContext was not allowed to start/, /GPU stall due to ReadPixels/, /Automatic fallback to software WebGL/, /fonts\.g(oogleapis|static)\.com/];
class Page {
  constructor(conn, base) { this.c = conn; this.base = base; this.errs = []; this.urls = new Map(); this.open = new Set(); }
  static async open(browser, port, dir, phone = false) {
    const srv = await serve(dir);
    const t = await browser.send('Target.createTarget', { url: 'about:blank', newWindow: true });
    const p = new Page(await cdp(`ws://127.0.0.1:${port}/devtools/page/${t.result.targetId}`), srv.url); p.srv = srv;
    p.c.on((m) => {
      let s = null;
      if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; s = 'uncaught: ' + ((d.exception && (d.exception.description || d.exception.value)) || d.text); }
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') s = 'console.error: ' + m.params.args.map((a) => a.description || a.value || a.type).join(' ');
      else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') s = 'log: ' + m.params.entry.text + (m.params.entry.url ? ' ' + m.params.entry.url.slice(0, 120) : '');
      if (m.method === 'Network.requestWillBeSent') { p.urls.set(m.params.requestId, m.params.request.url); p.open.add(m.params.requestId); }
      else if (m.method === 'Network.loadingFinished') p.open.delete(m.params.requestId);
      else if (m.method === 'Network.loadingFailed') { p.open.delete(m.params.requestId); if (!m.params.canceled) s = `network: ${m.params.errorText} ${(p.urls.get(m.params.requestId) || '').slice(0, 140)}`; }
      if (s && !NOISE.some((r) => r.test(s))) p.errs.push(String(s).split('\n').slice(0, 4).join(' | ').slice(0, 600));
    });
    await p.c.send('Runtime.enable'); await p.c.send('Log.enable'); await p.c.send('Page.enable'); await p.c.send('Network.enable');
    if (phone) {   // a phone held sideways: touch, a mobile user agent (the game picks its mobile graphics tier from it)
      await p.c.send('Emulation.setUserAgentOverride', { userAgent: PHONE.ua, platform: 'Android' });
      await p.c.send('Emulation.setDeviceMetricsOverride', { width: PHONE.w, height: PHONE.h, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
      await p.c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    } else await p.c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await p.c.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    return p;
  }
  async eval(expression, timeout = 900000) {
    const m = await this.c.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout });
    if (m.error) throw new Error(m.error.message);
    if (m.result.exceptionDetails) { const d = m.result.exceptionDetails; throw new Error((d.exception && d.exception.description) || d.text); }
    return m.result.result.value;
  }
  call(fn, ...args) { return this.eval(`(${fn})(${args.map((a) => JSON.stringify(a)).join(',')})`); }
  drain() { const e = this.errs; this.errs = []; return [...new Set(e)]; }
  // wait until timers queued so far have fired and the page's own loop has drawn two frames, so an error thrown
  // there has reached us before the next drain()
  settle() { return this.eval(`new Promise((r) => { setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => r(1))), 0); setTimeout(() => r(0), 3000); })`).catch(() => 0); }
  // load the game and wait for the title screen; returns null or the reason it failed
  async boot(lang = 'zh') {
    this.drain();
    // two tries: the dev page loads three.js from a CDN, and one slow request should not fail the whole run
    for (let go = 0; go < 2; go++) {
      this.open.clear();
      await this.c.send('Page.navigate', { url: `${this.base}/index.html?lang=${lang}` });
      for (let i = 0; i < 120; i++) {
        await sleep(500);
        const st = await this.eval(`window.__iv ? __iv.state() : (document.getElementById('loading') || {}).textContent || ''`).catch(() => '');
        if (st === 'title') { await this.eval(IN_PAGE); return null; }
        if (/载入失败|failed/i.test(st)) return st.slice(0, 300);
      }
      if (!go) console.log('  (the title screen did not appear in 60 s, loading the page again)');
    }
    const stuck = [...this.open].map((id) => (this.urls.get(id) || '').replace(/^data:.{0,40}.*/, 'data:...').slice(0, 110));
    const dom = await this.eval(`document.readyState + ', __iv ' + (window.__iv ? __iv.state() : 'not defined') + ', loading: ' + ((document.getElementById('loading') || {}).textContent || '').slice(0, 80)`).catch((e) => 'page not answering: ' + e.message);
    return `the title screen was not reached in two tries of 60 s (${dom}; requests still open: ${stuck.join(' , ') || 'none'})`;
  }
  async close() { this.c.close(); this.srv.close(); }
}

// ------------------------------------------------------------------ code that runs inside the game page
const IN_PAGE = `(() => {
  if (window.__rg) return;
  const I = window.__iv, G = I.G, fin = Number.isFinite;
  // the first dropped non-finite hit of a run, with its label and stack (combat.js only counts them)
  let nanV = G.nanHits || 0, nanFirst = null;
  Object.defineProperty(G, 'nanHits', { configurable: true, get: () => nanV, set: (x) => {
    const up = x > nanV; nanV = x;
    if (up && !nanFirst) nanFirst = (G.curLabel || '?') + ' @ ' + new Error().stack.split('\\n').slice(2, 7).map((s) => s.trim()).join(' | ');
  } });
  const short = (e) => String((e && e.stack) || e).split('\\n').slice(0, 4).join(' | ').slice(0, 600);
  const rg = {};
  // a throw-away profile: own every frame and part so the rotation below really equips them
  rg.own = (L) => {
    const S = I.save; S.cr = 500000; S.frames = S.frames || {}; S.parts = S.parts || {}; S.wing = true;
    for (const k of L.frames) S.frames[k] = 1;
    for (const s of L.slots) for (const id of L.parts[s]) S.parts[s + '.' + id] = 1;
    I.cfg.unlockAll = true;
  };
  rg.missions = () => Object.keys(I.MISSIONS).filter((k) => k !== 'range');
  // one mission on autopilot. o: __iv.start options; q: { secs, top, finish, noAce, chunk }
  rg.run = (o, q) => {
    const rec = { m: o.mission, w: o.R + '/' + o.L + '/' + o.S }, n0 = nanV; nanFirst = null;
    if (o.frame) rec.f = o.frame;
    try {
      G.dmgLog = {};
      I.start(o);
      if (q.noAce) I.run.aceT = Infinity;
      if (q.sab === 'throw') I.G.player.update = () => { throw new Error('selftest: thrown in the step'); };
      if (q.sab === 'nan') G.nanHits = (G.nanHits || 0) + 1;
      if (q.sab === 'console') console.error('selftest: console error');
      if (q.sab === 'frame') requestAnimationFrame(() => { throw new Error('selftest: thrown in a frame'); });
      for (let t = 0; t < q.secs; t += q.chunk) {
        if (I.state() === 'draft') { const v = I.draft.view(); I.draft.pick(v && v.cards.length ? t % v.cards.length : 0); }
        if (I.state() !== 'play') I.setState('play');
        const p = G.player; if (q.top && p) p.hp = p.maxHp;
        I.sim(Math.min(q.chunk, q.secs - t));
        if (q.sab === 'pos' && p) p.pos.x = NaN;
        if (p && p.pos && !fin(p.pos.x + p.pos.y + p.pos.z)) rec.nanPos = 'player';
        if (!rec.nanPos) for (const e of G.enemies) { if (!e.alive) continue; const c = e.pos || e.c || (e.mech && e.mech.pos); if (c && !fin(c.x + c.y + c.z)) { rec.nanPos = e.kind || 'enemy'; break; } }
        if (I.run.over || !['play', 'pause', 'draft'].includes(I.state())) break;
      }
      const p = G.player, s = G.stats;
      rec.t = Math.round(I.run.t || 0); rec.over = !!I.run.over; rec.won = !!I.run.won; rec.wave = I.run.wave;
      rec.hp = p && p.maxHp ? Math.round(100 * Math.max(0, p.hp) / p.maxHp) : 0; rec.kills = s.kills | 0;
      rec.alive = G.enemies.filter((e) => e.alive).map((e) => e.kind || '?');
      if (s.shots > 40 && s.hits > s.shots * 8) rec.acc = s.hits + ' hits / ' + s.shots + ' shots';
      for (const k of ['hits', 'shots', 'dealt', 'taken', 'kills']) if (k in s && !fin(s[k])) rec.badStat = k;
      if (!fin(p.hp)) rec.badStat = 'player.hp';
      if (G.evac) rec.evac = { saved: G.evac.saved, lost: G.evac.lost, by: Object.entries(G.civLog || {}).sort((x, y) => y[1] - x[1]).slice(0, 4).map((x) => x[0] + ' ' + Math.round(x[1])) };
      rec.src = Object.entries(G.dmgLog || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map((a) => a[0] + ' ' + Math.round(a[1]));
      if (q.finish && !I.run.over) { I.finish(q.finish === 'win'); rec.fin = I.state(); }
    } catch (e) { rec.err = short(e); }
    rec.nan = nanV - n0; if (rec.nan) rec.nanFirst = nanFirst;
    return rec;
  };
  // Geometries the game made after boot, that the renderer has uploaded, that were never disposed. three.js sets .uuid in
  // the constructor (so a setter sees every new geometry) and the renderer adds a 'dispose' listener when it first
  // uploads one. Kit geometries are made during boot, before track(), and are shared by every clone: they are not counted.
  // With stacks on (--why) each one remembers the source line that created it.
  let live = null, born = null, seq = 0;
  rg.track = async (stacks) => {
    if (live) return; live = new Map(); born = new WeakMap();
    const T = await import('three'), P = T.BufferGeometry.prototype, add = P.addEventListener, dis = P.dispose;
    Object.defineProperty(P, 'uuid', { configurable: true, get() { return undefined; }, set(v) {
      Object.defineProperty(this, 'uuid', { value: v, writable: true, enumerable: true, configurable: true });
      let at = '';
      if (stacks) at = new Error().stack.split('\\n').slice(2).map((l) => l.trim().replace(/^at /, '').replace(/\\(?https?:\\/\\/[^/]+\\//, '(').replace(/\\?v=\\d+/, ''))
        .filter((l) => !/three|jsdelivr|data:|GLTFLoader|BufferGeometryUtils|^new |<anonymous>:/.test(l)).slice(0, 3).join(' < ') || '(inside three.js)';
      born.set(this, { n: ++seq, at });
    } });
    P.addEventListener = function (type, fn) { if (type === 'dispose' && born.has(this) && !live.has(this)) live.set(this, born.get(this)); return add.call(this, type, fn); };
    P.dispose = function () { live.delete(this); return dis.call(this); };
  };
  rg.mark = () => seq;
  const loose = (n) => { const used = new Set(), out = []; G.scene.traverse((o) => { if (o.geometry) used.add(o.geometry); }); for (const [g, e] of live) if (e.n > n && !used.has(g)) out.push(e); return out; };
  rg.since = (n) => { const by = {}; for (const e of loose(n)) by[e.at] = (by[e.at] || 0) + 1; return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8); };
  // what the page is holding on to: uploaded geometries that are no longer in the scene, textures, scene nodes, JS heap
  rg.mem = () => {
    if (window.gc) { gc(); gc(); }
    const r = G.renderer.info.memory; let nodes = 0; G.scene.traverse(() => nodes++);
    return { geo: live ? loose(0).length : r.geometries, gpu: r.geometries, tex: r.textures, nodes, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0 };
  };
  // what does not fit on the screen that is showing
  rg.layout = () => {
    const ov = [...document.querySelectorAll('.overlay')].find((o) => !o.classList.contains('hidden'));
    if (!ov) return { id: null };
    const card = ov.querySelector('.card'), out = { id: ov.id, ov: ov.scrollHeight - ov.clientHeight, card: card ? card.scrollHeight - card.clientHeight : 0, wide: document.documentElement.scrollWidth - innerWidth, lost: [] };
    if (card && Math.max(out.ov, out.card) > 0) out.text = card.innerText.split(/\\s*\\n\\s*/).join(' / ').slice(0, 900);
    const scrolls = (el, ax) => { for (let a = el.parentElement; a; a = a.parentElement) { const cs = getComputedStyle(a), o = ax === 'y' ? cs.overflowY : cs.overflowX;
      if (/auto|scroll/.test(o) && (ax === 'y' ? a.scrollHeight > a.clientHeight + 1 : a.scrollWidth > a.clientWidth + 1)) return true; if (a === ov) break; } return false; };
    for (const b of ov.querySelectorAll('button, select, input, textarea')) {
      if (!b.offsetParent || getComputedStyle(b).visibility === 'hidden') continue;
      const r = b.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const y = r.bottom > innerHeight + 1 || r.top < -1, x = r.right > innerWidth + 1 || r.left < -1;
      if ((y && !scrolls(b, 'y')) || (x && !scrolls(b, 'x'))) out.lost.push((b.id || b.textContent.trim().slice(0, 16) || b.tagName) + ' @ ' + Math.round(r.left) + ',' + Math.round(r.top));
    }
    return out;
  };
  // every chapter tab, every mission card: the title must not scroll and no mission name may be cut off
  rg.title = () => {
    const bad = []; let cards = 0;
    I.setState('title');
    const T = document.getElementById('title'), C = T.querySelector('.card');
    const nCh = document.querySelectorAll('#tChap button').length;
    for (let c = 0; c < nCh; c++) {
      document.querySelectorAll('#tChap button')[c].click();
      const n = document.querySelectorAll('#tMission .mis').length;
      for (let i = 0; i < n; i++) {
        const b = document.querySelectorAll('#tMission .mis')[i]; b.click(); cards++;
        const on = document.querySelectorAll('#tMission .mis')[i], nm = on.querySelector('b'), ov = Math.max(T.scrollHeight - T.clientHeight, C.scrollHeight - C.clientHeight);
        const name = nm ? nm.textContent : '?';
        if (ov > 0) bad.push(name + ': title scrolls by ' + ov + ' px');
        if (nm && nm.scrollWidth > nm.clientWidth) bad.push(name + ': name cut off by ' + (nm.scrollWidth - nm.clientWidth) + ' px');
      }
    }
    return { cards, bad };
  };
  window.__rg = rg;
})()`;

// ------------------------------------------------------------------ steps
const fails = [], warns = [], SHOTS = join(OUT, 'shots'); let shotN = 0;
const fail = (where, what, detail) => { fails.push(detail ? { where, what, detail } : { where, what }); console.log('  FAIL', where, '-', what); };
const warn = (where, what) => { warns.push({ where, what }); console.log('  warn', where, '-', what); };

// menus, by pressing the real buttons: [button id, expected state]
const TOUR = [['btnHelp', 'help'], ['hBack', 'title'], ['btnSettings', 'settings'], ['sBack', 'title'], ['btnCt', 'contract'], ['ctBack', 'title'],
  ['btnMedals', 'medals'], ['mCareer', 'career'], ['cCodex', 'codex'], ['cxNext', 'codex'], ['cxBack', 'career'], ['cBack', 'medals'], ['mBack', 'title'],
  ['btnExp', 'exped'], ['xBack', 'title'], ['btnGarage', 'garage'], ['gBack', 'title']];
// screens that must fit without scrolling at 1280x720 (the rest only need every button to be reachable)
const NO_SCROLL = ['title', 'help', 'pause', 'result', 'draft', 'contract', 'custom', 'story'];

async function tour(page, lang, doLayout, phone = false) {
  const tag = `${phone ? 'phone' : 'ui'}[${lang}]`, lay = phone ? `phone-layout[${lang}]` : `layout[${lang}]`;
  const look = async (where) => {
    for (const e of page.drain()) fail(`${tag} ${where}`, e);
    if (A.shots) {
      const st = await page.eval('__iv.state()'), shot = await page.c.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      if (shot.result) writeFileSync(join(SHOTS, `${tag.replace(/\W+/g, '-')}${String(++shotN).padStart(2, '0')}-${st}.jpg`), Buffer.from(shot.result.data, 'base64'));
    }
    if (!doLayout) return;
    const L = await page.eval('__rg.layout()');
    if (!L.id) return;
    for (const b of L.lost) fail(`${lay} ${L.id} (${where})`, `cannot be reached: ${b}`);
    if (L.wide > 0) fail(`${lay} ${L.id} (${where})`, `page is ${L.wide} px wider than the window`);
    const over = Math.max(L.ov, L.card);
    if (over > 0 && NO_SCROLL.includes(L.id)) fail(`${lay} ${L.id} (${where})`, `scrolls by ${over} px at ${phone ? PHONE.w + 'x' + PHONE.h : W + 'x' + H}`, L.text);   // on a phone the page zooms its cards to fit (index.html)
  };
  await page.eval(`__iv.setState('title')`);
  for (const [btn, want] of TOUR) {
    const st = await page.eval(`(() => { const b = document.getElementById('${btn}'); if (!b || !b.offsetParent) return 'no visible #${btn}'; b.click(); return __iv.state(); })()`);
    await page.settle();
    if (st !== want) fail(`${tag} #${btn}`, `landed on "${st}", expected "${want}"`);
    await look('#' + btn);
    if (st !== want) await page.eval(`__iv.setState('${want}')`);
  }
  // the local error log (index.html): records, shows the "game is stuck" bar on a burst, clears
  const el = await page.eval(`(() => { const E = window.__ivErr; if (!E) return 'none';
    E.clear(); E.add('regress probe', 'stack'); if (E.list().length !== 1 || !/regress probe/.test(E.text())) return 'an error was not recorded';
    for (let i = 0; i < 25; i++) E.add('regress probe', 'stack'); const bar = document.getElementById('errBar');
    if (E.list().length !== 1 || E.list()[0].n !== 26) return 'a repeated error was not folded into one entry';
    if (!bar) return 'no warning bar after a burst of errors'; bar.remove(); E.clear(); return E.list().length ? 'clear did not empty the log' : 'ok'; })()`);
  if (el === 'none') warn(tag, 'this build has no error log (window.__ivErr): rebuild it'); else if (el !== 'ok') fail(`${tag} error log`, el);
  // in-run screens: pause, settings from pause, the endless draft, the result page (won and lost)
  const run = async (name, code) => { try { await page.eval(`(() => { ${code} })()`); } catch (e) { fail(`${tag} ${name}`, e.message.split('\n')[0]); } await page.settle(); await look(name); };
  await run('pause', `__iv.start({ mission: 'drill' }); __iv.setState('play'); __iv.sim(3); __iv.setState('pause');`);
  await run('pause > settings', `document.getElementById('pSettings').click();`);
  await run('settings > back', `document.getElementById('sBack').click(); if (__iv.state() !== 'pause') throw new Error('settings did not return to pause: ' + __iv.state());`);
  // the first drill win plays its short scene (story.js) before the result page
  await run('result (won)', `__iv.setState('play'); __iv.run.won = true; const seen = !!__iv.story.seen().a_drill; __iv.finish(true);
    if (!seen) { if (__iv.state() !== 'story') throw new Error('the first drill win played no scene: ' + __iv.state()); __iv.story.skip(); }
    if (__iv.state() !== 'result') throw new Error('no result page: ' + __iv.state());`);
  await run('result (lost)', `__iv.start({ mission: 'harbor' }); __iv.setState('play'); __iv.sim(2); __iv.finish(false);`);
  await run('custom', `__iv.setState('custom');`);
  await run('story', `__iv.setState('title'); __iv.story.play(['c7']); __iv.story.next(); __iv.story.tick(5); if (__iv.state() !== 'story') throw new Error('the chapter scene did not open: ' + __iv.state());`);
  await run('story > skip', `__iv.story.skip(); if (__iv.state() !== 'title') throw new Error('skipping the scene did not return to the title: ' + __iv.state());`);
  await run('draft', `__iv.start({ mission: 'endless' }); __iv.setState('play'); __iv.sim(2); __iv.auto.on = false; __iv.draft.open(); if (__iv.state() !== 'draft') throw new Error('the draft did not open: ' + __iv.state());`);
  await run('draft > pick', `__iv.draft.pick(0); if (__iv.state() !== 'play') throw new Error('picking a card did not resume play: ' + __iv.state());`);
  if (doLayout && !phone) {
    const T = await page.eval('__rg.title()');
    for (const b of T.bad) fail(`layout[${lang}] title`, b);
    for (const e of page.drain()) fail(`${tag} title cards`, e);
    console.log(`  layout[${lang}]: ${T.cards} mission cards checked`);
  }
  if (lang === 'en') {
    const miss = await page.eval(`import('/i18n.js').then((m) => [...(m.MISSING || [])].slice(0, 400)).catch(() => null)`);   // dev build only
    if (miss && miss.length) warn(`i18n`, `${miss.length} strings have no English text, e.g. ${miss.slice(0, 3).map((s) => JSON.stringify(s.slice(0, 40))).join(', ')}`);
    return miss;
  }
}

function loadout(L, i, rot, kit) {
  const j = i + rot, a = L.arm, s = L.sh;
  const o = { R: a[j % a.length], L: a[(j * 7 + 3) % a.length], S: s[(j * 3) % s.length], wing: i % 2 === 0 };
  if (kit) { o.frame = L.frames[i % L.frames.length]; o.parts = {}; L.slots.forEach((sl, q) => { const ids = L.parts[sl]; o.parts[sl] = ids[(i * 3 + q * 7 + rot) % ids.length]; }); }
  return o;
}
// run `jobs` over `pages`, each page taking the next job when it is free
async function pool(pages, jobs, work) {
  let next = 0; const out = new Array(jobs.length);
  await Promise.all(pages.map(async (pg) => { while (next < jobs.length) { const i = next++; out[i] = await work(pg, jobs[i], i); } }));
  return out;
}

async function sweep(pages, L, missions) {
  const t0 = Date.now(); let done = 0;
  const recs = await pool(pages, missions, async (pg, m, i) => {
    const o = { mission: m, diff: A.diff, ...loadout(L, i, A.rot, true) };
    let rec;
    try { rec = await pg.call('__rg.run', o, { secs: A.secs, top: true, chunk: 15, finish: i % 3 === 0 ? 'win' : i % 3 === 1 ? 'lose' : '' }); }
    catch (e) { rec = { m, w: `${o.R}/${o.L}/${o.S}`, err: 'page: ' + e.message.split('\n')[0] }; }
    await pg.settle();   // real frames of the page's own loop, so render-path errors surface
    rec.page = pg.drain();
    const why = [rec.err && `exception: ${rec.err}`, rec.nan && `${rec.nan} non-finite hits, first: ${rec.nanFirst}`, rec.nanPos && `non-finite position (${rec.nanPos})`,
      rec.badStat && `non-finite ${rec.badStat}`, rec.acc && `hit count runs away: ${rec.acc}`, ...rec.page].filter(Boolean);
    for (const w of why) fail(`sweep ${m} [${rec.w}${rec.f ? ' ' + rec.f : ''}]`, w);
    done++; if (done % 10 === 0 || done === missions.length) console.log(`  sweep: ${done}/${missions.length} missions, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return rec;
  });
  return recs;
}

// Does a long session keep growing? Fly each mission four times in a row on one page and compare what the page holds
// after runs 2, 3 and 4 (the first run fills one-time caches). Pools grow to a high-water mark now and then, so only
// growth on both steps counts: a leak grows every time.
const LAP = ['harbor', 'snow', 'storm', 'forge', 'tloop', 'beh', 'endless', 'coliseum', 'aerie', 'collapse', 'convoy', 'custom'];
const LEAK = { geo: 3, tex: 1, nodes: 12, heap: 6 };   // growth allowed per run of a mission
async function leak(pages, missions, sabotage = false) {
  const todo = A.leakAll || A.only ? missions : LAP.filter((m) => missions.includes(m)), t0 = Date.now();
  const rows = await pool(pages, todo, async (pg, m) => {
    const mem = []; let mark = 0;
    try {
      if (sabotage) await pg.eval('delete __iv.G.scene.remove');   // selftest: mission props are taken off the scene but never freed
      await pg.eval(`__rg.track(${A.why})`);
      for (let k = 0; k < 4; k++) {
        if (k === 2) mark = await pg.eval('__rg.mark()');
        await pg.call('__rg.run', { mission: m, diff: A.diff, R: 'rifle', L: 'gatling', S: 'missile', frame: 'std', parts: {}, wing: true }, { secs: 20, top: true, chunk: 10, finish: 'lose', noAce: true });
        // back to the hangar the way a player goes (it clears the battlefield), so only what the game failed to clean up is counted
        await pg.eval(`(() => { if (__iv.state() !== 'result') __iv.setState('pause'); document.getElementById(__iv.state() === 'result' ? 'rGarage' : 'pGarage').click(); })()`); await pg.settle();
        mem.push(await pg.eval('__rg.mem()'));
      }
    } catch (e) { fail(`leak ${m}`, 'page: ' + e.message.split('\n')[0]); return { m }; }
    pg.drain();
    const d = {}; for (const k of ['geo', 'tex', 'nodes', 'heap']) d[k] = Math.min(mem[2][k] - mem[1][k], mem[3][k] - mem[2][k]);
    const what = [d.geo > LEAK.geo && `${d.geo} geometries`, d.tex > LEAK.tex && `${d.tex} textures`, d.nodes > LEAK.nodes && `${d.nodes} scene nodes`, d.heap > LEAK.heap && `${d.heap} MB of heap`].filter(Boolean);
    if (what.length) fail(`leak ${m}`, `each run leaves behind ${what.join(', ')} (after runs 2, 3, 4: ${[1, 2, 3].map((i) => `${mem[i].geo} geometries / ${mem[i].tex} textures / ${mem[i].nodes} nodes / ${mem[i].heap} MB`).join('  ->  ')})`);
    const made = A.why ? await pg.eval(`__rg.since(${mark})`) : null;
    if (made && what.length) for (const [at, n] of made) console.log(`       ${String(n).padStart(4)} x ${at}`);
    return { m, mem, d, made };
  });
  console.log(`  leak: ${todo.length} missions x 4 runs in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${rows.filter((r) => r.d && (r.d.geo > LEAK.geo || r.d.tex > LEAK.tex || r.d.nodes > LEAK.nodes || r.d.heap > LEAK.heap)).length} leaking`);
  return rows;
}

const BUILDS = [{ R: 'rifle', L: 'gatling', S: 'missile' }, { R: 'blade', L: 'shotgun', S: 'emp' }];
async function balance(pages, missions, target) {
  const jobs = [];
  for (const m of missions) for (let b = 0; b < BUILDS.length; b++) for (let r = 0; r < A.runs; r++) jobs.push({ m, b });
  const t0 = Date.now(); let done = 0;
  const recs = await pool(pages, jobs, async (pg, j) => {
    const o = { mission: j.m, diff: A.diff, frame: 'std', parts: {}, wing: false, ...BUILDS[j.b] };
    let rec;
    try { rec = await pg.call('__rg.run', o, { secs: A.cap, top: false, chunk: 15, noAce: true }); } catch (e) { rec = { m: j.m, err: 'page: ' + e.message.split('\n')[0] }; }
    pg.drain(); rec.b = j.b;
    done++; if (done % 20 === 0 || done === jobs.length) console.log(`  balance: ${done}/${jobs.length} runs, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return rec;
  });
  // per mission: wins / runs, mean time, mean armour left on wins, how the losses ended
  const rows = missions.map((m) => {
    const rs = recs.filter((r) => r.m === m && !r.err), wins = rs.filter((r) => r.won), dead = rs.filter((r) => r.over && !r.won), stuck = rs.filter((r) => !r.over);
    const mean = (a, f) => (a.length ? a.reduce((s, r) => s + f(r), 0) / a.length : 0);
    const per = BUILDS.map((_, b) => { const q = rs.filter((r) => r.b === b); return `${q.filter((r) => r.won).length}/${q.length}`; });
    const row = { m, n: rs.length, wins: wins.length, per, t: Math.round(mean(wins.length ? wins : rs, (r) => r.t)), hp: Math.round(mean(wins, (r) => r.hp)), dead: dead.length, stuck: stuck.length,
      src: (dead[0] || stuck[0] || {}).src || [], left: stuck[0] ? [...new Set(stuck[0].alive)].slice(0, 5) : [], wave: stuck[0] ? stuck[0].wave : null, note: '' };
    if (m === 'endless') row.note = `endless: reached wave ${Math.round(mean(rs, (r) => r.wave || 0))}`;
    else if (stuck.length) row.note = `TIMEOUT ${stuck.length}x at ${A.cap} s (wave ${row.wave}, left: ${row.left.join(', ') || 'nothing'})`;
    else if (!wins.length) row.note = 'NEVER WON';
    else if (wins.length === rs.length && row.hp >= 75 && row.t <= 100) row.note = 'very easy';
    else if (wins.length === rs.length && row.hp >= 75) row.note = 'easy';
    return row;
  });
  const md = [`# Autopilot balance sweep: ${target}`, '', `${new Date().toISOString().slice(0, 16)} · difficulty ${A.diff} · ${A.runs} run(s) per build · cap ${A.cap} s · no wingman, no ace, standard frame`, '',
    `Builds: ${BUILDS.map((b, i) => `B${i + 1} ${b.R}/${b.L}/${b.S}`).join(' · ')}. The autopilot dodges better and aims worse than a person, so read this as "which missions stand out", not as a difficulty rating.`, '',
    '| Mission | Wins | ' + BUILDS.map((_, i) => `B${i + 1}`).join(' | ') + ' | Time | Armour left | Top damage (first loss) | Note |', '|---|---|' + BUILDS.map(() => '---|').join('') + '---|---|---|---|',
    ...rows.map((r) => `| ${r.m} | ${r.wins}/${r.n} | ${r.per.join(' | ')} | ${Math.floor(r.t / 60)}:${String(r.t % 60).padStart(2, '0')} | ${r.wins ? r.hp + '%' : '-'} | ${r.src.join(', ')} | ${r.note} |`)].join('\n');
  const f = join(OUT, `balance-${target}.md`); writeFileSync(f, md + '\n');
  const odd = rows.filter((r) => /TIMEOUT|NEVER/.test(r.note));
  console.log(`  balance: ${rows.filter((r) => r.wins).length}/${rows.length} missions won at least once; ${odd.length} stand out -> ${f}`);
  for (const r of odd) warn(`balance ${r.m}`, r.note);
  return { rows, recs };
}

// ------------------------------------------------------------------ main
// --selftest: break the game on purpose, one fault at a time, and check that each one is reported. A check that cannot
// fail is worth nothing, so run this after changing the tool.
async function selftest(browser, port, L) {
  const pg = await Page.open(browser, port, DIRS.dev), bad = await pg.boot('zh');
  if (bad) throw new Error('site/ does not boot: ' + bad);
  await pg.call('__rg.own', L); pg.drain();
  const seen = [], want = (name, ok, got) => { seen.push({ name, ok }); console.log(`  ${ok ? 'caught' : 'MISSED'}  ${name}${ok ? '' : '  (got ' + JSON.stringify(got).slice(0, 200) + ')'}`); };
  const fly = async (sab) => { const r = await pg.call('__rg.run', { mission: 'harbor', diff: 'normal', R: 'rifle', L: 'gatling', S: 'missile' }, { secs: 6, top: true, chunk: 3, sab }); await pg.settle(); r.page = pg.drain(); return r; };
  let r = await fly('');             want('a clean run reports nothing', !r.err && !r.nan && !r.nanPos && !r.page.length, r);
  r = await fly('throw');            want('exception thrown inside the game step', /selftest/.test(r.err || ''), r);
  await pg.boot('zh'); await pg.call('__rg.own', L); pg.drain();
  r = await fly('nan');              want('dropped non-finite hit', r.nan === 1, r);
  r = await fly('pos');              want('non-finite player position', r.nanPos === 'player', r);
  r = await fly('console');          want('console.error', r.page.some((e) => /selftest: console/.test(e)), r);
  r = await fly('frame');            want("exception in the page's own frame loop", r.page.some((e) => /selftest: thrown in a frame/.test(e)), r);
  // layout: a window too short for the title page, and a button pushed off a screen that cannot scroll
  await pg.c.send('Emulation.setDeviceMetricsOverride', { width: W, height: 560, deviceScaleFactor: 1, mobile: false });
  let T = await pg.eval('__rg.title()');   want('title page that scrolls', T.bad.length > 0, T);
  await pg.c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await pg.eval(`(() => { __iv.setState('help'); const o = document.getElementById('help'); o.style.overflow = 'hidden'; document.getElementById('hBack').style.cssText = 'position: relative; top: 900px'; })()`);
  let Y = await pg.eval('__rg.layout()');  want('button that cannot be reached', Y.lost.length > 0, Y);
  await pg.close();
  // memory: with the game's cleanup disabled the leak step must fail, and with it enabled it must pass
  const pg2 = await Page.open(browser, port, DIRS.dev); await pg2.boot('zh'); await pg2.call('__rg.own', L); pg2.drain();
  const n0 = fails.length, quiet = console.log; console.log = () => {};
  const rows = await leak([pg2], ['aerie'], true);
  console.log = quiet; const hit = fails.splice(n0).length > 0;
  want('geometries left behind when cleanup is disabled', hit && rows[0].d.geo > LEAK.geo, rows[0] && rows[0].d);
  await pg2.close();
  const missed = seen.filter((x) => !x.ok);
  for (const m of missed) fail('selftest', 'not detected: ' + m.name);
  console.log(`  selftest: ${seen.length - missed.length}/${seen.length} injected faults detected`);
}

async function main() {
  if (!CHROME) throw new Error('Chrome not found: set the CHROME environment variable to its path');
  for (const t of A.targets) if (!existsSync(join(DIRS[t] || t, 'index.html'))) throw new Error(`no index.html for target "${t}"` + (t === 'dist' ? ' (run python build_dist.py first)' : ''));
  mkdirSync(OUT, { recursive: true }); if (A.shots) mkdirSync(SHOTS, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'iv-regress-'));
  const chrome = spawn(CHROME, [...(A.headed ? [] : ['--headless=new']), '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio',
    '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc', '--enable-precise-memory-info', 'about:blank'], { stdio: 'ignore' });
  let code = 0;
  try {
    let port = 0;
    for (let i = 0; i < 100 && !port; i++) { await sleep(200); try { port = +readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* not up yet */ } }
    if (!port) throw new Error('Chrome did not start');
    const browser = await cdp((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);

    // weapon / frame / part keys come from the source modules, so a stale build is caught as "unknown weapon"
    const src = await Page.open(browser, port, DIRS.dev);
    const why = await src.boot('zh'); if (why) throw new Error('site/ does not boot: ' + why + ' ' + src.drain().join(' ; '));
    const L = await src.eval(`(async () => { const C = await import('/combat.js'), M = await import('/mech.js');
      return { arm: C.ARM_KEYS, sh: C.SHOULDER_KEYS, frames: Object.keys(M.FRAMES), slots: M.PART_SLOTS, parts: Object.fromEntries(M.PART_SLOTS.map((s) => [s, Object.keys(M.PARTS[s])])) }; })()`);
    console.log('gpu:', await src.eval(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'no webgl2'; })()`));
    await src.close();

    if (A.selftest) { console.log('\n== selftest'); await selftest(browser, port, L); }
    for (const target of A.selftest ? [] : A.targets) {
      const dir = DIRS[target] || resolve(target), t0 = Date.now(), n0 = fails.length, report = { target, when: new Date().toISOString(), args: A };
      console.log(`\n== ${target} (${dir})`);
      const has = (s) => A.steps.includes(s);
      // boot in each language; the UI tour and layout checks run on that page
      for (const lang of A.langs) {
        const pg = await Page.open(browser, port, dir), t = Date.now();
        const bad = await pg.boot(lang);
        if (bad) { fail(`boot[${lang}]`, bad); for (const e of pg.drain()) fail(`boot[${lang}]`, e); await pg.close(); continue; }
        for (const e of pg.drain()) fail(`boot[${lang}]`, e);
        const raf = await pg.eval(`new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { if (++n < 30) requestAnimationFrame(f); else r(Math.round(30000 / (performance.now() - t0))); }; requestAnimationFrame(f); setTimeout(() => r(0), 4000); })`);
        console.log(`  boot[${lang}]: title in ${((Date.now() - t) / 1000).toFixed(1)} s, page loop ${raf} fps`);
        if (!raf) warn(`boot[${lang}]`, 'the page is not drawing frames (hidden window?): errors in its own frame loop would go unseen');
        if (has('ui') || has('layout')) { await pg.call('__rg.own', L); const miss = await tour(pg, lang, has('layout')); if (miss) report.missingEnglish = miss; }
        await pg.close();
      }
      // the web build on a phone held sideways (844x390, touch): every button on every screen must be reachable, and a short fight must run
      if (has('phone')) {
        const pg = await Page.open(browser, port, dir, true), bad = await pg.boot('zh');
        if (bad) fail('phone boot', bad);
        else {
          for (const e of pg.drain()) fail('phone boot', e);
          await pg.call('__rg.own', L); await pg.eval('__iv.setTouch(true)');
          await tour(pg, 'zh', true, true);
          const rec = await pg.call('__rg.run', { mission: 'harbor', diff: A.diff, R: 'rifle', L: 'gatling', S: 'missile' }, { secs: 30, top: true, chunk: 15 });
          await pg.settle();
          for (const w of [rec.err && `exception: ${rec.err}`, rec.nan && `${rec.nan} non-finite hits`, rec.nanPos && `non-finite position (${rec.nanPos})`, ...pg.drain()].filter(Boolean)) fail('phone harbor', w);
          const hud = await pg.eval(`(() => { __iv.setState('play'); const t = document.getElementById('touch'); if (!t || t.classList.contains('hidden')) return 'the touch controls are hidden in play';
            const lost = [...t.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => [b.id || b.textContent.trim(), b.getBoundingClientRect()]).filter(([, r]) => r.width && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)).map(([n]) => n);
            return lost.length ? 'touch buttons off screen: ' + lost.join(', ') : 'ok'; })()`);
          if (hud !== 'ok') fail('phone hud', hud);
          console.log(`  phone: ${PHONE.w}x${PHONE.h} touch pass done`);
        }
        await pg.close();
      }
      if (has('sweep') || has('balance') || has('leak')) {
        const pages = [];
        for (let i = 0; i < A.jobs; i++) { const pg = await Page.open(browser, port, dir); const bad = await pg.boot('zh'); if (bad) { fail('boot', bad); await pg.close(); continue; } await pg.call('__rg.own', L); pg.drain(); pages.push(pg); }
        if (pages.length) {
          const all = await pages[0].eval('__rg.missions()'), missions = A.only ? all.filter((m) => A.only.includes(m)) : all;
          if (A.only) for (const m of A.only) if (!all.includes(m)) fail('args', `no mission "${m}"`);
          if (has('leak')) report.leak = await leak(pages, missions);
          if (has('sweep')) { console.log(`  sweep: ${missions.length} missions x ${A.secs} s on ${pages.length} pages`); report.sweep = await sweep(pages, L, missions); }
          if (has('balance')) { console.log(`  balance: ${missions.length} missions x ${BUILDS.length} builds x ${A.runs} run(s), cap ${A.cap} s`); report.balance = await balance(pages, missions, target); }
        }
        for (const pg of pages) await pg.close();
      }
      report.fails = fails.slice(n0); report.warns = warns; report.secs = Math.round((Date.now() - t0) / 1000);
      const f = opt('out', join(OUT, `regress-${target.replace(/[^\w.-]+/g, '_')}.json`)); writeFileSync(f, JSON.stringify(report, null, 1));
      console.log(`  ${report.fails.length ? report.fails.length + ' FAILURE(S)' : 'clean'} in ${report.secs} s -> ${f}`);
    }
    browser.close();
  } catch (e) { console.error('regress: ' + (e && e.stack || e)); code = 2; }
  finally {
    chrome.kill(); await sleep(800);
    try { rmSync(profile, { recursive: true, force: true }); } catch (e) { /* Chrome may still hold files */ }
  }
  console.log(`\n${fails.length} failure(s), ${warns.length} warning(s)`);
  process.exit(code || (fails.length ? 1 : 0));
}
main();
