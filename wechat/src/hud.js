// Canvas HUD + touch input for the WeChat build. main.js still writes its HUD into (fake) DOM elements;
// this draws a compact HUD into a 2D canvas, uploads it as a texture and composites it over the 3D frame,
// and feeds wx touches straight into main.js's touch state (__iv.touch).
/* global wx */
import { XEV } from '../../site/expedition.js';
import { CARDS, RAR } from '../../site/draft.js';   // endless / expedition build chips on the result screen
import { MINFO, TAGS } from '../../site/campaign.js';   // mission briefings and type tags (the web title page's #tBrief)
import * as THREE from 'three';
import { explodeAt, WIND, WEAPONS } from '../../site/combat.js';
import { GAME_NAME, AGE, AGE_TEXT, HEALTH, GAME_CLUB } from './config.js';
import { initAds, adMode, adBusy, showRewarded, initShare, shareMission, takeJump } from './ads.js';
import { S, PAL, FONT, unit, inRect, capsule, el, zh, wName, cnOnly, stripTags, money, clock, text, flat, bar, box, circle, panel, button } from './ui.js';
import { initGarage, drawGarage, garageStart, garageMove, garageEnd, garageEnter, garageState } from './garage.js';
import { initExped, drawExped, expedTouch } from './exped.js';
import { initCustom, drawCustom, customTouch, openCustom } from './custom.js';
import { Q, setMode, initQuality, monitor, resetMonitor, thinParticles, blobs } from './quality.js';
import { ENV } from './env.js';
import { WX, saveWX } from './store.js';
import { INTRO, INTRO_KEY, STEPS, OD_STEP } from './intro.js';
import { snapRun, topSources } from './recap.js';
import { settle, frameGoal, unlockPaints } from './progress.js';
import { journalOpen, closeJournal, journalTouch, drawJournal, drawTabs } from './journal.js';
import * as stats from './stats.js';

const iv = () => window.__iv;
let cv, g, tex, scene, cam, mesh, K = 1, frameN = 0, lastState = '', misIdx = 0, redraw = false;
const held = {};   // touch identifier -> button key
const BTN = [
  // one arc around the thumb resting on 右臂: movement on its left, the other weapons above it; all within a thumb's reach
  { k: 'b0', t: '右臂', w: 'R', x: -2.5, y: -2.4, r: 1.2, c: PAL.red },
  { k: 'boost', t: '急闪', s: '推进', x: -5.0, y: -1.3, r: 0.95, c: PAL.cyan },
  { k: 'jump', t: '跳跃', s: '悬浮', x: -4.75, y: -3.5, r: 0.9, c: PAL.cyan },
  { k: 'b2', t: '左臂', w: 'L', x: -3.0, y: -4.95, r: 0.9, c: PAL.red },
  { k: 'e', t: '肩部', w: 'S', x: -1.1, y: -4.95, r: 0.8, c: PAL.amber },
  { k: 'od', t: '超载', x: -4.95, y: -5.35, r: 0.65, c: PAL.amber },
  { k: 'reload', t: '装填', x: -6.75, y: -2.75, r: 0.55, c: PAL.dim },
];
const LOOK_BTN = new Set(['b0', 'b2', 'e', 'jump', 'boost', 'od']);   // a thumb held on these also turns the view when it slides
function btnPos(b) { const u = unit(); return { x: innerWidth + b.x * u, y: innerHeight + b.y * u, r: b.r * u }; }
const pausePos = () => { const u = unit(), c = capsule(); return { x: c.left - 1.6 * u, y: Math.max(0.6 * u, (c.top + c.bottom) / 2), r: 0.44 * u }; };   // left of the capsule, with room for the extra icon some phones add beside it
const hit = (p, x, y, pad = 1.15) => Math.hypot(x - p.x, y - p.y) < p.r * pad;
const STICK_R = 52, RUN_R = 1.4;   // past RUN_R stick radii the mech boosts, so running needs no second thumb
const stickHome = () => ({ x: unit() * 2.3, y: innerHeight - unit() * 2.4 });

// ---------------------------------------------------------------- missions / menus
// story missions in main.js order, with the tutorial first
function missions() {
  const M = iv().MISSIONS;
  const ks = Object.keys(M).filter((k) => k !== 'daily' && !M[k].endless && !M[k].daily && !M[k].range && !M[k].custom && k !== INTRO_KEY);
  return M[INTRO_KEY] ? [INTRO_KEY, ...ks] : ks;
}
function menuRects() {
  const W = innerWidth, H = innerHeight, u = unit();
  return {
    prev: { x: W / 2 - 4.6 * u, y: H * 0.52, r: 0.7 * u },
    next: { x: W / 2 + 4.6 * u, y: H * 0.52, r: 0.7 * u },
    garage: { x: W / 2 - 4.1 * u, y: H * 0.68, w: 3.9 * u, h: 1.15 * u },
    go: { x: W / 2 + 0.2 * u, y: H * 0.68, w: 3.9 * u, h: 1.15 * u },
    daily: { x: W / 2 - 5.2 * u, y: H * 0.82, w: 2.9 * u, h: u },
    exp: { x: W / 2 - 2.1 * u, y: H * 0.82, w: 2.3 * u, h: u },
    endless: { x: W / 2 + 0.4 * u, y: H * 0.82, w: 2.4 * u, h: u },
    cust: { x: W / 2 + 3 * u, y: H * 0.82, w: 2.2 * u, h: u },
    quit: { x: W / 2 - 2.2 * u, y: H * 0.68, w: 4.4 * u, h: 1.15 * u },
    age: { x: 0.5 * u, y: 1.0 * u, w: 2.4 * u, h: 0.62 * u },
  };
}
// ---------------------------------------------------------------- progression: a mission opens once one of the two before it is cleared
const DIFF_CN = { easy: '新兵', normal: '正规', hard: '王牌' };
const cleared = (k) => { const M = iv().MISSIONS[k], b = iv().save.best, p = ((M && M.bestKey) || k) + '.'; return Object.keys(b).some((x) => x.startsWith(p)); };
// special ops at the end of the list: open from the start, like on the web, and clearing one opens nothing else
const SPECIAL = new Set(['antares', 'gorge']);
function frontier() { let f = -1; missions().forEach((k, i) => { if (!SPECIAL.has(k) && cleared(k)) f = i; }); return f; }
const AHEAD = 2;
const isOpen = (i) => i <= frontier() + AHEAD || SPECIAL.has(missions()[i]);
// how many more clears (each opening AHEAD further) until mission i opens
const clearsToOpen = (i) => Math.ceil((i - AHEAD - frontier()) / AHEAD);
const dailyOpen = () => frontier() >= 1;   // after the tutorial and the proving ground
// Resolve once at settlement. The live mission stays unchanged for sharing, stats and replay.
function nextStory(I) {
  if (!I.run.won || xpResult(I) || I.G.wk != null) return null;
  const ks = missions(), idx = ks.indexOf(I.cfg.mission);
  if (idx < 0 || idx + 1 >= ks.length || !isOpen(idx + 1)) return null;
  return ks[idx + 1];
}
function goCurrent() {
  const ks = missions(), i = misIdx % ks.length;
  if (!isOpen(i)) { toast(`尚未解锁 · 再通关 ${clearsToOpen(i)} 场前面的任务`); return; }
  startMission();
}
// two-by-two button grid under a panel (revive / result screens)
function gridRects() {
  const W = innerWidth, H = innerHeight, u = unit(), w = 4.4 * u, h = 1.1 * u, y0 = H * 0.56, x0 = W / 2 - w - 0.2 * u, x1 = W / 2 + 0.2 * u;
  return { a: { x: x0, y: y0, w, h }, b: { x: x1, y: y0, w, h }, c: { x: x0, y: y0 + h + 0.35 * u, w, h }, d: { x: x1, y: y0 + h + 0.35 * u, w, h } };
}

function resultRects() {
  const q = gridRects(), u = unit();
  if (RW.next) {
    q.a.w = 3.2 * u;
    q.b.x = q.a.x + 3.4 * u; q.b.w = 2.8 * u;
    q.replay = { ...q.b, x: q.b.x + 3 * u };
  }
  if (!xpResult(iv())) {
    q.c.w += u; q.d.x += u; q.d.w -= u;
  }
  return q;
}

