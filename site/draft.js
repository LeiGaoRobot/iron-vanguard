// Endless roguelite draft: after every cleared wave you pick one of three cards. Cards are mostly existing systems
// (part flags on the player's private frame copy, chip-style weapon tweaks, overdrive) turned into stackable layers,
// so builds come out of combinations rather than new mechanics. State lives in G.rl for the run (null elsewhere);
// main.js opens the overlay and calls apply(); combat.js reads rl.taken / rl.crit / rl.critX / rl.ally.

// rarity: c common, r rare, e epic (gold), w weapon swap (boss clears only)
export const RAR = { c: { w: 62, col: '#9fc3e0', zh: '普通', en: 'COMMON' }, r: { w: 30, col: '#5ab8ff', zh: '稀有', en: 'RARE' },
  e: { w: 8, col: '#ffc24a', zh: '史诗', en: 'EPIC' }, w: { w: 0, col: '#d58cff', zh: '换装', en: 'NEW WEAPON' } };
export const TAG = { fire: ['火力', 'FIREPOWER'], ammo: ['弹药', 'AMMO'], burst: ['爆裂', 'BURST'], armor: ['装甲', 'ARMOUR'], sus: ['续航', 'SUSTAIN'],
  move: ['机动', 'MOBILITY'], od: ['超载', 'OVERDRIVE'], sum: ['召唤', 'SUMMON'], pact: ['契约', 'PACT'], gear: ['换装', 'LOADOUT'] };

export function newRun(p) {
  const f = p.frame;
  return { n: {}, picks: [], dmg: 1, taken: 1, crit: 0, critX: 2, ally: 1, fix: 0, cr: 1, boom: 0, swarmCd: 1, odStart: 0, odx: 1, odKill: 0,
    edmg: 1, rerolls: 1, hp0: p.maxHp, hunt0: f.hunt || 1, aerial0: f.aerial || 0, rage0: f.rage || 0, hand: null, booms: [] };
}
const lv = (rl, k) => rl.n[k] || 0;
const armW = (pw) => [pw.R, pw.L].filter((w) => w && w.d && w.d.slot === 'arm');

// weapon-tuning stacks are kept as counts so a weapon swapped in later gets the same tuning
export function tuneWeapon(ws, rl) {
  if (!rl || !ws || !ws.d) return ws;
  const d = ws.d, n = rl.n;
  if (d.slot === 'arm') {
    if (d.mag && n.mag) { d.mag = Math.round(d.mag * (1 + 0.3 * n.mag)); if (d.reload) d.reload *= Math.pow(0.85, n.mag); }
    if (d.rate && n.rate) d.rate *= Math.pow(0.9, n.rate);
  }
  if (d.slot === 'shoulder') {
    if (d.cd && n.cool) d.cd *= Math.pow(0.85, n.cool);
    if (n.dbl) { if (d.cd) d.cd *= 0.65; if (d.dmg) d.dmg = Array.isArray(d.dmg) ? d.dmg.map((x) => x * 1.2) : d.dmg * 1.2; }
  }
  ws.ammo = d.mag || 0;
  return ws;
}
function retune(c, k) {   // re-apply one weapon stack to the live weapons: rebuild from scratch, keep nothing stale
  const { rl, pw, fresh } = c;
  for (const s of ['R', 'L', 'S']) { const w = pw[s]; if (!w) continue; const nw = tuneWeapon(fresh(w.key), rl); pw[s] = nw; }
}

