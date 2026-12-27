// Arena: floor, buildings, props, AABB collision and ray queries.
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { cloneKit, bakeStatic, VLIGHT, VL_PARS, VL_FRAG, DENT } from './kit.js';

export const RAYF = { skipIce: false };   // ice walls stop enemy fire only: rays traced for the player's side skip them
export const WATER = { on: false, y: -50 };   // storm surge: flat water plane at height y (mechs wade slower below it)
export const PLAT = { R: 0 };   // sky elevator: round deck of radius R, void beyond (0 = normal square arena)
// v72 collapse: the deck is a grid of pointy-top hex tiles (size s = centre to corner, points along z) over an abyss.
// st: 0 intact, 1 cracking, 2 falling, 3 gone, 4 rising; perm tiles (under pillars, the spawn) never fall.
// Tiles that are falling (once they have dropped a little), gone or still rising are holes: mechs fall through them
// (mech.js), floor rays pass through them; combat.js runs the timers and drops ground enemies that stand on one.
export const HEX = { on: false, s: 7, n: 0, x: null, z: null, st: null, t: null, y: null, perm: null, look: null, mesh: null, rock: null, pads: [], dirty: true };
const HX_OFF = 64, HX_W = 128;
export function hexIdx(x, z) {
  if (!HEX.on) return -1;
  const s = HEX.s, rf = (2 / 3 * z) / s, qf = (x / Math.sqrt(3) - z / 3) / s, sf = -qf - rf;
  let q = Math.round(qf), r = Math.round(rf); const c = Math.round(sf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), dc = Math.abs(c - sf);
  if (dq > dr && dq > dc) q = -r - c; else if (dr > dc) r = -q - c;
  const a = q + HX_OFF, b = r + HX_OFF;
  if (a < 0 || b < 0 || a >= HX_W || b >= HX_W) return -1;
  return HEX.look[a * HX_W + b];
}
export function hexHole(x, z) {
  if (!HEX.on) return false;
  const i = hexIdx(x, z); if (i < 0) return false;
  const st = HEX.st[i];
  if (!(st === 3 || (st === 2 && HEX.y[i] < -1.2) || (st === 4 && HEX.y[i] < -0.6))) return false;
  for (const pd of HEX.pads) if (Math.hypot(x - pd.x, z - pd.z) < pd.r) return false;   // a JP-1 launch pad bridges the hole
  return true;
}
function buildHexDeck(group, PR) {
  const s = HEX.s, pts = [];
  for (let q = -30; q <= 30; q++) for (let r = -30; r <= 30; r++) {
    const x = s * Math.sqrt(3) * (q + r / 2), z = s * 1.5 * r;
    if (Math.hypot(x, z) > PR - s * 0.95) continue;
    pts.push([q, r, x, z]);
  }
  const n = HEX.n = pts.length;
  HEX.x = new Float32Array(n); HEX.z = new Float32Array(n); HEX.st = new Uint8Array(n); HEX.t = new Float32Array(n); HEX.y = new Float32Array(n); HEX.perm = new Uint8Array(n);
  HEX.look = new Int16Array(HX_W * HX_W).fill(-1);
  pts.forEach(([q, r, x, z], i) => { HEX.x[i] = x; HEX.z[i] = z; HEX.look[(q + HX_OFF) * HX_W + (r + HX_OFF)] = i; });
  // slab with a hex groove on top; instanceColor carries the state: >1 in a channel glows (cracking red, anchor blue)
  const geo = new THREE.CylinderGeometry(s * 0.985, s * 0.9, 2.6, 6, 1).translate(0, -1.3, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.18 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 hIc = diffuseColor.rgb; diffuseColor.rgb = min(hIc, vec3(1.0)) * 0.55;
      float hTop = step(-0.05, vLp.y), hd = max(abs(vLp.x), 0.5 * abs(vLp.x) + 0.866 * abs(vLp.z)) / ${(s * 0.985 * 0.866).toFixed(3)};
      float hEdge = smoothstep(0.86, 0.95, hd) * hTop;
      float hN = sin(vLp.x * 0.9 + 1.7 * sin(vLp.z * 0.7)) * sin(vLp.z * 1.1 + 1.3 * sin(vLp.x * 0.6));
      diffuseColor.rgb *= (1.0 - 0.45 * hEdge) * (0.88 + 0.12 * hN);
      float hCrack = (1.0 - smoothstep(0.0, 0.09, abs(sin(vLp.x * 1.6 + 2.2 * sin(vLp.z * 0.9))))) + (1.0 - smoothstep(0.0, 0.08, abs(sin(vLp.z * 1.4 - 1.8 * sin(vLp.x * 0.8)))));
      vec3 hGlow = max(hIc - 1.0, vec3(0.0));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += hGlow * (hEdge * 1.4 + hCrack * hTop * 0.9 + 0.08);`);
  };
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false;
  const rock = new THREE.InstancedMesh(new THREE.ConeGeometry(s * 0.8, 9, 6, 1).rotateX(Math.PI).translate(0, -2.6 - 4.5, 0), new THREE.MeshStandardMaterial({ color: 0x2a2530, roughness: 0.95, metalness: 0.05, flatShading: true }), n);
  rock.frustumCulled = false;
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < n; i++) { m4.makeTranslation(HEX.x[i], 0, HEX.z[i]); mesh.setMatrixAt(i, m4); rock.setMatrixAt(i, m4); mesh.setColorAt(i, col.setRGB(0.5, 0.5, 0.56)); }
  group.add(mesh); group.add(rock);
  HEX.mesh = mesh; HEX.rock = rock; HEX.dirty = true;
  // the abyss: a crimson glow far below and a few drifting rocks
  const glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; void main(){ float d = length(vU - 0.5) * 2.0; float k = pow(max(0.0, 1.0 - d), 1.6); gl_FragColor = vec4(vec3(1.0, 0.22, 0.12) * k * 0.9 + vec3(0.6, 0.1, 0.5) * k * k * 0.4, 1.0); }' });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), glowMat); glow.position.y = -220; group.add(glow);
  const rocks = [], rr = mulberry32(72);
  for (let i = 0; i < 26; i++) { const a = rr() * Math.PI * 2, d = PR + 30 + rr() * 220, sc = 4 + rr() * 14; rocks.push(new THREE.IcosahedronGeometry(sc, 0).translate(Math.cos(a) * d, -40 - rr() * 120, Math.sin(a) * d)); }
  group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(rocks), new THREE.MeshStandardMaterial({ color: 0x3a3040, roughness: 1, flatShading: true })));
}
// anchor pillars of the collapse deck: [x, z, w, d, h]; the tiles under them (and the spawn tile) never fall
export const HEX_PILLARS = [[0, 0, 10, 10, 2.6]];
for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; HEX_PILLARS.push([Math.round(Math.cos(a) * 52), Math.round(Math.sin(a) * 52), 5, 5, 11]); }
for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; HEX_PILLARS.push([Math.round(Math.cos(a) * 84), Math.round(Math.sin(a) * 84), 7, 3, 3.6]); }
export const GORGE = { build: null };   // rain gorge: gorge.js plugs its scene builder in here
export const SEA = { build: null };   // red tide: scorp.js plugs its scene builder in here
export const ARENA = 170;          // playable half-size (m)
export const STORM_RODS = [];     // thunderhead lightning towers {x, z, top}
export const solids = [];          // {min: V3, max: V3, kind, ref}
// props a big blast can throw: { o (Object3D), sol (its solid, removed when thrown), kit, st: 0 standing / 1 flying / 2 down }
export const TOSS = [];
const TOSS_KITS = { P_Crate: 'crate', P_Barrier: 'barrier', P_Drums: 'drums', P_Hay: 'hay' };
export const barrels = [];         // explosive props {obj, pos, hp, solid}
export const relaySites = [];      // objective tower spots (snowfield)
// magma forge: two winding lava rivers (same formula in JS and in the floor shader)
export const LAVA = { on: false, W: 5, uT: { value: 0 } };
export const CAVE = { on: false, ceil: 22 };
export const CLUBU = { on: false, uB: { value: new THREE.Vector4() } };   // v89 pulse club: (beats elapsed, drop state now, drop state next beat, fever)   // v88 crystal caverns: a rock ceiling caps everything that flies
// hive creep: up to 10 spreading biomass circles (x, z, radius, 1 = live) painted on the floor
export const CREEP = { on: false, uC: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) } };
// meltdown: up to 8 radiation zones (x, z, radius, strength 0-1) glowing on the floor
export const GLADU = { uH: { value: 0 } };
// turf war: floor paint coverage, N x N cells over the arena; texel r = yours (cyan), g = theirs (magenta)
export const PAINT = (() => { const N = 200, data = new Uint8Array(N * N * 4); const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  return { on: false, N, data, tex, uP: { value: tex } }; })();   // coliseum crowd excitement 0..1 (drives the crowd shader)
export const RADZ = { on: false, uR: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
export const GRID = { on: false, uZ: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] } };   // power plant: live floor sectors (x, z, state 1 warn / 2 live, time left)
export function lavaD(x, z) {
  const fa = 55 * Math.sin(x / 62 + 0.6) - 60, da = Math.abs(z - fa) / Math.sqrt(1 + (55 / 62 * Math.cos(x / 62 + 0.6)) ** 2);
  const fb = 40 * Math.sin(z / 50 + 1.8) + 60, db = Math.abs(x - fb) / Math.sqrt(1 + (40 / 50 * Math.cos(z / 50 + 1.8)) ** 2);
  return Math.min(da, db);
}
export function lavaAt(x, z) { return LAVA.on && lavaD(x, z) < LAVA.W; }

export function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function addSolid(cx, cz, w, d, h, y0 = 0, kind = 'block', ref = null) {
  const s = { min: new THREE.Vector3(cx - w / 2, y0, cz - d / 2), max: new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2), kind, ref };
  solids.push(s);
  return s;
}

// sand height field for the dune floor: wind ripples (steep lee face) at two scales plus slow dune swells, shaded via the normal
const SAND_H = `float surfH(vec2 p, float fd){
  float ph = p.x * 0.55 + p.y * 0.2 + sin(p.y * 0.08 + p.x * 0.03) * 4.0;
  float r = fract(ph / 6.2832), rip = smoothstep(0.0, 0.75, r) * (1.0 - smoothstep(0.75, 1.0, r));
  float ph2 = p.x * 1.9 - p.y * 0.7 + sin(p.y * 0.21 + p.x * 0.05) * 3.0;
  float r2 = fract(ph2 / 6.2832), rip2 = smoothstep(0.0, 0.75, r2) * (1.0 - smoothstep(0.75, 1.0, r2));
  float big = sin(p.x * 0.045 + sin(p.y * 0.03) * 2.0) * 1.6 + sin(p.y * 0.031 + p.x * 0.012) * 1.2;
  return rip * 0.5 * (0.4 + 0.6 * fd) + rip2 * 0.09 * fd + big; }`;
// coliseum (v57): inner wall, a lathe of stepped stone tiers, a colonnade on the rim, banners, and ~4000 instanced spectators
// who jump in their seats as the crowd's excitement (GLADU.uH) rises
// v71 mech ball: a floodlit pitch centred on the origin. Goal lines at x = +-100 (mouth 28 m wide, 9 m high, nets 7 m deep),
// side boards at z = +-58; west goal (x = -100, red) is the one you attack, east (x = +100, cyan) the one you defend.
// Four stepped stands with a seated crowd (gaps at the halfway line so you can walk on), four floodlight towers.
function buildPitch(group) {
  const FX = 100, FZ = 58, W = 2 * FX + 26, D = 2 * FZ + 12, half = 14, GH = 9, NET = 7;
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const g = cv.getContext('2d');
  const sx = 2048 / W, sz = 1024 / D, X = (x) => (x + W / 2) * sx, Z = (z) => (z + D / 2) * sz;
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2b6a2c' : '#327a33'; g.fillRect(i * 128, 0, 128, 1024); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '20,40,18' : '90,140,70'},${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * 2048, Math.random() * 1024, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  g.strokeStyle = 'rgba(236,244,236,0.92)'; g.fillStyle = 'rgba(236,244,236,0.92)'; g.lineWidth = 0.4 * sx;
  g.strokeRect(X(-FX), Z(-FZ), 2 * FX * sx, 2 * FZ * sz);
  g.beginPath(); g.moveTo(X(0), Z(-FZ)); g.lineTo(X(0), Z(FZ)); g.stroke();
  g.beginPath(); g.ellipse(X(0), Z(0), 15 * sx, 15 * sz, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.ellipse(X(0), Z(0), 0.9 * sx, 0.9 * sz, 0, 0, Math.PI * 2); g.fill();
  for (const sg of [-1, 1]) {
    const gx = sg * FX;
    g.strokeRect(Math.min(X(gx), X(gx - sg * 26)), Z(-34), 26 * sx, 68 * sz);   // penalty box
    g.strokeRect(Math.min(X(gx), X(gx - sg * 10)), Z(-18), 10 * sx, 36 * sz);   // goal box
    g.beginPath(); g.ellipse(X(gx - sg * 18), Z(0), 0.8 * sx, 0.8 * sz, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(X(gx - sg * 18), Z(0), 15 * sx, 15 * sz, 0, sg < 0 ? -0.93 : Math.PI - 0.93, sg < 0 ? 0.93 : Math.PI + 0.93); g.stroke();
  }
  for (const csx of [-1, 1]) for (const csz of [-1, 1]) { g.beginPath(); g.moveTo(X(csx * FX), Z(csz * (FZ - 16))); g.lineTo(X(csx * (FX - 16)), Z(csz * FZ)); g.stroke(); }   // corner diagonals
  g.save(); g.lineWidth = 0.55 * sx;   // funnel zones (BALL.funnel = 24 m): chevrons that point a rolling ball at the goal mouth
  for (const sg of [-1]) {   // only the red goal has a tractor field
    g.strokeStyle = 'rgba(255,90,70,0.34)';
    for (const zs of [-1, 1]) for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) {
      const cx = sg * (100 - 5 - k * 7), cz = zs * (18 + j * 10), ax = sg * 2.2, az = -zs * 2.2;   // arrow toward the goal centre
      g.beginPath(); g.moveTo(X(cx - ax + az * 0.9), Z(cz - az - ax * 0.9)); g.lineTo(X(cx + ax), Z(cz + az)); g.lineTo(X(cx - ax - az * 0.9), Z(cz - az + ax * 0.9)); g.stroke();
    }
  }
  g.restore();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(0, 0.015, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, metalness: 0 }));
  turf.receiveShadow = true; group.add(turf);
  // goals: glowing posts and crossbar, a lattice net
  for (const sg of [-1, 1]) {
    const gx = sg * FX, col = sg < 0 ? 0xff4a3a : 0x3ae0ff;
    const pm = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.3, metalness: 0.4, emissive: col, emissiveIntensity: 1.4 });
    const geos = [];
    for (const z of [-half, half]) geos.push(new THREE.CylinderGeometry(0.35, 0.35, GH, 12).translate(gx, GH / 2, z));
    geos.push(new THREE.CylinderGeometry(0.35, 0.35, 2 * half + 0.7, 12).rotateX(Math.PI / 2).translate(gx, GH, 0));
    for (const z of [-half, half]) geos.push(new THREE.CylinderGeometry(0.12, 0.12, NET, 6).rotateZ(Math.PI / 2).translate(gx + sg * NET / 2, GH, z), new THREE.CylinderGeometry(0.12, 0.12, GH, 6).translate(gx + sg * NET, GH / 2, z));
    const posts = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), pm); posts.castShadow = true; group.add(posts);
    const pts = [], bx = gx + sg * NET;
    for (let y = 0; y <= GH + 0.01; y += 1) pts.push(bx, y, -half, bx, y, half);
    for (let z = -half; z <= half + 0.01; z += 1) pts.push(bx, 0, z, bx, GH, z, gx, GH, z, bx, GH, z);
    for (const z of [-half, half]) { for (let y = 0; y <= GH + 0.01; y += 1) pts.push(gx, y, z, bx, y, z); for (let k = 0; k <= NET; k++) pts.push(gx + sg * k, 0, z, gx + sg * k, GH, z); }
    for (let k = 0; k <= NET; k++) pts.push(gx + sg * k, GH, -half, gx + sg * k, GH, half);
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    group.add(new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.55), transparent: true, opacity: 0.55 })));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 0.5).rotateY(Math.PI / 2).translate(gx + sg * 0.05, 0.3, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    group.add(glow);
  }
  // LED boards round the pitch (visual only)
  const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 64; const bg = bc.getContext('2d');
  for (let i = 0; i < 8; i++) { const gr = bg.createLinearGradient(i * 128, 0, i * 128 + 128, 0); gr.addColorStop(0, i % 2 ? '#0a3a5a' : '#4a0a3a'); gr.addColorStop(1, i % 2 ? '#1a8ac0' : '#c02a8a'); bg.fillStyle = gr; bg.fillRect(i * 128, 0, 128, 64); }
  bg.fillStyle = '#ffffff'; bg.font = 'bold 26px sans-serif'; bg.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) bg.fillText(i % 2 ? 'IRON VANGUARD' : 'MECH BALL', 20 + i * 256, 33);
  const btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace; btex.wrapS = THREE.RepeatWrapping;
  const bm = new THREE.MeshStandardMaterial({ color: 0x101418, emissive: 0xffffff, emissiveMap: btex, emissiveIntensity: 1.1, roughness: 0.5 });
  const bgeo = [];
  for (const z of [-FZ - 1.4, FZ + 1.4]) for (let x = -FX; x < FX; x += 20) bgeo.push(new THREE.BoxGeometry(19.6, 1.1, 0.3).translate(x + 10, 0.55, z));
  for (const x of [-FX - 1.4, FX + 1.4]) for (const sg of [-1, 1]) for (let z = half + 2; z < FZ; z += 23) bgeo.push(new THREE.BoxGeometry(0.3, 1.1, Math.min(22.6, FZ - z)).translate(x, 0.55, sg * (z + Math.min(22.6, FZ - z) / 2)));
  for (const csx of [-1, 1]) for (const csz of [-1, 1]) {   // diagonal corner boards (BALL.corner = 16 m)
    const CC = 16, L = CC * Math.SQRT2 + 0.6, cx = csx * (FX - CC / 2 + 1.0), cz = csz * (FZ - CC / 2 + 1.0);
    bgeo.length = 0; bgeo.push(new THREE.BoxGeometry(L, 1.1, 0.3).rotateY(Math.atan2(-csz, -csx)).translate(cx, 0.55, cz));
    group.add(new THREE.Mesh(bgeo[0], bm));
  }
  bgeo.length = 0;
  // stands: four steps a side, split at the halfway line, with a seated crowd
  const stM = panelMaterial(0x6c727c, { rough: 0.85, metal: 0.05, frag: '' }), sg2 = [], crowd = [];
  for (const sz2 of [-1, 1]) for (const [x0, x1] of [[-92, -12], [12, 92]]) {
    for (let i = 0; i < 4; i++) {
      const z0 = sz2 * (FZ + 6 + i * 3), zc = z0 + sz2 * 1.5, h = 1.6 * (i + 1);
      sg2.push(new THREE.BoxGeometry(x1 - x0, h, 3).translate((x0 + x1) / 2, h / 2, zc)); addSolid((x0 + x1) / 2, zc, x1 - x0, 3, h, 0, 'building');
      for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.05) if (Math.random() < 0.82) crowd.push([x + (Math.random() - 0.5) * 0.2, h, zc - sz2 * 0.4]);
    }
    const zb = sz2 * (FZ + 6 + 12 + 0.5); sg2.push(new THREE.BoxGeometry(x1 - x0, 9, 1).translate((x0 + x1) / 2, 4.5, zb)); addSolid((x0 + x1) / 2, zb, x1 - x0, 1, 9, 0, 'building');
  }
  const st = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(sg2), stM); st.castShadow = st.receiveShadow = true; group.add(st);
  const cg = new THREE.BoxGeometry(0.62, 1.15, 0.5).translate(0, 0.58, 0), cmat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const im = new THREE.InstancedMesh(cg, cmat, crowd.length), mm = new THREE.Matrix4(), cc = new THREE.Color();
  const pal = [0x2a6ad8, 0xd83a3a, 0xe8e8e8, 0x2ad8c8, 0xe8b830, 0x3a3a46, 0xd85ab0];
  crowd.forEach(([x, y, z], i) => { mm.makeTranslation(x, y, z); im.setMatrixAt(i, mm); im.setColorAt(i, cc.setHex(pal[(Math.random() * pal.length) | 0]).multiplyScalar(0.7 + Math.random() * 0.3)); });
  group.add(im);
  // floodlight towers at the four corners
  const tm = new THREE.MeshStandardMaterial({ color: 0x8a8e96, roughness: 0.6, metalness: 0.6 }), lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6e0).multiplyScalar(4), toneMapped: false });
  const tg = [], lg = [];
  for (const sxx of [-1, 1]) for (const szz of [-1, 1]) {
    const x = sxx * 112, z = szz * 78, H = 36;
    tg.push(new THREE.CylinderGeometry(0.7, 1.2, H, 8).translate(x, H / 2, z)); addSolid(x, z, 2.4, 2.4, H, 0, 'pillar');
    const yaw = Math.atan2(-x, -z), head = new THREE.Group(); head.position.set(x, H + 2, z); head.rotation.set(0, yaw, 0);
    const fr = new THREE.BoxGeometry(9, 4.2, 0.8), lamp = new THREE.BoxGeometry(1.6, 1.1, 0.2);
    head.updateMatrixWorld(true); const hm = head.matrixWorld.clone().multiply(new THREE.Matrix4().makeRotationX(0.45));
    tg.push(fr.clone().applyMatrix4(hm));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) lg.push(lamp.clone().translate(-3.6 + c * 1.8, -1.35 + r * 1.35, 0.45).applyMatrix4(hm));
  }
  const tw = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(tg), tm); tw.castShadow = true; group.add(tw);
  group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(lg), lm));
}
function buildStands(group, R) {
  const stoneM = panelMaterial(0xb6a07e, { rough: 0.9, metal: 0.02, frag: `
      float sa = atan(vWP.z, vWP.x) * length(vWP.xz);
      float sc = gridLine(vWP.y, 1.1, 0.05), sv = gridLine(sa + step(0.5, fract(vWP.y / 2.2)) * 1.2, 2.4, 0.05);
      diffuseColor.rgb *= (0.82 + 0.18 * h21(vec2(floor(sa / 2.4), floor(vWP.y / 1.1)))) * (1.0 - 0.25 * max(sc, sv)) * (0.9 + 0.12 * vn2(vec2(sa, vWP.y) / 4.0));
      diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(3.0, 0.0, vWP.y);` });
  stoneM.side = THREE.DoubleSide;
  const W = R + 0.5, H0 = 11, N = 12, dr = 3.4, dh = 2.2, seg = 160;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(W, W, H0, seg, 1, true).translate(0, H0 / 2, 0), stoneM); wall.receiveShadow = true; group.add(wall);
  const pts = [new THREE.Vector2(W, H0), new THREE.Vector2(W + 1.2, H0 + 0.9), new THREE.Vector2(W + 1.2, H0)];
  for (let i = 0; i < N; i++) { const r0 = W + 1.2 + i * dr, y = H0 + i * dh; pts.push(new THREE.Vector2(r0 + dr, y), new THREE.Vector2(r0 + dr, y + dh)); }
  const Ro = W + 1.2 + N * dr, Ht = H0 + N * dh;
  pts.push(new THREE.Vector2(Ro, Ht + 9), new THREE.Vector2(Ro + 2, Ht + 9), new THREE.Vector2(Ro + 2, -2));
  const tiers = new THREE.Mesh(new THREE.LatheGeometry(pts, seg), stoneM); tiers.receiveShadow = true; tiers.castShadow = true; group.add(tiers);
  const cg = [], fg = [], fl = [];
  for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2; cg.push(new THREE.BoxGeometry(1.1, 9, 1.1).translate(Math.cos(a) * (Ro - 0.8), Ht + 4.5, Math.sin(a) * (Ro - 0.8))); }
  cg.push(new THREE.CylinderGeometry(Ro + 0.4, Ro + 0.4, 1.4, seg, 1, true).translate(0, Ht + 9.6, 0));
  const col = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(cg), stoneM); col.castShadow = true; group.add(col);
  for (let k = 0; k < 32; k++) {   // banners on the inner wall, alternating crimson and gold, plus masts with pennants on the rim
    const a = (k + 0.5) / 32 * Math.PI * 2, x = Math.cos(a) * (W - 0.15), z = Math.sin(a) * (W - 0.15);
    if (k % 8 === 3 || k % 8 === 4) continue;   // leave the gates clear
    const g = new THREE.PlaneGeometry(2.6, 6.5).translate(0, 6.6, 0).rotateY(-a - Math.PI / 2).translate(x, 0, z);
    (k % 2 ? fg : fl).push(g);
  }
  const bm1 = new THREE.MeshStandardMaterial({ color: 0x8e1e1a, roughness: 0.8, side: THREE.DoubleSide }), bm2 = new THREE.MeshStandardMaterial({ color: 0xc89a3a, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide });
  if (fl.length) group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(fl), bm1));
  if (fg.length) group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(fg), bm2));
  const mast = [], pen = [];
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = Math.cos(a) * (Ro + 0.5), z = Math.sin(a) * (Ro + 0.5); mast.push(new THREE.CylinderGeometry(0.15, 0.2, 14, 6).translate(x, Ht + 17, z)); pen.push(new THREE.PlaneGeometry(4, 1.6).translate(2, 0, 0).rotateY(-a).translate(x, Ht + 22.5, z)); }
  group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(mast), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.8 })));
  group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(pen), bm1));
  // spectators: body + head boxes, one instance each, coloured shirts; they face the arena
  const body = new THREE.BoxGeometry(0.62, 1.0, 0.42).translate(0, 0.5, 0), head = new THREE.BoxGeometry(0.34, 0.34, 0.34).translate(0, 1.2, 0);
  const pg = BufferGeometryUtils.mergeGeometries([body.toNonIndexed(), head.toNonIndexed()]);
  const pal = [0xc83c32, 0xe0b040, 0x3a6ab0, 0xe8e4d8, 0x3a8a50, 0x8a3aa0, 0x2a2a2e, 0xd07030, 0x6a4a30, 0xb0c8d8];
  const rr = mulberry32(57), spots = [];
  for (let i = 0; i < N; i++) { const r = W + 1.2 + i * dr + dr * 0.55, y = H0 + i * dh, n = Math.floor(r * Math.PI * 2 / 1.5); for (let j = 0; j < n; j++) { if (rr() < 0.22) continue; spots.push([(j + rr() * 0.4) / n * Math.PI * 2, r + (rr() - 0.5) * 0.5, y]); } }
  const crowdM = new THREE.MeshLambertMaterial({ color: 0xffffff });
  crowdM.customProgramCacheKey = () => 'glad-crowd';
  crowdM.onBeforeCompile = (sh) => {
    sh.uniforms.uT = LAVA.uT; sh.uniforms.uH = GLADU.uH;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform float uH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float cph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      float cjp = max(0.0, sin(uT * (4.0 + 4.0 * fract(cph * 3.1)) + cph * 6.0));
      transformed.y += cjp * (0.06 + 0.7 * uH * uH) * step(0.25 + 0.5 * (1.0 - uH), fract(cph * 7.7));
      transformed.x *= 1.0 + 0.25 * uH * cjp * step(0.9, position.y);
      #endif`);
  };
  const im = new THREE.InstancedMesh(pg, crowdM, spots.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), cc = new THREE.Color();
  spots.forEach(([a, r, y], i) => { ps.set(Math.cos(a) * r, y, Math.sin(a) * r); q.setFromAxisAngle(up, -a - Math.PI / 2); sc.setScalar(0.9 + rr() * 0.25); m4.compose(ps, q, sc); im.setMatrixAt(i, m4); im.setColorAt(i, cc.setHex(pal[Math.floor(rr() * pal.length)]).multiplyScalar(0.75 + rr() * 0.3)); });
  im.frustumCulled = false; group.add(im);
}

