// FX lab: a bare stage that replays effects from fxlab_recipes.js through the game's own fx.js and post passes.
// Saving fx.js or fxlab_recipes.js re-imports it and replays the selected recipe (no page reload, no mission to set up).
// Hooks for scripted checks: window.__lab (play, step, sheet, view, light, recipes, fx).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AtmospherePass, ImpactPass } from './post.js';
import { loadKit, loadParts, cloneKit, KIT } from './kit.js';
import { Mech } from './mech.js';

const V3 = THREE.Vector3, $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);

// ------------------------------------------------------------------ renderer + post (same chain as main.js)
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.info.autoReset = false;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 2000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.maxPolarAngle = Math.PI * 0.495;

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(innerWidth, innerHeight) }));
composer.addPass(new RenderPass(scene, camera));
const atmo = new AtmospherePass(innerWidth, innerHeight); composer.addPass(atmo);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.45, 2.6); composer.addPass(bloom);
composer.addPass(new OutputPass());
const impact = new ImpactPass(atmo); composer.insertPass(impact.grabPass, 1); composer.addPass(impact); impact.mode = 2; impact.camera = camera;
function resize() {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ------------------------------------------------------------------ lighting presets (copied from main.js ENVS)
const ENVS = {
  arena: { zh: '阴天', top: 0x27303c, hor: 0x5b6774, fog: [40, 300], hemi: [0x9aacc0, 0x23262b, 0.38], sun: [0xbcc8da, 0.8], env: 0.18, exp: 1.0, dir: [-0.35, 0.55, 0.6], disc: 0.15 },
  night: { zh: '夜', top: 0x060b18, hor: 0x18223a, fog: [45, 340], hemi: [0x6880b8, 0x141419, 0.22], sun: [0xa8bcff, 0.55], env: 0.1, exp: 1.08, dir: [0.3, 0.62, -0.5], disc: 0.45 },
  storm: { zh: '雷暴', top: 0x1c232c, hor: 0x46505c, fog: [30, 230], hemi: [0x9aacc0, 0x26282c, 0.42], sun: [0xc0cce0, 0.8], env: 0.2, exp: 1.02, dir: [0.25, 0.7, 0.4], disc: 0.05 },
  dusk: { zh: '黄昏', top: 0x3c4f7c, hor: 0xd99a74, fog: [80, 520], hemi: [0xffd6b8, 0x4c4240, 0.5], sun: [0xffb47a, 2.5], env: 0.34, exp: 0.95, dir: [-0.62, 0.2, 0.46], disc: 1.4 },
  day: { zh: '白天', top: 0x6f98bf, hor: 0xc4cfd8, fog: [90, 560], hemi: [0xdfe9f2, 0x6a6660, 0.6], sun: [0xfff1de, 2.2], env: 0.42, exp: 0.9, dir: [0.45, 0.55, 0.7], disc: 1 },
  forge: { zh: '熔炉', top: 0x1c0d0a, hor: 0x7a2e16, fog: [50, 380], hemi: [0xffb090, 0x3a1810, 0.42], sun: [0xffa070, 1.45], env: 0.2, exp: 1.0, dir: [0.4, 0.34, -0.6], disc: 0.3 },
};
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 300 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const SUN_DIR = new V3();
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sd: { value: SUN_DIR }, sc: { value: new THREE.Color() }, disc: { value: 1 } },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
  fragmentShader: `uniform vec3 top, hor, sd, sc; uniform float disc; varying vec3 vD;
    void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0);
      vec3 c = mix(hor, top, pow(h, 0.55)); if (d.y < 0.0) c = hor * 0.82;
      float s = max(dot(d, sd), 0.0); c += sc * (pow(s, 600.0) * 6.0 * disc + pow(s, 8.0) * 0.18 * disc);
      gl_FragColor = vec4(c, 1.0); }`,
}));
sky.renderOrder = -1; scene.add(sky);
let envKey = 'arena';
function setLight(k) {
  const E = ENVS[k] || ENVS.arena; envKey = ENVS[k] ? k : 'arena';
  const top = new THREE.Color(E.top), hor = new THREE.Color(E.hor);
  sky.material.uniforms.top.value.copy(top); sky.material.uniforms.hor.value.copy(hor);
  SUN_DIR.set(...E.dir).normalize(); sky.material.uniforms.sc.value.set(E.sun[0]); sky.material.uniforms.disc.value = E.disc;
  scene.fog = new THREE.Fog(hor.clone().multiplyScalar(0.9), E.fog[0], E.fog[1]);
  hemi.color.set(E.hemi[0]); hemi.groundColor.set(E.hemi[1]); hemi.intensity = E.hemi[2];
  sun.color.set(E.sun[0]); sun.intensity = E.sun[1];
  sun.position.copy(SUN_DIR).multiplyScalar(120); sun.target.position.set(0, 0, 0);
  scene.environmentIntensity = E.env; renderer.toneMappingExposure = E.exp;
  atmo.setEnv(E, sun.color, top, hor);
  for (const b of document.querySelectorAll('[data-light]')) b.classList.toggle('on', b.dataset.light === envKey);
}

