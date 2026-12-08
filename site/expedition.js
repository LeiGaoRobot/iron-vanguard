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
  bounty: { zh: '悬赏', en: 'BOUNTY', g: '赏', ge: 'Q', col: '#ffe07a', hp: 1, dmg: 1 },
  elite: { zh: '精英', en: 'ELITE', g: '精', ge: 'E', col: '#ff8a5a', hp: 1.25, dmg: 1.1 },
  repair: { zh: '维修站', en: 'REPAIR BAY', g: '修', ge: 'R', col: '#6fe0a0' },
  arms: { zh: '军械库', en: 'ARMOURY', g: '械', ge: 'A', col: '#d58cff' },
  event: { zh: '事件', en: 'EVENT', g: '遇', ge: '?', col: '#7fd8d8' },
  shop: { zh: '商店', en: 'SHOP', g: '商', ge: '$', col: '#f0a8d0' },
  boss: { zh: '头目', en: 'BOSS', g: '首', ge: 'X', col: '#ffc24a', hp: 1.1, dmg: 1.05 },
};
export const XSEC = [
  { zh: '第一段 · 前线', en: 'Sector 1 · The Front', ch: ['c1', 'c2'], hp: 0.85, dmg: 0.8 },
  { zh: '第二段 · 天灾带', en: 'Sector 2 · Storm Belt', ch: ['c3', 'c4'], hp: 1, dmg: 0.95 },
  { zh: '第三段 · 黑曜核心', en: 'Sector 3 · Obsidian Core', ch: ['c5', 'c6', 'c7'], hp: 1.15, dmg: 1.05, final: 'gauntlet' },
];
export const XCOLS = XSEC.length * (XROWS + 1);
export const XPR = { carry: 0.25, fixK: 0.15, repairA: 0.45, repairB: 0.2, cash: 700, eliteCr: 500, bossFix: 0.3, winCr: 4000, rerolls0: 2, failCost: 0.3 };

