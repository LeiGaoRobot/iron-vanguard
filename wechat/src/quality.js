// Phone quality tiers + automatic step-down. The site build renders at desktop settings
// (4x MSAA HalfFloat targets, Bloom, 2048 shadows, thousands of rain / snow particles); phones get a tier.
/* global wx */
import { WX, saveWX } from './store.js';
import { patchOutput } from './final.js';
import { updateBlobs } from './blob.js';

// The canvas (and the HUD drawn on it) always runs at OUT_DPR; `dpr` is the resolution of the 3D frame, which final.js scales up.
const OUT_DPR = 2;
export const TIERS = [
  { name: '高', dpr: 1.75, msaa: 4, bloom: true, shadow: 2048, fx: 1 },
  { name: '中', dpr: 1.4, msaa: 4, bloom: true, shadow: 1024, fx: 0.55 },
  { name: '低', dpr: 1.15, msaa: 2, bloom: false, shadow: 0, fx: 0.3 },
];
export const Q = { tier: 1, mode: 'auto', fps: 0, changed: '' };

// first guess before any frame is measured: Android exposes benchmarkLevel (1-50, higher is faster)
function guessTier() {
  let info = {};
  try { info = wx.getSystemInfoSync(); } catch (e) { /* no info */ }
  if (info.platform === 'devtools') return 0;
  const b = info.benchmarkLevel;
  if (typeof b === 'number' && b > 0) return b >= 30 ? 0 : b >= 15 ? 1 : 2;
  return 1;
}

function sceneOf(G) { let o = G.player && G.player.root; while (o && o.parent) o = o.parent; return o; }

export function applyTier(t) {
  const I = window.__iv, G = I && I.G; if (!G || !G.renderer) return false;
  const T = TIERS[t]; Q.tier = t;
  const r = G.renderer;
  const out = Math.min(devicePixelRatio || 1, OUT_DPR), res = Math.min(out, T.dpr);
  r.setPixelRatio(out); r.setSize(innerWidth, innerHeight);
  if (G.composer) {
    for (const rt of [G.composer.renderTarget1, G.composer.renderTarget2]) if (rt && rt.samples !== T.msaa) { rt.samples = T.msaa; rt.dispose(); }
    if (G.composer.setPixelRatio) G.composer.setPixelRatio(res);
    G.composer.setSize(innerWidth, innerHeight);
    const o = patchOutput(G); if (o && o.uniforms.px) { o.uniforms.px.value.set(1 / (innerWidth * res), 1 / (innerHeight * res)); o.uniforms.gradeK.value = T.bloom ? 0 : 1; }
  }
  if (G.bloom) G.bloom.enabled = T.bloom;
  if (G.atmo) G.atmo.enabled = T.bloom;   // light shafts + aerial perspective + grade: off on the low tier
  const sc = sceneOf(G);
  if (sc) sc.traverse((o) => {
    if (o.isDirectionalLight && (o.castShadow || o.userData.wxShadow)) {
      o.userData.wxShadow = true;
      o.castShadow = T.shadow > 0;
      if (T.shadow > 0 && o.shadow.mapSize.x !== T.shadow) { o.shadow.mapSize.set(T.shadow, T.shadow); if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } }
    }
  });
  thinParticles(G);
  if (G.fx && G.fx.setQuality) G.fx.setQuality(T.fx);   // effect budget: thins long-lived particles, drops distortion and afterimages below 0.5
  return true;
}
// rain, snow, dust, embers: big Points / LineSegments pools get a shorter draw range
export function thinParticles(G = window.__iv && window.__iv.G) {
  const sc = G && sceneOf(G), k = TIERS[Q.tier].fx; if (!sc) return;
  sc.traverse((o) => {
    if (o.isPoints && o.material && o.material.isPointsMaterial) {   // three sizes these for the canvas, but they are drawn into the smaller 3D frame
      const m = o.material, out = Math.min(devicePixelRatio || 1, OUT_DPR);
      m.userData.wxS = m.userData.wxS || m.size; m.size = m.userData.wxS * Math.min(1, TIERS[Q.tier].dpr / out);
    }
    if (!(o.isPoints || o.isLineSegments) || !o.geometry || !o.geometry.attributes.position) return;
    const n = o.userData.wxN || o.geometry.attributes.position.count; if (n < 800) return;
    o.userData.wxN = n;
    o.geometry.setDrawRange(0, Math.floor(n * k / 2) * 2);   // keep line pairs whole
  });
}

// WX.auto: the tier automatic mode settled on. (The older WX.tier is ignored: one stutter in the first mission lowered it for good.)
const autoTier = () => (WX.auto >= 0 && WX.auto < TIERS.length ? WX.auto : guessTier());
export function initQuality() {
  Q.mode = WX.quality || 'auto';
  const t = Q.mode === 'auto' ? autoTier() : +Q.mode;
  const go = () => { if (!applyTier(t)) setTimeout(go, 50); };
  go();
}
export function setMode(m) {
  Q.mode = m; WX.quality = m; saveWX(); M.pinned = false; M.noUp = false; M.trial = 0;
  applyTier(m === 'auto' ? autoTier() : +m);
}
export const blobs = (G) => { const sc = sceneOf(G); if (sc) updateBlobs(G, sc, TIERS[Q.tier].shadow === 0); };

// automatic tier while playing, from real frame times (not the clamped game dt). The median of a window is used, so the hitches
// of the first shots and explosions (shaders compiling) do not count as a slow phone.
const M = { last: 0, playT: 0, acc: 0, d: [], trial: 0, before: 0, pinned: false, noUp: false, good: 0 };
const LOW = 34, WIN = 4;
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const move = (t) => { applyTier(t); WX.auto = t; saveWX(); M.playT = 4; M.acc = 0; M.d.length = 0; };
export function resetMonitor() {
  M.last = 0; M.acc = 0; M.playT = 0; M.d.length = 0;
  // two smooth windows in a row last time: try one tier up, between missions where the switch does not show
  if (Q.mode === 'auto' && Q.tier > 0 && !M.noUp && M.good >= 2) { M.good = 0; M.trial = 1; move(Q.tier - 1); M.playT = 0; }
}
// returns a message when the tier changed
export function monitor() {
  const t = now(), d = M.last ? (t - M.last) / 1000 : 0; M.last = t;
  if (!d || d > 0.5) return '';            // first frame / app was in the background
  M.playT += d;
  if (M.playT < 6) return '';              // loading hitches at the start of a mission
  M.acc += d; M.d.push(d);
  if (M.acc < WIN) return '';
  M.d.sort((a, b) => a - b); const fps = 1 / M.d[M.d.length >> 1]; Q.fps = fps; M.acc = 0; M.d.length = 0;
  if (Q.mode !== 'auto') return '';
  if (M.trial < 0) {                       // just went down: if that bought nothing the processor is the limit, so take the picture back
    M.trial = 0;
    if (fps < M.before * 1.08) { M.pinned = true; M.noUp = true; move(Q.tier - 1); return ''; }
  }
  M.good = fps >= 55 ? M.good + 1 : 0;
  if (fps >= LOW || M.pinned || Q.tier >= TIERS.length - 1) return '';
  if (M.trial > 0) { M.noUp = true; M.trial = 0; } else M.trial = -1;
  M.before = fps; move(Q.tier + 1);
  return `帧率偏低（${Math.round(fps)}），画质已自动调为「${TIERS[Q.tier].name}」`;
}
