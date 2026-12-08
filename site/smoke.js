// Crash / NaN smoke sweep for the dev server (not part of the build: build_dist.py only bundles its MODULES list).
// In the browser console on the dev page (after `resize_window` / a real window size, so aim points are finite):
//   const S = await import('/smoke.js');
//   S.smoke({ from: 0, n: 7, secs: 120 })            // 7 missions from index 0, 120 s each; returns only the failures
//   S.smoke({ from: 7, n: 7, secs: 120, rot: 37 })   // next batch with another weapon rotation
//   S.smoke({ ..., wing: true, kit: true })          // hired wingman on, and every frame / part owned and rotated per mission
//   S.restore()                                      // put back the save fields kit / wing changed
// Each mission: __iv.start, then 15 s chunks of __iv.sim with the player's armour topped up (so the run reaches the boss),
// stopping early if the run ends. A failure row has the exception (first stack lines), the number of dropped non-finite
// hits (G.nanHits, with the label and stack of the first one in `nanFirst`) or a non-finite player position.
// Keep a call under ~25 s of wall time (javascript_tool times out around 30-45 s): 7 missions x 120 s is about right.
const C = await import('/combat.js');
const M = await import('/mech.js');
const I = window.__iv;
let bak = null;

export const missions = () => Object.keys(I.MISSIONS).filter((k) => k !== 'range');

// catch the first dropped NaN hit with its stack (nanHit only logs the first one per page)
let nanFirst = null;
(() => {
  const G = I.G; let v = G.nanHits || 0;
  Object.defineProperty(G, 'nanHits', { configurable: true, get: () => v, set: (x) => {
    const up = x > v; v = x;
    if (up && !nanFirst) nanFirst = { label: G.curLabel, mission: I.cfg.mission, stack: new Error().stack.split('\n').slice(2, 9).map((s) => s.trim()).join(' | ') };
  } });
})();

function own() {
  const S = I.save;
  if (!bak) bak = { frames: S.frames ? JSON.stringify(S.frames) : null, parts: S.parts ? JSON.stringify(S.parts) : null, wing: S.wing,
    cfg: JSON.stringify({ frame: I.cfg.frame, parts: I.cfg.parts, wing: I.cfg.wing, mission: I.cfg.mission, R: I.cfg.R, L: I.cfg.L, S: I.cfg.S, diff: I.cfg.diff }) };
  S.frames = Object.assign({}, S.frames); for (const k in M.FRAMES) S.frames[k] = 1;
  S.parts = Object.assign({}, S.parts); for (const s of M.PART_SLOTS) for (const id in M.PARTS[s]) S.parts[s + '.' + id] = 1;
}
export function restore() {
  if (!bak) return 'nothing to restore';
  const S = I.save;
  if (bak.frames) S.frames = JSON.parse(bak.frames); else delete S.frames;
  if (bak.parts) S.parts = JSON.parse(bak.parts); else delete S.parts;
  S.wing = bak.wing; Object.assign(I.cfg, JSON.parse(bak.cfg)); bak = null;
  if (I.writeSave) I.writeSave();
  return 'restored';
}

export function smoke({ from = 0, n = 7, secs = 120, rot = 0, diff = 'normal', wing = false, kit = false, only = null } = {}) {
  if (!(innerWidth > 0)) return [{ err: 'viewport is 0 wide: resize the window first, or every aim point is NaN' }];
  if (kit || wing) own();
  if (wing) I.save.wing = true;
  const list = only || missions(), A = C.ARM_KEYS, SH = C.SHOULDER_KEYS, F = Object.keys(M.FRAMES), out = [];
  for (let i = from; i < Math.min(from + n, list.length); i++) {
    const m = list[i], j = i + rot;
    const o = { mission: m, diff, wing, R: A[j % A.length], L: A[(j * 7 + 3) % A.length], S: SH[(j * 3) % SH.length] };
    if (kit) {
      o.frame = F[i % F.length]; o.parts = {};
      M.PART_SLOTS.forEach((s, q) => { const ids = Object.keys(M.PARTS[s]); o.parts[s] = ids[(i * 3 + q * 7 + rot) % ids.length]; });
    }
    const rec = { m, w: `${o.R}/${o.L}/${o.S}`, f: o.frame, p: o.parts && Object.values(o.parts).join(',') };
    const n0 = I.G.nanHits || 0;
    try {
      I.start(o);
      for (let t = 0; t < secs; t += 15) {
        I.setState('play'); const p = I.G.player; if (p) p.hp = p.maxHp;
        I.sim(15);
        if (p && p.pos && !Number.isFinite(p.pos.x)) rec.nanPos = true;
        if (!['play', 'pause', 'draft'].includes(I.state())) break;
      }
      rec.nan = (I.G.nanHits || 0) - n0; rec.t = Math.round(I.run.t || 0);
    } catch (e) { rec.err = String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 500); }
    if (rec.err || rec.nan || rec.nanPos) { if (rec.nan && nanFirst) rec.nanFirst = nanFirst; out.push(rec); }
  }
  return out;
}
window.ivSmoke = { smoke, restore, missions };
