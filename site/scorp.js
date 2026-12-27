// Red tide (mission `antares`): a night fight on a drowned sandbar against ANTARES, a 24 m scorpion mech.
// Three phases, claws and tail that break off, and a reactor meltdown at the end. Models: assets/scorp.glb (build_scorp.py).
// Everything here runs only while G.scorp is set (the sea itself also runs on the title page). README "Red tide" has the numbers.
import { T_ } from './i18n.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEA, WATER, addSolid, groundAt, raySolids } from './world.js';
import { KIT, cloneKit, nodes, addWear, VLIGHT, VL_PARS } from './kit.js';
import { angDiff } from './mech.js';
import { G, spawnShot, hurtPlayer, pickTarget } from './combat.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3;
export const SCORP_CFG = {
  hull: 15000, arm: 3500, tail: 3300, core: 9000, p2: 0.5, limbDmg: 0.09,       // HP pools, hull share left when phase 2 starts, share of the hull a lost limb costs
  h: 9, speed: [6.5, 9.5, 8], turn: 0.85, near: 25, lim: 118,                  // body height, walk speed per phase, turn rate, distance it likes, how far out it goes
  slam: { r: 8.5, dmg: 34, wind: 1.05 }, sweep: { r: 27, dmg: 28, wind: 0.95, y: 7.5 }, shell: { dmg: 23, v: 84, splash: 5.5 }, gun: { dmg: 5, v: 150, n: 10 },
  wave: { v: 27, w: 66, h: 3, dmg: 26 }, charge: { v: 34, r: 11, dmg: 36, wind: 1.15 }, beam: { dmg: 8, tick: 0.13, wind: 1.3, t: 1.7 }, pulse: { v: 32, dmg: 20, y: 2.6 }, step: { r: 4.2, dmg: 12 },
  blade: 1.5, vent: 1.6, stagger: 1.35, die: 8.2,                               // damage multipliers: blade on the bare core, core while it vents, anything while it staggers; death scene (s)
};
const C = SCORP_CFG, SEA_Y = 0.85, UP = 7.5, FORE = 8.5, REACH = 16.5, FEM = 9, SHIN = 13.2, SEG = 7;
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _f = new V3(), _g = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _y = new V3(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (k, dt) => 1 - Math.exp(-k * dt);

// ------------------------------------------------------------------ the sea
// Five sine waves, the same in JS (seaH) and in the shaders. Inside the arena they are ankle-high; the swell grows offshore.
const WV = [[0.052, 0.021, 0.55, 0.9], [-0.031, 0.067, 0.42, 1.15], [0.13, -0.05, 0.22, 1.6], [0.07, 0.19, 0.16, 2.0], [-0.27, 0.12, 0.09, 2.7]];   // kx, kz, amplitude, speed
const SU = { uT: { value: 0 }, uHor: { value: new THREE.Color(0x1c2c40) }, uTop: { value: new THREE.Color(0x050a16) }, uMoon: { value: new V3(0.3, 0.3, -0.9).normalize() }, uMoonC: { value: new THREE.Color(0xc4d6f4) },
  uC: { value: new V3() }, uFog: { value: new THREE.Vector2(120, 900) }, uR: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uBeam: { value: new THREE.Vector4(0, 0, 1, 0) }, uVL: VLIGHT.uVL, uVC: VLIGHT.uVC, uVN: VLIGHT.uVN };
const ampAt = (d) => 0.24 + 0.95 * sstep(165, 430, d);
function seaH(x, z) { let h = 0; for (const [kx, kz, a, s] of WV) h += Math.sin(kx * x + kz * z + SU.uT.value * s) * a; return SEA_Y + h * ampAt(Math.hypot(x, z)); }
const WAVE_GL = `uniform float uT; uniform vec4 uR[6];
  float amp(vec2 p){ return 0.24 + 0.95 * smoothstep(165.0, 430.0, length(p)); }
  vec3 wv(vec2 p, vec2 k, float a, float s){ float f = dot(k, p) + uT * s; return vec3(sin(f) * a, k * cos(f) * a); }
  vec3 sea(vec2 p){ vec3 r = ${WV.map(([x, z, a, s]) => `wv(p, vec2(${x.toFixed(3)}, ${z.toFixed(3)}), ${a.toFixed(3)}, ${s.toFixed(3)})`).join(' + ')}; r *= amp(p);
    for (int i = 0; i < 6; i++) { vec4 R = uR[i]; if (R.w <= 0.001) continue; vec2 d = p - R.xy; float l = max(length(d), 0.01), u = (l - R.z) / 2.4, g = exp(-u * u) * R.w * 0.4; r.x += g; r.yz += d / l * (-2.0 * u / 2.4) * g; }
    return r; }`;
const SKY_GL = `uniform vec3 uHor, uTop, uMoon, uMoonC; uniform vec2 uFog; uniform vec4 uBeam;
  float sh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1.0, 0.0)), f.x), mix(sh(i + vec2(0.0, 1.0)), sh(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec3 skyC(vec3 d){ float u = max(d.y, 0.0); vec3 c = mix(uHor, uTop, pow(smoothstep(0.0, 0.55, u), 0.6)); float m = max(dot(d, uMoon), 0.0); return c + uMoonC * (pow(m, 18.0) * 0.05 + pow(m, 300.0) * 0.55 + pow(m, 2600.0) * 4.0); }`;
const LAMP_GL = `vec3 lamps(vec3 vp, vec3 n, float gloss){ vec3 s = vec3(0.0), r = reflect(normalize(vp), n);
    for (int i = 0; i < 8; i++) { if (i >= uVN) break; vec3 d = uVL[i].xyz - vp; float l = length(d), a = clamp(1.0 - l / (uVL[i].w * 1.7), 0.0, 1.0); d /= max(l, 0.01); s += uVC[i] * a * a * (0.03 * max(dot(n, d), 0.0) + 0.5 * pow(max(dot(r, d), 0.0), gloss)); }
    return s; }`;
function seaMesh() {
  // polar grid that follows the camera; triangles run from the far rim inwards, so the transparent surface sorts itself
  const NR = 110, NA = 144, pos = [], idx = []; for (let r = 0; r <= NR; r++) for (let a = 0; a < NA; a++) { const R = r === NR ? 0 : 1700 * Math.pow(1 - r / NR, 3.2) + 0.6, t = a / NA * Math.PI * 2; pos.push(Math.cos(t) * R, 0, Math.sin(t) * R); }
  for (let r = 0; r < NR; r++) for (let a = 0; a < NA; a++) { const b = (a + 1) % NA, i = r * NA; idx.push(i + a, i + NA + a, i + b, i + b, i + NA + a, i + NA + b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ uniforms: SU, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
    vertexShader: `${WAVE_GL} uniform vec3 uC; varying vec3 vW, vV; varying float vH; void main(){ vec3 p = position; p.xz += uC.xz; vec3 s = sea(p.xz); vH = s.x; p.y = ${SEA_Y.toFixed(2)} + s.x; vW = p; vec4 q = viewMatrix * vec4(p, 1.0); vV = q.xyz; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `${WAVE_GL} ${SKY_GL} ${VL_PARS} ${LAMP_GL} varying vec3 vW, vV; varying float vH;
      void main(){
        vec2 p = vW.xz; float dist = length(vV), k = 1.0 / (1.0 + dist * 0.014); vec3 s = sea(p);
        vec2 e = vec2(0.35, 0.0), q1 = p * 0.42 + vec2(uT * 0.5, -uT * 0.33), q2 = p * 1.35 + vec2(-uT * 0.8, uT * 0.6);
        float n0 = sn(q1), n1 = sn(q2); vec2 dn = vec2(sn(q1 + e) - n0, sn(q1 + e.yx) - n0) * 0.95 + vec2(sn(q2 + e) - n1, sn(q2 + e.yx) - n1) * 0.6 * k;
        vec3 N = normalize(vec3(-s.y - dn.x * (0.35 + 0.65 * k), 1.0, -s.z - dn.y * (0.35 + 0.65 * k))), V = normalize(cameraPosition - vW);
        float F = 0.03 + 0.97 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0); vec3 R = reflect(-V, N); R.y = abs(R.y);
        vec3 body = vec3(0.004, 0.02, 0.03) + vec3(0.0, 0.035, 0.04) * clamp(s.x + 0.35, 0.0, 1.5) + uMoonC * vec3(0.02, 0.06, 0.07) * pow(max(dot(-V, uMoon), 0.0), 3.0) * max(s.x, 0.0);
        vec3 c = mix(body, skyC(R), F);
        vec3 H = normalize(V + uMoon); c += uMoonC * pow(max(dot(N, H), 0.0), 900.0) * 2.2 + uMoonC * pow(max(dot(N, H), 0.0), 90.0) * 0.05;
        c += lamps(vV, normalize((viewMatrix * vec4(N, 0.0)).xyz), 34.0);
        float st = sn(p * 0.23 + vec2(uT * 0.12, 0.0)) * 0.6 + sn(p * 0.9 - vec2(0.0, uT * 0.2)) * 0.4, web = 1.0 - abs(sn(p * 0.8 + st * 2.0 + uT * 0.1) * 2.0 - 1.0);
        float foam = smoothstep(0.62, 0.95, st) * pow(web, 5.0) * 0.5;
        for (int i = 0; i < 6; i++) { vec4 Q = uR[i]; if (Q.w <= 0.001) continue; float u = (length(p - Q.xy) - Q.z) / 2.6; foam += exp(-u * u) * min(1.0, Q.w * 0.6) * (0.12 + 1.0 * web * st * 1.6); foam += smoothstep(0.0, -5.0, u) * smoothstep(-9.0, -5.0, u) * pow(web, 3.0) * min(1.0, Q.w) * 0.5; }
        foam += smoothstep(0.55, 1.1, vH) * web * 0.55; foam = clamp(foam, 0.0, 1.0);
        c = mix(c, vec3(0.2, 0.26, 0.32) + lamps(vV, vec3(0.0, 0.0, 1.0), 3.0) * 0.4, foam * (0.35 + 0.65 * k));
        vec2 bd = p - uBeam.xy; float bl = length(bd), ba = dot(bd / max(bl, 1.0), uBeam.zw); c += vec3(1.0, 0.9, 0.7) * smoothstep(0.9988, 0.9999, ba) * 0.05 * smoothstep(520.0, 60.0, bl) * (0.4 + F * 3.0);
        c = mix(c, uHor, smoothstep(uFog.x, uFog.y, dist) * 0.92);
        gl_FragColor = vec4(c, clamp(0.8 + 0.4 * F + foam + smoothstep(20.0, 140.0, dist), 0.0, 1.0));
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; return o;
}
const RINGS = Array.from({ length: 6 }, () => ({ x: 0, z: 0, r: 0, v: 0, a: 0, t: 0, life: 0 }));
function seaRing(x, z, v, a, life, r = 1) { const R = RINGS.reduce((p, q) => (q.life - q.t < p.life - p.t ? q : p)); Object.assign(R, { x, z, r, v, a, t: 0, life }); return R; }
function tickSea(dt, cam) {
  SU.uT.value = (SU.uT.value + dt) % 2000; if (cam) SU.uC.value.set(cam.x, 0, cam.z);
  RINGS.forEach((R, i) => { const u = SU.uR.value[i]; if (R.t >= R.life) { u.w = 0; return; } R.t += dt; R.r += R.v * dt; u.set(R.x, R.z, R.r, R.a * Math.max(0, 1 - R.t / R.life)); });
}

// ------------------------------------------------------------------ the set: sandbar, wrecked piers, rocks, rigs, a lighthouse
function setMat(col, rough, metal, kind) {   // grime plus a wet, weed-dark band at the waterline
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, flatShading: kind === 'rock' }); m.envMapIntensity = 0.6; m.customProgramCacheKey = () => 'scorpset|' + kind;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uVL: VLIGHT.uVL, uVC: VLIGHT.uVC, uVN: VLIGHT.uVN });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <project_vertex>', '#include <project_vertex>\nvSP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP; ${VL_PARS}
      float qh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float qn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(qh(i), qh(i + vec3(1,0,0)), f.x), mix(qh(i + vec3(0,1,0)), qh(i + vec3(1,1,0)), f.x), f.y), mix(mix(qh(i + vec3(0,0,1)), qh(i + vec3(1,0,1)), f.x), mix(qh(i + vec3(0,1,1)), qh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sg = qn(vSP * 0.6) * 0.5 + qn(vSP * vec3(2.6, 0.5, 2.6)) * 0.35 + qn(vSP * 9.0) * 0.15, swt = 1.0 - smoothstep(1.2, 2.6, vSP.y + sg);
        diffuseColor.rgb *= 0.55 + 0.8 * sg; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.045, 0.035), swt * ${kind === 'sand' ? '0.35' : '0.75'});
        ${kind === 'deck' ? 'diffuseColor.rgb *= 0.75 + 0.25 * smoothstep(0.02, 0.06, abs(fract(vSP.x / 3.0) - 0.5)) * smoothstep(0.02, 0.06, abs(fract(vSP.z / 3.0) - 0.5));' : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.18, swt * 0.8);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        for (int i = 0; i < 8; i++) { if (i >= uVN) break; vec3 d = uVL[i].xyz + vViewPosition; float l = length(d), a = clamp(1.0 - l / uVL[i].w, 0.0, 1.0); reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * uVC[i] * a * a * (0.2 + 0.8 * max(dot(normal, d / max(l, 0.01)), 0.0)); }`);
  };
  return m;
}
const glowMat = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
class Bin {   // collects geometry per material and makes one mesh of each
  constructor() { this.m = new Map(); }
  add(mat, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.applyMatrix4(_m.compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(1, 1, 1))); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this; }
  box(mat, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) { return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz); }
  cyl(mat, r0, r1, h, x, y, z, n = 14, rx = 0, rz = 0) { return this.add(mat, new THREE.CylinderGeometry(r1, r0, h, n), x, y, z, 0, rx, rz); }
  bar(mat, a, b, r) { const d = new V3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), 7).toNonIndexed(); g.deleteAttribute('uv'); g.applyMatrix4(_m.compose(new V3().addVectors(a, b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(_y, d.normalize()), new V3(1, 1, 1))); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this; }
  build(parent, shadow = true) { for (const [mat, gs] of this.m) { const o = new THREE.Mesh(mergeGeometries(gs), mat); o.castShadow = shadow && !mat.isMeshBasicMaterial; o.receiveShadow = !mat.isMeshBasicMaterial; parent.add(o); } }
}
function rockGeo(r, sx, sy, sz, seed) {
  const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.78 + 0.4 * h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz); }
  g.computeVertexNormals(); return g;
}
let SCN = null;
function buildSea(group, rnd) {
  const M = { sand: setMat(0x5a5348, 0.9, 0, 'sand'), rock: setMat(0x4a4c50, 0.85, 0, 'rock'), conc: setMat(0x7e8082, 0.8, 0, 'deck'), steel: setMat(0x59606a, 0.5, 0.6, 'steel'), rust: setMat(0x6e3a26, 0.75, 0.35, 'rust'), white: setMat(0xb8bcc0, 0.6, 0, 'steel'), red: setMat(0x9c2a22, 0.6, 0.1, 'steel'), dark: setMat(0x15181e, 0.9, 0, 'rock'),
    warm: glowMat(0xffb45c, 3.2), cool: glowMat(0xb4d8ff, 2.6), redL: glowMat(0xff2a14, 4), haz: setMat(0xc89a28, 0.6, 0.1, 'steel') };
  const B = new Bin(), S = SCN = { group, lamps: [], buoys: [], beam: null, lhA: 0, lh: new V3(-214, 47, -176), flame: null };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400).rotateX(-Math.PI / 2), M.sand); fl.receiveShadow = true; group.add(fl); group.add(seaMesh());
  // broken pier: four spans you can stand on (3.4 m, above the wave walls), with lamp posts
  const PIER = [[-62, 40, 15, 26, 0], [-62, 6, 15, 24, 0], [66, -46, 26, 14, 0], [98, -46, 22, 14, 0], [30, 84, 14, 22, 0], [-34, -88, 24, 14, 0]];
  for (const [x, z, w, d] of PIER) {
    B.box(M.conc, w, 0.9, d, x, 2.95, z); B.box(M.haz, w + 0.1, 0.3, 0.3, x, 3.2, z + d / 2); B.box(M.haz, w + 0.1, 0.3, 0.3, x, 3.2, z - d / 2); addSolid(x, z, w, d, 3.4, 0, 'deck');
    for (const sx of [-1, 1]) for (let k = 0; k < Math.max(2, Math.round(d / 9)); k++) { const pz = z - d / 2 + 2 + k * (d - 4) / Math.max(1, Math.round(d / 9) - 1); B.cyl(M.conc, 0.85, 0.75, 2.8, x + sx * (w / 2 - 1.6), 1.2, pz, 12); B.cyl(M.rust, 0.24, 0.24, 0.9, x + sx * (w / 2 - 0.5), 3.8, pz, 8); }
    for (let k = 0; k < 5; k++) B.bar(M.rust, new V3(x + rand(-1, 1) * w * 0.4, 2.8, z + d / 2 - 0.2), new V3(x + rand(-1, 1) * w * 0.4, rand(1.6, 3.6), z + d / 2 + rand(0.8, 2.6)), 0.07);
    const lx = x + w / 2 - 1.1, lz = z - d / 2 + 1.2; B.cyl(M.steel, 0.18, 0.12, 6.6, lx, 6.7, lz, 8); B.box(M.steel, 2.0, 0.16, 0.3, lx - 0.9, 9.9, lz); B.box(M.warm, 1.2, 0.1, 0.34, lx - 1.2, 9.78, lz); S.lamps.push([lx - 1.2, 9, lz, 0xffb060]);
  }
  // rocks and tetrapod-like caissons for cover
  for (const [x, z, r, h] of [[-104, -34, 7, 1.1], [38, 34, 5.2, 0.95], [-20, 62, 4.6, 0.9], [112, 28, 8, 1.2], [-98, 96, 8.5, 1.0], [84, 108, 6.5, 1.0], [6, -58, 5, 0.9], [-128, 20, 6, 1.1], [122, -104, 8, 1.2], [-110, -112, 9, 1.0]]) {
    B.add(M.rock, rockGeo(r, 1, h, 1, r * 7 + x), x, r * h * 0.35, z, rnd() * 6); for (let k = 0; k < 3; k++) { const a = rnd() * 6.28; B.add(M.rock, rockGeo(r * 0.32, 1, 0.8, 1, k + x), x + Math.cos(a) * r * 1.05, 0.7, z + Math.sin(a) * r * 1.05); }
    addSolid(x, z, r * 1.5, r * 1.5, r * h * 1.2, 0, 'rock');
  }
  for (const [x, z, t] of [[-40, -30, 0], [56, 6, 1], [18, -104, 0], [-74, 74, 1], [46, 62, 0], [100, -8, 0], [-8, 112, 1]]) {
    B.box(M.conc, 7, 4.6, 7, x, 2.2, z); B.box(M.conc, 5.4, 0.8, 5.4, x, 4.8, z); B.box(t ? M.haz : M.red, 7.14, 0.5, 7.14, x, 3.7, z); addSolid(x, z, 7, 7, 5.2, 0, 'building');
    for (let k = 0; k < 3; k++) { const a = rnd() * 6.28; B.box(M.conc, 1.8, 1.6, 1.8, x + Math.cos(a) * 6, 0.6, z + Math.sin(a) * 6, rnd() * 3, rnd(), rnd()); }
  }
  // a freighter driven aground beyond the bar, listing, with a few lights still on
  { const s = new Bin(), hull = new THREE.BoxGeometry(110, 15, 19, 12, 2, 2), p = hull.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 55, y = p.getY(i); p.setZ(i, p.getZ(i) * (x > 0.55 ? Math.max(0.04, 1 - (x - 0.55) * 2.1) : 1) * (y < 0 ? 0.72 : 1)); if (x > 0.7) p.setY(i, y + (x - 0.7) * 11); } hull.computeVertexNormals();
    s.add(M.red, hull, 0, 0, 0); s.box(M.dark, 88, 0.6, 17, -6, 7.6, 0); s.box(M.white, 13, 16, 16, -40, 15, 0); s.box(M.white, 8, 5, 19, -39, 25, 0); s.cyl(M.steel, 1.8, 1.6, 9, -47, 26, 0); s.box(M.cool, 0.2, 1.2, 14, -33.3, 21, 0); s.box(M.warm, 0.2, 0.8, 9, -33.3, 14, 0);
    const cols = [M.rust, M.steel, M.red, M.haz, M.white]; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) s.box(cols[Math.floor(rnd() * 5)], 6, 2.6, 5, -26 + i * 6.8, 9.2 + k * 2.65, -5.4 + j * 5.4);
    const g = new THREE.Group(); s.build(g, false); g.position.set(96, 4, 232); g.rotation.set(0.24, 2.75, 0.06, 'YXZ'); group.add(g); }
  // drilling rigs: legs, deck, derrick, lights, one flare
  const rig = (x, z, k, ry, flare) => { const s = new Bin(); for (const a of [-1, 1]) for (const b of [-1, 1]) { s.cyl(M.dark, 3.4, 3, 34, a * 17, 14, b * 17, 10); s.bar(M.steel, new V3(a * 17, 4, b * 17), new V3(-a * 17, 26, b * 17), 0.5); s.bar(M.steel, new V3(a * 17, 4, b * 17), new V3(a * 17, 26, -b * 17), 0.5); }
    s.box(M.dark, 48, 5, 48, 0, 33, 0); s.box(M.steel, 20, 9, 14, -12, 40, 8); s.box(M.white, 14, 12, 16, 14, 41, -10); for (const a of [-1, 1]) for (const b of [-1, 1]) s.bar(M.steel, new V3(a * 6, 35, b * 6 + 6), new V3(a * 1.3, 78, b * 1.3 + 6), 0.4); for (let i = 0; i < 6; i++) { const q = 6 - i * 0.8, y = 38 + i * 7; s.box(M.steel, q * 2, 0.4, q * 2, 0, y, 6); }
    for (let i = 0; i < 26; i++) s.box(i % 4 ? M.warm : M.cool, 0.7, 0.7, 0.7, (rnd() - 0.5) * 47, 31 + (i % 3) * 5, rnd() < 0.5 ? -24.3 : 24.3); for (let i = 0; i < 16; i++) s.box(M.warm, 0.7, 0.7, 0.7, rnd() < 0.5 ? -24.3 : 24.3, 32 + (i % 3) * 4, (rnd() - 0.5) * 46); s.box(M.redL, 1.4, 1.4, 1.4, 0, 79, 6);
    if (flare) { s.bar(M.steel, new V3(24, 35, 24), new V3(52, 58, 52), 0.7); } const g = new THREE.Group(); s.build(g, false); g.scale.setScalar(k); g.position.set(x, 0, z); g.rotation.y = ry; group.add(g); g.updateMatrixWorld(true); if (flare) S.flame = g.localToWorld(new V3(52, 60, 52)); };
  rig(250, -330, 1.25, 0.5, true); rig(-60, -520, 1.1, 0.9, false); rig(-430, 130, 1.2, 0.2, false);
  // lighthouse on its own rock
  { const [lx, , lz] = S.lh.toArray(); B.add(M.rock, rockGeo(30, 1.2, 0.42, 1, 5), lx, 2, lz); B.add(M.rock, rockGeo(15, 1, 0.7, 1.2, 9), lx + 14, 6, lz - 8); for (let i = 0; i < 5; i++) B.cyl(i % 2 ? M.red : M.white, 5 - i * 0.45, 4.55 - i * 0.45, 6.4, lx, 14 + i * 6.4, lz, 20); B.cyl(M.dark, 4.2, 4.2, 0.8, lx, 43.4, lz, 20); B.cyl(M.warm, 1.6, 1.6, 4, lx, 46.6, lz, 14); B.cyl(M.dark, 3.2, 0.3, 3, lx, 51, lz, 16);
    const cone = new THREE.ConeGeometry(34, 560, 28, 1, true).translate(0, -280, 0).rotateZ(Math.PI / 2); S.beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
      vertexShader: 'varying float vX; varying vec3 vN, vV; void main(){ vX = position.x / 560.0; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float vX; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); gl_FragColor = vec4(vec3(1.0, 0.88, 0.66) * f * pow(1.0 - vX, 2.2) * smoothstep(0.0, 0.01, vX) * 0.34, 1.0); }' })); S.beam.position.copy(S.lh); S.beam.frustumCulled = false; group.add(S.beam); }
  // the coast: black headlands and a string of harbour lights
  for (let i = 0; i < 15; i++) { const a = 1.7 + i * 0.13, d = 760 + rnd() * 160; B.add(M.dark, rockGeo(100, 1.3, 0.35 + rnd() * 0.5, 0.8, i * 3.1), Math.cos(a) * d, -8, Math.sin(a) * d); }
  for (let i = 0; i < 150; i++) { const a = 1.72 + rnd() * 1.75, d = 640 + rnd() * 40; B.box(rnd() < 0.75 ? M.warm : M.cool, 1.6, 1.2 + rnd() * 1.6, 1.6, Math.cos(a) * d, 3 + rnd() * rnd() * 34, Math.sin(a) * d); }
  B.build(group);
  // buoys mark the edge of the bar
  const bb = new Bin(); bb.cyl(M.red, 1.3, 1.1, 1.6, 0, 0, 0, 12); bb.cyl(M.steel, 0.5, 0.2, 2.6, 0, 2, 0, 8); const lb = new THREE.SphereGeometry(0.34, 10, 8);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, g = new THREE.Group(); bb.build(g); const l = new THREE.Mesh(lb, M.redL); l.position.y = 3.5; g.add(l); const sq = 172 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); g.position.set(Math.cos(a) * sq, 0, Math.sin(a) * sq); group.add(g); S.buoys.push({ g, l, ph: rnd() * 6 }); }
  WATER.on = true; WATER.y = SEA_Y;
}
SEA.build = buildSea;
// moving scenery: also runs behind the title page (driven from render)
export function scorpScene(dt, cam, env) {
  const S = SCN; if (!S || !S.group.parent) return;
  if (env) { SU.uHor.value.copy(env.hor); SU.uMoon.value.copy(G.sunDir); }
  tickSea(Math.min(dt, 0.05), cam.position); S.lhA += dt * 0.42; S.beam.rotation.y = -S.lhA; SU.uBeam.value.set(S.lh.x, S.lh.z, Math.cos(S.lhA), Math.sin(S.lhA));
  const t = SU.uT.value; for (const b of S.buoys) { const p = b.g.position; p.y = seaH(p.x, p.z) - 0.1; b.g.rotation.set(Math.sin(t * 0.9 + b.ph) * 0.12, 0, Math.cos(t * 1.1 + b.ph) * 0.12); b.l.visible = Math.sin(t * 2.4 + b.ph) > 0.3; }
  const L = G.fx.vlSrc; if (L && L.length < 180) for (const [x, y, z, c] of S.lamps) if (Math.hypot(x - cam.position.x, z - cam.position.z) < 95) L.push(x, y, z, 26, c, 0.8);
  if (S.flame && Math.random() < 0.5) G.fx.emit('add', { x: S.flame.x, y: S.flame.y, z: S.flame.z, vx: 6, vy: rand(8, 16), vz: rand(-3, 3), life: rand(0.7, 1.2), s0: 9, s1: 3, c0: 0xffb050, c1: 0xc02a06, a0: 0.8 });
}

// ------------------------------------------------------------------ bone maths: every limb is a chain along local -Z
function basisQ(out, dir, up) { _e.copy(dir).negate(); _f.crossVectors(up, _e); if (_f.lengthSq() < 1e-6) _f.crossVectors(_g.set(0.31, 0.2, 0.93), _e); _f.normalize(); _g.crossVectors(_e, _f); return out.setFromRotationMatrix(_m.makeBasis(_f, _g, _e)); }
const _pq = new THREE.Quaternion(), _A = new V3(), _D = new V3(), _P = new V3(), _E = new V3(), _S = new V3();
function ik2(up, lo, T, pole, L1, L2) {   // up / lo: joints; T: world target; pole: world direction the elbow bends towards; up's parent must have a fresh matrixWorld
  up.parent.matrixWorld.decompose(_S, _pq, _E); _A.copy(up.position).applyMatrix4(up.parent.matrixWorld); _D.subVectors(T, _A); const d = clamp(_D.length(), Math.abs(L1 - L2) + 0.3, L1 + L2 - 0.06); _D.normalize();
  _P.copy(pole).addScaledVector(_D, -pole.dot(_D)); if (_P.lengthSq() < 1e-5) _P.set(0, 1, 0).addScaledVector(_D, -_D.y); _P.normalize();
  const ca = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); _S.copy(_D).multiplyScalar(ca).addScaledVector(_P, sa);
  _E.copy(_D).multiplyScalar(d).addScaledVector(_S, -L1).normalize(); basisQ(_q, _S, _P); up.quaternion.copy(_q3.copy(_pq).invert()).multiply(_q); basisQ(_q2, _E, _P); lo.quaternion.copy(_q.invert()).multiply(_q2);
}

// ------------------------------------------------------------------ the boss
const LEGS = [[-1, 3.2, 28], [1, 3.2, 28], [-1, -0.6, -4], [1, -0.6, -4], [-1, -4.4, -36], [1, -4.4, -36]], GRP = [0, 1, 1, 0, 0, 1];   // tripod gait
let ARM = null;
function bossMats(root) {   // panel seams on the armour, and one glow material per boss so it can pulse
  if (!ARM) ARM = {}; const own = {};
  root.traverse((o) => { if (!o.isMesh) return; const n = o.material.name; o.castShadow = !/Glow|Eye|Core/.test(n); o.receiveShadow = true;
    if (/^SArmor/.test(n)) { if (!ARM[n]) { ARM[n] = o.material.clone(); ARM[n].userData = { ...o.material.userData, wear: false }; addWear(ARM[n], true); const f = ARM[n].onBeforeCompile, k = ARM[n].customProgramCacheKey; ARM[n].customProgramCacheKey = () => k() + '|giant'; ARM[n].onBeforeCompile = (s, R) => { f(s, R); s.fragmentShader = s.fragmentShader.replaceAll('vec2(0.46, 0.36)', 'vec2(2.9, 1.9)'); }; } o.material = ARM[n]; }
    else if (/^S(Glow|Core|Eye)$/.test(n)) { if (!own[n]) { own[n] = o.material.clone(); own[n].userData = { ...o.material.userData }; } o.material = own[n]; } });
  return own;
}
export function scorpModel() {   // codex view: standing pose
  const o = cloneKit('Z_Scorp'), n = nodes(o); bossMats(o); o.updateMatrixWorld(true); const st = { yaw: 0 };
  LEGS.forEach(([s, y, sp], i) => { const a = sp * Math.PI / 180; ik2(n['SC_Leg' + i], n['SC_Shin' + i], _a.set(s * (4.9 + Math.cos(a) * 11), 0, -y - Math.sin(a) * 11), _b.set(s * Math.cos(a), 1.4, -Math.sin(a)), FEM, SHIN); });
  for (const [k, s] of [['L', -1], ['R', 1]]) { ik2(n['SC_Arm' + k], n['SC_Fore' + k], _a.set(s * 10, 14, -20), _b.set(s, -0.5, 0.4), UP, REACH); n['SC_Jaw1' + k].rotation.x = 0.35; n['SC_Jaw2' + k].rotation.x = -0.35; }
  tailPose(n, 0.5, 0.5, 0); return o;
}
function tailPose(n, base, curl, yaw) { n.SC_Tail0.rotation.set(base, Math.PI + yaw, 0, 'YXZ'); for (let i = 1; i < SEG; i++) n['SC_Tail' + i].rotation.set(curl, yaw * 0.12, 0); n.SC_Sting.rotation.set(curl * 0.4, 0, 0); }

export class Antares {
  constructor(pos, hpMul = 1) {
    this.kind = 'boss'; this.isScorp = true; this.boom = 3;
    this.B = { name: T_('赤蝎 ANTARES'), phase2: [T_('赤蝎下潮'), T_('它会掀起浪墙并冲撞 · 跳起或站上栈桥躲浪 · 打断巨钳和尾炮能让对应招式消失')] };
    this.obj = cloneKit('Z_Scorp'); this.obj.position.copy(pos); G.scene.add(this.obj); this.pos = this.obj.position; this.n = nodes(this.obj); this.mats = bossMats(this.obj); this.glow0 = {}; for (const k in this.mats) this.glow0[k] = this.mats[k].emissiveIntensity;
    this.vel = new V3(); this.yaw = Math.atan2(pos.x - G.player.pos.x, pos.z - G.player.pos.z); this.c = new V3(); this.r = 5; this.alive = true; this.dying = false; this.phase = 1;
    const H = G.diff.hp * hpMul, pool = (key, hp, r) => ({ key, hp: hp * H, maxHp: hp * H, alive: true, flash: 0, ref: r });
    this.pools = { hull: pool('hull', C.hull), armL: pool('armL', C.arm), armR: pool('armR', C.arm), tail: pool('tail', C.tail), core: pool('core', C.core) }; this.maxHp = this.pools.hull.maxHp + this.pools.core.maxHp; this.hp = this.maxHp;
    const n = this.n; this.parts = [];
    const part = (P, node, off, r) => { const boss = this, q = { kind: 'cpart', key: P.key, pool: P, node, off, owner: this, c: new V3(), r, get hp() { return P.hp; }, set hp(v) { P.hp = v; }, maxHp: P.maxHp, get alive() { return P.alive && boss.alive && (P.key !== 'core' || boss.phase === 3); }, set alive(v) { if (!v) P.alive = false; }, vel: this.vel, hit: (dmg, at) => this.hitPart(q, dmg, at) }; this.parts.push(q); return q; };
    const p = this.pools; part(p.hull, n.SC_Torso, new V3(0, 6.2, -0.4), 3.7); part(p.hull, n.SC_Body, new V3(0, 0.8, 1), 4.2); part(p.hull, n.SC_Head, new V3(0, 0.9, -0.5), 1.8);
    for (const k of ['L', 'R']) { part(p['arm' + k], n['SC_Fore' + k], new V3(0, 0, -5), 2.8); part(p['arm' + k], n['SC_Arm' + k], new V3(0, 0, -4), 2); part(p['arm' + k], n['SC_Fore' + k], new V3(0, 0, -13), 2.2); }
    part(p.tail, n.SC_Tail2, new V3(0, 0, -2.4), 1.9); part(p.tail, n.SC_Tail4, new V3(0, 0, -2.4), 1.9); part(p.tail, n.SC_Sting, new V3(0, 0, -3.8), 2.6); this.corePart = part(p.core, n.SC_Core, new V3(0, 0, -0.4), 2.1);
    this.h = 9; this.hT = 9; this.lean = 0; this.leanT = 0; this.roll = 0; this.twist = 0; this.rise = -27; this.hatch = 0; this.heat = 0;
    this.arm = { L: this.mkArm(-1), R: this.mkArm(1) }; this.tl = { base: 0.5, curl: 0.5, yaw: 0, aim: 0, baseT: 0.5, curlT: 0.5, aimT: 0, at: new V3() };
    this.feet = LEGS.map(([s, y, sp], i) => { const a = sp * Math.PI / 180; const f = { i, s, home: new V3(s * (4.9 + Math.cos(a) * 11), 0, -y - Math.sin(a) * 11), pole: new V3(s * Math.cos(a), 1.4, -Math.sin(a)), p: new V3(), a: new V3(), b: new V3(), t: 1, on: false }; this.local(f.home, f.p); f.p.y = 0; return f; });
    this.st = 'enter'; this.t = 0; this.cd = 1.5; this.last = ''; this.fired = 0; this.gunT = 3; this.vuln = 0; this.said = {}; this.lost = 0; this.ventT = 0; this.drip = 0; this.spd = 0; this.cuts = [];
    this.pose(0.016); G.enemies.push(this); if (G.scorp) G.scorp.boss = this;
    const S = G.scorp; if (S) S.log.phase = 1; seaRing(pos.x, pos.z, 15, 1.5, 3); sfx('horn', 30); G.fx.warn(pos.clone().setY(SEA_Y), 15, 1.6, 0xff5030);
  }
  mkArm(s) { return { s, tip: new V3(s * 13, 2, -14), goal: new V3(s * 12, 11, -18), k: 4, open: 0.2, openT: 0.35, world: null }; }
  local(v, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return out.set(this.pos.x + v.x * c + v.z * s, v.y, this.pos.z - v.x * s + v.z * c); }
  toLocal(w, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = w.x - this.pos.x, z = w.z - this.pos.z; return out.set(x * c - z * s, w.y, x * s + z * c); }
  tg() { return pickTarget(this); }
  mz(k, out = new V3()) { return this.n['SC_Mz' + k].getWorldPosition(out); }
  go(st, o = {}) { this.st = st; this.t = 0; this.fired = 0; this.last = st; this.o = o; }

  // ---- damage
  hitPart(q, dmg, at) {
    const P = q.pool; if (!q.alive || !this.alive || !Number.isFinite(dmg)) return; const lb = G.curLabel || '', blade = /^p-(blade|pile|saw|claw|lance|scythe)/.test(lb) && !lb.startsWith('ally');
    if (P.lastT === G.time && P.lastQ !== q) dmg *= 0.25;   // one blast over several spheres of the same limb
    P.lastT = G.time; P.lastQ = q; if (this.st === 'enter') dmg *= 0.2; if (this.vuln > 0) dmg *= C.stagger;
    if (P.key === 'core') { if (blade) dmg *= C.blade; if (this.ventT > 0) dmg *= C.vent; } else if (P.key === 'hull' && this.phase === 1) dmg = Math.min(dmg, Math.max(1, P.hp - P.maxHp * (C.p2 - 0.12)));
    P.hp -= dmg; P.flash = 0.08; this.flash = 0.08; if (blade) this.cut(q, at); this.tally();
    if (P.hp <= 0) { P.hp = 0; P.alive = false; this.tally(); if (P.key === 'core') this.die(); else if (P.key === 'hull') this.toCore(); else this.sever(P); }
    else if (P.key === 'hull' && this.phase === 1 && P.hp < P.maxHp * C.p2) this.toTide();
  }
  tally() { this.hp = Math.max(0, this.pools.hull.hp) + Math.max(0, this.pools.core.hp); }
  cut(q) {   // a molten slash left on the armour where the blade went in
    const p = G.player; if (!p || this.cutT === G.time) return; this.cutT = G.time; const o = p.center(new V3()), d = new V3().subVectors(q.c, o), L = d.length(); d.normalize();
    RAY.set(o, d); RAY.far = L + 6; const hs = RAY.intersectObject(q.node, true).filter((h) => h.object.visible && h.face && h.object.geometry !== CUT_G); if (!hs.length) return; const h = hs[0];
    let m = this.cuts.length >= 14 ? this.cuts.shift() : null; if (m) m.o.parent && m.o.parent.remove(m.o); else m = { o: new THREE.Mesh(CUT_G, new THREE.ShaderMaterial(CUT_M())) };
    m.o.material.uniforms.uK.value = 1; m.o.material.uniforms.uS.value = Math.random() * 40; m.t = 0; const nn = h.face.normal.clone(), par = h.object.parent; m.o.position.copy(par.worldToLocal(h.point.clone())).addScaledVector(nn, 0.06); m.o.quaternion.setFromUnitVectors(_a.set(0, 0, 1), nn); m.o.rotateZ(rand(0.35, 1.0) * (Math.random() < 0.5 ? 1 : -1)); m.o.scale.set(rand(3.2, 4.6), 1.1, 1); par.add(m.o); this.cuts.push(m);
    G.fx.sparks(h.point, nn, 22, 0xffc070, 24, 0.8, 0.6, 0.3);
  }
  sever(P) {
    const k = P.key, node = k === 'tail' ? this.n.SC_Tail1 : this.n[k === 'armL' ? 'SC_ArmL' : 'SC_ArmR'], c = node.getWorldPosition(new V3()), fx = G.fx, S = G.scorp; this.lost++;
    node.updateWorldMatrix(true, true); const g = new THREE.Group(); G.scene.add(g); node.getWorldPosition(g.position); node.getWorldQuaternion(g.quaternion); node.parent.remove(node); node.position.set(0, 0, 0); node.quaternion.identity(); g.add(node);
    g.traverse((o) => { if (o.isMesh && this.mats[o.material.name]) o.material = DEAD; });
    const out = new V3().subVectors(c, this.n.SC_Torso.getWorldPosition(_a)).setY(0).normalize(), len = k === 'tail' ? 30 : 23; if (S) S.junk.push({ g, v: out.multiplyScalar(k === 'tail' ? 9 : 7).setY(9), w: new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(1.3), len, t: 0, rest: 0, y: k === 'tail' ? 0.9 : 1.6 });
    fx.explosion(c, 2.6); fx.flash(c, 0xff8040, 70, 46, 0.4); fx.sparks(c, null, 60, 0xffc060, 30, 1.2, 0.9, 0.4); fx.shock(c, 26); fx.later(0.25, () => fx.explosion(c, 1.6)); sfx('bigboom', G.player.pos.distanceTo(c)); sfx('roar', 14); fx.trauma = Math.min(1, fx.trauma + 0.55); G.hitStop = Math.max(G.hitStop || 0, 0.09); G.impact && G.impact(c, null, 1.2);
    const H = this.pools.hull; if (this.phase < 3 && H.alive) { H.hp = Math.max(H.maxHp * 0.02, H.hp - H.maxHp * C.limbDmg); this.tally(); }
    for (const a of [this.arm.L, this.arm.R]) a.world = null; this.clearFx(); this.go('stagger', { T: 2.8 }); this.vuln = 2.8;
    if (S) { S.log.lost.push(k); S.api.banner({ armL: T_('左钳已断'), armR: T_('右钳已断'), tail: T_('尾炮已断') }[k], k === 'tail' ? T_('炮击和扫射不会再出现 · 它失去平衡，趁现在输出') : T_('这一侧不会再砸击和横扫 · 它失去平衡，趁现在输出'), false); }
    if (this.phase === 1 && H.hp < H.maxHp * C.p2) this.toTide();
  }
  toTide() { if (this.phase !== 1) return; this.phase = 2; this.clearFx(); this.vuln = 0; this.go('roar', { T: 2.2 }); G.onBossPhase && G.onBossPhase(this); if (G.scorp) G.scorp.log.phase = 2; }
  toCore() {
    this.phase = 3; this.clearFx(); this.tally(); const c = this.n.SC_Core.getWorldPosition(new V3()), fx = G.fx, S = G.scorp; fx.explosion(c, 2.4, 0xff6a20); fx.flash(c, 0xffa050, 110, 70, 0.7); fx.shock(c, 34); fx.trauma = 1; sfx('bigboom', 10); sfx('screech', 8); this.go('stagger', { T: 3.4 }); this.vuln = 3.4;
    if (G.impact) G.impact(c, null, 1.4, 0.1); if (S) { S.log.phase = 3; S.api.banner(T_('反应堆外露'), T_('胸口的核心露出来了 · 它跪下散热时伤害 ×1.6 · 用光束剑近身切开伤害更高'), true); } sfx('alarm');
  }
  die() {
    this.alive = false; this.dying = true; this.hp = 0; this.clearFx(); this.st = 'die'; this.t = 0; this.dieN = 0; this.vuln = 0; G.stats.kills++; const S = G.scorp; if (S) { S.log.dead = true; S.cineT = 0; for (const w of S.walls) w.t = 99; }
    for (const s of G.shots) if (s.team === 'E') s.life = 0; for (const e of [...G.enemies]) if (e !== this && e.alive && !e.dying && e.die) e.die(); G.onKill && G.onKill(this);
  }
  remove() { this.clearFx(); this.obj.parent && this.obj.parent.remove(this.obj); this.gone = true; }
  clearFx() { this.beamOn = false; for (const a of [this.arm.L, this.arm.R]) a.world = null; }

  // ---- posing
  pose(dt) {
    const n = this.n, k = damp(5, dt); this.h += (this.hT - this.h) * damp(3.2, dt); this.lean += (this.leanT - this.lean) * k; const br = Math.sin(G.time * 1.3) * 0.16;
    this.obj.rotation.y = this.yaw; this.obj.position.y = this.rise; n.SC_Body.position.y = this.h + br; n.SC_Body.rotation.set(this.lean * 0.5, 0, this.roll); n.SC_Torso.rotation.set(this.lean * 0.8 + Math.sin(G.time * 0.9) * 0.015, this.twist, 0, 'YXZ');
    const hd = n.SC_Head; if (hd) hd.rotation.set(clamp(this.headP || 0, -0.5, 0.5), clamp(this.headY || 0, -0.9, 0.9), 0, 'YXZ');
    this.hatch += ((this.phase === 3 ? 1 : 0) - this.hatch) * damp(9, dt); n.SC_Hatch1.rotation.y = -this.hatch * 2.1; n.SC_Hatch2.rotation.y = this.hatch * 2.1; n.SC_Core.scale.setScalar(this.phase === 3 ? 1.25 + 0.12 * Math.sin(G.time * 9) : 1);
    this.obj.updateMatrixWorld(true);
    for (const f of this.feet) { _a.copy(f.p); _a.y += this.rise; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); _b.set(f.pole.x * c + f.pole.z * s, f.pole.y, -f.pole.x * s + f.pole.z * c); ik2(n['SC_Leg' + f.i], n['SC_Shin' + f.i], _a, _b, FEM, SHIN); }
    for (const K of ['L', 'R']) {
      const a = this.arm[K]; if (!this.pools['arm' + K].alive) continue; const q = damp(a.k, dt); if (a.world) { this.toLocal(a.world, _c); a.tip.lerp(_c, q); } else a.tip.lerp(a.goal, q); a.open += (a.openT - a.open) * damp(9, dt);
      this.local(a.tip, _d); _d.y += this.rise; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), px = a.s * 1.0, pz = 0.5; _c.set(px * c + pz * s, a.tip.y > 16 ? 0.4 : -0.45, -px * s + pz * c); ik2(n['SC_Arm' + K], n['SC_Fore' + K], _d, _c, UP, REACH); n['SC_Jaw1' + K].rotation.x = a.open; n['SC_Jaw2' + K].rotation.x = -a.open;
    }
    if (this.pools.tail.alive) {
      const T = this.tl; T.base += (T.baseT - T.base) * damp(4, dt); T.curl += (T.curlT - T.curl) * damp(4, dt); T.aim += (T.aimT - T.aim) * damp(6, dt); const sw = Math.sin(G.time * 1.1) * 0.12; tailPose(n, T.base, T.curl + Math.sin(G.time * 1.6) * 0.015, T.yaw * 0.5 + sw);
      if (T.aim > 0.01) { n.SC_Tail6.getWorldQuaternion(_q3); n.SC_Sting.getWorldPosition(_a); _b.subVectors(T.at, _a).normalize(); basisQ(_q, _b, _c.set(0, 1, 0)); n.SC_Sting.quaternion.slerp(_q2.copy(_q3).invert().multiply(_q), T.aim); }
    }
    this.obj.updateMatrixWorld(true); this.place();
  }
  place() {
    for (const q of this.parts) if (q.pool.alive) q.c.copy(q.off).applyMatrix4(q.node.matrixWorld);
    if (this.phase === 3) this.c.copy(this.corePart.c); else this.c.copy(this.parts[0].c);
  }
  walk(dt, mv) {   // feet: a group of three steps when it is stretched and the other three are down
    const busy = [false, false]; for (const f of this.feet) if (f.t < 1) busy[GRP[f.i]] = true; const lim = this.st === 'charge' ? 5 : 3.2;
    for (const f of this.feet) {
      this.local(f.home, _a); _a.x += this.vel.x * 0.3; _a.z += this.vel.z * 0.3; const d = Math.hypot(_a.x - f.p.x, _a.z - f.p.z);
      if (f.t >= 1 && d > lim && !busy[1 - GRP[f.i]]) { f.t = 0; f.a.copy(f.p); f.b.copy(_a); f.b.y = Math.min(6, groundAt(_a.x, _a.z, 6)); }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt / (this.st === 'charge' ? 0.2 : 0.36)); f.b.x += (_a.x - f.b.x) * 0.2; f.b.z += (_a.z - f.b.z) * 0.2; const e = f.t * f.t * (3 - 2 * f.t); f.p.lerpVectors(f.a, f.b, e); f.p.y += Math.sin(f.t * Math.PI) * 3.6; if (f.t >= 1) this.stomp(f.p); }
    }
  }
  stomp(p) {
    const P = G.player, d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z), fx = G.fx; splash(p.x, p.z, 0.5); if (d < 170) sfx('stomp', d * 0.8); if (d < 60) fx.trauma = Math.min(1, fx.trauma + 0.1 * (1 - d / 60));
    if (this.alive && P.alive && d < C.step.r && P.pos.y < 3) this.hurt(C.step.dmg, 'scorp-step', p, 13, 6);
  }
  hurt(dmg, label, from, kick = 0, up = 0) {
    const P = G.player; if (!P || !P.alive) return; G.curLabel = label; hurtPlayer(dmg, label); G.curLabel = null; if (G.scorp) G.scorp.log.hits[label] = (G.scorp.log.hits[label] || 0) + 1;
    if (kick) { const dx = P.pos.x - from.x, dz = P.pos.z - from.z, l = Math.hypot(dx, dz) || 1; P.vel.x += dx / l * kick; P.vel.z += dz / l * kick; if (up) { P.vel.y = Math.max(P.vel.y, up); P.grounded = false; } }
  }

  // ---- behaviour
  update(dt) {
    const fx = G.fx, P = G.player, n = this.n; this.t += dt; this.vuln = Math.max(0, this.vuln - dt); this.ventT = Math.max(0, this.ventT - dt); this.flash = Math.max(0, (this.flash || 0) - dt);
    for (const m of this.cuts) { m.t += dt; m.o.material.uniforms.uK.value = Math.max(0.06, 1 - m.t / 9); }
    if (this.dying) { this.deathScene(dt); return; }
    const tg = this.tg(), tc = tg.center(new V3()), dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, dist = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz), dy = angDiff(want, this.yaw);
    this.twist += (clamp(dy, -0.7, 0.7) * (this.st === 'stagger' || this.st === 'vent' ? 0 : 1) - this.twist) * damp(3, dt); this.headY = clamp(dy - this.twist, -0.9, 0.9); this.headP = clamp(Math.atan2(tc.y - 20, dist), -0.5, 0.4); this.tl.yaw += (clamp(dy, -1, 1) - this.tl.yaw) * damp(2, dt);
    const L = this.arm.L, R = this.arm.R, T = this.tl; let mvx = 0, mvz = 0, turn = C.turn;
    // rest pose; the attack states below override it
    for (const a of [L, R]) { a.k = 3.5; a.openT = 0.3 + 0.12 * Math.sin(G.time * 1.7 + a.s); a.goal.set(a.s * (12 + Math.sin(G.time * 0.8 + a.s)), 11 + Math.sin(G.time * 1.1 + a.s * 2) * 0.8, -18); a.world = null; } T.baseT = 0.5; T.curlT = 0.5; T.aimT = 0.65; T.at.copy(tc); this.hT = C.h; this.leanT = 0; this.roll *= 1 - damp(4, dt);
    const alL = this.pools.armL.alive, alR = this.pools.armR.alive, al = alL || alR, tail = this.pools.tail.alive;
    if (this.st === 'enter') {
      const k = clamp((this.t - 1.2) / 2.6, 0, 1), e = 1 - Math.pow(1 - k, 2.4); this.rise = -27 * (1 - e); turn = 0.3; T.aimT = 0; for (const a of [L, R]) { a.goal.set(a.s * 12, 12 + 12 * e, -15 + 4 * e); a.openT = 0.75; }
      if (this.t > 0.7 && Math.random() < 0.8) { const a = rand(0, 6.28), r = rand(4, 13); splash(this.pos.x + Math.cos(a) * r, this.pos.z + Math.sin(a) * r, rand(0.5, 1.4)); } fx.trauma = Math.max(fx.trauma, 0.25 * (1 - k)); this.drip = 1;
      if (!this.fired && this.t > 1.9) { this.fired = 1; sfx('roar', 8); seaRing(this.pos.x, this.pos.z, 24, 1.8, 3.4, 8); } if (this.t > 4.1) { this.rise = 0; this.go('move'); this.cd = 0.8; }
    } else if (this.st === 'move') {
      const near = al ? C.near : 34, f = dist > near + 6 ? 1 : dist < near - 9 ? -0.75 : 0, sp = C.speed[this.phase - 1]; mvx = -Math.sin(this.yaw) * f * sp + Math.cos(this.yaw) * this.sideS() * sp * 0.45; mvz = -Math.cos(this.yaw) * f * sp - Math.sin(this.yaw) * this.sideS() * sp * 0.45;
      this.cd -= dt; if (this.cd <= 0 && Math.abs(dy) < 0.9) this.choose(dist, al, tail, tg);
      if (al && dist > 34) { this.gunT -= dt; if (this.gunT <= 0) { this.gunT = rand(3, 4.4); this.burst(alL && alR ? (Math.random() < 0.5 ? 'L' : 'R') : alL ? 'L' : 'R'); } }
    } else if (this.st === 'slam') {
      const o = this.o, a = this.arm[o.k], W = C.slam.wind, u = this.t / W; turn = 0.25; this.arm[o.k === 'L' ? 'R' : 'L'].goal.set(-a.s * 13, 12, -10);
      if (u < 1) { if (u < 0.72) { o.at.set(tg.pos.x + tg.vel.x * 0.32, 0, tg.pos.z + tg.vel.z * 0.32); this.reach(o.at, 25); if (o.w) o.w.g.position.set(o.at.x, SEA_Y + 0.25, o.at.z); } a.goal.set(a.s * 7, 33, -8); a.k = 6; a.openT = 0.05; this.leanT = 0.2; }
      else { a.world = _slam.copy(o.at).setY(0.6); a.k = 30; a.openT = 0; this.leanT = -0.42; this.hT = 7.6; if (!this.fired && this.t > W + 0.13) { this.fired = 1; this.slamHit(o.at); } }
      if (this.t > W + 0.75) { if (o.n > 0 && this.pools[o.k === 'L' ? 'armR' : 'armL'].alive) this.slam(o.k === 'L' ? 'R' : 'L', o.n - 1); else this.rest(1.1); }
    } else if (this.st === 'sweep') {
      const o = this.o, a = this.arm[o.k], W = C.sweep.wind, u = this.t / W; turn = u < 0.7 ? 0.9 : 0; a.k = 7;
      if (u < 1) { a.goal.set(a.s * 21, 7, 5); a.openT = 0.55; this.leanT = -0.12; this.roll = -a.s * 0.06 * u; if (Math.random() < 0.5) { a.world = null; this.mz(o.k, _a); fx.emit('add', { x: _a.x, y: _a.y, z: _a.z, life: 0.25, s0: 1.6, s1: 0.3, c0: 0xff7030, a0: 0.7 }); } }
      else { const v = clamp((this.t - W) / 0.55, 0, 1), an = a.s * (1.75 - 3.3 * v); a.goal.set(Math.sin(an) * 21, 3.4, -Math.cos(an) * 21); a.k = 26; this.leanT = -0.34; this.hT = 7.2; this.sweepHit(an, a.s, v); }
      if (this.t > W + 0.95) this.rest(1.2);
    } else if (this.st === 'shell') {   // tail cannon: three plasma shells
      const o = this.o; T.baseT = 0.75; T.curlT = 0.42; T.aimT = 1; this.mz('T', _a); if (this.t < 0.9) { fx.charge(_a, 1.8, 0xff7a30, this.t / 0.9); if (!this.fired) { this.fired = 1; sfx('charge', dist); } }
      else if (o.n > 0 && this.t > 0.9 + (3 - o.n) * 0.34) { o.n--; const at = _b.copy(tc).addScaledVector(tg.vel, _a.distanceTo(tc) / C.shell.v * 0.75).setY(Math.max(1.4, tc.y - 1)); _c.subVectors(at, _a).normalize(); G.curShooter = this; spawnShot({ p: _a.clone(), v: _c.clone().multiplyScalar(C.shell.v), dmg: C.shell.dmg, team: 'E', kind: 'plasma', splash: C.shell.splash, life: 3.4, size: 1.6, color: 0xff7a30, label: 'scorp-shell' }); G.curShooter = null; fx.muzzle(_a, _c, 0xff8a30, 3); sfx('cannon', dist * 0.6); this.leanT = 0.15; }
      if (this.t > 2.2) this.rest(1);
    } else if (this.st === 'beam') this.beam(dt, tg, tc);
    else if (this.st === 'roar' || this.st === 'stagger') {
      if (this.st === 'roar') { this.leanT = 0.4; for (const a of [L, R]) { a.goal.set(a.s * 17, 27, -8); a.openT = 0.9; } T.baseT = 0.9; T.curlT = 0.3; T.aimT = 0; if (!this.fired && this.t > 0.4) { this.fired = 1; sfx('roar', 5); seaRing(this.pos.x, this.pos.z, 30, 2.2, 3, 6); fx.trauma = 1; fx.shock(this.c, 60); } if (this.t > 0.4 && this.t < 1.6) fx.kickBlur(0.12); }
      else { turn = 0; this.hT = 5.4; this.leanT = -0.3; T.aimT = 0; T.baseT = 0.2; T.curlT = 0.34; for (const a of [L, R]) { a.goal.set(a.s * 12, 2.6, -15); a.openT = 0.7; } if (Math.random() < 0.35) { const q = this.parts[Math.floor(Math.random() * 2)]; fx.sparks(q.c.clone().add(_a.set(rand(-3, 3), rand(-2, 3), rand(-3, 3))), null, 8, 0xffd080, 14, 1, 0.4, 0.25); } }
      if (this.t > this.o.T) { if (this.st === 'roar') this.tide(2); else this.rest(0.5); }
    } else if (this.st === 'tide') {   // both claws up, then into the water: wave walls roll at you
      const W = 1.05; turn = this.t < W ? 0.8 : 0; for (const a of [L, R]) { a.goal.set(a.s * 9, this.t < W ? 31 : 1, this.t < W ? -7 : -19); a.k = this.t < W ? 5 : 26; a.openT = 0.1; } this.leanT = this.t < W ? 0.34 : -0.45; this.hT = this.t < W ? 11 : 6.4;
      if (!this.fired && this.t > W + 0.12) { this.fired = 1; this.throwWave(0); sfx('bigboom', dist * 0.6); fx.trauma = Math.min(1, fx.trauma + 0.6); } if (this.o.n > 1 && this.fired === 1 && this.t > W + 1.35) { this.fired = 2; this.throwWave(rand(-0.25, 0.25)); }
      if (this.t > W + (this.o.n > 1 ? 1.9 : 1)) this.rest(1);
    } else if (this.st === 'charge') this.chargeRun(dt, tg, dist, dy);
    else if (this.st === 'pulse') {   // core rings: low, jump them
      this.hT = 8; this.leanT = 0.12; turn = 0.3; this.n.SC_Core.getWorldPosition(_a); const W = 1; if (this.t < W) fx.charge(_a, 2.6, 0xff6020, this.t / W); const N = 3; if (this.fired < N && this.t > W + this.fired * 0.75) { this.fired++; const w = seaRing(this.pos.x, this.pos.z, C.pulse.v, 1.7, 3, 6); if (G.scorp) G.scorp.rings.push({ R: w, x: this.pos.x, z: this.pos.z, r: 6, t: 0, hit: false }); fx.ring(_b.set(this.pos.x, SEA_Y + 0.4, this.pos.z), null, 6, 6 + C.pulse.v * 2.2, 2.2, 0xff5a20); fx.flash(_a, 0xff7030, 60, 50, 0.3); sfx('slam', dist * 0.4); sfx('boom', dist * 0.6); fx.trauma = Math.min(1, fx.trauma + 0.25); }
      if (this.t > W + N * 0.75 + 0.5) this.go('vent', { T: 5 }), this.ventT = 5;
    } else if (this.st === 'vent') {   // kneels to dump heat: the core is low and takes x1.6
      turn = 0.12; this.hT = 4.3; this.leanT = -0.22; T.baseT = 0.3; T.curlT = 0.4; T.aimT = 0.2; for (const a of [L, R]) { a.goal.set(a.s * 15, 1.6, -13); a.openT = 0.5; } if (!this.said.vent && G.scorp) { this.said.vent = 1; G.scorp.api.hint(T_('它跪下来散热了 · 冲上去切核心'), 3); }
      this.n.SC_Torso.getWorldPosition(_a); if (Math.random() < 0.8) fx.emit('smoke', { x: _a.x + rand(-4, 4), y: _a.y + rand(3, 9), z: _a.z + rand(-4, 4), vx: rand(-5, 5), vy: rand(5, 11), vz: rand(-5, 5), life: 1.7, s0: 1.4, s1: 6, c0: 0xffffff, c1: 0xc8d4e0, a0: 0.3 }); if (this.t > this.o.T) this.rest(0.6);
    }
    // body motion
    if (this.st !== 'charge') { const k = damp(2.2, dt); this.vel.x += (mvx - this.vel.x) * k; this.vel.z += (mvz - this.vel.z) * k; }
    this.yaw += clamp(dy, -turn * dt, turn * dt); this.pos.x = clamp(this.pos.x + this.vel.x * dt, -C.lim, C.lim); this.pos.z = clamp(this.pos.z + this.vel.z * dt, -C.lim, C.lim);
    this.walk(dt); this.pose(dt); this.bodyPush(P); this.effects(dt, tail, al);
  }
  sideS() { return Math.sin(G.time * 0.23 + 1) > 0 ? 1 : -1; }
  rest(t) { this.go('move'); this.cd = t * [0.95, 0.75, 0.65][this.phase - 1]; }
  reach(v, max) { const x = v.x - this.pos.x, z = v.z - this.pos.z, d = Math.hypot(x, z); if (d > max) { v.x = this.pos.x + x / d * max; v.z = this.pos.z + z / d * max; } }
  choose(d, al, tail, tg) {
    const c = [], add = (k, w) => { if (w > 0) c.push([k, k === this.prev ? w * 0.25 : w]); }, high = tg.pos.y > 9, P2 = this.phase >= 2;
    if (al) { add('slam', d < 36 ? 4 : 0); add('sweep', d < 32 && !high ? 3 : 0); } if (tail) { add('shell', d > 20 ? 3 : 1); if (P2) add('beam', 3); } if (P2) { add('tide', d > 18 ? 3.4 : 1.2); add('charge', d > 30 ? 3 : 0.6); } if (this.phase === 3) add('pulse', 3.6); if (!c.length || (!al && !tail && !P2)) add('charge', 2);
    let r = Math.random() * c.reduce((a, q) => a + q[1], 0), k = c[0][0]; for (const q of c) { r -= q[1]; if (r <= 0) { k = q[0]; break; } } this.prev = k;
    const pick = () => { const L = this.pools.armL.alive, R = this.pools.armR.alive; if (L && R) { this.toLocal(tg.pos, _a); return _a.x < 0 ? 'L' : 'R'; } return L ? 'L' : 'R'; };
    if (k === 'slam') this.slam(pick(), this.phase - 1 + (Math.random() < 0.4 ? 1 : 0)); else if (k === 'sweep') { this.go('sweep', { k: pick() }); sfx('warn', d); this.arcWarn(); } else if (k === 'shell') this.go('shell', { n: 3 }); else if (k === 'beam') this.go('beam', {}); else if (k === 'tide') this.tide(this.phase === 3 || Math.random() < 0.5 ? 2 : 1); else if (k === 'charge') { this.go('charge', { d: new V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)) }); sfx('warn', d); } else this.go('pulse');
    if (G.scorp) G.scorp.log.moves[k] = (G.scorp.log.moves[k] || 0) + 1;
  }
  slam(k, n) { const tg = this.tg(), at = new V3(tg.pos.x, 0, tg.pos.z); this.reach(at, 25); this.go('slam', { k, n, at }); G.fx.warn(at.clone().setY(SEA_Y + 0.13), C.slam.r, C.slam.wind + 0.13); this.o.w = G.fx.warns.find((w) => w.g.visible && w.t === 0); sfx('warn', tg.pos.distanceTo(this.pos)); }
  slamHit(at) {
    const fx = G.fx, P = G.player, d = Math.hypot(P.pos.x - at.x, P.pos.z - at.z); splash(at.x, at.z, 2.4); fx.slam(at.clone().setY(groundAt(at.x, at.z, 6)), { r: 7, color: 0xff7a30 }); seaRing(at.x, at.z, 17, 1.5, 1.7, 3); sfx('bigboom', d * 0.5); fx.trauma = Math.min(1, fx.trauma + 0.45 * Math.max(0, 1 - d / 80));
    if (P.alive && d < C.slam.r && P.pos.y < 6) this.hurt(C.slam.dmg, 'scorp-slam', at, 20, 9);
  }
  arcWarn() { const n = 5; for (let i = 0; i < n; i++) { const a = -1 + i * 0.5; G.fx.warn(this.local(_a.set(Math.sin(a) * 19, SEA_Y + 0.13, -Math.cos(a) * 19), new V3()), 6.5, C.sweep.wind + 0.15 + 0.08 * i); } }
  sweepHit(an, s, v) {
    const P = G.player, fx = G.fx; this.local(_a.set(Math.sin(an) * 21, SEA_Y, -Math.cos(an) * 21), _b); if (v < 1) { fx.foamAt(_b.x, SEA_Y, _b.z, 2, 7, 2.4); splash(_b.x, _b.z, 0.9); if (!this.fired) { this.fired = 1; sfx('whip', 6); sfx('flyby', 12); } }
    if (this.fired > 1 || v >= 1 || !P.alive) return; this.toLocal(P.pos, _c); const d = Math.hypot(_c.x, _c.z), pa = Math.atan2(_c.x, -_c.z); if (d > 7 && d < C.sweep.r && P.pos.y < C.sweep.y && Math.abs(angDiff(pa, an)) < 0.34) { this.fired = 2; this.hurt(C.sweep.dmg, 'scorp-sweep', this.pos, 16, 9); P.vel.addScaledVector(_d.set(-s * Math.cos(this.yaw), 0, s * Math.sin(this.yaw)), 14); fx.explosion(P.center(_e), 0.9); }
  }
  burst(k) { for (let i = 0; i < C.gun.n; i++) G.queue.push({ label: 'scorp-gun', t: i * 0.085, fn: () => { if (!this.alive || !this.pools['arm' + k].alive || this.st !== 'move') return; const m = this.mz(k), f = this.tg(), d = f.center(new V3()).addScaledVector(f.vel, m.distanceTo(f.pos) / C.gun.v * 0.7).sub(m).normalize(); d.x += rand(-0.03, 0.03); d.y += rand(-0.02, 0.02); d.z += rand(-0.03, 0.03); G.curShooter = this; spawnShot({ p: m, v: d.clone().multiplyScalar(C.gun.v), dmg: C.gun.dmg, team: 'E', kind: 'ebullet', color: 0xff8a40, w: 0.34, len: 6, label: 'scorp-gun' }); G.curShooter = null; G.fx.muzzle(m, d, 0xff9040, 1.6); sfx('eshot', m.distanceTo(G.player.pos)); } }); }
  beam(dt, tg, tc) {
    const fx = G.fx, T = this.tl, o = this.o, B = C.beam; T.baseT = 0.85; T.curlT = 0.4; T.aimT = 1; if (!o.A) { const dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1, s = Math.random() < 0.5 ? 1 : -1; o.s = s; o.n = new V3(-dz / l * s, 0, dx / l * s); o.A = new V3().copy(tg.pos).addScaledVector(o.n, -26).setY(0.8); o.B = new V3().copy(tg.pos).addScaledVector(o.n, 26).setY(0.8); sfx('charge', 10); }
    const m = this.mz('T', _a), W = B.wind; if (this.t < W) { T.at.copy(o.A); fx.charge(m, 2.4, 0xff4a20, this.t / W); if (T.aim > 0.8) fx.beam('scorp-aim', m, o.A, { w: 0.08 + 0.1 * (this.t / W), color: 0xff3018, core: 0xffb090, flare: false }); return; }
    const u = (this.t - W) / B.t; if (u >= 1) { this.rest(1.1); return; } if (!this.fired) { this.fired = 1; sfx('orbital', 6); o.tk = 0; }
    const at = _b.lerpVectors(o.A, o.B, u); T.at.copy(at); _c.subVectors(at, m); const L = _c.length(); _c.divideScalar(L); const h = raySolids(m, _c, L + 30), e = _d.copy(m).addScaledVector(_c, Math.min(h.t, L + 30)); fx.beam('scorp-beam', m, e, { w: 1.5, color: 0xff4a18, core: 0xfff0d0, pulse: 0.6, flare: 1 }); fx.trauma = Math.max(fx.trauma, 0.3); if (fx.vlSrc.length < 230) fx.vlSrc.push(e.x, e.y + 2, e.z, 34, 0xff6020, 2.2);
    if (Math.random() < 0.9) { fx.emit('smoke', { x: e.x + rand(-1, 1), y: SEA_Y + 0.6, z: e.z + rand(-1, 1), vx: rand(-3, 3), vy: rand(9, 16), vz: rand(-3, 3), life: 1.5, s0: 1.8, s1: 7, c0: 0xffffff, c1: 0xb8c8d8, a0: 0.5, grav: 4 }); fx.foamAt(e.x, SEA_Y, e.z, 1.5, 5, 2.6); }
    o.tk -= dt; const P = G.player; if (P.alive && o.tk <= 0) { const pc = P.center(_e), t = clamp(_f.subVectors(pc, m).dot(_c), 0, Math.min(h.t, L + 30)); _f.copy(m).addScaledVector(_c, t); if (_f.distanceTo(pc) < 2.9) { o.tk = B.tick; this.hurt(B.dmg, 'scorp-beam', this.pos); } }
  }
  tide(n) { this.go('tide', { n }); sfx('siren', 12); if (!this.said.tide && G.scorp) { this.said.tide = 1; G.scorp.api.hint(T_('浪墙来了 · 跳起悬停越过去，或者站上栈桥'), 3.2); } }
  throwWave(off) { const S = G.scorp; if (!S) return; const tg = this.tg(), a = Math.atan2(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z) + off; S.walls.push(makeWall(this.pos.x + Math.sin(a) * 15, this.pos.z + Math.cos(a) * 15, a)); splash(this.pos.x + Math.sin(a) * 17, this.pos.z + Math.cos(a) * 17, 3); seaRing(this.pos.x, this.pos.z, 15, 1.3, 2, 8); }
  chargeRun(dt, tg, dist, dy) {
    const o = this.o, Q = C.charge, fx = G.fx, P = G.player; for (const a of [this.arm.L, this.arm.R]) { a.goal.set(a.s * 8, 7, -19); a.openT = 0.65; a.k = 6; } this.hT = 6.6; this.leanT = -0.3; this.tl.aimT = 0; this.tl.baseT = 0.25; this.tl.curlT = 0.42;
    if (this.t < Q.wind) { this.yaw += clamp(dy, -1.6 * dt, 1.6 * dt); this.vel.multiplyScalar(1 - damp(5, dt)); this.vel.addScaledVector(_a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 9 * dt); o.d.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); if (this.t > this.fired * 0.28) { this.fired++; for (let i = 1; i < 5; i++) fx.warn(_a.copy(this.pos).addScaledVector(o.d, 11 + i * 11).setY(SEA_Y + 0.13), 6, 0.34); } o.hit = false; if (Math.random() < 0.6) splash(this.pos.x + rand(-8, 8), this.pos.z + rand(-8, 8), 0.7); return; }
    const u = this.t - Q.wind; if (!o.go) { o.go = 1; sfx('roar', 6); o.T = clamp((dist + 24) / Q.v, 0.8, 2); } const v = Q.v * sstep(0, 0.25, u) * (1 - sstep(o.T - 0.3, o.T + 0.2, u)); this.vel.copy(o.d).multiplyScalar(v);
    const fr = _a.copy(this.pos).addScaledVector(o.d, 13); if (Math.random() < 0.9) { const s = rand(-1, 1); splash(fr.x + o.d.z * s * 12, fr.z - o.d.x * s * 12, 1.2); fx.foamAt(fr.x + o.d.z * s * 9, SEA_Y, fr.z - o.d.x * s * 9, 3, 10, 3); } fx.trauma = Math.max(fx.trauma, 0.35 * Math.max(0, 1 - dist / 60));
    if (!o.hit && P.alive && v > 12) { this.toLocal(P.pos, _b); if (Math.abs(_b.x) < Q.r && _b.z < 6 && _b.z > -20 && P.pos.y < 9) { o.hit = true; this.hurt(Q.dmg, 'scorp-charge', this.pos, 26, 12); fx.explosion(P.center(_c), 1); } }
    if (u > o.T + 0.2 || Math.max(Math.abs(this.pos.x), Math.abs(this.pos.z)) > C.lim - 1) { seaRing(fr.x, fr.z, 19, 1.4, 2, 6); this.rest(1.4); }
  }
  bodyPush(P) {   // you cannot stand inside the hull
    if (!P || !P.alive) return; const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz), y = P.pos.y - (this.h - 6); if (d < 5.6 && y > -1 && y < 18) { const l = d || 1; P.pos.x += dx / l * (5.6 - d) * 0.5; P.pos.z += dz / l * (5.6 - d) * 0.5; }
  }
  effects(dt, tail, al) {
    const fx = G.fx, n = this.n, V = fx.vlSrc, hot = this.phase === 3 ? 1 : this.phase === 2 ? 0.35 : 0, pl = 0.5 + 0.5 * Math.sin(G.time * (this.phase === 3 ? 8 : 3)), fl = this.flash > 0 ? 0.6 : 0; if (this.mats.SGlow) this.mats.SGlow.emissiveIntensity = this.glow0.SGlow * (0.28 + hot * 0.35 + 0.18 * pl * (1 + hot) + fl + (this.vuln > 0 ? -0.18 : 0)); if (this.mats.SCore) this.mats.SCore.emissiveIntensity = this.glow0.SCore * (this.phase === 3 ? 0.55 + 0.35 * pl + (this.ventT > 0 ? 0.35 : 0) + fl * 1.5 : 0.4); if (this.mats.SEye) this.mats.SEye.emissiveIntensity = this.glow0.SEye * (0.5 + 0.3 * hot);
    if (V && V.length < 225) { n.SC_Torso.getWorldPosition(_a); V.push(_a.x - Math.sin(this.yaw) * 8, _a.y + 5, _a.z - Math.cos(this.yaw) * 8, 26 + 18 * hot, 0xff5a24, 0.5 + 1.5 * hot); }
    if (this.drip > 0) { this.drip -= dt * 0.16; for (let i = 0; i < 3; i++) { const q = this.parts[Math.floor(Math.random() * this.parts.length)]; if (q.pool.alive) fx.emit('smoke', { x: q.c.x + rand(-2, 2), y: q.c.y - 1, z: q.c.z + rand(-2, 2), vy: -4, grav: 20, life: 0.9, s0: 0.35, s1: 0.2, c0: 0xdcecff, a0: 0.6 * Math.max(0, this.drip) }); } }
    for (const [k, nd] of [['armL', 'SC_Torso'], ['armR', 'SC_Torso'], ['tail', 'SC_Tail0']]) if (!this.pools[k].alive && Math.random() < 0.3) { _a.set(k === 'armL' ? -5.8 : k === 'armR' ? 5.8 : 0, k === 'tail' ? 0 : 7.6, k === 'tail' ? -4.4 : 0.2).applyMatrix4(n[nd].matrixWorld); fx.sparks(_a, null, 5, 0xffc060, 12, 1, 0.5, 0.25); fx.emit('smoke', { x: _a.x, y: _a.y, z: _a.z, vy: 4, life: 1.8, s0: 1, s1: 4, c0: 0x2a2624, a0: 0.55 }); }
    if (hot && Math.random() < 0.25 * (1 + hot)) { const s = Math.random() < 0.5 ? -1 : 1; _a.set(s * 2, 10.5, 4.7).applyMatrix4(n.SC_Torso.matrixWorld); fx.emit('add', { x: _a.x, y: _a.y, z: _a.z, vy: rand(6, 11), life: 0.5, s0: 1.5, s1: 0.3, c0: 0xffa040, c1: 0xff3008, a0: 0.8 }); fx.emit('smoke', { x: _a.x, y: _a.y + 1, z: _a.z, vy: 7, life: 2, s0: 1.2, s1: 5, c0: 0x2c2826, a0: 0.5 }); }
    for (const f of this.feet) if (f.t >= 1 && Math.random() < 0.05) fx.foamAt(f.p.x, SEA_Y, f.p.z, 1, 3, 1.6, true);
  }

  // ---- the meltdown (seen by scorpCamera): it buckles, burns through its remaining limbs, goes quiet, and blows
  deathScene(dt) {
    const t = this.t, fx = G.fx, n = this.n, L = this.arm.L, R = this.arm.R, S = G.scorp, B1 = 2.6, B2 = 5.0; this.vel.multiplyScalar(1 - damp(3, dt)); this.pos.addScaledVector(_a.copy(this.vel).setY(0), dt);
    if (this.blown) { const k = 1 - (t - B2) / 3.4; if (k > 0) { for (let i = 0; i < 3; i++) fx.emit('add', { x: this.pos.x + rand(-5, 5), y: rand(1, 5), z: this.pos.z + rand(-5, 5), vx: rand(-2, 2), vy: rand(10, 19) * (0.4 + 0.6 * k), vz: rand(-2, 2), life: rand(0.6, 1.2), s0: rand(4, 8) * (0.5 + 0.5 * k), s1: 1.5, c0: 0xffa040, c1: 0xa01c04, a0: 0.55 }); fx.emit('smoke', { x: this.pos.x + rand(-4, 4), y: rand(8, 14), z: this.pos.z + rand(-4, 4), vx: rand(-2, 3), vy: rand(9, 15), vz: rand(-2, 2), life: rand(2, 3), s0: 5, s1: 15, c0: 0x8a5a40, c1: 0x5a5654, a0: 0.6, drag: 0.4 }); if (fx.vlSrc.length < 230) fx.vlSrc.push(this.pos.x, 6, this.pos.z, 60, 0xff7a30, 3 * k); } if (t > C.die) this.remove(); return; }
    const k = sstep(0.2, B1, t); this.hT = 9 - 5.6 * k + (t < B1 ? Math.sin(t * 13) * 0.35 : 0); this.leanT = t < 1.2 ? 0.45 : -0.32; this.twist = Math.sin(t * 5) * 0.2 * (1 - k); this.roll = Math.sin(t * 4.1) * 0.07; this.headP = 0.4 * Math.sin(t * 3); for (const a of [L, R]) { a.world = null; a.k = 3; a.goal.set(a.s * (13 + 3 * Math.sin(t * 6)), t < 1.2 ? 24 : 1.5, -12); a.openT = 0.4 + 0.4 * Math.sin(t * 9 + a.s); } const T = this.tl; T.aimT = 0; T.baseT = 0.9 - 0.9 * k; T.curlT = 0.45 + 0.1 * Math.sin(t * 7);
    this.pose(dt); const c = n.SC_Core.getWorldPosition(new V3()), quiet = t > B2 - 0.55, e = sstep(1, B2 - 0.4, t);
    if (this.mats.SCore) this.mats.SCore.emissiveIntensity = this.glow0.SCore * (quiet ? 0.1 : 0.6 + 0.7 * e); if (this.mats.SGlow) this.mats.SGlow.emissiveIntensity = this.glow0.SGlow * (quiet ? 0.02 : 0.3 + Math.random() * 0.6 + 0.8 * e); if (!quiet && fx.vlSrc.length < 230) fx.vlSrc.push(c.x, c.y + 1, c.z, 40 + 20 * e, 0xff6a24, 1.2 + 2 * e);
    this.boomT = (this.boomT || 0) - dt; if (!quiet && this.boomT <= 0) { this.boomT = rand(0.12, 0.3) * (1.4 - e * 0.7); const q = this.parts[Math.floor(Math.random() * this.parts.length)], p = q.pool.key === 'tail' && !this.pools.tail.alive ? c.clone() : q.c.clone(); p.x += rand(-3, 3); p.y += rand(-2, 3); p.z += rand(-3, 3); fx.explosion(p, rand(0.7, 1.5)); if (Math.random() < 0.6) sfx('boom', 18); }
    for (const [key, at] of [['tail', 2.1], ['armL', 3.0], ['armR', 3.7]]) if (t > at && this.pools[key].alive) { this.pools[key].alive = false; this.loose(key); }
    if (!quiet && t > 1.4) { fx.charge(c, 3 + 1.5 * e, 0xff6a20, e * 0.7); for (let i = 0; i < 5; i++) { const a = i * 1.257 + t * 0.7, u = 0.35 * Math.sin(i * 2.4 + t * 1.6); if (e > 0.25 + i * 0.13) fx.beam('scorp-ray' + i, c, _b.set(c.x + Math.cos(a) * 42, c.y + 42 * (u + 0.35), c.z + Math.sin(a) * 42), { w: 0.25 + 0.4 * e, color: 0xff6a20, core: 0xffc890, flare: false }); } }
    if (Math.random() < 0.6) fx.emit('smoke', { x: this.pos.x + rand(-12, 12), y: SEA_Y + 0.5, z: this.pos.z + rand(-12, 12), vy: rand(4, 9), life: 2, s0: 2, s1: 8, c0: 0xe8f0f8, a0: 0.28 }); fx.trauma = Math.max(fx.trauma, quiet ? 0 : 0.18 + 0.3 * e);
    if (quiet && !this.hush) { this.hush = true; sfx('charge', 0); fx.shock(c, 30); } if (t >= B2) this.detonate(c, S);
  }
  loose(key) { const node = key === 'tail' ? this.n.SC_Tail1 : this.n[key === 'armL' ? 'SC_ArmL' : 'SC_ArmR'], S = G.scorp, c = node.getWorldPosition(new V3()), g = new THREE.Group(); G.scene.add(g); g.position.copy(c); node.getWorldQuaternion(g.quaternion); node.parent.remove(node); node.position.set(0, 0, 0); node.quaternion.identity(); g.add(node); g.traverse((o) => { if (o.isMesh && this.mats[o.material.name]) o.material = DEAD; }); if (S) S.junk.push({ g, v: new V3(c.x - this.pos.x, 0, c.z - this.pos.z).normalize().multiplyScalar(8).setY(8), w: new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), len: key === 'tail' ? 30 : 23, t: 0, rest: 0, y: key === 'tail' ? 0.9 : 1.6 }); G.fx.explosion(c, 2.2); sfx('bigboom', 14); }
  detonate(c, S) {
    const fx = G.fx, p = this.pos; this.blown = true; if (S) S.blast = 0; fx.flash(c, 0xfff0d0, 400, 260, 1.1); fx.explosion(c, 6, 0xff7a28); fx.explosion(c.clone().add(_a.set(5, 3, 2)), 3.6); fx.explosion(c.clone().add(_a.set(-5, -2, -3)), 3.6); fx.trauma = 1; fx.kickBlur(1); fx.kickAb(1); fx.shock(c, 120, { life: 0.9, s: 0.6 }); for (const s of ['bigboom', 'artillery', 'thunder']) sfx(s, 0);
    for (let i = 0; i < 3; i++) fx.later(i * 0.12, () => { fx.ring(_b.set(p.x, SEA_Y + 0.5, p.z).clone(), null, 4, 95 + i * 25, 1.4, 0xff8a40); }); seaRing(p.x, p.z, 42, 3.2, 3.6, 6); seaRing(p.x, p.z, 27, 2.4, 4, 4); fx.groundBurst(new V3(p.x, 0, p.z), 5, 'water', { wy: SEA_Y }); fx.gburst(c, 260, { dir: { x: 0, y: 0.8, z: 0 }, spread: 1.2, speed: 46, up: 12, life: 3.4, size: 0.34, c0: 0xffe0a0, c1: 0xb02a06, grav: 13, drag: 0.4 });
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), r = rand(0, 7); fx.emit('smoke', { delay: rand(0.1, 0.8), x: p.x + Math.cos(a) * r, y: rand(3, 14), z: p.z + Math.sin(a) * r, vx: Math.cos(a) * 4, vy: rand(9, 20), vz: Math.sin(a) * 4, life: rand(3, 4.6), s0: 7, s1: 20, c0: 0x7a5a48, c1: 0x6a625c, a0: 0.6, drag: 0.6 }); }
    for (let i = 0; i < 7; i++) fx.later(0.3 + i * 0.27, () => fx.explosion(new V3(p.x + rand(-16, 16), rand(1, 9), p.z + rand(-16, 16)), rand(1, 2.2)));
    // two pairs of legs stay standing in the water, burnt out; the rest flies apart
    for (const i of [0, 3, 5]) { const nd = this.n['SC_Shin' + i], g = new THREE.Group(); G.scene.add(g); nd.getWorldPosition(g.position); nd.getWorldQuaternion(g.quaternion); nd.parent.remove(nd); nd.position.set(0, 0, 0); nd.quaternion.identity(); g.add(nd); g.traverse((o) => { if (o.isMesh) o.material = /Armor|Haz/.test(o.material.name) ? BURNT : DEAD; }); if (S) S.junk.push({ g, stay: true, t: 0 }); }
    fx.breakup(this.obj, { n: 46, power: 2.6, chain: 5, gy: 0, life: 7 }); this.obj.visible = false; if (S) S.api.banner(T_('反应堆熔毁'), T_('赤蝎沉没'), false);
  }
}
const RAY = new THREE.Raycaster(), _slam = new V3(), CUT_G = new THREE.PlaneGeometry(1, 1);
const DEAD = new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.8, metalness: 0.4 }), BURNT = new THREE.MeshStandardMaterial({ color: 0x2c1512, roughness: 0.75, metalness: 0.45 });
const CUT_M = () => ({ uniforms: { uK: { value: 1 }, uS: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vU; uniform float uK, uS; float h(float x){ return fract(sin(x * 91.7 + uS) * 437.5); } float n(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
    void main(){ float w = (1.0 - vU.x * vU.x) * (0.16 + 0.16 * n(vU.x * 7.0)), y = abs(vU.y + 0.12 * sin(vU.x * 2.0) + (n(vU.x * 11.0) - 0.5) * 0.12), a = smoothstep(w, w * 0.45, y), g = smoothstep(w * 3.4, 0.0, y) * (1.0 - vU.x * vU.x);
      vec3 c = mix(vec3(0.02), mix(vec3(0.9, 0.1, 0.01), vec3(2.6, 1.2, 0.35), smoothstep(0.4, 1.0, uK * (0.7 + 0.5 * n(vU.x * 19.0)))), smoothstep(0.05, 0.3, uK)); gl_FragColor = vec4(mix(vec3(0.9, 0.16, 0.02) * uK, c, a), max(a, g * 0.42 * uK)); }` });

