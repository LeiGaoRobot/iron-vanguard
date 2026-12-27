// Kit loading, cloning, recolouring and static baking.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export const KIT = {};

// Surface wear for kit materials: object-space smudge noise (moves with the part), matching roughness breakup and a
// little ground dust on whatever sits near y = 0. Glow materials are left clean. Material.clone() drops
// onBeforeCompile, so recolour copies get it re-applied.
const WEAR_PARS = `varying vec3 vKO; varying float vKY;
  float kh(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float kn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(kh(i), kh(i + vec3(1,0,0)), f.x), mix(kh(i + vec3(0,1,0)), kh(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(kh(i + vec3(0,0,1)), kh(i + vec3(1,0,1)), f.x), mix(kh(i + vec3(0,1,1)), kh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
// Mech armour (panel = true): plate seams on a metric grid in the part's own frame (vKL = local position times the
// part's world scale, so seams keep a constant size on stretched boxes and move with the part), per-plate tone
// variation and a few dark access hatches. Seam spacing ~0.46 x 0.36 m, staggered rows, some plates merged.
const PANEL_FRAG = `
        vec3 kpN = abs(normalize(vKN));
        vec2 kpU = kpN.x > kpN.y && kpN.x > kpN.z ? vKL.yz : (kpN.y > kpN.z ? vKL.xz : vKL.xy);
        kpU += vec2(kh(floor(vKS * 31.0)), kh(floor(vKS * 53.0) + 2.0)) * 0.37;
        vec2 kpG = kpU / vec2(0.46, 0.36);
        float kpR = floor(kpG.y);
        kpG.x += kh(vec3(kpR, 7.0, 3.0)) * 0.9;
        vec2 kpI = floor(kpG), kpF = fract(kpG);
        float kpH = kh(vec3(kpI, kpR * 0.37 + 1.7));
        vec2 kpD = min(kpF, 1.0 - kpF) * vec2(0.46, 0.36);
        float kpX = kh(vec3(kpI + vec2(0.5, 0.0), 9.1)) < 0.35 ? 1.0 : kpD.x;
        float kpE = min(kpX, kpD.y);
        float kpW = max(fwidth(kpU.x), fwidth(kpU.y));
        float kpL = 1.0 - smoothstep(0.004, 0.004 + kpW * 1.2, kpE);
        float kpB = (1.0 - smoothstep(0.0, 0.03 + kpW, kpE)) * 0.5;
        vec2 kpC = abs(kpF - vec2(0.5)) * vec2(0.46, 0.36);
        float kpV = kpH > 0.93 ? (1.0 - smoothstep(0.07, 0.075 + kpW, max(kpC.x, kpC.y * 1.6))) : 0.0;
        diffuseColor.rgb *= (0.955 + 0.09 * kpH) * (1.0 - 0.5 * kpL - 0.08 * kpB) * (1.0 - 0.45 * kpV);
        kpSeam = max(kpL, kpV);`;
// Camouflage over the primary armour (CAMO 1 digital, 2 tiger, 3 splinter, 4 hex) in the same per-part face frame
// as the seams. uCa = second tone (the palette's Armor2), uCb = dark tone; applied as a ratio to the base colour so
// the wear, seam and tone variation already multiplied into diffuseColor survive.
const CAMO_FRAG = `
        vec2 kcU = kpU; float kcA = 0.0, kcB = 0.0;
#if CAMO == 1
        vec2 kcP = floor(kcU / 0.1);
        float kcN = kn(vec3(kcP * 0.17, 1.3)) * 0.72 + kh(vec3(kcP, 4.1)) * 0.28;
        kcA = step(0.47, kcN); kcB = step(0.63, kcN);
#elif CAMO == 2
        float kcS = sin(dot(kcU, vec2(2.4, 6.2)) + kn(vec3(kcU * 1.3, 2.7)) * 6.0);
        float kcF = fwidth(kcS);
        kcB = smoothstep(0.45 - kcF, 0.45 + kcF, kcS) * step(0.3, kn(vec3(kcU * 0.9, 8.1)));
