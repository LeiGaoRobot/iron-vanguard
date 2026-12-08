// Online leaderboard client (design in ../LEADERBOARD.md; backends in ../leaderboard/: mock_server.py, worker/).
// Two gates, both required before any network request:
//   lbAvailable(): the page is served from localhost / 127.0.0.1 (dev: any server URL, default the mock), or
//                  PROD_URL is set and the page is on one of PROD_HOSTS (never the Artifact, the APK or WeChat)
//   lbOn():        the player switched it on in Settings and chose a nickname (off by default)
// main.js calls lbInit(ctx) once, then lbSettings() / lbTitle() / lbBadge() / lbAfterRun() from its screens.
import { T_, LANG } from './i18n.js';

const KEY = 'ironvanguard.lb.v1';
const DEF_URL = 'http://127.0.0.1:8215';
// Launch switch: set PROD_URL to the deployed Worker (https://iron-vanguard-lb.<account>.workers.dev) together with the
// privacy-policy update (leaderboard/privacy_section.md). Empty = the leaderboard does not exist outside localhost.
const PROD_URL = '';
const PROD_HOSTS = ['leigaorobot.github.io'];
const PRIV = 'privacy.html#' + (LANG === 'en' ? 'leaderboard-en' : 'leaderboard');   // docs/privacy.html section ids
const isDev = () => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname); } catch (e) { return false; } };
const st = { on: false, pid: '', name: '', url: DEF_URL };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage unavailable */ }
const saveSt = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
let C = null;   // context from main.js
const DIFF_KEYS = ['easy', 'normal', 'hard'];

export function lbAvailable() {
  try {
    if (typeof wx !== 'undefined') return false;
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return false;
    if (isDev()) return true;
    return !!PROD_URL && location.protocol === 'https:' && PROD_HOSTS.includes(location.hostname);
  } catch (e) { return false; }
}
const baseUrl = () => (isDev() ? st.url || DEF_URL : PROD_URL);
export const lbOn = () => lbAvailable() && !!st.on && !!st.pid && !!st.name;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (t) => { t = Math.round(t); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };   // rounded like save.best
const newPid = () => { const b = new Uint8Array(16); crypto.getRandomValues(b); return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''); };
const dailyKey = (diff) => `${C.MISSIONS.daily.bestKey}.${diff}`;
const keyFor = (mk, diff) => `${(C.MISSIONS[mk] && C.MISSIONS[mk].bestKey) || mk}.${diff}`;

async function api(path, body) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tm = setTimeout(() => ctl && ctl.abort(), 4000);
  try {
    const r = await fetch(baseUrl().replace(/\/+$/, '') + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl && ctl.signal } : { signal: ctl && ctl.signal });
    const j = await r.json().catch(() => ({ ok: false, error: 'HTTP ' + r.status }));
    if (!r.ok || !j.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  } finally { clearTimeout(tm); }
}
const errText = (e) => (e && e.name === 'AbortError' ? T_('排行榜服务器没有响应') : /fetch|network/i.test(String(e && e.message)) ? T_('连不上排行榜服务器') : T_`排行榜：${e && e.message ? e.message : e}`);

// boards are cached for 30 s so the title screen (rebuilt on every click) does not refetch
const cache = new Map();
function board(key, limit = 10, fresh = false) {
  const c = cache.get(key);
  if (!fresh && c && Date.now() - c.at < 30000 && c.limit >= limit) return c.p;
  const p = api(`/v1/board?key=${encodeURIComponent(key)}&limit=${limit}&pid=${st.pid}`);
  cache.set(key, { at: Date.now(), limit, p });
  p.catch(() => cache.delete(key));
  return p;
}

