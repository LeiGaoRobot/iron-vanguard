// Device quirks: runs the real frame loop and real touch handlers with the clocks and host failures a phone can have.
//   node test-device.mjs            every case (one child process each, side by side)
// A case passes when the game leaves the title, the stick moves the mech and holding the right arm uses ammo.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const CASES = {
  normal: {},
  'performance in microseconds': { perf: 1000 },           // wx.getPerformance().now() counts microseconds
  'frame callback in microseconds': { raf: 1000 },
  'frame callback without a timestamp': { raf: NaN },
  'frame callback on another epoch': { epoch: 1.7e12 },
  'share menu throws': { share: true },
};
const self = fileURLToPath(import.meta.url), here = fileURLToPath(new URL('.', import.meta.url)), name = process.argv[2];
if (!name) {
  const res = await Promise.all(Object.keys(CASES).map((k) => new Promise((ok) => execFile(process.execPath, [self, k], { encoding: 'utf8' }, (e, out, err) => ok({ k, bad: !!e, out, err })))));
  for (const r of res) console.log(`${r.bad ? 'FAIL' : 'PASS'}  ${r.k}  ${r.out.trim().split('\n').pop()}${r.bad ? ' ' + (r.err.match(/AssertionError.*|\w*Error: .*/) || [''])[0] : ''}`);
  const bad = res.some((r) => r.bad);
  process.exit(bad ? 1 : 0);
}
const C = CASES[name];
const cfg = readFileSync(here + 'build.mjs', 'utf8').match(/^\s*define: (\{.*?\}),/m);   // same esbuild defines as the shipped build
const { outputFiles } = await build({
  absWorkingDir: here, entryPoints: ['src/entry.js'], bundle: true, write: false, nodePaths: [here + 'node_modules'], format: 'iife',
  define: new Function('return ' + cfg[1])(),
  plugins: [{ name: 'mock-gpu', setup(b) {
    b.onLoad({ filter: /[\\/]site[\\/]main\.js$/ }, ({ path }) => ({ contents: readFileSync(path, 'utf8')
      .replace(/const renderer = new THREE.WebGLRenderer.*;/, 'const renderer = globalThis.stubRenderer;')
      .replace(/const pmrem = new THREE.PMREMGenerator.*;/, 'const pmrem = {dispose(){}, fromScene(){return {texture:null}}};')
      .replaceAll('composer.render();', '') }));
  } }],
});
const noop = () => {}, store = new Map();
const ctx = new Proxy({
  createRadialGradient: () => ctx, createLinearGradient: () => ctx, measureText: (t) => ({ width: String(t).length * 14 }),
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
}, { get: (o, k) => o[k] ?? noop });
const ms = performance.now.bind(performance), q = [], T = {};
Object.defineProperty(globalThis, 'performance', { value: { now: () => ms() * (C.perf || 1) }, configurable: true, writable: true });
Object.assign(globalThis, {
  self: globalThis, GameGlobal: globalThis, requestAnimationFrame: (f) => { q.push(f); return q.length; },
  stubRenderer: { shadowMap: {}, setSize: noop, setPixelRatio: noop, getPixelRatio: () => 1, render: noop, setRenderTarget: noop },
  wx: {
    getSystemInfoSync: () => ({ windowWidth: 844, windowHeight: 390, pixelRatio: 1, platform: 'ios' }),
    createCanvas: () => ({ getContext: () => ctx }), createImage: () => ({}),
    getStorageSync: (k) => store.get(k), setStorageSync: (k, v) => store.set(k, v), removeStorageSync: (k) => store.delete(k),
    getFileSystemManager: () => ({ readFileSync: (p) => Uint8Array.from(readFileSync(here + 'minigame/' + p)).buffer }),
    onTouchStart: (f) => { T.s = f; }, onTouchMove: (f) => { T.m = f; }, onTouchEnd: (f) => { T.e = f; }, onTouchCancel: noop,
    showShareMenu: () => { if (C.share) throw new Error('showShareMenu: fail'); },
  },
});
try { new Function(outputFiles[0].text)(); } catch (e) { console.log('entry threw: ' + e.message); }   // on a phone the rest of the game keeps running
const wait = (t) => new Promise((r) => setTimeout(r, t));
const pump = async (sec) => { const end = Date.now() + sec * 1000; while (Date.now() < end) { await wait(14); for (const f of q.splice(0)) f(ms() * (C.raf || (C.raf === undefined ? 1 : NaN)) + (C.epoch || 0)); } };
const I = globalThis.__iv;
for (let i = 0; i < 200 && I.state() === 'loading'; i++) await wait(30);
await pump(4.5);   // the health notice stays 3 s, then a new player lands in training
assert.equal(I.state(), 'play', 'never left the title');
const t0 = I.run.t, p0 = I.G.player.pos.clone(), a0 = I.G.pw.R.ammo;
const ev = (id, x, y) => ({ changedTouches: [{ identifier: id, clientX: x, clientY: y }] });
assert(T.s, 'touch listeners were never registered');
T.s(ev(11, 100, 300)); T.m(ev(11, 100, 240));      // left thumb up
await pump(1.5);
const moved = I.G.player.pos.distanceTo(p0);
T.e(ev(11, 100, 240)); I.touch.b.b0 = true; await pump(1); I.touch.b.b0 = false;
console.log(`run ${(I.run.t - t0).toFixed(1)} s, moved ${moved.toFixed(1)} m, ammo ${a0} -> ${I.G.pw.R.ammo}`);
assert(moved > 3, 'the stick did not move the mech');
assert(I.G.pw.R.ammo < a0, 'the right arm did not fire');
assert(I.run.t - t0 > 1.5 && I.run.t - t0 < 4, 'game time does not follow real time');
process.exit(0);