#elif CAMO == 3
        vec2 kr1 = mat2(0.8, 0.6, -0.6, 0.8) * kcU / 0.5, kr2 = mat2(0.34, -0.94, 0.94, 0.34) * kcU / 0.37;
        float kcN = kh(vec3(floor(kr1), 5.0)) * 0.62 + kh(vec3(floor(kr2), 6.0)) * 0.38;
        kcA = step(0.42, kcN); kcB = step(0.7, kcN);
#elif CAMO == 4
        vec2 kq = kcU / 0.16, kr = vec2(1.0, 1.7320508), kh2 = kr * 0.5;
        vec2 ka = mod(kq, kr) - kh2, kb = mod(kq - kh2, kr) - kh2;
        vec2 kg = dot(ka, ka) < dot(kb, kb) ? ka : kb, kag = abs(kg);
        float ke = 0.5 - max(dot(kag, vec2(0.5, 0.8660254)), kag.x), kfw = fwidth(kq.x) * 1.2;
        kcA = step(0.62, kh(vec3(floor((kq - kg) * 2.0 + 0.5), 7.0)));
        kcB = (1.0 - smoothstep(0.035, 0.035 + kfw, ke)) * 0.85;
#endif
        vec3 kcBase = max(diffuse, vec3(0.012));
        vec3 kcT = mix(vec3(1.0), uCa / kcBase, kcA);
        diffuseColor.rgb *= mix(kcT, uCb / kcBase, kcB);`;
// weather on every kit model (mechs, enemies, props): x = wet (rain, surf: darker, glossy, running streaks), y = snow (settles
// on upward faces), z = dust (a sandy coat, heavier low down), w = time. WEAR_WXC = dust colour. Set per environment by main.
export const WEAR_WX = { value: new THREE.Vector4(0, 0, 0, 0) };
export const WEAR_WXC = { value: new THREE.Color(0xb89a70) };   // separate export: build_dist only picks up the first name of a multi-declaration export
// weather builds up over a sortie: x = wet, y = snow, z = dust, each 0..1 (fx.update ramps it from the mission start)
export const WEAR_K = { value: new THREE.Vector3(1, 1, 1) };
// virtual point lights (projectiles, muzzle flashes, beams) shared by every kit and building material: view-space
// position + range in uVL, colour x intensity in uVC, how many are live in uVN. Filled by fx.update each frame.
export const VLIGHT = { uVL: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uVC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uVN: { value: 0 } };
export const VL_PARS = `uniform vec4 uVL[8]; uniform vec3 uVC[8]; uniform int uVN;`;
export const VL_FRAG = `
  { vec3 vlP = -vViewPosition;
    for (int i = 0; i < 8; i++) {
      if (i >= uVN) break;
      vec4 L = uVL[i]; vec3 d = L.xyz - vlP; float dl = length(d), a = clamp(1.0 - dl / L.w, 0.0, 1.0);
      if (a <= 0.0) continue;
      reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * uVC[i] * (a * a) * (0.2 + 0.8 * max(dot(normal, d / max(dl, 1e-3)), 0.0));
    } }`;
// snow / sand dents: a top-down height map of mech prints and track grooves over the arena (fx.dentStamp writes it,
// the ground shader in world.js darkens and bends its normal there). uDB = min x, min z, size (m), on.
export const DENT = (() => {
  const N = 512, data = new Uint8Array(N * N), tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { N, data, tex, uD: { value: tex }, uDB: { value: new THREE.Vector4(-180, -180, 360, 0) }, dirty: false };
})();
// foliage (leaves, vines, bark) sways in the wind and is pushed flat by thruster wash and blasts: uPush = world x, z,
// radius, strength; uWind = wind x, z, gust strength, time
export const FOLI = { uPush: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uWind: { value: new THREE.Vector4(0.7, 0.3, 0.5, 0) } };
const FOLI_MATS = { Leaf: 1, Leaf2: 1, Vine: 1, Bark: 0.25, Hay: 0.15 };
const FOLI_VERT = `
  { vec4 fW = modelMatrix * vec4(transformed, 1.0); float fh = max(0.0, fW.y - 0.2) * FOLI_K;
    if (fh > 0.0) {
      float ph = dot(fW.xz, vec2(0.071, 0.053));
      vec2 sway = uWind.xy * (sin(uWind.w * 1.7 + ph) * 0.6 + sin(uWind.w * 3.1 + ph * 2.3) * 0.25 + 0.35) * uWind.z * 0.045 * fh;
      for (int i = 0; i < 6; i++) {
        vec4 P = uPush[i]; if (P.w <= 0.0) continue;
        vec2 dv = fW.xz - P.xy; float dd = length(dv), k = 1.0 - smoothstep(P.z * 0.25, P.z, dd);
        sway += dv / max(dd, 0.3) * k * P.w * 0.11 * fh;
      }
      float sl = length(sway); if (sl > 0.45 * fh) sway *= 0.45 * fh / sl;
      fW.xz += sway; fW.y -= dot(sway, sway) * 0.35 / max(fh, 0.5);
      transformed = (inverse(modelMatrix) * fW).xyz;
    } }`;
// per-mech extras (owned materials only, see ownMats): scars in the mech root's frame (xyz, radius; negative radius =
// a burn instead of a dent), root world inverse, barrel heat (muzzle world pos + heat 0..1) and barrel axis per arm
const MX_PARS = `uniform vec4 uScar[12]; uniform int uScN; uniform mat4 uScM; uniform vec4 uHt[2]; uniform vec3 uHa[2]; varying vec3 vKW;`;
const MX_FRAG = `
        vec3 mxR = (uScM * vec4(vKW, 1.0)).xyz; float mxB = 0.0, mxD = 0.0, mxM = 0.0;
        for (int i = 0; i < 12; i++) {
          if (i >= uScN) break;
          vec4 s = uScar[i]; float r = abs(s.w);
          float da = abs(mod(atan(mxR.x, mxR.z) - atan(s.x, s.z) + 3.14159, 6.28318) - 3.14159);   // projected from the mech's axis
          float dd = length(vec2(da * max(length(mxR.xz), 0.45), mxR.y - s.y)) / r;
          float nz = kn(mxR * 9.0 + float(i) * 3.7) * 0.55 + kn(mxR * 23.0) * 0.25;
          float sk = 1.0 - smoothstep(0.3, 1.0, dd + (nz - 0.4) * 0.7);
          if (s.w < 0.0) mxB = max(mxB, sk);
          else { mxD = max(mxD, sk * smoothstep(0.25, 0.6, dd)); mxM = max(mxM, 1.0 - smoothstep(0.2, 0.42, dd + (nz - 0.4) * 0.3)); }
        }
        diffuseColor.rgb *= (1.0 - 0.85 * mxB) * (1.0 - 0.55 * mxD);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.47), mxM * 0.85);
        float mxH = 0.0;
        for (int i = 0; i < 2; i++) {
          vec4 h = uHt[i]; if (h.w <= 0.01) continue;
          vec3 q = vKW - h.xyz; float al = -dot(q, uHa[i]), rad = length(q + uHa[i] * al);
          mxH = max(mxH, h.w * (1.0 - smoothstep(0.25, 0.6, rad)) * smoothstep(2.4, 0.0, al) * step(-0.25, al));
        }`;
const WX_FRAG = `
        vec4 uWb = vec4(uWx.xyz * uWk, uWx.w);
        float kxS = uWb.y * smoothstep(0.3, 0.75, vKU + (kn(vKO * 3.1) - 0.5) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), kxS * 0.88);
        float kxD = uWb.z * (0.4 + 0.6 * (1.0 - smoothstep(0.0, 3.5, vKY))) * (0.55 + 0.45 * kn(vKO * 5.0 + 7.0)) * (1.0 - kxS);
        diffuseColor.rgb = mix(diffuseColor.rgb, uWxC, kxD * 0.5);
        float kxW = uWb.x * (1.0 - kxS) * (0.7 + 0.3 * kn(vec3(vKO.x * 7.0, vKO.y * 0.7 + uWb.w * 0.9, vKO.z * 7.0)));
        diffuseColor.rgb *= 1.0 - 0.3 * kxW;
        float kxR = uWb.x * step(vKU, 0.6) * smoothstep(0.86, 0.97, kn(vec3(vKO.x * 16.0, vKO.y * 1.1 + uWb.w * 1.7, vKO.z * 16.0)));   // rivulets running down
        diffuseColor.rgb *= 1.0 - 0.22 * kxR; kxW = max(kxW, kxR);`;
// addWear's arguments and a mech's own scar / heat uniforms live beside the material, not in userData: Material.clone()
// deep-copies userData through JSON, which turns THREE.Color camo tones into numbers and uniforms into plain objects
const WARGS = new WeakMap(), MXU = new WeakMap();
export function addWear(m, panel = false, camo = 0, cols = null) {
  if (!m || !m.isMeshStandardMaterial || m.userData.glow || m.userData.wear) return m;
  m.userData.wear = true; WARGS.set(m, [panel, camo, cols]);
  if (!panel) camo = 0;
  const fk = FOLI_MATS[(m.userData.base || m).name] || 0, mx = MXU.get(m);   // foliage sway / per-mech scars + barrel heat
  m.customProgramCacheKey = () => (panel ? 'kitwearP' + (camo || '') : 'kitwear') + (fk ? '|f' + fk : '') + (mx ? '|mx' : '');
  const PV = ' varying vec3 vKL; varying vec3 vKN; varying vec3 vKS;';
  m.onBeforeCompile = (sh) => {
    if (camo) { sh.uniforms.uCa = { value: cols.a }; sh.uniforms.uCb = { value: cols.b }; }
    sh.uniforms.uWx = WEAR_WX; sh.uniforms.uWxC = WEAR_WXC; sh.uniforms.uWk = WEAR_K;
    sh.uniforms.uVL = VLIGHT.uVL; sh.uniforms.uVC = VLIGHT.uVC; sh.uniforms.uVN = VLIGHT.uVN;
    if (fk) { sh.uniforms.uPush = FOLI.uPush; sh.uniforms.uWind = FOLI.uWind; }
    if (mx) Object.assign(sh.uniforms, mx);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKO; varying float vKY; varying float vKU;' + (panel ? PV : '') +
        (fk ? `\nuniform vec4 uPush[6]; uniform vec4 uWind;\n#define FOLI_K ${fk.toFixed(2)}\n` : '') + (mx ? '\nvarying vec3 vKW;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (fk ? FOLI_VERT : ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\nvKO = transformed; vKY = (modelMatrix * vec4(transformed, 1.0)).y; vKU = normalize(mat3(modelMatrix) * objectNormal).y;' +
        (panel ? ' vKS = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vKL = transformed * vKS; vKN = objectNormal;' : '') +
        (mx ? ' vKW = (modelMatrix * vec4(transformed, 1.0)).xyz;' : ''));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + WEAR_PARS + '\nvarying float vKU; uniform vec4 uWx; uniform vec3 uWxC; uniform vec3 uWk;\n' + VL_PARS + (panel ? PV : '') + (mx ? '\n' + MX_PARS : '') + (camo ? `\n#define CAMO ${camo}\nuniform vec3 uCa; uniform vec3 uCb;` : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kwA = kn(vKO * 2.3) * 0.55 + kn(vKO * 7.1 + 11.0) * 0.3 + kn(vKO * 19.0 + 5.0) * 0.15;
        float kwL = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb *= 1.0 - (0.04 + 0.06 * kwL) * smoothstep(0.35, 0.8, kwA);
        float kwD = (1.0 - smoothstep(0.0, 0.8, vKY)) * (0.55 + 0.45 * kn(vKO * 4.0 + 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.3, 0.27) * (0.6 + 0.4 * kwL), kwD * 0.22);
        float kpSeam = 0.0;` + (panel ? PANEL_FRAG : '') + (camo ? CAMO_FRAG : '') + WX_FRAG + (mx ? MX_FRAG : ''))
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (0.8 + 0.45 * kwA) + kwD * 0.2 + kpSeam * 0.3, 0.04, 1.0);
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.3, kxW);
        roughnessFactor = mix(roughnessFactor, 0.92, max(kxS * 0.85, kxD * 0.6));` + (mx ? '\n        roughnessFactor = mix(roughnessFactor, 0.95, mxB * 0.8); roughnessFactor = mix(roughnessFactor, 0.22, mxM); metalnessFactor = mix(metalnessFactor, 1.0, mxM * 0.9);' : ''))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + VL_FRAG)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + (mx ? '\n        totalEmissiveRadiance += vec3(1.6, 0.42, 0.08) * mxH * mxH * 1.3 + vec3(1.0, 0.55, 0.2) * pow(mxH, 6.0) * 1.1;' : ''));
  };
  m.needsUpdate = true;
  return m;
}
// Give one mech its own copies of its kit materials so per-mech uniforms (scars, barrel heat) do not show on every
// mech with the same paint. U = the uniforms object shared by the copies. Returns the number of materials copied.
export function ownMats(root, U) {
  const map = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.userData.wear || MXU.has(o.material)) return;
    let c = map.get(o.material);
    if (!c) {
      const src = o.material, a = WARGS.get(src) || WARGS.get(src.userData.base) || [false, 0, null];
      c = src.clone(); c.userData = Object.assign({}, src.userData, { wear: false, base: src.userData.base || src }); MXU.set(c, U);
      addWear(c, a[0], a[1], a[2]); map.set(src, c);
    }
    o.material = c;
  });
  return [...map.values()];
}