// world-space panel shader for buildings / floor
function panelMaterial(color, opts) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.85, metalness: opts.metal ?? 0.1 });
  m.customProgramCacheKey = () => 'panel|' + opts.frag + '|' + (opts.emit || '') + '|' + (opts.nrm || '') + '|' + (opts.rgh || '');   // day / night variants must not share a program
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVL = VLIGHT.uVL; sh.uniforms.uVC = VLIGHT.uVC; sh.uniforms.uVN = VLIGHT.uVN; sh.uniforms.uDent = DENT.uD; sh.uniforms.uDB = DENT.uDB;
    sh.uniforms.uT = LAVA.uT; sh.uniforms.uZ = GRID.uZ; sh.uniforms.uC = CREEP.uC; sh.uniforms.uR = RADZ.uR; sh.uniforms.uP = PAINT.uP; sh.uniforms.uB = CLUBU.uB;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uT; uniform vec4 uZ[4]; uniform vec4 uC[10]; uniform vec4 uR[8]; uniform sampler2D uP; uniform vec4 uB; uniform sampler2D uDent; uniform vec4 uDB;
        ${VL_PARS}
        float dentH(vec2 p){ vec2 u = (p - uDB.xy) / uDB.z; return (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) ? 0.0 : texture2D(uDent, u).r; }
        float lavaD(vec2 p){ float fa = 55.0 * sin(p.x / 62.0 + 0.6) - 60.0; float da = abs(p.y - fa) / sqrt(1.0 + pow(55.0 / 62.0 * cos(p.x / 62.0 + 0.6), 2.0));
          float fb = 40.0 * sin(p.y / 50.0 + 1.8) + 60.0; float db = abs(p.x - fb) / sqrt(1.0 + pow(40.0 / 50.0 * cos(p.y / 50.0 + 1.8), 2.0)); return min(da, db); }
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
        float gridLine(float x, float s, float w){ float f = abs(fract(x / s + 0.5) - 0.5) * s; return 1.0 - smoothstep(w * 0.5, w, f); }
        ${opts.nrm || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opts.frag}
        float dnH = uDB.w > 0.0 && vWN.y > 0.7 && vWP.y < 1.5 ? dentH(vWP.xz) : 0.0;
        diffuseColor.rgb *= 1.0 - 0.28 * dnH;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${opts.emit || ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${opts.rgh || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uDB.w > 0.0 && vWN.y > 0.7 && vWP.y < 1.5) { const float de = 0.45;
          vec2 dg = vec2(dentH(vWP.xz + vec2(de, 0.0)) - dentH(vWP.xz - vec2(de, 0.0)), dentH(vWP.xz + vec2(0.0, de)) - dentH(vWP.xz - vec2(0.0, de))) / (2.0 * de);
          normal = normalize(normal + (viewMatrix * vec4(dg.x, 0.0, dg.y, 0.0)).xyz * 0.9); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + VL_FRAG);   // opts.rgh may read variables declared in opts.frag (same scope)
    // opts.nrm defines float surfH(vec2 xz, float fade): a world-space height field shaded through the normal
    if (opts.nrm) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float fd = 1.0 - smoothstep(35.0, 150.0, length(vViewPosition)); vec2 q = vWP.xz; const float e = 0.06;
          vec2 gr = vec2(surfH(q + vec2(e, 0.0), fd) - surfH(q - vec2(e, 0.0), fd), surfH(q + vec2(0.0, e), fd) - surfH(q - vec2(0.0, e), fd)) / (2.0 * e);
          normal = normalize(normal - (viewMatrix * vec4(gr.x, 0.0, gr.y, 0.0)).xyz * step(0.7, vWN.y)); }`);
  };
  return m;
}

// v88 crystal caverns: a rock ceiling over the whole arena (seen from below) and glowing crystal clusters on the floor.
// The ceiling height caps movement (CAVE.ceil: mech.js, combat.js and the camera clamp to it); the falling stalactites
// are combat.js's.
function buildCaveRoof(group, rnd, free) {
  const S = 1000, N = 110, g = new THREE.PlaneGeometry(S, S, N, N).rotateX(Math.PI / 2);
  const P = g.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i);
    const n = Math.sin(x * 0.045 + Math.sin(z * 0.031) * 2.1) * 0.5 + Math.sin(z * 0.052 - x * 0.017) * 0.5 + Math.sin(x * 0.13 + z * 0.11) * 0.25;
    const b = Math.sin(x * 0.31 + Math.sin(z * 0.27) * 1.7) * Math.sin(z * 0.29 - x * 0.12);   // small lumps
    P.setY(i, CAVE.ceil - 0.5 + (n * 0.4 + 0.6) * 1.1 + b * 0.35 + rnd() * 0.45);
    const k = 0.05 + 0.05 * (n * 0.4 + 0.5) + 0.03 * b + rnd() * 0.035;
    col[i * 3] = k * 0.9; col[i * 3 + 1] = k * 0.86; col[i * 3 + 2] = k * 1.2;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const rm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true, side: THREE.DoubleSide });
  rm.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * (0.22 + 0.5 * abs(normal.x) + 0.3 * abs(normal.z));'); };   // the roof is lit from below: self-lit facets read as rock
  group.add(new THREE.Mesh(g, rm));
  // crystal clusters on the floor: two colours, 3-5 tilted shards each
  const geo = new THREE.ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3();
  for (const [c, e] of [[0x7fb8ff, 0x2a62ff], [0xb894ff, 0x6a30e0]]) {
    const mats = [];
    for (let t = 0; t < 900 && mats.length < 150; t++) {
      const x = (rnd() * 2 - 1) * (ARENA - 6), z = (rnd() * 2 - 1) * (ARENA - 6);
      if (!free(x, z, 1.5)) continue;
      for (let k = 0, n = 3 + Math.floor(rnd() * 3); k < n; k++) {
        const h = 0.8 + rnd() * 2.4, r = 0.18 + rnd() * 0.3;
        E.set((rnd() - 0.5) * 0.9, rnd() * 6.28, (rnd() - 0.5) * 0.9); Q.setFromEuler(E);
        M.compose(V.set(x + (rnd() - 0.5) * 1.4, -0.15, z + (rnd() - 0.5) * 1.4), Q, SC.set(r, h, r)); mats.push(M.clone());
      }
    }
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.15, flatShading: true }), mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = false; im.receiveShadow = false; group.add(im);
  }
}

export function buildArena(scene, seed = 3, env = 'day', road = null, sites = null) {
  const rnd = mulberry32(seed), night = env === 'night' || env === 'lockdown' || env === 'wanted' || env === 'stadium', stadium = env === 'stadium', icelake = env === 'icelake', gale = env === 'gale', salt = env === 'salt', scrap = env === 'scrap' || env === 'wreck', wreck = env === 'wreck', quake = env === 'quake', snow = env === 'snow', storm = env === 'storm' || env === 'thunder' || env === 'wanted', thunder = env === 'thunder', desert = env === 'desert' || env === 'dune', dune = env === 'dune', ash = env === 'ash', lunar = env === 'lunar', forge = env === 'forge', autumn = env === 'autumn', cyber = env === 'cyber' || env === 'club', abyss = env === 'abyss', jungle = env === 'jungle', toxic = env === 'toxic', grid = env === 'grid', twister = env === 'twister', creep = env === 'creep', atom = env === 'atom', glad = env === 'glad', paint = env === 'paint', collapse = env === 'collapse', cave = env === 'cave', club = env === 'club';
  LAVA.on = forge; CAVE.on = cave; GRID.on = grid; CREEP.on = creep; for (const v of CREEP.uC.value) v.set(0, 0, 0, 0); RADZ.on = atom; for (const v of RADZ.uR.value) v.set(0, 0, 0, 0); PAINT.on = paint; PAINT.data.fill(0); PAINT.tex.needsUpdate = true; const PR = PLAT.R;
  const roadD = (x, z) => {   // distance to the escort road polyline
    let best = 1e9;
    for (let i = 0; road && i < road.length - 1; i++) {
      if (road.skip && road.skip.includes(i)) continue;   // a jump between two separate road branches
      const [ax, az] = road[i], [bx, bz] = road[i + 1], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return best;
  };
  solids.length = 0; barrels.length = 0; relaySites.length = 0;
  if (snow) relaySites.push(new THREE.Vector3(-104, 0, -40), new THREE.Vector3(96, 0, -64), new THREE.Vector3(-8, 0, -132));
  if (sites) for (const [x, z] of sites) relaySites.push(new THREE.Vector3(x, 0, z));   // capture zones: keep these clear of buildings
  const group = new THREE.Group(); scene.add(group);
  if (env === 'antares' && SEA.build) { SEA.build(group, rnd); return group; }
  if (env === 'gorge' && GORGE.build) { GORGE.build(group, rnd); return group; }   // a scene of its own: none of the city below

  // ---- floor: 4 m concrete tiles with per-tile tone + seams, 16 m darker lane lines
  const floorMat = panelMaterial(0x80848a, {
    rough: storm ? 0.5 : icelake ? 0.45 : 0.92, metal: storm || icelake ? 0.25 : 0.1, nrm: dune ? SAND_H : '',
    rgh: `roughnessFactor = clamp(roughnessFactor * (1.06 - 0.12 * fwm) - 0.35 * fst * roughnessFactor, 0.05, 1.0);${paint ? ' roughnessFactor = mix(roughnessFactor, 0.3, pmx);' : ''}`, frag: `
      vec2 cell = floor(vWP.xz / 4.0);
      float tone = 0.9 + 0.12 * h21(cell) + 0.03 * h21(floor(vWP.xz / 1.0));
      diffuseColor.rgb *= tone;
      float fwm = vn2(vWP.xz / 13.0) * 0.6 + vn2(vWP.xz / 3.1 + 7.0) * 0.3 + vn2(vWP.xz / 0.7) * 0.1;   // wear / grime
      diffuseColor.rgb *= 0.84 + 0.28 * fwm;
      float fst = smoothstep(0.7, 0.8, vn2(vWP.xz / 4.2 + 31.0)) * (0.6 + 0.4 * vn2(vWP.xz / 0.9));     // oil / water stains
      diffuseColor.rgb *= 1.0 - 0.22 * fst;
      float fsc = smoothstep(0.86, 0.93, vn2(vec2(vWP.x * 0.25 + vWP.z * 0.06, vWP.z * 3.0 - vWP.x * 0.4)));   // tread scuffs
      diffuseColor.rgb *= 1.0 - 0.06 * fsc * fwm;
      float seam = max(gridLine(vWP.x, 4.0, 0.08), gridLine(vWP.z, 4.0, 0.08));
      diffuseColor.rgb *= 1.0 - 0.28 * seam;
      diffuseColor.rgb *= 1.0 - 0.08 * smoothstep(0.5, 0.0, abs(fract(vWP.x / 4.0) - 0.5) * 8.0 * abs(fract(vWP.z / 4.0) - 0.5) * 8.0);   // dirt pooled at tile corners
      float lane = max(gridLine(vWP.x, 32.0, 0.35), gridLine(vWP.z, 32.0, 0.35));
      diffuseColor.rgb *= 1.0 - 0.12 * lane;
      float ed = max(abs(vWP.x), abs(vWP.z));
      float stripe = step(${ARENA.toFixed(1)} - 3.0, ed) * step(ed, ${ARENA.toFixed(1)} - 1.6) * step(0.5, fract((vWP.x + vWP.z) / 4.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.62, 0.08), stripe * 0.9);${desert ? `
      diffuseColor.rgb *= vec3(1.18, 1.0, 0.74) * (0.94 + 0.12 * h21(floor(vWP.xz / 11.0)));` : ''}${dune ? `
      float drip = 0.5 + 0.5 * sin(vWP.x * 0.55 + vWP.z * 0.2 + sin(vWP.z * 0.08 + vWP.x * 0.03) * 4.0);
      float dbig = 0.5 + 0.5 * sin(vWP.x * 0.045 + sin(vWP.z * 0.03) * 2.0);
      vec3 dsand = vec3(0.78, 0.6, 0.4) * (0.8 + 0.1 * drip + 0.12 * dbig + 0.05 * h21(floor(vWP.xz / 0.5)));
      diffuseColor.rgb = mix(dsand, diffuseColor.rgb, 0.12 + 0.75 * stripe);` : ''}${glad ? `
      float grr = length(vWP.xz), gan = atan(vWP.z, vWP.x);
      float grake = 0.5 + 0.5 * sin(grr * 2.4 + sin(gan * 7.0 + grr * 0.05) * 0.8);
      vec3 gsand = vec3(0.66, 0.52, 0.36) * (0.88 + 0.06 * grake + 0.1 * vn2(vWP.xz / 6.0) + 0.05 * h21(floor(vWP.xz / 0.35)));
      float gband = (1.0 - smoothstep(0.0, 0.6, abs(grr - 30.0))) + (1.0 - smoothstep(0.0, 0.5, abs(grr - 104.0))) + (1.0 - smoothstep(0.0, 0.35, abs(grr - 8.0)));
      gsand = mix(gsand, vec3(0.5, 0.32, 0.2), gband * 0.55);
      float gblood = smoothstep(0.78, 0.9, vn2(vWP.xz / 4.0 + 17.0)) * smoothstep(0.4, 0.7, vn2(vWP.xz / 0.8));
      gsand *= 1.0 - 0.18 * gblood;
      diffuseColor.rgb = gsand * (0.92 + 0.08 * fwm);` : ''}${ash ? `
      diffuseColor.rgb *= vec3(0.62, 0.55, 0.52) * (0.85 + 0.25 * h21(floor(vWP.xz / 6.0)));` : ''}${autumn ? `
      float lfk = smoothstep(0.55, 0.85, h21(floor(vWP.xz / 7.0)) * 0.65 + h21(floor(vWP.xz / 2.3)) * 0.35);
      vec2 lc = floor(vWP.xz / 0.5);
      vec3 leafC = mix(vec3(0.55, 0.16, 0.05), vec3(0.8, 0.52, 0.12), h21(lc + 7.3)) * (0.7 + 0.3 * h21(lc + 2.1));
      diffuseColor.rgb *= vec3(0.78, 0.72, 0.64) * (0.9 + 0.12 * h21(floor(vWP.xz / 9.0)));
      diffuseColor.rgb = mix(diffuseColor.rgb, leafC, lfk * step(0.45, h21(lc)) * (1.0 - stripe) * 0.75);` : ''}${jungle ? `
      float jm = smoothstep(0.35, 0.7, vn2(vWP.xz / 9.0) * 0.65 + vn2(vWP.xz / 2.2) * 0.35);
      vec3 soil = mix(vec3(0.22, 0.17, 0.11), vec3(0.17, 0.29, 0.11), jm) * (0.86 + 0.14 * vn2(vWP.xz / 0.6));
      diffuseColor.rgb = mix(soil, diffuseColor.rgb * vec3(0.62, 0.7, 0.56), 0.18 + 0.55 * stripe);` : ''}${twister ? `
      float gm = vn2(vWP.xz / 13.0) * 0.6 + vn2(vWP.xz / 3.5) * 0.4;
      vec3 grass = mix(vec3(0.24, 0.32, 0.12), vec3(0.5, 0.46, 0.2), smoothstep(0.3, 0.75, gm)) * (0.82 + 0.22 * vn2(vWP.xz / 0.5));
      grass = mix(grass, vec3(0.3, 0.24, 0.16), smoothstep(0.72, 0.8, vn2(vWP.xz / 8.0 + 5.1)) * 0.8);
      diffuseColor.rgb = mix(grass, diffuseColor.rgb * vec3(0.7, 0.66, 0.58), 0.12 + 0.6 * stripe);` : ''}${toxic ? `
      float tn = vn2(vWP.xz / 7.0) * 0.6 + vn2(vWP.xz / 2.0) * 0.4;
      vec3 slab = diffuseColor.rgb * vec3(0.62, 0.62, 0.52) * (0.85 + 0.2 * vn2(vWP.xz / 0.8));
      slab = mix(slab, vec3(0.27, 0.21, 0.12), smoothstep(0.45, 0.7, tn) * 0.75);
      float pv = vn2(vWP.xz / 11.0 + 3.7) * 0.75 + vn2(vWP.xz / 3.0) * 0.25;
      float pud = smoothstep(0.69, 0.74, pv);
      slab = mix(slab, vec3(0.2, 0.22, 0.08), smoothstep(0.58, 0.69, pv) * 0.55);
      diffuseColor.rgb = mix(slab, vec3(0.36, 0.5, 0.1), pud * 0.9);` : ''}${creep ? `
      diffuseColor.rgb *= vec3(0.62, 0.58, 0.6) * (0.88 + 0.18 * vn2(vWP.xz / 6.0));
      float cdm = 1e5;
      for (int k = 0; k < 10; k++) { vec4 cc = uC[k]; if (cc.w < 0.5 || cc.z < 0.1) continue;
        float wob = (vn2(vWP.xz / 5.0 + float(k) * 3.1) - 0.5) * 5.0 + (vn2(vWP.xz / 1.2) - 0.5) * 1.4;
        cdm = min(cdm, length(vWP.xz - cc.xy) - cc.z + wob * min(1.0, cc.z / 6.0)); }
      float cv = smoothstep(1.0, -1.0, cdm), cedge = smoothstep(2.6, 0.0, abs(cdm));
      float cvn = vn2(vWP.xz / 2.4) * 0.6 + vn2(vWP.xz / 0.7) * 0.4;
      float cvein = 1.0 - smoothstep(0.0, 0.06, abs(vn2(vWP.xz / 3.2 + 9.0) - 0.5));
      float cvein2 = 1.0 - smoothstep(0.0, 0.05, abs(vn2(vWP.xz / 1.1 + 4.0) - 0.5));
      vec3 flesh = mix(vec3(0.16, 0.06, 0.11), vec3(0.36, 0.15, 0.24), cvn) * (0.85 + 0.25 * h21(floor(vWP.xz / 0.6)));
      flesh = mix(flesh, vec3(0.07, 0.03, 0.05), max(cvein, cvein2 * 0.6) * 0.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, flesh, cv);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.1, 0.14), cedge * (1.0 - cv) * 0.6);` : ''}${atom ? `
      diffuseColor.rgb *= vec3(0.8, 0.79, 0.68) * (0.9 + 0.16 * vn2(vWP.xz / 7.0));
      float rv = 0.0, redge = 0.0;
      for (int k = 0; k < 8; k++) { vec4 rr = uR[k]; if (rr.z < 0.5) continue;
        float dd = length(vWP.xz - rr.xy) - rr.z + (vn2(vWP.xz / 4.0 + float(k) * 2.3) - 0.5) * 3.0;
        rv = max(rv, smoothstep(1.5, -3.0, dd) * rr.w);
        redge = max(redge, smoothstep(1.3, 0.0, abs(dd)) * rr.w); }
      float rspk = step(0.93, h21(floor(vWP.xz / 0.22))) * smoothstep(0.35, 0.8, vn2(vWP.xz / 2.5 + uT * 0.05));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.38, 0.15) * (0.8 + 0.3 * vn2(vWP.xz / 2.0)), rv * 0.75);` : ''}${paint ? `
      diffuseColor.rgb *= vec3(1.1, 1.08, 1.04);
      vec2 pj = vec2(vn2(vWP.xz / 2.2), vn2(vWP.xz / 2.2 + 5.3)) - 0.5 + (vec2(vn2(vWP.xz / 0.6 + 2.0), vn2(vWP.xz / 0.6 + 8.0)) - 0.5) * 0.35;
      vec4 pp = texture2D(uP, (vWP.xz + pj * 2.2) / ${(2 * ARENA).toFixed(1)} + 0.5);
      float ppa = smoothstep(0.4, 0.56, pp.r), ppb = smoothstep(0.4, 0.56, pp.g), pmx = max(ppa, ppb);
      float prim = smoothstep(0.22, 0.42, max(pp.r, pp.g)) * (1.0 - pmx);
      float psp = vn2(vWP.xz / 0.9) * 0.6 + vn2(vWP.xz / 0.25) * 0.4;
      vec3 pcy = mix(vec3(0.02, 0.5, 0.82), vec3(0.08, 0.72, 1.0), psp), pmg = mix(vec3(0.78, 0.06, 0.42), vec3(1.0, 0.2, 0.62), psp);
      diffuseColor.rgb = mix(diffuseColor.rgb, pcy, ppa);
      diffuseColor.rgb = mix(diffuseColor.rgb, pmg, ppb * (1.0 - ppa * 0.6));
      diffuseColor.rgb *= 1.0 - 0.3 * prim;` : ''}${quake ? `
      float qn = vn2(vWP.xz / 6.0) * 0.6 + vn2(vWP.xz / 1.4) * 0.4;
      vec3 asph = mix(vec3(0.2, 0.19, 0.18), vec3(0.32, 0.29, 0.25), smoothstep(0.25, 0.8, qn)) * (0.9 + 0.12 * vn2(vWP.xz / 0.4));
      float ck = abs(vn2(vWP.xz / 9.0) - 0.5) + abs(vn2(vWP.xz / 3.5 + 7.0) - 0.5) * 0.5;
      asph = mix(vec3(0.05, 0.045, 0.04), asph, smoothstep(0.02, 0.075, ck));
      asph = mix(asph, vec3(0.42, 0.37, 0.3), smoothstep(0.72, 0.82, vn2(vWP.xz / 13.0 + 3.0)) * 0.5);
      diffuseColor.rgb = mix(asph, diffuseColor.rgb * vec3(0.7, 0.66, 0.6), 0.1 + 0.6 * stripe);` : ''}${scrap ? `
      float rn = vn2(vWP.xz / 7.0) * 0.6 + vn2(vWP.xz / 1.6) * 0.4;
      vec3 dirt = mix(vec3(0.24, 0.19, 0.15), vec3(0.4, 0.27, 0.17), smoothstep(0.3, 0.75, rn)) * (0.88 + 0.14 * vn2(vWP.xz / 0.45));
      float oil = smoothstep(0.7, 0.8, vn2(vWP.xz / 11.0 + 5.0));
      dirt = mix(dirt, vec3(0.06, 0.06, 0.07), oil * 0.85);
      dirt = mix(dirt, vec3(0.32, 0.3, 0.28), step(0.82, h21(floor(vWP.xz / 0.9))) * 0.35);
      diffuseColor.rgb = mix(dirt, diffuseColor.rgb * vec3(0.7, 0.62, 0.55), 0.1 + 0.6 * stripe);` : ''}${salt ? `
      float sc = abs(vn2(vWP.xz / 5.5) - 0.5), sc2 = abs(vn2(vWP.xz / 1.8 + 7.0) - 0.5);
      float crack = (1.0 - smoothstep(0.0, 0.035, sc)) * 0.8 + (1.0 - smoothstep(0.0, 0.025, sc2)) * 0.35;
      vec3 crust = mix(vec3(0.74, 0.72, 0.68), vec3(0.84, 0.82, 0.78), vn2(vWP.xz / 9.0)) * (0.94 + 0.08 * vn2(vWP.xz / 0.5));
      crust = mix(crust, vec3(0.5, 0.48, 0.44), clamp(crack, 0.0, 1.0));
      crust = mix(crust, vec3(0.62, 0.66, 0.68), smoothstep(0.66, 0.8, vn2(vWP.xz / 22.0 + 4.0)) * 0.45);
      diffuseColor.rgb = mix(crust, diffuseColor.rgb * vec3(0.8, 0.78, 0.74), 0.08 + 0.6 * stripe);` : ''}${gale ? `
      float gr = vn2(vWP.xz / 10.0) * 0.6 + vn2(vWP.xz / 2.6) * 0.4;
      vec3 rock = mix(vec3(0.27, 0.26, 0.24), vec3(0.4, 0.38, 0.34), smoothstep(0.3, 0.7, gr)) * (0.86 + 0.16 * vn2(vWP.xz / 0.6));
      float tuft = smoothstep(0.62, 0.78, vn2(vWP.xz / 6.0 + 3.3)) * step(0.4, h21(floor(vWP.xz / 0.7)));
      rock = mix(rock, vec3(0.36, 0.4, 0.2), tuft * 0.7);
      rock = mix(rock, vec3(0.22, 0.21, 0.2), smoothstep(0.7, 0.85, vn2(vWP.xz / 16.0 + 9.0)) * 0.5);
      diffuseColor.rgb = mix(rock, diffuseColor.rgb * vec3(0.72, 0.7, 0.66), 0.1 + 0.62 * stripe);` : ''}${icelake ? `
      float icr1 = abs(vn2(vWP.xz / 6.0) - 0.5), icr2 = abs(vn2(vWP.xz / 2.1 + 4.3) - 0.5);
      vec3 icec = mix(vec3(0.36, 0.52, 0.64), vec3(0.58, 0.7, 0.8), vn2(vWP.xz / 14.0)) * (0.92 + 0.08 * vn2(vWP.xz / 0.7));
      icec = mix(icec, vec3(0.16, 0.3, 0.42), smoothstep(0.6, 0.8, vn2(vWP.xz / 9.0 + 2.0)) * 0.55);
      icec = mix(icec, vec3(0.8, 0.88, 0.94), smoothstep(0.62, 0.78, vn2(vWP.xz / 4.0 + 8.0)) * 0.3);
      float icrk = (1.0 - smoothstep(0.0, 0.014, icr1)) * 0.75 + (1.0 - smoothstep(0.0, 0.008, icr2)) * 0.4;
      icec = mix(icec, vec3(0.86, 0.93, 0.98), icrk);
      diffuseColor.rgb = mix(icec, diffuseColor.rgb, 0.08 + 0.7 * stripe);` : ''}${cyber ? `
      diffuseColor.rgb = mix(vec3(0.035, 0.03, 0.06) * (0.8 + 0.4 * h21(floor(vWP.xz / 8.0))), diffuseColor.rgb * 0.3, stripe);` : ''}${club ? `
      vec2 dtf = abs(fract(vWP.xz / 8.0) - 0.5); float dgap = smoothstep(0.43, 0.47, max(dtf.x, dtf.y));
      vec3 dglass = vec3(0.05, 0.04, 0.08) * (0.85 + 0.3 * h21(floor(vWP.xz / 8.0) + 9.0)) * (0.92 + 0.08 * vn2(vWP.xz / 0.7));
      diffuseColor.rgb = mix(mix(dglass, vec3(0.012, 0.01, 0.02), dgap), diffuseColor.rgb * 0.3, stripe);` : ''}${grid ? `
      diffuseColor.rgb *= vec3(0.42, 0.45, 0.5);` : ''}${PR ? `
      float rr = length(vWP.xz), aa = atan(vWP.z, vWP.x);
      diffuseColor.rgb *= vec3(0.86, 0.9, 0.96);
      float rad = 1.0 - smoothstep(0.0, 0.006, abs(fract(aa * 24.0 / 6.2832) - 0.5) * 6.2832 / 24.0 * 0.5);
      float rng = max(gridLine(rr, 24.0, 0.25), 0.0);
      diffuseColor.rgb *= 1.0 - 0.18 * max(rad * step(30.0, rr), rng);
      float edgeK = smoothstep(${(PR - 6).toFixed(1)}, ${(PR - 5.6).toFixed(1)}, rr) * (1.0 - smoothstep(${(PR - 2.4).toFixed(1)}, ${(PR - 2.0).toFixed(1)}, rr));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.1), vec3(0.9, 0.66, 0.1), step(0.5, fract(aa * 90.0 / 6.2832))), edgeK);` : ''}${abyss ? `
      float rip = 0.5 + 0.5 * sin(vWP.x * 0.9 + sin(vWP.z * 0.13) * 3.0);
      vec3 sand = vec3(0.2, 0.24, 0.21) * (0.82 + 0.1 * rip + 0.1 * h21(floor(vWP.xz / 0.6)) + 0.08 * h21(floor(vWP.xz / 9.0)));
      float weed = smoothstep(0.7, 0.9, h21(floor(vWP.xz / 5.0)) * 0.6 + h21(floor(vWP.xz / 1.4)) * 0.4);
      sand = mix(sand, vec3(0.12, 0.26, 0.2), weed * 0.7);
      diffuseColor.rgb = mix(sand, diffuseColor.rgb * 0.55, 0.15 + 0.65 * stripe);` : ''}${cave ? `
      float cn = vn2(vWP.xz / 7.0) * 0.6 + vn2(vWP.xz / 1.7) * 0.4;
      vec3 bas = mix(vec3(0.075, 0.07, 0.09), vec3(0.16, 0.145, 0.18), smoothstep(0.25, 0.8, cn)) * (0.86 + 0.16 * vn2(vWP.xz / 0.45));
      bas = mix(bas, vec3(0.04, 0.035, 0.05), smoothstep(0.68, 0.82, vn2(vWP.xz / 15.0 + 4.0)) * 0.6);
      float cvn = 1.0 - smoothstep(0.0, 0.03, abs(vn2(vWP.xz / 11.0) - 0.5));
      bas = mix(bas, vec3(0.22, 0.4, 0.6), cvn * 0.5);
      diffuseColor.rgb = mix(bas, diffuseColor.rgb * 0.35, 0.1 + 0.5 * stripe);` : ''}${lunar ? `
      vec3 rc = vec3(0.5, 0.5, 0.49) * (0.74 + 0.1 * h21(floor(vWP.xz / 0.7)) + 0.1 * h21(floor(vWP.xz / 5.0)));
      for (int q = 0; q < 2; q++) {
        float sz = q == 0 ? 26.0 : 9.0;
        vec2 cc = floor(vWP.xz / sz) + float(q) * 17.0; vec2 ctr = (floor(vWP.xz / sz) + 0.25 + vec2(h21(cc), h21(cc + 3.7)) * 0.5) * sz;
        float cr = sz * (0.12 + 0.2 * h21(cc + 9.1)) * step(0.35, h21(cc + 5.3));
        float dd = length(vWP.xz - ctr) / max(cr, 0.01);
        float bowl = smoothstep(1.0, 0.45, dd) * 0.32, rim = smoothstep(0.75, 1.0, dd) * smoothstep(1.4, 1.0, dd) * 0.22;
        rc *= 1.0 - bowl + rim;
      }
      diffuseColor.rgb = mix(rc, diffuseColor.rgb * 0.85, 0.16 + 0.7 * stripe);` : ''}${forge ? `
      float ld = lavaD(vWP.xz);
      vec3 bas = vec3(0.13, 0.11, 0.105) * (0.75 + 0.2 * h21(floor(vWP.xz / 1.3)) + 0.15 * h21(floor(vWP.xz / 7.0)));
      bas = mix(bas, vec3(0.12, 0.09, 0.08), smoothstep(9.0, 5.0, ld));
      diffuseColor.rgb = mix(bas, diffuseColor.rgb * 0.6, 0.65 * stripe);
      diffuseColor.rgb *= 1.0 - 0.9 * smoothstep(5.2, 4.6, ld);` : ''}${storm ? `
      float wet = smoothstep(0.55, 0.8, h21(floor(vWP.xz / 9.0)) * 0.6 + h21(floor(vWP.xz / 3.0)) * 0.4);
      diffuseColor.rgb *= 0.46 - 0.2 * wet;` : ''}${snow ? `
      float sn = 0.55 + 0.25 * h21(floor(vWP.xz / 7.0)) + 0.2 * h21(floor(vWP.xz / 1.3));
      float drift = smoothstep(0.25, 0.75, sin(vWP.x * 0.045 + sin(vWP.z * 0.03) * 2.0) * 0.5 + 0.5);
      float cover = clamp(0.8 + 0.17 * drift - 0.35 * stripe, 0.0, 0.97);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.74, 0.8, 0.88), vec3(0.88, 0.91, 0.95), drift) * (0.93 + 0.07 * sn), cover);` : ''}`,
    emit: atom ? `
      float rpl = 0.5 + 0.5 * sin(uT * 3.0 - length(vWP.xz) * 0.15);
      totalEmissiveRadiance += vec3(0.5, 1.0, 0.16) * (rv * (0.03 + 0.04 * rpl) + rspk * rv * 0.6 + redge * (0.22 + 0.18 * rpl));` : creep ? `
      float cpl = 0.5 + 0.5 * sin(uT * 2.2 + vWP.x * 0.09 + vWP.z * 0.07);
      totalEmissiveRadiance += vec3(0.42, 1.0, 0.14) * (cvein * cv * (0.12 + 0.3 * cpl) + cvein2 * cv * 0.06 + cedge * (0.18 + 0.12 * cpl));` : night ? `
      float ed2 = max(abs(vWP.x), abs(vWP.z));
      float st2 = step(${ARENA.toFixed(1)} - 3.0, ed2) * step(ed2, ${ARENA.toFixed(1)} - 1.6) * step(0.5, fract((vWP.x + vWP.z) / 4.0));
      float ln = max(gridLine(vWP.x, 32.0, 0.25), gridLine(vWP.z, 32.0, 0.25));
      totalEmissiveRadiance += vec3(1.0, 0.62, 0.12) * st2 * 1.6 + vec3(0.25, 0.6, 0.9) * ln * 0.06;` : cyber ? `
      float cg8 = max(gridLine(vWP.x, 8.0, 0.1), gridLine(vWP.z, 8.0, 0.1));
      float cg32 = max(gridLine(vWP.x, 32.0, 0.22), gridLine(vWP.z, 32.0, 0.22));
      float cpl = 0.5 + 0.5 * sin(length(vWP.xz) * 0.06 - uT * 1.6);
      vec2 ccell = floor(vWP.xz / 8.0); float cblk = step(0.93, h21(ccell + floor(uT * 0.5)));
      totalEmissiveRadiance += vec3(0.1, 0.7, 1.0) * cg8 * 0.28 + vec3(1.0, 0.18, 0.8) * cg32 * (0.35 + 0.65 * cpl) + vec3(0.1, 0.5, 0.9) * cblk * 0.05;${club ? `
      {
        vec2 tc = floor(vWP.xz / 8.0); float bi = floor(uB.x), bp = uB.x - bi;
        float pulse = exp(-max(bp, 0.0) * 5.0);
        float lit = max(step(0.58, h21(tc + vec2(bi * 0.37, bi * 0.71))), uB.w);
        vec3 hue = 0.5 + 0.5 * cos(6.2832 * (h21(tc + 3.1) + uB.w * bi * 0.13 + vec3(0.0, 0.33, 0.67)));
        vec2 tf = abs(fract(vWP.xz / 8.0) - 0.5); float inner = 1.0 - smoothstep(0.38, 0.45, max(tf.x, tf.y));
        float board = step(max(abs(vWP.x), abs(vWP.z)), ${(ARENA - 3).toFixed(1)});
        float hotNow = step(mod(tc.x + tc.y + bi, 2.0), 0.5), hotNext = 1.0 - hotNow;
        totalEmissiveRadiance += hue * inner * board * (0.035 + (0.2 + 0.5 * uB.w) * lit * pulse);
        if (uB.y > 1.5) totalEmissiveRadiance += vec3(1.0, 0.22, 0.85) * inner * board * hotNow * (0.18 + 2.4 * pulse);
        if (uB.z > 1.5) totalEmissiveRadiance += vec3(1.0, 0.08, 0.12) * inner * board * hotNext * smoothstep(0.3, 1.0, bp) * (0.55 + 0.45 * step(0.5, fract(bp * 8.0)));
        else if (uB.y > 0.5) totalEmissiveRadiance += vec3(1.0, 0.1, 0.15) * inner * board * hotNow * 0.5 * pulse;
      }` : ''}` : grid ? `
      float sl = max(gridLine(vWP.x, 40.0, 0.35), gridLine(vWP.z, 40.0, 0.35));
      totalEmissiveRadiance += vec3(0.2, 0.45, 0.8) * sl * 0.12;
      for (int k = 0; k < 4; k++) {
        vec4 zz = uZ[k]; if (zz.z < 0.5) continue;
        vec2 dd = abs(vWP.xz - zz.xy); float m = max(dd.x, dd.y); float ins = step(m, 20.0); float edg = ins * smoothstep(18.0, 20.0, m);
        float bl = 0.5 + 0.5 * sin(uT * 14.0);
        if (zz.z < 1.5) totalEmissiveRadiance += vec3(1.0, 0.62, 0.08) * (edg * (0.7 + 0.8 * bl) + ins * 0.05 * bl);
        else { float arc = max(gridLine(vWP.x + sin(vWP.z * 0.7 + uT * 9.0) * 0.8, 4.0, 0.14), gridLine(vWP.z + sin(vWP.x * 0.6 - uT * 8.0) * 0.8, 4.0, 0.14)); float fl = step(0.35, h21(floor(vWP.xz / 2.0) + floor(uT * 12.0)));
          totalEmissiveRadiance += vec3(0.3, 0.65, 1.0) * ins * (0.12 + arc * 0.9 * fl) + vec3(0.6, 0.85, 1.0) * edg * 1.2; }
      }` : forge ? `
      float lv = lavaD(vWP.xz);
      vec2 fq = vWP.xz * 0.35 + vec2(uT * 0.25, uT * 0.17);
      float fl = 0.55 + 0.25 * sin(fq.x * 2.1 + sin(fq.y * 1.7 + uT * 0.6) * 1.5) + 0.08 * h21(floor(vWP.xz * 1.2 + floor(uT * 2.0)));
      float molten = smoothstep(5.0, 3.6, lv);
      float crust = smoothstep(0.62, 0.9, h21(floor(vWP.xz / 1.6 + vec2(floor(uT * 0.4), 0.0)))) * smoothstep(4.0, 1.5, lv);
      vec3 lc = mix(vec3(0.95, 0.16, 0.02), vec3(1.0, 0.5, 0.1), fl * fl) * (0.75 + 0.7 * fl) * (1.0 - 0.6 * crust);
      float edge = smoothstep(8.0, 5.0, lv) * (1.0 - molten);
      float crack = (1.0 - smoothstep(0.0, 0.06, abs(fract(vWP.x / 5.3 + sin(vWP.z * 0.21) * 0.7) - 0.5))) * step(0.86, h21(floor(vWP.xz / 10.0))) * step(9.0, lv);
      totalEmissiveRadiance += lc * molten + vec3(1.0, 0.32, 0.06) * (edge * 0.25 + crack * 0.45);` : abyss ? `
      vec2 cq = vWP.xz * 0.5; float ct = uT * 0.9;
      float cw = abs(sin(cq.x * 1.3 + sin(cq.y * 0.9 + ct) * 1.4 + ct * 0.7) + sin(cq.y * 1.1 + sin(cq.x * 0.8 - ct * 0.9) * 1.6 - ct * 0.5));
      float cau = 1.0 - smoothstep(0.0, 0.16, cw);
      totalEmissiveRadiance += vec3(0.25, 0.75, 0.85) * cau * 0.16;` : cave ? `
      float cv1 = 1.0 - smoothstep(0.0, 0.03, abs(vn2(vWP.xz / 11.0) - 0.5));
      float cv2 = (1.0 - smoothstep(0.0, 0.018, abs(vn2(vWP.xz / 4.0 + 3.1) - 0.5))) * step(0.55, vn2(vWP.xz / 23.0 + 1.7));
      totalEmissiveRadiance += vec3(0.3, 0.55, 1.0) * (cv1 * 0.32 + cv2 * 0.18) * (0.75 + 0.25 * sin(uT * 0.8 + vWP.x * 0.05 + vWP.z * 0.03));` : '',
  });
  const floor = new THREE.Mesh(PR ? new THREE.CircleGeometry(PR, 180).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), floorMat);
  floor.receiveShadow = true; group.add(floor);
  HEX.on = collapse; HEX.pads.length = 0;
  if (collapse) { floor.visible = false; buildHexDeck(group, PR); }
  if (PR && !glad && !collapse) {
    const skirtM = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.6, metalness: 0.6 });
    group.add(new THREE.Mesh(new THREE.CylinderGeometry(PR, PR * 0.9, 9, 120, 1, true).translate(0, -4.5, 0), skirtM));
    group.add(new THREE.Mesh(new THREE.CylinderGeometry(PR * 0.9, PR * 0.35, 26, 120, 1, true).translate(0, -22, 0), skirtM));
    const ribs = [];
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; ribs.push(new THREE.BoxGeometry(2.2, 30, PR * 0.62).translate(0, -20, PR * 0.62).rotateY(a)); }
    const rb = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(ribs), skirtM); group.add(rb);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(PR - 0.6, PR - 0.6, 3.2, 180, 1, true).translate(0, 1.6, 0), new THREE.MeshBasicMaterial({ color: 0x58d8ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    group.add(rail);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(PR - 0.6, 0.12, 6, 180).rotateX(Math.PI / 2).translate(0, 3.2, 0), new THREE.MeshBasicMaterial({ color: 0x9fe8ff })); group.add(lip);
  }

  // ---- buildings (merged box geometry)
  const bldMat = panelMaterial(0x4a5260, {
    rough: 0.7, metal: 0.25,
    rgh: `roughnessFactor = mix(roughnessFactor, 0.14, bwin) - 0.12 * bwet; metalnessFactor = mix(metalnessFactor, 0.55, bwin);`, frag: `
      vec3 n = abs(vWN);
      float hl = gridLine(vWP.y, 3.5, 0.12);
      float vl = n.x > 0.5 ? gridLine(vWP.z, 4.0, 0.1) : (n.z > 0.5 ? gridLine(vWP.x, 4.0, 0.1) : max(gridLine(vWP.x, 4.0, 0.1), gridLine(vWP.z, 4.0, 0.1)));
      float tone = 0.85 + 0.2 * h21(floor(vWP.xz / 6.0) + floor(vWP.y / 3.5));
      diffuseColor.rgb *= tone * (1.0 - 0.35 * max(hl, vl));
      float bwin = 0.0, bwet = 0.0;
      if (n.y < 0.5) { float win = step(0.62, fract(vWP.y / 3.5)) * step(fract(vWP.y / 3.5), 0.82);
        float wu = n.x > 0.5 ? vWP.z : vWP.x;
        float mull = gridLine(wu, 2.0, 0.07);                                                // mullions between panes
        bwin = win * (1.0 - mull);
        vec3 gl = vec3(0.13, 0.16, 0.21) * (0.8 + 0.4 * h21(vec2(floor(wu / 2.0), floor(vWP.y / 3.5))));
        #ifdef USE_FOG
        vec3 rv = reflect(normalize(vWP - cameraPosition), normalize(vWN));
        float fr = pow(1.0 - abs(dot(normalize(cameraPosition - vWP), normalize(vWN))), 3.0);
        gl = mix(gl, fogColor * (0.55 + 0.45 * clamp(rv.y + 0.3, 0.0, 1.0)), 0.18 + 0.5 * fr);   // windows pick up the sky
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(gl, vec3(0.07, 0.08, 0.1), mull), win * 0.85);
        float gr = smoothstep(4.5, 0.0, vWP.y) * (0.7 + 0.3 * vn2(vec2(wu * 0.6, vWP.y)));      // splash grime at the base
        float rs = smoothstep(0.55, 0.9, vn2(vec2(wu * 1.7, vWP.y * 0.06))) * smoothstep(0.9, 0.62, fract(vWP.y / 3.5));   // streaks under sills
        bwet = rs;
        diffuseColor.rgb *= 1.0 - 0.32 * gr - 0.14 * rs * (1.0 - win);
      } else {
        diffuseColor.rgb *= 0.9 + 0.15 * vn2(vWP.xz / 3.0);                                // roof patches
      }${abyss ? `
      diffuseColor.rgb *= vec3(0.5, 0.68, 0.7);
      if (vWN.y > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.3, 0.22), 0.55 + 0.3 * h21(floor(vWP.xz / 1.5)));
      else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.3, 0.24), smoothstep(2.5, 0.0, vWP.y) * 0.7);` : ''}${cave ? `
      diffuseColor.rgb *= vec3(0.42, 0.4, 0.5);` : ''}${cyber ? `
      diffuseColor.rgb *= 0.3;` : ''}${toxic ? `
      diffuseColor.rgb *= vec3(0.78, 0.74, 0.62);
      float rs = smoothstep(0.55, 0.85, vn2(vec2(vWP.x + vWP.z, vWP.y * 2.0) / 1.8));
      if (vWN.y < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.4, 0.26, 0.14), max(rs * 0.5, smoothstep(2.0, 0.0, vWP.y) * 0.55));` : ''}${jungle ? `
      diffuseColor.rgb *= vec3(0.74, 0.74, 0.64);
      float mo = smoothstep(0.5, 0.8, vn2(vec2(vWP.x + vWP.z, vWP.y) / 2.5));
      if (vWN.y > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.32, 0.12), 0.75);
      else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.32, 0.14), max(smoothstep(4.0, 0.0, vWP.y) * 0.8, mo * 0.4));` : ''}${snow ? `
      if (vWN.y > 0.5) diffuseColor.rgb = vec3(0.84, 0.88, 0.93) * (0.92 + 0.08 * h21(floor(vWP.xz / 2.0)));
      else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.9), step(0.5, fract(vWP.y / 3.5 + 0.38)) * step(fract(vWP.y / 3.5 + 0.38), 0.53) * 0.75);` : ''}${glad ? `
      bwin = 0.0; bwet = 0.0;
      float gcs = gridLine(vWP.y, 1.25, 0.05), gcv = gridLine(vWP.x + vWP.z + step(0.5, fract(vWP.y / 2.5)) * 0.9, 1.8, 0.05);
      diffuseColor.rgb = vec3(0.68, 0.59, 0.46) * (0.8 + 0.2 * h21(vec2(floor((vWP.x + vWP.z) / 1.8), floor(vWP.y / 1.25)))) * (1.0 - 0.3 * max(gcs, gcv));
      diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(2.5, 0.0, vWP.y);` : ''}`,
    emit: night ? `
      if (abs(vWN.y) < 0.5) {
        float fy = fract(vWP.y / 3.5); float wn = step(0.62, fy) * step(fy, 0.82);
        float hx = fract((vWP.x + vWP.z) / 2.0); wn *= step(0.18, hx) * step(hx, 0.82);
        vec2 cid = vec2(floor((vWP.x + vWP.z) / 2.0), floor(vWP.y / 3.5));
        float lit = step(0.6, h21(cid));
        vec3 wc = mix(vec3(1.0, 0.72, 0.38), vec3(0.55, 0.82, 1.0), step(0.55, h21(cid + 7.3)));
        totalEmissiveRadiance += wc * wn * lit * (0.35 + 0.55 * h21(cid + 3.1));
      }` : cyber ? `
      vec3 cn2 = abs(vWN);
      float ch2 = gridLine(vWP.y, 3.5, 0.07);
      float cv2 = cn2.x > 0.5 ? gridLine(vWP.z, 4.0, 0.06) : (cn2.z > 0.5 ? gridLine(vWP.x, 4.0, 0.06) : 0.0);
      vec2 ccid = vec2(floor((vWP.x + vWP.z) / 4.0), floor(vWP.y / 3.5));
      vec3 clc = mix(vec3(0.1, 0.7, 1.0), vec3(1.0, 0.2, 0.8), step(0.72, h21(ccid)));
      totalEmissiveRadiance += clc * max(ch2, cv2) * (0.12 + 0.45 * step(0.55, h21(ccid + 2.0)));` : '',
  });
  const boxes = [];
  const free = (x, z, r) => {
    if (collapse) return false;   // the collapse deck keeps only its anchor pillars: anything else would hang over a hole
    if (PR && Math.hypot(x, z) > PR - 16 - r) return false;
    if (Math.hypot(x, z - 120) < 28 || Math.hypot(x, z) < 26) return false;   // spawn + centre plaza
    if (stadium && Math.abs(x) < 128 + r && Math.abs(z) < 92 + r) return false;   // the pitch, its stands and floodlights
    if (road && roadD(x, z) < (road.wide ? 17 : road.trail ? 25 : 11) + r) return false;
    if (forge && lavaD(x, z) < 9 + r) return false;
    for (const q of relaySites) if (Math.hypot(x - q.x, z - q.z) < 18 + r) return false;
    for (const s of solids) {
      if (x + r > s.min.x - 6 && x - r < s.max.x + 6 && z + r > s.min.z - 6 && z - r < s.max.z + 6) return false;
    }
    return true;
  };
  if (glad) {   // coliseum: two rings of stone pillars and four low altar blocks for cover (all collidable)
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, x = Math.round(Math.cos(a) * 70), z = Math.round(Math.sin(a) * 70); boxes.push([x, z, 5, 5, 10]); addSolid(x, z, 5, 5, 10, 0, 'building'); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, x = Math.round(Math.cos(a) * 100), z = Math.round(Math.sin(a) * 100); boxes.push([x, z, 6, 6, 12]); addSolid(x, z, 6, 6, 12, 0, 'building'); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, x = Math.round(Math.cos(a) * 28), z = Math.round(Math.sin(a) * 28); boxes.push([x, z, 9, 9, 3.2]); addSolid(x, z, 9, 9, 3.2, 0, 'building'); }
    buildStands(group, PR);
  }
  if (stadium) buildPitch(group);
  if (collapse) {   // anchor pillars and low walls; every tile they stand on is permanent, so is the spawn tile
    for (const [x, z, w, d, h] of HEX_PILLARS) { boxes.push([x, z, w, d, h]); addSolid(x, z, w, d, h, 0, 'building'); }
    for (let i = 0; i < HEX.n; i++) {
      const x = HEX.x[i], z = HEX.z[i];
      if (HEX_PILLARS.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + 3 && Math.abs(z - pz) < d / 2 + 3) || Math.hypot(x, z - 70) < 8) HEX.perm[i] = 1;
    }
  }
  let tries = 0;
  while (boxes.length < (glad || collapse ? 0 : 30) && tries++ < 2000) {
    const w = 10 + Math.floor(rnd() * 4) * 4, d = 10 + Math.floor(rnd() * 4) * 4;
    const h = cave ? 7 + Math.floor(rnd() * 4) * 2.5 : 7 + Math.floor(rnd() * 6) * 3.5;   // a cave keeps every roof 7 m under the ceiling
    const x = Math.round(((rnd() * 2 - 1) * (ARENA - 25)) / 4) * 4, z = Math.round(((rnd() * 2 - 1) * (ARENA - 25)) / 4) * 4;
    if (!free(x, z, Math.max(w, d) / 2)) continue;
    boxes.push([x, z, w, d, h]); addSolid(x, z, w, d, h, 0, 'building');
    if (!cave && rnd() < 0.35) {   // roof block
      const w2 = w * 0.5, d2 = d * 0.5, h2 = 3.5 + rnd() * 4;
      boxes.push([x, z, w2, d2, h2, h]); addSolid(x, z, w2, d2, h2, h, 'building');
    }
  }
  const nBld = boxes.length;   // rooftop clutter goes on these (not on the perimeter wall)
  // perimeter wall + far skyline (not playable)
  const wallH = 14;
  if (!PR) for (const [x, z, w, d] of [[0, -ARENA - 2, ARENA * 2 + 8, 4], [0, ARENA + 2, ARENA * 2 + 8, 4], [-ARENA - 2, 0, 4, ARENA * 2 + 8], [ARENA + 2, 0, 4, ARENA * 2 + 8]]) {
    boxes.push([x, z, w, d, wallH]); addSolid(x, z, w, d, 60, 0, 'wall');
  }
  const skyline = [];
  for (let i = 0; i < (PR ? 0 : 90); i++) {
    const a = rnd() * Math.PI * 2, r = 260 + rnd() * 260;
    skyline.push([Math.cos(a) * r, Math.sin(a) * r, 14 + rnd() * 30, 14 + rnd() * 30, 10 + rnd() * 60]);
  }
  const geos = [];
  for (const b of [...boxes, ...skyline]) {
    const [x, z, w, d, h, y0 = 0] = b;
    geos.push(new THREE.BoxGeometry(w, h, d).translate(x, y0 + h / 2, z));
  }
  const merged = mergeBoxes(geos);
  const bld = new THREE.Mesh(merged, bldMat); bld.castShadow = true; bld.receiveShadow = true; group.add(bld);

  // ---- rooftop clutter (visual only, no collision): parapets, HVAC units, vents, water tanks, masts with blinking
  // aviation lights; the far skyline gets masts too so the horizon has lights at night
  if (!PR) {
    const rg = [], lg = [];
    const B = (w, h, d, x, y, z) => rg.push(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
    const C = (r, h, x, y, z, seg = 10, r2 = r) => rg.push(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y + h / 2, z));
    const L = (x, y, z, sz) => {
      const g = new THREE.BoxGeometry(sz, sz, sz).translate(x, y, z), ph = rnd();
      g.setAttribute('aPh', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(ph), 1)); lg.push(g);
    };
    const mast = (x, y, z, h, far) => {
      const k = far ? 3 : 1;
      C(0.12 * k, h, x, y, z, 6, 0.05 * k); B(1.0 * k, 0.08 * k, 0.08 * k, x, y + h * 0.62, z); B(0.08 * k, 0.08 * k, 0.7 * k, x, y + h * 0.4, z);
      L(x, y + h + 0.15 * k, z, far ? 2.6 : 0.36);
    };
    const tops = boxes.slice(0, nBld);
    for (const [x, z, w, d, h, y0 = 0] of tops) {
      const top = y0 + h, cap = tops.find((q) => (q[5] || 0) === top && q[0] === x && q[1] === z);
      const pt = 0.3, ph = y0 ? 0.45 : 0.75;
      B(w + pt, ph, pt, x, top, z - d / 2); B(w + pt, ph, pt, x, top, z + d / 2); B(pt, ph, d - pt, x - w / 2, top, z); B(pt, ph, d - pt, x + w / 2, top, z);
      const spot = (m) => {
        for (let t = 0; t < 14; t++) {
          const px = x + (rnd() - 0.5) * (w - 2 * m), pz = z + (rnd() - 0.5) * (d - 2 * m);
          if (cap && Math.abs(px - x) < cap[2] / 2 + m && Math.abs(pz - z) < cap[3] / 2 + m) continue;
          return [px, pz];
        }
        return null;
      };
      const nAC = y0 ? (rnd() < 0.5 ? 1 : 0) : 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < nAC; i++) {
        const q = spot(1.8); if (!q) continue;
        const rot = rnd() < 0.5, aw = rot ? 1.5 : 2.2, ad = rot ? 2.2 : 1.5;
        B(aw, 1.0, ad, q[0], top, q[1]); B(aw * 0.92, 0.1, ad * 0.92, q[0], top + 1.0, q[1]); C(0.46, 0.14, q[0], top + 1.05, q[1], 14);
        B(0.18, 0.18, 1.4, q[0] + aw / 2 + 0.1, top + 0.2, q[1]);   // duct stub
      }
      for (let i = 0, nv = Math.floor(rnd() * 3); i < nv; i++) {
        const q = spot(0.8); if (!q) continue;
        const vh = 0.7 + rnd() * 1.0; C(0.2, vh, q[0], top, q[1], 8); C(0.34, 0.16, q[0], top + vh, q[1], 8, 0.12);
      }
      if (!y0 && !cap && rnd() < 0.3) {
        const q = spot(2.3);
        if (q) {
          for (const [lx, lz] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]]) B(0.16, 1.5, 0.16, q[0] + lx, top, q[1] + lz);
          C(1.4, 2.6, q[0], top + 1.5, q[1], 16); C(1.5, 0.12, q[0], top + 2.7, q[1], 16); C(1.45, 0.6, q[0], top + 4.1, q[1], 16, 0.05);
        }
      }
      if (!cave && rnd() < (h > 20 ? 0.6 : 0.25)) { const q = spot(1.2); if (q) mast(q[0], top, q[1], 4 + rnd() * 6); }
    }
    for (const [x, z, w, d, h] of skyline) if (!cave && h > 30 && rnd() < 0.6) mast(x + (rnd() - 0.5) * w * 0.5, h, z + (rnd() - 0.5) * d * 0.5, 6 + rnd() * 12, true);
    const roofMat = panelMaterial(0x5c636e, { rough: 0.75, metal: 0.35, frag: `
      diffuseColor.rgb *= 0.78 + 0.3 * h21(floor(vWP.xz * 0.45) + floor(vWP.y * 0.7));
      if (vWN.y > 0.5) diffuseColor.rgb *= 0.88 + 0.12 * vn2(vWP.xz * 2.0);
      else diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.55, 0.0, fract(vWP.y));${snow ? `
      if (vWN.y > 0.5) diffuseColor.rgb = vec3(0.84, 0.88, 0.93);` : ''}${desert ? `
      if (vWN.y > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.55, 0.42), 0.6);` : ''}${abyss ? `
      diffuseColor.rgb *= vec3(0.5, 0.68, 0.7);` : ''}${jungle ? `
      if (vWN.y > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.32, 0.12), 0.6);` : ''}${cyber ? `
      diffuseColor.rgb *= 0.3;` : ''}` });
    const roof = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(rg), roofMat); roof.castShadow = true; roof.receiveShadow = true; group.add(roof);
    const dark = /night|lockdown|wanted|stadium|storm|thunder|grid|cyber|rift|meteor|ion|abyss|fog|lunar|eclipse|cave|club/.test(env);
    const lMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uK: { value: dark ? 1 : 0.4 } }]), fog: true, toneMapped: false,
      vertexShader: `attribute float aPh; varying float vPh;
        #include <common>
        #include <fog_pars_vertex>
        void main(){ vPh = aPh; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uT; uniform float uK; varying float vPh;
        #include <common>
        #include <fog_pars_fragment>
        void main(){ float b = fract(uT * 0.6 + vPh); float on = smoothstep(0.0, 0.04, b) * (1.0 - smoothstep(0.16, 0.3, b));
          gl_FragColor = vec4(vec3(1.0, 0.1, 0.05) * (0.5 + uK * (0.9 + on * 6.0)), 1.0);
        #include <fog_fragment>
        }`,
    });
    lMat.uniforms.uT = LAVA.uT;   // shared clock, advanced every frame
    if (lg.length) group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(lg), lMat));
  }

  // ---- kit props (baked)
  const place = [];
  const M4 = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
  const scatter = (n, r, fn) => {
    let k = 0, t = 0;
    while (k < n && t++ < 3000) {
      const x = (rnd() * 2 - 1) * (ARENA - 12), z = (rnd() * 2 - 1) * (ARENA - 12);
      if (!free(x, z, r)) continue;
      fn(x, z); k++;
    }
  };
  if (!glad) scatter(16, 2, (x, z) => { place.push({ kit: 'P_Pillar', matrix: M4(x, 0, z) }); addSolid(x, z, 2, 2, 8, 0, 'pillar'); });
  if (!glad) scatter(18, 4, (x, z) => {
    const rot = rnd() < 0.5 ? 0 : Math.PI / 2, w = rot ? 2.5 : 5, d = rot ? 5 : 2.5;
    place.push({ kit: 'P_Crate', matrix: M4(x, 0, z, rot) }); addSolid(x, z, w, d, 2.5, 0, 'crate');
    if (rnd() < 0.4) { place.push({ kit: 'P_Crate', matrix: M4(x, 2.5, z, rot) }); addSolid(x, z, w, d, 2.5, 2.5, 'crate'); }
  });
  if (!glad) scatter(22, 2.5, (x, z) => {
    const rot = rnd() < 0.5 ? 0 : Math.PI / 2;
    place.push({ kit: 'P_Barrier', matrix: M4(x, 0, z, rot) }); addSolid(x, z, rot ? 0.9 : 3, rot ? 3 : 0.9, 1.1, 0, 'barrier');
  });
  if (grid) {   // power plant: transmission pylons and transformers
    scatter(14, 5, (x, z) => { place.push({ kit: 'P_Pylon', matrix: M4(x, 0, z, rnd() < 0.5 ? 0 : Math.PI / 2, 1.1) }); addSolid(x, z, 3.0, 3.0, 11, 0, 'pylon'); });
    scatter(22, 3, (x, z) => { const r = rnd() < 0.5 ? 0 : Math.PI / 2; place.push({ kit: 'P_Transformer', matrix: M4(x, 0, z, r, 1) }); addSolid(x, z, r ? 2.2 : 3.2, r ? 3.2 : 2.2, 3.2, 0, 'transformer'); });
  }
  STORM_RODS.length = 0;
  if (thunder) {   // thunderhead: six lightning towers spread around the arena, each covering 14 m from storm bolts
    for (let i = 0; i < 6; i++) {
      for (let t = 0; t < 40; t++) {
        const a = (i + 0.2 + rnd() * 0.6) / 6 * Math.PI * 2, r = (i % 2 ? 0.62 : 0.34 + 0.1 * rnd()) * ARENA + t * 0.5 * (rnd() - 0.5);
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (!free(x, z, 3)) continue;
        place.push({ kit: 'D_Rod', matrix: M4(x, 0, z, rnd() * 6.28, 2.4) }); addSolid(x, z, 1.8, 1.8, 15, 0, 'rod'); STORM_RODS.push({ x, z, top: 6.7 * 2.4 }); break;
      }
    }
  }
  if (quake) {   // fault-line city: broken columns, toppled barriers and debris
    scatter(18, 3, (x, z) => { place.push({ kit: 'P_Pillar', matrix: M4(x, 0, z, rnd() * 6.28, 0.6 + rnd() * 0.5) }); addSolid(x, z, 1.8, 1.8, 5, 0, 'pillar'); });
    scatter(26, 2.5, (x, z) => { place.push({ kit: 'P_Barrier', matrix: M4(x, 0, z, rnd() * 6.28, 1) }); addSolid(x, z, 2.2, 2.2, 1.2, 0, 'barrier'); });
    scatter(10, 4, (x, z) => { const rot = rnd() * 0.6; place.push({ kit: 'P_Crate', matrix: M4(x, 0, z, rot) }); addSolid(x, z, 4.2, 4.2, 2.5, 0, 'crate'); });
  }
  if (wreck) {   // salvage field: toppled mech hulks
    scatter(20, 7, (x, z) => { const k = 1.45 + rnd() * 0.5; place.push({ kit: 'P_Hulk', matrix: M4(x, 0, z, rnd() * 6.28, k) }); addSolid(x, z, 4.6 * k, 4.6 * k, 2.6 * k, 0, 'hulk'); });
  }
  if (scrap) {   // scrapyard: drum stacks and container piles
    scatter(34, 2.5, (x, z) => { place.push({ kit: 'P_Drums', matrix: M4(x, 0, z, rnd() * 6.28, 1) }); addSolid(x, z, 2.2, 2.2, 1.2, 0, 'drums'); });
    scatter(12, 4, (x, z) => { const rot = rnd() < 0.5 ? 0 : Math.PI / 2, w = rot ? 2.5 : 5, d = rot ? 5 : 2.5; place.push({ kit: 'P_Crate', matrix: M4(x, 0, z, rot) }); addSolid(x, z, w, d, 2.5, 0, 'crate'); if (rnd() < 0.6) { place.push({ kit: 'P_Crate', matrix: M4(x, 2.5, z, rot + 0.3) }); addSolid(x, z, w, d, 2.5, 2.5, 'crate'); } });
  }
  if (gale) {   // windswept ridge: a wind farm and boulders
    scatter(16, 8, (x, z) => { place.push({ kit: 'P_Turbine', matrix: M4(x, 0, z, rnd() * 6.28, 1.3) }); addSolid(x, z, 2.0, 2.0, 18, 0, 'turbine'); });
  }
  if (twister) {   // prairie: wind turbines (solid masts) and hay bales
    scatter(12, 8, (x, z) => { place.push({ kit: 'P_Turbine', matrix: M4(x, 0, z, rnd() * 6.28, 1.15) }); addSolid(x, z, 1.8, 1.8, 16, 0, 'turbine'); });
    scatter(40, 2, (x, z) => { place.push({ kit: 'P_Hay', matrix: M4(x, 0, z, rnd() * 6.28, 0.9 + rnd() * 0.3) }); addSolid(x, z, 1.7, 1.7, 1.5, 0, 'hay'); });
  }
  if (toxic) {   // chemical works: storage tanks (solid) and drum stacks
    scatter(16, 5, (x, z) => { place.push({ kit: 'P_Tank', matrix: M4(x, 0, z, rnd() * 6.28, 0.9 + rnd() * 0.25) }); addSolid(x, z, 6.2, 6.2, 8, 0, 'tank'); });
    scatter(30, 2, (x, z) => { place.push({ kit: 'P_Drums', matrix: M4(x, 0, z, rnd() * 6.28, 1) }); addSolid(x, z, 2.2, 2.2, 1.2, 0, 'drums'); });
  }
  if (paint) {   // turf war: giant paint buckets
    const mg = new THREE.MeshStandardMaterial({ color: 0xff9ad0, emissive: 0xff2a9a, emissiveIntensity: 0.5, roughness: 0.3 });
    scatter(18, 3, (x, z) => {
      const o = cloneKit('P_PaintCan'); o.position.set(x, 0, z); o.rotation.y = rnd() * 6.28; o.scale.setScalar(0.9 + rnd() * 0.35); group.add(o);
      if (rnd() < 0.5) { const b = o.getObjectByName('PB_Band'); if (b) b.traverse((m) => { if (m.isMesh) m.material = mg; }); }
      o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      addSolid(x, z, 2.8, 2.8, 2.6, 0, 'can');
    });
  }
  if (jungle) {   // rainforest: big trees (solid trunks), ferns underneath
    scatter(44, 3, (x, z) => { place.push({ kit: 'P_JTree', matrix: M4(x, 0, z, rnd() * 6.28, 1.0 + rnd() * 0.35) }); addSolid(x, z, 2.6, 2.6, 15, 0, 'tree'); });
    scatter(36, 2.5, (x, z) => { place.push({ kit: 'P_JTree2', matrix: M4(x, 0, z, rnd() * 6.28, 0.9 + rnd() * 0.3) }); addSolid(x, z, 2.0, 2.0, 10, 0, 'tree'); });
    scatter(70, 1.5, (x, z) => { place.push({ kit: 'P_Fern', matrix: M4(x, 0, z, rnd() * 6.28, 0.8 + rnd() * 0.8) }); });
  }
  // a few set pieces round the centre plaza (the original's yellow-striped blocks)
  for (let i = 0; i < (glad || stadium || collapse ? 0 : 6); i++) {   // not in the coliseum: it has its own stone cover
    const a = i / 6 * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 34, z = Math.sin(a) * 34;
    place.push({ kit: 'P_Pillar', matrix: M4(x, 0, z, a) }); addSolid(x, z, 2.4, 2.4, 8, 0, 'pillar');
  }
  TOSS.length = 0;
  const keep = [], _tp = new THREE.Vector3();
  for (const p of place) {   // the first 70 loose props are kept as their own objects so blasts can throw them
    const kind = TOSS_KITS[p.kit];
    if (kind && TOSS.length < 70) {
      _tp.setFromMatrixPosition(p.matrix);
      const sol = solids.find((s) => s.kind === kind && !s.toss && Math.abs((s.min.x + s.max.x) / 2 - _tp.x) < 0.01 && Math.abs((s.min.z + s.max.z) / 2 - _tp.z) < 0.01 && Math.abs(s.min.y - _tp.y) < 0.01);
      if (sol) {
        const o = cloneKit(p.kit); o.applyMatrix4(p.matrix);
        o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        group.add(o); sol.toss = true; TOSS.push({ o, sol, kit: p.kit, st: 0 }); continue;
      }
    }
    keep.push(p);
  }
  group.add(bakeStatic(keep));
  if (road && road.rail) {   // rail loop: gravel ballast bed, timber sleepers, two steel rails
    const bal = [], slp = [], rl = [];
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1], L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
      const cx = (ax + bx) / 2, cz = (az + bz) / 2, px = Math.cos(yaw), pz = -Math.sin(yaw);
      bal.push(new THREE.BoxGeometry(5.2, 0.22, L + 0.6).rotateY(yaw).translate(cx, 0.08, cz));
      for (const sd of [-0.75, 0.75]) rl.push(new THREE.BoxGeometry(0.16, 0.2, L + 0.12).rotateY(yaw).translate(cx + px * sd, 0.36, cz + pz * sd));
      for (let d = 0.4; d < L; d += 1.25) slp.push(new THREE.BoxGeometry(2.7, 0.14, 0.32).rotateY(yaw).translate(ax + (bx - ax) * d / L, 0.24, az + (bz - az) * d / L));
    }
    const bm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(bal), new THREE.MeshStandardMaterial({ color: 0x6a645c, roughness: 1 })); bm.receiveShadow = true; group.add(bm);
    const sm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(slp), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.95 })); sm.receiveShadow = true; group.add(sm);
    const rm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(rl), new THREE.MeshStandardMaterial({ color: 0x9a9ca0, roughness: 0.35, metalness: 0.85 })); rm.castShadow = true; group.add(rm);
  } else if (road && road.trail) {   // behemoth trail: a 30 m strip of trampled earth (one closed band) with footprint pits either side
    const n = road.length - 1, pos = [], idx = [], fp = [];
    for (let i = 0; i <= n; i++) {
      const [ax, az] = road[(i - 1 + n) % n], [bx, bz] = road[(i + 1) % n], [x, z] = road[i % n], tl = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / tl, nz = (bx - ax) / tl;
      pos.push(x + nx * 15, 0.04, z + nz * 15, x - nx * 15, 0.04, z - nz * 15);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      if (i < n && i % 2 === 0) for (const sd of [-11, 11]) fp.push(new THREE.CircleGeometry(2.8, 14).rotateX(-Math.PI / 2).translate(x + nx * sd + (i % 4 ? 1.5 : -1.5) * (bx - ax) / tl, 0.07, z + nz * sd + (i % 4 ? 1.5 : -1.5) * (bz - az) / tl));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.array[1] < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.computeVertexNormals(); }
    const tm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5e5244, roughness: 1 })); tm.receiveShadow = true; group.add(tm);
    const fm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(fp), new THREE.MeshStandardMaterial({ color: 0x3a3128, roughness: 1 })); fm.receiveShadow = true; group.add(fm);
  } else if (road && road.wide) {   // four-lane highway: asphalt band, white lane dashes, double yellow median, kerbs
    const W = road.wide, Lx = ARENA * 2 + 80, geos = [new THREE.PlaneGeometry(Lx, W).rotateX(-Math.PI / 2).translate(0, 0.03, 0)], dash = [], yel = [], kerb = [];
    for (const z of [-6.75, 6.75]) for (let x = -Lx / 2; x < Lx / 2; x += 10) dash.push(new THREE.PlaneGeometry(4, 0.35).rotateX(-Math.PI / 2).translate(x, 0.06, z));
    for (const z of [-0.35, 0.35]) yel.push(new THREE.PlaneGeometry(Lx, 0.22).rotateX(-Math.PI / 2).translate(0, 0.06, z));
    for (const z of [-W / 2, W / 2]) kerb.push(new THREE.BoxGeometry(Lx, 0.25, 0.6).translate(0, 0.12, z));
    const rm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: 0x2e3034, roughness: 0.9 })); rm.receiveShadow = true; group.add(rm);
    group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(dash), new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.8 })));
    group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(yel), new THREE.MeshStandardMaterial({ color: 0xe0b840, roughness: 0.8 })));
    const km = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(kerb), new THREE.MeshStandardMaterial({ color: 0xb0b0a8, roughness: 0.8 })); km.receiveShadow = true; group.add(km);
  } else if (road) {   // asphalt strip + dashed centre line, laid just above the floor
    const geos = [], dash = [];
    for (let i = 0; i < road.length - 1; i++) {
      if (road.skip && road.skip.includes(i)) continue;
      const [ax, az] = road[i], [bx, bz] = road[i + 1], L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
      geos.push(new THREE.PlaneGeometry(10, L + 10).rotateX(-Math.PI / 2).rotateY(yaw).translate((ax + bx) / 2, 0.03 + i * 0.002, (az + bz) / 2));
      for (let d = 4; d < L - 2; d += 9) dash.push(new THREE.PlaneGeometry(0.4, 4).rotateX(-Math.PI / 2).rotateY(yaw).translate(ax + (bx - ax) * d / L, 0.06, az + (bz - az) * d / L));
    }
    const rm = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: desert ? 0x5a5048 : 0x3a3c40, roughness: 0.95 }));
    rm.receiveShadow = true; group.add(rm);
    group.add(new THREE.Mesh(BufferGeometryUtils.mergeGeometries(dash), new THREE.MeshStandardMaterial({ color: 0xd8c070, roughness: 0.8 })));
  }
  // explosive barrels (dynamic)
  scatter(14, 2, (x, z) => {
    const o = cloneKit('P_Barrel'); o.position.set(x, 0, z); o.rotation.y = rnd() * 6; group.add(o);
    const s = addSolid(x + 0.45, z + 0.35, 2.2, 2.2, 1.4, 0, 'barrel');
    const b = { obj: o, pos: new THREE.Vector3(x + 0.45, 0.8, z + 0.35), hp: 40, solid: s, dead: false };
    s.ref = b; barrels.push(b);
  });
  if (cave) buildCaveRoof(group, rnd, free);
  return group;
}

function mergeBoxes(geos) {
  let n = 0, ni = 0;
  for (const g of geos) { n += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    const I = g.index.array; for (let i = 0; i < I.length; i++) idx[oi + i] = I[i] + o;
    o += g.attributes.position.count; oi += I.length;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  return m;
}

export function removeSolid(s) { const i = solids.indexOf(s); if (i >= 0) solids.splice(i, 1); }

// highest walkable surface under (x,z) not above yRef + step
export function groundAt(x, z, yRef, r = 0) {
  let h = 0;
  for (const s of solids) {
    if (x + r * 0.5 < s.min.x || x - r * 0.5 > s.max.x || z + r * 0.5 < s.min.z || z - r * 0.5 > s.max.z) continue;
    if (s.max.y <= yRef + 0.7 && s.max.y > h) h = s.max.y;
  }
  return h;
}

// push a vertical cylinder (feet at p) out of solids; returns true if it touched something
export function collideCyl(p, r, height) {
  let hit = false;
  for (const s of solids) {
    if (p.y >= s.max.y - 0.7 || p.y + height <= s.min.y) continue;
    const cx = Math.max(s.min.x, Math.min(p.x, s.max.x)), cz = Math.max(s.min.z, Math.min(p.z, s.max.z));
    let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    hit = true;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k;
    } else {   // centre inside: push out along the shallowest axis
      const ex = [p.x - s.min.x, s.max.x - p.x, p.z - s.min.z, s.max.z - p.z];
      const m = Math.min(...ex), i = ex.indexOf(m);
      if (i === 0) p.x = s.min.x - r; else if (i === 1) p.x = s.max.x + r; else if (i === 2) p.z = s.min.z - r; else p.z = s.max.z + r;
    }
  }
  return hit;
}

export function pointInSolid(p, pad = 0) {
  for (const s of solids) {
    if (p.x > s.min.x - pad && p.x < s.max.x + pad && p.y > s.min.y - pad && p.y < s.max.y + pad && p.z > s.min.z - pad && p.z < s.max.z + pad) return s;
  }
  return null;
}

// ray vs solids + floor; returns {t, solid}
export function raySolids(o, d, maxT, noFloor = false) {
  let best = maxT, bs = null;
  if (!noFloor && d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best && (!PLAT.R || Math.hypot(o.x + d.x * t, o.z + d.z * t) < PLAT.R) && !(HEX.on && hexHole(o.x + d.x * t, o.z + d.z * t))) { best = t; bs = 'floor'; } }
  for (const s of solids) {
    if (RAYF.skipIce && s.kind === 'icewall') continue;
    let t0 = 0, t1 = best;
    for (const ax of ['x', 'y', 'z']) {
      const inv = 1 / (d[ax] || 1e-9);
      let a = (s.min[ax] - o[ax]) * inv, b = (s.max[ax] - o[ax]) * inv;
      if (a > b) { const t = a; a = b; b = t; }
      if (a > t0) t0 = a; if (b < t1) t1 = b;
      if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 < best && t0 > 0) { best = t0; bs = s; }
  }
  return { t: best, solid: bs };
}

// line of sight between two points
export function clearLine(a, b) {
  const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); d.divideScalar(L);
  return raySolids(a, d, L - 0.5).solid === null;
}
