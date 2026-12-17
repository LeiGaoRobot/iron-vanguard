// All permanent rewards live in the same save as their ownership flags.
import { FRAMES, PALETTES, PARTS } from '../../site/mech.js';
import { xWeekId } from '../../site/expedition.js';
import { INTRO_KEY } from './intro.js';

export const paints = [
  { id: 'wxDawn', name: '晨曦', Armor: '#402338', Armor2: '#b34141', Accent: '#ffd58b', goal: '通关 3 个主线任务' },
  { id: 'wxTide', name: '潮汐', Armor: '#0d3945', Armor2: '#249483', Accent: '#86fff3', goal: '无尽坚守 5 波' },
  { id: 'wxCrown', name: '星冠', Armor: '#272445', Armor2: '#7654bc', Accent: '#ffce50', goal: '周航线结算通过 6 站' },
];
// Register before a saved palette can be used by the first preview.
for (const p of paints) PALETTES[p.id] = { ...p, milestone: true };
export function weekly(save, id = xWeekId()) {
  return save.wxWeek?.id === id ? save.wxWeek : { id, wins: [] };
}
export function bestWave(save) {
  return Math.max(...['easy', 'normal', 'hard'].map(d => save.best['endless.' + d] || 0));
}
export function settle(I, story, expedition, id = xWeekId()) {
  const { save, cfg, run } = I, k = cfg.mission, notes = [];
  const regular = !expedition && I.G.wk == null && story.includes(k);
  if (regular && run.won && k === INTRO_KEY && !save.wxGraduate) {
    save.wxGraduate = true;
    save.parts ||= {};
    if (!save.parts['head.hawk']) {
      save.parts['head.hawk'] = true;
      const equip = !cfg.parts?.head || cfg.parts.head === 'std';
      if (equip) cfg.parts = { ...cfg.parts, head: 'hawk' };
      notes.push((equip ? '已装上' : '获得') + '鹰眼 · ' + PARTS.head.hawk.d);
    }
  }
  if (regular && run.won && k !== INTRO_KEY) {
    const w = save.wxWeek = weekly(save, id);
    if (!w.wins.includes(k) && w.wins.length < 3) {
      w.wins.push(k);
      if (w.wins.length === 3) {
        save.cr += 1000; save.earned = (save.earned || 0) + 1000;
        notes.push('每周三胜 +1000 资金');
      }
    }
  }
  notes.push(...unlockPaints(I, story));
  if ((regular && run.won) || notes.length) {
    I.writeSave();
    if (k === INTRO_KEY && notes.length) I.saveCfg();
  }
  return notes;
}
export function unlockPaints(I, story) {
  const s = I.save, notes = [];
  const cleared = new Set(Object.keys(s.best).map(k => k.split('.')[0]));
  const goals = [story.filter(k => k !== INTRO_KEY && cleared.has(k)).length >= 3, bestWave(s) >= 5,
    Object.entries(s.best).some(([k, n]) => k.startsWith('xpw.') && n >= 6)];
  paints.forEach((p, i) => {
    if (!goals[i] || s.wxPaint?.[p.id]) return;
    s.wxPaint ||= {}; s.wxPaint[p.id] = true;
    notes.push('解锁涂装「' + p.name + '」');
  });
  return notes;
}
export function frameGoal(save) {
  const next = Object.entries(FRAMES).filter(([k, f]) => f.cost && !save.frames?.[k])
    .sort((a, b) => a[1].cost - b[1].cost)[0]?.[1];
  if (!next) return '机体已集齐 · 前往机库搭配部件';
  const gap = next.cost - save.cr;
  return '机库 · 机体「' + next.name + '」' + (gap > 0 ? '还差 ' + gap + ' 资金' : '可购买 · ' + next.cost + ' 资金');
}
export function routeHint(x, nodes) {
  if (!nodes.length) return '选择下一站';
  const safe = x.hpK < 0.45;
  const order = safe ? ['repair','shop','arms','event','fight','bounty','elite'] : ['elite','bounty','fight','arms','event','shop','repair'];
  const pick = order.map(t => nodes.find(n => n.type === t)).find(Boolean) || nodes[0];
  const why = { repair: '修复装甲', shop: '补给整备', elite: '争取史诗强化', bounty: '达成悬赏提升奖励', boss: '击败头目并修复', event: '探索未知事件', arms: '调整配装' };
  return (safe ? '装甲偏低' : '路线建议') + ' · 第 ' + (pick.l + 1) + ' 行 · ' + (why[pick.type] || '赢取强化卡');
}