// ---------------------------------------------------------------- per-run state: rewards, tutorial, stats
const RW = { revived: false, didRevive: false, doubled: false, earned: 0, rank: '', toast: '', toastT: 0, recap: [], logged: false, addCard: false };
const UI = { age: false };   // the 适龄提示 panel is open over the title
// pause-panel volume sliders: main.js keeps the values in its (fake) #vol / #mus inputs and applies them in oninput
// sliders write main.js's (fake) inputs; sens is the look sensitivity (cfg.sens, 0.3-2.5, the web settings page's range)
const VOLS = [{ id: 'vol', t: '音效' }, { id: 'mus', t: '音乐' }, { id: 'sens', t: '灵敏度', min: 0.3, max: 2.5, step: 0.05 }];
const vMin = (r) => r.min || 0, vMax = (r) => (r.max === undefined ? 1 : r.max);
const SL_GAP = 1.0;   // units between rows (three sliders and the impact row fit above the quit button)
let volTouch = null;   // { id: touch identifier, v: slider }
function volRects() {
  const W = innerWidth, H = innerHeight, u = unit(), w = Math.min(W * 0.42, 6.4 * u), x = W / 2 - w / 2 + 0.7 * u;
  return VOLS.map((v, i) => ({ ...v, x, y: H * 0.40 + i * SL_GAP * u, w, h: 0.5 * u, pad: 0.42 * u, lx: x - 0.35 * u }));
}
// impact-frame setting (强 / 弱 不反色 / 关): main.js keeps it in its (fake) #impactSel and applies it in onchange
const IMPACT_OPTS = [{ v: '2', t: '强' }, { v: '1', t: '弱' }, { v: '0', t: '关' }];
function impRects() {
  const z = volRects()[VOLS.length - 1], u = unit(), h = 0.74 * u, gap = 0.18 * u, w = (z.w - 2 * gap) / 3, y = z.y + SL_GAP * u - (h - z.h) / 2;
  return IMPACT_OPTS.map((o, i) => ({ ...o, x: z.x + i * (w + gap), y, w, h, lx: z.lx }));
}
function setImpact(r) { const e = el('impactSel'); if (!e) return; e.value = r.v; if (e.onchange) e.onchange({ target: e }); }
const volHit = (r, x, y) => x >= r.lx - 1.4 * unit() && x <= r.x + r.w + r.pad && y >= r.y - r.pad && y <= r.y + r.h + r.pad;
function setVol(r, x) {
  const k = Math.max(0, Math.min(1, (x - r.x) / r.w)), e = el(r.id), st = r.step || 0.05;
  if (!e) return;
  e.value = String(+(Math.round((vMin(r) + k * (vMax(r) - vMin(r))) / st) * st).toFixed(2));
  if (e.oninput) e.oninput({ target: e });
}
const TU = { on: false, i: 0, stepT: 0, p0: new THREE.Vector3(), od: false, odT: 0 };
function newRun(I) {
  Object.assign(RW, { next: null, revived: false, didRevive: false, doubled: false, earned: 0, rank: '', recap: [], logged: false, addCard: false });
  snapRun(I.G); resetMonitor(); thinParticles(I.G);
  stats.missionStart(I.cfg.mission, I.cfg);
  TU.on = I.cfg.mission === INTRO_KEY; TU.i = 0; TU.stepT = 0; TU.od = false; TU.odT = 0; TU.p0.copy(I.G.player.pos);
}
function logEnd(I, result) {
  if (RW.logged) return; RW.logged = true;
  const top = topSources(I.G, I.run.coreLost ? 'core' : 'player', 1)[0];
  stats.missionEnd(I.cfg.mission, { result, wave: Math.max(0, I.run.wave) + 1, seconds: I.run.t, killer: result === 'win' ? '' : top ? top.kind : '', revived: RW.didRevive });
  if (result === 'win' && I.cfg.mission === INTRO_KEY && !WX.introDone) { WX.introDone = true; saveWX(); }
}
// the death countdown is running and the mech is down: offer one revive per run
function canRevive(I) {
  const p = I.G.player, run = I.run;
  return p && !p.alive && !run.over && !run.won && run.deathT > 0 && run.deathT < 2.2 && !RW.revived && !run.coreLost && !run.trainLost;
}
function doRevive() {
  const I = iv(), G = I.G, p = G.player;
  p.alive = true; p.hp = Math.round(p.maxHp * 0.5); p.en = p.maxEn; p.root.visible = true;
  I.run.deathT = 0; G.blinkInv = 2.5; RW.didRevive = true;                      // 2.5 s of invulnerability to get your bearings
  for (const s of G.shots) if (s.team === 'E') s.life = 0;  // clear incoming fire
  explodeAt(p.center(new THREE.Vector3()), 16, 140, 'P', 1.6, 0x9fe8ff);
  toast('已复活 · 装甲修复 50%');
  I.setState('play');
}
function giveUp() { iv().setState('play'); }   // the death countdown resumes and the mission fails as usual
const adOutcome = (ok) => (adMode() === 'free' ? 'free' : ok ? 'ended' : 'skipped');
const onAd = (kind, ok) => stats.adReward(kind === 'supply' ? 'garage' : iv().cfg.mission, kind, adOutcome(ok));
// result screen: read this run's pay from the result panel main.js just filled in
function readResult(I) {
  RW.next = nextStory(I);
  RW.notes = settle(I, missions(), xpResult(I));
  const h = el('rStats').innerHTML || '';
  const n = (re) => { const m = h.match(re); return m ? +m[1] : 0; };
  RW.earned = n(/击毁报酬<\/span><b class="cr">(\d+) C/) + n(/任务报酬[^<]*<\/span><b class="cr">(\d+) C/);
  RW.rank = el('rRank').textContent || '';
  RW.ct = [...h.matchAll(/class="medal (?:ct|wk)">[^·<]*· ([^<]*)<\/span><b class="medal">\+(\d+) C/g)].map((m) => [m[1], +m[2]]);   // daily contracts finished by this run
  RW.medals = [...h.matchAll(/class="medal">[^·<]*· ([^<]*)<\/span><b class="medal">\+(\d+) C/g)].map((m) => [m[1], +m[2]]);   // medals this run earned
  { const m = /最佳(?:用时|波数)<\/span><b>(.*?)<\/b>/.exec(h); RW.best = m ? stripTags(m[1].replace(/<em>.*?<\/em>/g, '')).trim() : ''; RW.newBest = !!(m && /<em>/.test(m[1])); }   // best time / wave, and whether this run set it
  RW.recap = I.run.won ? [] : topSources(I.G, I.run.coreLost ? 'core' : 'player', 2);
  logEnd(I, I.run.won ? 'win' : 'fail');
  // first real win: ask once to add the game to 我的小程序 (it is how players find it again tomorrow)
  if (I.run.won && I.cfg.mission !== INTRO_KEY && !WX.addTip) { RW.addCard = true; WX.addTip = true; saveWX(); }
}
function doubleReward() {
  const I = iv();
  if (RW.doubled || RW.earned <= 0) return;
  showRewarded((ok) => {
    onAd('double', ok);
    if (!ok) { toast('视频未看完，报酬未翻倍'); return; }
    RW.doubled = true;
    I.save.cr += RW.earned; I.save.earned = (I.save.earned || 0) + RW.earned; I.writeSave();
    toast(`报酬翻倍 · 额外获得 ${RW.earned} 资金`);
  });
}
function toast(s) { RW.toast = s; RW.toastT = 2.6; }
const curMission = () => {
  const I = iv(); if (!I) return null;
  const st = I.state(), k = st === 'title' || st === 'garage' ? missions()[misIdx % missions().length] : I.cfg.mission, M = I.MISSIONS[k];
  return M ? { key: k, name: M.name } : null;
};

function startMission(key) {
  const I = iv(), ks = missions();
  if (key) { const i = ks.indexOf(key); if (i >= 0) misIdx = i; }
  setGarageView(false);
  I.setTouch(true);
  I.start({ mission: key || ks[misIdx % ks.length] });
}
function manualReload() {
  const G = iv().G;
  for (const k of ['R', 'L']) { const w = G.pw[k]; if (w.d.mag && w.ammo < w.d.mag && w.reloadT <= 0) w.reloadT = w.d.reload; }
}
// garage: push the preview mech into the left part of the screen (the list panel covers the right)
function setGarageView(on) {
  const G = iv().G, pass = G.composer && G.composer.passes[0], c = pass && pass.camera; if (!c) return;
  // a sub-view k times the frame zooms out; the offsets put the mech's chest at (0.24 W, 0.42 H)
  const W = innerWidth, H = innerHeight, k = 1.3;
  if (on) c.setViewOffset(W, H, W * (0.5 - 0.24 * k), H * (0.5 - 0.42 * k), W * k, H * k); else if (c.view && c.view.enabled) c.clearViewOffset();
}
// rebuild main.js's hangar lists in place (setState('garage') also resets main.js's own view offset)
function regarage() { iv().setState('garage'); setGarageView(true); }

// ---------------------------------------------------------------- 游戏圈 button: a native button, shown on the title only
let club = null, clubOn = false;
function initClub() {
  if (!GAME_CLUB || typeof wx.createGameClubButton !== 'function') return;
  const u = unit();
  try {
    club = wx.createGameClubButton({ icon: 'white', style: { left: Math.round(0.55 * u), top: Math.round(innerHeight - 1.75 * u), width: 36, height: 36 } });
    club.hide();
  } catch (e) { club = null; }
}
function showClub(on) { if (!club || on === clubOn) return; clubOn = on; if (on) club.show(); else club.hide(); }
const clubPos = () => { const u = unit(); return { x: 0.55 * u + 18, y: innerHeight - 1.75 * u + 18 }; };

