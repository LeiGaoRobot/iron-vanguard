// Canvas expedition map for the WeChat build. main.js keeps the run (G.xp) and does the sorties, rewards and saving;
// its buildExp() writes into the fake DOM, which nothing shows here. This screen draws the map from G.xp and calls
// the __iv.xp hooks (sel / go / take / quit / end), so the rules stay main.js's own.
import { routeHint } from './progress.js';
import { PAL, FONT, unit, inRect, zh, wName, text, flat, box, button, circle, bar, capsule } from './ui.js';
import { XNODE, XSEC, XCOLS, XEV, XAFFIX, XRELIC, XRNODE, xSecOf, xLinked } from '../../site/expedition.js';
import { WEAPONS } from '../../site/combat.js';
import { CARDS } from '../../site/draft.js';

let ctx = null;   // { iv, g, toast, wrapLines }
const XS = { quitT: 0 };
export function initExped(c) { ctx = c; }

const DIFF_CN = { easy: '新兵', normal: '正规', hard: '王牌' };
const wn = (k) => (WEAPONS[k] ? wName(WEAPONS[k].name) : k);
const noCode = (s) => String(s || '').replace(/\b[A-Z]{1,3}-?\d+\w*\s+/g, '');   // 'RF-7 步枪' -> '步枪'
const st = () => ctx.iv().xp.state();
const reach = (x) => (x && !x.pend && !x.visit && !x.over ? ctx.iv().xp.reach() : []);
const has = (arr, n) => arr.some((q) => q.c === n.c && q.l === n.l);

function rects() {
  const W = innerWidth, H = innerHeight, u = unit(), m = 0.6 * u;
  const bh = 0.95 * u, by = H - bh - 0.35 * u, bw = Math.min(4.2 * u, (W - 2 * m - 0.6 * u) / 3);
  return {
    map: { x: m + 0.4 * u, y: 1.95 * u, w: W - 2 * m - 0.8 * u, h: 2.5 * u },
    info: { x: m, y: 4.85 * u, w: W - 2 * m, h: by - 4.85 * u - 0.75 * u },
    back: { x: m, y: by, w: bw, h: bh },
    quit: { x: W / 2 - bw / 2, y: by, w: bw, h: bh },
    go: { x: W - m - bw, y: by, w: bw, h: bh },
  };
}
function nodePos(R, c, l) { return { x: R.map.x + ((c + 0.5) / XCOLS) * R.map.w, y: R.map.y + (0.16 + l * 0.34) * R.map.h }; }
const nodeR = (n) => unit() * (n.type === 'boss' ? 0.48 : 0.36);
function optRects(R, n) {
  const u = unit(), gap = 0.25 * u, y = R.info.y + 0.85 * u, h = Math.max(1.2 * u, R.info.h - 0.95 * u), w = (R.info.w - (n - 1) * gap) / n;
  return Array.from({ length: n }, (_, i) => ({ x: R.info.x + i * (w + gap), y, w, h }));
}
function goLabel(x, sel) {
  if (!x) return '开始远征';
  if (x.over) return '结束远征';
  if (x.pend) return '领取奖励';
  if (x.visit) return '';
  return sel ? (sel.m ? '出击' : '进入') : '出发';
}