// ------------------------------------------------------------------ splashes and wave walls
function splash(x, z, s) {
  const fx = G.fx, y = SEA_Y; if (groundAt(x, z, 6) > 1.5) { fx.dust(_b.set(x, groundAt(x, z, 6), z), 4, 2, 6); return; } fx.foamAt(x, y, z, 1.2 * s, 5 * s + 1.5, 2.2, true); fx.foamAt(x, y, z, 0.8 * s, 3.5 * s + 1, 3.2); const n = Math.round(4 + 7 * s);
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(1, 5) * Math.sqrt(s); fx.emit('smoke', { x: x + Math.cos(a) * s, y: y + 0.2, z: z + Math.sin(a) * s, vx: Math.cos(a) * v, vy: rand(5, 13) * Math.sqrt(s), vz: Math.sin(a) * v, grav: 19, drag: 0.6, life: rand(0.7, 1.3), s0: 0.6 + 0.7 * s, s1: 1.2 + 1.8 * s, c0: 0xdfeaf6, c1: 0x9fb4c8, a0: 0.55, a1: 0 }); }
}
let WALL = null;
function wallGeo() {   // unit profile: rolls towards +Z, crest at y = 1
  const P = [[-3.4, 0], [-2.5, 0.12], [-1.7, 0.38], [-1.0, 0.7], [-0.4, 0.93], [0.15, 1.0], [0.55, 0.96], [0.72, 0.84], [0.5, 0.74], [0.24, 0.6], [0.14, 0.42], [0.26, 0.22], [0.6, 0.06], [1.1, 0]], N = 72, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j < P.length; j++) { pos.push(i / N * 2 - 1, P[j][1], P[j][0]); uv.push(i / N, j / (P.length - 1)); } const K = P.length; for (let i = 0; i < N; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j; idx.push(a, a + 1, a + K, a + K, a + 1, a + K + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function makeWall(x, z, a) {
  WALL = WALL || { g: wallGeo(), v: `uniform float uA, uW, uT; varying vec2 vU; varying vec3 vN, vV, vW; void main(){ vec3 p = position; float e = pow(max(0.0, 1.0 - pow(abs(p.x), 4.0)), 0.7), h = (4.4 + 0.7 * sin(p.x * 9.0 + uT * 2.0) + 0.4 * sin(p.x * 23.0 - uT * 3.0)) * uA * e; vU = uv; p = vec3(p.x * uW, p.y * h, p.z * (2.2 + 0.9 * uA) - p.x * p.x * 9.0); vN = normalize(normalMatrix * normal); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vec4 q = viewMatrix * w; vV = q.xyz; gl_Position = projectionMatrix * q; }`,
    f: `${SKY_GL} ${VL_PARS} ${LAMP_GL} uniform float uA, uT; varying vec2 vU; varying vec3 vN, vV, vW; void main(){ vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); vec3 V = normalize(-vV); float F = 0.05 + 0.95 * pow(1.0 - abs(dot(N, V)), 3.0); vec2 q = vec2(vU.x * 60.0, vU.y * 9.0); float s = sn(q + vec2(0.0, uT * 5.0)) * 0.55 + sn(q * 2.3 + vec2(3.0, uT * 8.0)) * 0.45, st = sn(vec2(vU.x * 150.0, vU.y * 5.0 + uT * 6.0));
      float crest = smoothstep(0.2, 0.4, vU.y) * (1.0 - smoothstep(0.52, 0.86, vU.y)), foam = clamp(crest * (0.35 + 0.95 * s) + smoothstep(0.62, 0.95, st) * 0.55 * smoothstep(0.35, 0.6, vU.y) + smoothstep(0.86, 1.0, vU.y) * (0.4 + 0.6 * s), 0.0, 1.0);
      vec3 c = mix(vec3(0.004, 0.035, 0.05) + vec3(0.02, 0.17, 0.19) * crest * (0.5 + 0.5 * s), uHor * 1.4, F * 0.6); c += lamps(vV, N, 20.0); c = mix(c, vec3(0.34, 0.42, 0.5) + lamps(vV, N, 2.0) * 0.5, foam * 0.9); gl_FragColor = vec4(c, clamp(uA * 1.4, 0.0, 1.0) * (0.9 + 0.1 * foam) * smoothstep(0.0, 0.06, vU.y)); }` };
  const u = { ...SU, uA: { value: 0 }, uW: { value: C.wave.w / 2 } }, o = new THREE.Mesh(WALL.g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: WALL.v, fragmentShader: WALL.f, transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false })); o.frustumCulled = false; o.renderOrder = 2; o.position.set(x, SEA_Y - 0.3, z); o.rotation.y = a; G.scene.add(o); sfx('flyby', 20);
  return { o, u, d: new V3(Math.sin(a), 0, Math.cos(a)), t: 0, hit: false, miss: false };
}
function tickWalls(dt) {
  const S = G.scorp, P = G.player, fx = G.fx;
  for (let i = S.walls.length - 1; i >= 0; i--) {
    const w = S.walls[i]; w.t += dt; w.o.position.addScaledVector(w.d, C.wave.v * dt); const p = w.o.position, off = Math.max(Math.abs(p.x), Math.abs(p.z)); w.k = Math.min(sstep(0, 0.45, w.t), 1 - sstep(135, 175, off), w.t > 90 ? 0 : 1); w.u.uA.value = w.k; if (w.t > 0.6 && w.k <= 0.01) { G.scene.remove(w.o); w.o.material.dispose(); S.walls.splice(i, 1); continue; }
    for (let k = 0; k < 4; k++) { const s = rand(-0.9, 0.9), hw = C.wave.w / 2, bx = p.x + w.d.z * s * hw - w.d.x * s * s * 9, bz = p.z - w.d.x * s * hw - w.d.z * s * s * 9; fx.emit('smoke', { x: bx, y: 4.6 * w.k, z: bz, vx: w.d.x * 20 + rand(-2, 2), vy: rand(1, 6), vz: w.d.z * 20 + rand(-2, 2), grav: 14, life: rand(0.5, 1), s0: 0.9, s1: 2.6, c0: 0xe4eefa, c1: 0xa8bccf, a0: 0.45 * w.k }); if (k === 0) fx.foamAt(bx, SEA_Y, bz, 3, 8, 3.2); }
    if (w.hit || !P.alive || w.k < 0.4) continue; const dx = P.pos.x - p.x, dz = P.pos.z - p.z, al = dx * w.d.x + dz * w.d.z, ac = Math.abs(dx * w.d.z - dz * w.d.x); w.al = al; w.ac = ac; if (ac > C.wave.w / 2 - 3) continue; const bow = al + ac * ac / (C.wave.w * C.wave.w / 4) * 9;
    if (bow > -2.6 && bow < 2.6 && P.pos.y < C.wave.h) { w.hit = true; if (S.boss) S.boss.hurt(C.wave.dmg, 'scorp-wave', p.clone().addScaledVector(w.d, -8), 24, 9); fx.lensSplat(P.pos, 2, 'water'); splash(P.pos.x, P.pos.z, 1.8); sfx('land', 0); } else if (bow < -3 && !w.miss) { w.miss = true; S.log.jumped++; }
  }
  for (let i = S.rings.length - 1; i >= 0; i--) { const r = S.rings[i]; r.t += dt; r.r += C.pulse.v * dt; if (r.t > 2.2) { S.rings.splice(i, 1); continue; } const d = Math.hypot(P.pos.x - r.x, P.pos.z - r.z); r.gap = d - r.r; if (!r.hit && P.alive && Math.abs(r.gap) < 1.6 && P.pos.y < C.pulse.y && S.boss && S.boss.alive) { r.hit = true; S.boss.hurt(C.pulse.dmg, 'scorp-pulse', r, 12, 6); } }
  for (const j of S.junk) {   // broken limbs: tumble, hit the water, settle half sunk
    j.t += dt; if (j.stay || j.rest > 5) { if (Math.random() < 0.06) fx.emit('smoke', { x: j.g.position.x, y: j.g.position.y + 1, z: j.g.position.z, vy: 3, life: 2.4, s0: 1, s1: 5, c0: 0x2a2624, a0: 0.4 }); continue; }
    const p = j.g.position; if (!j.wet) { j.v.y -= 24 * dt; p.addScaledVector(j.v, dt); const w = j.w.length(); j.g.quaternion.premultiply(_q.setFromAxisAngle(_a.copy(j.w).normalize(), w * dt)); }
    _b.set(0, 0, -1).applyQuaternion(j.g.quaternion); const low = Math.min(p.y, p.y + _b.y * j.len * 0.8); if (!j.wet && low < 1) { j.wet = true; splash(p.x + _b.x * j.len * 0.4, p.z + _b.z * j.len * 0.4, 3.2); seaRing(p.x, p.z, 18, 1.6, 2, 4); sfx('bigboom', P.pos.distanceTo(p)); fx.trauma = Math.min(1, fx.trauma + 0.3); }
    if (j.wet) { j.rest += dt; const k = damp(5, dt); _c.copy(_b).setY(0.04).normalize(); j.g.quaternion.premultiply(_q.identity().slerp(_q2.setFromUnitVectors(_b, _c), k)); p.y += (j.y - p.y) * k; p.x += j.v.x * dt * Math.max(0, 1 - j.rest); p.z += j.v.z * dt * Math.max(0, 1 - j.rest); }
  }
}

