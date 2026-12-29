// Canvas hangar for the WeChat build. main.js's buildGarage() still fills its (fake) DOM lists whenever the state
// is 'garage' or an option is clicked; this screen reads those elements and calls their onclick handlers, so prices,
// saving, medals and the preview mech all stay main.js's own logic. Only the layout and the touch handling live here.
import { garageSpend } from './stats.js';
import { PAL, unit, inRect, el, zh, wName, stripTags, money, text, flat, box, button, FONT, capsule } from './ui.js';
import { TIERS, Q, setMode } from './quality.js';
import { ENV } from './env.js';
import { WX, saveWX, today } from './store.js';
import { FRAMES, PART_SLOTS, SLOT_NAMES, partsReady } from '../../site/mech.js';

const TABS = [['up', '强化'], ['arm', '武器'], ['frame', '机体'], ['part', '部件'], ['chip', '芯片'], ['diff', '难度'], ['medal', '勋章'], ['set', '设置']];
const SLOTS = [['gR', '右臂'], ['gL', '左臂'], ['gS', '肩部']];
export const SUPPLY = { cr: 800, perDay: 3 };
const GS = { tab: 'up', slot: 0, scroll: {}, hits: [], list: null, maxScroll: 0, drag: null };
let ctx = null;   // { iv, startMission, goCurrent, regarage, missionName, toast, showRewarded, adMode, onAd }
export function initGarage(c) { ctx = c; }