// Single-file builds embed the GLBs gzip-compressed (kit.glb 9.4 MB -> 0.8 MB): data:application/gzip URIs are
// inflated with DecompressionStream, plain data:model/gltf-binary URIs are used as they are.
async function uriBytes(uri) {
  const bin = atob(uri.split(',')[1]); const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  if (!uri.startsWith('data:application/gzip')) return u8.buffer;
  return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadKit(url) {
  let buf;
  if (window.__MA_KIT_LOAD) {   // WeChat mini-game build: the host hands over the GLB bytes
    buf = await window.__MA_KIT_LOAD();
  } else if (window.__MA_KIT) {
    buf = await uriBytes(window.__MA_KIT);
  } else {
    buf = await (await fetch(url)).arrayBuffer();
  }
  return parseKit(buf);
}

// Swappable mech parts (parts.glb, built by build_parts.py): same Kit_ contract, loaded on top of the main kit.
// Optional: the WeChat build has no parts file and just keeps the standard parts.
// rain gorge models (gorge.glb, built by build_gorge.py). Optional in the same way; the mission is hidden without them.
export async function loadGorge(url, key = '__MA_GORGE') {   // also hero.glb, the high-detail player mech ('__MA_HERO')
  try {
    if (window[key]) return await parseKit(await uriBytes(window[key]));
    if (window[key + '_LOAD']) return await parseKit(await window[key + '_LOAD']());   // GitHub Pages build (tools/pages.mjs)
    if (window.__MA_KIT_LOAD) return KIT;   // not shipped with the WeChat build
    return await parseKit(await (await fetch(url)).arrayBuffer());
  } catch (e) { console.warn('gorge models not loaded', e); return KIT; }
}
export async function loadParts(url) {
  try {
    let buf;
    if (window.__MA_PARTS) buf = await uriBytes(window.__MA_PARTS);
    else if (window.__MA_PARTS_LOAD) buf = await window.__MA_PARTS_LOAD();   // WeChat: parts.glb sits next to kit.glb in the subpackage
    else if (window.__MA_KIT_LOAD) return KIT;
    else buf = await (await fetch(url)).arrayBuffer();
    return await parseKit(buf);
  } catch (e) { console.warn('parts not loaded', e); return KIT; }
}

async function parseKit(buf) {
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  for (const o of gltf.scene.children) {
    if (o.name.startsWith('Kit_')) KIT[o.name.slice(4)] = o;
  }
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      const m = o.material;
      if (m.emissive && m.emissive.getHex() !== 0) { o.castShadow = false; m.userData.glow = true; m.toneMapped = false; }
      m.envMapIntensity = 0.9;
      addWear(m);
    }
  });
  return KIT;
}