// ------------------------------------------------------------------ stage: stone plaza, a few walls / pillars to catch light
function stoneCanvas(n = 8, s = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), T = s / n;
  g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) {
    const ox = (y % 2) * T * 0.5, v = 92 + Math.random() * 46, w = 0.94 + Math.random() * 0.04;
    g.fillStyle = `rgb(${v | 0},${(v * 0.98) | 0},${(v * 0.95) | 0})`;
    g.fillRect(x * T + ox + 3, y * T + 3, T * w - 6, T - 6);
  }
  for (let i = 0; i < 26000; i++) { const v = Math.random() * 255; g.fillStyle = `rgba(${v},${v},${v},${0.05 + Math.random() * 0.06})`; g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  for (let i = 0; i < 40; i++) {   // cracks
    let x = Math.random() * s, y = Math.random() * s; g.strokeStyle = 'rgba(20,20,22,0.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke();
  }
  return c;
}
function tex(c, rep, srgb) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const stone = stoneCanvas();
const floorMat = new THREE.MeshStandardMaterial({ map: tex(stone, 30, true), bumpMap: tex(stone, 30, false), bumpScale: 2.2, roughness: 0.88, metalness: 0, color: 0x9a9aa0 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const F = new V3(5, 0, 1);   // focus point: where most recipes land
for (const [r, w] of [[13, 0.35], [14.2, 0.2], [6, 0.18]]) {   // engraved circles round the focus
  const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 128), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.set(F.x, 0.01, F.z); scene.add(m);
}
const wallMat = new THREE.MeshStandardMaterial({ map: tex(stoneCanvas(4, 512), 1, true), roughness: 0.9, color: 0x8a8a90 });
const stageProps = [[new THREE.BoxGeometry(34, 6, 1.6), 6, 3, -22], [new THREE.BoxGeometry(10, 3.5, 1.6), 28, 1.75, -16], [new THREE.CylinderGeometry(1.3, 1.5, 10, 16), 30, 5, 14], [new THREE.CylinderGeometry(1.3, 1.5, 7, 16), -26, 3.5, -12], [new THREE.BoxGeometry(2.4, 2.4, 2.4), 18, 1.2, 9]];
for (const [g, x, y, z] of stageProps) { const m = new THREE.Mesh(g, wallMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); }

// caster (a real Mech so muzzles sit where the game puts them) and three dummy targets
let caster = null, casterRoot = null;
const CASTER = new V3(-10, 0, 2);
const T = [new V3(3, 1.8, 7), new V3(9, 3, -2), new V3(16, 6.5, 4)];
const targets = [];
async function loadModels() {
  try { await loadKit('./assets/kit.glb?v=81'); await loadParts('./assets/parts.glb?v=7'); } catch (e) { toast('模型加载失败: ' + e.message, true); return; }
  try {
    caster = new Mech(scene, {}, { palette: 'vanguard', loadout: { R: 'rifle', L: 'gatling', S: 'missile' }, cosmetic: true });
    casterRoot = caster.root;
  } catch (e) { console.warn('Mech failed, using bare kit', e); casterRoot = cloneKit('Mech'); scene.add(casterRoot); }
  casterRoot.position.copy(CASTER); casterRoot.rotation.y = -Math.PI / 2;   // kit front is -Z; face +x
  const kits = ['E_Turret', 'E_Walker', 'E_Drone'];
  for (let i = 0; i < 3; i++) {
    if (!KIT[kits[i]]) continue;
    const o = cloneKit(kits[i]); o.position.set(T[i].x, i === 2 ? T[i].y - 1 : 0, T[i].z); o.rotation.y = Math.PI / 2;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(o); targets.push(o);
  }
  casterRoot.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  impact.roots = () => [casterRoot, ...targets].filter(Boolean);
}

// ------------------------------------------------------------------ hot-reloadable modules: fx.js and the recipes
let FXmod = null, REC = null, fx = null, ver = 0;
const fxObjs = new Set();
function makeFx() {
  for (const o of fxObjs) { scene.remove(o); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach((x) => x.dispose()); }); }
  fxObjs.clear();
  const before = new Set(scene.children);
  fx = new FXmod.FX(scene); fx.lightRefs = { sun, hemi, dir: SUN_DIR };
  if (fx.camPos) fx.camPos.copy(camera.position);   // recipes that aim at the lens read it before the first update
  for (const o of scene.children) if (!before.has(o)) fxObjs.add(o);
  // fx.warn() adds its meshes lazily: catch those too
  const add = scene.add.bind(scene); fx.scene = { add: (...a) => { for (const o of a) fxObjs.add(o); return add(...a); }, remove: scene.remove.bind(scene), get fog() { return scene.fog; } };
}
async function importMods(first) {
  const q = first ? '' : '?v=' + (++ver);
  try {
    const [m1, m2] = await Promise.all([import('./fx.js' + q), import('./fxlab_recipes.js' + q)]);
    FXmod = m1; REC = m2; makeFx(); buildList();
    if (!first) toast('已重新加载 fx.js / fxlab_recipes.js');
    return true;
  } catch (e) { console.error(e); toast('重新加载失败: ' + (e.message || e), true); return false; }
}
const stamps = {};
async function watch() {
  let changed = false;
  for (const f of ['fx.js', 'fxlab_recipes.js']) {
    try {
      const r = await fetch('./' + f, { method: 'HEAD', cache: 'no-store' });
      const s = r.headers.get('Last-Modified') + '|' + r.headers.get('Content-Length');
      if (stamps[f] && stamps[f] !== s) changed = true;
      stamps[f] = s;
    } catch (e) { /* server gone: keep the last copy */ }
  }
  if (changed && $('hot').checked && await importMods(false) && cur) play(cur.id);
  setTimeout(watch, 700);
}