// event stops: no mission, one encounter picked from the run seed and the stop, so a reload shows the same one.
// main.js's xpOptions() holds the choices; a choice that sets x.pend sends you to a draft pick.
export const XEV = {
  depot: { zh: '废弃补给仓', en: 'Abandoned depot', d: '一座没人看守的补给仓。主舱门锁着，侧面的燃料舱开着。', de: 'An unguarded supply depot. The main hatch is locked; the fuel bay is open.' },
  overclock: { zh: '实验超频', en: 'Experimental overclock', d: '一名工程师愿意给你装上没测试过的超频模块，但要先拆掉一部分装甲腾出空间。', de: 'An engineer offers an untested overclock module, but some armour has to come off to make room.' },
  crew: { zh: '野战维修队', en: 'Field crew', d: '一支正在撤离的友军维修队，愿意停下来帮你一次。', de: 'A friendly repair crew on its way out. They can stop and help you once.' },
  salvage: { zh: '残骸回收', en: 'Wreck salvage', d: '敌方运输机的残骸里还有能用的部件。', de: 'There are usable parts in the wreck of an enemy transport.' },
  // not a map stop: the choice every run opens with (pool: false keeps it out of xEventOf)
  start: { zh: '出发补给', en: 'Departure supplies', d: '出发前，后勤备好了三份补给，只能带走一份。', de: 'Before you set off, logistics has three supply crates ready. You can take one.', pool: false },
};
// shop stops: two cards from this list (one common, one rare if any are left) bought with hangar credits, a paid repair, or leave
export const XSHOP = { cards: ['fcs', 'crit', 'plate', 'comp', 'thrust', 'speed', 'reclaim', 'boom', 'aerial', 'hunt', 'nanite', 'aegis', 'odgain'], c: 700, r: 1300, fix: 0.3, fixCr: 600 };
// elite affixes: every elite stop carries one, fixed by the run seed and the stop (so saved runs and the weekly route agree).
// mod: the challenge modifier main.js switches on for that sortie (it also raises the mission pay as usual).
export const XAFFIX = {
  elite: { g: '甲', ge: 'H', zh: '重装', en: 'Armoured', d: '敌方耐久 ×1.3', de: 'enemy AP ×1.3', mod: 'elite' },
  nofix: { g: '粮', ge: 'N', zh: '断粮', en: 'Cut off', d: '敌人不掉修理包，波间不修复装甲', de: 'no repair drops, no repairs between waves', mod: 'nofix' },
  fury: { g: '狂', ge: 'F', zh: '狂暴', en: 'Frenzied', d: '敌方伤害 ×1.2', de: 'enemy damage ×1.2' },
  ace: { g: '王', ge: 'A', zh: '王牌坐镇', en: 'Ace on site', d: '35 秒后必有一名王牌机师空降（另有王牌赏金）', de: 'an ace pilot drops in at 0:35 (with the usual ace bounty)' },
};
// boss relics: after each sector boss's reward pick, one of three relics (or none). Every relic has a cost; they last the whole run.
export const XRELIC = {
  glass: { zh: '玻璃大炮', en: 'Glass Cannon', d: '你的伤害 +25%，受到的伤害 +20%', de: 'your damage +25%, damage taken +20%' },
  frame: { zh: '重装框架', en: 'Heavy Frame', d: '最大装甲 +25%，你的伤害 −10%', de: 'max AP +25%, your damage −10%' },
  bounty: { zh: '赏金合约', en: 'Bounty Contract', d: '每站任务资金 +30%，敌方耐久 +10%', de: 'mission credits +30%, enemy AP +10%' },
  medic: { zh: '战地医疗组', en: 'Field Medics', d: '每打赢一站修复 12% 装甲，维修站修理量减半', de: 'repair 12% AP after every won stop, repair bays heal half as much' },
  cap: { zh: '超载电容', en: 'Overdrive Capacitor', d: '每波开始时超载充能 +35%，最大装甲 −10%', de: 'overdrive +35% at the start of each wave, max AP −10%' },
  insure: { zh: '保险条款', en: 'Insurance', d: '任务失败不再扣装甲，精英奖金减半', de: 'a lost objective costs no armour, elite bonuses are halved' },
};
export const XRNODE = { zh: '战利品', en: 'SPOILS', g: '宝', ge: 'R', col: '#ffd36a' };   // the visit shown after a sector boss (not a map stop, so not in XNODE)
export function xRelicOffer(seed, c, have) {   // three relics you do not own, fixed by the seed and the boss column
  const r = rng(((seed >>> 0) ^ 0x51ed270b ^ Math.imul(c + 1, 2246822519)) >>> 0), ks = Object.keys(XRELIC).filter((k) => !(have || []).includes(k));
  for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; }
  return ks.slice(0, 3);
}
export const XAFFIX_CR = 1.5;   // elite bonus multiplier for an elite with an affix
export function xAffixOf(seed, c, l) {
  const ks = Object.keys(XAFFIX), r = rng(((seed >>> 0) ^ 0x2545f491 ^ Math.imul(c + 1, 2654435761) ^ Math.imul(l + 1, 40503)) >>> 0);
  r(); return ks[Math.floor(r() * ks.length)];
}
// bounty stops: an ordinary battle with an optional condition, fixed by the run seed and the stop. Meeting it turns the
// reward into an elite-grade pick plus credits; missing it still pays the ordinary pick. r: { tm, dmgK, rank } from finish()
export const XBOUNTY = {
  guard: { zh: '受到的伤害不超过最大装甲的 40%', en: 'take no more than 40% of your max AP in damage', test: (r) => r.dmgK <= 0.4 },
  swift: { zh: '4 分 30 秒内完成', en: 'finish within 4:30', test: (r) => r.tm <= 270 },
  rank: { zh: '评级达到 S', en: 'finish with an S rank', test: (r) => r.rank === 'S' },
};
export const XBOUNTY_CR = 600, XBOUNTY_P = 0.3;   // credits (x difficulty pay) and the share of ordinary battles (not the first row) that become bounties
const bountyRoll = (seed, c, l) => { const r = rng(((seed >>> 0) ^ 0x7f4a7c15 ^ Math.imul(c + 1, 2246822519) ^ Math.imul(l + 1, 3266489917)) >>> 0); r(); return r(); };
export function xBountyOf(seed, c, l) { const ks = Object.keys(XBOUNTY), r = rng(((seed >>> 0) ^ 0x1b873593 ^ Math.imul(c + 1, 668265263) ^ Math.imul(l + 1, 374761393)) >>> 0); r(); return ks[Math.floor(r() * ks.length)]; }
export const XBOONS = ['epic', 'rr', 'cash', 'fcs', 'plate'];
export function xBoonsOf(seed) {   // three of XBOONS, fixed by the run seed (so the weekly route offers everyone the same three)
  const r = rng(((seed >>> 0) ^ 0x5bd1e995) >>> 0), k = XBOONS.slice();
  for (let i = k.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; }
  return k.slice(0, 3);
}
export function xEventOf(seed, c, l) {
  const ks = Object.keys(XEV).filter((k) => XEV[k].pool !== false), r = rng(((seed >>> 0) ^ Math.imul(c + 1, 73856093) ^ Math.imul(l + 1, 19349663)) >>> 0);
  r(); return ks[Math.floor(r() * ks.length)];
}
// weekly route: the same seed (so the same map and events) for everyone in an ISO week, Monday to Sunday by local date,
// always on Regular; best progress per week is save.best['xpw.<id>']
export function xWeekId(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);   // the Thursday of this week decides the year
  const w = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}
