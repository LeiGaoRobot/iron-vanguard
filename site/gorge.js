// Rain gorge (mission `gorge`): a 2.3 km industrial canyon flown at speed, a three-step blade combo with a melee side
// camera, and enemies that are cut in two along the blade plane. Everything here runs only while G.gorge is set.
// Models come from assets/gorge.glb (build_gorge.py). README "Rain gorge" has the numbers and the hooks used elsewhere.
import { T_ } from './i18n.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GORGE, addSolid, solids, collideCyl, groundAt, clearLine, raySolids } from './world.js';
import { KIT, cloneKit, nodes, recolor, VLIGHT, VL_PARS, VL_FRAG } from './kit.js';
import { FLY, PALETTES, angDiff, setMechLim } from './mech.js';
import { G, Enemy, dealDamage, spawnShot, explodeAt, hurtPlayer, enemyEnts, dropRepair, setCombatLim } from './combat.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3;
export const GORGE_CFG = {
  HW: 22, z0: 1160, z1: -1160, start: 1130, lim: 1200, gates: [700, 220, -290], bossZ: -860,   // half width, ends, gates (m)
  fly: 56, top: 21, lunge: 62, combo: [{ dmg: 170, cd: 0.36, tilt: 0.14, R: 7.5 }, { dmg: 190, cd: 0.4, tilt: 0.95, R: 7.5 }, { dmg: 350, cd: 0.8, tilt: -0.5, R: 9.5 }], side: 0.6, heal: 0.008, chain: 1.25,
  mantis: { hp: 1250, dash: 62, dmg: 46, gun: 9 }, hornet: { hp: 130, gun: 6, msl: 20 }, boss: { hp: 17000, dmg: 54, slam: 66, stag: 2600, armor: 0.62 },
};
const C = GORGE_CFG;
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ shading: grime, wet film, and a periodic analytic lamp field
// The canyon has about 900 lamps. None is a three.js light: the wall floodlights sit every 10 m, so the shader finds the
// two nearest on each side from the world position, and the wet road mirrors both walls by tracing the reflected ray.
const GP_VERT = `
  { vec4 gw = vec4(transformed, 1.0); vec3 gn = objectNormal;
  #ifdef USE_INSTANCING
    gw = instanceMatrix * gw; gn = mat3(instanceMatrix) * gn;
  #endif
    vGP = (modelMatrix * gw).xyz; vGN = normalize(mat3(modelMatrix) * gn); }`;
const GP_FRAG = `varying vec3 vGP; varying vec3 vGN; uniform float uGT; ${VL_PARS}
  float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec3 lampCol(float side, float k){ float h = gh(vec2(k, side * 3.7)); return (h < 0.24 ? vec3(0.62, 0.82, 1.0) : vec3(1.0, 0.62, 0.3)) * (h > 0.93 ? 0.15 + 0.85 * step(0.35, fract(sin(floor(uGT * 11.0) + k) * 91.7)) : 0.75 + 0.5 * fract(h * 17.0)); }
  vec3 lampField(vec3 P, vec3 N){ vec3 s = vec3(0.0);
    for (int i = 0; i < 2; i++) { float sd = i == 0 ? 1.0 : -1.0, off = i == 0 ? 7.5 : 2.5, k0 = floor((P.z - off) / 10.0);
      for (int j = 0; j < 2; j++) { float k = k0 + float(j); vec3 L = vec3(sd * 21.6, 8.7, k * 10.0 + off) - P; float d = length(L); L /= d;
        float cone = smoothstep(0.15, 0.85, dot(-L, vec3(-sd * 0.58, -0.81, 0.0)));
        s += lampCol(sd, k) * (max(dot(N, L), 0.0) * 0.85 + 0.15) * cone * 10.0 / (1.0 + d * d * 0.045); } }
    float b = floor(P.z / 20.0 + 0.5), dk = abs(P.y - 13.2);
    s += mix(vec3(1.0, 0.6, 0.28), vec3(0.55, 0.78, 1.0), step(0.75, gh(vec2(b, sign(P.x))))) * exp(-dk * 0.16) * step(23.5, abs(P.x)) * (0.5 + 1.1 * gh(vec2(b, 4.0 + sign(P.x))));
    return s; }`;
const GT = { value: 0 };
function gMat(src, kind) {
  const m = new THREE.MeshStandardMaterial({ color: src.color, roughness: src.roughness, metalness: src.metalness, side: src.side });
  m.envMapIntensity = 0.7; m.customProgramCacheKey = () => 'gorge|' + kind;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGT = GT; sh.uniforms.uVL = VLIGHT.uVL; sh.uniforms.uVC = VLIGHT.uVC; sh.uniforms.uVN = VLIGHT.uVN;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN;').replace('#include <project_vertex>', '#include <project_vertex>' + GP_VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GP_FRAG)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gN = normalize(vGN); vec2 gu = abs(gN.x) > 0.6 ? vGP.zy : abs(gN.z) > 0.6 ? vGP.xy : vGP.xz;
        float gw1 = gvn(gu * 0.33) * 0.6 + gvn(gu * 1.7 + 9.0) * 0.3 + gvn(gu * 6.0) * 0.1, run = gvn(vec2(gu.x * 2.3, gu.y * 0.13)) * gvn(vec2(gu.x * 7.0 + 3.0, gu.y * 0.3)) * (1.0 - abs(gN.y));
        diffuseColor.rgb *= (0.62 + 0.62 * gw1) * (1.0 - 0.75 * run) * (0.72 + 0.28 * smoothstep(0.0, 5.0, vGP.y));
        ${kind === 'GConc' ? 'diffuseColor.rgb *= 0.88 + 0.2 * gh(floor(gu / vec2(5.0, 4.5)));' : ''}
        ${kind === 'GHaz' ? 'diffuseColor.rgb = mix(vec3(0.03), diffuseColor.rgb, smoothstep(0.46, 0.5, abs(fract((gu.x + gu.y) / 1.5) - 0.5) * 2.0));' : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (1.0 - 0.45 * run - 0.4 * smoothstep(0.5, 1.0, gN.y)) * (0.8 + 0.4 * gw1), 0.08, 1.0);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * lampField(vGP, gN) * 0.42;' + VL_FRAG);
  };
  return m;
}
const GLOWS = { GWarm: [0xffb45c, 3.4], GCool: [0xb4d8ff, 3.0], GWin: [0xff9a44, 1.15], GRedL: [0xff2a14, 4.2] };
let MATS = null;
function gorgeMats() {
  if (MATS) return MATS; MATS = {};
  for (const k in KIT) if (k.startsWith('G_') && k !== 'G_Mantis' && k !== 'G_Hornet') KIT[k].traverse((o) => {
    if (!o.isMesh || MATS[o.material.name]) return; const n = o.material.name, g = GLOWS[n];
    MATS[n] = g ? new THREE.MeshBasicMaterial({ color: new THREE.Color(g[0]).multiplyScalar(g[1]) }) : gMat(o.material, n);
  });
  return MATS;
}
function gorgeClone(name) { const o = cloneKit(name), M = gorgeMats(); o.traverse((q) => { if (q.isMesh && M[q.material.name]) { q.material = M[q.material.name]; q.receiveShadow = true; } }); return o; }

function roadMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.42, metalness: 0.12 }); m.envMapIntensity = 0.5; m.customProgramCacheKey = () => 'gorge|road';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGT = GT; sh.uniforms.uVL = VLIGHT.uVL; sh.uniforms.uVC = VLIGHT.uVC; sh.uniforms.uVN = VLIGHT.uVN;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN;').replace('#include <project_vertex>', '#include <project_vertex>' + GP_VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GP_FRAG + `
      float wallLamps(vec3 Q, float sd, float bl, out vec3 col){   // what a reflected ray sees where it meets a wall
        float off = sd > 0.0 ? 7.5 : 2.5, k = floor((Q.z - off) / 10.0 + 0.5), dz = abs(Q.z - off - k * 10.0);
        float a = exp(-pow(max(dz - 0.7, 0.0) / (0.35 + bl * 0.6), 2.0)) * exp(-pow((Q.y - 8.9) / (0.5 + bl * 2.2), 2.0));
        col = lampCol(sd, k) * a * 5.0;
        float b = floor(Q.z / 20.0 + 0.5), hb = gh(vec2(b, sd)); vec3 dc = hb > 0.75 ? vec3(0.55, 0.78, 1.0) : vec3(1.0, 0.6, 0.28);
        col += dc * exp(-pow((Q.y - 12.3) / (0.5 + bl * 1.6), 2.0)) * (0.35 + 0.65 * smoothstep(0.35, 0.1, abs(fract(Q.z / 5.0) - 0.5))) * 1.3;
        vec2 w = vec2(floor(Q.z / 2.6), floor(Q.y / 3.6)); float on = step(0.72, gh(w + sd)) * step(14.0, Q.y) * step(Q.y, 38.0);
        vec2 f = fract(vec2(Q.z / 2.6, Q.y / 3.6)); col += vec3(1.0, 0.55, 0.24) * on * smoothstep(0.0, 0.2 + bl * 0.2, f.x) * smoothstep(1.0, 0.8 - bl * 0.2, f.x) * smoothstep(0.1, 0.3 + bl * 0.2, f.y) * smoothstep(0.9, 0.6 - bl * 0.2, f.y) * 0.85;
        col += vec3(0.055, 0.06, 0.068) * smoothstep(46.0, 20.0, Q.y); return a; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 rp = vGP.xz; float n1 = gvn(rp * 0.16), n2 = gvn(rp * 0.9 + 5.0), n3 = gvn(rp * 5.0), ax = abs(rp.x);
        float slab = 1.0 - smoothstep(0.03, 0.09, abs(fract(rp.y / 10.0) - 0.5) * 10.0 - 4.9 + 0.0) * 0.0;
        float seam = max(smoothstep(4.93, 4.98, abs(fract(rp.y / 10.0) - 0.5) * 10.0), smoothstep(0.08, 0.03, abs(ax - 11.2)));
        diffuseColor.rgb *= (0.62 + 0.5 * n2 + 0.2 * n3) * (0.8 + 0.3 * gh(floor(rp / vec2(11.2, 10.0)))) * (1.0 - 0.55 * seam);
        float rut = exp(-pow((abs(ax - 7.4) - 1.0) / 0.5, 2.0)) + exp(-pow((abs(ax - 15.0) - 1.0) / 0.5, 2.0)); diffuseColor.rgb *= 1.0 - 0.28 * rut * (0.5 + 0.5 * n2);
        float worn = smoothstep(0.25, 0.6, n2 * 0.6 + n3 * 0.5), ln = 0.0;
        ln = max(ln, smoothstep(0.16, 0.11, abs(ax - 11.2)) * step(0.45, fract(rp.y / 9.0))); ln = max(ln, smoothstep(0.17, 0.12, abs(ax - 18.6)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.58), ln * worn);
        float yl = smoothstep(0.17, 0.12, abs(ax - 0.42)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.4, 0.06), yl * worn);
        float hz = step(19.1, ax) * step(ax, 20.2); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.03), vec3(0.55, 0.38, 0.05), step(0.5, fract((rp.x + rp.y) / 2.4))), hz * worn * 0.8);
        float wetG = smoothstep(0.3, 0.72, n1 * 0.75 + n2 * 0.3 + 0.2 * rut);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.5, 0.12, wetG);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 V = normalize(vGP - cameraPosition); float dc = length(vGP - cameraPosition);
          vec2 g = rp * 1.4, id = floor(g), f = fract(g) - 0.5; float h = gh(id), ph = fract(uGT * 1.3 + h); vec2 o = f - (vec2(gh(id + 1.3), gh(id + 2.7)) - 0.5) * 0.5; float rr = length(o);
          vec2 rip = o / max(rr, 1e-3) * sin((rr - ph * 0.45) * 46.0) * exp(-abs(rr - ph * 0.45) * 16.0) * (1.0 - ph) * 0.07 * smoothstep(45.0, 10.0, dc);
          rip += (vec2(gvn(rp * 2.1 + uGT * 0.4), gvn(rp * 2.1 + 40.0 - uGT * 0.4)) - 0.5) * 0.035 * (1.0 - 0.6 * wetG);
          vec3 R = reflect(V, normalize(vec3(rip.x, 1.0, rip.y))); vec3 rc = vec3(0.0);
          float sd = R.x > 0.0 ? 1.0 : -1.0, t = (sd * 22.6 - rp.x) / (abs(R.x) < 1e-4 ? 1e-4 * sd : R.x); vec3 Q = vGP + R * t;
          if (t < 420.0 && Q.y < 60.0) { wallLamps(Q, sd, mix(1.0, 0.35, wetG) * (0.35 + t * 0.012), rc); rc *= exp(-t * 0.0045); }
          float fr = 0.045 + 0.955 * pow(1.0 - max(-V.y, 0.0), 4.0);
          totalEmissiveRadiance += rc * fr * mix(0.3, 1.05, wetG) * (1.0 - 0.7 * seam); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.16)); reflectedLight.indirectSpecular /= 1.0 + reflectedLight.indirectSpecular * 14.0;\nreflectedLight.directDiffuse += diffuseColor.rgb * lampField(vGP, vec3(0.0, 1.0, 0.0)) * 0.5;' + VL_FRAG);
  };
  return m;
}