const CSS = `
.mis .lbb { position: absolute; right: 12px; top: 3px; font-family: var(--num); font-size: 10px; color: var(--amber); }
.lbline { margin-top: 4px; font-size: 12px; color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lbline b { color: var(--amber); font-weight: 600; } .lbline a { color: #7fd8ff; } .lbline .bad, #lbPop .bad, #rBoard .bad { color: #ff8a7a; }
#lbPop { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; background: rgba(6, 9, 12, 0.6); padding: 16px; box-sizing: border-box; }
#lbPop .card { max-width: 460px; max-height: 92vh; overflow-y: auto; }
#lbPop .sub { color: var(--dim); font-size: 13px; margin-top: 2px; }
.lbtabs { display: flex; gap: 6px; margin: 12px 0 8px; } .lbtabs button { flex: 1; }
.lbtabs button.on { border-color: var(--amber); color: var(--amber); }
.lblist { font-size: 14px; } .lblist.sm { font-size: 13px; }
.lbr { display: grid; grid-template-columns: 30px 1fr auto 52px; gap: 8px; align-items: baseline; padding: 3px 4px; border-bottom: 1px solid rgba(120, 220, 255, 0.08); }
.lbr i { font-style: normal; font-family: var(--num); color: var(--dim); text-align: right; }
.lbr small { color: var(--dim); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; }
.lbr b { font-family: var(--num); text-align: right; }
.lbr.me { background: rgba(255, 190, 80, 0.12); } .lbr.me span, .lbr.me b { color: var(--amber); }
.lbgap, .lbtot, .lbempty, .lbnote { color: var(--dim); font-size: 12px; padding: 4px; } .lbtot { text-align: right; }
#rBoard { margin-top: 12px; border-top: 1px solid rgba(120, 220, 255, 0.15); padding-top: 8px; text-align: left; }
#rBoard .lbhead { font-size: 15px; color: var(--amber); } #rBoard a { color: #7fd8ff; font-size: 13px; } #rBoard .lbhead span { color: var(--dim); font-size: 13px; } #rBoard em { color: var(--green); font-style: normal; font-size: 13px; }
`;

export function lbInit(ctx) {
  C = ctx;
  if (!lbAvailable()) return;
  const css = document.createElement('style'); css.id = 'lbCss'; css.textContent = CSS; document.head.appendChild(css);
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && document.getElementById('lbPop')) { e.stopImmediatePropagation(); closePop(); } }, true);
  window.__lb = { st, board, demo: lbDemo, open: openPop };
}

// ---------------------------------------------------------------- settings section
export function lbSettings() {
  if (!lbAvailable()) return;
  let sec = document.getElementById('lbSec');
  if (!sec) {
    const grid = document.querySelector('#settings .sgrid'); if (!grid) return;
    sec = document.createElement('div'); sec.className = 'ssec'; sec.id = 'lbSec';
    sec.innerHTML = `<h3>${T_('在线排行榜（实验）')}</h3>
      <div class="row"><label><input type="checkbox" id="lbOnBox"> <span>${T_('上传每日挑战与任务通关成绩')}</span></label></div>
      <div class="row"><span>${T_('昵称')}</span> <input type="text" id="lbName" maxlength="16" spellcheck="false" placeholder="${T_('2–16 个字')}"></div>
      <div class="kbhint">${T_('默认关闭。开启后才会联网：上传昵称、随机玩家编号、任务、难度、用时、击毁、伤害、命中与机体配装；不需要账号，不读取设备信息。服务器会看到你的 IP 地址（只用于限制刷榜）。')}</div>
      ${isDev() ? `<div class="row"><span>${T_('服务器')}</span> <input type="text" id="lbUrl" spellcheck="false"></div>` : ''}
      <div class="kbhint"><a href="${PRIV}" target="_blank" rel="noopener">${T_('隐私说明')}</a></div>
      <div class="btns sm"><button type="button" id="lbTest">${T_('测试连接')}</button><button type="button" id="lbForget">${T_('删除我的成绩')}</button></div>
      <div class="kbhint" id="lbMsg"></div>`;
    grid.appendChild(sec);
    const box = sec.querySelector('#lbOnBox'), nm = sec.querySelector('#lbName'), url = sec.querySelector('#lbUrl'), msg = sec.querySelector('#lbMsg');
    const say = (t, bad) => { msg.textContent = t; msg.style.color = bad ? '#ff8a7a' : ''; };
    box.onchange = () => {
      C.sfx('ui');
      if (box.checked && nm.value.trim().length < 2) { box.checked = false; say(T_('先填一个 2–16 个字的昵称'), true); nm.focus(); return; }
      st.on = box.checked; if (st.on && !st.pid) st.pid = newPid();
      st.name = nm.value.trim(); saveSt(); cache.clear();
      say(st.on ? T_('已开启：通关成绩会上传到上面的服务器') : T_('已关闭：不再联网'));
    };
    nm.onchange = () => { st.name = nm.value.trim().slice(0, 16); if (st.name.length < 2 && st.on) { st.on = false; box.checked = false; } saveSt(); };
    if (url) url.onchange = () => { st.url = url.value.trim() || DEF_URL; saveSt(); cache.clear(); };
    sec.querySelector('#lbTest').onclick = async () => {
      C.sfx('ui'); say(T_('连接中…'));
      try { await api('/v1/health'); say(T_('连接正常')); } catch (e) { say(errText(e), true); }
    };
    sec.querySelector('#lbForget').onclick = async () => {
      C.sfx('ui');
      if (!st.pid) { say(T_('这台设备没有上传过成绩')); return; }
      say(T_('删除中…'));
      try { const j = await api('/v1/forget', { pid: st.pid }); st.pid = ''; st.on = false; box.checked = false; saveSt(); cache.clear(); say(T_`已删除 ${j.removed} 条成绩，并忘记了这台设备的玩家编号`); }
      catch (e) { say(errText(e), true); }
    };
  }
  sec.querySelector('#lbOnBox').checked = lbOn();
  sec.querySelector('#lbName').value = st.name;
  if (sec.querySelector('#lbUrl')) sec.querySelector('#lbUrl').value = st.url;
}