// ------------------------------------------------------------------ playback
let cur = null, P = null, speed = +(Q.get('speed') || 1), paused = false, shake = true, postOn = true;
let seedLock = Q.get('seed') !== null, seed = +(Q.get('seed') || 1);
const realRandom = Math.random;
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function muzzle(slot) {
  const v = new V3();
  if (caster && caster.slots && caster.slots[slot] && caster.slots[slot].muzzles.length) { casterRoot.updateMatrixWorld(true); return caster.muzzlePos(slot, v, 0); }
  return v.copy(CASTER).add(new V3(2, 4.2, slot === 'L' ? -1.4 : 1.4));
}
function makeCtx() {
  const L = {
    THREE, fx, V: (x = 0, y = 0, z = 0) => new V3(x, y, z), F: F.clone(), T: T.map((t) => t.clone()), caster: CASTER.clone(), pack: CASTER.clone().add(new V3(0, 6.6, 0)),
    muzzle, dir: (a, b) => new V3().subVectors(b, a).normalize(),
    at: (t, fn) => { P.ev.push({ t, fn }); },
    tick: (t0, t1, fn) => { P.ticks.push({ t0, t1, fn }); },
    shot: (o) => { const d = new V3().subVectors(o.to, o.from); P.shots.push({ ...o, from: o.from.clone(), to: o.to.clone(), dist: d.length(), d: d.normalize(), s: 0 }); },
    impact: (pos, dir, s = 1) => impact.trigger(camera, pos, dir || new V3(1, 0.3, 0), s, 0.4),
    light: (...a) => fx.flash(...a),
    // labProps that live until the next play: L.add(obj), L.prop(kitName, pos, yaw), L.mech(pos, yaw, opts) -> Mech
    add: (o) => { scene.add(o); labProps.add(o); return o; },
    prop: (k, pos, yaw = 0) => { const o = cloneKit(k); o.position.copy(pos); o.rotation.y = yaw; scene.add(o); labProps.add(o); return o; },
    mech: (pos, yaw = 0, o = {}) => { const m = new Mech(scene, {}, { palette: 'vanguard', loadout: { R: 'rifle', L: 'gatling', S: 'missile' }, cosmetic: true, ...o }); m.root.position.copy(pos); m.root.rotation.y = yaw; m.update(0.016, { mx: 0, mz: 0, aimYaw: yaw, aimPitch: 0 }); labProps.add(m.root); return m; },
  };
  return L;
}
const labProps = new Set();
function clearProps() { for (const o of labProps) { o.parent && o.parent.remove(o); o.traverse((m) => { if (m.isMesh && m.userData.labOwn) { m.geometry.dispose(); m.material.dispose(); } }); } labProps.clear(); }
function play(id) {
  const r = REC.RECIPES.find((x) => x.id === id) || REC.RECIPES[0];
  cur = r;
  if ($('clear').checked) makeFx();
  Math.random = seedLock ? mulberry(seed) : realRandom;
  clearProps();
  P = { t: 0, ev: [], ticks: [], shots: [], rec: r };
  try { r.play(makeCtx()); } catch (e) { console.error(e); toast(r.id + ': ' + e.message, true); }
  for (const b of document.querySelectorAll('[data-rec]')) b.classList.toggle('on', b.dataset.rec === r.id);
  $('recName').textContent = `${r.name} · ${r.en}`;
  history.replaceState(null, '', '?' + new URLSearchParams({ fx: r.id, light: envKey, view: viewKey, ...(seedLock ? { seed } : {}) }));
}
const _a = new V3(), _b = new V3();
function stepPlay(dt) {
  if (!P) return;
  const t0 = P.t, t1 = (P.t += dt);
  try {
    for (const e of P.ev) if (!e.done && e.t <= t1) { e.done = true; e.fn(); }
    for (const k of P.ticks) if (t1 >= k.t0 && t0 < k.t1) k.fn(Math.min(1, Math.max(0, (t1 - k.t0) / Math.max(1e-6, k.t1 - k.t0))), dt, t1);
    for (let i = P.shots.length - 1; i >= 0; i--) {
      const s = P.shots[i]; s.s = Math.min(s.dist, s.s + s.speed * dt);
      _b.copy(s.from).addScaledVector(s.d, s.s); _a.copy(s.from).addScaledVector(s.d, Math.max(0, s.s - (s.len || 6)));
      fx.streak(_a, _b, s.w || 0.2, s.color ?? 0xffd27a);
      if (s.s >= s.dist) { P.shots.splice(i, 1); if (s.onHit) s.onHit(s.to.clone(), s.d.clone()); }
    }
  } catch (e) { console.error(e); toast(P.rec.id + ': ' + e.message, true); P.ev.length = P.ticks.length = P.shots.length = 0; }
  if ($('loop').checked && !paused && P.t > P.rec.dur + 0.4) {   // never while stepping by hand (sheets, __lab.step)
    if (reel) { const L = REC.RECIPES, i = L.indexOf(P.rec); play(L[(i + 1) % L.length].id); } else play(P.rec.id);
  }
}
let reel = false;