// ---------------------------------------------------------------- drawing
export function drawExped() {
  const I = ctx.iv(), g = ctx.g(), W = innerWidth, H = innerHeight, u = unit(), R = rects(), x = st();
  g.fillStyle = 'rgba(4,8,12,0.78)'; g.fillRect(0, 0, W, H);
  const nc = x ? Math.min(XCOLS - 1, x.at.c + 1) : 0, sec = xSecOf(nc);
  // header
  text('远征', R.back.x + 0.1 * u, 0.62 * u, 0.62 * u, PAL.ink, 'left', 800);
  const sub = x ? `${XSEC[sec].zh} · ${x.week ? `本周航线 ${x.week.slice(5)} · ` : ''}${DIFF_CN[x.diff] || ''}${x.asc ? ` · Lv ${x.asc}` : ''}` : '三段航线 · 十二站 · 机体被击毁即结束';
  const sx = R.back.x + 1.75 * u, fit = (str, size, maxW, w) => { g.font = `${w} ${Math.round(size)}px ${FONT}`; const m = g.measureText(str).width; return m > maxW ? Math.max(size * 0.6, size * maxW / m) : size; };
  if (x) {
    const bw = 2.6 * u, bx = Math.min(W - 0.6 * u, capsule().left - 0.2 * u) - bw, st = `进度 ${x.path.length}/${XCOLS} · 重抽 ${x.rerolls} · 本次资金 ${x.cr}`;
    bar(bx, 0.44 * u, bw, 0.36 * u, x.hpK, x.hpK < 0.3 ? PAL.red : PAL.green, '装甲', `${Math.round(x.hpK * 100)}%`);
    const stS = fit(st, 0.28 * u, (bx - 0.3 * u - sx) * 0.55, 600); g.font = `600 ${Math.round(stS)}px ${FONT}`; const stW = g.measureText(st).width;   // narrow screens (4:3): shrink rather than overlap
    text(st, bx - 0.3 * u, 0.62 * u, stS, PAL.dim, 'right');
    text(sub, sx, 0.66 * u, fit(sub, 0.3 * u, bx - 0.6 * u - stW - sx, 600), PAL.dim, 'left');
  } else text(sub, sx, 0.66 * u, 0.3 * u, PAL.dim, 'left');
  // sectors
  XSEC.forEach((S, i) => {
    const x0 = R.map.x + (i * (XCOLS / XSEC.length) / XCOLS) * R.map.w, w = R.map.w / XSEC.length, on = x && i === sec && !x.over;
    flat(S.zh, x0 + w / 2, 1.42 * u, 0.26 * u, on ? PAL.ink : PAL.dim, 'center', on ? 700 : 500, w - 0.4 * u);
    g.fillStyle = on ? PAL.amber : 'rgba(95,227,255,0.25)'; g.fillRect(x0 + 0.25 * u, 1.66 * u, w - 0.5 * u, on ? 2 : 1);
  });
  if (!x) { drawLegend(R); drawIntro(R); }
  else { drawMap(R, x); drawInfo(R, x); }
  // buttons
  button(R.back, '返回标题', PAL.dim, 0.4);
  if (!x) button(R.quit, '本周航线', PAL.cyan, 0.4);   // same map for everyone this week, on 正规
  if (x && !x.over) button(R.quit, Date.now() - XS.quitT < 3000 ? '再点一次确认' : '放弃远征', Date.now() - XS.quitT < 3000 ? PAL.red : PAL.dim, 0.4);
  const sel = x && reach(x).find((n) => { const s = I.xp.selected(); return s && s.c === n.c && s.l === n.l; });
  const gl = goLabel(x, sel);
  if (gl) button(R.go, gl, x && !x.over && !x.pend && !sel ? PAL.off : PAL.amber, 0.42);
}
function drawLegend(R) {
  const u = unit(), ks = Object.keys(XNODE), step = R.map.w / ks.length;
  const log = ctx.iv().xp.log().slice(0, 3);   // recent runs under the legend
  log.forEach((ln, j) => flat(j ? ln : '最近远征 · ' + ln, R.map.x + R.map.w / 2, R.map.y + (1.75 + j * 0.3) * u, 0.22 * u, j ? PAL.dim : '#9fb4c4', 'center', 500, R.map.w));
  ks.forEach((k, i) => {
    const N = XNODE[k], cx = R.map.x + step * (i + 0.5), cy = log.length ? R.map.y + 0.5 * u : R.map.y + R.map.h * 0.45;
    circle(cx, cy, 0.42 * u, 'rgba(10,16,22,0.95)', N.col, 2);
    text(N.g, cx, cy, 0.36 * u, N.col, 'center', 700);
    text(N.zh, cx, cy + 0.8 * u, 0.28 * u, PAL.dim);
  });
}
function lines(s, w, size, n) { return ctx.wrapLines(s, w, size).slice(0, n); }
function drawIntro(R) {
  const I = ctx.iv(), u = unit(), c = I.cfg, best = I.save.best['xp.' + c.diff] || 0, pad = 0.3 * u;
  box(R.info, 'rgba(10,18,26,0.86)', 'rgba(255,194,74,0.6)', 1.5);
  flat(`新远征 · ${DIFF_CN[c.diff] || ''}难度`, R.info.x + pad, R.info.y + 0.4 * u, 0.3 * u, PAL.amber, 'left', 700);
  const A = I.xp.ascInfo();   // ascension: the title row's right half cycles the level
  flat(A.max ? `远征等级 Lv ${A.sel} ▸（点此切换，已解锁 Lv ${A.max}）` : '通关一次远征解锁「远征等级」',
    R.info.x + R.info.w - pad, R.info.y + 0.4 * u, 0.26 * u, A.max ? '#ff8a5a' : PAL.dim, 'right', A.max ? 700 : 500, R.info.w * 0.5);
  const t = '从三条航线中挑路线：战斗与精英任务后三选一强化卡，维修站修理装甲，军械库更换武器，事件站随机遭遇。每段终点是头目任务，最后一站是头目连战。机体被击毁远征即结束；任务目标失败没有奖励，装甲 −30%。';
  lines(t, R.info.w - 2 * pad, 0.28 * u, A.sel ? 2 : 3).forEach((ln, j) => flat(ln, R.info.x + pad, R.info.y + 0.88 * u + j * 0.42 * u, 0.28 * u, PAL.ink, 'left', 500));
  if (A.sel) flat(`Lv ${A.sel}：${A.rules} · 通关奖金 +${A.sel * 15}%`, R.info.x + pad, R.info.y + 0.88 * u + 2 * 0.42 * u, 0.26 * u, '#ff8a5a', 'left', 500, R.info.w - 2 * pad);
  const wk = I.xp.weekInfo();
  flat(`本周航线 ${wk.id}：这一周所有人同一张图、同样的事件，固定正规难度，每周一换 · 本周最佳 ${wk.best >= XCOLS ? '通关' : wk.best + '/' + XCOLS}`,
    R.info.x + pad, R.info.y + R.info.h - 0.85 * u, 0.26 * u, PAL.cyan, 'left', 500, R.info.w - 2 * pad);
  flat(`出发配装：${wn(c.R)} · ${wn(c.L)} · ${wn(c.S)}（可在机库更改）· 最佳 ${best >= XCOLS ? '通关' : best + '/' + XCOLS}${I.save.xpWins ? ` · 已通关 ${I.save.xpWins} 次` : ''}`,
    R.info.x + pad, R.info.y + R.info.h - 0.35 * u, 0.26 * u, PAL.dim, 'left', 500, R.info.w - 2 * pad);
}
function drawMap(R, x) {
  const I = ctx.iv(), g = ctx.g(), u = unit(), rc = reach(x), sel = I.xp.selected();
  const done = (n) => has(x.path, n);
  // links
  for (let c = 0; c + 1 < x.cols.length; c++) for (const a of x.cols[c]) for (const b of x.cols[c + 1]) {
    if (!xLinked(a, b)) continue;
    const p = nodePos(R, a.c, a.l), q = nodePos(R, b.c, b.l), walked = done(a) && done(b), live = x.at.c === a.c && x.at.l === a.l && has(rc, b);
    g.strokeStyle = walked ? PAL.amber : live ? 'rgba(230,245,255,0.75)' : 'rgba(160,190,210,0.18)'; g.lineWidth = walked ? 3 : 2;
    g.setLineDash(live && !walked ? [5, 4] : []); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
  }
  // the first column is reached from the start
  if (x.at.c < 0) for (const n of rc) { const q = nodePos(R, n.c, n.l); g.strokeStyle = 'rgba(230,245,255,0.5)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(R.map.x - 0.3 * u, nodePos(R, 0, 1).y); g.lineTo(q.x, q.y); g.stroke(); }
  g.setLineDash([]);
  const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 260);
  for (const col of x.cols) for (const n of col) {
    const N = XNODE[n.type], p = nodePos(R, n.c, n.l), r = nodeR(n), go = has(rc, n), isSel = go && sel && sel.c === n.c && sel.l === n.l;
    const fail = x.path.some((q) => q.f && q.c === n.c && q.l === n.l), lost = x.lostAt && x.lostAt.c === n.c && x.lostAt.l === n.l, here = x.at.c === n.c && x.at.l === n.l;
    g.globalAlpha = go || here || lost ? 1 : done(n) ? 0.7 : 0.35;
    const vis = x.visit && x.visit.c === n.c && x.visit.l === n.l;
    if (vis) g.globalAlpha = 1;
    if (go || vis) circle(p.x, p.y, r * (isSel || vis ? 1.45 : 1.18 + 0.1 * pulse), isSel || vis ? 'rgba(255,255,255,0.12)' : null, N.col, isSel || vis ? 3 : 1.5);
    circle(p.x, p.y, r, fail ? 'rgba(90,20,16,0.95)' : done(n) ? N.col : 'rgba(10,16,22,0.95)', lost ? PAL.red : N.col, 2);
    text(N.g, p.x, p.y, r * 0.95, done(n) && !fail ? '#0b1116' : fail ? '#ff8a7a' : N.col, 'center', 700);
    const ax = n.type === 'elite' && !done(n) && I.xp.affix(n.c, n.l);   // affix badge on elites still ahead
    if (ax && XAFFIX[ax]) { const ga = g.globalAlpha; g.globalAlpha = Math.max(ga, 0.9); circle(p.x + r * 0.85, p.y - r * 0.85, r * 0.55, '#ff8a5a', '#10161c', 1.5); text(XAFFIX[ax].g, p.x + r * 0.85, p.y - r * 0.85, r * 0.68, '#10161c', 'center', 700); g.globalAlpha = ga; }
    if (here) { g.setLineDash([3, 3]); circle(p.x, p.y, r * 1.35, null, 'rgba(255,255,255,0.8)', 1.5); g.setLineDash([]); }
    g.globalAlpha = 1;
  }
}
function drawInfo(R, x) {
  const I = ctx.iv(), u = unit(), pad = 0.3 * u, ix = R.info.x + pad, iw = R.info.w - 2 * pad;
  box(R.info, 'rgba(10,18,26,0.86)', null);
  const cardKeys = x.picks.filter((k) => typeof k !== 'object');
  const cnt = {}; for (const k of cardKeys) cnt[k] = (cnt[k] || 0) + 1;   // card names with stacks, in the order taken (flat() cuts the line with …)
  const cards = Object.keys(cnt).map((k) => (CARDS[k] ? CARDS[k].name : k) + (cnt[k] > 1 ? '×' + cnt[k] : '')).join('、');
  const build = `配装：${wn(x.lo.R)} · ${wn(x.lo.L)} · ${wn(x.lo.S)}${cardKeys.length ? ` · 强化 ${cardKeys.length} 张：${cards}` : ''}${(x.relics || []).length ? ` · 遗物：${x.relics.map((k) => XRELIC[k].zh).join('、')}` : ''}`;
  if (x.over) {
    const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, best = I.save.best['xp.' + x.diff] || 0;
    flat(x.won ? '远征完成' : x.abandoned ? '远征已放弃' : '远征失败', ix, R.info.y + 0.4 * u, 0.32 * u, x.won ? PAL.amber : PAL.red, 'left', 800);
    flat(`推进 ${x.won ? XCOLS : x.path.length}/${XCOLS} 站${x.lostAt && I.MISSIONS[x.lostAt.m] ? ' · 倒在「' + I.MISSIONS[x.lostAt.m].name + '」' : ''}`, ix, R.info.y + 0.98 * u, 0.42 * u, PAL.ink, 'left', 700, iw);
    flat(`任务 ${x.missions}${x.fails ? `（失败 ${x.fails}）` : ''}${x.bounties ? ` · 悬赏 ${x.bounties}` : ''} · 击毁 ${x.kills} · 作战时间 ${fmt(x.t)} · 资金 ${x.cr} · 最佳 ${best >= XCOLS ? '通关' : best + '/' + XCOLS}`, ix, R.info.y + 1.55 * u, 0.28 * u, PAL.dim, 'left', 500, iw);
    flat(build, ix, R.info.y + R.info.h - 0.35 * u, 0.26 * u, PAL.dim, 'left', 500, iw);
    return;
  }
  if (x.pend) {
    flat('待领取', ix, R.info.y + 0.4 * u, 0.3 * u, PAL.amber, 'left', 700);
    flat(`${x.pend.ev && XEV[x.pend.ev] ? XEV[x.pend.ev].zh : '任务奖励'}：三选一强化${x.pend.tier === 'boss' ? '（头目：史诗与换装）' : x.pend.tier === 'elite' ? (x.pend.ev ? '（必有史诗）' : '（精英：必有史诗）') : ''}`, ix, R.info.y + 1.0 * u, 0.42 * u, PAL.ink, 'left', 700, iw);
    flat(build, ix, R.info.y + R.info.h - 0.35 * u, 0.26 * u, PAL.dim, 'left', 500, iw);
    return;
  }
  if (x.visit) {
    const N = XNODE[x.visit.type] || XRNODE, os = I.xp.opts(), Q = optRects(R, os.length);
    const E = x.visit.type === 'event' && XEV[x.visit.ev];
    flat(E ? `${N.zh} · ${E.zh} · ${E.d}` : `${N.zh} · ${x.visit.type === 'repair' ? '选一项' : x.visit.type === 'relic' ? '选一件遗物带完整趟远征，每件都有代价，也可以不拿' : x.visit.type === 'shop' ? `用机库资金买一项（现有 ${I.save.cr} C），也可以离开` : '选一把武器换上，或者不换'}`, ix, R.info.y + 0.4 * u, 0.3 * u, N.col, 'left', 700, iw);
    os.forEach((o, i) => {
      const r = Q[i], c = o.col || N.col, tw = r.w - 0.4 * u;
      ctx.g().globalAlpha = o.off ? 0.45 : 1;
      box(r, 'rgba(20,30,38,0.95)', c, 1.5); ctx.g().fillStyle = c; ctx.g().fillRect(r.x, r.y, 0.1 * u, r.h);
      flat(wName(noCode(o.t)), r.x + 0.3 * u, r.y + 0.38 * u, 0.32 * u, PAL.ink, 'left', 700, tw);
      lines(zh(noCode(o.d)) || noCode(o.d), tw, 0.24 * u, Math.max(1, Math.floor((r.h - 0.7 * u) / (0.34 * u)))).forEach((ln, j) => flat(ln, r.x + 0.3 * u, r.y + 0.8 * u + j * 0.34 * u, 0.24 * u, PAL.dim, 'left', 500, tw));
      ctx.g().globalAlpha = 1;
    });
    return;
  }
  const s = I.xp.selected(), n = s && reach(x).find((q) => q.c === s.c && q.l === s.l);
  if (!n) { flat(routeHint(x, reach(x)), ix, R.info.y + 1.34 * u, 0.35 * u, PAL.amber, 'left', 700, iw); flat('点地图上闪烁的站点，选择下一站', ix, R.info.y + 0.5 * u, 0.32 * u, PAL.dim, 'left', 600, iw); flat(build, ix, R.info.y + R.info.h - 0.35 * u, 0.26 * u, PAL.dim, 'left', 500, iw); return; }
  const N = XNODE[n.type];
  flat(routeHint(x, reach(x)), ix+iw, R.info.y + 0.4*u, 0.28*u, PAL.amber, 'right', 600, iw*0.65);
  flat(`${N.zh}${n.c === XCOLS - 1 ? ' · 终点' : ''}`, ix, R.info.y + 0.4 * u, 0.3 * u, N.col, 'left', 700, iw);
  if (n.m && I.MISSIONS[n.m]) {
    const M = I.MISSIONS[n.m], sc = I.xp.scale(n);
    flat(M.name, ix, R.info.y + 0.95 * u, 0.42 * u, PAL.ink, 'left', 800, iw);
    if (n.axLine) flat(n.axLine, ix, R.info.y + 1.48 * u, 0.26 * u, '#ff8a5a', 'left', 600, iw);   // elite affix replaces the description line
    else if (n.bqLine) flat(n.bqLine.replace(/(\d+) C\b/g, '$1 资金'), ix, R.info.y + 1.48 * u, 0.26 * u, '#ffe07a', 'left', 600, iw);   // so does a bounty condition
    else lines(zh(M.desc) || M.desc, iw, 0.26 * u, 1).forEach((ln) => flat(ln, ix, R.info.y + 1.48 * u, 0.26 * u, PAL.dim, 'left', 500, iw));
    const rw = n.type === 'boss' ? '史诗 + 换装 · 修复 30% · 重抽 +1' : n.type === 'elite' ? '必有史诗的三选一 · 额外资金' : n.type === 'bounty' ? '三选一强化（达成悬赏升为精英级）' : '三选一强化';
    flat(`敌方耐久 ×${sc.hp.toFixed(2)} · 敌方伤害 ×${sc.dmg.toFixed(2)} · 奖励：${rw}`, ix, R.info.y + 1.95 * u, 0.26 * u, PAL.amber, 'left', 500, iw);
  } else flat(n.type === 'event' ? '未知遭遇：补给、交易或冒险，进去才知道。不用作战。' : n.type === 'repair' ? '修理装甲、换取重抽，或者出售零件换资金。' : n.type === 'shop' ? `用机库资金买强化卡或整备装甲（现有 ${I.save.cr} C），也可以不买。` : '三把你没有的武器任选其一换上，也可以不换。', ix, R.info.y + 0.98 * u, 0.32 * u, PAL.ink, 'left', 500, iw);
  flat(build, ix, R.info.y + R.info.h - 0.35 * u, 0.26 * u, PAL.dim, 'left', 500, iw);
}

