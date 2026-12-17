// FX lab baseline screenshots: renders every lab recipe (site/fxlab_recipes.js) at fixed times with the lab's seed
// lock, so an effects change can be checked for regressions against the frames from before it.
//
//   node tools/fxshots.mjs --save            # write the baseline (tools/out/fxbase/, git-ignored): run this BEFORE the change
//   node tools/fxshots.mjs                   # render again and compare with the baseline; report in tools/out/fxshots/
//   node tools/fxshots.mjs --only puddles,lens
//   node tools/fxshots.mjs --budget          # also check the effect budgets: desktop vs phone (touch + Android UA) in the
//                                            # lab and in the game (particle caps, virtual lights, SSR / AO / motion blur)
//
// Other flags: --views side,chase (default: each recipe's frames from the side view), --light day|night|... (default arena),
// --thresh N (mean absolute difference 0-255 that counts as changed, default 2.5), --headed.
// The comparison runs inside the page (canvas), so there are no image dependencies. Exit code 1 if a frame changed
// past the threshold, a recipe threw, or a budget check failed.
// Frames are deterministic only on the same machine and Chrome: keep baselines local, never compare across machines.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..'), SITE = join(ROOT, 'site');
const BASE = join(HERE, 'out', 'fxbase'), OUTD = join(HERE, 'out', 'fxshots');
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p));
const argv = process.argv.slice(2);
const flag = (k) => argv.includes('--' + k);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const A = { save: flag('save'), budget: flag('budget'), only: opt('only', '') ? opt('only').split(',') : null, views: opt('views', 'side').split(','), light: opt('light', ''),
  thresh: +opt('thresh', 2.5), headed: flag('headed') };
