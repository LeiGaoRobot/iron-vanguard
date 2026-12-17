// node wechat/test-flow.mjs — bundle the real HUD with private hooks only in memory.
// Simulated game/DOM and canvas, no browser, production save or network required.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('./src/', import.meta.url));
const { outputFiles } = await build({
  nodePaths: [fileURLToPath(new URL('./node_modules/', import.meta.url))],
  stdin: { resolveDir: src, contents: readFileSync(src + 'hud.js', 'utf8') + `
    SPL.min = 0;
    globalThis.hud = { settle, unlockPaints, stats, WX, RW, onStart, readResult, newRun, goCurrent, curMission,
      menuRects, resultRects, drawTitle, drawResult, canvas(c) { g = S.g = c; } };
  ` }, bundle: true, write: false, platform: 'node', format: 'iife',
});
const reports = [], labels = [], storage = new Map();
const ctx = new Proxy({
  createRadialGradient: () => ctx, createLinearGradient: () => ctx,
  measureText: t => ({ width: t.length * 16 }),
  fillText: t => labels.push(t),
}, { get: (o, k) => o[k] ?? (() => {}) });
let state, expedition = false;
const I = {
  MISSIONS: { wx_intro: { name: '新兵训练' }, drill: { name: '演习场' }, harbor: { name: '港口' },
    daily: { bestKey:'daily@today', desc: '每日 · 白天' }, custom: { custom: true }, endless: { endless: true } },
  cfg: { diff: 'easy' }, save: { best: {}, cr: 100 }, G: { stats: { kills: 1 }, player: { pos: { x: 0, y: 0, z: 0 } } },
  xp: { result: () => expedition, map: () => { state = 'exped'; } },
  state: () => state, setState: s => { state = s; }, setTouch() {}, writeSave() {}, saveCfg() {},
  start(o) { Object.assign(this.cfg, o); state = 'play'; },
};
Object.assign(globalThis, {
  innerWidth: 844, innerHeight: 390, window: { __iv: I }, wx: { reportEvent: (...args) => reports.push(args) },
  localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
  document: { createElement: () => ({ getContext: () => ctx }), getElementById: () => ({ innerHTML: '<span class="cr">击毁报酬</span><b class="cr">50 C</b>', textContent: '' }) },
});
new Function(outputFiles[0].text)();
const H = globalThis.hud;
H.canvas(ctx); H.WX.addTip = true;
const tap = r => H.onStart({ changedTouches: [{ clientX: r.x + r.w / 2, clientY: r.y + r.h / 2 }] });
function finish(mission, won = true) {
  I.start({ mission }); I.run = { won, t: 42, wave: 1 };
  H.newRun(I);
  if (won) I.save.best[mission + '.easy'] = 42;
  state = 'result'; H.readResult(I);
  labels.length = 0; H.drawResult();
  return H.resultRects();
}
function checkLayout(rects) {
  for (const r of rects) {
    assert(r.x >= 0 && r.y >= 0 && r.x + r.w <= innerWidth && r.y + r.h <= innerHeight);
    for (const s of rects) if (r !== s)
      assert(r.x + r.w <= s.x || s.x + s.w <= r.x || r.y + r.h <= s.y || s.y + s.h <= r.y);
  }
}
state = 'title'; tap(H.menuRects().endless); assert.equal(state, 'title');
let q = finish('wx_intro');
assert(labels.includes('下一关 · 演习场'));
assert.equal(I.cfg.parts.head, 'hawk');
assert(I.save.parts['head.hawk']);
I.cfg.parts.head = 'mono';
assert.equal(H.curMission().key, 'wx_intro');
tap(q.a); tap(q.a); assert.equal(I.save.cr, 150);
tap(q.d); assert.equal(state, 'garage'); assert.equal(H.curMission().key, 'drill');
H.goCurrent(); assert.equal(I.cfg.mission, 'drill');
tap(finish('wx_intro').replay); assert.equal(I.cfg.mission, 'wx_intro'); assert.equal(I.cfg.parts.head, 'mono');
tap(finish('wx_intro').c); assert.equal(I.cfg.mission, 'drill');
tap(finish('drill', false).c); assert.equal(I.cfg.mission, 'drill');
assert(labels.includes('立即重试'));
tap(finish('drill').c); assert.equal(I.cfg.mission, 'harbor');
for (const k of ['harbor', 'daily', 'custom']) {
  finish(k); assert.equal(H.RW.next, null);
}
I.G.wk = 0; finish('drill'); assert.equal(H.RW.next, null); I.G.wk = null;
expedition = true; tap(finish('drill').d); assert.equal(state, 'exped'); expedition = false;
state = 'title'; I.save.best['endless.easy'] = 12; H.drawTitle();
assert(labels.includes('无尽 · 12 波'));
tap(H.menuRects().endless); assert.equal(I.cfg.mission, 'endless');
tap(finish('endless', false).c); assert.equal(I.cfg.mission, 'endless');
for (const [w, h] of [[844,390],[640,360],[1024,768],[568,320]]) {
  globalThis.innerWidth = w; globalThis.innerHeight = h;
  const m = H.menuRects();
  checkLayout([m.go, m.garage, m.daily, m.exp, m.endless, m.cust]);
  checkLayout(Object.values(finish('drill')));
}
H.stats.tutorialStep(1); H.stats.tutorialStep(1);
H.stats.garageSpend(100); H.stats.garageSpend(200);
const events = k => reports.filter(([id]) => id === k).map(([,v]) => v);
assert.deepEqual(events('early_run').map(v => v.number), [1,2,3]);
assert.deepEqual(events('tutorial_step'), [{ step: 1 }]);
assert.deepEqual(events('first_spend'), [{ amount: 100 }]);
assert(events('result_action').some(v => v.action === 'next' && v.target === 'drill'));
const sample = { ...I, cfg: { parts: { head: 'mono' } }, save: { cr: 0, best: {} }, run: { won: true } };
const story = ['wx_intro','a','b','c','d'];
function win(k, week = '1') {
  sample.cfg.mission = k;
  sample.save.best[k+'.easy'] = 1;
  return H.settle(sample, story, false, week);
}
win('wx_intro'); assert.equal(sample.cfg.parts.head,'mono');
assert(sample.save.parts['head.hawk']);
win('a');win('a');win('b'); assert.equal(sample.save.cr,0);
win('c');win('d');assert.equal(sample.save.cr,1000);
assert(sample.save.wxPaint.wxDawn);
win('d','2');assert.deepEqual(sample.save.wxWeek.wins,['d']);
sample.save.best['xpw.2026'] = 6;
assert.equal(H.unlockPaints(sample,story).length,1);
assert.equal(H.unlockPaints(sample,story).length,0);
// Load just the stats module in a fresh scope, without reinitializing the renderer.
const statsModule = 'data:text/javascript;base64,' + readFileSync(src + 'stats.js').toString('base64');
const returning = await import(statsModule + '#returning');
returning.tutorialStep(1); returning.garageSpend(20);
assert.equal(events('tutorial_step').length, 1);
assert.equal(events('first_spend').length, 1);
storage.set('iv_wx_stats', JSON.stringify({ v: 1, m: { drill: { start: 2 } } }));
const older = await import(statsModule + '#older');
older.missionStart('harbor');
assert.deepEqual(events('early_run').at(-1), { mission: 'harbor', number: 3 });
console.log('PASS: story, hangar, replay, retry, double, specials, endless, layout (4 sizes), analytics, v1 stats');