// ---------------------------------------------------------------- touch
function onStart(res) {
  const I = iv(); if (!I) return;
  redraw = true;   // the title redraws at 2 Hz when idle; a tap must show at once
  const st = I.state(), T = I.touch;
  for (const t of res.changedTouches) {
    const x = t.clientX, y = t.clientY;
    if (st === 'title') {
      if (splashOn()) continue;
      if (UI.age) { UI.age = false; continue; }   // any tap closes the 适龄提示 panel
      if (journalTouch(I, x, y, misIdx)) return;
      const R = menuRects(), n = missions().length;
      if (hit(R.prev, x, y, 1.6)) misIdx = (misIdx + n - 1) % n;
      else if (hit(R.next, x, y, 1.6)) misIdx = (misIdx + 1) % n;
      else if (inRect(R.go, x, y)) goCurrent();
      else if (inRect(R.garage, x, y)) I.setState('garage');
      else if (inRect(R.daily, x, y)) { if (dailyOpen()) startMission('daily'); else toast('通关「演习场」后开放每日挑战'); }
      else if (inRect(R.exp, x, y)) { if (dailyOpen()) I.setState('exped'); else toast('通关「演习场」后开放远征'); }
      else if (inRect(R.endless, x, y)) { if (dailyOpen()) startMission('endless'); else toast('通关「演习场」后开放无尽防线'); }
      else if (inRect(R.cust, x, y)) { if (dailyOpen()) openCustom(); else toast('通关「演习场」后开放自定义战斗'); }
      else if (inRect(R.age, x, y)) UI.age = true;
      continue;
    }
    if (st === 'garage') { if (!adBusy()) garageStart(t); continue; }
    if (st === 'exped') { expedTouch(x, y); continue; }
    if (st === 'custom') { customTouch(x, y); continue; }
    if (st === 'pause') {
      const ir = impRects().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y - 0.2 * unit() && y <= r.y + r.h + 0.2 * unit());
      if (ir) { setImpact(ir); redraw = true; continue; }
      const vr = volRects().find((r) => volHit(r, x, y));
      if (vr) { volTouch = { id: t.identifier, v: vr }; setVol(vr, x); continue; }
      if (inRect(menuRects().quit, x, y - unit() * 1.6)) { if (xpInRun(I)) I.xp.retreat(); else { logEnd(I, 'quit'); I.setState('title'); } } else I.setState('play');
      continue;
    }
    if (st === 'revive') {
      if (adBusy()) continue;
      const Q = gridRects();
      if (inRect(Q.a, x, y)) { RW.revived = true; showRewarded((ok) => { onAd('revive', ok); if (ok) doRevive(); else { toast('视频未看完，未能复活'); giveUp(); } }); }
      else if (inRect(Q.b, x, y)) { RW.revived = true; giveUp(); }
      continue;
    }
    if (st === 'result') {
      if (adBusy()) continue;
      const Q = resultRects();
      if (inRect(Q.a, x, y)) doubleReward();
      else if (inRect(Q.b, x, y)) shareMission(curMission());
      else if (xpResult(I) && inRect({ x: Q.c.x, y: Q.c.y, w: Q.d.x + Q.d.w - Q.c.x, h: Q.c.h }, x, y)) I.xp.map();   // expedition: claim the reward / back to the map
      else if (RW.next && inRect(Q.c, x, y)) {
        stats.resultAction(I.cfg.mission, 'next', RW.next);
        startMission(RW.next);
      } else if (inRect(Q.replay || Q.c, x, y)) {
        stats.resultAction(I.cfg.mission, 'retry', I.cfg.mission);
        I.setTouch(true); I.start({});
      } else if (inRect(Q.d, x, y)) {
        if (RW.next) misIdx = missions().indexOf(RW.next);
        const dest = RW.earned > 0 ? 'garage' : 'title';
        stats.resultAction(I.cfg.mission, dest, missions()[misIdx]);
        I.setState(dest);
      }
      return;   // ignore other fingers in the same event after changing screens
    }
    if (st === 'draft') {
      const R = draftRects(), i = R.cards.findIndex((r) => inRect(r, x, y)), D = I.draft && I.draft.view();
      if (i >= 0 && D && i < D.cards.length) { I.draft.pick(i); continue; }
      if (D && inRect(R.reroll, x, y)) {
        if (D.rerolls > 0) I.draft.reroll();
        else if (RW.drAdWave !== drKey(I, D) && !adBusy()) { RW.drAdWave = drKey(I, D); showRewarded((ok) => { onAd('reroll', ok); if (ok && I.G.rl && I.G.rl.hand) { I.G.rl.rerolls++; I.draft.reroll(); } else if (!ok) toast('视频未看完，未能重抽'); redraw = true; }); }
      }
      continue;
    }
    if (st !== 'play') continue;
    if (hit(pausePos(), x, y, 1.5)) { I.setState('pause'); continue; }
    const b = BTN.find((bb) => hit(btnPos(bb), x, y));
    if (b) {
      held[t.identifier] = b.k; T.b[b.k] = true; if (b.k === 'reload') manualReload();
      if (LOOK_BTN.has(b.k) && T.look === null) takeLook(T, t, x, y);
      continue;
    }
    if (x < innerWidth * 0.42 && T.stick === null) { T.stick = t.identifier; T.ox = x; T.oy = y; T.mx = T.my = 0; }
    else if (T.look === null || held[T.look]) takeLook(T, t, x, y);   // a free finger takes the view over from one resting on a button
  }
}
let lookT = 0;   // when the view was last dragged
function takeLook(T, t, x, y) { T.look = t.identifier; T.lx = x; T.ly = y; }
function onMove(res) {
  const I = iv(); if (!I) return;
  if (I.state() === 'garage') { for (const t of res.changedTouches) garageMove(t); return; }
  if (I.state() === 'pause') { for (const t of res.changedTouches) if (volTouch && t.identifier === volTouch.id) { setVol(volTouch.v, t.clientX); redraw = true; } return; }
  if (I.state() !== 'play') return;
  const T = I.touch;
  for (const t of res.changedTouches) {
    if (t.identifier === T.stick) {
      let dx = t.clientX - T.ox, dy = t.clientY - T.oy; const L = Math.hypot(dx, dy), far = 1.8 * STICK_R;
      T.runK = L > RUN_R * STICK_R;
      if (L > far) { T.ox += dx * (1 - far / L); T.oy += dy * (1 - far / L); }   // the ring follows a thumb that drifts away, so turning back is immediate
      if (L > STICK_R) { dx *= STICK_R / L; dy *= STICK_R / L; }
      T.mx = dx / STICK_R; T.my = dy / STICK_R;
    } else if (t.identifier === T.look) {
      const dx = t.clientX - T.lx, dy = t.clientY - T.ly, k = 1 + Math.min(0.8, Math.max(0, Math.hypot(dx, dy) - 5) * 0.05);   // slow drags stay precise, a flick turns further
      if (dx || dy) lookT = Date.now();
      T.dx += dx * k; T.dy += dy * k; T.lx = t.clientX; T.ly = t.clientY;
    }
  }
}
function onEnd(res) {
  const I = iv(); if (!I) return;
  if (I.state() === 'garage') { for (const t of res.changedTouches) garageEnd(t); return; }
  if (volTouch && [...res.changedTouches].some((t) => t.identifier === volTouch.id)) volTouch = null;
  const T = I.touch;
  for (const t of res.changedTouches) {
    if (held[t.identifier]) { T.b[held[t.identifier]] = false; delete held[t.identifier]; }
    if (t.identifier === T.stick) { T.stick = null; T.mx = T.my = 0; T.runK = false; }
    if (t.identifier === T.look) T.look = null;
  }
}
// extra touch aim assist while a fire button is held: main.js already drifts the view toward the primary lock;
// a thumb on the fire button cannot also fine-aim, so pull harder, most of all while the other thumb is off the view
function aimAssist(I, dt) {
  const T = I.touch, lt = I.G.lockTarget;
  if (!T.active || !lt || lt.sx === undefined || !(T.b.b0 || T.b.b2 || T.b.auto)) return;
  const ox = (lt.sx - innerWidth / 2) / innerHeight, oy = (lt.sy - innerHeight / 2) / innerHeight;
  const drag = Date.now() - lookT < 160, own = T.b.b0 || T.b.b2;   // the player is steering / holding a trigger; automatic fire alone pulls gently
  const k = (own ? (drag ? 1.0 : 2.4) : (drag ? 0.25 : 1.3)) * (WX.aim ?? 1);   // 设置 -> 辅助瞄准 (0 leaves only main.js's own light drift)
  I.cam.yaw -= ox * 2.2 * k * dt; I.cam.pitch -= oy * 1.6 * k * dt;
}

// automatic fire (设置 -> 自动开火): the right arm shoots by itself while a target is locked (main.js locks only what is in the
// lock circle and in clear sight) and in range. Blades and charged shots need timing, so those stay on the button.
const AUTO_TYPES = new Set(['bullet', 'beam', 'arc', 'plasma', 'flame']);
let runOn = false;
function autoHands(I) {
  const T = I.touch, G = I.G, w = G.pw.R, lt = G.lockTarget, p = G.player;
  let fire = false;
  if (WX.autoFire && T.active && !(I.auto && I.auto.on) && !G.still && !G.gorge && lt && lt.alive && !lt.dying && w && AUTO_TYPES.has(w.d.type)) {
    const reach = w.d.range || (w.d.speed && w.d.life ? w.d.speed * w.d.life * 0.9 : w.d.type === 'arc' || w.d.type === 'flame' ? 40 : 110);
    fire = lt.c.distanceTo(p.pos) < Math.min(130, reach);
  }
  T.b.auto = fire;
  // boosting from the stick stops well before the generator overheats and resumes once it has recovered
  const e = p.en / p.maxEn;
  runOn = !!T.runK && !(p.overheat > 0) && e > (runOn ? 0.22 : 0.5);
  T.b.run = runOn;
}

// ---------------------------------------------------------------- tutorial (新兵训练)
function tutorStep(I, dt) {
  if (!TU.on || I.run.over || !I.G.player.alive) return;
  TU.stepT += dt;
  if (!TU.od && I.G.od && I.G.od.k >= 1 && TU.i >= 2) { TU.od = true; TU.odT = 6; }
  if (TU.odT > 0) { TU.odT -= dt; if (I.G.od && I.G.od.t > 0) TU.odT = 0; }
  const s = STEPS[TU.i];
  if (s && s.done(I, TU)) { TU.i++; TU.stepT = 0; stats.tutorialStep(TU.i); }
}
function drawTutor() {
  const I = iv(); if (!TU.on || I.run.over) return;
  const s = TU.odT > 0 ? OD_STEP : STEPS[TU.i]; if (!s) return;
  const hint = TU.odT > 0 ? s.t : TU.i === 0 && I.save.wxGraduate ? '左手按住摇杆向前推，移动机甲' : TU.i === 0 && TU.stepT > 5 ? '按住左侧圆圈往前推，移动一小段即可'
    : TU.i === 1 && TU.stepT > 6 ? WX.autoFire ? '拖动右侧，把准星移到敌机附近就会自动开火' : '拖动右侧找到目标，按住红色「右臂」持续开火' : s.t;
  const W = innerWidth, H = innerHeight, u = unit(), pulse = 0.5 + 0.5 * Math.sin(frameN * 0.15);
  const by = u * 2.35, fs0 = u * 0.36, tag = `训练 ${Math.min(TU.i + 1, STEPS.length)}/${STEPS.length}`;   // under the vitals, clear of the touch controls
  g.font = `600 ${Math.round(fs0)}px ${FONT}`; const tw = g.measureText(hint).width, room = W * 0.62 - u * 2.1, fs = tw > room ? Math.max(u * 0.22, fs0 * room / tw) : fs0;
  const bw = Math.min(tw, room) + u * 2.1, bx = (W - bw) / 2;
  g.fillStyle = 'rgba(6,14,22,0.66)'; g.fillRect(bx, by - u * 0.38, bw, u * 0.76); g.fillStyle = PAL.amber; g.fillRect(bx, by - u * 0.38, 3, u * 0.76);
  flat(tag, bx + u * 0.25, by, u * 0.28, PAL.amber, 'left', 700);
  flat(hint, bx + u * 1.75, by, fs, PAL.ink, 'left', 600, room);
  // ring the control this step is about
  let q = null;
  if (s.btn === 'stick') { const h0 = stickHome(); q = { x: h0.x, y: h0.y, r: STICK_R }; }
  else if (s.btn) { const b = BTN.find((bb) => bb.k === s.btn); if (b) q = btnPos(b); }
  if (q) circle(q.x, q.y, q.r * (1.12 + 0.12 * pulse), null, `rgba(255,190,80,${0.5 + 0.5 * pulse})`, 3);
}