// ------------------------------------------------------------------ camera views
const VIEWS = {
  side: { zh: '侧后', p: [-21, 6, 11], t: [2, 3, -1] },
  chase: { zh: '追尾', p: [-21, 8.5, 3.5], t: [0, 2.5, 1] },   // roughly where the game's third-person camera sits
  front: { zh: '正面', p: [30, 6, 10], t: [0, 3, 0] },
  close: { zh: '近景', p: [-1, 3.6, 11], t: [7, 2.6, 0] },
  mech: { zh: '机体特写', p: [15.5, 4.6, 3.5], t: [6, 3.6, 0] },   // the mechwear recipe's mech, three-quarter front
  top: { zh: '俯视', p: [3, 46, 16], t: [3, 0, 0] },
  wide: { zh: '远景', p: [-46, 20, 40], t: [4, 3, -2] },
};
let viewKey = 'side';
function setView(k) {
  const v = VIEWS[k] || VIEWS.side; viewKey = VIEWS[k] ? k : 'side';
  camera.position.set(...v.p); controls.target.set(...v.t); controls.update();
  for (const b of document.querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === viewKey);
}

// ------------------------------------------------------------------ frame
const _cp = new V3();
let shakeT = 0;
function renderFrame(dt) {
  controls.update();
  renderer.info.reset();
  _cp.copy(camera.position);
  if (shake && fx.trauma > 0) { shakeT += dt * 40; const k = fx.trauma * fx.trauma * 0.7; camera.position.add(new V3(Math.sin(shakeT * 1.3) * k, Math.sin(shakeT * 1.7 + 1) * k, Math.sin(shakeT * 1.1 + 2) * k)); }
  camera.updateMatrixWorld();
  if (postOn) {
    fx.heatOut(atmo.heat); fx.glintOut(atmo.glints);
    atmo.update(camera, SUN_DIR); impact.tick(dt); composer.render();
  } else renderer.render(scene, camera);
  camera.position.copy(_cp);
}
function simStep(dt) { stepPlay(dt); fx.update(dt, camera); }
let last = performance.now(), fpsN = 0, fpsT = 0, fpsMs = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const real = Math.min(0.05, (now - last) / 1000); last = now;
  if (!fx) return;
  const t0 = performance.now();
  const dt = paused ? 0 : real * speed;
  if (dt > 0) simStep(dt);
  renderFrame(dt);
  fpsMs += performance.now() - t0; fpsN++; fpsT += real;
  if (fpsT > 0.5) { stats(fpsN / fpsT, fpsMs / fpsN); fpsN = 0; fpsT = 0; fpsMs = 0; }
}
function stats(fps, ms) {
  const alive = (S) => S.P.reduce((n, p) => n + (p.alive ? 1 : 0), 0);
  const lights = fx.lights.filter((l) => l.l.intensity > 0.01).length;
  $('stats').innerHTML = `${fps.toFixed(0)} fps · ${ms.toFixed(1)} ms<br>发光粒子 ${alive(fx.add)} / ${fx.add.cap} · 烟 ${alive(fx.smk)} / ${fx.smk.cap}<br>拖线 ${fx.streakMesh.count} · 碎片 ${fx.deb.length} · 闪光灯 ${lights} / ${fx.lights.length}<br>draw calls ${renderer.info.render.calls} · 三角面 ${(renderer.info.render.triangles / 1000).toFixed(0)}k` +
    (P ? `<br>t = ${P.t.toFixed(2)} s · 速度 ×${speed}${seedLock ? ' · 种子 ' + seed : ''}` : '');
}

