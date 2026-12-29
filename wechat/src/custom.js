// Custom Battle set-up for the WeChat build. main.js's buildCustom() fills the (fake) #cuRows with one row per option,
// each a label and a list of chip buttons whose onclick changes cfg.cust and rebuilds the panel; this screen draws those
// rows on the canvas and taps the same buttons, so the options and rules stay main.js's own.
import { PAL, FONT, unit, inRect, el, text, flat, box, button, clock, capsule } from './ui.js';

let ctx = null;   // { iv, g, toast, wrapLines }
export function initCustom(c) { ctx = c; }

const DIFF_CN = { easy: '新兵', normal: '正规', hard: '王牌' };
const kids = (e) => (e && e.children) || [];
const rows = () => kids(el('cuRows')).map((r) => ({ label: (kids(r)[0] || {}).textContent || '', chips: kids(kids(r)[1]) }));
const cnMoney = (s) => String(s || '').replace(/(\d+) C\b/g, '$1 资金');

function rects() {
  const W = innerWidth, H = innerHeight, u = unit(), m = 0.6 * u;
  const bh = 0.95 * u, by = H - bh - 0.35 * u, bw = Math.min(4.2 * u, (W - 2 * m - 0.6 * u) / 3);
  return {
    back: { x: m, y: by, w: bw, h: bh },
    rand: { x: W / 2 - bw / 2, y: by, w: bw, h: bh },
    go: { x: W - m - bw, y: by, w: bw, h: bh },
    descY: by - 1.95 * u,
  };
}
// chip rows, wrapped to the screen and shrunk until they fit above the description
function layout() {
  const g = ctx.g(), W = innerWidth, u = unit(), m = 0.6 * u, R = rects(), x0 = m + 1.55 * u, x1 = W - m;
  const rs = rows();
  let s = 1, out = [];
  for (let pass = 0; pass < 6; pass++) {
    const ch = 0.6 * u * s, fs = 0.28 * u * s, gap = 0.14 * u * s, rg = 0.16 * u * s;
    g.font = `600 ${Math.round(fs)}px ${FONT}`;
    let y = 1.35 * u; out = [];
    for (const r of rs) {
      const items = []; let x = x0; const y0 = y;
      for (const c of r.chips) {
        const w = g.measureText(c.textContent || '').width + 0.5 * u * s;
        if (x + w > x1 && x > x0) { x = x0; y += ch + gap; }
        items.push({ c, r: { x, y, w, h: ch } }); x += w + gap;
      }
      out.push({ label: r.label, y: y0, h: ch, items }); y += ch + rg;
    }
    if (y <= R.descY - 0.1 * u) return { rows: out, fs };
    s *= 0.9;
  }
  return { rows: out, fs: 0.28 * u * s };
}

export function drawCustom() {
  const I = ctx.iv(), g = ctx.g(), W = innerWidth, H = innerHeight, u = unit(), R = rects(), L = layout(), m = 0.6 * u;
  g.fillStyle = 'rgba(4,8,12,0.8)'; g.fillRect(0, 0, W, H);
  text('自定义战斗', m + 0.1 * u, 0.62 * u, 0.62 * u, PAL.ink, 'left', 800);
  text(`难度 ${DIFF_CN[I.cfg.diff] || ''} · 可在机库更改`, Math.min(W - m, capsule().left - 0.2 * u), 0.66 * u, 0.3 * u, PAL.dim, 'right');
  for (const row of L.rows) {
    flat(row.label, m, row.y + row.h / 2, L.fs * 1.05, PAL.dim, 'left', 700);
    for (const it of row.items) {
      const c = it.c, on = c.classList && c.classList.contains('on'), tap = typeof c.onclick === 'function';
      if (tap) box(it.r, on ? 'rgba(95,227,255,0.22)' : 'rgba(10,20,28,0.8)', on ? PAL.cyan : PAL.line, on ? 2 : 1);
      flat(c.textContent || '', it.r.x + it.r.w / 2, it.r.y + it.r.h / 2, L.fs, on ? PAL.ink : tap ? PAL.dim : PAL.amber, 'center', on || !tap ? 700 : 500);
    }
  }
  // the mission it builds: description (lighting, enemies, waves, density, boss, map, reward) and the enemy force
  const fs = 0.26 * u, lh = 0.38 * u, w = W - 2 * m;
  const desc = ctx.wrapLines(cnMoney(el('cuDesc').textContent), w, fs).slice(0, 2);
  const fl = ctx.wrapLines(el('cuFoes').textContent || '', w - fs, fs), foes = fl.slice(0, 4 - desc.length);   // the gap above the buttons holds four lines
  if (fl.length > foes.length) foes[foes.length - 1] += '…';
  const M = I.MISSIONS.custom, best = M && M.bestKey ? I.save.best[M.bestKey + '.' + I.cfg.diff] : 0;
  let y = R.descY + 0.15 * u;
  desc.forEach((t) => { flat(t, m, y, fs, PAL.cyan, 'left', 600); y += lh; });
  foes.forEach((t) => { flat(t, m, y, fs, PAL.dim, 'left', 500); y += lh; });
  if (best) flat(`本配置最佳用时 ${clock(best)}`, W - m, R.descY - 0.25 * u, fs, PAL.amber, 'right', 600);
  button(R.back, '返回', PAL.amber);
  button(R.rand, '全部随机', PAL.cyan);
  button(R.go, '出击', PAL.cyan);
}

export function customTouch(tx, ty) {
  const I = ctx.iv(), R = rects();
  if (inRect(R.back, tx, ty)) { el('cuBack').onclick(); return; }
  if (inRect(R.rand, tx, ty)) { el('cuRand').onclick(); return; }
  if (inRect(R.go, tx, ty)) { I.setTouch(true); el('cuGo').onclick(); return; }
  for (const row of layout().rows) for (const it of row.items) if (typeof it.c.onclick === 'function' && inRect(it.r, tx, ty)) { it.c.onclick(); return; }
}
// open the panel from the title: main.js builds it on setState('custom'); sortie() then reads cfg.mission
export function openCustom() { const I = ctx.iv(); I.cfg.mission = 'custom'; I.G.custFrom = 'title'; I.setState('custom'); }
export const customDebug = { rects, layout, rows };