// ---------------------------------------------------------------- read main.js's fake DOM
const kids = (id) => (el(id).children || []).slice();
function optItem(c) {
  const [n, d] = stripTags(c.innerHTML).split('\n');
  return { kind: 'opt', name: wName((n || '').trim()), desc: zh(d || ''), on: c.classList.contains('on'), go: () => c.onclick && c.onclick(), colors: c.innerHTML.match(/#[0-9a-fA-F]{6}/g) };
}
function rowItem(r) {
  const h = r.innerHTML || '', b = r.children[0] || null;
  const name = (h.match(/<b>(.*?)<\/b>/) || [])[1] || '', desc = (h.match(/<small>(.*?)<\/small>/) || [])[1] || '';
  const pips = (h.match(/<i /g) || []).length, lv = (h.match(/class="on"/g) || []).length;
  const label = b ? (b.textContent === 'MAX' ? '已满' : b.textContent.replace(/ C$/, ' 资金')) : '';
  return { kind: 'row', name, desc: zh(desc), pips, lv, label, can: !!b && !b.disabled, go: () => b && !b.disabled && b.onclick && b.onclick() };
}
// medals: main.js's buildMedals() fills #mList when the state is 'medals' (see refreshMedals)
function medalItem(d) {
  const h = d.innerHTML || '', sm = [...h.matchAll(/<small>(.*?)<\/small>/g)].map((m) => m[1]);
  const pw = (h.match(/width:(\d+)%/) || [])[1];
  const em = (h.match(/<em>(.*?)<\/em>/) || [])[1] || '';
  return { kind: 'medal', name: (h.match(/<b>(.*?)<\/b>/) || [])[1] || '', desc: sm[0] || '', prog: sm[1] || '', pk: pw ? +pw / 100 : -1, on: d.classList.contains('on'), label: em.replace(/ C$/, ' 资金') };
}
function refreshMedals() { const I = ctx.iv(); I.setState('medals'); ctx.regarage(); }
function items() {
  const I = ctx.iv();
  if (GS.tab === 'up') {
    const out = kids('gUp').map(rowItem).concat(kids('gChip2').map(rowItem));
    for (const c of kids('gWing')) {
      if (c.classList.contains('opts')) out.push({ kind: 'head', name: '僚机' }, ...c.children.map(optItem));
      else out.push(rowItem(c));
    }
    return out;
  }
  if (GS.tab === 'arm') return [{ kind: 'opt', name: '▶ 试射场', desc: '带着现在的配装打不会还手的靶机 · 不会受伤 · 显示每秒伤害', on: false, go: () => ctx.startMission('range') }].concat(kids(SLOTS[GS.slot][0]).map(optItem));
  if (GS.tab === 'frame') {
    // loadout slots (v81, main.js save.slots): tap a saved one to equip it, the 存入 row stores what you have on now
    const slotRows = I.slots ? [{ kind: 'head', name: '配装方案 · 机体、部件、武器、芯片、涂装一起保存' }, ...[0, 1, 2].flatMap((i) => {
      const sm = I.slots.summary(i);
      return [{ kind: 'opt', name: `方案 ${i + 1}${sm ? '' : '（空）'}`, desc: sm || '点下面一行把当前配装存进来', on: false,
        go: () => { if (!sm) { ctx.toast('这个方案还是空的'); return; } I.slots.load(i); ctx.regarage(); ctx.toast(`已换上方案 ${i + 1}`); } },
        { kind: 'opt', name: `　↳ 存入方案 ${i + 1}${sm ? '（覆盖）' : ''}`, desc: '保存现在的机体、部件、武器、芯片和涂装', on: false, go: () => { I.slots.save(i); ctx.regarage(); ctx.toast(`已存入方案 ${i + 1}`); } }];
    })] : [];
    const fr = Object.values(FRAMES);   // the DOM option only carries the English name as its subtitle
    // a frame not owned yet: main.js writes '<cost> C · …' in its <small> and marks it 'buy' or 'nocr' (zh() would drop the price)
    const out = kids('gFrame').map((c) => {
      const it = optItem(c), f = fr.find((x) => x.name === it.name); if (!f) return it;
      const m = (stripTags(c.innerHTML).split('\n')[1] || '').match(/^\s*(\d+) C\b/), stats = `装甲 ${f.hp} · 速度 ×${f.speed} · 能量 ${f.en} · 推进 ×${f.boost} · 受伤 ×${f.armor}`;
      if (!m || it.on) return { ...it, desc: stats };
      const poor = c.classList.contains('nocr');
      return { ...it, desc: `${m[1]} 资金 · ${stats}`, buy: poor ? '资金不足' : '购买', poor, go: poor ? () => ctx.toast(`还差 ${m[1] - (ctx.iv().save.cr || 0)} 资金`) : it.go };
    });
    out.unshift(...slotRows);
    out.push({ kind: 'paint', name: '涂装', sw: kids('gPaint').map(optItem) });
    // camouflage (main.js #gCamo): bought once, then free to switch; '<cost> C' in the <small> means not owned yet
    const camo = kids('gCamo');
    if (camo.length) {
      out.push({ kind: 'head', name: '迷彩' });
      for (const c of camo) {
        const it = optItem(c), m = (stripTags(c.innerHTML).split('\n')[1] || '').match(/^\s*(\d+) C\b/);
        if (!m || it.on) { out.push({ ...it, desc: it.on ? '当前迷彩，所有涂装通用' : '已拥有 · 点击换上' }); continue; }
        const poor = c.classList.contains('nocr');
        out.push({ ...it, desc: `${m[1]} 资金 · 买下后所有涂装通用`, buy: poor ? '资金不足' : '购买', poor, go: poor ? () => ctx.toast(`还差 ${m[1] - (ctx.iv().save.cr || 0)} 资金`) : it.go });
      }
    }
    out.push({ kind: 'note', name: zh(stripTags(el('gStats').innerHTML).replace(/ · /g, ' · ')), wrap: true });
    return out;
  }
  if (GS.tab === 'part') {
    // main.js writes prices as '1800 C · 锁定范围 +30%'; zh() drops segments without Chinese, so turn 'C' into 资金 first
    const pItem = (c) => {
      const it = optItem(c), d = (stripTags(c.innerHTML).split('\n')[1] || '').replace(/(\d+) C\b/g, '$1 资金');
      it.desc = zh(d) || (it.on ? '' : '点击装备');
      return it;
    };
    if (!partsReady()) return [{ kind: 'note', name: '部件模型未载入' }];
    const out = [{ kind: 'note', name: '整套方案一键补齐缺的部件并装上 · 部件影响机体数值，见「机体」页底部' }, { kind: 'head', name: '整套方案' }];
    out.push(...kids('gBuild').map(pItem));
    kids('gParts').forEach((row, i) => {
      const s = PART_SLOTS[i]; if (!s) return;
      const o = (row.children || []).find((c) => c.classList && c.classList.contains('opts')) || (row.children || [])[(row.children || []).length - 1];
      out.push({ kind: 'head', name: SLOT_NAMES[s][0] }, ...((o && o.children) || []).map(pItem));
    });
    return out;
  }
  if (GS.tab === 'chip') return [{ kind: 'note', name: `已装 ${el('gChipN').textContent || ''} · 点击装上 / 卸下` }].concat(kids('gChip').map(optItem));
  if (GS.tab === 'diff') {
    // challenge modifiers: main.js's buildTitle() puts one .chip button per modifier in #tMods ('玻璃机体 +30%', title = effect);
    // its onclick toggles cfg.mods and rebuilds them, so the list is re-read after every tap
    const out = kids('gDiff').map(optItem);
    const mods = kids('tMods').filter((b) => b.classList && b.classList.contains('chip'));
    if (mods.length) {
      out.push({ kind: 'head', name: '挑战词条' }, { kind: 'note', name: '开启后任务更难，报酬按百分比加成，可以叠加；远征里不生效' });
      for (const b of mods) {
        const forced = b.classList.contains('forced'), on = b.classList.contains('on');
        const m = (b.textContent || '').match(/^(.*?)\s*\+(\d+)%$/), eff = String(b.title || '').split(' · ')[0];
        out.push({ kind: 'opt', name: m ? m[1] : b.textContent, desc: `${eff} · 报酬 +${m ? m[2] : '?'}%${forced ? ' · 每日挑战强制开启' : ''}`, on,
          go: forced ? () => ctx.toast('每日挑战强制开启这个词条') : () => { b.onclick && b.onclick(); ctx.regarage(); } });
      }
    }
    return out;
  }
  if (GS.tab === 'medal') {
    // ace roster: main.js's buildAces() writes #gAces as an HTML string ('<div class="opt ace on"><i style=…></i>name<small>…</small></div>' per ace)
    const aces = String(el('gAces').innerHTML || '').split('<div class="opt ace').slice(1).map((h) => {
      const name = stripTags(h.replace(/^[^>]*>/, '').replace(/<small>[\s\S]*$/, '')).trim(), desc = stripTags((h.match(/<small>([\s\S]*?)<\/small>/) || [])[1] || '');
      return { kind: 'medal', name: name || '？？？', desc, prog: '', pk: -1, on: /^ on/.test(h), label: '' };
    });
    const met = aces.filter((a) => a.name !== '？？？'), unmet = aces.length - met.length;   // unseen ones fold into one line
    const head = aces.length ? [{ kind: 'head', name: `王牌机师 ${el('gAceN').textContent || ''} · 在任务中随机空降，首次击败解锁同款涂装` }, ...met,
      ...(unmet ? [{ kind: 'note', name: `还有 ${unmet} 名王牌尚未遭遇` }] : []), { kind: 'head', name: '勋章' }] : [];
    const CV = I.career ? I.career() : null, cv = (k) => (CV ? (CV.top.find((r) => r[0] === k) || [])[1] || '' : '');
    const car = CV ? [{ kind: 'head', name: '生涯数据' }, { kind: 'note', name: `出击 ${cv('出击')} · 胜利 ${cv('胜利')} · 作战时间 ${cv('作战时间')} · 击毁 ${cv('击毁（全部）')} · 命中率 ${cv('命中率')}` },
      ...(CV.wpn.length ? [{ kind: 'note', name: `最常用武器：${CV.wpn.slice(0, 3).map((r) => `${r[0]}（${r[1]} 局）`).join('、')}` }] : []),
      ...(CV.kills.length ? [{ kind: 'note', name: `击毁最多：${CV.kills.slice(0, 4).map((r) => `${r[0]} ${r[1]}`).join(' · ')}` }] : [])] : [];
    const HS = I.history ? I.history(8) : [];   // recent runs (v83): the last eight scored runs, newest first
    const hst = CV ? [{ kind: 'head', name: '最近战绩' }, ...(HS.length ? HS.map((h) => ({ kind: 'medal', name: `${h.name} · ${h.diff}`,
      desc: `${h.when} · 用时 ${h.time} · 击毁 ${h.kills} · +${h.cr} 资金 · ${h.build}`, on: h.win, label: h.res, pk: -1, prog: '' }))
      : [{ kind: 'note', name: '打完一局后开始记录' }])] : [];
    const CT = I.contracts ? I.contracts.view() : null;   // daily contracts (v79): one swap per day, tap an unfinished one to swap it
    const cts = CT ? [{ kind: 'head', name: `每日委托 ${CT.L.filter((c) => c.done).length}/3 · 零点刷新 · ${CT.bonus ? `全部完成奖励 +${CT.need} 已领取` : `全部完成再得 +${CT.need}`}` },
      ...CT.L.map((c, i) => ({ kind: 'medal', name: c.desc, desc: c.done ? `已完成 · 获得 ${c.cr} 资金` : CT.rr ? '今天已经换过一个委托' : '点击换一个（每天可换一次）', on: c.done,
        label: c.done ? '已完成' : `+${c.cr}`, pk: c.done ? -1 : Math.min(1, c.p / c.n), prog: `${c.p} / ${c.n}`,
        go: c.done || CT.rr ? null : () => I.contracts.swap(i) }))] : [];
    const CX = I.codex ? I.codex.list() : null, cxCur = I.codex && I.codex.cur() ? I.codex.cur().kind : null;   // enemy codex (v80): tap a row to put that model in the hangar
    const cxSeen = CX ? CX.filter((c) => c.seen) : [];
    const cxr = CX ? [{ kind: 'head', name: `敌机图鉴 ${cxSeen.length}/${CX.length} · 点一行在机库里查看模型${cxCur ? '，再点一次换回机甲' : ''}` },
      ...cxSeen.map((c) => ({ kind: 'medal', name: c.name, desc: `${c.desc}${c.where.length ? ` 出现于：${c.where.slice(0, 3).join('、')}${c.where.length > 3 ? ' 等' : ''}` : ''}`, on: c.kind === cxCur,
        label: `×${c.kills}`, pk: -1, prog: '', go: () => I.codex.preview(c.kind === cxCur ? null : c.kind) })),
      ...(CX.length > cxSeen.length ? [{ kind: 'note', name: `还有 ${CX.length - cxSeen.length} 种敌机尚未击毁 · 击毁一次后解锁资料` }] : [])] : [];
    const WK = I.weekly ? I.weekly.view() : null;   // weekly ops (v82): tap an open one to sortie with its forced modifiers
    const wks = WK && WK.L.length ? [{ kind: 'head', name: `本周作战 ${WK.L.filter((o) => o.done).length}/${WK.L.length} · 还剩 ${WK.left} 天 · ${WK.bonus ? '本周已全胜' : `三场全胜再得 +${WK.need}`}` },
      ...WK.L.map((o, i) => ({ kind: 'medal', name: o.name, desc: `强制词条：${o.mods.join(' / ')}${o.done ? ' · 已完成' : ' · 点击出击'}`, on: o.done,
        label: o.done ? '已完成' : `+${WK.cr}`, pk: -1, prog: '', go: o.done ? null : () => { const k = I.weekly.arm(i); if (k) ctx.startMission(k); } }))] : [];
    return [{ kind: 'note', name: `已获得 ${el('mCount').textContent || ''} · 每枚勋章首次达成时奖励资金` }, ...cts, ...wks, ...car, ...hst, ...cxr, ...head].concat(kids('mList').map(medalItem));
  }
  // settings: quality tiers (this build's own) + replay the tutorial
  const cur = `当前「${TIERS[Q.tier].name}」${Q.fps ? ` · 上局约 ${Math.round(Q.fps)} 帧` : ''}${ENV.mode === 'probe' ? ' · 兼容光照' : ''}`;
  return [
    { kind: 'opt', name: '画质：自动（推荐）', desc: `按实际帧率自动降档 · ${cur}`, on: Q.mode === 'auto', go: () => setMode('auto') },
    ...TIERS.map((t, i) => ({ kind: 'opt', name: `画质：${t.name}`, desc: [`${t.msaa ? '抗锯齿 · ' : ''}${t.bloom ? '辉光 · ' : ''}${t.shadow ? `阴影 ${t.shadow}` : '无阴影'}`, `渲染倍率 ${t.dpr}`].join(' · '), on: Q.mode === String(i), go: () => setMode(String(i)) })),
    { kind: 'head', name: '操作与画面 · 点一行切换' },
    ...ctlRows(),
    { kind: 'opt', name: '重玩新兵训练', desc: '一分钟复习移动、开火、悬浮', on: false, go: () => ctx.startMission('wx_intro') },
  ];
}
// shake and invert-Y live in main.js's (fake) #shake / #invY inputs: write the value and call its handler, so cfg is set and saved as on the web
const SHAKES = [[1, '强'], [0.5, '弱'], [0, '关']], AIMS = [[1.6, '强'], [1, '标准'], [0, '弱']];
const nextOf = (list, v) => list[(Math.max(0, list.findIndex((o) => Math.abs(o[0] - v) < 0.01)) + 1) % list.length][0];
const nameOf = (list, v) => (list.find((o) => Math.abs(o[0] - v) < 0.01) || [0, `${Math.round(v * 100)}%`])[1];
function ctlRows() {
  const I = ctx.iv(), shake = I.cfg.shake ?? 1, inv = !!I.cfg.invY, aim = WX.aim ?? 1;
  const fire = (id, ev, set) => { const e = el(id); set(e); if (e[ev]) e[ev]({ target: e }); };
  return [
    { kind: 'opt', name: `自动开火：${WX.autoFire ? '开' : '关'}`, desc: '锁定射程内的敌机后右臂自动射击 · 近战和蓄力武器仍要手动按', on: !!WX.autoFire, go: () => { WX.autoFire = !WX.autoFire; saveWX(); } },
    { kind: 'opt', name: `镜头震动：${nameOf(SHAKES, shake)}`, desc: '受击和爆炸时镜头的晃动 · 强 / 弱 / 关', on: false, go: () => fire('shake', 'oninput', (e) => { e.value = String(nextOf(SHAKES, shake)); }) },
    { kind: 'opt', name: `视角上下反转：${inv ? '开' : '关'}`, desc: '开启后手指向上拖动时视角向下看', on: inv, go: () => fire('invY', 'onchange', (e) => { e.checked = !inv; }) },
    { kind: 'opt', name: `辅助瞄准：${nameOf(AIMS, aim)}`, desc: '按住开火时准星向锁定目标靠拢的力度 · 强 / 标准 / 弱', on: false, go: () => { WX.aim = nextOf(AIMS, aim); saveWX(); } },
  ];
}

// ---------------------------------------------------------------- layout
function L() {
  const W = innerWidth, H = innerHeight, u = unit();
  const x0 = W * 0.42, x1 = W - 0.35 * u, tabH = 0.85 * u, top = Math.max(0.35 * u, capsule().bottom + 0.22 * u);   // tabs start below WeChat's capsule, which covered the last ones
  const subH = GS.tab === 'arm' ? 0.8 * u : 0;
  const list = { x: x0, y: top + tabH + 0.2 * u + (subH ? subH + 0.15 * u : 0), w: x1 - x0, h: 0 };
  list.h = H - 0.35 * u - list.y;
  return { W, H, u, x0, x1, top, tabH, subH, list, rowH: 1.18 * u };
}
const supplyLeft = () => (WX.supplyDay === today() ? Math.max(0, SUPPLY.perDay - WX.supplyN) : SUPPLY.perDay);

// break a ' · ' list into lines that fit maxW, never inside an entry (a build with many parts has a dozen stats)
function statLines(str, maxW, size) {
  const g = ctx.g(), out = [];
  g.font = `500 ${Math.round(size)}px ${FONT}`;
  for (const p of str.split(' · ')) {
    const last = out[out.length - 1], j = last === undefined ? p : `${last} · ${p}`;
    if (last !== undefined && g.measureText(j).width <= maxW) out[out.length - 1] = j; else out.push(p);
  }
  return out;
}

export function drawGarage() {
  const I = ctx.iv(), g = ctx.g(), Ly = L(), { W, H, u, x0, x1, top, tabH, list, rowH } = Ly;
  GS.hits = [];
  const hit = (r, fn) => GS.hits.push({ r, fn });
  // left column: title, money, supply, back / sortie
  g.fillStyle = 'rgba(4,8,12,0.35)'; g.fillRect(0, 0, W, H);
  text('机库', 0.5 * u, 0.75 * u, 0.6 * u, PAL.ink, 'left', 800);
  text(money(I.save.cr), 0.5 * u, 1.45 * u, 0.4 * u, PAL.amber, 'left', 700);
  // two buttons, the 0.4u margin and the 0.3u gap end 0.2u before the right panel (its box starts at x0 - 0.15u); only 4:3 screens hit this limit
  const bw = Math.min(W * 0.18, 3.6 * u, (x0 - 1.05 * u) / 2), bh = 1.0 * u, by = H - bh - 0.35 * u;
  const back = { x: 0.4 * u, y: by, w: bw, h: bh }, go = { x: 0.4 * u + bw + 0.3 * u, y: by, w: bw, h: bh };
  button(back, '返回', PAL.dim); hit(back, () => I.setState('title'));
  button(go, '出击', PAL.cyan); hit(go, () => ctx.goCurrent());
  flat(`任务：${ctx.missionName()}`, 0.45 * u, by - 0.35 * u, 0.3 * u, PAL.dim, 'left', 500, bw * 2 + 0.3 * u);
  const left = supplyLeft(), sup = { x: 0.4 * u, y: by - 1.9 * u, w: bw * 2 + 0.3 * u, h: 0.95 * u };
  const supT = left ? `${ctx.adMode() === 'video' ? '▶ ' : ''}领取补给 +${SUPPLY.cr} 资金（今日还剩 ${left} 次）` : '今日补给已领完';
  g.font = `700 ${Math.round(sup.h * 0.36)}px ${FONT}`;   // on a tablet's 4:3 screen the label is wider than the button: shrink it to fit
  button(sup, supT, left ? PAL.amber : PAL.off, 0.36 * Math.min(1, (sup.w - 0.5 * u) / g.measureText(supT).width));
  if (left) hit(sup, () => ctx.showRewarded((ok) => {
    ctx.onAd('supply', ok);
    if (!ok) { ctx.toast('视频未看完，没有领到补给'); return; }
    if (WX.supplyDay !== today()) { WX.supplyDay = today(); WX.supplyN = 0; }
    WX.supplyN++; saveWX();
    I.save.cr += SUPPLY.cr; I.save.earned = (I.save.earned || 0) + SUPPLY.cr; I.writeSave();
    ctx.regarage();   // rebuild main.js's lists so the buy buttons see the new balance
    ctx.toast(`补给到账 · +${SUPPLY.cr} 资金`);
  }));
  // right panel
  box({ x: x0 - 0.15 * u, y: top - 0.15 * u, w: x1 - x0 + 0.3 * u, h: H - top }, 'rgba(6,12,18,0.72)');
  const tw = (x1 - x0) / TABS.length;
  TABS.forEach(([k, n], i) => {
    const r = { x: x0 + i * tw + 2, y: top, w: tw - 4, h: tabH }, on = GS.tab === k;
    box(r, on ? 'rgba(95,227,255,0.22)' : 'rgba(10,20,28,0.8)', on ? PAL.cyan : PAL.line, on ? 2 : 1);
    text(n, r.x + r.w / 2, r.y + r.h / 2, 0.36 * u, on ? PAL.ink : PAL.dim, 'center', 700);
    hit(r, () => { GS.tab = k; if (k === 'medal') refreshMedals(); else if (I.codex) I.codex.preview(null); });
  });
  if (GS.tab === 'arm') {
    const sw = (x1 - x0) / 3, y = top + tabH + 0.2 * u;
    SLOTS.forEach(([, n], i) => {
      const r = { x: x0 + i * sw + 2, y, w: sw - 4, h: Ly.subH }, on = GS.slot === i;
      box(r, on ? 'rgba(255,190,80,0.2)' : 'rgba(10,20,28,0.6)', on ? PAL.amber : PAL.line, 1);
      text(n, r.x + r.w / 2, r.y + r.h / 2, 0.32 * u, on ? PAL.ink : PAL.dim);
      hit(r, () => { GS.slot = i; });
    });
  }
  // scrolling list
  const its = items(), key = GS.tab === 'arm' ? 'arm' + GS.slot : GS.tab;
  const heights = its.map((it) => (it.wrap ? (it.lines = statLines(it.name, list.w - 8, 0.28 * u)).length * 0.42 * u + 0.28 * u : it.kind === 'head' || it.kind === 'note' ? 0.7 * u : it.kind === 'paint' ? 1.4 * u : rowH));
  const total = heights.reduce((a, b) => a + b + 0.12 * u, 0);
  GS.maxScroll = Math.max(0, total - list.h); GS.list = list; GS.key = key;
  const sc = GS.scroll[key] = Math.min(GS.maxScroll, Math.max(0, GS.scroll[key] || 0));
  g.save(); g.beginPath(); g.rect(list.x, list.y, list.w, list.h); g.clip();
  let y = list.y - sc;
  its.forEach((it, i) => {
    const hh = heights[i], r = { x: list.x, y, w: list.w, h: hh };
    y += hh + 0.12 * u;
    if (r.y + hh < list.y || r.y > list.y + list.h) return;
    const vis = (rr) => ({ ...rr, y: Math.max(rr.y, list.y), h: Math.min(rr.y + rr.h, list.y + list.h) - Math.max(rr.y, list.y) });
    if (it.kind === 'head') { flat(it.name, r.x + 4, r.y + hh / 2, 0.32 * u, PAL.amber, 'left', 700); return; }
    if (it.lines) { it.lines.forEach((s, k) => flat(s, r.x + 4, r.y + (0.35 + 0.42 * k) * u, 0.28 * u, PAL.dim, 'left', 500, r.w - 8)); return; }
    if (it.kind === 'note') { flat(it.name, r.x + 4, r.y + hh / 2, 0.28 * u, PAL.dim, 'left', 500, r.w - 8); return; }
    if (it.kind === 'paint') {
      flat('涂装', r.x + 6, r.y + 0.32 * u, 0.3 * u, PAL.dim, 'left', 600);
      const s = Math.min(0.8 * u, (r.w - 12) / Math.max(1, it.sw.length) - 0.2 * u);
      it.sw.forEach((p, j) => {
        const q = { x: r.x + 6 + j * (s + 0.2 * u), y: r.y + 0.55 * u, w: s, h: s * 0.75 };
        const c = p.colors || ['#888888'];
        g.fillStyle = c[0]; g.fillRect(q.x, q.y, q.w, q.h);
        if (c[1]) { g.fillStyle = c[1]; g.fillRect(q.x + q.w * 0.6, q.y, q.w * 0.4, q.h * 0.5); }
        if (c[2]) { g.fillStyle = c[2]; g.fillRect(q.x + q.w * 0.6, q.y + q.h * 0.5, q.w * 0.4, q.h * 0.5); }
        g.strokeStyle = p.on ? PAL.cyan : 'rgba(255,255,255,0.3)'; g.lineWidth = p.on ? 3 : 1; g.strokeRect(q.x, q.y, q.w, q.h);
        hit(vis(q), p.go);
      });
      return;
    }
    if (it.kind === 'medal') {
      box(r, it.on ? 'rgba(255,190,80,0.14)' : 'rgba(12,22,30,0.85)', it.on ? PAL.amber : 'rgba(95,227,255,0.18)', 1);
      text(it.on ? '★' : '☆', r.x + 0.5 * u, r.y + hh / 2, 0.5 * u, it.on ? PAL.amber : PAL.dim);
      const tw2 = r.w - 3.4 * u;
      flat(it.name, r.x + 1.0 * u, r.y + hh * 0.32, 0.34 * u, it.on ? PAL.ink : PAL.dim, 'left', 700, tw2);
      flat(it.desc, r.x + 1.0 * u, r.y + hh * 0.7, 0.25 * u, PAL.dim, 'left', 500, tw2);
      text(it.label, r.x + r.w - 0.3 * u, r.y + hh * 0.36, 0.28 * u, it.on ? PAL.amber : PAL.ink, 'right', 700);
      if (it.pk >= 0) {
        const bx = r.x + r.w - 2.3 * u, by2 = r.y + hh * 0.66, bw2 = 2.0 * u;
        g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(bx, by2, bw2, 0.1 * u);
        g.fillStyle = PAL.cyan; g.fillRect(bx, by2, bw2 * it.pk, 0.1 * u);
        flat(it.prog, bx, by2 + 0.25 * u, 0.2 * u, PAL.dim, 'left', 500, bw2);
      }
      if (it.go) hit(vis(r), it.go);   // daily contract rows: tap to swap
      return;
    }
    const on = it.kind === 'opt' && it.on;
    box(r, on ? 'rgba(95,227,255,0.16)' : 'rgba(12,22,30,0.85)', on ? PAL.cyan : 'rgba(95,227,255,0.18)', on ? 2 : 1);
    const rw = it.kind === 'row' ? 3.0 * u : on || it.buy ? 1.6 * u : 0;
    flat(it.name, r.x + 0.3 * u, r.y + hh * 0.34, 0.36 * u, PAL.ink, 'left', 700, r.w - rw - 0.5 * u);
    flat(it.desc, r.x + 0.3 * u, r.y + hh * 0.72, 0.26 * u, PAL.dim, 'left', 500, r.w - rw - 0.5 * u);
    if (it.kind === 'row') {
      if (it.pips) for (let k = 0; k < it.pips; k++) { g.fillStyle = k < it.lv ? PAL.amber : 'rgba(255,255,255,0.18)'; g.fillRect(r.x + r.w - rw - 0.2 * u - (it.pips - k) * 0.28 * u, r.y + hh * 0.3, 0.2 * u, 0.12 * u); }
      const b = { x: r.x + r.w - rw, y: r.y + hh * 0.18, w: rw - 0.2 * u, h: hh * 0.64 };
      button(b, it.label, it.can ? PAL.amber : PAL.off, 0.4);
      if (it.can) hit(vis(b), it.go);
    } else {
      if (on) text(GS.tab === 'set' || GS.tab === 'diff' ? '已选' : '已装备', r.x + r.w - 0.3 * u, r.y + hh / 2, 0.3 * u, PAL.cyan, 'right');
      else if (it.buy) text(it.buy, r.x + r.w - 0.3 * u, r.y + hh / 2, 0.3 * u, it.poor ? PAL.dim : PAL.amber, 'right');
      hit(vis(r), it.go);
    }
  });
  g.restore();
  if (GS.maxScroll > 0) {   // scrollbar
    const k = list.h / (list.h + GS.maxScroll), th = Math.max(0.8 * u, list.h * k);
    g.fillStyle = 'rgba(95,227,255,0.35)'; g.fillRect(x1 + 0.08 * u, list.y + (list.h - th) * (sc / GS.maxScroll), 3, th);
  }
}

// ---------------------------------------------------------------- touch: drag the list to scroll, tap to pick
export function garageStart(t) { if (!GS.drag) GS.drag = { id: t.identifier, x: t.clientX, y: t.clientY, s: GS.scroll[GS.key] || 0, moved: false, inList: GS.list && inRect(GS.list, t.clientX, t.clientY) }; }
export function garageMove(t) {
  const d = GS.drag; if (!d || d.id !== t.identifier) return;
  const dy = t.clientY - d.y;
  if (Math.abs(dy) > 8 || Math.abs(t.clientX - d.x) > 8) d.moved = true;
  if (d.moved && d.inList) GS.scroll[GS.key] = Math.min(GS.maxScroll, Math.max(0, d.s - dy));
}
export function garageEnd(t) {
  const d = GS.drag; if (!d || d.id !== t.identifier) return;
  GS.drag = null;
  if (d.moved) return;
  const h = GS.hits.slice().reverse().find((q) => q.r.h > 0 && inRect(q.r, t.clientX, t.clientY));
  if (h) {
    const save = ctx.iv().save, before = save.cr;
    h.fn();
    if (save.cr < before) garageSpend(before - save.cr);
  }
}
// entering the hangar on the medals tab: main.js only rebuilds #mList on setState('medals')
export function garageEnter() { if (GS.tab === 'medal') refreshMedals(); }
export const garageState = GS;