// painted / lit lettering: one canvas atlas, one mesh each
const SIGNS = ['A-11', 'B-09', 'C-10', 'P-01', 'D-04', 'E-22', 'F-17', 'DOCK 07', 'DOCK 03', 'DOCK 12', 'SECTOR 4', '危险', '高压', '禁止停留', '▲ ▲', 'KEEP CLEAR'];
let SIGN_TEX = null;
function signTex() {
  if (SIGN_TEX) return SIGN_TEX;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((t, i) => { const x = (i % 4) * 256 + 128, y = Math.floor(i / 4) * 128 + 66; let s = 100; do { g.font = `700 ${s}px Rajdhani, "Microsoft YaHei", sans-serif`; s -= 4; } while (g.measureText(t).width > 236); g.fillText(t, x, y); });
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { g.globalAlpha = 0.25 + Math.random() * 0.5; g.fillRect(Math.random() * 1024, Math.random() * 512, 1 + Math.random() * 9, 1 + Math.random() * 2.5); }
  SIGN_TEX = new THREE.Texture(cv); SIGN_TEX.needsUpdate = true; SIGN_TEX.anisotropy = 8; return SIGN_TEX;
}
function signMesh(list, mat) {   // list: [text, centre, right axis, up axis, w, h]
  const P = [], N = [], U = [], I = [];
  for (const [t, c, r, u, w, h] of list) {
    const i = SIGNS.indexOf(t), u0 = (i % 4) / 4, v1 = 1 - Math.floor(i / 4) / 4, n = new V3().crossVectors(r, u).normalize(), b = P.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c.x + r.x * sx * w / 2 + u.x * sy * h / 2, c.y + r.y * sx * w / 2 + u.y * sy * h / 2, c.z + r.z * sx * w / 2 + u.z * sy * h / 2); N.push(n.x, n.y, n.z); U.push(u0 + (sx + 1) / 8, v1 - 0.25 + (sy + 1) / 8); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return new THREE.Mesh(g, mat);
}