export function cloneKit(name) {
  if (!KIT[name]) throw new Error('kit missing: ' + name);
  const c = KIT[name].clone(true);
  c.position.set(0, 0, 0); c.rotation.set(0, 0, 0);
  c.userData.kit = name;
  return c;
}

export function find(root, prefix) {
  let r = null;
  root.traverse((o) => { if (!r && o.name.startsWith(prefix)) r = o; });
  return r;
}

export function nodes(root) {
  const n = {};
  root.traverse((o) => { if (!o.isMesh) n[o.name.replace(/\.\d+$/, '').replace(/_\d+$/, '')] = n[o.name.replace(/\.\d+$/, '').replace(/_\d+$/, '')] || o; });
  return n;
}

// Replace named materials with recoloured copies (cached per palette). mech = true (player / AI mechs and their
// weapons) also copies the unpainted materials so armour gets panel seams and the glow strips are dimmed: at the
// kit strengths (Visor 6, NozzleGlow 4) they sit far above the bloom threshold and read as white neon tubes.
const recolorCache = new Map();
const PANEL_MATS = new Set(['Armor', 'Armor2', 'Accent']);
const MECH_GLOW = { Visor: 0.28, NozzleGlow: 0.5 };
export function recolor(root, palette, key, mech = false, camo = 0) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const base = o.material.userData.base || o.material;
    const col = palette[base.name];
    if (!col && !mech) return;
    const cm = mech && camo && base.name === 'Armor' ? camo : 0;
    const k = key + '|' + base.name + (mech ? '|m' : '') + (cm ? '|c' + cm : '');
    let m = recolorCache.get(k);
    if (!m) {
      m = base.clone(); m.userData.base = base;
      if (col) m.color.set(col);
      if (palette[base.name + 'Emit']) m.emissive.set(palette[base.name + 'Emit']);
      if (mech && base.userData.glow && MECH_GLOW[base.name]) m.emissiveIntensity = base.emissiveIntensity * MECH_GLOW[base.name];
      const cols = cm ? { a: new THREE.Color(palette.Armor2 || '#888888'), b: new THREE.Color(palette.Armor || '#888888').multiplyScalar(0.2) } : null;
      m.userData.wear = false; addWear(m, mech && PANEL_MATS.has(base.name), cm, cols);
      recolorCache.set(k, m);
    }
    o.material = m;
  });
}

// Bake a list of {kit, matrix} placements into one merged mesh per material.
export function bakeStatic(placements) {
  const byMat = new Map();
  for (const p of placements) {
    const c = cloneKit(p.kit);
    c.updateMatrixWorld(true);
    c.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(p.matrix, o.matrixWorld));
      const m = o.material;
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m).push(g);
    });
  }
  const group = new THREE.Group();
  for (const [m, gs] of byMat) {
    const mesh = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(gs), m);
    mesh.castShadow = !m.userData.glow; mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