if (flag('help') || flag('h')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l, i, a) => a.slice(0, i + 1).every((x) => x.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.glb': 'model/gltf-binary',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function cdp(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url); let id = 0; const pending = new Map(), subs = [];
    ws.onopen = () => res({ send: (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }), on: (fn) => subs.push(fn), close: () => ws.close() });
    ws.onerror = rej;
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) for (const f of subs) f(m); };
  });
}
async function openPage(browser, port, url, phone) {
  const t = await browser.send('Target.createTarget', { url: 'about:blank', newWindow: true });
  const c = await cdp(`ws://127.0.0.1:${port}/devtools/page/${t.result.targetId}`), errs = [];
  c.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errs.push('uncaught: ' + ((d.exception && (d.exception.description || d.exception.value)) || d.text)); }
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push('console.error: ' + m.params.args.map((a) => a.description || a.value || a.type).join(' '));
  });
  await c.send('Runtime.enable'); await c.send('Page.enable');
  // the lab stage (tile shades, props) is built with Math.random at load: seed it so every page load builds the same stage
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { let a = 1234567; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();` });
  if (phone) {
    await c.send('Emulation.setUserAgentOverride', { userAgent: PHONE_UA, platform: 'Android' });
    await c.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
    await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  } else await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await c.send('Page.navigate', { url });
  const ev = async (expression) => {
    const m = await c.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 600000 });
    if (m.error) throw new Error(m.error.message);
    if (m.result.exceptionDetails) { const d = m.result.exceptionDetails; throw new Error((d.exception && d.exception.description) || d.text); }
    return m.result.result.value;
  };
  return { c, ev, errs, close: () => c.close() };
}
const waitFor = async (P, expr, s = 60) => { for (let i = 0; i < s * 4; i++) { if (await P.ev(expr).catch(() => false)) return true; await sleep(250); } return false; };

// in the page: compare a frame with its baseline (both data URLs), return the mean absolute difference and a diff image
const CMP = `async (a, b) => {
  const img = (u) => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u; });
  const [A, B] = await Promise.all([img(a), img(b)]); const w = A.width, h = A.height;
  if (B.width !== w || B.height !== h) return { d: 255, url: null };
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, w, h).data; g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, w, h);
  let s = 0; const o = db.data;
  for (let i = 0; i < da.length; i += 4) { const e = (Math.abs(da[i] - o[i]) + Math.abs(da[i + 1] - o[i + 1]) + Math.abs(da[i + 2] - o[i + 2])) / 3; s += e; const v = Math.min(255, e * 4); o[i] = v; o[i + 1] = v * 0.3; o[i + 2] = 0; o[i + 3] = 255; }
  g.putImageData(db, 0, 0); return { d: s / (w * h), url: c.toDataURL('image/jpeg', 0.7) };
}`;

async function main() {
  if (!CHROME) throw new Error('Chrome not found: set the CHROME environment variable to its path');
  if (!A.save && !existsSync(BASE)) throw new Error('no baseline yet: run with --save first (before the change)');
  mkdirSync(A.save ? BASE : OUTD, { recursive: true });
  const srv = await serve(SITE), profile = mkdtempSync(join(tmpdir(), 'iv-fxshots-'));
  const chrome = spawn(CHROME, [...(A.headed ? [] : ['--headless=new']), '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', '--hide-scrollbars', '--mute-audio',
    '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
  let fail = 0;
  try {
    let port = 0;
    for (let i = 0; i < 100 && !port; i++) { await sleep(200); try { port = +readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* not up */ } }
    if (!port) throw new Error('Chrome did not start');
    const browser = await cdp((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);

    const P = await openPage(browser, port, `${srv.url}/fxlab.html`, false);
    if (!await waitFor(P, `!!(window.__lab && __lab.recipes && __lab.recipes.length)`)) throw new Error('the FX lab did not load: ' + P.errs.join(' ; '));
    await P.ev(`document.getElementById('loop') && (document.getElementById('loop').checked = false), 1`);
    const rec = await P.ev(`(async () => { const R = (await import('/fxlab_recipes.js')).RECIPES; return R.map((r) => ({ id: r.id, dur: r.dur })); })()`);
    const pick = rec.filter((r) => !A.only || A.only.includes(r.id));
    const rows = []; let changed = 0, thrown = 0;
    for (const r of pick) for (const v of A.views) for (const k of [0.35, 0.7]) {
      const t = +(r.dur * k).toFixed(2), name = `${r.id}_${v}_${Math.round(k * 100)}`;
      P.errs.length = 0;
      const url = await P.ev(`__lab.grid([[${JSON.stringify(r.id)}, ${t}, ${JSON.stringify(v)}${A.light ? ', ' + JSON.stringify(A.light) : ''}]], { cols: 1, w: 480 })`).catch((e) => { P.errs.push(String(e.message)); return null; });
      const err = P.errs.filter((e) => !/pointer ?lock|AudioContext/i.test(e));
      if (err.length || !url) { thrown++; fail = 1; rows.push({ name, err: err.join(' ; ') || 'no frame' }); console.log(`  THREW ${name}: ${err[0] || 'no frame'}`); continue; }
      const file = join(A.save ? BASE : OUTD, name + '.jpg'); writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      if (A.save) continue;
      const bf = join(BASE, name + '.jpg');
      if (!existsSync(bf)) { rows.push({ name, d: null, note: 'new (no baseline)' }); continue; }
      const res = await P.ev(`(${CMP})(${JSON.stringify(url)}, ${JSON.stringify('data:image/jpeg;base64,' + readFileSync(bf).toString('base64'))})`);
      const row = { name, d: +res.d.toFixed(2) };
      if (res.d > A.thresh) { changed++; writeFileSync(join(OUTD, name + '_diff.jpg'), Buffer.from(res.url.split(',')[1], 'base64')); row.changed = true; }
      rows.push(row);
    }
    if (A.save) console.log(`baseline: ${pick.length * A.views.length * 2} frames of ${pick.length} recipes in ${BASE}`);
    else {
      if (changed) fail = 1;
      const html = ['<!doctype html><meta charset="utf-8"><title>FX lab diff</title><style>body{font:13px sans-serif;background:#111;color:#ddd}img{width:480px;margin:2px}.r{margin:10px 0}</style>',
        `<h2>${changed} changed of ${rows.length} frames (threshold ${A.thresh})</h2>`];
      for (const r of rows.sort((a, b) => (b.d ?? 999) - (a.d ?? 999))) {
        if (!r.changed && !r.err && r.d !== null) continue;
        html.push(`<div class="r"><b>${r.name}</b> ${r.err ? 'THREW: ' + r.err : r.d === null ? r.note : 'diff ' + r.d}<br>` +
          (r.err ? '' : `<img src="../fxbase/${r.name}.jpg"><img src="${r.name}.jpg">${r.changed ? `<img src="${r.name}_diff.jpg">` : ''}`) + '</div>');
      }
      writeFileSync(join(OUTD, 'report.html'), html.join('\n'));
      writeFileSync(join(OUTD, 'report.json'), JSON.stringify(rows, null, 1));
      console.log(`fxshots: ${rows.length} frames, ${changed} changed past ${A.thresh}, ${thrown} threw; report ${join(OUTD, 'report.html')}`);
      for (const r of rows.filter((x) => x.changed)) console.log(`  changed ${r.name}: ${r.d}`);
    }
    P.close();

    if (A.budget) {   // effect budgets: the lab FX on desktop and on a phone, and the game's graphics tiers
      const out = {};
      for (const phone of [false, true]) {
        const L = await openPage(browser, port, `${srv.url}/fxlab.html`, phone);
        await waitFor(L, `!!(window.__lab && __lab.fx)`);
        out[phone ? 'labPhone' : 'labDesk'] = await L.ev(`(() => { const f = __lab.fx; return { gpu: f.gp && f.gp.cap, vlN: f.vlN, foam: f.foam && f.foam.cap, add: f.add && f.add.cap, smk: f.smk && f.smk.cap, budget: f.budget ?? f.fxQ ?? null }; })()`);
        L.close();
        const Gm = await openPage(browser, port, `${srv.url}/index.html`, phone);
        await waitFor(Gm, `window.__iv && __iv.state() === 'title'`, 90);
        await Gm.ev(`(() => { __iv.start({ mission: 'storm' }); __iv.setState('play'); for (let i = 0; i < 30; i++) __iv.step(1); return 1; })()`).catch(() => 0);
        out[phone ? 'gamePhone' : 'gameDesk'] = await Gm.ev(`(() => { const G = __iv.G, a = G.impactPass && G.impactPass.atmo, f = G.fx || __iv.fx; return { vlN: f && f.vlN, gpu: f && f.gp && f.gp.cap, ao: a && a.aoOn, ssr: a && a.ssrOn, mb: a && a.mbOn, lens: a && a.lensOn, errs: 0 }; })()`).catch((e) => ({ err: e.message }));
        out[phone ? 'gamePhone' : 'gameDesk'].errs = Gm.errs.filter((e) => !/pointer ?lock|AudioContext/i.test(e)).slice(0, 3);
        Gm.close();
      }
      const bad = [];
      if (!(out.labPhone.vlN < out.labDesk.vlN)) bad.push('lab: phone has as many virtual lights as desktop');
      if (!(out.labPhone.gpu < out.labDesk.gpu)) bad.push('lab: phone GPU particle pool not smaller');
      if (out.gamePhone.ssr || out.gamePhone.ao) bad.push('game: SSR / AO on for a phone');
      if (!(out.gamePhone.vlN <= 4)) bad.push('game: phone virtual lights > 4');
      for (const k of ['gameDesk', 'gamePhone']) if (out[k].err || (out[k].errs && out[k].errs.length)) bad.push(`${k}: ${out[k].err || out[k].errs.join(' ; ')}`);
      console.log('budget:', JSON.stringify(out));
      if (bad.length) { fail = 1; console.log('budget FAILED:\n  ' + bad.join('\n  ')); } else console.log('budget ok');
    }
  } finally {
    chrome.kill(); srv.close(); await sleep(400); try { rmSync(profile, { recursive: true, force: true }); } catch (e) { /* still locked */ }
  }
  process.exit(fail);
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