// ------------------------------------------------------------------ the canyon
const BAYS = ['G_BayPipes', 'G_BayRacks', 'G_BayTurbine', 'G_BayArch', 'G_BayBlock'], CHUNK = 160;
let SCN = null;   // moving parts and chunks of the current canyon
function buildGorge(group, rnd) {
  if (!KIT.G_BayPipes) { console.warn('gorge.glb missing'); return; }
  const M = gorgeMats(), HW = C.HW, len = C.z0 - C.z1, zc = (C.z0 + C.z1) / 2;
  const S = SCN = { group, chunks: [], trucks: [], trains: [], gates: [], lamps: [] };
  const road = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 8, len).rotateX(-Math.PI / 2), roadMat()); road.position.z = zc; road.receiveShadow = true; group.add(road);
  // wall bays, instanced per 160 m chunk so far chunks can be hidden behind the rain
  const by = {}, put = (name, x, y, z, ry) => { const c = Math.floor((C.z0 - z) / CHUNK); ((by[c] || (by[c] = {}))[name] || (by[c][name] = [])).push(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); };
  let l0 = -1, l1 = -1;
  for (let z = Math.floor(C.z0 / 20) * 20 - 10 + 10; z > C.z1; z -= 20) {
    let a = l0, b = l1; while (a === l0) a = Math.floor(rnd() * 5); while (b === l1 || b === a) b = Math.floor(rnd() * 5); l0 = a; l1 = b;
    put(BAYS[a], HW, 0, z, 0); put(BAYS[b], -HW, 0, z, Math.PI);
  }
  for (let k = -1; k <= 1; k++) { put(BAYS[k ? 4 : 2], k * 20, 0, C.z1 + 2, Math.PI / 2); put(BAYS[k ? 0 : 3], k * 20, 0, C.z0 - 2, -Math.PI / 2); }
  const gz = C.gates, clear = (z, d) => gz.every((g) => Math.abs(z - g) > d);
  for (let z = C.z0 - 45; z > C.z1 + 30; z -= 52 + rnd() * 26) if (clear(z, 16)) put(rnd() < 0.62 ? 'G_SpanTruss' : 'G_SpanPipes', 0, 0, z, rnd() < 0.5 ? 0 : Math.PI);
  const docks = [1010, 860, 540, 380, 60, -120, -450, -620, -780, -1010]; for (const z of docks) put('G_SpanDock', 0, 0, z, 0);
  for (const z of gz) put('G_SpanDock', 0, 0, z, 0);
  for (let z = 930, s = 0; z > -1100; z -= 185, s ^= 1) put('G_Crane', 0, 2.5, z, s * Math.PI);
  for (let z = C.z0; z > C.z1 - 60; z -= 34) for (const s of [1, -1]) put(rnd() < 0.5 ? 'G_Tower1' : 'G_Tower2', s * (48 + rnd() * 34), -6 - rnd() * 14, z + rnd() * 20, s > 0 ? 0 : Math.PI);
  const yOff = { G_SpanTruss: 8, G_SpanPipes: 15.5 };
  for (const c in by) {
    const g = new THREE.Group(); g.userData.z = C.z0 - (+c + 0.5) * CHUNK; group.add(g); S.chunks.push(g);
    for (const name in by[c]) KIT[name].traverse((o) => {
      if (!o.isMesh) return;
      const L = by[c][name], im = new THREE.InstancedMesh(o.geometry, M[o.material.name], L.length);
      L.forEach((mt, i) => { _m.copy(mt); _m.elements[13] += yOff[name] || 0; im.setMatrixAt(i, _m.multiply(o.matrix)); });
      im.receiveShadow = true; im.castShadow = name.startsWith('G_Span') && !GLOWS[o.material.name]; im.computeBoundingSphere(); g.add(im);
    });
  }
  for (const z of [...gz, ...docks]) for (const s of [1, -1]) for (const y of [-3, 3]) addSolid(s * 17.6, z + y, 2, 1.7, 33, 0, 'pillar');
  // collision: a few very long boxes stand in for the leaning walls
  for (const s of [1, -1]) { addSolid(s * (HW + 5.6), zc, 10, len, 4.6, 0, 'wall'); addSolid(s * (HW + 7.4), zc, 10, len, 4.8, 4.4, 'wall'); addSolid(s * (HW + 10.4), zc, 12, len, 60, 9, 'wall'); }
  addSolid(0, C.z1 - 2, 80, 8, 70, 0, 'wall'); addSolid(0, C.z0 + 2, 80, 8, 70, 0, 'wall');
  // viaducts with trains
  for (const [z, d] of [[960, 1], [460, -1], [-40, 1], [-560, -1]]) {
    const g = new THREE.Group(); g.position.set(0, 41, z); group.add(g);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(260, 2.2, 7), M.GConc), rail = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(260, 0.9, 0.3).translate(0, 1.5, 3.3), new THREE.BoxGeometry(260, 0.9, 0.3).translate(0, 1.5, -3.3)]), M.GOchre), ribs = [];
    for (let x = -120; x <= 120; x += 12) ribs.push(new THREE.BoxGeometry(1.2, 2.4, 6).translate(x, -2, 0));
    g.add(slab, rail, new THREE.Mesh(mergeGeometries(ribs), M.GConc)); slab.castShadow = true;
    const tr = new THREE.Group(); for (let i = 0; i < 5; i++) { const c = gorgeClone('G_Train'); c.rotation.y = Math.PI / 2; c.position.set(i * 18.2, 1.1, 0); tr.add(c); } g.add(tr); S.trains.push({ o: tr, v: d * 30, x: d * -120, t: 0 });
  }
  // lettering
  const paint = [], lit = [], up = new V3(0, 1, 0), an = Math.atan2(3.4, 9), T = SIGNS;
  for (let z = C.z0 - 25, i = 0; z > C.z1 + 20; z -= 40, i++) for (const s of [1, -1]) {
    const y = 5.9, zz = z + s * 7; paint.push([T[(i * 2 + (s > 0 ? 1 : 0)) % 7], new V3(s * (HW + y * 3.4 / 9 - 0.36), y + 0.13, zz), new V3(0, 0, s), new V3(s * Math.sin(an), Math.cos(an), 0), 5.6, 2.8]);
    if (i % 3 === 1) paint.push([T[11 + (i % 3) + (s > 0 ? 1 : 0)], new V3(s * (HW + 5.9 * 3.4 / 9 - 0.36), 6.0, zz - s * 15), new V3(0, 0, s), new V3(s * Math.sin(an), Math.cos(an), 0), 4.4, 2.2]);
  }
  for (let z = C.z0 - 60, i = 0; z > C.z1 + 40; z -= 66, i++) paint.push([['C-10', 'P-01', '▲ ▲', 'KEEP CLEAR', 'SECTOR 4', '▲ ▲'][i % 6], new V3((i % 2 ? 1 : -1) * 5.8, 0.02, z), new V3(1, 0, 0), new V3(0, 0, -1), 9, 9]);
  [...gz, ...docks].forEach((z, i) => { for (const s of [1, -1]) lit.push([['DOCK 07', 'DOCK 03', 'DOCK 12'][i % 3], new V3(0, 36.2, z + s * 3.72), new V3(s, 0, 0), up, 8.4, 4.2]); });
  const pm = new THREE.MeshStandardMaterial({ map: signTex(), transparent: true, depthWrite: false, roughness: 0.6, color: 0xc8c4b8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, emissive: 0x9a8f7c, emissiveMap: signTex(), emissiveIntensity: 0.16 });
  group.add(signMesh(paint, pm), signMesh(lit, new THREE.MeshBasicMaterial({ map: signTex(), transparent: true, depthWrite: false, color: new THREE.Color(0xffc070).multiplyScalar(2.2), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
  // laser gates
  const bg = new THREE.BoxGeometry(33, 0.16, 0.16);
  for (const z of gz) {
    const g = new THREE.Group(); g.position.z = z; group.add(g);
    const mt = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2814).multiplyScalar(3.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), bars = [];
    for (let i = 0; i < 15; i++) { const b = new THREE.Mesh(bg, mt); b.position.y = 1.2 + i * 2.15; g.add(b); bars.push(b); }
    const film = new THREE.Mesh(new THREE.PlaneGeometry(33, 32), new THREE.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); film.position.y = 16.5; g.add(film);
    S.gates.push({ z, g, bars, mt, film, solid: null, open: true, k: 0 }); g.visible = false;
  }
  // trucks: each keeps to its own stretch between two gates
  const secs = [C.z0 - 20, ...gz, C.z1 + 20];
  for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < 4; k++) {
    const o = gorgeClone('G_Truck'), d = k % 2 ? 1 : -1; o.traverse((q) => { if (q.isMesh) q.castShadow = !GLOWS[q.material.name]; }); group.add(o); const hi = secs[i] - 14, lo = secs[i + 1] + 14, t = { o, hi, lo, d, x: d * 15, z: lo + rnd() * (hi - lo), v: 0, V: 15 + rnd() * 8, dead: 0 };
    o.rotation.y = d < 0 ? 0 : Math.PI; o.position.set(t.x, 0, t.z); S.trucks.push(t);
  }
}
GORGE.build = buildGorge;
export function gorgeLimits(on) { setMechLim(on ? C.lim : 170); setCombatLim(on ? C.lim : 170); }
// moving scenery and chunk culling; runs on the title page too (driven from render)
export function gorgeScene(dt, camZ) {
  const S = SCN; if (!S || !S.group.parent) return;
  GT.value = (GT.value + dt) % 1000;
  for (const g of S.chunks) g.visible = Math.abs(g.userData.z - camZ) < 430 + CHUNK / 2;
  for (const t of S.trains) { t.x += t.v * dt; if (Math.abs(t.x) > 260) { t.t += dt; if (t.t > 5) { t.t = 0; t.x = -Math.sign(t.v) * 240; } } t.o.position.x = t.x - 36; }
  if (G.gorge) for (const R of G.fx.rings) if (R.m.visible) { const m = R.m.material, d = R.m.position.distanceTo(G.camera.position); if (m.opacity !== R.dim) R.full = m.opacity; m.opacity = R.dim = R.full * (0.12 + 0.88 * THREE.MathUtils.smoothstep(d, R.m.scale.x * 0.45, R.m.scale.x * 1.5 + 2)); }   // blast rings thin out before they swallow the camera
  const p = G.player;
  for (const t of S.trucks) {
    if (t.dead > 0) { t.dead -= dt; if (t.dead <= 0) { t.z = t.d < 0 ? t.hi : t.lo; if (Math.abs(t.z - camZ) < 170) t.dead = 1; else { t.o.visible = true; t.v = t.V; } } continue; }
    const end = t.d < 0 ? t.z - t.lo : t.hi - t.z, want = Math.min(t.V, Math.max(0, end * 0.8)); t.v += (want - t.v) * Math.min(1, dt * 2); t.z += t.d * t.v * dt; t.o.position.z = t.z;
    if (end < 1 && Math.abs(t.z - camZ) > 170) { t.z = t.d < 0 ? t.hi : t.lo; if (Math.abs(t.z - camZ) < 170) { t.dead = 1; t.o.visible = false; } }
    if (G.gorge && p && p.alive && p.pos.y < 4 && Math.abs(p.pos.x - t.x) < 3.2 && Math.abs(p.pos.z - t.z) < 6.5) { _a.set(t.x, 1.6, t.z); G.fx.breakup(t.o, { n: 8, power: 1.4, chain: 1, life: 4 }); G.fx.explosion(_a, 1.1); sfx('boom', 6); G.fx.trauma = Math.min(1, G.fx.trauma + 0.35); t.o.visible = false; t.dead = 14; }
  }
}

// ------------------------------------------------------------------ cutting a model in two
const HOT_V = 'attribute float edge; varying vec3 vP; varying float vE; void main(){ vP = position; vE = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const HOT_F = `varying vec3 vP; varying float vE; uniform float uH;
  float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){ float n = n3(vP * 5.0) * 0.6 + n3(vP * 17.0) * 0.4, h = clamp(uH * (0.8 + 0.5 * n) + vE * 0.35 * uH - 0.12, 0.0, 1.0);
    vec3 c = mix(vec3(0.02), vec3(0.5, 0.035, 0.004), smoothstep(0.02, 0.35, h)); c = mix(c, vec3(1.5, 0.3, 0.025), smoothstep(0.3, 0.7, h)); c = mix(c, vec3(2.4, 0.82, 0.14), smoothstep(0.72, 1.0, h) * (0.35 + 0.65 * vE));
    gl_FragColor = vec4(c * (0.7 + 0.5 * n), 1.0); }`;
// root: any object; P, N: cutting plane (world). Returns the two halves as groups centred on themselves, or null when the
// plane misses. Works per connected convex piece (our models are built from boxes, cylinders and plates), so each
// section outline is filled as a fan round its centre.
export function gorgeSlice(root, P, N) {
  root.updateMatrixWorld(true);
  const side = [new Map(), new Map()], caps = [], nm = new THREE.Matrix3(), va = [new V3(), new V3(), new V3()], na = [new V3(), new V3(), new V3()];
  const out = (s, mat) => { let q = side[s].get(mat); if (!q) side[s].set(mat, (q = { p: [], n: [] })); return q; };
  const push = (q, v, n) => { q.p.push(v.x, v.y, v.z); q.n.push(n.x, n.y, n.z); };
  const bu = new V3().crossVectors(N, Math.abs(N.y) < 0.9 ? _a.set(0, 1, 0) : _a.set(1, 0, 0)).normalize(), bv = new V3().crossVectors(N, bu);
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry || !o.material || Array.isArray(o.material) || o.material.transparent || o.isInstancedMesh) return;
    const g = o.geometry, ps = g.attributes.position, ns = g.attributes.normal, ix = g.index; if (!ps || !ns) return;
    nm.getNormalMatrix(o.matrixWorld); const cnt = ix ? ix.count : ps.count, segs = [];
    for (let i = 0; i < cnt; i += 3) {
      const d = [0, 0, 0]; let pos = 0;
      for (let k = 0; k < 3; k++) { const j = ix ? ix.getX(i + k) : i + k; va[k].fromBufferAttribute(ps, j).applyMatrix4(o.matrixWorld); na[k].fromBufferAttribute(ns, j).applyMatrix3(nm).normalize(); d[k] = _b.subVectors(va[k], P).dot(N); if (Math.abs(d[k]) < 1e-5) d[k] = 1e-5; if (d[k] > 0) pos++; }
      if (pos === 3 || pos === 0) { const q = out(pos ? 0 : 1, o.material); for (let k = 0; k < 3; k++) push(q, va[k], na[k]); continue; }
      let s = 0; for (let k = 0; k < 3; k++) if ((d[k] > 0) === (pos === 1)) s = k;   // the lone corner
      const a = s, b = (s + 1) % 3, c = (s + 2) % 3, t1 = d[a] / (d[a] - d[b]), t2 = d[a] / (d[a] - d[c]);
      const x1 = va[a].clone().lerp(va[b], t1), x2 = va[a].clone().lerp(va[c], t2), m1 = na[a].clone().lerp(na[b], t1), m2 = na[a].clone().lerp(na[c], t2);
      const lone = out(d[a] > 0 ? 0 : 1, o.material), rest = out(d[a] > 0 ? 1 : 0, o.material);
      push(lone, va[a], na[a]); push(lone, x1, m1); push(lone, x2, m2);
      push(rest, x1, m1); push(rest, va[b], na[b]); push(rest, va[c], na[c]); push(rest, x1, m1); push(rest, va[c], na[c]); push(rest, x2, m2);
      if (x1.distanceToSquared(x2) > 1e-8) segs.push([x1, x2]);
    }
    if (!segs.length) return;
    const id = new Map(), par = [], key = (v) => { const k = Math.round(v.x * 200) + ',' + Math.round(v.y * 200) + ',' + Math.round(v.z * 200); let i = id.get(k); if (i === undefined) { i = par.length; id.set(k, i); par.push(i); } return i; };
    const find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    const E = segs.map(([p, q]) => { const i = key(p), j = key(q); par[find(i)] = find(j); return [i, p, q]; }), loops = new Map();
    for (const [i, p, q] of E) { const r = find(i); let L = loops.get(r); if (!L) loops.set(r, (L = [])); L.push(p, q); }
    for (const L of loops.values()) {
      if (L.length < 6) continue; const c = new V3(); for (const p of L) c.add(p); c.multiplyScalar(1 / L.length);
      const pts = L.map((p) => { _b.subVectors(p, c); return { p, a: Math.atan2(_b.dot(bv), _b.dot(bu)) }; }).sort((x, y) => x.a - y.a).filter((q, i, A) => !i || q.p.distanceToSquared(A[i - 1].p) > 1e-6);
      if (pts.length > 2) caps.push({ c, pts: pts.map((q) => q.p) });
    }
  });
  if (!caps.length || !side[0].size || !side[1].size) return null;
  const hot = new THREE.ShaderMaterial({ vertexShader: HOT_V, fragmentShader: HOT_F, uniforms: { uH: { value: 1 } }, side: THREE.DoubleSide }), res = [];
  for (let s = 0; s < 2; s++) {
    const g = new THREE.Group(), cen = new V3(); let n = 0, rad = 0;
    for (const q of side[s].values()) for (let i = 0; i < q.p.length; i += 9) { cen.x += q.p[i]; cen.y += q.p[i + 1]; cen.z += q.p[i + 2]; n++; } cen.multiplyScalar(1 / Math.max(1, n));
    for (const [mat, q] of side[s]) {
      for (let i = 0; i < q.p.length; i += 3) { q.p[i] -= cen.x; q.p[i + 1] -= cen.y; q.p[i + 2] -= cen.z; rad = Math.max(rad, Math.hypot(q.p[i], q.p[i + 1], q.p[i + 2])); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3));
      const me = new THREE.Mesh(bg, mat); me.castShadow = me.receiveShadow = true; g.add(me);
    }
    const cp = [], ce = [], sg = s ? -1 : 1, add = (v, e, off = 0) => { cp.push(v.x - cen.x + N.x * off, v.y - cen.y + N.y * off, v.z - cen.z + N.z * off); ce.push(e); };
    for (const L of caps) for (let i = 0; i < L.pts.length; i++) {
      const p = L.pts[i], q = L.pts[(i + 1) % L.pts.length]; add(L.c, 0); add(p, 1); add(q, 1);
      const po = p.clone().addScaledVector(_b.subVectors(p, L.c).normalize(), 0.012), qo = q.clone().addScaledVector(_b.subVectors(q, L.c).normalize(), 0.012);   // molten lip wrapped a few cm down the outside
      add(po, 1); add(qo, 1); add(qo, 0.2, sg * 0.09); add(po, 1); add(qo, 0.2, sg * 0.09); add(po, 0.2, sg * 0.09);
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('edge', new THREE.Float32BufferAttribute(ce, 1)); g.add(new THREE.Mesh(cg, hot));
    g.position.copy(cen); g.userData.rad = rad; res.push(g);
  }
  return { a: res[0], b: res[1], hot, caps };
}
function dropHalf(h) { h.o.parent && h.o.parent.remove(h.o); h.o.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); if (--h.cut.left <= 0) h.cut.hot.dispose(); }
// cut a dying enemy; halves drift apart, tumble, cool, then blow up
function cleave(e, big = false) {
  const S = G.gorge, K = S.cut, fx = G.fx, P = _c.copy(e.c).lerp(K.at, 0.15).clone(), N = K.n.clone();
  const R = gorgeSlice(e.obj, P, N); if (!R) return false;
  const cut = { hot: R.hot, left: 2, t: 0 }, k = big ? 0.75 : 1, v0 = e.vel ? _d.copy(e.vel).multiplyScalar(0.35).clone() : new V3();
  [R.a, R.b].forEach((o, i) => {
    const s = i ? -1 : 1; G.scene.add(o);
    S.halves.push({ o, cut, v: v0.clone().addScaledVector(N, s * 5.2 * k).addScaledVector(K.dir, 5 * k).add(_e.set(0, 2.2, 0)), ax: new V3().crossVectors(N, K.dir).multiplyScalar(s).addScaledVector(K.d, 0.5 * s).normalize(), w: rand(1.3, 2.4) * k, t: 0, life: (big ? 3.4 : 1.7) + rand(0, 0.7), rest: false, big, sm: 0 });
  });
  S.cuts++;
  for (const L of R.caps.slice(0, 10)) { fx.sparks(L.c, K.d, big ? 10 : 6, 0xffb050, 26, 0.7, 0.5, 0.3); }
  fx.sparks(P, K.d, 34, 0xffd890, 34, 0.5, 0.6, 0.36); fx.sparks(P, _e.copy(K.d).negate(), 16, 0xff9a40, 20, 0.8, 0.5, 0.3); fx.flash(P, 0xff7a28, 7, 18, 0.2); fx.shock(P, big ? 16 : 9, { life: 0.35 });
  for (let i = 0; i < 9; i++) fx.emit('add', { x: P.x, y: P.y, z: P.z, vx: K.d.x * rand(-16, 22) + rand(-2, 2), vy: K.d.y * rand(-10, 16) + rand(-1, 3), vz: K.d.z * rand(-16, 22) + rand(-2, 2), life: rand(0.25, 0.6), s0: 0.9, s1: 0.1, c0: 0xffc060, c1: 0xff3a08 });
  return true;
}
function updateHalves(dt) {
  const L = G.gorge.halves, fx = G.fx;
  for (let i = L.length - 1; i >= 0; i--) {
    const h = L[i], o = h.o; h.t += dt; const hang = h.t < 0.32 ? 0.25 : 1; h.cut.t = Math.max(h.cut.t, h.t); h.cut.hot.uniforms.uH.value = Math.max(0, 1 - h.cut.t / (h.big ? 4.2 : 2.6));
    if (!h.rest) {
      h.v.y -= 19 * hang * dt; o.position.addScaledVector(h.v, dt); o.quaternion.premultiply(_q.setFromAxisAngle(h.ax, h.w * dt));
      const gy = groundAt(o.position.x, o.position.z, o.position.y + 1, 0) + Math.min(1.1, o.userData.rad * 0.32);
      if (Math.abs(o.position.x) > C.HW - 1) { o.position.x = Math.sign(o.position.x) * (C.HW - 1); h.v.x *= -0.4; }
      if (o.position.y < gy) { o.position.y = gy; if (h.v.y < -5) { sfx('clang', G.player.pos.distanceTo(o.position)); fx.dust(o.position, 4, 2, 7); fx.sparks(o.position, null, 8, 0xffb060, 12, 1, 0.3, 0.22); } h.v.y *= -0.22; h.v.x *= 0.6; h.v.z *= 0.6; h.w *= 0.5; if (Math.abs(h.v.y) < 1) h.rest = true; }
    }
    h.sm -= dt; if (h.sm <= 0) { h.sm = 0.07; fx.smoke(o.position, 1, 1.1, 1.1, 0x2c2a2a, 2, 0.45); if (h.cut.t < 1.6) fx.sparks(o.position, null, 1, 0xffa040, 9, 1, 0.35, 0.22); }
    if (h.t > h.life) { fx.explosion(o.position, h.big ? 2.2 : 0.7); fx.debris && fx.debris(o.position, h.big ? 16 : 6, 1, 15, 0.6); sfx('boom', G.player.pos.distanceTo(o.position)); dropHalf(h); L.splice(i, 1); }
  }
}

// ------------------------------------------------------------------ the blade combo (combat.js bladeLunge hands over to this)
const STEP = [T_('斩击'), T_('上挑'), T_('终结')];
function pickCut(p, tgt) {
  if (tgt && tgt.alive && !tgt.dying && !tgt.isBarrel) return tgt;
  const c = p.center(_a), f = _b.subVectors(G.aimPoint, c).normalize(); let best = null, bs = 1e9;
  for (const e of enemyEnts()) { if (!e.alive || e.isBarrel) continue; _d.subVectors(e.c, c); const L = _d.length(); if (L > C.lunge || L < 0.1) continue; const k = _d.dot(f) / L; if (k < (L < 14 ? 0.1 : 0.72)) continue; const s = L * (2 - k); if (s < bs && clearLine(c, e.c)) { bs = s; best = e; } }
  return best;
}
function gorgeCut(p, slot, ws, dmgMul) {
  const S = G.gorge, step = G.time - S.lastCut < C.chain ? (S.step + 1) % 3 : 0, Q = C.combo[step], ms = p.slots[slot]; S.step = step; S.lastCut = G.time; ws.cd = Q.cd;
  const c = p.center(new V3()), tgt = pickCut(p, ws.tgt); ws.tgt = null; S.tgt = tgt;
  const dir = tgt ? new V3().subVectors(tgt.c, c) : new V3().subVectors(G.aimPoint, c); if (!tgt && p.grounded) dir.y = 0; const dist = Math.max(0.01, dir.length()); dir.multiplyScalar(1 / dist);
  const travel = tgt ? Math.max(0, dist - 2.8 - (tgt.r || 2) * 0.55) : 9, T = clamp(travel / 135, 0.07, 0.42), keep = p.vel.clone();
  p.vel.copy(dir).multiplyScalar(travel / T); if (tgt && tgt.vel) p.vel.addScaledVector(tgt.vel, 0.85); if (p.grounded && dir.y < 0.12) p.vel.y = 0; else p.grounded = false;
  p.lungeT = T; ms.slashT = 0.5; ms.slashSide = step === 1 ? -1 : 1; ms.bladeOn = 1; p.aimYaw = Math.atan2(-dir.x, -dir.z); S.swing = 0.45;
  sfx('blade', 0); G.fx.kickBlur(0.5);
  G.queue.push({ label: G.curLabel || 'p-blade', t: T * 0.88, fn: () => {
    if (!p.alive || G.gorge !== S) return;
    const o = p.center(new V3()), aim = tgt ? new V3().subVectors(tgt.c, o) : dir.clone(); if (aim.lengthSq() < 0.5) aim.copy(dir); aim.normalize();
    const flat = _a.set(aim.x, 0, aim.z).normalize(), rt = new V3(-flat.z, 0, flat.x), up = new V3().crossVectors(rt, aim).normalize(), tl = Q.tilt + rand(-0.1, 0.1);
    const d = rt.clone().multiplyScalar(Math.cos(tl)).addScaledVector(up, Math.sin(tl)), n = new V3().crossVectors(d, aim).normalize(), hc = o.clone().addScaledVector(aim, 3.4); if (tgt) hc.lerp(tgt.c, 0.55);
    S.cut = { n, d, dir: aim, at: hc }; let hits = 0, kills = 0, hp = null, heavy = false;
    for (const e of enemyEnts()) {
      if (!e.alive || e.isBarrel || e.c.distanceTo(hc) > Q.R + (e.r || 1)) continue;
      if (e !== tgt && _b.subVectors(e.c, o).dot(aim) < -2) continue;
      hits++; if (!hp) hp = e.c.clone(); G.pierce = true; S.cutting = true; S.cut.at = tgt === e ? hc : e.c.clone(); dealDamage(e, Q.dmg * dmgMul * (tgt && e !== tgt ? C.side : 1), 'P', e.c.clone().lerp(o, 0.3)); S.cutting = false; G.pierce = false;
      if (!e.alive || e.dying) { kills++; if (e.isReaper) heavy = true; } else { G.fx.sparks(e.c, d, 24, 0xffc070, 28, 0.8, 0.45, 0.32); G.fx.flash(e.c, 0xff8a30, 8, 16, 0.12); e.cutHit && e.cutHit(step, aim); }
    }
    G.fx.slash({ c: o, fwd: aim, right: d, up: n, R: 6.6 + step * 0.5, side: step === 1 ? -1 : 1, tilt: 0, arc: 2.1, w: step === 2 ? 0.34 : 0.26, life: 0.26, color: 0xff6a18, core: 0xfff0b8 });
    if (step === 2) G.fx.slash({ c: o.clone().addScaledVector(n, 0.25), fwd: aim, right: d, up: n, R: 5.4, side: -1, tilt: 0.1, arc: 1.9, w: 0.2, life: 0.22, color: 0xff3a10, core: 0xffd080 });
    S.stepShow = step; S.stepT = 1; hudStep();
    if (!hits) return;
    S.hits++; sfx('bladehit', 0); G.fx.trauma = Math.min(1, G.fx.trauma + 0.22 + step * 0.08); G.hitStop = step === 2 ? 0.1 : 0.06; if (G.impact && (heavy || (step === 2 && kills && G.time - S.inkAt > 7))) { S.inkAt = G.time; G.impact(hp, d, heavy ? 1.5 : 0.85); }
    if (kills) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * C.heal * kills); p.en = p.maxEn; p.overheat = 0; S.cutRun = G.time - S.lastKill < 4 ? S.cutRun + kills : kills; S.lastKill = G.time; S.best = Math.max(S.best, S.cutRun); S.runShow = 1.8; hudStep();
      const last = !G.enemies.some((e) => e.alive && !e.dying); if (heavy) { S.slowT = 1.5; S.slowK = 0.22; } else if (last || kills > 1) { S.slowT = 0.5; S.slowK = 0.3; } else { S.slowT = 0.2; S.slowK = 0.4; }
    }
    if ((kills || step === 2) && (heavy || !S.mc && G.time - S.mcAt > 1.6) && Math.abs(o.y - hp.y) < 14) {   // side view of the blow
      const mid = new V3().addVectors(o, hp).multiplyScalar(0.5), R = heavy ? 21 : 13.5, ax = new V3(rt.x, 0, rt.z).normalize(), room = (k) => raySolids(mid, _d.copy(ax).multiplyScalar(k), R, true).t;
      if (room(-1) > room(1)) ax.negate(); S.mc = { t: 0, life: heavy ? 1.15 : 0.62, mid, ax, R, fwd: aim.clone() }; S.cutCam = true; S.mcAt = G.time;
    }
    if (S.flyK > 0.4) p.vel.copy(keep).multiplyScalar(0.7);
  } });
}

// ------------------------------------------------------------------ enemies
const LEN = 5.2;
class Mantis extends Enemy {
  constructor(pos, o = {}) {
    super(o.kind || 'mantis', 'G_Mantis', pos, o.hp || C.mantis.hp, (o.scale || 1) * 2.3); const s = this.s = o.scale || 1; this.obj.scale.setScalar(s); this.boom = o.boom || 1.5;
    this.vel = new V3(); this.st = 'move'; this.stT = 0; this.atkT = rand(1.2, 3); this.gunT = rand(1.5, 4); this.burst = 0; this.orb = Math.random() < 0.5 ? 1 : -1; this.orbT = rand(2, 4); this.yaw = 0; this.ph = Math.random() * 6; this.P = {}; this.alt = 0; this.c.set(pos.x, pos.y + 4.8 * s, pos.z); this.base = {};
    for (const k in this.n) if (k.startsWith('MN_')) this.base[k] = this.n[k].rotation.clone();
  }
  hit(dmg, at, label) { if (this.st === 'rec' || this.st === 'stag') dmg *= 1.3; super.hit(dmg, at, label); }
  cutHit(step, dir) {   // the finisher always staggers; lighter cuts only break an attack in progress, then it is steadfast for a while
    const busy = this.st === 'wind' || this.st === 'dash'; if (step < 2 && (!busy || G.time < (this.firmT || 0))) { this.vel.addScaledVector(dir, 4); return; }
    if (busy) this.firmT = G.time + 3.5; this.drop(); this.st = 'stag'; this.stT = step === 2 ? 0.8 : 0.5; this.vel.copy(dir).multiplyScalar(step === 2 ? 17 : 6); if (step === 1) this.vel.y = 5; }
  die() { if (G.gorge && G.gorge.cutting && G.gorge.cut) { this.dying = true; this.alive = false; G.stats.kills++; G.onKill && G.onKill(this); if (cleave(this, this.isReaper)) { this.remove(); return; } this.explode(); return; } super.die(); }
  aimAt(sp) { const P = G.player, c = P.center(_a), t = this.c.distanceTo(c) / sp; return c.addScaledVector(P.vel, t * 0.75); }
  shoot(dmg, sp, spread = 0.03) {
    const f = this.n[this.burst % 2 ? 'MN_ForeL' : 'MN_ForeR'], mp = f.localToWorld(_b.set(0, 0.1, -1.6)).clone(), v = _c.copy(this.aimAt(sp)).sub(mp).normalize(); v.x += rand(-spread, spread); v.y += rand(-spread, spread); v.z += rand(-spread, spread);
    G.fx.muzzle(mp, v, 0xff7a30, 1.1); spawnShot({ p: mp, v: v.normalize().multiplyScalar(sp).clone(), dmg, team: 'E', kind: 'ebullet', color: 0xff6a28, w: 0.3, len: 5, life: 2 }); sfx('eshot', this.c.distanceTo(G.player.pos));
  }
  update(dt) {
    const P = G.player, S = G.gorge, pc = P.center(new V3()), dx = pc.x - this.pos.x, dz = pc.z - this.pos.z, dist = Math.hypot(dx, dz) || 1, fx = G.fx, s = this.s; this.ph += dt; this.stT -= dt; this.atkT -= dt; this.gunT -= dt; this.orbT -= dt;
    if (this.orbT <= 0) { this.orbT = rand(2, 4.5); this.orb *= -1; }
    const want = _d.set(0, 0, 0); let turn = 7, acc = 4;
    if (this.st === 'move') {
      const far = dist > 32, near = dist < 15, sp = far ? 40 : 19; want.set(dx / dist * (far ? sp : near ? -14 : 0) + dz / dist * this.orb * (far ? 0 : sp), 0, dz / dist * (far ? sp : near ? -14 : 0) - dx / dist * this.orb * (far ? 0 : sp));
      if (this.atkT <= 0 && dist < 44 && S.tokens < (S.i > 0 ? 4 : 3) && P.alive) { this.st = 'wind'; this.stT = this.windT(); S.tokens++; this.token = true; sfx('warn', dist); fx.ring(this.c.clone(), null, 5 * s, 1, 0.45, 0xff4a18); }
      if (this.gunT <= 0 && this.burst <= 0 && dist > 14 && dist < 110) { if (this.checkLos(1)) { this.burst = 3; this.bT = 0; } this.gunT = rand(2.6, 4.4); }
    } else if (this.st === 'wind') { acc = 7; turn = 12; if (this.stT <= 0) this.launch(pc, dist); }
    else if (this.st === 'dash') {
      acc = 30; want.copy(this.dv); turn = 14; if (Math.random() < 0.7) fx.emit('add', { x: this.c.x, y: this.c.y, z: this.c.z, life: 0.25, s0: 1.8 * s, s1: 0.3, c0: 0xff7a30, c1: 0xff1800, a0: 0.5 });
      if (this.c.distanceTo(pc) < LEN * s + 1.2 || this.stT <= 0) this.strike(pc);
    } else { acc = 3.5; if (this.stT <= 0) { this.st = 'move'; this.drop(); } }
    if (this.burst > 0) { this.bT -= dt; if (this.bT <= 0) { this.bT = 0.13; this.shoot(this.isReaper ? 12 : C.mantis.gun, 105); this.burst--; } }
    const k = 1 - Math.exp(-acc * dt); if (this.st !== 'stag') { this.vel.x += (want.x - this.vel.x) * k; this.vel.z += (want.z - this.vel.z) * k; } else { this.vel.x *= Math.exp(-4 * dt); this.vel.z *= Math.exp(-4 * dt); }
    // it has back thrusters: when you fly, it climbs to your height
    const ay = P.pos.y > 4 && this.st !== 'stag' ? clamp(P.pos.y + (this.isReaper ? -4 : 0), 0, 19) : 0; if (this.st === 'dash') this.vel.y += (clamp(this.dv.y, -30, 30) - this.vel.y) * k; else this.vel.y += (clamp((ay - this.pos.y) * 2.2, -16, 16) - this.vel.y) * (1 - Math.exp(-4 * dt));
    this.pos.addScaledVector(this.vel, dt); collideCyl(this.pos, 2 * s, 6 * s); this.pos.x = clamp(this.pos.x, -C.HW + 2.5 * s, C.HW - 2.5 * s); this.pos.z = clamp(this.pos.z, S.zLo, S.zHi); this.pos.y = clamp(this.pos.y, 0, 24);
    this.yaw += angDiff(Math.atan2(-dx, -dz), this.yaw) * Math.min(1, dt * turn); this.obj.rotation.y = this.yaw; this.c.set(this.pos.x, this.pos.y + 4.7 * s, this.pos.z); this.pose(dt);
    if (this.pos.y > 1.5 || this.st === 'dash') for (const sx of [-0.55, 0.55]) { this.n.MN_Body.localToWorld(_b.set(sx, 1.2, 1.9)); fx.emit('add', { x: _b.x, y: _b.y, z: _b.z, vx: -this.vel.x * 0.2, vy: -8, vz: -this.vel.z * 0.2, life: 0.16, s0: 0.95 * s, s1: 0.2, c0: 0xffc080, c1: 0xff3a10 }); }
  }
  windT() { return 0.55; }
  drop() { if (this.token) { this.token = false; G.gorge.tokens--; } this.atkT = rand(0.8, 1.9); }
  remove() { if (this.token && G.gorge) { this.token = false; G.gorge.tokens--; } super.remove(); }
  launch(pc) { const T = clamp(this.c.distanceTo(pc) / C.mantis.dash, 0.12, 0.85); this.dv = new V3().copy(pc).addScaledVector(G.player.vel, T * 0.8).sub(this.c).normalize().multiplyScalar(C.mantis.dash); this.st = 'dash'; this.stT = T + 0.12; sfx('jetdive', this.c.distanceTo(pc) * 0.6); }
  strike(pc) {
    const f = _b.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), rt = new V3(-f.z, 0, f.x), s = this.s; this.st = 'rec'; this.stT = 1.05; this.swing = 0.3; sfx('blade', this.c.distanceTo(pc));
    G.fx.slash({ c: this.c.clone(), fwd: f.clone(), right: rt.addScaledVector(_a.set(0, 1, 0), 0.4 * this.orb).normalize(), up: new V3(0, 1, 0), R: LEN * 1.15 * s, side: this.orb, tilt: 0, life: 0.3, color: 0xff2a10, core: 0xffc090 });
    if (this.c.distanceTo(pc) < LEN * s + 1.8 && G.player.alive) { hurtPlayer(this.isReaper ? C.boss.dmg : C.mantis.dmg, this.kind + '-blade'); const P = G.player; if (!(P.lungeT > 0)) { P.vel.addScaledVector(f, 16); } G.fx.trauma = Math.min(1, G.fx.trauma + 0.4); G.gorge.taken++; }
  }
  pose(dt) {
    const n = this.n, T = { bx: 0, bz: 0, aL: 0.25, aR: 0.25, zL: 0, zR: 0, fL: 0.2, fR: 0.2, tL: 0, tR: 0, sL: 0, sR: 0, ft: 0 }, sp = Math.hypot(this.vel.x, this.vel.z), c = Math.cos(this.yaw), si = Math.sin(this.yaw), vf = -(this.vel.x * si + this.vel.z * c), vr = this.vel.x * c - this.vel.z * si, air = this.pos.y > 1.2;
    T.bx = -clamp(vf * 0.016, -0.4, 0.75); T.bz = -clamp(vr * 0.018, -0.45, 0.45);
    if (air) { T.tL = -0.55; T.tR = -0.3; T.sL = 0.5; T.sR = 0.35; T.ft = -0.5; } else { const A = Math.min(1, sp / 14), g = Math.sin(this.ph * 10); T.tL = g * 0.7 * A; T.tR = -g * 0.7 * A; T.sL = Math.max(0, -g) * 0.8 * A; T.sR = Math.max(0, g) * 0.8 * A; T.ft = -0.15 * A; }
    if (this.st === 'wind') { const k = 1 - Math.max(0, this.stT) / this.windT(); T.aL = T.aR = 1.1 + 1.2 * k; T.zL = -0.5; T.zR = 0.5; T.fL = T.fR = 0.7; T.bx += 0.3; T.tL += 0.4; T.tR += 0.4; T.sL -= 0.5; T.sR -= 0.5; }
    else if (this.st === 'dash') { T.aL = T.aR = 2.0; T.zL = -0.35; T.zR = 0.35; T.fL = T.fR = 0.5; }
    else if (this.swing > 0) { this.swing -= dt; T.aL = T.aR = -0.5; T.zL = 0.7; T.zR = -0.7; T.fL = T.fR = -0.3; T.bx -= 0.25; }
    else if (this.st === 'stag') { T.bx = 0.45; T.aL = T.aR = -0.5; T.zL = -0.6; T.zR = 0.6; }
    const q = 1 - Math.exp(-(this.swing > 0 ? 40 : 12) * dt), p = this.P; for (const k in T) p[k] = p[k] === undefined ? T[k] : p[k] + (T[k] - p[k]) * q;
    const B = this.base, set = (k, x, z = 0) => { const o = n[k]; if (o) o.rotation.set(B[k].x + x, B[k].y, B[k].z + z); };
    set('MN_Body', p.bx, p.bz); set('MN_Head', -p.bx * 0.6); set('MN_ArmL', p.aL, p.zL); set('MN_ArmR', p.aR, p.zR); set('MN_ForeL', p.fL); set('MN_ForeR', p.fR); set('MN_LegL', p.tL); set('MN_LegR', p.tR); set('MN_ShinL', p.sL); set('MN_ShinR', p.sR); set('MN_FootL', p.ft - p.tL * 0.4 - p.sL * 0.4); set('MN_FootR', p.ft - p.tR * 0.4 - p.sR * 0.4);
  }
}
class Reaper extends Mantis {   // the boss: a Mantis twice the size with chained dashes, blade waves and a leap
  constructor(pos, mul = 1) { super(pos, { kind: 'reaper', hp: C.boss.hp * mul, scale: 2.1, boom: 3 }); this.isReaper = true; this.B = { name: T_('收割者 REAPER') }; this.chain = 0; this.acc = 0; this.p2 = false; this.waveT = 5; this.leapT = 9; this.r = 5; }
  hit(dmg, at, label) {
    dmg *= this.st === 'kneel' ? 1.5 : C.boss.armor; const h0 = this.hp; super.hit(dmg, at, label); if (!this.alive || this.dying) return;
    if (this.st !== 'kneel') { this.acc += h0 - this.hp; if (this.acc > C.boss.stag * G.diff.hp) { this.acc = 0; this.drop(); this.chain = 0; this.st = 'kneel'; this.stT = 2.6; G.fx.sparks(this.c, null, 40, 0xffb050, 22, 1, 0.6, 0.35); sfx('shieldbreak', 10); G.gorge.api.hint(T_('「收割者」失去平衡 · 趁现在连斩（伤害 ×1.5）'), 2.4); } }
    if (!this.p2 && this.hp < this.maxHp * 0.5) { this.p2 = true; G.gorge.api.banner(T_('「收割者」二阶段'), T_('冲斩更快、连得更多 · 黄蜂机来援'), true); sfx('alarm'); for (let i = 0; i < 4; i++) new Hornet(new V3(rand(-14, 14), rand(12, 20), clamp(this.pos.z - 30, G.gorge.zLo, G.gorge.zHi))); }
  }
  cutHit() {}
  windT() { return this.chain > 0 ? 0.3 : this.p2 ? 0.55 : 0.7; }
  launch(pc) { this.chain = this.chain > 0 ? this.chain - 1 : this.p2 ? 3 : 2; super.launch(pc); }
  strike(pc) { super.strike(pc); if (this.chain > 0) { this.st = 'wind'; this.stT = 0.3; } else this.stT = 1.5; }
  update(dt) {
    const P = G.player, pc = P.center(new V3()), fx = G.fx; this.waveT -= dt; this.leapT -= dt; if (this.st === 'kneel') { this.stT -= dt; this.vel.multiplyScalar(Math.exp(-5 * dt)); this.pos.y = Math.max(0, this.pos.y - 26 * dt); this.c.set(this.pos.x, this.pos.y + 4.7 * this.s, this.pos.z); this.pose(dt); this.n.MN_Body.rotation.x = -0.55; if (Math.random() < 0.5) fx.sparks(_a.copy(this.c).add(_b.set(rand(-4, 4), rand(-3, 4), rand(-4, 4))), null, 2, 0xffa040, 10, 1, 0.4, 0.25); if (this.stT <= 0) this.st = 'move'; return; }
    if (this.st === 'air') {
      this.ft += dt; const T = 1.0, k = Math.min(1, this.ft / T); this.pos.lerpVectors(this.A, this.Bp, k); this.pos.y += 4 * 17 * k * (1 - k); this.c.set(this.pos.x, this.pos.y + 4.7 * this.s, this.pos.z); this.vel.set(0, 0, 0); this.pose(dt); this.n.MN_ArmL.rotation.x = this.n.MN_ArmR.rotation.x = 2.3;
      if (k >= 1) { fx.slam && fx.slam(this.Bp, { r: 11, color: 0xff6a20 }); explodeAt(this.Bp.clone().setY(1), 10, 0, 'E', 1.3); fx.trauma = Math.min(1, fx.trauma + 0.5); sfx('boom', 8); const d = Math.hypot(P.pos.x - this.Bp.x, P.pos.z - this.Bp.z); if (d < 10 && P.pos.y < 9) { hurtPlayer(C.boss.slam, 'reaper-slam'); P.vel.y = 10; P.grounded = false; } this.st = 'rec'; this.stT = 1.1; this.swing = 0.3; this.leapT = rand(8, 12); } return;
    }
    if (this.st === 'move' && P.alive) {
      const dist = this.c.distanceTo(pc);
      if (this.leapT <= 0 && dist < 80) { this.st = 'air'; this.ft = 0; this.A = this.pos.clone(); this.Bp = new V3(clamp(pc.x + P.vel.x * 0.7, -15, 15), 0, clamp(pc.z + P.vel.z * 0.7, G.gorge.zLo, G.gorge.zHi)); fx.warn(this.Bp.clone(), 10, 1.0, { type: 'fire' }); sfx('jetdive', 20); return; }
      if (this.waveT <= 0 && dist > 16 && dist < 90) {   // a crescent of blade energy: jump, drop or dash through the gap
        this.waveT = this.p2 ? 3.2 : 4.6; this.swing = 0.3; const f = _a.subVectors(pc, this.c).normalize().clone(), rt = new V3(-f.z, 0, f.x).normalize(), tl = Math.random() < 0.5 ? 0.35 : -0.35, d = rt.multiplyScalar(Math.cos(tl)).addScaledVector(_b.set(0, 1, 0), Math.sin(tl)).clone(), at = this.c.clone().addScaledVector(f, 5);
        fx.slash({ c: at, fwd: f, right: d, up: new V3().crossVectors(d, f), R: 9, side: 1, tilt: 0, life: 0.35, color: 0xff3a10, core: 0xffd0a0 }); for (let i = -4; i <= 4; i++) spawnShot({ p: at.clone().addScaledVector(d, i * 1.5).addScaledVector(f, -Math.abs(i) * 0.55), v: f.clone().multiplyScalar(62), dmg: 13, team: 'E', kind: 'ebullet', color: 0xff4a18, w: 0.7, len: 2.6, life: 2.2, label: 'reaper-wave' }); sfx('blade', dist);
      }
    }
    super.update(dt);
  }
}
class Hornet extends Enemy {
  constructor(pos) { super('hornet', 'G_Hornet', pos, C.hornet.hp, 1.9); this.boom = 0.8; this.vel = new V3(0, 0, G.player ? G.player.vel.z : 0); this.off = new V3(rand(-15, 15), rand(-1, 9), rand(-52, -28)); this.gunT = rand(1, 3); this.mslT = rand(4, 9); this.burst = 0; this.ph = Math.random() * 9; this.c.copy(pos); this.yaw = 0; this.moveT = rand(2, 4); }
  die() { if (G.gorge && G.gorge.cutting && G.gorge.cut) { this.dying = true; this.alive = false; G.stats.kills++; G.onKill && G.onKill(this); if (cleave(this)) { this.remove(); return; } } else { this.dying = true; this.alive = false; G.stats.kills++; G.onKill && G.onKill(this); } G.fx.breakup(this.obj, { n: 7, power: 1.2, chain: 1, life: 2.5 }); G.fx.explosion(this.c, 0.7); sfx('boom', this.c.distanceTo(G.player.pos)); this.remove(); }
  update(dt) {
    const P = G.player, S = G.gorge, pc = P.center(new V3()), fx = G.fx; this.ph += dt; this.gunT -= dt; this.mslT -= dt; this.moveT -= dt; if (this.moveT <= 0) { this.moveT = rand(2, 4); this.off.set(rand(-16, 16), rand(-2, 10), S.st === 'run' ? rand(-50, -26) : rand(18, 40) * (Math.random() < 0.7 ? -1 : 1)); }
    const T = _a.set(clamp(this.off.x + Math.sin(this.ph * 0.9) * 3, -17, 17), clamp(pc.y + this.off.y + Math.sin(this.ph * 1.7), 4, 24), clamp(P.pos.z + this.off.z, S.zLo, S.zHi)); _b.subVectors(T, this.pos); const L = _b.length(); _b.multiplyScalar(Math.min(1, L / 9) * 30 / Math.max(L, 0.01)); _b.z += clamp(P.vel.z, -60, 60) * 0.92; if (_b.length() > 66) _b.setLength(66);
    this.vel.lerp(_b, 1 - Math.exp(-3 * dt)); this.pos.addScaledVector(this.vel, dt); this.pos.x = clamp(this.pos.x, -19, 19); this.pos.z = clamp(this.pos.z, S.zLo, S.zHi); this.pos.y = clamp(this.pos.y, 2.5, 26); collideCyl(this.pos, 1.6, 1.5); this.c.copy(this.pos);
    this.yaw += angDiff(Math.atan2(-(pc.x - this.pos.x), -(pc.z - this.pos.z)), this.yaw) * Math.min(1, dt * 6); this.obj.rotation.set(clamp((pc.y - this.pos.y) * 0.02, -0.4, 0.4), this.yaw, clamp(-this.vel.x * 0.02, -0.5, 0.5), 'YXZ'); const w = Math.sin(this.ph * 38) * 0.3; for (let i = 1; i <= 4; i++) { const q = this.n['HN_Wing' + i]; if (q) q.rotation.z = (i % 2 ? -1 : 1) * w; }
    const dist = this.c.distanceTo(pc); if (this.gunT <= 0 && dist < 90) { this.gunT = rand(2.2, 4); if (this.checkLos(1)) this.burst = 4; }
    if (this.burst > 0) { this.bT = (this.bT || 0) - dt; if (this.bT <= 0) { this.bT = 0.1; this.burst--; const mp = this.obj.localToWorld(_c.set(0, -0.7, -2.7)).clone(), sp = 120, v = pc.clone().addScaledVector(P.vel, dist / sp * 0.7).sub(mp).normalize(); v.x += rand(-0.035, 0.035); v.y += rand(-0.035, 0.035); v.multiplyScalar(sp); spawnShot({ p: mp, v, dmg: C.hornet.gun, team: 'E', kind: 'ebullet', color: 0xffc040, w: 0.24, len: 5, life: 1.6 }); sfx('eshot', dist); } }
    if (this.mslT <= 0 && dist < 80 && dist > 18 && P._ent) { this.mslT = rand(8, 13); const mp = this.c.clone(); mp.y -= 0.6; spawnShot({ p: mp, v: new V3(rand(-12, 12), -4, 0).add(_b.subVectors(pc, mp).normalize().multiplyScalar(22)), dmg: C.hornet.msl, team: 'E', kind: 'missile', splash: 3.5, target: P._ent, aim: pc.clone(), life: 4, maxSpeed: 60, turn: 1.7, label: 'hornet-missile' }); sfx('missile', dist); }
  }
}
export function gorgeModel(id) { return cloneKit(id === 'hornet' ? 'G_Hornet' : 'G_Mantis'); }   // codex view

// ------------------------------------------------------------------ HUD
let HUD = null;
function hud() {
  if (HUD) return HUD; const e = document.createElement('div'); e.id = 'gorgeHud'; e.className = 'hidden';
  e.innerHTML = '<div class="gs"><b></b><i></i></div><div class="gc"></div><div class="pr"><i></i></div>';
  const st = document.createElement('style'); st.textContent = `#gorgeHud{position:absolute;inset:0;pointer-events:none;font-family:var(--num);color:#fff}#gorgeHud.hidden{display:none}
    #gorgeHud .gs{position:absolute;left:50%;top:61%;transform:translateX(-50%);text-align:center;letter-spacing:4px;font-size:21px;text-shadow:0 0 12px #ff6a18,0 1px 3px #000;opacity:0}#gorgeHud .gs i{font-style:normal;color:#ffb46a;margin-left:8px}
    #gorgeHud .gc{position:absolute;left:50%;top:27%;transform:translateX(-50%);font-size:40px;font-weight:700;letter-spacing:6px;color:#ffe2b8;text-shadow:0 0 22px #ff5a10,0 2px 6px #000;opacity:0;white-space:nowrap}
    #gorgeHud .pr{position:absolute;left:50%;top:64px;width:240px;margin-left:-120px;height:3px;background:rgba(255,255,255,.16)}#gorgeHud .pr i{display:block;height:100%;background:#ff8a3a}`;
  document.head.appendChild(st); (document.getElementById('hud') || document.body).appendChild(e); HUD = { e, s: e.querySelector('.gs'), sb: e.querySelector('.gs b'), si: e.querySelector('.gs i'), c: e.querySelector('.gc'), p: e.querySelector('.pr i') }; return HUD;
}
function hudStep() { const S = G.gorge, H = hud(); H.sb.textContent = STEP[S.stepShow]; H.si.textContent = '/ 0' + (S.stepShow + 1); if (S.runShow > 0) H.c.textContent = T_('一刀两断') + (S.cutRun > 1 ? ' ×' + S.cutRun : ''); }
export function gorgeHud(dt, play) {
  if (!HUD && !G.gorge) return; const H = hud(), S = G.gorge; H.e.classList.toggle('hidden', !S || !play); if (!S) return;
  S.stepT -= dt; S.runShow -= dt; H.s.style.opacity = clamp(S.stepT * 2.2, 0, 1); H.c.style.opacity = clamp(S.runShow * 2, 0, 1); H.c.style.transform = `translateX(-50%) scale(${1 + 0.35 * clamp((S.runShow - 1.62) * 6, 0, 1)})`;
  const p = G.player; H.p.style.width = clamp((C.start - p.pos.z) / (C.start - C.bossZ), 0, 1) * 100 + '%';
}
export function gorgeStatus() { const S = G.gorge; if (!S) return ''; const n = G.enemies.filter((e) => e.alive && !e.dying).length; return S.st === 'boss' ? T_('击破「收割者」') : S.st === 'fight' ? T_`清空封锁线 ${S.i + 1}/3 · 剩余 ${n}` : S.i < 3 ? T_`突进 · 距离封锁线 ${Math.max(0, Math.round(G.player.pos.z - C.gates[S.i]))} m` : T_('突进 · 直达峡谷尽头'); }