// c = { p, G, rl, pw, fresh(key), od, heal(frac) }
export const CARDS = {
  fcs: { tag: 'fire', r: 'c', max: 5, name: '火控超频', en: 'Fire Control OC', d: '全武器伤害 +8%', de: 'all weapon damage +8%',
    apply: (c) => { c.rl.dmg = 1 + 0.08 * lv(c.rl, 'fcs') + (lv(c.rl, 'glass') ? 0.35 : 0); } },
  crit: { tag: 'fire', r: 'c', max: 4, name: '弱点分析', en: 'Weak-point Scan', d: '暴击率 +7%(暴击造成双倍伤害)', de: '+7% crit chance (crits deal double)',
    apply: (c) => { c.rl.crit = 0.07 * lv(c.rl, 'crit'); } },
  critx: { tag: 'fire', r: 'r', max: 2, name: '致命打击', en: 'Lethal Strike', d: '暴击伤害 +60%', de: 'crit damage +60%', req: (rl) => lv(rl, 'crit') > 0,
    apply: (c) => { c.rl.critX = 2 + 0.6 * lv(c.rl, 'critx'); } },
  hunt: { tag: 'fire', r: 'r', max: 2, name: '处决协议', en: 'Execution Protocol', d: '对装甲低于 30% 的敌人伤害 +25%', de: '+25% damage to enemies below 30% AP',
    apply: (c) => { c.p.frame.hunt = Math.max(1, c.rl.hunt0) + 0.25 * lv(c.rl, 'hunt'); } },
  aerial: { tag: 'move', r: 'r', max: 2, name: '空战模块', en: 'Air Combat Module', d: '离地时伤害 +15%', de: '+15% damage while airborne',
    apply: (c) => { c.p.frame.aerial = c.rl.aerial0 + 0.15 * lv(c.rl, 'aerial'); } },
  rage: { tag: 'fire', r: 'e', max: 1, name: '背水一战', en: 'Last Stand', d: '装甲低于 70% 后伤害逐渐提高,20% 以下 +40%', de: 'damage climbs below 70% AP, up to +40% under 20%',
    apply: (c) => { c.p.frame.rage = c.rl.rage0 > 0 ? c.rl.rage0 + 0.2 : 0.4; } },
  mag: { tag: 'ammo', r: 'c', max: 3, name: '扩容弹匣', en: 'Extended Mags', d: '臂部弹匣 +30% · 换弹 −15%', de: 'arm magazines +30% · reload −15%',
    ok: (c) => armW(c.pw).some((w) => w.d.mag), apply: (c) => retune(c, 'mag') },
  rate: { tag: 'ammo', r: 'c', max: 3, name: '射速调校', en: 'Rate Tuning', d: '臂武器射速 +11%', de: 'arm weapon fire rate +11%',
    ok: (c) => armW(c.pw).some((w) => w.d.rate), apply: (c) => retune(c, 'rate') },
  cool: { tag: 'ammo', r: 'c', max: 3, name: '冷却回路', en: 'Cooling Loop', d: '肩部武器冷却 −15%', de: 'shoulder cooldown −15%',
    ok: (c) => !!(c.pw.S && c.pw.S.d.cd), apply: (c) => retune(c, 'cool') },
  dbl: { tag: 'ammo', r: 'e', max: 1, name: '双联肩炮', en: 'Twin Shoulder', d: '肩部武器冷却 −35% · 伤害 +20%', de: 'shoulder cooldown −35% · damage +20%',
    ok: (c) => !!(c.pw.S && c.pw.S.d.cd), apply: (c) => retune(c, 'dbl') },
  boom: { tag: 'burst', r: 'r', max: 3, name: '殉爆', en: 'Sympathetic Blast', d: '你击毁的敌人会爆炸(半径 +1.5 m、伤害 +15/层),能连锁', de: 'enemies you destroy explode (radius +1.5 m, damage +15 per stack) and can chain',
    apply: (c) => { c.rl.boom = lv(c.rl, 'boom'); } },
  reactive: { tag: 'burst', r: 'r', max: 1, name: '反应装甲', en: 'Reactive Armour', d: '单次 ≥25 的伤害 −25% 并炸出冲击波(冷却 3 秒)', de: 'hits of 25+ are cut 25% and set off a blast (3 s cooldown)',
    ok: (c) => !c.p.frame.reactive, apply: (c) => { c.p.frame.reactive = true; } },
  plate: { tag: 'armor', r: 'c', max: 5, name: '附加装甲板', en: 'Bolt-on Plates', d: '最大装甲 +12% 并修复同样多', de: 'max AP +12% and repair the same amount',
    apply: (c) => { const inc = Math.round(c.rl.hp0 * 0.12); c.p.maxHp += inc; c.p.hp = Math.min(c.p.maxHp, c.p.hp + inc); } },
  comp: { tag: 'armor', r: 'c', max: 4, name: '复合装甲', en: 'Composite Armour', d: '受到的伤害 −6%', de: 'damage taken −6%',
    apply: (c) => { c.rl.taken = Math.pow(0.94, lv(c.rl, 'comp')); } },
  nanite: { tag: 'armor', r: 'r', max: 2, name: '纳米修复', en: 'Nanite Repair', d: '受到伤害的 20% 随后修复回来', de: '20% of damage taken is repaired back afterwards',
    apply: (c) => { c.p.frame.nanite = (c.p.frame.nanite || 0) + 0.2; } },
  aegis: { tag: 'armor', r: 'r', max: 2, name: '神盾发生器', en: 'Aegis Generator', d: '+150 护盾,6 秒未受伤后恢复', de: '+150 shield that recharges after 6 s unhurt',
    apply: (c) => { c.p.frame.aegis = (c.p.frame.aegis || 0) + 150; c.p.aegis = (c.p.aegis || 0) + 150; } },
  fix: { tag: 'sus', r: 'c', max: 3, name: '战地维修', en: 'Field Repairs', d: '每波结束额外修复 15% 装甲', de: 'repair an extra 15% AP after every wave',
    apply: (c) => { c.rl.fix = lv(c.rl, 'fix'); } },
  medkit: { tag: 'sus', r: 'c', max: 99, name: '紧急维修', en: 'Emergency Repair', d: '立即修复 40% 装甲', de: 'repair 40% AP now', once: true,
    ok: (c) => c.p.hp < c.p.maxHp * 0.75, apply: (c) => c.heal(0.4) },
  reclaim: { tag: 'sus', r: 'c', max: 3, name: '残骸回收', en: 'Wreck Salvage', d: '你击毁的敌人修复 1.2% 装甲(大型目标 ×4)', de: 'your kills repair 1.2% AP (×4 for big targets)',
    apply: (c) => { c.p.frame.reclaim = (c.p.frame.reclaim || 0) + 0.012; } },
  thrust: { tag: 'move', r: 'c', max: 3, name: '推进增压', en: 'Thrust Boost', d: '推进速度 +8% · EN 回复 +15%', de: 'boost speed +8% · EN regen +15%',
    apply: (c) => { c.p.frame.boost *= 1.08; c.p.frame.regen *= 1.15; } },
  speed: { tag: 'move', r: 'c', max: 2, name: '轻量化', en: 'Lightened Frame', d: '移动速度 +8%', de: 'move speed +8%',
    apply: (c) => { c.p.frame.speed *= 1.08; } },
  djump: { tag: 'move', r: 'r', max: 1, name: '弹跳关节', en: 'Spring Joints', d: '空中可以再跳一次,不耗能量', de: 'jump once more in mid-air, free of energy',
    ok: (c) => !c.p.frame.djump, apply: (c) => { c.p.frame.djump = true; } },
  odgain: { tag: 'od', r: 'c', max: 3, name: '超载电容', en: 'OD Capacitor', d: '超载充能 +25%', de: 'overdrive charges 25% faster',
    apply: (c) => { c.G.odGain *= 1.25; } },
  oddur: { tag: 'od', r: 'r', max: 2, name: '持久超载', en: 'Long Overdrive', d: '超载持续 +3 秒', de: 'overdrive lasts 3 s longer',
    apply: (c) => { c.od.dur += 3; } },
  odstart: { tag: 'od', r: 'r', max: 2, name: '战前充能', en: 'Pre-charge', d: '每波开始时超载能量 +35%', de: '+35% overdrive charge at the start of every wave',
    apply: (c) => { c.rl.odStart = lv(c.rl, 'odstart'); } },
  odx: { tag: 'od', r: 'e', max: 1, name: '超频核心', en: 'Overclock Core', d: '超载期间伤害再 +25% · 超载中每次击毁延长 0.5 秒', de: 'overdrive damage +25% more · each kill during overdrive adds 0.5 s',
    apply: (c) => { c.rl.odx = 1.25; c.rl.odKill = 0.5; } },
  drone: { tag: 'sum', r: 'r', max: 2, name: '护卫无人机', en: 'Escort Drone', d: '多带一架护卫无人机自动射击', de: 'one more escort drone that fires on its own',
    ok: (c) => (+c.p.frame.drone || 0) + (c.p.frame.cmd ? 1 : 0) < 3, apply: (c) => { c.p.frame.drone = (+c.p.frame.drone || 0) + 1; } },
  swarm: { tag: 'sum', r: 'r', max: 1, name: '蜂群导弹', en: 'Swarm Pod', d: '每 8 秒向最多 4 个敌人各发一枚微型导弹', de: 'every 8 s a micro-missile at each of up to 4 enemies',
    ok: (c) => !c.p.frame.swarm, apply: (c) => { c.p.frame.swarm = true; } },
  swarmcd: { tag: 'sum', r: 'r', max: 2, name: '蜂群扩产', en: 'Swarm Output', d: '蜂群导弹间隔 −30%', de: 'swarm salvo interval −30%', req: (rl, p) => !!p.frame.swarm,
    apply: (c) => { c.rl.swarmCd = Math.pow(0.7, lv(c.rl, 'swarmcd')); } },
  ally: { tag: 'sum', r: 'e', max: 2, name: '指挥链路', en: 'Command Link', d: '僚机、无人机与蜂群导弹伤害 +35%', de: 'wingman, drones and swarm missiles deal +35%',
    req: (rl, p, G) => !!(p.frame.drone || p.frame.swarm || p.frame.cmd || G.wing), apply: (c) => { c.rl.ally = 1 + 0.35 * lv(c.rl, 'ally'); } },
  bounty: { tag: 'pact', r: 'c', max: 2, name: '赏金合同', en: 'Bounty Contract', d: '本局资金 +30% · 敌方伤害 +8%', de: '+30% credits this run · enemies deal +8%',
    apply: (c) => { c.rl.cr = 1 + 0.3 * lv(c.rl, 'bounty'); c.rl.edmg = Math.pow(1.08, lv(c.rl, 'bounty')); c.G.diff.dmg *= 1.08; } },
  glass: { tag: 'pact', r: 'e', max: 1, name: '玻璃大炮', en: 'Glass Cannon', d: '全武器伤害 +35% · 最大装甲 −25%', de: 'all weapon damage +35% · max AP −25%',
    apply: (c) => { c.rl.dmg = 1 + 0.08 * lv(c.rl, 'fcs') + 0.35; c.p.maxHp = Math.round(c.p.maxHp * 0.75); c.p.hp = Math.min(c.p.maxHp, Math.round(c.p.hp * 0.75)); } },   // keeps the same AP share, so the pact never heals
  // fallback when the pool runs dry: always valid, never rolled otherwise
  cache: { tag: 'sus', r: 'c', max: 999, name: '战场补给', en: 'Supply Cache', d: '修复 20% 装甲 · 资金 +300', de: 'repair 20% AP · +300 credits', fallback: true,
    apply: (c) => { c.heal(0.2); c.addCr(300); } },
};

