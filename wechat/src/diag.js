// Boot diagnostics for real devices: a black screen tells nothing, so any startup error (or a boot that never
// reaches the title within 20 s) pops a wx.showModal with what happened, and its button copies the report.
// Imported first in entry.js, before the adapter, so it sees errors from every later module.
/* global wx */
const GG = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
const t0 = Date.now();
const log = [];
const note = (s) => { log.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${s}`); if (log.length > 14) log.splice(1, 1); };
let shown = false;

function sysInfo() {
  try {
    const s = wx.getSystemInfoSync();
    return `${s.brand || ''} ${s.model || ''} | ${s.platform} ${s.system} | WeChat ${s.version} | base lib ${s.SDKVersion} | bench ${s.benchmarkLevel}`;
  } catch (e) { return 'system info unavailable'; }
}

// which GL contexts this device hands out, on a fresh offscreen canvas (the screen one is already taken by then)
function glProbe() {
  const out = [];
  for (const t of ['webgl2', 'webgl']) {
    try { const c = wx.createCanvas(); out.push(`${t} ${c.getContext(t) ? 'yes' : 'no'}`); } catch (e) { out.push(`${t} threw ${msg(e)}`); }
  }
  return out.join(', ');
}

function report(title) {
  const st = (() => { try { return GG.__iv ? GG.__iv.state() : 'no __iv (main.js did not finish)'; } catch (e) { return 'state() threw'; } })();
  return [title, sysInfo(), `probe: ${glProbe()}`, `state: ${st}`, ...log].join('\n');
}

function show(title) {
  if (shown) return;
  shown = true;
  const text = report(title);
  console.error('[diag]\n' + text);
  try {
    wx.showModal({
      title: '启动失败(诊断)', content: text.slice(0, 600), confirmText: '复制', showCancel: true, cancelText: '关闭',
      success: (r) => { if (r.confirm) wx.setClipboardData({ data: text }); },
    });
  } catch (e) { /* nothing else to show it with */ }
}

const msg = (e) => (e && (e.message || e.errMsg || e.reason)) || String(e);
if (wx.onError) wx.onError((r) => { note('onError ' + String(r && r.message || r).slice(0, 300)); show('脚本错误'); });
if (wx.onUnhandledRejection) wx.onUnhandledRejection((r) => { note('rejection ' + String(msg(r && r.reason)).slice(0, 300)); show('Promise 未处理的错误'); });

// keep the last console.error lines (three.js reports WebGL failures there before throwing)
for (const k of ['error', 'warn']) {
  const orig = console[k] && console[k].bind(console);
  if (!orig) continue;
  console[k] = (...a) => {
    const line = a.map((x) => (x && x.message) || String(x)).join(' ');
    orig(...a);
    if (line.startsWith('[diag]')) return;
    note(`console.${k} ${line.slice(0, 200)}`);
    if (k !== 'error') return;
    if (/WebGL context/i.test(line)) show('WebGL 创建失败');   // fatal: three.js throws right after this
    else if (!booted()) setTimeout(() => { if (!booted()) show('启动时报错'); }, 1500);   // main.js's boot catch logs here

  };
}

// boot stages: the adapter installs __MA_KIT_LOAD, kit.js calls it once the renderer exists
let kitLoad;
Object.defineProperty(GG, '__MA_KIT_LOAD', {
  configurable: true,
  get: () => kitLoad && (() => {
    note('kit: loading subpackage');
    return kitLoad().then((b) => { note(`kit: ${b && b.byteLength} bytes`); return b; }, (e) => { note('kit failed: ' + msg(e)); throw e; });
  }),
  set: (f) => { kitLoad = f; },
});
note('diag armed');
export const stage = note;

function booted() {
  try { const st = GG.__iv && GG.__iv.state(); return !!st && st !== 'loading'; } catch (e) { return false; }
}
setTimeout(() => {
  if (booted()) { note('boot ok'); return; }
  show('20 秒内没进入标题页');
}, 20000);