// ---------------------------------------------------------------- drawing
// rain gorge (site/gorge.js #gorgeHud): distance flown, the slash of the combo, enemies cut in two
function drawGorge(W, H, u) {
  const e = el('hud').children.find((c) => c.id === 'gorgeHud'); if (!e || e.classList.contains('hidden')) return;
  const q = (s) => e.querySelector(s), w = Math.min(240, W * 0.26), x = (W - w) / 2, y = u * 0.42;
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y, w, 3); g.fillStyle = PAL.amber; g.fillRect(x, y, w * (parseFloat(q('.pr i').style.width) || 0) / 100, 3);
  for (const [s, t, ty, sz] of [['.gs', `${q('.gs b').textContent} ${q('.gs i').textContent}`, 0.63, 0.42], ['.gc', q('.gc').textContent, 0.22, 0.7]]) {
    const a = Number(q(s).style.opacity) || 0; if (a <= 0 || (s === '.gc' && el('banner').classList.contains('show'))) continue;   // the banner has that spot
    g.globalAlpha = a; text(t, W / 2, H * ty, u * sz, PAL.amber, 'center', 700); g.globalAlpha = 1;
  }
}
function drawPlay() {
  const I = iv(), G = I.G, run = I.run, W = innerWidth, H = innerHeight, u = unit(), p = G.player, T = I.touch;
  if (!p) return;
  // vitals
  drawStatusFx(W, H);   // damage / frost / acid / storm vignettes, reversed-controls tint, Dazzler white-out (under the HUD)
  const bw = Math.min(210, W * 0.25), bh = Math.max(14, u * 0.4);
  const agOn = p.frame && p.frame.aegis > 0, ag = agOn ? Math.max(0, p.aegis || 0) : 0;   // 神盾背包: shield on top of the armour (main.js #agFill + the +n on #hpTxt)
  bar(u * 0.5, u * 0.45, bw, bh, p.hp / p.maxHp, p.hp / p.maxHp < 0.3 ? PAL.red : PAL.green, '装甲', ag >= 1 ? `${Math.ceil(p.hp)} +${Math.floor(ag)}` : String(Math.ceil(p.hp)));
  if (agOn && ag > 0) { g.fillStyle = 'rgba(110,190,255,0.95)'; const sh = Math.max(3, bh * 0.24); g.fillRect(u * 0.5, u * 0.45 - sh - 2, bw * Math.min(1, ag / p.frame.aegis), sh); }   // a strip just above the armour bar
  bar(u * 0.5, u * 0.45 + bh + 4, bw, bh * 0.75, p.en / p.maxEn, p.overheat > 0 ? PAL.red : PAL.cyan, p.overheat > 0 ? '过热' : '能量');
  if (G.od) bar(u * 0.5, u * 0.45 + bh * 1.75 + 8, bw * 0.6, bh * 0.6, G.od.k, G.od.t > 0 ? '#fff' : PAL.amber, '');
  { const a = el('alt'), s = el('spd'); if (a && s && a.textContent) text(`高 ${a.textContent} m · ${s.textContent} km/h`, u * 0.5 + bw + u * 0.15, u * 0.45 + bh * 1.375 + 4, u * 0.26, PAL.ink, 'left'); }   // altitude matters in several missions (lightning, laser ceiling, radiation), main.js #alt / #spd
  { const wt = el('wingTxt'); if (G.wing && wt && !wt.classList.contains('hidden')) { const t = stripTags(wt.innerHTML || ''); if (t) flat(t, u * 0.5, u * 0.45 + bh * 2.35 + 8 + u * 0.26, u * 0.27, G.wing.alive ? PAL.cyan : PAL.amber, 'left', 600); } }   // hired wingman: armour, or the redeploy countdown
  // wave / time
  const M = I.MISSIONS[I.cfg.mission];
  const nW = M && M.waves ? M.waves.length : 0, pp = pausePos(), tr = pp.x - pp.r - u * 0.3;   // the wave line ends at the pause button
  { const wv = run.range ? '试射场' : run.wave >= 0 ? (nW ? `第 ${run.wave + 1}/${nW} 波` : `第 ${run.wave + 1} 波`) : '';
    // the run's credits (main.js #crTxt) go in the line when it still clears the armour bar (not on 4:3 screens)
    const crs = run.range ? '' : `   ${run.cr || 0} 资金`, full = `${wv}   击毁 ${G.stats.kills}${crs}   ${clock(run.t)}`;
    g.font = `600 ${Math.round(u * 0.36)}px ${FONT}`; const fits = tr - g.measureText(full).width > u * 0.8 + bw;
    text(fits ? full : `${wv}   击毁 ${G.stats.kills}   ${clock(run.t)}`, tr, pp.y, u * 0.34, PAL.ink, 'right');
  }
  const wsub = el('waveSub') ? zh(el('waveSub').textContent) : '';
  if (wsub && (run.wave >= 0 || run.range)) text(wsub, tr, pp.y + u * 0.48, u * 0.28, PAL.amber, 'right');
  // wind (gale mission): arrow = where the wind blows, in screen space
  if (WIND && WIND.on) {
    const sh = G.windShiftT > 0, a = sh ? WIND.next : WIND.a, yaw = I.cam.yaw;
    const wx = Math.cos(a), wz = Math.sin(a), sx = wx * Math.cos(yaw) - wz * Math.sin(yaw), sy = wx * Math.sin(yaw) + wz * Math.cos(yaw);
    const cx = W - 2.2 * u, cy = 1.75 * u, L = 0.45 * u, n = Math.hypot(sx, sy) || 1, dx = sx / n, dy = sy / n;
    circle(cx, cy, 0.62 * u, 'rgba(10,16,24,0.5)', sh ? PAL.amber : PAL.line);
    g.strokeStyle = sh ? PAL.amber : PAL.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - dx * L, cy - dy * L); g.lineTo(cx + dx * L, cy + dy * L);
    g.lineTo(cx + dx * L * 0.35 - dy * L * 0.45, cy + dy * L * 0.35 + dx * L * 0.45); g.moveTo(cx + dx * L, cy + dy * L); g.lineTo(cx + dx * L * 0.35 + dy * L * 0.45, cy + dy * L * 0.35 - dx * L * 0.45); g.stroke();
    text(sh ? '风向将变' : '风向', cx - 0.85 * u, cy, u * 0.28, sh ? PAL.amber : PAL.dim, 'right');
  }
  // boss
  if (!el('bossBox').classList.contains('hidden') && G.boss && G.boss.alive) {
    const w = Math.min(520, W * 0.46), x = (W - w) / 2, y = u * 1.35;
    text(cnOnly(el('bossName').textContent), W / 2, y - u * 0.32, u * 0.34, PAL.amber);
    bar(x, y, w, u * 0.26, G.boss.hp / G.boss.maxHp, PAL.red, '');
  }
  // objective bar: reactor / convoy integrity, uplink or data-download progress (main.js's #coreBox)
  const cbx = el('coreBox');
  if (!cbx.classList.contains('hidden')) {
    const bossOn = !el('bossBox').classList.contains('hidden') && G.boss && G.boss.alive;
    const nm = cnOnly(el('coreName').textContent);
    const k = (parseFloat((el('coreBar').firstElementChild.style.width || '0')) || 0) / 100;
    const low = el('coreBar').classList.contains('low'), w = Math.min(420, W * 0.34), x = (W - w) / 2, y = bossOn ? u * 2.15 : u * 1.4;
    bar(x, y, w, u * 0.24, k, low ? PAL.red : cbx.classList.contains('hit') && frameN % 6 < 3 ? '#fff' : PAL.amber, '');
    text(`${nm}  ${el('corePct').textContent || ''}`, W / 2, y - u * 0.3, u * 0.3, low ? PAL.red : PAL.amber);
  }
  { const bossOn = !el('bossBox').classList.contains('hidden') && G.boss && G.boss.alive, coreOn = !cbx.classList.contains('hidden');
    const ty = coreOn ? (bossOn ? u * 2.75 : u * 2.0) : bossOn ? u * 2.0 : u * 1.6;
    drawStatusTags(G, W, u, TU.on && !run.over ? Math.max(ty, u * 3.05) : ty); }   // below the training bar (u * 1.63-2.47) while it shows
  if (G.gorge) drawGorge(W, H, u);
  // banner / hint (mirrors main.js's DOM text)
  const bn = el('banner');
  const busy = I.state() === 'revive' || I.state() === 'pause' || I.state() === 'draft';   // those panels have their own title
  if (bn.classList.contains('show') && !busy) {
    let [t1, t2] = stripTags(bn.innerHTML).split('\n').map((s) => (s = zh(s)) && cnOnly(s));
    if (!t1) { t1 = t2; t2 = ''; }
    const by = TU.on ? H * 0.36 : H * 0.3;
    // fit both lines to 90% of the width (a dropped English title promotes a long subtitle to the headline)
    const fit = (t, sz, wt) => { g.font = `${wt} ${Math.round(sz)}px ${FONT}`; const w = g.measureText(t).width; return w > W * 0.9 ? sz * W * 0.9 / w : sz; };
    if (t1) text(t1, W / 2, by, fit(t1, u * 0.8, 700), bn.classList.contains('warn') ? PAL.red : PAL.ink, 'center', 700);
    if (t2) text(t2, W / 2, by + u * 0.75, fit(t2, u * 0.36, 600), PAL.dim);
  }
  const hn = el('hint'), ht = zh(hn.textContent);
  if (!hn.classList.contains('hidden') && ht && !TU.on && !busy) text(ht, W / 2, H * 0.78, u * 0.32, PAL.amber);
  // weapons
  // each slot's status is the one main.js writes into #weapons (.am, per frame: ammo, RELOAD, READY ×n, LOCKED, CHARGE, REPAIR...),
  // put into Chinese by slotZh(); anything it does not know falls back to ammo / reload / cooldown worked out here
  const wrow = (el('weapons') || {}).children || [];
  const wst = {}; ['R', 'L', 'S'].forEach((k, i) => { const w = G.pw[k]; if (!w) return; const own = w.reloadT > 0 ? '装填中' : w.d.mag ? `${w.ammo}/${w.d.mag}` : w.cd > 0 ? `${w.cd.toFixed(1)} 秒` : '就绪';
    const am = wrow[i] ? slotZh(wrow[i].querySelector('.am').textContent, w) : null; wst[k] = am || own; });   // drawn on each weapon's own button
  drawMarkers(u);   // lock boxes, off-screen arrows, objective labels
  // reticle
  circle(W / 2, H / 2, u * 0.22, null, 'rgba(255,255,255,0.75)', 1.5);
  { let ch = 0; for (const s of ['R', 'L']) { const w = G.pw[s]; if (w && w.d.type === 'charge') ch = Math.max(ch, w.chargeT / w.d.charge); }   // RG-9 rail charge (main.js #chargeArc)
    if (ch > 0) { g.strokeStyle = ch >= 1 ? '#fff' : PAL.cyan; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, H / 2, u * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ch)); g.stroke(); } }
  g.fillStyle = '#fff'; g.fillRect(W / 2 - 1, H / 2 - 1, 2, 2);
  if (I.state() === 'revive') return;   // the revive panel's buttons sit where the battle controls are
  // stick
  const sh = stickHome();
  if (T.stick !== null) { circle(T.ox, T.oy, STICK_R, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.35)'); circle(T.ox + T.mx * STICK_R, T.oy + T.my * STICK_R, STICK_R * 0.42, 'rgba(95,227,255,0.45)', '#fff', 1.5); }
  else { circle(sh.x, sh.y, STICK_R, null, 'rgba(255,255,255,0.18)'); text('移动', sh.x, sh.y, u * 0.3, PAL.dim); }
  if (T.stick !== null) { g.setLineDash && g.setLineDash([5, 7]); circle(T.ox, T.oy, STICK_R * RUN_R, null, T.b.run ? PAL.cyan : 'rgba(255,255,255,0.22)', T.b.run ? 2.5 : 1.2); g.setLineDash && g.setLineDash([]); if (T.b.run) text('冲刺', T.ox, T.oy - STICK_R * RUN_R - u * 0.28, u * 0.28, PAL.cyan); }
  // buttons
  for (const b of BTN) {
    const q = btnPos(b), auto = b.k === 'b0' && !!T.b.auto, on = !!T.b[b.k] || auto, w = b.w && G.pw[b.w];
    const ready = b.k !== 'od' || (G.od && G.od.k >= 1);
    circle(q.x, q.y, q.r, on ? 'rgba(255,255,255,0.3)' : 'rgba(8,14,22,0.42)', ready ? b.c : PAL.off, on ? 3 : 1.8);
    let sub = b.s || '', col = PAL.dim;
    if (w) {
      sub = G.gorge && b.k === 'b0' ? '挥刀' : wst[b.w] || '';
      // a ring that fills while the weapon reloads or cools down, and shows the rounds left otherwise
      const re = w.reloadT > 0 && w.d.reload ? 1 - w.reloadT / w.d.reload : w.cd > 0.4 && w.d.cd ? 1 - w.cd / w.d.cd : -1, am = w.d.mag ? w.ammo / w.d.mag : 1, k = re >= 0 ? re : am;
      if (re >= 0) circle(q.x, q.y, q.r * 0.99, 'rgba(4,8,12,0.35)');
      if (k < 1 && k > 0) { g.beginPath(); g.arc(q.x, q.y, q.r * 0.88, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.strokeStyle = re >= 0 ? PAL.amber : am < 0.25 ? PAL.red : 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.stroke(); }
      col = re >= 0 ? PAL.amber : am < 0.25 ? PAL.red : PAL.ink;
    } else if (b.k === 'od' && G.od && G.od.k < 1) { sub = `${Math.floor(G.od.k * 100)}%`; g.beginPath(); g.arc(q.x, q.y, q.r * 0.9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * G.od.k); g.strokeStyle = PAL.amber; g.lineWidth = 2.5; g.stroke(); }
    text(b.t, q.x, q.y - (sub ? q.r * 0.17 : 0), Math.max(11, q.r * 0.42), ready ? PAL.ink : PAL.dim);
    if (sub) { const sz = Math.max(10, q.r * 0.26); g.font = `600 ${Math.round(sz)}px ${FONT}`; const sw = g.measureText(sub).width, mx = q.r * 1.55; text(sub, q.x, q.y + q.r * 0.36, sw > mx ? Math.max(8, sz * mx / sw) : sz, col); }
  }
  circle(pp.x, pp.y, pp.r, 'rgba(10,16,24,0.5)', PAL.line); text('II', pp.x, pp.y, pp.r * 0.8);
  if (I.state() === 'play') drawTutor();
}
// the saved expedition, read once per title visit (main.js loads G.xp when the map opens)
let xpCache = null, xpCacheT = 0;
function xpSaved(I) { if (I.G.xp) return I.G.xp; if (Date.now() - xpCacheT > 1500) { xpCacheT = Date.now(); try { xpCache = JSON.parse(localStorage.getItem('ironvanguard.xp.v1') || 'null'); } catch (e) { xpCache = null; } } return xpCache; }
const xpInRun = (I) => !!(I.xp && I.xp.inRun && I.xp.inRun());
const xpReward = (I) => !!(I.G.xp && I.G.xp.pend && I.state() === 'draft');
const xpResult = (I) => !!(I.xp && I.xp.result && I.xp.result());
function drawTitle() {
  const I = iv(), W = innerWidth, H = innerHeight, u = unit(), ks = missions(), k = ks[misIdx % ks.length], M = I.MISSIONS[k];
  if (journalOpen()) {
    drawJournal(I, ks, misIdx, isOpen, cleared, i => { misIdx = i; closeJournal(); },
      () => { closeJournal(); garageState.tab = 'frame'; I.setState('garage'); });
    return;
  }
  panel(GAME_NAME, '横屏操作 · 左侧摇杆移动 · 右侧拖动转视角');
  const R = menuRects(), i = misIdx % ks.length, open = isOpen(i), done = cleared(k);
  text(`${M.name}${done ? ' ✓' : ''}`, W / 2, H * 0.48, u * 0.6, open ? PAL.amber : PAL.dim, 'center', 700);
  const MI = MINFO[k] || (k === INTRO_KEY ? { b: '约一分钟的上手关：跟着提示学会移动、射击、跳跃与推进，打掉三座炮台、一小队无人机和一台步行机。' } : null);   // briefing (wx_intro is this build's own, not in MINFO): up to two lines between the arrows, so a new player knows what this mission asks before sortieing
  if (MI && MI.b) {
    const fs = u * 0.27, ls = wrapLines(MI.b, 9.2 * u - 2 * 0.7 * u - 0.5 * u, fs);
    if (ls.length > 2) { ls.length = 2; ls[1] = ls[1].slice(0, -1) + '…'; }
    ls.forEach((t, j) => text(t, W / 2, H * 0.535 + j * u * 0.36, fs, open ? PAL.ink : PAL.dim, 'center', 500));
  }
  circle(R.prev.x, R.prev.y, R.prev.r, 'rgba(10,20,28,0.8)', PAL.line); text('‹', R.prev.x, R.prev.y - 2, R.prev.r * 1.3);
  circle(R.next.x, R.next.y, R.next.r, 'rgba(10,20,28,0.8)', PAL.line); text('›', R.next.x, R.next.y - 2, R.next.r * 1.3);
  // challenge modifiers switched on in the hangar (main.js's #tMods chips): say so, they make every sortie harder
  const mods = Array.from(el('tMods').children || []).filter((c) => c.classList && c.classList.contains('on') && !c.classList.contains('forced')).length;
  const sub = !open ? `再通关 ${clearsToOpen(i)} 场前面的任务解锁` : k === INTRO_KEY ? '新手先打这一关' : `难度 ${DIFF_CN[I.cfg.diff] || ''}${mods ? ` · 挑战词条 ${mods} 个` : ''} · 可在机库更改`;
  const tg = MI && TAGS[MI.t] ? `${TAGS[MI.t][0]}${MI.t2 && TAGS[MI.t2] ? ' / ' + TAGS[MI.t2][0] : ''} · ` : '';
  text(`${i + 1} / ${ks.length} · ${tg}${sub}`, W / 2, H * 0.607, u * 0.28, open ? PAL.dim : PAL.red);   // a little lower: clear of a two-line briefing
  button(R.garage, '机库', PAL.amber);
  button(R.go, open ? '出击' : '未解锁', open ? PAL.cyan : PAL.off);
  // daily challenge: today's seeded map / enemies / boss
  const D = I.MISSIONS.daily, dk = D && D.bestKey ? Object.keys(I.save.best).some((x) => x.startsWith(D.bestKey + '.')) : false;
  const dEnv = D ? (D.desc.split(' · ')[1] || '') : '';
  fitButton(R.daily, dailyOpen() ? `每日挑战 · ${dEnv}${dk ? ' ✓' : ''}` : '每日挑战 · 未开放', dailyOpen() ? PAL.amber : PAL.off, 0.38);
  const xs = I.xp && I.xp.load ? xpSaved(I) : null;
  fitButton(R.exp, !dailyOpen() ? '远征 · 未开放' : xs && !xs.over ? `继续远征 ${xs.path.length}/12` : '远征', dailyOpen() ? PAL.cyan : PAL.off, 0.38);
  const bestWave = I.save.best['endless.' + I.cfg.diff] || 0;
  fitButton(R.endless, !dailyOpen() ? '无尽 · 未开放' : bestWave ? `无尽 · ${bestWave} 波` : '无尽防线', dailyOpen() ? PAL.cyan : PAL.off, 0.38);
  fitButton(R.cust, dailyOpen() ? '自定义战斗' : '自定义 · 未开放', dailyOpen() ? PAL.cyan : PAL.off, 0.38);
  text(money(I.save.cr), u * 0.5, u * 0.6, u * 0.34, PAL.amber, 'left', 700);
  const mc = (el('btnMedals').textContent || '').replace(/^\S+\s*/, '');
  if (mc) text(`勋章 ${mc}`, W - 0.5 * u, H - 0.5 * u, u * 0.28, PAL.dim, 'right');
  drawTabs();
  drawAgeBadge(R.age);
  if (club) { const c = clubPos(); circle(c.x, c.y, 19, 'rgba(10,20,28,0.6)', PAL.line); text('游戏圈', c.x, c.y + 30, u * 0.24, PAL.dim); }   // the native icon sits on the ring
  if (UI.age) drawAgePanel();
}
// lock boxes, off-screen arrows and objective labels: main.js keeps them as pooled DOM nodes (#locks .lock / .primary,
// #marks .mark [.boss .obj .core] with left / top / rotate(), #marks .objm text labels), positioned in innerWidth / innerHeight
// pixels, which are this canvas's own units in this build; hidden ones have style.display 'none'
const px = (v) => parseFloat(v) || 0;
const MARK_COL = { boss: '#ff8a1a', obj: '#ffd23a', core: '#5fe3ff' };
function drawMarkers(u) {
  for (const d of (el('locks') || {}).children || []) {
    if (d.style.display === 'none') continue;
    const pr = d.classList.contains('primary'), r = (pr ? 23 : 17) * Math.max(0.8, u / 60), x = px(d.style.left), y = px(d.style.top);
    g.strokeStyle = pr ? PAL.red : PAL.amber; g.lineWidth = pr ? 2 : 1.5; g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.stroke();
  }
  g.globalAlpha = 1;
  for (const d of (el('marks') || {}).children || []) {
    if (d.style.display === 'none') continue;
    const x = px(d.style.left), y = px(d.style.top);
    if (d.classList.contains('objm')) {   // objective label (beacon, zone, terminal...): main.js's own text, Chinese in this build
      const t = zh(d.textContent || ''); if (!t) continue;
      const fs = u * 0.26; g.font = `600 ${Math.round(fs)}px ${FONT}`; const w = g.measureText(t).width + u * 0.3;
      box({ x: x - w / 2, y: y - u * 0.2, w, h: u * 0.4 }, 'rgba(20,14,4,0.55)', PAL.amber, 1);
      flat(t, x, y, fs, PAL.amber, 'center', 600);
      continue;
    }
    if (!d.classList.contains('mark')) continue;
    const k = d.classList.contains('boss') ? 'boss' : d.classList.contains('obj') ? 'obj' : d.classList.contains('core') ? 'core' : '';
    const m = /rotate\(([-\d.e]+)rad\)/.exec(d.style.transform || ''), a = m ? +m[1] : 0, s = (k ? 1.25 : 1) * Math.max(0.8, u / 60);
    g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = k ? 1 : 0.8; g.fillStyle = MARK_COL[k] || PAL.red;
    g.beginPath(); g.moveTo(0, -7 * s); g.lineTo(7 * s, 6 * s); g.lineTo(-7 * s, 6 * s); g.closePath(); g.fill(); g.restore();
  }
}
// status layers main.js drives as DOM overlays (index.html #hurt / #frostVig / #acidVig / #stormVig / #scram / #dazzle):
// it writes their style.opacity every frame, so the canvas draws the same vignettes from those numbers
const VIGS = [['hurt', 0.5, 'rgba(255,30,10,0.55)', null], ['frostVig', 0.38, 'rgba(150,210,255,0.4)', 'rgba(225,245,255,0.7)'],
  ['acidVig', 0.4, 'rgba(150,200,40,0.42)', 'rgba(200,230,60,0.5)'], ['stormVig', 0.35, 'rgba(150,70,255,0.5)', 'rgba(60,255,200,0.45)'],
  ['scram', 0.5, 'rgba(70,210,30,0.4)', null]];
function layerOp(id) { const e = el(id), v = e && e.style ? parseFloat(e.style.opacity) : 0; return v > 0 ? Math.min(1, v) : 0; }
function drawStatusFx(W, H) {
  const R = Math.hypot(W, H) / 2;
  for (const [id, r0, c1, c2] of VIGS) {
    const a = layerOp(id); if (!a) continue;
    const gr = g.createRadialGradient(W / 2, H / 2, R * r0, W / 2, H / 2, R);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(c2 ? 0.75 : 1, c1); if (c2) gr.addColorStop(1, c2);
    g.globalAlpha = a; g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (id === 'scram') { g.fillStyle = 'rgba(124,255,42,0.12)'; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2); }   // controls reversed: green scan lines
  }
  { const od = el('odFx'); if (od && od.classList.contains('on')) {   // overdrive: orange glow round the edges (#odFx.on)
    const gr = g.createRadialGradient(W / 2, H / 2, R * 0.62, W / 2, H / 2, R); gr.addColorStop(0, 'rgba(255,130,30,0)'); gr.addColorStop(1, 'rgba(255,130,30,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H); } }
  { const a = layerOp('glare'), m = a && /at ([-\d.]+)% ([-\d.]+)%/.exec(el('glare').style.background || ''); if (m) {   // Mirage Flats: looking into the low sun (#glare, centred where main.js projects it)
    const cx = W * +m[1] / 100, cy = H * +m[2] / 100, r = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(255,252,240,0.98)'); gr.addColorStop(0.16, 'rgba(255,246,222,0.6)'); gr.addColorStop(0.45, 'rgba(255,240,210,0.12)'); gr.addColorStop(0.7, 'rgba(255,240,210,0)');
    g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = a; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); } }
  const dz = layerOp('dazzle'); if (dz) { g.globalAlpha = dz; g.fillStyle = '#f6f9ff'; g.fillRect(0, 0, W, H); }   // Dazzler flash: white-out under the HUD
  g.globalAlpha = 1;
}
// the status tags under the top bars: #flareTag (one line per mission: solar flare, blinded, cloaked, webbed, ball, wanted level,
// sabotage charges...), the watchtower's spotted tag and the Jammer's ECM warning (those two are static HTML, so their text is here)
function drawStatusTags(G, W, u, y) {
  const tags = [], ft = el('flareTag'), ma = el('mAlert');
  if (ma && !ma.classList.contains('hidden')) { const n = /×(\d+)/.exec(ma.textContent || ''); tags.push([`导弹来袭 ×${n ? n[1] : 1} · 推进急闪`, PAL.red]); }   // incoming enemy missiles (main.js counts them)
  if (ft && ft.style.display === 'block') { const t = zh(ft.textContent || ''); if (t) tags.push([t, ft.classList.contains('safe') ? PAL.cyan : PAL.amber]); }
  if (G.spotT > 0 && G.player.alive) tags.push(['已被发现 · 炮击来袭', PAL.red]);
  if (G.jammed && G.player.alive) tags.push(['ECM 干扰 · 锁定失效', PAL.red]);
  for (const [t, c] of tags) {
    const fs = u * 0.3; g.font = `600 ${Math.round(fs)}px ${FONT}`;
    const tw = Math.min(W * 0.8, g.measureText(t).width), pw = tw + u * 0.6, ph = u * 0.5;
    box({ x: W / 2 - pw / 2, y: y - ph / 2, w: pw, h: ph }, 'rgba(20,12,6,0.6)', c, 1);
    flat(t, W / 2, y, fs, c, 'center', 600, W * 0.8);
    y += ph + u * 0.12;
  }
}
// weapon slot status from main.js's English HUD text; null when it is something this table does not know
const SLOT_ZH = { RELOAD: '装填中', READY: '就绪', FIRE: '发射中', ACTIVE: '启动中', HOOKED: '已钩住', STASIS: '时滞', SMOKE: '烟幕', REPAIR: '维修', DRAIN: '汲取',
  BURN: '加力', CHARGE: '蓄能', REFLECT: '偏转', SENTRY: '炮塔', DECOY: '诱饵', LOCKED: '锁死', EN: '能量' };
function slotZh(t, w) {
  t = String(t == null ? '' : t).trim(); if (!t) return null;
  if (/^\d+$/.test(t)) return w.d.mag ? `${t}/${w.d.mag}` : t;   // rounds left
  if (/^\d+\.\d$/.test(t)) return `${t} 秒`;   // cooldown
  const m = t.match(/^([A-Z]+)(.*)$/); if (!m || !SLOT_ZH[m[1]]) return null;
  const rest = m[2].trim();
  return SLOT_ZH[m[1]] + (rest ? ' ' + rest : '') + (m[1] === 'LOCKED' ? ' 秒' : '');
}
// a button whose label shrinks to fit (the title's bottom row holds three)
function fitButton(r, label, col, size) {
  g.font = `700 ${Math.round(r.h * size)}px ${FONT}`;
  const w = g.measureText(label).width, k = w > r.w * 0.88 ? (r.w * 0.88) / w : 1;
  button(r, label, col, size * k);
}
// 适龄提示: a badge on the title and boot screens; tapping it opens the full text
function drawAgeBadge(r) {
  const u = unit();
  box(r, 'rgba(20,60,30,0.85)', '#6fdc8c', 2);
  text(`${AGE}+`, r.x + 0.5 * u, r.y + r.h / 2, r.h * 0.5, '#e8ffe8', 'center', 800);
  text('适龄提示', r.x + 1.55 * u, r.y + r.h / 2, u * 0.24, '#bff0c8', 'center', 600);
}
// greedy line wrap by measured width (CJK text has no spaces to break at)
function wrap(s, maxW, size, weight = 500) {
  g.font = `${weight} ${Math.round(size)}px ${FONT}`;
  const out = []; let cur = '';
  for (const ch of s) { if (cur && g.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch.trim(); } else cur += ch; }
  if (cur) out.push(cur);
  return out;
}
function drawAgePanel() {
  const W = innerWidth, H = innerHeight, u = unit(), w = Math.min(W * 0.84, 17 * u), fs = u * 0.27, lh = u * 0.44;
  const lines = AGE_TEXT.flatMap((s, j) => wrap(`${j + 1}. ${s}`, w - u, fs).map((t, k) => (k ? `    ${t}` : t)));
  const h = 1.5 * u + lines.length * lh + 0.9 * u, x = (W - w) / 2, y = Math.max(4, (H - h) / 2);
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, W, H);
  box({ x, y, w, h }, 'rgba(8,16,22,0.96)', '#6fdc8c', 2);
  text(`适龄提示 · ${AGE} 周岁以上`, W / 2, y + 0.65 * u, u * 0.42, PAL.ink, 'center', 800);
  lines.forEach((t, j) => flat(t, x + 0.5 * u, y + 1.45 * u + j * lh, fs, PAL.dim, 'left', 500));
  text('点击任意位置关闭', W / 2, y + h - 0.45 * u, u * 0.24, PAL.dim);
}
// ---------------------------------------------------------------- boot screen: 健康游戏忠告, 适龄提示, download progress
const SPL = { t0: Date.now(), min: 3000 };   // the notice stays up at least 3 s even when the package is cached
const splashOn = () => Date.now() - SPL.t0 < SPL.min;
function drawSplash() {
  const W = innerWidth, H = innerHeight, u = unit(), I = window.__iv, L = window.__MA_LOAD || { p: 0, phase: '载入中' };
  const ready = I && I.state && I.state() !== 'loading', le = el('loading'), err = le && /载入失败/.test(le.innerHTML || '');
  g.fillStyle = '#070c12'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(95,227,255,0.06)'; for (let x = 0; x < W; x += u) g.fillRect(x, 0, 1, H);
  text(GAME_NAME, W / 2, H * 0.3, u * 1.1, PAL.ink, 'center', 800);
  text('科幻机甲动作射击', W / 2, H * 0.3 + u * 0.95, u * 0.34, PAL.dim);
  const p = ready ? 1 : L.p, bw = Math.min(W * 0.46, 14 * u);
  bar((W - bw) / 2, H * 0.53, bw, u * 0.2, p, err ? PAL.red : PAL.cyan, '');
  const ph = err ? '载入失败，请检查网络后重新打开' : ready ? '准备就绪' : L.p >= 1 ? '解析模型与场景' : `${L.phase} ${Math.round(L.p * 100)}%`;
  text(ph, W / 2, H * 0.53 + u * 0.6, u * 0.3, err ? PAL.red : PAL.dim);
  text('健康游戏忠告', W / 2, H - 1.75 * u, u * 0.3, PAL.ink, 'center', 700);
  HEALTH.forEach((s, j) => text(s, W / 2, H - (1.15 - j * 0.5) * u, u * 0.28, PAL.dim));
  drawAgeBadge(menuRects().age);
}
// before main.js reaches the title there is no game frame (and so no afterRender): draw the boot screen ourselves
function splashLoop() {
  const I = window.__iv;
  if (I && I.G && I.G.renderer && I.state() !== 'loading') return;   // afterRender takes over
  if (I && I.G && I.G.renderer) {
    g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    drawSplash(); tex.needsUpdate = true;
    const r = I.G.renderer; r.setRenderTarget(null); r.render(scene, cam);
  }
  requestAnimationFrame(splashLoop);
}
function drawPause() {
  { const pm = zh((el('pMis') || {}).textContent || ''); panel('已暂停', pm ? `${pm} · 点击空白处继续` : '点击空白处继续'); }   // main.js #pMis: mission · difficulty (· weekly op)
  const VR = volRects(), IR = impRects(), u = unit(), a = VR[0], z = IR[0];
  box({ x: a.lx - 1.3 * u, y: a.y - 0.42 * u, w: a.x + a.w - a.lx + 3.5 * u, h: z.y + z.h - a.y + 0.84 * u }, 'rgba(8,14,20,0.82)', PAL.line);
  const ie = el('impactSel'), iv0 = String((ie && ie.value) || '2');
  text('冲击帧', z.lx, z.y + z.h / 2, VR[0].h * 0.8, PAL.ink, 'right', 700);
  for (const r of IR) { const on = r.v === iv0; box(r, on ? 'rgba(95,227,255,0.22)' : 'rgba(10,20,28,0.8)', on ? PAL.cyan : PAL.line); text(r.t, r.x + r.w / 2, r.y + r.h / 2, r.h * 0.5, on ? PAL.ink : PAL.dim, 'center', 700); }
  for (const r of VR) {
    const e = el(r.id), v = +(e && e.value) || 0, k = Math.max(0, Math.min(1, (v - vMin(r)) / (vMax(r) - vMin(r))));
    text(r.t, r.lx, r.y + r.h / 2, r.h * 0.8, PAL.ink, 'right', 700);
    bar(r.x, r.y, r.w, r.h, k, PAL.cyan, null, null);
    circle(r.x + r.w * k, r.y + r.h / 2, r.h * 0.62, PAL.ink, PAL.cyan);
    text(r.max ? `${v.toFixed(2)}×` : `${Math.round(k * 100)}%`, r.x + r.w + r.pad + 0.2 * unit(), r.y + r.h / 2, r.h * 0.7, PAL.dim, 'left', 600);
  }
  const r = menuRects().quit; button({ ...r, y: r.y + unit() * 1.6 }, xpInRun(iv()) ? '撤退（装甲 −30%）' : '返回标题', xpInRun(iv()) ? PAL.red : PAL.amber, xpInRun(iv()) ? 0.36 : 0.42);
}
const VID = () => (adMode() === 'video' ? '▶ ' : '');   // the ▶ mark means "this button plays a video"
// endless draft (main.js state 'draft'): three cards from __iv.draft.view(), tap one; the button rerolls
function draftRects() {
  const W = innerWidth, H = innerHeight, u = unit(), gap = 0.35 * u, w = Math.min((W - 3 * u - 2 * gap) / 3, 6.4 * u), h = 4.3 * u, x0 = W / 2 - (3 * w + 2 * gap) / 2, y = H * 0.24 + 1.45 * u;
  return { cards: [0, 1, 2].map((i) => ({ x: x0 + i * (w + gap), y, w, h })), reroll: { x: W / 2 - 2.6 * u, y: y + h + 0.4 * u, w: 5.2 * u, h: 0.95 * u } };
}
function wrapLines(str, maxW, size, weight = 500) {   // Chinese wraps per character
  g.font = `${weight} ${Math.round(size)}px ${FONT}`;
  const out = []; let cur = '';
  for (const ch of String(str)) { if (g.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ch.trim() ? ch : ''; } else cur += ch; }
  if (cur) out.push(cur);
  return out;
}
const drKey = (I, D) => (xpReward(I) ? 'xp' + I.G.xp.path.length : D.wave);   // one video reroll per wave / per expedition reward
function drawDraft() {
  const I = iv(), D = I.draft && I.draft.view();
  if (!D) { panel('选择强化'); return; }
  const xt = xpReward(I) ? I.G.xp.pend.tier : null, xev = xt && I.G.xp.pend.ev && XEV[I.G.xp.pend.ev];   // event stops name the encounter
  panel('选择强化', xt ? `远征奖励 · ${xev ? xev.zh + (xt === 'elite' ? '：必有史诗' : '') : xt === 'boss' ? '头目：史诗与换装' : xt === 'elite' ? '精英：必有史诗' : '战斗'} · 点一张卡` : `第 ${D.wave} 波完成${D.boss ? ' · 头目奖励：史诗与换装' : ''} · 点一张卡`);
  const R = draftRects(), u = unit();
  D.cards.forEach((c, i) => {
    const r = R.cards[i], pad = 0.3 * u, tw = r.w - 2 * pad;
    box(r, 'rgba(12,20,28,0.94)', c.col, 2);
    g.fillStyle = c.col; g.fillRect(r.x, r.y, r.w, 0.12 * u);
    flat(`${c.tag} · ${c.rar}`, r.x + pad, r.y + 0.5 * u, 0.28 * u, c.col, 'left', 700, tw);
    flat(c.r === 'w' ? wName(cnOnly(c.name)) : c.name, r.x + pad, r.y + 1.1 * u, 0.46 * u, PAL.ink, 'left', 800, tw);
    const lines = wrapLines(zh(c.d), tw, 0.3 * u).slice(0, 5);
    lines.forEach((ln, j) => flat(ln, r.x + pad, r.y + 1.75 * u + j * 0.42 * u, 0.3 * u, PAL.dim, 'left', 500, tw));
    if (c.max && c.max <= 5) for (let j = 0; j < c.max; j++) {
      const q = { x: r.x + pad + j * 0.34 * u, y: r.y + r.h - 0.48 * u, w: 0.22 * u, h: 0.22 * u };
      box(q, j < c.lv ? c.col : j === c.lv ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.3)', c.col, 1);
    }
    if (c.lv) flat(`等级 ${c.lv} → ${c.lv + 1}`, r.x + r.w - pad, r.y + r.h - 0.37 * u, 0.26 * u, PAL.dim, 'right', 600, tw);
  });
  const fresh = RW.drAdWave !== drKey(I, D);
  const lab = D.rerolls > 0 ? `重抽（剩 ${D.rerolls} 次）` : fresh ? `${VID()}重抽一次` : '重抽次数已用完';
  button(R.reroll, lab, D.rerolls > 0 || fresh ? PAL.cyan : PAL.off, 0.4);
  if (D.build.length) flat('已有：' + D.build.map((b) => `${b.name}${b.n > 1 ? '×' + b.n : ''}`).join(' · '), innerWidth / 2, R.reroll.y + R.reroll.h + 0.45 * u, 0.26 * u, PAL.dim, 'center', 500, innerWidth - 2 * u);
}
function drawRevive() {
  panel('机体损毁', adMode() === 'video' ? '看一段视频，原地复活并修复 50% 装甲（每局一次）' : '原地复活并修复 50% 装甲（每局一次）');
  const Q = gridRects();
  button(Q.a, `${VID()}复活`, PAL.cyan);
  button(Q.b, '放弃', PAL.dim);
}
function drawResult() {
  const I = iv(), W = innerWidth, H = innerHeight, u = unit(), Q = resultRects();
  const bst = RW.best && RW.best !== '—' ? ` · ${RW.newBest ? '新纪录 ' : '最佳 '}${RW.best}` : '';
  // endless never ends in a win: name it like the web (LINE BROKEN) and say how many waves held, which is its score
  const held = I.run.endless ? `坚守 ${Math.max(0, I.run.wave)} 波 · ` : '';
  panel(I.run.won ? '任务完成' : I.run.retreat ? '已撤退' : I.run.endless ? '防线失守' : '任务失败', `${held}用时 ${clock(I.run.t)} · 击毁 ${I.G.stats.kills}${bst}`);
  const got = RW.earned * (RW.doubled ? 2 : 1);
  text(`${RW.rank && I.run.won ? `评级 ${RW.rank} · ` : ''}获得 ${got} 资金${RW.doubled ? '（已翻倍）' : ''} · 持有 ${I.save.cr}`, W / 2, H * 0.42, u * 0.4, PAL.amber);
  if (RW.recap.length) {   // how you lost
    const who = I.run.coreLost ? `${(I.G.core && I.G.core.label) || '目标'}主要被` : '主要伤害来自';
    text(`${who}：${RW.recap.map((r) => `${r.name} ${r.dmg}`).join(' · ')}`, W / 2, H * 0.49, u * 0.32, PAL.red);
  }
  { const ex = [...(RW.medals || []).map((m) => [`新勋章「${m[0]}」`, m[1]]), ...(RW.ct || [])];   // medals, daily contracts and weekly ops this run finished
    const nm = (RW.medals || []).length, nc = (RW.ct || []).length, what = ex.length <= 2 ? ex.map((c) => c[0]).join('、') : [nm ? `新勋章 ${nm} 枚` : '', nc ? `委托 / 周常 ${nc} 项` : ''].filter(Boolean).join(' · ');
    if (ex.length) flat(`本局完成：${what} · +${ex.reduce((a, c) => a + c[1], 0)} 资金`, W / 2, H * 0.372, u * 0.27, PAL.amber, 'center', 600, W * 0.9); }
  if (!RW.recap.length && !xpResult(I)) {
    const hint = RW.notes.length ? RW.notes.join(' · ') : I.run.endless ? '下次目标 · 坚守 ' + ((I.save.best['endless.' + I.cfg.diff] || 0) + 1) + ' 波' : frameGoal(I.save);
    flat(hint, W/2, H*0.49, u*0.34, RW.notes.length ? PAL.green : PAL.cyan, 'center', 700, Math.min(12*u, W*0.92));
  }
  const canDouble = !RW.doubled && RW.earned > 0;
  fitButton(Q.a, canDouble ? `${VID()}报酬翻倍` : '报酬翻倍', canDouble ? PAL.amber : PAL.off, 0.38);
  button(Q.b, '分享给好友', PAL.dim, 0.36);
  if (xpResult(I)) {
    const seg = (el('rSub').textContent || '').split(' · '), i0 = seg.findIndex((t) => /远征|任务失败/.test(t)), line = i0 < 0 ? '' : seg.slice(i0).join(' · ');
    if (line) text(line, W / 2, H * 0.49 + (RW.recap.length ? u * 0.5 : 0), u * 0.3, PAL.cyan);
    button({ x: Q.c.x, y: Q.c.y, w: Q.d.x + Q.d.w - Q.c.x, h: Q.c.h }, el('rExp').textContent || '返回远征', PAL.amber);
  } else {
    if (RW.next) {
      button(Q.replay, '重玩本关', PAL.dim, 0.36);
      fitButton(Q.c, '下一关 · ' + I.MISSIONS[RW.next].name, PAL.cyan, 0.42);
    } else button(Q.c, I.run.won ? '重玩本关' : '立即重试', PAL.cyan);
    button(Q.d, RW.earned > 0 ? '去机库' : '返回标题', PAL.dim);
  }
  drawBuild(I.G.rl, Q.d.y + Q.d.h + 0.32 * u, 2);
  if (RW.addCard) flat('首胜！点右上角「···」添加到我的小程序，明天继续挑战', W/2, u*0.72, u*0.29, PAL.amber, 'center', 600, W*0.68);
  if (RW.notes.length && (RW.recap.length || xpResult(I))) flat(RW.notes.join(' · '), W/2, u*1.12, u*0.32, PAL.green, 'center', 700, W*0.85);
}
// the endless / expedition card build (main.js #rBuild chips): one chip per card in the order first taken, ×n when stacked,
// border in the card's rarity colour; centred rows below the result buttons, the overflow counted on the last chip
function drawBuild(rl, y0, maxRows) {
  if (!rl || !rl.picks || !rl.picks.length) return;
  const u = unit(), W = innerWidth, fs = u * 0.24, h = u * 0.42, gap = u * 0.12, pad = u * 0.16, maxW = W * 0.86, ids = [];
  for (const k of rl.picks) { const id = typeof k === 'object' ? 'w:' + k.w : k; if (!ids.includes(id)) ids.push(id); }
  g.font = `600 ${Math.round(fs)}px ${FONT}`;
  const chips = ids.map((id) => {
    if (id.startsWith('w:')) { const w = WEAPONS[id.slice(2)]; return [w ? wName(cnOnly(w.name)) : id.slice(2), RAR.w.col]; }
    const C = CARDS[id], n = rl.picks.filter((x) => x === id).length;
    return C ? [`${C.name}${n > 1 ? ' ×' + n : ''}`, RAR[C.r] ? RAR[C.r].col : PAL.dim] : null;
  }).filter(Boolean).map(([t, c]) => ({ t, c, w: g.measureText(t).width + 2 * pad }));
  const rows = [[]]; let rw = 0;
  for (const c of chips) { if (rw + c.w > maxW && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push(c); rw += c.w + gap; }
  if (rows.length > maxRows) {   // keep what fits and say how many more
    const left = rows.slice(maxRows).reduce((a, r) => a + r.length, 0); rows.length = maxRows; const last = rows[maxRows - 1];
    last.push({ t: `+${left}`, c: PAL.dim, w: g.measureText(`+${left}`).width + 2 * pad });
    let more = left; while (last.length > 1 && last.reduce((a, c) => a + c.w + gap, 0) > maxW) { last.splice(last.length - 2, 1); more++; last[last.length - 1].t = `+${more}`; }
  }
  flat('本局构筑', W / 2, y0, fs, PAL.dim, 'center', 600);
  rows.forEach((r, j) => {
    let x = W / 2 - (r.reduce((a, c) => a + c.w + gap, 0) - gap) / 2; const y = y0 + u * 0.32 + j * (h + gap);
    for (const c of r) { box({ x, y, w: c.w, h }, 'rgba(8,14,20,0.8)', c.c, 1.5); flat(c.t, x + c.w / 2, y + h / 2, fs, PAL.ink, 'center', 600); x += c.w + gap; }
  });
}
function drawToast(dt) {
  if (RW.toastT <= 0) return;
  RW.toastT -= dt;
  const W = innerWidth, H = innerHeight, u = unit();
  g.globalAlpha = Math.min(1, RW.toastT * 2);
  g.font = `600 ${Math.round(u * 0.34)}px ${FONT}`;
  const w = Math.min(W * 0.9, g.measureText(RW.toast).width + u * 1.2);
  g.fillStyle = 'rgba(8,14,20,0.9)'; g.fillRect((W - w) / 2, H * 0.12 - u * 0.4, w, u * 0.8);
  text(RW.toast, W / 2, H * 0.12, u * 0.34, PAL.ink);
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- per-frame composite
let prevSt = 'loading', booted = false;
function boot(I) {   // once main.js is up: tutorial mission, quality tier, first-launch difficulty, where the title opens
  booted = true;
  if (!I.MISSIONS[INTRO_KEY]) I.MISSIONS[INTRO_KEY] = INTRO;
  I.G.wkOpen = (k) => { const i = missions().indexOf(k); return k !== INTRO_KEY && i >= 0 && isOpen(i); };   // weekly ops follow this build's unlock order
  if (unlockPaints(I, missions()).length) I.writeSave();
  initQuality();
  if (!WX.diffInit) {   // brand-new players start on 新兵 (half damage taken); returning web-save players keep theirs
    if (!Object.keys(I.save.best).length && !(I.save.earned > 0)) I.cfg.diff = 'easy';
    WX.diffInit = true; saveWX();
  }
  const ks = missions(), f = frontier();
  misIdx = Math.min(ks.length - 1, Math.max(0, f + 1));   // open on the next mission to play
}
function afterRender(dt = 1 / 60) {
  const I = iv();
  let st = I.state();
  if (st === 'loading') { prevSt = st; return; }
  if (!booted) boot(I);
  const splash = splashOn() && st === 'title';
  showClub(st === 'title' && !splash && !UI.age && !journalOpen());
  if (st === 'title' && !splash) {
    const m = takeJump(), ks = missions();
    if (m && Object.hasOwnProperty.call(I.MISSIONS, m)) { closeJournal(); const i = ks.indexOf(m); if (i >= 0) misIdx = i; startMission(m); st = I.state(); }   // opened from a share card
    else if (!WX.introDone && !(I.save.earned > 0) && !stats.summary().length) { startMission(INTRO_KEY); st = I.state(); }               // first launch: tutorial
  }
  // state transitions
  if (st === 'title' && prevSt === 'exped' && unlockPaints(I, missions()).length) { I.writeSave(); toast('新涂装已解锁 · 到机甲收藏查看'); }
  if (st === 'play' && !['play', 'pause', 'revive', 'draft'].includes(prevSt)) newRun(I);
  if (st === 'result' && prevSt !== 'result') readResult(I);
  if ((st === 'garage') !== (prevSt === 'garage')) { setGarageView(st === 'garage'); if (st === 'garage') garageEnter(); }
  if (st === 'play') {
    if (canRevive(I)) { I.setState('revive'); st = 'revive'; }
    else { tutorStep(I, dt); autoHands(I); aimAssist(I, dt); const m = monitor(); if (m) toast(m); }
  }
  if (st !== 'loading') blobs(I.G);
  prevSt = st;
  frameN++;
  const dirty = st !== lastState || st !== 'title' || journalOpen() || splash || redraw || frameN % 30 === 0 || RW.toastT > 0;
  if (dirty && (frameN % 2 === 0 || st !== lastState || redraw)) {
    redraw = false;   // redraw at ~30 Hz, the texture upload is the cost
    lastState = st;
    g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    if (st === 'play') drawPlay();
    else if (st === 'pause') { drawPlay(); drawPause(); }
    else if (st === 'revive') { drawPlay(); drawRevive(); }
    else if (st === 'draft') { if (!xpReward(I)) drawPlay(); else { g.fillStyle = 'rgba(4,8,12,0.6)'; g.fillRect(0, 0, innerWidth, innerHeight); } drawDraft(); }
    else if (st === 'exped') drawExped();
    else if (st === 'custom') drawCustom();
    else if (splash) drawSplash();
    else if (st === 'title') drawTitle();
    else if (st === 'garage') drawGarage();
    else if (st === 'result') drawResult();
    else panel('加载中');
    drawToast(dt * 2);   // drawn every other frame
    tex.needsUpdate = true;
  }
  const r = I.G.renderer, ac = r.autoClear;
  r.autoClear = false; r.setRenderTarget(null); r.render(scene, cam); r.autoClear = ac;
}

function resize() {
  K = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(innerWidth * K); cv.height = Math.round(innerHeight * K);
  if (tex) { tex.dispose(); tex.image = cv; tex.needsUpdate = true; }
}

export function initHud() {
  cv = document.createElement('canvas'); g = cv.getContext('2d'); S.g = g; resize();
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  scene.add(mesh);
  const wait = () => { if (window.__iv && window.__iv.G) { window.__iv.G.afterRender = afterRender; } else setTimeout(wait, 50); };
  wait();
  requestAnimationFrame(splashLoop);
  // touches first, and each host service on its own: one that throws on some phone must not leave a game that draws but ignores every tap
  wx.onTouchStart(onStart); wx.onTouchMove(onMove); wx.onTouchEnd(onEnd); wx.onTouchCancel(onEnd);
  for (const f of [initAds, () => initShare(curMission), initClub]) { try { f(); } catch (e) { console.warn('service init failed:', e && (e.message || e.errMsg) || e); } }
  initGarage({ iv, g: () => g, startMission, goCurrent, regarage, missionName: () => (curMission() || {}).name || '', toast, showRewarded, adMode, onAd });
  initExped({ iv, g: () => g, toast, wrapLines });
  initCustom({ iv, g: () => g, toast, wrapLines });
  window.__ivwx = { setQ: setMode, Q, stats, WX, RW, TU, UI, SPL, ENV, BTN, btnPos, pausePos, frontier, isOpen, club: () => club, GS: garageState };   // test / DevTools hooks
  addEventListener('resize', resize);
}
