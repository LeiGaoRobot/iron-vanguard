// Expedition: a roguelite run across three sectors of campaign missions on a branching map.
// Armour, draft cards (draft.js) and weapon swaps carry over from node to node. Being destroyed ends the run;
// a lost objective with the mech still standing pays nothing and costs armour.
// This file holds the map, node rules and the saved run; main.js does the sorties, the draft and the map screen.
import { CHAPTERS } from './campaign.js';

export const XP_KEY = 'ironvanguard.xp.v1';
export const XLANES = 3;
export const XROWS = 3;   // per sector: three rows of three lanes, then a boss column

export const XNODE = {
  fight: { zh: '战斗', en: 'BATTLE', g: '战', ge: 'B', col: '#9fc3e0', hp: 1, dmg: 1 },
  elite: { zh: '精英', en: 'ELITE', g: '精', ge: 'E', col: '#ff8a5a', hp: 1.25, dmg: 1.1 },
  repair: { zh: '维修站', en: 'REPAIR BAY', g: '修', ge: 'R', col: '#6fe0a0' },
  arms: { zh: '军械库', en: 'ARMOURY', g: '械', ge: 'A', col: '#d58cff' },
  boss: { zh: '头目', en: 'BOSS', g: '首', ge: 'X', col: '#ffc24a', hp: 1.1, dmg: 1.05 },
};
export const XSEC = [
  { zh: '第一段 · 前线', en: 'Sector 1 · The Front', ch: ['c1', 'c2'], hp: 0.85, dmg: 0.8 },
  { zh: '第二段 · 天灾带', en: 'Sector 2 · Storm Belt', ch: ['c3', 'c4'], hp: 1, dmg: 0.95 },
  { zh: '第三段 · 黑曜核心', en: 'Sector 3 · Obsidian Core', ch: ['c5', 'c6', 'c7'], hp: 1.15, dmg: 1.05, final: 'gauntlet' },
];
export const XCOLS = XSEC.length * (XROWS + 1);
export const XPR = { carry: 0.25, fixK: 0.15, repairA: 0.45, repairB: 0.2, cash: 700, eliteCr: 500, bossFix: 0.3, winCr: 4000, rerolls0: 2, failCost: 0.3 };

export const xSecOf = (c) => Math.floor(c / (XROWS + 1));
export const xIsBossCol = (c) => c % (XROWS + 1) === XROWS;

function rng(seed) {   // mulberry32, so a saved seed rebuilds the same map
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function rowTypes(s, r, rnd) {
  if (s === 0 && r === 0) return ['fight', 'fight', 'fight'];
  const t = [0, 1, 2].map(() => { const x = rnd(); return x < 0.5 ? 'fight' : x < 0.68 ? 'elite' : x < 0.84 ? 'repair' : 'arms'; });
  if (s === 0 && r === 1) for (let i = 0; i < 3; i++) if (t[i] === 'elite') t[i] = 'fight';
  if (!t.includes('fight')) t[Math.floor(rnd() * 3)] = 'fight';
  if (r === XROWS - 1 && !t.includes('repair')) { const i = t.findIndex((x, j) => x !== 'fight' || t.filter((y) => y === 'fight').length > 1); t[i < 0 ? 0 : i] = 'repair'; }
  return t;
}
// cols[c] = [{ c, l, type, m }] : three lanes per row, one boss node in lane 1
export function xGenMap(seed, missions) {
  const rnd = rng(seed), used = new Set(), cols = [];
  const pool = (s) => {
    const ks = CHAPTERS.filter((ch) => XSEC[s].ch.includes(ch.id)).flatMap((ch) => ch.ms).filter((k) => missions[k] && !missions[k].endless && !used.has(k));
    return ks;
  };
  const take = (s) => { const ks = pool(s); const k = ks[Math.floor(rnd() * ks.length)]; used.add(k); return k; };
  XSEC.forEach((S, s) => {
    for (let r = 0; r < XROWS; r++) {
      const ts = rowTypes(s, r, rnd), c = cols.length;
      cols.push(ts.map((type, l) => ({ c, l, type, m: type === 'fight' || type === 'elite' ? take(s) : null })));
    }
    const c = cols.length;
    cols.push([{ c, l: 1, type: 'boss', m: S.final && missions[S.final] ? S.final : take(s) }]);
  });
  return cols;
}
export const xNodeAt = (x, c, l) => (x.cols[c] || []).find((n) => n.l === l) || null;
// xReach from where you stand: neighbouring lanes in the next column (a boss reaches, and is reached from, every lane)
export function xReach(x) {
  if (x.over) return [];
  const c = x.at.c + 1; if (c >= x.cols.length) return [];
  if (x.at.c < 0 || xIsBossCol(x.at.c) || xIsBossCol(c)) return x.cols[c].slice();
  return x.cols[c].filter((n) => Math.abs(n.l - x.at.l) <= 1);
}
export const xLinked = (a, b) => b.c === a.c + 1 && (xIsBossCol(a.c) || xIsBossCol(b.c) || Math.abs(a.l - b.l) <= 1);
export function newXp(seed, missions, diff, lo) {
  return { v: 1, seed, diff, lo: { ...lo }, picks: [], rerolls: XPR.rerolls0, hpK: 1, cols: xGenMap(seed, missions), at: { c: -1, l: 1 }, path: [],
    pend: null, visit: null, over: false, won: false, kills: 0, t: 0, cr: 0, missions: 0, startedAt: Date.now() };
}
export function loadXp() { try { const x = JSON.parse(localStorage.getItem(XP_KEY) || 'null'); return x && x.v === 1 && Array.isArray(x.cols) ? x : null; } catch (e) { return null; } }
export function saveXp(x) { try { if (x) localStorage.setItem(XP_KEY, JSON.stringify(x)); else localStorage.removeItem(XP_KEY); } catch (e) { /* storage unavailable */ } }
// enemy scaling for a node: sector x node type
export function xNodeScale(n) {   // the final Gauntlet is four bosses already: sector scaling only
  const S = XSEC[xSecOf(n.c)], N = n.m === S.final ? {} : XNODE[n.type]; return { hp: S.hp * (N.hp || 1), dmg: S.dmg * (N.dmg || 1) };
}
export const xStepOf = (x) => x.path.length;   // nodes cleared