// ------------------------------------------------------------------ mission
const SQUADS = [[{ mantis: 2, hornet: 2 }, { mantis: 2, hornet: 3 }], [{ mantis: 3, hornet: 2 }, { mantis: 3, hornet: 4 }], [{ mantis: 4, hornet: 2 }, { mantis: 4, hornet: 4 }]];
function spawnSquad(Q, gate) {
  for (let k = 0; k < Q.mantis; k++) { const e = new Mantis(new V3((k - (Q.mantis - 1) / 2) * 8.5, k % 2 ? 14 : 0, gate + 14 + (k % 2) * 6)); e.atkT = 1 + k * 0.9; }
  for (let k = 0; k < Q.hornet; k++) new Hornet(new V3(rand(-14, 14), rand(14, 22), gate + rand(12, 26)));
}
// the heat sword: a dark steel body between two glowing edges, along -Z from the emitter
let SWORD = null;
function makeSword() {
  if (!SWORD) {
    const ex = (pts, t) => { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2).rotateY(Math.PI / 2); };
    SWORD = { body: mergeGeometries([ex([[0.1, -0.3], [4.7, -0.24], [5.6, 0.1], [4.5, 0.3], [0.5, 0.36], [0.1, 0.24]], 0.13), ex([[0, -0.44], [0.32, -0.38], [0.36, 0.42], [0, 0.52]], 0.3)]),
      edge: mergeGeometries([ex([[0.4, -0.44], [4.75, -0.37], [5.95, 0.12], [5.6, 0.1], [4.7, -0.22], [0.4, -0.28]], 0.07), ex([[0.9, 0.34], [4.5, 0.28], [4.6, 0.33], [0.9, 0.42]], 0.06), ex([[0.7, -0.02], [3.9, 0.02], [4.1, 0.06], [0.7, 0.08]], 0.15)]),
      bm: new THREE.MeshStandardMaterial({ color: 0x6d747e, roughness: 0.34, metalness: 0.6, emissive: 0x3a1204 }), em: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a1a).multiplyScalar(2.7) }) };
  }
  const g = new THREE.Group(), a = new THREE.Mesh(SWORD.body, SWORD.bm); a.castShadow = true; g.add(a, new THREE.Mesh(SWORD.edge, SWORD.em)); return g;
}
// ------------------------------------------------------------------ high-detail player mech (hero.glb, build_hero.py)
// Worn over the player's own mech for this mission only: the standard meshes stay in place but hidden, the hero's
// groups hang on the same nodes, so pivots, animation, weapon mounts, stats and parts bonuses are untouched.
// doffHero() puts everything back. Quick-boost afterimages copy every vertex, so they use the hidden standard meshes.
// canyon-only glare control. A blast light next to metal gives highlights in the hundreds, which bloom then spreads over the
// whole screen; and fireballs right in front of the lens stack up to white. Bloom input is soft-limited and big additive
// sprites are thinner, more so near the camera. calmGlare returns the undo.
function calmGlare() {
  const B = G.bloom, A = G.fx.add && G.fx.add.pts, undo = [];
  if (B && B.materialHighPassFilter) {
    const old = B.materialHighPassFilter, m = new THREE.ShaderMaterial({ vertexShader: old.vertexShader, fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 defaultColor; uniform float defaultOpacity, luminosityThreshold, smoothWidth; varying vec2 vUv;
      void main(){
        vec4 t = texture2D(tDiffuse, vUv); t.rgb = min(t.rgb, vec3(1000.0)); float k = max(t.r, max(t.g, t.b)), e = max(0.0, k - 4.0);
        float a = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, luminance(t.rgb));
        t.rgb *= (k - e + e / (1.0 + e / 3.0)) / max(k, 1e-4);
        gl_FragColor = mix(vec4(defaultColor, defaultOpacity), t, a);
      }` });
    m.uniforms = old.uniforms; B.materialHighPassFilter = m; undo.push(() => { B.materialHighPassFilter = old; m.dispose(); });
  }
  const NEAR = 'smoothstep(0.15, 0.15 + vSize * 0.6, d);';
  if (A && A.material.fragmentShader.includes(NEAR)) {
    const old = A.material, m = new THREE.ShaderMaterial({ vertexShader: old.vertexShader, fragmentShader: old.fragmentShader.replace(NEAR, NEAR + ' a *= mix(1.0, 0.42 * mix(0.25, 1.0, smoothstep(vSize * 0.8, vSize * 2.8, d)), amt);'), transparent: true, depthWrite: false, blending: old.blending });
    m.uniforms = old.uniforms; A.material = m; undo.push(() => { A.material = old; m.dispose(); });
  }
  return () => undo.forEach((f) => f());
}
// standard weapon kit -> high-detail model in hero.glb (build_hero.py); same origin and muzzle point
const HERO_GUNS = { S_Missile: 'Pod', W_Rifle: 'Rifle', W_Gatling: 'Gatling', W_Shotgun: 'Shotgun', W_Rail: 'Rail', W_Grenade: 'Grenade', W_Coil: 'Coil', S_Cannon: 'Cannon', S_Laser: 'Laser', S_Rockets: 'Rockets', W_Flak: 'Flak', W_Flamer: 'Flamer', W_Cryo: 'Cryo', W_Melter: 'Melter', W_Concuss: 'Concuss', S_Drones: 'Drones', S_Emp: 'Emp', S_Cluster: 'Cluster', S_Shield: 'Shield' };
const BORROWED = ['marksman', 'reverb', 'hose', 'slugger', 'cadence', 'starshell', 'kcap'];   // these fire from another weapon's body, so its lettering is hidden
function wearHero(p) {
  if (!KIT.G_Hero || !KIT.Mech) return null;
  const W = { p, old: [], add: [], pos: [], legKind: p.legKind, wheels: p.wheels, spinners: p.spinners, quadLegs: p.quadLegs, flames: [], docks: [] }, hero = cloneKit('G_Hero'), std = nodes(KIT.Mech), P = PALETTES[p.paletteKey] || PALETTES.vanguard;
  const c = new THREE.Color(P.Armor), dark = c.r * 0.3 + c.g * 0.55 + c.b * 0.15 < 0.2;
  recolor(hero, { HArmor: P.Armor, HArmor2: P.Armor2, HAccent: P.Accent, HMark: dark ? '#c4c8cf' : '#3a3e45', ...(P.Visor ? { HVisor: P.Visor, HVisorEmit: P.VisorEmit } : {}) }, 'hero|' + p.paletteKey, true);
  const mounts = new Set(); for (const sl of Object.values(p.slots)) for (const m of sl.models) mounts.add(m);
  for (const f of p.flames) mounts.add(f.f);
  const hide = (o) => { for (const ch of o.children) { if (mounts.has(ch)) continue; if (ch.isMesh) { if (ch.visible) { W.old.push(ch); ch.visible = false; } } else hide(ch); } };
  hide(p.body);
  for (const g of [...hero.children]) {
    const at = g.position.clone();
    if (g.name.startsWith('HP_')) { const n = p.n[g.name.slice(3)]; if (n) { W.pos.push([n, n.position.clone(), n.visible]); n.position.copy(at); } continue; }
    const k = g.name.slice(3), n = p.n[k]; if (!n) continue;
    if (std[k]) { W.pos.push([n, n.position.clone(), n.visible]); if (k !== 'M_Hips') n.position.copy(std[k].position); n.visible = true; }   // undo part pivots (treads, reverse joints)
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); n.add(g); W.add.push(g);
  }
  hero.traverse((o) => { const m = o.material; if (!o.isMesh || m.userData.heroLit) return; m.userData.heroLit = true; if (/^HArmor|^HAccent/.test(m.name)) m.color.multiplyScalar(1.3); });   // the canyon is dark: keep the paint readable
  const paint = (o) => recolor(o, { HArmor: P.Armor, HArmor2: P.Armor2, HAccent: P.Accent, HMark: dark ? '#c4c8cf' : '#3a3e45' }, 'hero|' + p.paletteKey, true);
  W.paint = paint;
  for (const sl of [p.slots.L, p.slots.S]) if (sl) for (const m of sl.models) {   // matching high-detail weapons; anything not listed keeps its standard model
    const k = 'G_' + HERO_GUNS[(m.name || '').replace(/^Kit_/, '')]; if (!KIT[k]) continue;
    hide(m); const g = cloneKit(k); paint(g); m.add(g); W.add.push(g); if (BORROWED.includes(sl.key)) g.traverse((o) => { if (o.isMesh && /^HMark/.test(o.material.name)) o.visible = false; });
    if (k === 'G_Drones' && KIT.G_Drone) { const d = cloneKit('G_Drone'); paint(d); d.position.set(0, 0.8, -0.05); g.add(d); W.docks.push([m, m._dock]); m._dock = d; }   // the docked drone hides while its twin is out
    if (sl.spin && KIT.G_Barrels) { const ax = new THREE.Group(), b = cloneKit('G_Barrels'); paint(b); b.rotation.x = -Math.PI / 2; ax.position.set(0, 0, -0.75); ax.add(b); g.add(ax); W.spin = [sl, sl.spin]; sl.spin = ax; }   // built along +y, laid along the bore; the holder turns about z like the standard G_Spin
  }
  const sl = p.slots.R; if (sl && sl.blade && KIT.G_Sword) { if (G.gorge.sword) G.gorge.sword.visible = false; const g = cloneKit('G_Sword'); paint(g); sl.blade.add(g); W.sword = g; }
  p.legKind = 'std'; p.wheels = []; p.spinners = []; p.quadLegs = [];
  for (const f of p.flames) { W.flames.push([f, f.size, f.f.rotation.x]); f.size *= f.back ? 1.45 : 1.1; f.f.children.forEach((c, i) => { c.material.uniforms.uC.value.set(i ? 0x9cc0ff : 0x4a86ff).multiplyScalar(i ? 0.7 : 0.75); c.material.uniforms.uCore.value.set(i ? 0xf0f6ff : 0xa8caff).multiplyScalar(i ? 1.9 : 1.1); }); if (f.back) f.f.rotation.x = -0.12; }
  const fx = G.fx, ghost = fx.ghost; W.fx = fx;
  fx.ghost = (root, o) => { if (root !== p.root) return ghost.call(fx, root, o); for (const g of W.add) g.visible = false; for (const m of W.old) m.visible = true; ghost.call(fx, root, o); for (const g of W.add) g.visible = true; for (const m of W.old) m.visible = false; };
  return W;
}
function doffHero(W) {   // the plume colours stay: a mech is rebuilt for every sortie
  if (!W) return; const p = W.p; if (W.sword) W.sword.removeFromParent(); delete W.fx.ghost; if (W.spin) W.spin[0].spin = W.spin[1]; for (const [m, d] of W.docks) m._dock = d; for (const g of W.add) g.removeFromParent(); for (const m of W.old) m.visible = true;
  for (const [n, at, v] of W.pos) { n.position.copy(at); n.visible = v; } for (const [f, z, rx] of W.flames) { f.size = z; f.f.rotation.x = rx; }
  p.legKind = W.legKind; p.wheels = W.wheels; p.spinners = W.spinners; p.quadLegs = W.quadLegs;
}
export function startGorge(api) {   // api: { run, banner, hint, bossBar, repair, bossHp }
  const p = G.player, S = G.gorge = { api, st: 'run', i: 0, packT: 3.5, zHi: C.z0 - 14, zLo: C.gates[0] + 8, tokens: 0, halves: [], cuts: 0, hits: 0, taken: 0, best: 0, step: 2, lastCut: -9, lastKill: -9, cutRun: 0, stepShow: 0, stepT: 0, runShow: 0, flyK: 0, lean: 0, bank: 0, slowT: 0, slowK: 1, mc: null, mcAt: -9, inkAt: -9, cut: null, cutting: false, swing: 0, lampT: 0, slash: gorgeCut, winT: 0 };
  api.run.wave = 0; api.run.breakT = 0; p.pos.set(0, 0, C.start); FLY.who = p; FLY.v = C.fly; FLY.top = C.top; FLY.lim = C.lim;
  const w = G.pw.R; if (w && w.d.type === 'blade') { w.d = Object.assign({}, w.d, { lunge: C.lunge, cost: 0 }); }
  const sl = p.slots.R;
  if (sl && sl.blade) {
    sl.models[0].traverse((o) => { if (o.isMesh && o.material.emissive && o.material.emissive.getHex()) { o.material = o.material.clone(); (S.bladeMats = S.bladeMats || []).push(o.material); o.material.color.set(0xffc080); o.material.emissive.set(0xff6a18); o.material.emissiveIntensity = 1.6; } });
    for (const o of sl.blade.children) o.visible = false; S.sword = makeSword(); sl.blade.add(S.sword);
  }
  S.hero = wearHero(p); S.calm = calmGlare();
  if (SCN) for (const g of SCN.gates) closeGate(g);
  hud();
}
function closeGate(g) { g.open = false; g.k = 1; g.g.visible = true; g.mt.opacity = 1; if (!g.solid) { addSolid(0, g.z, 44, 0.8, 34, 0, 'gate'); g.solid = solids[solids.length - 1]; } }
function openGate(g) { g.open = true; if (g.solid) { const i = solids.indexOf(g.solid); if (i >= 0) solids.splice(i, 1); g.solid = null; } }
export function clearGorge() {
  const S = G.gorge; FLY.who = null; if (!S) return; doffHero(S.hero); S.hero = null; if (S.calm) S.calm(); for (const h of S.halves) dropHalf(h); S.halves.length = 0; if (S.bladeMats) for (const m of S.bladeMats) m.dispose();
  if (SCN) for (const g of SCN.gates) { openGate(g); g.g.visible = false; } G.gorge = null; if (HUD) HUD.e.classList.add('hidden');
}
export function gorgeTime(dt) { const S = G.gorge; if (S.slowT > 0) { S.slowT -= dt; return dt * S.slowK; } return dt; }
export function gorgeLogic(dt) {
  const S = G.gorge, p = G.player; if (!S || !SCN) return; const { run, banner, hint } = S.api; updateHalves(dt); lampLights(dt);
  if (S.hero && S.hero.docks.length) for (const m of G.minis) if (m.owner === p && !m.pack && !m.hi) { m.hi = true; m.obj.traverse((o) => { if (o.isMesh) o.visible = false; }); const g = cloneKit('G_Drone'); S.hero.paint(g); m.obj.add(g); }   // launched drones match the docked one
  for (const g of SCN.gates) if (g.g.visible) { g.k += ((g.open ? 0 : 1) - g.k) * (1 - Math.exp(-7 * dt)); const f = g.open ? (Math.random() < 0.4 ? 0 : 1) : 0.85 + 0.15 * Math.sin(G.time * 30); g.mt.opacity = g.k * f; g.film.material.opacity = 0.1 * g.k; g.bars.forEach((b, i) => { b.scale.y = b.scale.z = 0.7 + 0.6 * Math.abs(Math.sin(G.time * 3 + i)); }); if (g.open && g.k < 0.02) g.g.visible = false; }
  const w = G.wing; if (w && w.pos && w.alive && Math.abs(w.pos.z - p.pos.z) > 70) { w.pos.set(clamp(p.pos.x + 7, -16, 16), p.pos.y + 1, p.pos.z + 9); if (w.vel) w.vel.copy(p.vel); }   // the wingman keeps up
  if (run.won) { run.deathT -= dt; return; }
  const left = G.enemies.filter((e) => e.alive && !e.dying), gate = C.gates[S.i];
  if (S.st === 'run') {
    if (S.i > 0 && p.pos.z > S.zHi) S.zHi = Math.max(S.zHi, p.pos.z);
    S.packT -= dt; const d = p.pos.z - (S.i < 3 ? gate : C.bossZ);
    for (const e of left) if (e.pos.z > p.pos.z + 75) { G.fx.warpOut(e.obj, e.c, 0xff6a3a); e.alive = false; e.remove(); }   // outrun: it gives up
    if (S.i > 0 && !S.mid && d < 290 && d > 200) { S.mid = true; for (let k = 0; k < S.i; k++) new Mantis(new V3((k - (S.i - 1) / 2) * 12, 12, p.pos.z - 95 - k * 8)); hint(T_('螳螂机拦截 · 迎面劈开它，或者直接甩掉'), 2.6); }
    if (S.packT <= 0 && d > 110 && left.length < 5) { S.packT = 6.5; for (let k = 0; k < 2 + Math.min(1, S.i); k++) new Hornet(new V3(rand(-15, 15), rand(9, 20), Math.max(S.zLo + 4, p.pos.z - rand(80, 105)))); }
    if (S.i < 3 && d < 88) {
      S.st = 'fight'; S.sub = 0; S.zHi = Math.min(C.z0 - 14, gate + 130); run.wave = S.i; spawnSquad(SQUADS[S.i][0], gate);
      banner(T_`封锁线 ${S.i + 1}`, [T_('螳螂机会蓄力冲斩 · 抢先挥刀能打断它'), T_('连按挥刀三段：斩击、上挑、终结'), T_('最后一道激光门 · 四台螳螂机')][S.i], false); sfx('wave');
    } else if (S.i >= 3 && p.pos.z < C.bossZ + 60) {
      S.st = 'boss'; S.zHi = C.bossZ + 110; S.zLo = C.z1 + 22; const b = new Reaper(new V3(0, 0, C.bossZ - 60), S.api.bossHp); G.boss = b; G.bosses = [b]; S.api.bossBar(b.B.name); run.wave = 3; run.finalOn = true;
      banner(b.B.name, T_('三段连斩能让它失去平衡 · 刀光弧从缺口钻过去'), true); sfx('alarm');
    }
  } else if (S.st === 'fight') {
    if (left.length <= 1 && S.sub === 0) { S.sub = 1; spawnSquad(SQUADS[S.i][1], gate); hint(T_('第二梯队出击'), 2); sfx('warn', 10); }
    else if (!left.length) {
      const g = SCN.gates[S.i]; openGate(g); G.fx.flash(new V3(0, 10, g.z), 0xff5020, 60, 60, 0.4); sfx('shieldbreak', 20); S.api.repair(0.18); S.i++; S.mid = false; S.st = 'run'; S.packT = 2.2; S.zLo = S.i < 3 ? C.gates[S.i] + 8 : C.z1 + 22;
      banner(T_('激光门已解除'), S.i < 3 ? T_('按住推进沿峡谷飞向下一道封锁线 · 准星抬高就会爬升') : T_('全速前进 · 峡谷尽头有大家伙'), false); sfx('wave');
    }
  } else if (S.st === 'boss' && G.boss && !G.boss.alive) {
    for (const e of left) { G.fx.explosion(e.c, 0.8); e.alive = false; e.remove(); }
    run.won = true; run.deathT = 4.6; banner('MISSION COMPLETE', T_`峡谷已打通 · 劈开 ${S.cuts} 台敌机 · 最长连斩 ×${S.best}`, false); sfx('wave');
  }
}
// the floodlights and deck strips nearest to you light the mechs through the shared virtual lights
function lampLights() {
  const L = G.fx.vlSrc, z = G.player.pos.z; if (!L || L.length > 200) return;
  for (const [s, off] of [[1, 7.5], [-1, 2.5]]) { const k = Math.round((z - off) / 10); L.push(s * 19.5, 9.5, k * 10 + off, 40, 0xffa050, 1.0); }
  L.push(0, 27, z - 14, 34, 0xffc890, 0.42);
}

// ------------------------------------------------------------------ flight pose and camera
export function gorgePose(p, dt) {
  const S = G.gorge, n = p.n, sp = Math.hypot(p.vel.x, p.vel.z), fast = !p.grounded && (p.boosting || p.lungeT > 0) && sp > 26; S.flyK += ((fast ? 1 : 0) - S.flyK) * (1 - Math.exp(-(fast ? 5 : 7) * dt)); S.swing = Math.max(0, S.swing - dt);
  const c = Math.cos(p.legYaw), s = Math.sin(p.legYaw), vr = p.vel.x * c - p.vel.z * s, vf = -(p.vel.x * s + p.vel.z * c), dy = S.py === undefined ? 0 : angDiff(p.legYaw, S.py) / Math.max(dt, 1e-3); S.py = p.legYaw;
  const lean = clamp(vf / C.fly, -0.4, 1) * (S.swing > 0 ? 0.42 : 1.02) * S.flyK, bank = clamp(-vr * 0.016 + dy * 0.22, -0.75, 0.75) * S.flyK; S.lean += (lean - S.lean) * (1 - Math.exp(-9 * dt)); S.bank += (bank - S.bank) * (1 - Math.exp(-6 * dt));
  const B = p.body, k = S.flyK, h = 3.1; B.rotation.set(-S.lean, 0, S.bank, 'YXZ'); _a.set(0, -h, 0).applyEuler(B.rotation); B.position.set(_a.x, h + _a.y, _a.z);
  const mix = (o, x) => { if (o) o.rotation.x += (x - o.rotation.x) * k; };
  if (p.legKind === 'std' || p.legKind === 'marrow' || !p.legKind || p.legKind === 'rev') { const f = Math.sin(G.time * 5) * 0.04, rv = p.legKind === 'rev' ? -1 : 1; mix(n.M_ThighL, 0.12 + f); mix(n.M_ThighR, -0.22 - f); mix(n.M_ShinL, -0.42 * rv); mix(n.M_ShinR, -0.2 * rv); mix(n.M_FootL, -0.55); mix(n.M_FootR, -0.6); }
  if (n.M_Head) n.M_Head.rotation.x += S.lean * 0.62;
  if (n.M_Torso) n.M_Torso.rotation.x += S.lean * 0.14;
  for (const q of ['L', 'R']) { const a = n['M_Arm' + q], sl = p.slots[q]; if (!a || (sl && sl.slashT > 0)) continue; if (sl && sl.blade) { mix(a, -0.75); a.rotation.z += (q === 'L' ? -0.28 : 0.28) * k; } else a.rotation.x += S.lean * 0.55; }
  p.light.intensity *= 1 - 0.6 * k;
  for (const f of p.flames) if (f.f.visible) { const e = f.back ? 1 + 2.4 * k : 1 + 0.6 * k; f.f.scale.y *= e; if (S.hero && f.back) f.f.rotation.x = -0.12 - 0.34 * k; f.f.scale.x *= 1 + 0.25 * k; f.f.scale.z *= 1 + 0.25 * k; }
  const sl = p.slots.R; if (sl && sl.blade) { const l = Math.max(sl.bladeLv, 0.62); sl.blade.scale.set(1.25, 1.25, 0.7 + 0.55 * l); }
  if (k > 0.5 && sp > 45) { G.fx.kickBlur(0.16); if (p.pos.y < 6 && Math.random() < 0.7) G.fx.emit('smoke', { x: p.pos.x + rand(-2, 2), y: 0.4, z: p.pos.z + 2, vx: rand(-9, 9), vy: rand(1, 4), vz: 6, life: 0.6, s0: 0.8, s1: 3, c0: 0x7f8c98, a0: 0.1 }); }
}
export function gorgeCamera(camera, dt, viewFov) {
  const S = G.gorge, p = G.player; S.camK = (S.camK || 0) + (S.flyK - (S.camK || 0)) * (1 - Math.exp(-3.5 * dt)); const k = S.camK;
  camera.getWorldDirection(_a); _b.copy(_a).negate(); const w = raySolids(camera.position, _b, 5.5, true); camera.position.addScaledVector(_a, -Math.min(5, Math.max(0, w.t - 0.5)) * k); camera.position.y = Math.max(0.6, camera.position.y);
  S.roll = (S.roll || 0) + (S.bank * 0.32 - (S.roll || 0)) * (1 - Math.exp(-5 * dt)); camera.rotateZ(S.roll); let fov = viewFov + 13 * k;
  if (S.mc) {
    const m = S.mc; m.t += dt; const u = m.t / m.life; if (u >= 1) S.mc = null; else {
      const wt = 1 - THREE.MathUtils.smoothstep(u, 0.78, 1), mid = _c.copy(m.mid).addScaledVector(m.fwd, 2.5 * u);
      _d.copy(m.ax).addScaledVector(m.fwd, 0.32 - 0.5 * u).setY(0.14).normalize(); const hit = raySolids(mid, _d, m.R, true), R = Math.max(6, Math.min(m.R, hit.t - 1)); _e.copy(mid).addScaledVector(_d, R); if (_e.y < 1) _e.y = 1;
      const q0 = camera.quaternion.clone(); camera.position.lerp(_e, wt); camera.lookAt(mid); const q1 = camera.quaternion.clone(); camera.quaternion.copy(q0).slerp(q1, wt); fov += (54 - fov) * wt;
    }
  }
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

// ------------------------------------------------------------------ autopilot (tests and attract mode)
export function gorgeAuto(dt, cam, st) {
  const S = G.gorge, p = G.player, A = { f: 0, s: 0, boost: false, qboost: false, jump: false, hover: false, b0: false, b2: false, e: false, od: true }, c = p.center(new V3());
  let t = null, bd = 1e9; for (const e of G.enemies) if (e.alive && !e.dying) { const d = e.c.distanceTo(p.pos); if (d < bd) { bd = d; t = e; } }
  const go = S.st === 'run' && (!t || bd > 55), at = go ? _a.set(Math.sin(G.time * 0.6) * 9, 9 + 5 * Math.sin(G.time * 0.43), p.pos.z - 60) : t ? _a.copy(t.c) : _a.set(0, 6, p.pos.z - 40);
  const yaw = Math.atan2(-(at.x - c.x), -(at.z - c.z)), pit = Math.atan2(at.y - c.y, Math.hypot(at.x - c.x, at.z - c.z)); cam.yaw += angDiff(yaw, cam.yaw) * Math.min(1, dt * 6); cam.pitch += (clamp(pit, -0.5, 0.7) - cam.pitch) * Math.min(1, dt * 6);
  st.gT = (st.gT || 0) - dt; if (st.gT <= 0) { st.gT = rand(0.8, 1.8); st.gS = Math.random() < 0.5 ? 1 : -1; }
  if (go) { A.f = 1; A.boost = true; return A; }
  if (!t) return A; A.b2 = bd < 120; A.e = bd > 12; A.b0 = bd < 34; A.s = st.gS; A.f = bd > 24 ? 1 : bd < 9 ? -0.6 : 0.2; A.boost = bd > 40 || (S.st === 'run' && bd > 22);
  if (t.st === 'dash' && bd < 20 && Math.random() < 0.05) A.qboost = A.boost = true;
  return A;
}
export const GORGE_ENEMIES = { Mantis, Hornet, Reaper };