export function xWeekSeed(id) { let h = 0x811c9dc5; for (const ch of 'IV-week-' + id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export const XWEEK_DIFF = 'normal';
export const xSecOf = (c) => Math.floor(c / (XROWS + 1));
export const xIsBossCol = (c) => c % (XROWS + 1) === XROWS;

function rng(seed) {   // mulberry32, so a saved seed rebuilds the same map
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function rowTypes(s, r, rnd) {
  if (s === 0 && r === 0) return ['fight', 'fight', 'fight'];
  const t = [0, 1, 2].map(() => { const x = rnd(); return x < 0.44 ? 'fight' : x < 0.6 ? 'elite' : x < 0.73 ? 'repair' : x < 0.84 ? 'arms' : x < 0.93 ? 'event' : 'shop'; });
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
      cols.push(ts.map((type, l) => ({ c, l, type: type === 'fight' && (s > 0 || r > 0) && bountyRoll(seed, c, l) < XBOUNTY_P ? 'bounty' : type, m: type === 'fight' || type === 'elite' ? take(s) : null })));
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
// ascension (远征等级 Lv 0-5): clearing a run at level L unlocks L+1; each level keeps every rule below it.
// The weekly route is always Lv 0. save.xpAsc = highest level unlocked.
export const XASC_MAX = 5;
export const XASC = [
  { zh: '标准规则', en: 'standard rules' },
  { zh: '敌方耐久与伤害 +10%', en: 'enemy AP and damage +10%' },
  { zh: '任务之间少恢复 10% 装甲', en: '10% less armour back between missions' },
  { zh: '维修站与头目战后的修复 −25%', en: 'repair bays and post-boss repairs −25%' },
  { zh: '以 85% 装甲出发，重抽少一次', en: 'start at 85% AP with one reroll fewer' },
  { zh: '敌方耐久与伤害再 +10%', en: 'enemy AP and damage another +10%' },
];
export function xAsc(x) {   // the rules in force for a run (x may be null: Lv 0)
  const a = (x && x.asc) || 0;
  return { lv: a, sc: 1 + 0.1 * (a >= 1) + 0.1 * (a >= 5), carry: a >= 2 ? 0.1 : 0, fix: a >= 3 ? 0.75 : 1, cr: 1 + 0.15 * a };
}
export function newXp(seed, missions, diff, lo, asc = 0) {
  return { v: 1, seed, diff, asc, lo: { ...lo }, picks: [], relics: [], rerolls: XPR.rerolls0 - (asc >= 4 ? 1 : 0), hpK: asc >= 4 ? 0.85 : 1, cols: xGenMap(seed, missions), at: { c: -1, l: 1 }, path: [],
    pend: null, visit: null, over: false, won: false, kills: 0, t: 0, cr: 0, missions: 0, startedAt: Date.now() };
}
export function loadXp() { try { const x = JSON.parse(localStorage.getItem(XP_KEY) || 'null'); return x && x.v === 1 && Array.isArray(x.cols) ? x : null; } catch (e) { return null; } }
export function saveXp(x) { try { if (x) localStorage.setItem(XP_KEY, JSON.stringify(x)); else localStorage.removeItem(XP_KEY); } catch (e) { /* storage unavailable */ } }
// enemy scaling for a node: sector x node type
export function xNodeScale(n, x) {   // the final Gauntlet is four bosses already: sector scaling only; x: the run (ascension)
  const S = XSEC[xSecOf(n.c)], N = n.m === S.final ? {} : XNODE[n.type], k = xAsc(x).sc; return { hp: S.hp * (N.hp || 1) * k, dmg: S.dmg * (N.dmg || 1) * k };
}
export const xStepOf = (x) => x.path.length;   // nodes cleared