// contact sheet: replays the recipe at a fixed 60 Hz (seed locked) and grabs frames; the previous sheet of the
// same recipe is stacked on top as "before", so an edit to fx.js can be judged side by side
let lastSheet = null;
async function sheet(id = cur && cur.id, o = {}) {
  const r = REC.RECIPES.find((x) => x.id === id); if (!r) return null;
  const n = o.n || 8, cols = o.cols || 4, W = o.w || 480, H = Math.round(W * innerHeight / innerWidth);
  const times = o.times || Array.from({ length: n }, (_, i) => 0.08 + (r.dur - 0.2) * i / (n - 1));
  const was = { seedLock, paused }; seedLock = true; paused = true;
  play(id);
  const c = document.createElement('canvas'); c.width = W * cols; c.height = H * Math.ceil(times.length / cols); const g = c.getContext('2d');
  const dt = 1 / 60;
  for (let i = 0; i < times.length; i++) {
    while (P.t + dt <= times[i] + 1e-6) simStep(dt);
    renderFrame(dt);
    g.drawImage(renderer.domElement, (i % cols) * W, Math.floor(i / cols) * H, W, H);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect((i % cols) * W, Math.floor(i / cols) * H, 64, 20);
    g.fillStyle = '#fff'; g.font = '13px monospace'; g.fillText(times[i].toFixed(2) + 's', (i % cols) * W + 6, Math.floor(i / cols) * H + 14);
  }
  seedLock = was.seedLock; paused = was.paused; Math.random = seedLock ? mulberry(seed) : realRandom;
  let out = c;
  if (lastSheet && lastSheet.id === id && o.compare !== false) {
    out = document.createElement('canvas'); out.width = c.width; out.height = c.height * 2 + 28; const h = out.getContext('2d');
    h.fillStyle = '#111'; h.fillRect(0, 0, out.width, out.height); h.drawImage(lastSheet.c, 0, 0); h.drawImage(c, 0, c.height + 28);
    h.fillStyle = '#9fe8ff'; h.font = 'bold 16px sans-serif'; h.fillText('↑ 之前    ↓ 现在', 10, c.height + 19);
  }
  lastSheet = { id, c };
  return out.toDataURL('image/jpeg', 0.85);
}
// one frame from each of several recipes in a grid: pick = [[id, t, view?, light?], ...] (stepped at 60 Hz, seed locked)
function grid(pick, o = {}) {
  const cols = o.cols || 3, W = o.w || 480, H = Math.round(W * innerHeight / innerWidth), c = document.createElement('canvas');
  c.width = W * cols; c.height = H * Math.ceil(pick.length / cols); const g = c.getContext('2d');
  const was = { seedLock, paused, view: viewKey, light: envKey }; seedLock = true; paused = true;
  pick.forEach(([id, t, v, lt], i) => {
    if (v) setView(v); if (lt) setLight(lt);
    play(id); for (let n = 0; P.t + 1 / 60 <= t + 1e-6 && n < 2000; n++) simStep(1 / 60);
    renderFrame(0.0001);
    const x = (i % cols) * W, y = Math.floor(i / cols) * H;
    g.drawImage(renderer.domElement, x, y, W, H);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x, y, 200, 18); g.fillStyle = '#fff'; g.font = '12px monospace'; g.fillText(`${id} ${t}s ${v || ''} ${lt || ''}`, x + 4, y + 13);
  });
  seedLock = was.seedLock; paused = was.paused; setView(was.view); setLight(was.light); Math.random = seedLock ? mulberry(seed) : realRandom;
  return c.toDataURL('image/jpeg', 0.82);
}
function showSheet(url) { $('sheetImg').src = url; $('sheetBox').hidden = false; $('sheetDl').href = url; $('sheetDl').download = `fxlab_${cur.id}_${Date.now()}.jpg`; }
function screenshot() { renderFrame(0); const url = renderer.domElement.toDataURL('image/png'); const a = document.createElement('a'); a.href = url; a.download = `fxlab_${cur ? cur.id : 'shot'}.png`; a.click(); }