// ------------------------------------------------------------------ mission glue (main.js)
export function startScorp(api) { G.scorp = { api, boss: null, walls: [], rings: [], junk: [], cineT: -1, blast: -1, log: { phase: 0, lost: [], moves: {}, hits: {}, jumped: 0, dead: false } }; for (const R of RINGS) R.t = R.life = 0; }
export function clearScorp() { const S = G.scorp; if (!S) return; for (const w of S.walls) { G.scene.remove(w.o); w.o.material.dispose(); } for (const j of S.junk) G.scene.remove(j.g); if (S.boss) for (const m of S.boss.cuts) m.o.material.dispose(); if (S.cineT >= 0) S.api.bars(false); G.scorp = null; }
export function scorpTick(dt) { if (G.scorp) tickWalls(dt); }
export function scorpStatus() {
  const S = G.scorp, b = S && S.boss; if (!b || !b.alive) return ''; if (b.phase === 3) return b.ventT > 0 ? T_('核心过热 · 快切！') : T_('攻击胸口核心'); const f = (k) => (b.pools[k].alive ? Math.ceil(b.pools[k].hp / b.pools[k].maxHp * 100) + '%' : T_('已断')); return T_`左钳 ${f('armL')} · 右钳 ${f('armR')} · 尾炮 ${f('tail')}`;
}
// the kill camera: low and close while it buckles, then pulls out for the blast. Returns true while it owns the view.
export function scorpCamera(camera) {
  const S = G.scorp, b = S && S.boss; if (!b || !b.dying || S.cineT < 0) return false; const t = b.t; if (t > C.die - 1.1 || !G.player.alive) { if (!S.off) { S.off = true; S.api.bars(false); } return false; }
  if (S.cam0 === undefined) { S.cam0 = Math.atan2(camera.position.x - b.pos.x, camera.position.z - b.pos.z); S.api.bars(true); S.from = camera.position.clone(); }
  const pull = sstep(4.2, 5.4, t), a = S.cam0 + 0.55 - t * 0.13, R = 33 - 7 * sstep(0.4, 3.6, t) + 48 * pull, y = 6 + 3 * sstep(0, 3, t) + 13 * pull, w = sstep(0, 0.6, t); _a.set(b.pos.x + Math.sin(a) * R, y, b.pos.z + Math.cos(a) * R); camera.position.lerpVectors(S.from, _a, w);
  const tr = G.fx.trauma * G.fx.trauma * 1.1; camera.position.x += rand(-0.5, 0.5) * tr; camera.position.y = Math.max(1.8, camera.position.y + rand(-0.5, 0.5) * tr); camera.lookAt(b.pos.x, 13 - 3 * sstep(0, 3, t) + 3 * pull, b.pos.z); const fov = 58 + 6 * pull; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); } return true;
}
// autopilot: jump wave walls and rings, leave marked ground, close in on a venting core
export function scorpAuto(A, cam) {
  const S = G.scorp, b = S.boss, p = G.player; if (!b || !b.alive) return A; const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), dir = (x, z) => { const l = Math.hypot(x, z) || 1; x /= l; z /= l; A.f = -(x * s + z * c); A.s = x * c - z * s; A.boost = true; };
  if (b.react === undefined || b.reactSt !== b.st + b.fired) { b.reactSt = b.st + b.fired; b.react = Math.random() < 0.7; }
  if (b.react) {
    const o = b.o || {}; if (b.st === 'slam' && o.at && !b.fired && b.t > 0.35) { const dx = p.pos.x - o.at.x, dz = p.pos.z - o.at.z; if (Math.hypot(dx, dz) < C.slam.r + 3) dir(dx || 1, dz); }
    else if (b.st === 'sweep' && b.t > 0.3) dir(p.pos.x - b.pos.x, p.pos.z - b.pos.z); else if (b.st === 'charge' && o.d) { const sd = (p.pos.x - b.pos.x) * o.d.z - (p.pos.z - b.pos.z) * o.d.x >= 0 ? 1 : -1; dir(o.d.z * sd, -o.d.x * sd); if (b.t > C.charge.wind - 0.1 && p.en > 40 && Math.random() < 0.1) A.qboost = true; }
    else if (b.st === 'beam' && o.n && b.t > C.beam.wind * 0.6) { dir(p.pos.x - b.pos.x, p.pos.z - b.pos.z); A.jump = p.grounded; A.hover = p.en > 15; }
  }
  for (const w of S.walls) { if (w.dodge === undefined) w.dodge = Math.random() < 0.75; if (w.dodge && !w.hit && w.al !== undefined && w.ac < 36 && w.al > -5 && w.al < 17) { A.jump = p.grounded; A.hover = true; } }
  for (const r of S.rings) { if (r.dodge === undefined) r.dodge = Math.random() < 0.75; if (r.dodge && r.gap > -3 && r.gap < 13) { A.jump = p.grounded; A.hover = true; } }
  if (b.ventT > 0.6) { const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z); if (d > 16) dir(b.pos.x - p.pos.x, b.pos.z - p.pos.z); }
  return A;
}
export const SCORP_OK = () => !!KIT.Z_Scorp;