function valid(k, c) {
  const C = CARDS[k]; if (!C || C.fallback) return false;
  if (lv(c.rl, k) >= C.max) return false;
  if (C.req && !C.req(c.rl, c.p, c.G)) return false;
  if (C.ok && !C.ok(c)) return false;
  return true;
}
function pickWeighted(keys, rnd) {
  let tot = 0; for (const k of keys) tot += RAR[CARDS[k].r].w;
  let x = rnd() * tot;
  for (const k of keys) { x -= RAR[CARDS[k].r].w; if (x <= 0) return k; }
  return keys[keys.length - 1];
}
// a hand of three; boss clears: one weapon-swap card (if offered) and one epic (rare if none left)
export function rollHand(c, opts = {}) {
  const rnd = opts.rnd || Math.random, hand = [], taken = new Set();
  const pool = () => Object.keys(CARDS).filter((k) => valid(k, c) && !taken.has(k));
  if (opts.weapon) { hand.push(opts.weapon); }
  if (opts.boss) {
    let ks = pool().filter((k) => CARDS[k].r === 'e'); if (!ks.length) ks = pool().filter((k) => CARDS[k].r === 'r');
    if (ks.length) { const k = ks[Math.floor(rnd() * ks.length)]; hand.push(k); taken.add(k); }
  }
  while (hand.length < 3) {
    const ks = pool(); if (!ks.length) break;
    const k = pickWeighted(ks, rnd); hand.push(k); taken.add(k);
  }
  while (hand.length < 3) hand.push('cache');
  return hand;
}

// a weapon-swap card is an object, not a key: { w: weaponKey, slot: 'R'|'L'|'S' }
export function applyCard(k, c) {
  if (typeof k === 'object') { c.swap(k.slot, k.w); c.rl.picks.push({ w: k.w, slot: k.slot }); return; }
  const C = CARDS[k]; if (!C) return;
  if (!C.once && !C.fallback) c.rl.n[k] = lv(c.rl, k) + 1;
  C.apply(c);
  c.rl.picks.push(k);
}
export const stackOf = (rl, k) => lv(rl, k);