// ------------------------------------------------------------------ UI
let toastT = 0;
function toast(s, err) { const el = $('toast'); el.textContent = s; el.className = err ? 'err show' : 'show'; clearTimeout(toastT); toastT = setTimeout(() => (el.className = ''), err ? 6000 : 1800); }
function buildList() {
  const box = $('list'), CAT = REC.CAT || {}; box.innerHTML = '';
  const cats = [...new Set(REC.RECIPES.map((r) => r.cat))];
  for (const c of cats) {
    const h = document.createElement('div'); h.className = 'cat'; h.textContent = (CAT[c] || [c])[0]; box.appendChild(h);
    for (const r of REC.RECIPES.filter((x) => x.cat === c)) {
      const b = document.createElement('button'); b.dataset.rec = r.id; b.textContent = r.name; b.title = `${r.en} (${r.id})`;
      if (cur && cur.id === r.id) b.classList.add('on');
      b.onclick = () => { reel = false; play(r.id); }; box.appendChild(b);
    }
  }
}
function bindUI() {
  const row = (id, obj, attr, fn) => { const el = $(id); for (const [k, v] of Object.entries(obj)) { const b = document.createElement('button'); b.dataset[attr] = k; b.textContent = v.zh; b.onclick = () => fn(k); el.appendChild(b); } };
  row('lights', ENVS, 'light', setLight);
  row('views', VIEWS, 'view', setView);
  for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => setSpeed(+b.dataset.speed);
  $('replay').onclick = () => cur && play(cur.id);
  $('pause').onclick = () => setPause(!paused);
  $('step').onclick = () => { setPause(true); simStep(1 / 60); };
  $('reel').onclick = () => { reel = true; $('loop').checked = true; play(REC.RECIPES[0].id); toast('连播全部特效'); };
  $('shot').onclick = screenshot;
  $('mkSheet').onclick = async () => showSheet(await sheet());
  $('sheetClose').onclick = () => ($('sheetBox').hidden = true);
  $('seedLock').checked = seedLock; $('seed').value = seed;
  $('seedLock').onchange = (e) => { seedLock = e.target.checked; if (cur) play(cur.id); };
  $('seed').onchange = (e) => { seed = +e.target.value || 1; if (cur) play(cur.id); };
  $('post').onchange = (e) => (postOn = e.target.checked);
  $('shake').onchange = (e) => (shake = e.target.checked);
  $('impMode').onchange = (e) => (impact.mode = +e.target.value);
  $('loop').checked = Q.get('loop') !== '0';
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.code === 'Space') { e.preventDefault(); if (cur) play(cur.id); }
    else if (e.code === 'KeyP') setPause(!paused);
    else if (e.code === 'Period') { setPause(true); simStep(1 / 60); }
    else if (/^Digit[1-4]$/.test(e.code)) setSpeed([0.1, 0.25, 0.5, 1][+e.code.slice(5) - 1]);
    else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      const L = REC.RECIPES, i = Math.max(0, L.indexOf(cur)); e.preventDefault(); reel = false; play(L[(i + (e.code === 'ArrowDown' ? 1 : L.length - 1)) % L.length].id);
    }
  });
}
function setSpeed(s) { speed = s; for (const b of document.querySelectorAll('[data-speed]')) b.classList.toggle('on', +b.dataset.speed === s); }
function setPause(p) { paused = p; $('pause').textContent = p ? '继续 (P)' : '暂停 (P)'; }

// ------------------------------------------------------------------ boot
(async () => {
  bindUI();
  setLight(Q.get('light') || 'arena'); setView(Q.get('view') || 'side'); setSpeed(speed);
  await importMods(true);
  await loadModels();
  play(Q.get('fx') || 'boom_m');
  $('boot').remove();
  requestAnimationFrame(loop);
  watch();
})();

window.__lab = {
  play, sheet, grid, setView, setLight, setSpeed,
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) simStep(dt); renderFrame(dt); return P ? +P.t.toFixed(3) : 0; },
  get fx() { return fx; }, get recipes() { return REC.RECIPES.map((r) => r.id); }, get t() { return P ? P.t : 0; },
  pause: setPause, reload: () => importMods(false), muzzle, get caster() { return casterRoot; },
};
