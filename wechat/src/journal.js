import { S, PAL, flat, box, inRect, unit } from './ui.js';
import { FRAMES } from '../../site/mech.js';
import { weekly, paints, frameGoal } from './progress.js';

const tabs = ['章节地图', '机甲收藏', '好友榜'];
const pageSize = 9;
let page = 0, active = -1, hit = [], shared = null, ranking = '';
export const journalOpen = () => active >= 0;
export function closeJournal() { active = -1; shared = null; hit = []; }
export function journalTabs() {
  const u = Math.min(unit(), innerWidth / 15);
  return tabs.map((_, i) => ({ x: innerWidth / 2 + (i - 1.46) * 2.75 * u, y: 0.55 * u, w: 2.53 * u, h: 0.82 * u }));
}
function tile(r, label, color, fn, bg = 'rgba(11,27,39,0.95)') {
  box(r, bg, color);
  flat(label, r.x + r.w / 2, r.y + r.h / 2, unit() * 0.34, color, 'center', 700, r.w * 0.94);
  if (fn) hit.push([r, fn]);
}
function tabsRow() {
  journalTabs().forEach((r, i) => tile(r, tabs[i], active === i ? PAL.amber : PAL.cyan));
}
export function drawTabs() { tabsRow(); }
function openRank(I, submit = false) {
  shared = null;
  ranking = '此环境暂不支持微信好友榜';
  try {
    if (typeof wx === 'undefined' || !wx.getOpenDataContext) return;
    const domain = wx.getOpenDataContext();
    const key = 'waves_' + I.cfg.diff;
    shared = domain.canvas;
    shared.width = 960; shared.height = 460;
    domain.postMessage({ key, submit, score: I.save.best['endless.' + I.cfg.diff] || 0 });
    ranking = '正在读取好友成绩';
  } catch { shared = null; ranking = '暂时无法连接好友榜，点击好友榜重试'; }
}
export function journalTouch(I, x, y, current) {
  const idx = journalTabs().findIndex(r => inRect(r, x, y));
  if (idx >= 0) {
    hit = []; active = idx; page = Math.floor(Math.max(0, current - 1) / pageSize);
    if (idx === 2) openRank(I);
    return true;
  }
  if (!journalOpen()) return false;
  const row = hit.find(([r]) => inRect(r, x, y));
  if (row) { hit = []; row[1](); }
  return true;
}
export function drawJournal(I, keys, current, open, cleared, select, hangar) {
  hit = [];
  const u = unit(), mid = innerWidth / 2, width = Math.min(innerWidth - u, 14 * u), left = mid - width / 2;
  const rect = (col, row, n = 3) => ({ x: left + col * (width + 0.2*u) / n, y: row*u, w: (width + 0.2*u) / n - 0.2*u, h: 1.25*u });
  const line = (label, y, color = PAL.ink, size = 0.33) => flat(label, mid, y*u, size*u, color, 'center', 600, width);
  S.g.fillStyle = 'rgba(4,12,20,0.96)'; S.g.fillRect(0, 0, innerWidth, innerHeight);
  tabsRow();
  tile({ ...rect(1, 8.36), h: u }, '返回大厅', PAL.ink, closeJournal);
  if (active === 0) {
    const list = keys.slice(1), pages = Math.ceil(list.length / pageSize);
    const group = list.slice(page * pageSize, (page + 1) * pageSize);
    line('第 ' + (page+1) + ' 章 / ' + pages + '    ·    本章 ' + group.filter(cleared).length + ' / ' + group.length +
      '    ·    总进度 ' + list.filter(cleared).length + ' / ' + list.length, 2, PAL.amber, 0.42);
    group.forEach((k, j) => {
      const i = 1 + page * pageSize + j, r = rect(j % 3, 2.65 + Math.floor(j/3)*1.55);
      const done = cleared(k), ok = open(i);
      const col = done ? PAL.green : ok ? PAL.cyan : PAL.dim;
      tile(r, '', col, () => select(i), i === current ? '#214558' : undefined);
      flat(i + '  ' + I.MISSIONS[k].name, r.x + r.w/2, r.y + u*0.4, u*0.35, col, 'center', 700, r.w*0.93);
      const m = I.MISSIONS[k], label = (m.gorge || m.scorp ? '特别行动 · ' : '') + (done ? '已通关' : ok ? '可出击' : '未解锁');
      flat(label + (m.boss || m.waves?.some(w => w.boss || w.spawn?.boss || w.spawn?.colossus) ? ' · 头目' : ''), r.x + r.w/2, r.y + u*0.9, u*0.26, col, 'center', 500, r.w*0.93);
    });
    line('点选任务查看简报 · 本周不同主线胜利 ' + weekly(I.save).wins.length + '/3 · 奖励 1000 资金', 7.64);
    if (page) tile({ ...rect(0, 8.36), h: u }, '上一章', PAL.cyan, () => page--);
    if (page + 1 < pages) tile({ ...rect(2, 8.36), h: u }, '下一章', PAL.cyan, () => page++);
  } else if (active === 1) {
    const frames = Object.entries(FRAMES), owned = ([k, f]) => !f.cost || I.save.frames?.[k];
    line('机体 ' + frames.filter(owned).length + '/' + frames.length + '    ·    ' + frameGoal(I.save), 2, PAL.amber);
    const cols = Math.ceil(frames.length / 2);
    frames.forEach(([k,f], i) => {
      const r = rect(i%cols, 2.52 + Math.floor(i/cols)*0.92, cols);
      tile({ ...r, h: 0.78*u }, f.name + (owned([k,f]) ? ' ✓' : ' ' + f.cost), owned([k,f]) ? PAL.green : PAL.dim, hangar);
    });
    paints.forEach((p, i) => {
      const r = rect(i, 4.64), own = I.save.wxPaint?.[p.id];
      const equipped = I.cfg.palette === p.id;
      tile(r, p.name + (equipped ? ' · 使用中' : own ? ' · 换上' : ''), own ? PAL.ink : PAL.dim, own ? () => {
        I.cfg.palette = p.id; I.saveCfg();
        I.G.player.setPalette(p.id);
        hangar();
      } : null, p.Armor);
      S.g.fillStyle = p.Accent; S.g.fillRect(r.x, r.y+r.h-0.1*u, r.w, 0.1*u);
      flat(p.goal, r.x+r.w/2, 6.38*u, 0.27*u, PAL.ink, 'center', 500, r.w);
    });
    line('点击已获得的涂装换上并预览 · 每周航线从远征进入', 7.4, PAL.dim);
    tile({ ...rect(2, 8.36), h: u }, '前往机库', PAL.cyan, hangar);
  } else {
    const diff = { easy: '新兵', normal: '正规', hard: '王牌' }[I.cfg.diff];
    line('无尽防线 · ' + diff + '    我的最佳 ' + (I.save.best['endless.'+I.cfg.diff] || 0) + ' 波', 1.94, PAL.amber, 0.4);
    if (shared && I.save.best['endless.'+I.cfg.diff]) tile({ ...rect(2,8.36), h:u }, '提交纪录', PAL.cyan, () => openRank(I, true));
    if (shared) {
      try { S.g.drawImage(shared, mid - 5.8*u, 2.38*u, 11.6*u, 5.56*u); }
      catch { shared = null; ranking = '无法显示好友榜，点击好友榜重试'; }
    } else line(ranking, 4.9);
  }
}