// ---------------------------------------------------------------- touch
export function expedTouch(tx, ty) {
  const I = ctx.iv(), R = rects(), x = st();
  if (inRect(R.back, tx, ty)) { XS.quitT = 0; I.setState('title'); return; }
  if (!x && inRect(R.quit, tx, ty)) { I.setTouch(true); I.xp.week(); return; }
  if (!x && I.xp.ascInfo().max && inRect({ x: R.info.x + R.info.w / 2, y: R.info.y, w: R.info.w / 2, h: 0.9 * unit() }, tx, ty)) { I.xp.asc(1); return; }
  if (x && !x.over && inRect(R.quit, tx, ty)) {
    if (Date.now() - XS.quitT > 3000) { XS.quitT = Date.now(); ctx.toast('再点一次「确认」放弃这次远征'); return; }
    XS.quitT = 0; I.xp.quit(); return;
  }
  if (inRect(R.go, tx, ty)) {
    if (x && x.visit) return;
    if (x && !x.over && !x.pend && !I.xp.selected()) { ctx.toast('先在地图上选一个站点'); return; }
    if (x && !x.over && !x.pend) I.setTouch(true);
    I.xp.go(); return;
  }
  if (!x) return;
  if (x.visit) { const Q = optRects(R, I.xp.opts().length), i = Q.findIndex((r) => inRect(r, tx, ty)); if (i >= 0) I.xp.take(i); return; }
  // nodes: generous hit circles (the map is small on a phone)
  let best = null, bd = 1e9;
  for (const n of reach(x)) { const p = nodePos(R, n.c, n.l), d = Math.hypot(tx - p.x, ty - p.y); if (d < nodeR(n) * 1.9 && d < bd) { bd = d; best = n; } }
  if (best) I.xp.sel(best.c, best.l);
}
export const expedDebug = { rects, nodePos, optRects };