// ---------------------------------------------------------------- title screen: daily card badge + briefing line
export function lbBadge(k) {   // html for a mission card; filled in when the board arrives
  if (k !== 'daily' || !lbOn()) return '';
  const key = dailyKey(C.diff()), id = 'lbB';
  board(key).then((j) => { const el = document.getElementById(id); if (el) el.textContent = j.you ? `#${j.you.rank}` : j.total ? `🏆${j.total}` : ''; }).catch(() => {});
  return `<span class="lbb" id="${id}"></span>`;
}
export function lbTitle(sel) {   // one line under the briefing when the daily challenge is selected
  if (sel !== 'daily' || !lbAvailable()) return;
  const host = document.getElementById('tBrief'); if (!host) return;
  const line = document.createElement('div'); line.className = 'lbline'; host.appendChild(line);
  if (!lbOn()) { line.innerHTML = `🏆 <span>${T_('在线排行榜（实验）未开启 · 在设置里开启')}</span>`; return; }
  const diff = C.diff();
  line.innerHTML = `🏆 <span>${T_('读取今日排行…')}</span>`;
  board(dailyKey(diff)).then((j) => {
    const top = j.entries[0];
    line.innerHTML = `🏆 <span>${T_`今日 ${C.diffName(diff)} 排行`}</span> · `
      + (j.you ? `<b>${T_`你 #${j.you.rank} / ${j.total} · ${fmt(j.you.time)}`}</b>` : `<b>${T_`${j.total} 人上榜`}</b>`)
      + (top && !(j.you && j.you.rank === 1) ? ` <span>·${T_`第一 ${esc(top.name)} ${fmt(top.time)}`}</span>` : '')
      + ` <a href="#" class="lbopen">${T_('查看')}</a>`;
    line.querySelector('.lbopen').onclick = (e) => { e.preventDefault(); C.sfx('ui'); openPop('daily', diff); };
  }).catch((e) => { line.innerHTML = `🏆 <span class="bad">${esc(errText(e))}</span>`; });
}

// ---------------------------------------------------------------- board popup
function closePop() { const p = document.getElementById('lbPop'); if (p) p.remove(); }
function openPop(mk = 'daily', diff = C.diff()) {
  closePop();
  const pop = document.createElement('div'); pop.id = 'lbPop';
  pop.onclick = (e) => { if (e.target === pop) closePop(); };
  document.body.appendChild(pop);
  const draw = (d) => {
    const M = C.MISSIONS[mk];
    pop.innerHTML = `<div class="card"><h2 class="ttl">LEADERBOARD</h2>
      <div class="sub">${esc(C.misName(mk))}${M && M.date ? ' · ' + M.date : ''}</div>
      <div class="lbtabs">${DIFF_KEYS.map((k) => `<button type="button" data-d="${k}" class="${k === d ? 'on' : ''}">${C.diffName(k)}</button>`).join('')}</div>
      <div class="lblist">${T_('读取中…')}</div>
      <div class="kbhint">${isDev() ? T_`开发模式：成绩发往 ${esc(baseUrl())}` : `<a href="${PRIV}" target="_blank" rel="noopener">${T_('隐私说明')}</a>`}</div>
      <div class="btns"><button type="button" class="primary lbclose">${T_('关闭')}</button></div></div>`;
    pop.querySelector('.lbclose').onclick = () => { C.sfx('ui'); closePop(); };
    for (const b of pop.querySelectorAll('.lbtabs button')) b.onclick = () => { C.sfx('ui'); draw(b.dataset.d); };
    const list = pop.querySelector('.lblist');
    board(keyFor(mk, d), 20).then((j) => { list.innerHTML = rows(j, 20); }).catch((e) => { list.innerHTML = `<div class="bad">${esc(errText(e))}</div>`; });
  };
  draw(diff);
}
function rows(j, n) {
  if (!j.total) return `<div class="lbempty">${T_('还没有人上榜，来做第一个')}</div>`;
  const row = (e, me) => `<div class="lbr${me ? ' me' : ''}"><i>${e.rank}</i><span>${esc(e.name)}</span><small>${esc(e.frame)} · ${esc(e.R)}/${esc(e.L)}</small><b>${fmt(e.time)}</b></div>`;
  let h = j.entries.slice(0, n).map((e) => row(e, j.you && e.rank === j.you.rank)).join('');
  if (j.you && j.you.rank > n) h += `<div class="lbgap">…</div>` + row(j.you, true);
  return h + `<div class="lbtot">${T_`共 ${j.total} 人`}</div>`;
}

// ---------------------------------------------------------------- result screen
// r: { win, mk, diff, time, kills, shots, hits, dmgDealt, dmgTaken, hpK, rank, mods[], frame, R, L, S, endless }
export function lbAfterRun(r) {
  if (!lbAvailable()) return;
  const stats = document.getElementById('rStats'); if (!stats) return;
  let box = document.getElementById('rBoard');
  if (!box) { box = document.createElement('div'); box.id = 'rBoard'; stats.insertAdjacentElement('afterend', box); }
  if (!lbOn()) { box.innerHTML = `<div class="lbnote">🏆 ${T_('在线排行榜（实验）未开启 · 在设置里开启后可上传通关成绩')}</div>`; return; }
  if (r.endless) { box.innerHTML = `<div class="lbnote">${T_('无尽模式暂不上榜')}</div>`; return; }
  const key = keyFor(r.mk, r.diff), M = C.MISSIONS[r.mk];
  // one line only: the result card has ~50 px to spare at 720p; the full list is in the popup
  const link = () => { const a = box.querySelector('.lbopen'); if (a) a.onclick = (e) => { e.preventDefault(); C.sfx('ui'); openPop(r.mk, r.diff); }; };
  const show = (head) => board(key, 1, true).then((j) => {
    const top = j.entries[0];
    box.innerHTML = `<div class="lbhead">${head}${top && !(j.you && j.you.rank === 1) ? ` <span>· ${T_`第一 ${esc(top.name)} ${fmt(top.time)}`}</span>` : ''} <a href="#" class="lbopen">${T_('查看')}</a></div>`; link();
  }).catch((e) => { box.innerHTML = `<div class="lbnote bad">${esc(errText(e))}</div>`; });
  if (!r.win) { show(`<span>${T_('未通关的成绩不上传')}</span>`); return; }
  box.innerHTML = `<div class="lbnote">${T_('上传成绩中…')}</div>`;
  const body = { pid: st.pid, name: st.name, key, mission: r.mk, diff: r.diff, time: Math.round(r.time * 10) / 10, kills: r.kills, shots: r.shots, hits: r.hits,
    dmgDealt: Math.round(r.dmgDealt), dmgTaken: Math.round(r.dmgTaken), hpK: Math.max(0, Math.min(1, r.hpK)), rank: r.rank, mods: r.mods,
    frame: r.frame, R: r.R, L: r.L, S: r.S, ver: C.ver || '' };
  if (r.mk === 'daily') body.daily = { date: M.date, seed: M.seed, env: M.env, boss: M.boss, forceMods: M.forceMods };
  api('/v1/submit', body).then((j) => {
    cache.delete(key);
    show(`🏆 ${T_`在线排名 #${j.rank} / ${j.total}`}${j.improved ? ' <em>NEW</em>' : ''} <span>· ${T_`个人最佳 ${fmt(j.best)}`}</span>`);
  }).catch((e) => show(`<div class="lbnote bad">${esc(errText(e))}</div>`));
}

// test / demo hook: submit a plausible win for today's daily with the current loadout (window.__lb.demo())
function lbDemo(time = 150 + Math.random() * 120) {
  return lbAfterRun({ win: true, mk: 'daily', diff: C.diff(), time, kills: 40, shots: 1200, hits: 640, dmgDealt: 52000, dmgTaken: 600, hpK: 0.55, rank: 'A',
    mods: C.MISSIONS.daily.forceMods.slice(), ...C.loadout() });
}
