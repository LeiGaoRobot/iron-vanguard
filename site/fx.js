// Visual effects: particles (additive + lit smoke), streaks (tracers / beams / lightning),
// shock rings, scorch decals with cooling embers, tumbling debris, flash lights, camera trauma.
import * as THREE from 'three';
import { VLIGHT, FOLI, WEAR_K, DENT, ownMats } from './kit.js';

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// puddle outline: a few overlapping soft blobs, so no two puddles read as circles
const puddleTex = canvasTex(128, (g, s) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
  let r = 0x5eed; const R = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 9; i++) {
    const x = s * (0.3 + R() * 0.4), y = s * (0.3 + R() * 0.4), rr = s * (0.12 + R() * 0.18);
    const gr = g.createRadialGradient(x, y, rr * 0.2, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
  }
});
const softTex = canvasTex(64, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
// puffy smoke blob: many overlapping soft circles inside the unit disc (shader adds fine noise on top)
const smokeTex = canvasTex(128, (g, s) => {
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * s * 0.24;
    const x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d, rr = s * (0.12 + Math.random() * 0.16);
    const r = g.createRadialGradient(x, y, 0, x, y, rr);
    r.addColorStop(0, 'rgba(255,255,255,0.34)'); r.addColorStop(0.6, 'rgba(255,255,255,0.16)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  }
});
const lineTex = canvasTex(64, (g, s) => {
  const r = g.createLinearGradient(0, 0, s, 0);
  r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.42, 'rgba(255,255,255,0.7)'); r.addColorStop(0.5, 'rgba(255,255,255,1)');
  r.addColorStop(0.58, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
// scorch: dark core, ragged rim, radial blast streaks and speckle (multiply-blended, white = no change)
const scorchTex = canvasTex(256, (g, s) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
  const c = s / 2;
  g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * 6.283, w = 0.04 + Math.random() * 0.09, L = s * (0.24 + Math.random() * 0.24);
    const gr = g.createLinearGradient(c, c, c + Math.cos(a) * L, c + Math.sin(a) * L);
    gr.addColorStop(0, 'rgba(70,66,62,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(c, c);
    g.lineTo(c + Math.cos(a - w) * L, c + Math.sin(a - w) * L); g.lineTo(c + Math.cos(a + w) * L, c + Math.sin(a + w) * L); g.closePath(); g.fill();
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * 6.283, d = Math.random() * s * 0.12, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, rr = s * (0.12 + Math.random() * 0.12);
    const r = g.createRadialGradient(x, y, 0, x, y, rr);
    r.addColorStop(0, 'rgba(34,32,30,0.7)'); r.addColorStop(0.55, 'rgba(90,86,80,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  }
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * 6.283, d = s * (0.1 + Math.pow(Math.random(), 0.7) * 0.36);
    const v = 60 + Math.random() * 80;
    g.fillStyle = `rgba(${v},${v - 4},${v - 8},${0.25 + Math.random() * 0.4})`;
    g.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  // fade the outermost band back to white so square edges never show
  g.globalCompositeOperation = 'lighter';
  const e = g.createRadialGradient(c, c, s * 0.38, c, c, s * 0.5);
  e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = e; g.fillRect(0, 0, s, s);
});
const ringTex = canvasTex(128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.75, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
// ground cracks: one random radial crack pattern drawn twice - dark lines on white (multiply layer) and soft
// white cores on black (the molten / charged glow that cools away)
const [crackTex, crackGlowTex] = (() => {
  const s = 512, c = s / 2;
  const mk = (bg) => { const cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, s, s); g.lineCap = 'round'; g.lineJoin = 'round'; return [cv, g]; };
  const [c1, g1] = mk('#fff'), [c2, g2] = mk('#000');
  let sd = 11; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  let gr = g1.createRadialGradient(c, c, 0, c, c, s * 0.16); gr.addColorStop(0, 'rgba(20,18,16,0.85)'); gr.addColorStop(0.6, 'rgba(60,56,52,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g1.fillStyle = gr; g1.fillRect(0, 0, s, s);
  gr = g2.createRadialGradient(c, c, 0, c, c, s * 0.09); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, s, s);
  const line = (x, y, a, len, w, depth) => {
    const n = Math.max(3, Math.round(len / 9)); let px = x, py = y;
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 0.7; const k = 1 - i / n, nx = px + Math.cos(a) * len / n, ny = py + Math.sin(a) * len / n, ww = w * (0.25 + 0.75 * k);
      g1.strokeStyle = 'rgba(10,8,7,0.95)'; g1.lineWidth = ww; g1.beginPath(); g1.moveTo(px, py); g1.lineTo(nx, ny); g1.stroke();
      g2.strokeStyle = '#fff'; g2.lineWidth = Math.max(1.5, ww * 0.55); g2.shadowColor = '#fff'; g2.shadowBlur = 14 * k; g2.beginPath(); g2.moveTo(px, py); g2.lineTo(nx, ny); g2.stroke();
      if (depth < 2 && r() < 0.16) line(nx, ny, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), len * (0.3 + r() * 0.3) * k, ww * 0.8, depth + 1);
      px = nx; py = ny;
    }
  };
  const N = 8 + Math.floor(r() * 3);
  for (let i = 0; i < N; i++) { const a = i / N * 6.283 + (r() - 0.5) * 0.5; line(c + Math.cos(a) * 10, c + Math.sin(a) * 10, a, s * (0.26 + r() * 0.2), 15 + r() * 9, 0); }
  for (let i = 0; i < 3; i++) {   // broken concentric rings where the ground buckled
    const R = s * (0.14 + i * 0.07 + r() * 0.03), a0 = r() * 6.283, L = 0.8 + r() * 1.4;
    for (const [g, col, w] of [[g1, 'rgba(10,8,7,0.85)', 7], [g2, '#fff', 3]]) { g.strokeStyle = col; g.lineWidth = w; g.shadowBlur = 0; g.beginPath(); for (let k = 0; k <= 12; k++) { const a = a0 + L * k / 12, rr = R * (1 + (r() - 0.5) * 0.08); k ? g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr) : g.moveTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); } g.stroke(); }
  }
  g1.globalCompositeOperation = 'lighter';
  const e = g1.createRadialGradient(c, c, s * 0.36, c, c, s * 0.5); e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(255,255,255,1)');
  g1.fillStyle = e; g1.fillRect(0, 0, s, s);
  const t1 = new THREE.CanvasTexture(c1); t1.colorSpace = THREE.SRGBColorSpace; t1.anisotropy = 4;
  const t2 = new THREE.CanvasTexture(c2); t2.anisotropy = 4;
  return [t1, t2];
})();
// beam burn marks: a ragged soft blob, dark on white (multiply) and white on black (the glow that cools)
const [burnTex, burnGlowTex] = (() => {
  const s = 128, c = s / 2, out = [];
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts = []; for (let i = 0; i < 18; i++) pts.push(0.62 + r() * 0.34);
  for (const [bg, fg] of [['#fff', 'rgba(20,14,10,'], ['#000', 'rgba(255,255,255,']]) {
    const cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, s, s);
    for (let k = 0; k < 3; k++) {   // three nested ragged blobs = soft falloff
      const sc = [1, 0.72, 0.42][k], a = [0.35, 0.5, 0.8][k];
      g.beginPath();
      for (let i = 0; i <= 18; i++) { const an = i / 18 * Math.PI * 2, rr = pts[i % 18] * c * 0.95 * sc; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(an) * rr, c + Math.sin(an) * rr); }
      g.fillStyle = fg + a + ')'; g.filter = 'blur(' + (6 - k * 1.5) + 'px)'; g.fill();
    }
    out.push(new THREE.CanvasTexture(cv));
  }
  return out;
})();
// impact / footprint atlas, alpha-blended so a strike reads on both pale floors (dark core, scorch) and dark walls
// (pale chipped rim). left tile: bullet strike; right tile: mech sole (white, tinted per ground) with tread bars and toe claws
const markTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  let sd = 7; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const cx = 64, cy = 64;
  let gr = g.createRadialGradient(cx, cy, 0, cx, cy, 44); gr.addColorStop(0, 'rgba(26,22,18,0.6)'); gr.addColorStop(0.45, 'rgba(34,30,26,0.32)'); gr.addColorStop(1, 'rgba(40,36,32,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 22; i++) {   // chipped-off fragments around the crater, pale exposed material
    const a = r() * 6.283, d = 9 + r() * 15, s = 2 + r() * 5, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, v = 170 + Math.floor(r() * 50);
    g.fillStyle = 'rgba(' + v + ',' + (v - 4) + ',' + (v - 12) + ',' + (0.55 + r() * 0.35) + ')'; g.beginPath();
    for (let k = 0; k < 5; k++) { const b = a + k * 1.257 + (r() - 0.5) * 0.6, q = s * (0.5 + r() * 0.7); k ? g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q) : g.moveTo(x + Math.cos(b) * q, y + Math.sin(b) * q); }
    g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(14,12,10,0.7)'; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.283, L = 16 + r() * 26; let x = cx, y = cy; g.lineWidth = 1 + r() * 1.8; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { const aa = a + (r() - 0.5) * 0.7; x += Math.cos(aa) * L / 4; y += Math.sin(aa) * L / 4; g.lineTo(x, y); }
    g.stroke();
  }
  gr = g.createRadialGradient(cx, cy, 0, cx, cy, 12); gr.addColorStop(0, 'rgba(6,5,4,1)'); gr.addColorStop(0.7, 'rgba(10,8,7,0.92)'); gr.addColorStop(1, 'rgba(10,8,7,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 12, 0, 6.283); g.fill();
  // sole: toe at the top (+v)
  g.save(); g.translate(192, 64); g.filter = 'blur(1.5px)';
  const rr = (x, y, w, h, q) => { g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath(); };
  g.fillStyle = 'rgba(255,255,255,0.72)'; rr(-24, -44, 48, 96, 14); g.fill();
  g.fillStyle = 'rgba(150,150,150,0.5)'; for (let k = 0; k < 6; k++) { rr(-20, -34 + k * 14, 40, 6, 3); g.fill(); }
  g.fillStyle = 'rgba(190,190,190,0.85)'; for (const x of [-17, 0, 17]) { g.beginPath(); g.moveTo(x - 6, -42); g.lineTo(x, -60); g.lineTo(x + 6, -42); g.closePath(); g.fill(); }
  g.fillStyle = 'rgba(200,200,200,0.75)'; g.beginPath(); g.ellipse(0, 48, 16, 8, 0, 0, 6.283); g.fill();   // heel spur
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
// tread / tyre track tiles (left: tank tread with cleats, right: tyre with chevrons); v runs along the track
const trackTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(6, 0, 116, 128);
  g.fillStyle = 'rgba(255,255,255,0.9)'; for (let y = 0; y < 128; y += 16) g.fillRect(8, y, 112, 8);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(56, 0, 16, 128);
  g.save(); g.translate(128, 0); g.fillStyle = 'rgba(255,255,255,0.32)'; g.fillRect(24, 0, 80, 128);
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 7; g.lineCap = 'butt';
  for (let y = -16; y < 144; y += 18) { g.beginPath(); g.moveTo(28, y + 14); g.lineTo(64, y); g.lineTo(100, y + 14); g.stroke(); }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapT = THREE.RepeatWrapping; return t;   // v runs along the track in world metres
})();
// blast scars, alpha-blended like markTex. left tile: soot splash for walls; right tile: crater (churned apron, a raised
// rim lit on one side and a shaded bowl, so it reads as a dent; placed with its lit side toward the sun)
const scarTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  let sd = 11; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  let cx = 64; const cy = 64;
  let gr = g.createRadialGradient(cx, cy, 0, cx, cy, 60); gr.addColorStop(0, 'rgba(8,7,6,0.9)'); gr.addColorStop(0.35, 'rgba(14,12,10,0.66)'); gr.addColorStop(0.7, 'rgba(24,21,18,0.24)'); gr.addColorStop(1, 'rgba(30,26,22,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    const a = r() * 6.283, d0 = 8 + r() * 14, L = 18 + r() * 34, d1 = Math.min(62, d0 + L);
    g.strokeStyle = 'rgba(10,9,8,' + (0.16 + r() * 0.3) + ')'; g.lineWidth = 1.5 + r() * 4;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0); g.lineTo(cx + Math.cos(a) * d1, cy + Math.sin(a) * d1); g.stroke();
  }
  cx = 192;
  gr = g.createRadialGradient(cx, cy, 18, cx, cy, 62); gr.addColorStop(0, 'rgba(46,41,36,0)'); gr.addColorStop(0.45, 'rgba(52,47,41,0.5)'); gr.addColorStop(1, 'rgba(52,47,41,0)');
  g.fillStyle = gr; g.fillRect(128, 0, 128, 128);
  for (let i = 0; i < 80; i++) {
    const a = r() * 6.283, d = 32 + r() * 28, s = 0.8 + r() * 3, v = r() < 0.55 ? 26 + r() * 30 : 120 + r() * 70;
    g.fillStyle = 'rgba(' + (v | 0) + ',' + ((v * 0.95) | 0) + ',' + ((v * 0.88) | 0) + ',' + (0.3 + r() * 0.45) + ')';
    g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0, 6.283); g.fill();
  }
  g.lineWidth = 7; g.strokeStyle = 'rgba(196,188,176,0.6)'; g.beginPath(); g.arc(cx, cy, 28, Math.PI * 0.85, Math.PI * 1.9); g.stroke();
  g.strokeStyle = 'rgba(18,16,14,0.6)'; g.beginPath(); g.arc(cx, cy, 28, Math.PI * -0.1, Math.PI * 0.85); g.stroke();
  gr = g.createLinearGradient(cx - 22, cy - 22, cx + 22, cy + 22); gr.addColorStop(0, 'rgba(12,10,9,0.88)'); gr.addColorStop(1, 'rgba(86,78,70,0.62)');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 25, 0, 6.283); g.fill();
  gr = g.createRadialGradient(cx, cy, 0, cx, cy, 15); gr.addColorStop(0, 'rgba(6,5,4,0.95)'); gr.addColorStop(1, 'rgba(6,5,4,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 15, 0, 6.283); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const _z0 = new THREE.Vector3(0, 0, 1);
// uLum dims the (unlit) marks with the scene light so pale chips do not glow at night
function makeMarks(cap, tex = markTex) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const aT = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), aF = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  const aV = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2).map((_, i) => i & 1), 2);   // v offset, v scale (tracks: continuous along the ground)
  geo.setAttribute('aT', aT); geo.setAttribute('aF', aF); geo.setAttribute('aV', aV);
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uFogN: { value: 1e4 }, uFogF: { value: 2e4 }, uLum: { value: 1 } },
    vertexShader: `attribute vec4 aT; attribute float aF; attribute vec2 aV; uniform float uFogN, uFogF; varying vec2 vUv; varying vec3 vTint; varying float vF;
      void main(){ vUv = vec2((uv.x + aT.x) * 0.5, aV.x + uv.y * aV.y); vTint = aT.yzw; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vF = aF * (1.0 - smoothstep(uFogN, uFogF, length(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float uLum; varying vec2 vUv; varying vec3 vTint; varying float vF;
      void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(t.rgb * vTint * uLum, t.a * vF); }`,
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, cap); mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 0;
  return { mesh, aT, aF, aV, cap, n: 0, age: new Float32Array(cap), life: new Float32Array(cap), str: new Float32Array(cap) };
}
export const TEX = { softTex, smokeTex, lineTex };
// handle for modules that have no FX reference of their own (mech.js: boost trails, quick-boost afterimages)
export const FXR = { cur: null };

// ribbon trail: x = age along the trail (0 = head, 1 = oldest), y across
const TRAIL_N = 48;
const TRAIL_FS = `uniform vec3 uC, uCore; uniform float uA; varying vec2 vUv;
  void main(){
    float u = clamp(vUv.x, 0.0, 1.0), y = vUv.y * 2.0 - 1.0;
    float core = exp(-y * y * 16.0), glow = exp(-y * y * 3.2);
    float f = pow(1.0 - u, 1.7) * uA;
    vec3 c = mix(uC, uCore, core * (1.0 - u) * 0.8);
    gl_FragColor = vec4(c * (core * 0.8 + glow * 0.5) * f * 1.3, 1.0);
  }`;
function makeTrail(scene) {
  const N = TRAIL_N, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), idx = [];
  for (let i = 0; i < N; i++) { uv[i * 4 + 1] = 0; uv[i * 4 + 3] = 1; if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() }, uCore: { value: new THREE.Color() }, uA: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: TRAIL_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  return { m, geo, pos, uv, key: null, pts: [], seen: -1, w: 0.4, life: 0.3, a: 1, col: new THREE.Color(), core: new THREE.Color() };
}
// afterimage: a world-space copy of a model's visible meshes, drawn as a fading fresnel hologram with scan bands
const GHOST_VS = `varying vec3 vN; varying vec3 vV; varying float vY;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vY = position.y; gl_Position = projectionMatrix * mv; }`;
const GHOST_FS = `uniform vec3 uC; uniform float uA, uT; varying vec3 vN; varying vec3 vV; varying float vY;
  void main(){
    float fr = 1.0 - abs(dot(normalize(vN), normalize(vV))); fr *= fr;
    float scan = 0.7 + 0.3 * sin(vY * 9.0 - uT * 26.0);
    gl_FragColor = vec4(uC * (0.1 + fr * 1.15) * scan * uA, 1.0);
  }`;
function makeGhost(scene) {
  const geo = new THREE.BufferGeometry();
  const mat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 }, uT: { value: 0 } }, vertexShader: GHOST_VS, fragmentShader: GHOST_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  return { m, geo, capV: 0, capI: 0, t: 0, life: 1, a0: 1 };
}
const _nm3 = new THREE.Matrix3();

// ground telegraphs: a closing ring sweeps from the rim to the centre as the hit nears, the area it has passed fills with
// a pattern for the damage type, and the last 0.3 s the rim strobes white
const WARN_VS = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const WARN_FS = `uniform vec3 uCol; uniform float uK, uT, uEnd, uPat, uA; varying vec2 vP;
  void main(){
    float r = length(vP); if (r > 1.0) discard;
    float aa = max(fwidth(r) * 1.5, 0.004);
    float edge = smoothstep(0.9 - aa, 0.93, r) * (1.0 - smoothstep(1.0 - aa, 1.0, r));
    float blink = 0.5 + 0.5 * sin(uT * mix(8.0, 42.0, uEnd));
    float fr = 1.0 - uK, filled = smoothstep(fr - aa, fr + aa, r);
    float closing = exp(-pow((r - fr) * 20.0, 2.0)) * step(0.015, uK);
    float ang = atan(vP.y, vP.x), pat;
    if (uPat < 0.5) pat = step(0.5, fract((vP.x + vP.y) * 3.0 - uT * 0.7));            // hazard stripes
    else if (uPat < 1.5) pat = step(0.78, fract(r * 6.0 + uT * 2.2));                   // electric: rings running inward
    else if (uPat < 2.5) pat = step(0.55, fract(ang * 1.2732 + r * 1.6));               // ice: shard wedges
    else pat = 0.5 + 0.5 * sin(ang * 5.0 + r * 9.0 - uT * 5.0);                         // fire: swirl
    float a = edge * (0.6 + 0.4 * blink) + filled * (0.16 + 0.2 * pat) * (0.75 + 0.8 * uEnd) + closing * 0.9
      + (1.0 - smoothstep(0.02, 0.06, r)) * 0.7;
    vec3 c = uCol * (1.0 + 0.8 * closing) + vec3(1.0) * uEnd * blink * edge;
    gl_FragColor = vec4(c, min(1.0, a) * uA);
  }`;
const WARN_KIND = { fire: [0xff7418, 3], elec: [0x5a8cff, 1], ice: [0x6fe0ff, 2], acid: [0x9aff30, 0], void: [0xb060ff, 1], gold: [0xffc040, 0] };
const _t4a = new THREE.Vector3(), _t4b = new THREE.Vector3(), _t4c = new THREE.Vector3();

// ------------------------------------------------------------------ particle system
// Camera-facing instanced quads (not GL points): no max point size, per-particle rotation and seed, and the fragment
// knows its world position, so smoke fades where it meets the ground and near the camera, and everything takes fog.
const NOISE = `
  float fh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return fn(p) * 0.55 + fn(p * 2.03 + 7.1) * 0.3 + fn(p * 4.1 + 3.7) * 0.15; }`;
// GPU particles: the whole path is evaluated in the vertex shader from the launch state (position, velocity, drag, gravity,
// floor height), so a burst costs one buffer upload and nothing per frame on the CPU. Used for the big spark and ember
// showers. Quads stretch along their screen velocity; landed embers lie on the floor and keep glowing until they fade.
const GPU_VS = `attribute vec4 aP; attribute vec4 aV; attribute vec4 aS; attribute vec4 aC0; attribute vec4 aC1;
uniform float uT; uniform float uFogN, uFogF;
varying vec4 vC; varying vec2 vUv; varying float vFog;
void main() {
  float age = uT - aP.w, life = aV.w;
  vUv = position.xy + 0.5;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = vec4(0.0); vFog = 1.0; return; }
  float k = aS.z, g = aS.w;
  float e = k > 0.001 ? (1.0 - exp(-k * age)) / k : age;
  vec3 p = aP.xyz + aV.xyz * e;
  vec3 vel = aV.xyz * (k > 0.001 ? exp(-k * age) : 1.0);
  if (k > 0.001) { p.y -= g * (age - e) / k; vel.y -= g * e; } else { p.y -= 0.5 * g * age * age; vel.y -= g * age; }
  float landed = 0.0;
  if (p.y < aC1.w) { p.y = aC1.w + 0.04; vel = vec3(0.0); landed = 1.0; }
  float f = age / life;
  float sz = mix(aS.x, aS.y, f);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vec3 vv = mat3(viewMatrix) * vel;
  float sp = length(vv.xy);
  vec2 dir = sp > 0.01 ? vv.xy / sp : vec2(1.0, 0.0);
  float len = sz + min(sp * 0.03, 1.8);
  mv.xy += dir * position.y * len + vec2(-dir.y, dir.x) * position.x * sz;
  gl_Position = projectionMatrix * mv;
  vec3 c = mix(aC0.rgb, aC1.rgb, f);
  vC = vec4(c * (landed > 0.5 ? 0.75 : 1.0), aC0.a * (1.0 - f * f));
  vFog = smoothstep(uFogN, uFogF, -mv.z);
}`;
const GPU_FS = `uniform float uBoost; varying vec4 vC; varying vec2 vUv; varying float vFog;
void main() {
  vec2 q = vUv - 0.5; float r = length(q) * 2.0;
  float m = clamp(1.0 - r, 0.0, 1.0); m *= m;
  float a = vC.a * m * (1.0 - vFog);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vC.rgb * uBoost, a);
}`;
function makeGPU(cap) {
  const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const A = {};
  for (const k of ['aP', 'aV', 'aS', 'aC0', 'aC1']) {
    const arr = new Float32Array(cap * 4);
    if (k === 'aP') for (let i = 0; i < cap; i++) arr[i * 4 + 3] = -1e9;   // never launched = already dead
    A[k] = new THREE.InstancedBufferAttribute(arr, 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, A[k]);
  }
  geo.instanceCount = cap;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uBoost: { value: 3.0 }, uFogN: { value: 90 }, uFogF: { value: 560 } },
    vertexShader: GPU_VS, fragmentShader: GPU_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,   // the velocity-aligned quad can be mirrored
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 3;
  return { mesh, mat, A, cap, next: 0, lo: Infinity, hi: -1, wrap: false, recent: [] };
}

const PART_VS = `attribute vec4 iP; attribute vec4 iC; attribute vec2 iR;
  uniform vec3 uRight, uUp; uniform float uK;
  varying vec2 vUv; varying vec2 vQ; varying vec4 vC; varying float vSeed; varying vec3 vW; varying float vSize;
  void main(){
    float s = iP.w * uK; float c = cos(iR.x), sn = sin(iR.x);
    vec2 q = position.xy;
    vec2 r = vec2(q.x * c - q.y * sn, q.x * sn + q.y * c);
    vec3 w = iP.xyz + (uRight * q.x + uUp * q.y) * s;
    vUv = r + 0.5; vQ = q * 2.0; vC = iC; vSeed = iR.y; vW = w; vSize = s;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }`;
const ADD_FS = `uniform sampler2D map; uniform float boost; uniform vec3 uCam; uniform float uFogN, uFogF, uT;
  varying vec2 vUv; varying vec2 vQ; varying vec4 vC; varying float vSeed; varying vec3 vW; varying float vSize;
  ${NOISE}
  void main(){
    float t = texture2D(map, vUv).a;
    // big sprites (fireballs, flashes) get turbulent breakup; sparks and tracers stay smooth
    float amt = smoothstep(0.9, 3.0, vSize);
    float n = fbm(vUv * 2.6 + vSeed * 17.0 + vec2(0.0, -uT * 0.9));
    float m = mix(1.0, smoothstep(0.3, 0.8, n * 0.9 + t * 0.5) * (0.6 + 0.9 * n), amt);
    float d = distance(vW, uCam);
    float fog = 1.0 - 0.85 * smoothstep(uFogN, uFogF, d);
    float a = vC.a * t * m * smoothstep(0.15, 0.15 + vSize * 0.6, d);
    gl_FragColor = vec4(vC.rgb * t * boost * fog, a);
  }`;
const SMOKE_FS = `uniform sampler2D map; uniform vec3 uCam, uL, uSunC, uAmb, uFogC; uniform float uFogN, uFogF, uT;
  uniform vec4 uSP[8]; uniform vec3 uSC[8]; uniform int uSN;
  varying vec2 vUv; varying vec2 vQ; varying vec4 vC; varying float vSeed; varying vec3 vW; varying float vSize;
  ${NOISE}
  void main(){
    float t = texture2D(map, vUv).a;
    float n = fbm(vUv * 3.4 + vSeed * 13.0 + vec2(uT * 0.05, uT * 0.12));
    float n2 = fn(vUv * 9.0 + vSeed * 31.0 + uT * 0.2);
    t = smoothstep(0.02, 0.62, t * (0.45 + 1.1 * n) - (1.0 - n) * 0.12 + (n2 - 0.5) * 0.08);
    // treat the puff as a lumpy sphere lit by sun + sky: sunward side bright, far side and core in shade
    float r2 = dot(vQ, vQ);
    vec3 nrm = normalize(vec3(vQ + (n - 0.5) * 0.9, sqrt(max(0.0, 1.0 - min(r2, 1.0))) + 0.25));
    float wrap = clamp((dot(nrm, uL) + 0.35) / 1.35, 0.0, 1.0);
    float thick = smoothstep(0.0, 0.55, t);
    vec3 col = vC.rgb * (uAmb * (1.05 - 0.35 * thick) + uSunC * wrap * (1.35 - 0.6 * thick));
    float d = distance(vW, uCam);
    float a = vC.a * t;
    a *= smoothstep(0.0, vSize * 0.32, vW.y);                    // soft where it meets the ground
    a *= smoothstep(0.4, 0.4 + vSize * 0.9, d);                   // and in front of the lens
    for (int i = 0; i < 8; i++) {   // fire, flashes and projectiles light the smoke from inside: thin edges glow most
      if (i >= uSN) break;
      vec4 L = uSP[i]; float la = clamp(1.0 - distance(vW, L.xyz) / L.w, 0.0, 1.0);
      col += (vC.rgb * 0.6 + 0.22) * uSC[i] * la * la * (0.5 + 0.9 * (1.0 - thick));
    }
    col = mix(col, uFogC, smoothstep(uFogN, uFogF, d));
    gl_FragColor = vec4(col, a);
  }`;

function makeParts(cap, tex, blending) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const iP = new Float32Array(cap * 4), iC = new Float32Array(cap * 4), iR = new Float32Array(cap * 2);
  geo.setAttribute('iP', new THREE.InstancedBufferAttribute(iP, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('iC', new THREE.InstancedBufferAttribute(iC, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('iR', new THREE.InstancedBufferAttribute(iR, 2).setUsage(THREE.DynamicDrawUsage));
  geo.instanceCount = 0;
  const add = blending === THREE.AdditiveBlending;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: tex }, boost: { value: add ? 3.2 : 1.0 }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) },
      uK: { value: 0.7 }, uCam: { value: new THREE.Vector3() }, uT: { value: 0 }, uFogN: { value: 90 }, uFogF: { value: 560 },
      uFogC: { value: new THREE.Color() }, uL: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0.75, 0.72, 0.66) }, uAmb: { value: new THREE.Color(0.45, 0.47, 0.5) },
      uSP: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uSC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uSN: { value: 0 },
    },
    vertexShader: PART_VS, fragmentShader: add ? ADD_FS : SMOKE_FS,
    transparent: true, depthWrite: false, blending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  const P = [];
  for (let i = 0; i < cap; i++) P.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, delay: 0, s0: 1, s1: 1, r0: 1, g0: 1, b0: 1, r1: 1, g1: 1, b1: 1, a0: 1, a1: 0, drag: 0, grav: 0, rot: 0, spin: 0, seed: 0 });
  return { pts: mesh, P, cap, next: 0, geo, iP, iC, iR };
}

// round 7: flat foam patches on water (mech wakes, blasts): instanceColor = alpha, seed, ring
function makeFoam(scene, cap) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uB: { value: 1 } }, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `varying vec2 vUv; varying vec3 vI; void main(){ vUv = uv; vI = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT, uB; varying vec2 vUv; varying vec3 vI;
      ${NOISE}
      void main(){ vec2 q = vUv - 0.5; float r = length(q) * 2.0;
        float n = fbm(vUv * 4.5 + vI.y * 17.0 + uT * 0.12) * 0.7 + fn(vUv * 17.0 + vI.y * 5.0 - uT * 0.3) * 0.3;
        float shape = vI.z > 0.5 ? exp(-pow((r - 0.78) / 0.16, 2.0)) : 1.0 - smoothstep(0.3, 1.0, r);
        float lace = smoothstep(0.42, 0.62, n * (0.5 + shape)) * (0.55 + 0.45 * smoothstep(0.55, 0.75, fn(vUv * 9.0 + vI.y * 9.0)));
        float a = lace * shape * vI.x;
        gl_FragColor = vec4(vec3(0.86, 0.92, 0.95) * uB, a * 0.7); }` });
  const im = new THREE.InstancedMesh(g, mat, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  im.count = 0; im.frustumCulled = false; im.renderOrder = 1; scene.add(im);
  const F = []; for (let i = 0; i < cap; i++) F.push({ t: 1, life: 1, x: 0, y: 0, z: 0, r0: 1, r1: 2, yaw: 0, ring: 0, seed: 0, a: 1 });
  return { im, mat, F, n: 0, cap };
}

const _c0 = new THREE.Color(), _c1 = new THREE.Color(), _qI = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _wq2 = new THREE.Quaternion(), _wa = new THREE.Vector3(), _wv = new THREE.Vector3();
const _e = new THREE.Euler(), _bk = new THREE.Vector3(), _up0 = new THREE.Vector3(0, 1, 0);
export class FX {
  constructor(scene) {
    this.scene = scene;
    this.add = makeParts(5000, softTex, THREE.AdditiveBlending);
    this.smk = makeParts(3200, smokeTex, THREE.NormalBlending);
    this.smk.pts.renderOrder = 1; this.add.pts.renderOrder = 2;
    scene.add(this.smk.pts, this.add.pts);
    // light cast by projectiles and muzzle flashes: soft additive pools on the ground under them (no real lights)
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }));
      const im = new THREE.InstancedMesh(m.geometry, m.material, 128); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, new THREE.Color()); im.count = 0; im.frustumCulled = false; im.renderOrder = 1;
      this.glowIM = im; this.glows = []; this.glowPulses = []; this.glowK = 1; scene.add(im); }
    this.wrecks = [];
    this.gp = makeGPU(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 6144 : 16384); scene.add(this.gp.mesh);
    this.time = 0;
    this.lightRefs = null;   // { sun, hemi } set by main so smoke picks up the scene's light
    // streaks: crossed quads, local z 0..1
    const q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateX(Math.PI / 2);   // along +z, width x
    const q2 = q.clone().rotateZ(Math.PI / 2);
    const geo = mergeTwo(q, q2);
    this.streakCap = 1400;
    this.streakMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: lineTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), this.streakCap);
    this.streakMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.streakCap * 3), 3);
    this.streakMesh.frustumCulled = false; this.streakMesh.renderOrder = 3;
    scene.add(this.streakMesh);
    this.streaks = [];     // persistent (with life)
    this.frameStreaks = []; // drawn once
    // rings
    this.rings = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
      m.visible = false; scene.add(m); this.rings.push({ m, t: 0, life: 1, r0: 1, r1: 5 });
    }
    // decals (multiply blended scorch marks)
    this.decalCap = 60; this.decalN = 0;
    // instanceColor.r = fade (0 = full scorch, 1 = gone); multiply blending so white = no change
    const decalMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: scorchTex } },
      vertexShader: `varying vec2 vUv; varying float vK;
        void main(){ vUv = uv; vK = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vK;
        void main(){ vec3 c = mix(texture2D(map, vUv).rgb, vec3(1.0), vK); gl_FragColor = vec4(c, 1.0); }`,
      blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, premultipliedAlpha: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const dGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.decals = new THREE.InstancedMesh(dGeo, decalMat, this.decalCap);
    this.decals.count = 0; this.decals.renderOrder = 0; this.decals.frustumCulled = false;
    this.decals.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.decalCap * 3).fill(1), 3);
    this.decalAge = new Float32Array(this.decalCap);
    scene.add(this.decals);
    // cooling embers on fresh scorch marks: additive noise glow sharing the decal matrices, instanceColor.r = heat
    const emberMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying float vH; varying float vS;
        void main(){ vUv = uv; vH = instanceColor.r; vS = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT; varying vec2 vUv; varying float vH; varying float vS;
        ${NOISE}
        void main(){
          float r = length(vUv - 0.5) * 2.0;
          float n = fbm(vUv * 9.0 + vS) * 0.7 + fn(vUv * 26.0 + vS * 3.0 + uT * 0.4) * 0.3;
          float g = smoothstep(0.62, 0.95, n + (0.5 - r) * 0.55 + vH * 0.12) * smoothstep(0.85, 0.3, r);
          float h = vH * vH;
          vec3 c = mix(vec3(0.9, 0.12, 0.02), vec3(1.6, 0.75, 0.25), g * h) * g * h * (0.75 + 0.25 * sin(uT * 7.0 + vS * 9.0));
          gl_FragColor = vec4(c * 2.2, 1.0);
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    this.embers = new THREE.InstancedMesh(dGeo, emberMat, this.decalCap);
    this.embers.count = 0; this.embers.renderOrder = 1; this.embers.frustumCulled = false;
    this.embers.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.decalCap * 3), 3);
    this.embers.instanceMatrix = this.decals.instanceMatrix;   // same placements
    scene.add(this.embers);
    // bullet strikes on walls / floor and mech footprints (separate pools so a firefight does not wipe the trail)
    this.holes = makeMarks(420); this.prints = makeMarks(300); this.tracks = makeMarks(420, trackTex); this.scars = makeMarks(140, scarTex);
    scene.add(this.holes.mesh, this.prints.mesh, this.scars.mesh, this.tracks.mesh);
    this.heat = [];   // heat-haze sources left by explosions (read by main for the post pass)
    // debris: lit, shadow-casting chunks that tumble, bounce and trail smoke
    this.debCap = 260;
    const dg = new THREE.DodecahedronGeometry(0.5, 0); dg.scale(1, 0.62, 0.85);
    this.debMesh = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.45, flatShading: true }), this.debCap);
    this.debMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.debCap * 3), 3);
    this.debMesh.count = 0; this.debMesh.castShadow = true; this.debMesh.receiveShadow = true; this.debMesh.frustumCulled = false;
    scene.add(this.debMesh);
    this.deb = [];
    this._eu = new THREE.Euler(); this._dq = new THREE.Quaternion();
    // swept blade ribbons, ground cracks, erupting rock / ice shards
    this.ribbons = []; for (let i = 0; i < 6; i++) this.ribbons.push(makeRibbon(scene));
    this.cracks = makeCracks(scene, 28); this._lfT = -1;
    this.shardPools = { rock: makeShards(scene, 'rock', 120), ice: makeShards(scene, 'ice', 120) };
    // continuous beams (keyed, refreshed every frame by the weapon), their scorch trail, shield ripples / shatter, mech breakup
    this.beams = []; for (let i = 0; i < 14; i++) this.beams.push(makeBeam(scene));
    this.burns = makeCracks(scene, 160, burnTex, burnGlowTex); this.burns.cool = 2.4; this.burns.f0 = 7; this.burns.f1 = 5;
    this.hexes = []; for (let i = 0; i < 18; i++) this.hexes.push(makeHexRipple(scene));
    this.hexShards = makeHexShards(scene, 220);
    this.chunks = []; this.timers = [];
    // next tier: boost ribbons, dash afterimages, shockwave distortion rings (read by heatOut for the post pass)
    this.trails = []; for (let i = 0; i < 12; i++) this.trails.push(makeTrail(scene));
    this.ghosts = []; for (let i = 0; i < 8; i++) this.ghosts.push(makeGhost(scene));
    this.shocks = []; this._gl = []; this._scT = -1; this._scP = new THREE.Vector3(1e9, 0, 0);
    // round 7: virtual lights (projectiles / beams light mechs, buildings and smoke), foliage pushes, wake foam,
    // lens splats, weather build-up, snow / sand dents, per-mech scars and barrel heat
    this.vlSrc = []; this.pushes = []; this.splats = []; this.lensOn = true; this.wxT = 0; this._dentT = 0; this._mxN = 0; this.camPos = new THREE.Vector3(0, 1e4, 0);
    this.vlN = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 4 : 8;
    this.foam = makeFoam(scene, 160);
    FXR.cur = this;
    this.pfx = { mb: 0, ab: 0, sp: 0, sx: 1, sy: 0 };   // screen blur / aberration / split for the atmosphere pass (sent with heatOut)
    this.env = null; this.rain = false;   // env: ground / surface / water hooks set by combat.js; rain: set by main.js
    // flash lights (fixed count so shaders never recompile); touch devices keep the old 5
    this.lights = [];
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    for (let i = 0; i < (coarse ? 5 : 8); i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 20, 1.6); scene.add(l);
      this.lights.push({ l, t: 0, life: 1, i0: 0 });
    }
    this.trauma = 0;
    this.q = coarse ? 0.65 : 1;   // effect budget: 1 = desktop, lower thins long-lived particles and drops the costly extras
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
  }

  // ---------------- particles
  emit(sys, o) {
    if (this.q < 1 && !o.keep && (o.life || 0.5) > 0.18 && Math.random() > this.q) return;   // budget: thin the long-lived ones, keep per-frame glows whole
    const S = sys === 'smoke' ? this.smk : this.add;
    const p = S.P[S.next]; S.next = (S.next + 1) % S.cap;
    p.alive = true; p.t = 0; p.delay = o.delay || 0;
    p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.life = o.life || 0.5; p.s0 = o.s0 ?? 1; p.s1 = o.s1 ?? p.s0;
    if (this.q < 1 && sys === 'smoke' && p.life > 0.18) { const g = 1 + (1 - this.q) * 0.4; p.s0 *= g; p.s1 *= g; }   // fewer, slightly bigger puffs cover the same area
    _c0.set(o.c0 ?? 0xffffff); _c1.set(o.c1 ?? o.c0 ?? 0xffffff);
    p.r0 = _c0.r; p.g0 = _c0.g; p.b0 = _c0.b; p.r1 = _c1.r; p.g1 = _c1.g; p.b1 = _c1.b;
    p.a0 = o.a0 ?? 1; p.a1 = o.a1 ?? 0; p.drag = o.drag ?? 0; p.grav = o.grav ?? 0;
    p.rot = Math.random() * 6.283; p.spin = o.spin ?? (Math.random() - 0.5) * (sys === 'smoke' ? 0.9 : 2); p.seed = Math.random();
  }

  // one GPU particle: o = { x, y, z, vx, vy, vz, life, s0, s1, drag, grav, c0, c1, a0, floor }
  gemit(o) {
    const G = this.gp, i = G.next; G.next = (i + 1) % G.cap; if (G.next === 0) G.wrap = true;
    if (i < G.lo) G.lo = i; if (i > G.hi) G.hi = i;
    const P = G.A.aP.array, V = G.A.aV.array, S = G.A.aS.array, C0 = G.A.aC0.array, C1 = G.A.aC1.array, j = i * 4;
    P[j] = o.x; P[j + 1] = o.y; P[j + 2] = o.z; P[j + 3] = this.time + (o.delay || 0);
    V[j] = o.vx || 0; V[j + 1] = o.vy || 0; V[j + 2] = o.vz || 0; V[j + 3] = o.life || 0.6;
    S[j] = o.s0 ?? 0.2; S[j + 1] = o.s1 ?? (o.s0 ?? 0.2) * 0.4; S[j + 2] = o.drag ?? 1; S[j + 3] = o.grav ?? 14;
    _c0.set(o.c0 ?? 0xffd080); _c1.set(o.c1 ?? 0xff4010);
    C0[j] = _c0.r; C0[j + 1] = _c0.g; C0[j + 2] = _c0.b; C0[j + 3] = o.a0 ?? 1;
    C1[j] = _c1.r; C1[j + 1] = _c1.g; C1[j + 2] = _c1.b; C1[j + 3] = o.floor ?? -1e6;
  }
  // a shower of n GPU sparks / embers from pos. o: dir {x,y,z} + spread, speed, up (extra upward speed), life, size,
  // c0, c1, grav, drag, land (stop on the ground and glow there)
  gburst(pos, n, o = {}) {
    n = Math.round(n * (this.q < 1 ? 0.3 + 0.7 * this.q : 1)); if (n <= 0) return;
    const R = Math.random, d = o.dir, sp = o.spread ?? 1, spd = o.speed ?? 16, life = o.life ?? 1, size = o.size ?? 0.16;
    let floor = -1e6;
    if (o.land !== false) floor = (o.floor ?? (this.env && this.env.ground ? this.env.ground(pos.x, pos.z, pos.y + 0.5) : 0));
    if (this.env && this.env.water && this.env.water.on) floor = Math.max(floor, this.env.water.y);
    for (let i = 0; i < n; i++) {
      let vx = (d ? d.x : 0) + (R() - 0.5) * 2 * sp, vy = (d ? d.y : 0) + (R() - 0.5) * 2 * sp, vz = (d ? d.z : 0) + (R() - 0.5) * 2 * sp;
      const l = Math.hypot(vx, vy, vz) || 1, s = spd * (0.3 + R() * 0.9);
      this.gemit({ x: pos.x, y: pos.y, z: pos.z, vx: vx / l * s, vy: vy / l * s + (o.up ?? 0) * R(), vz: vz / l * s, life: life * (0.45 + R() * 0.8),
        s0: size * (0.7 + R() * 0.6), s1: size * 0.35, drag: o.drag ?? 1.2, grav: o.grav ?? 16, c0: o.c0, c1: o.c1, a0: o.a0 ?? 1, floor, delay: o.delay ? R() * o.delay : 0 });
    }
    const r = this.gp.recent; r.push(this.time + life * 1.25, n); if (r.length > 400) r.splice(0, 2);
  }
  sparks(pos, dir, n, color = 0xffc070, speed = 18, spread = 0.6, life = 0.35, size = 0.25) {
    if (n > 10) {   // the bulk of a big shower goes to the GPU, a few CPU sparks keep the soft-glow look
      this.gburst(pos, n - 8, { dir, spread, speed, life: life * 1.3, size: size * 0.55, c0: 0xfff0c0, c1: color, grav: 20, drag: 2 });
      n = 8;
    }
    for (let i = 0; i < n; i++) {
      const vx = (dir ? dir.x : 0) + (Math.random() - 0.5) * 2 * spread;
      const vy = (dir ? dir.y : 0) + (Math.random() - 0.5) * 2 * spread;
      const vz = (dir ? dir.z : 0) + (Math.random() - 0.5) * 2 * spread;
      const l = Math.hypot(vx, vy, vz) || 1, s = speed * (0.4 + Math.random() * 0.8);
      this.emit('add', { x: pos.x, y: pos.y, z: pos.z, vx: vx / l * s, vy: vy / l * s, vz: vz / l * s, life: life * (0.5 + Math.random()), s0: size, s1: size * 0.3, c0: color, c1: 0xff5020, grav: 20, drag: 2 });
    }
  }

  // a pool of light on the ground under a glowing projectile at height y above gy; call every frame (r = radius at the ground)
  groundGlow(x, y, z, gy, color, k = 1, r = 3) {
    if (this.vlSrc.length < 240) this.vlSrc.push(x, y, z, r * 2.6 + 2, color, k);
    const h = y - gy; if (h > 14 || h < -1 || this.glows.length >= 96) return;
    const f = (1 - Math.max(0, h) / 14); this.glows.push(x, gy + 0.06, z, r * (1 + Math.max(0, h) * 0.12), color, k * f * f);
  }
  // a short burst of ground light (muzzle flashes, impacts)
  glowPulse(x, gy, z, color, k = 1, r = 6, life = 0.1) { if (this.glowPulses.length < 24) this.glowPulses.push({ x, y: gy + 0.06, z, color, k, r, t: 0, life }); }
  muzzle(pos, dir, color = 0xffd27a, size = 1.2) {
    this.emit('add', { x: pos.x, y: pos.y, z: pos.z, life: 0.07, s0: size * 2.2, s1: size * 1.2, c0: color, c1: color });
    for (let i = 0; i < 3; i++) {
      const k = 0.3 + i * 0.35;
      this.emit('add', { x: pos.x + dir.x * k, y: pos.y + dir.y * k, z: pos.z + dir.z * k, vx: dir.x * 8, vy: dir.y * 8, vz: dir.z * 8, life: 0.06, s0: size * (1.2 - i * 0.3), c0: color });
    }
    this.flash(pos, color, 6 * size * (0.7 + 0.6 * this.glowK), 12 + 10 * this.glowK, 0.06);   // brighter and wider at night
    if (this.env && this.env.ground) { const gy = this.env.ground(pos.x, pos.z, pos.y); if (pos.y - gy < 9) this.glowPulse(pos.x + dir.x * 2, gy, pos.z + dir.z * 2, color, 0.5 * size, 5 + 2 * size, 0.08); }
  }

  smoke(pos, n = 4, size = 2, life = 1.6, color = 0x8a8a88, up = 2, a0 = 0.55) {
    for (let i = 0; i < n; i++) {
      this.emit('smoke', { x: pos.x + (Math.random() - 0.5) * size * 0.5, y: pos.y + (Math.random() - 0.5) * size * 0.5, z: pos.z + (Math.random() - 0.5) * size * 0.5,
        vx: (Math.random() - 0.5) * 2, vy: up * (0.5 + Math.random()), vz: (Math.random() - 0.5) * 2,
        life: life * (0.6 + Math.random() * 0.6), s0: size * 0.6, s1: size * 1.8, c0: color, c1: color, a0, a1: 0, drag: 1.2 });
    }
  }

  dust(pos, n, size = 2.5, speed = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.5 + Math.random() * 0.7);
      this.emit('smoke', { x: pos.x, y: pos.y + 0.3, z: pos.z, vx: Math.cos(a) * s, vy: 0.5 + Math.random(), vz: Math.sin(a) * s,
        life: 0.9 + Math.random() * 0.6, s0: size * 0.6, s1: size * 1.6, c0: 0xa8a49c, c1: 0xb8b4ac, a0: 0.45, a1: 0, drag: 3 });
    }
  }

  // tumbling chunks; `hot` ones trail fire + smoke for their first second
  debris(pos, n, size = 1, speed = 14, hot = 0.35) {
    if (this.q < 1) n = Math.round(n * (0.35 + 0.65 * this.q));
    for (let i = 0; i < n; i++) {
      let d = this.deb.length < this.debCap ? null : this.deb.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
      if (!d) { d = {}; this.deb.push(d); }
      const a = Math.random() * 6.283, up = 0.35 + Math.random() * 0.9, v = speed * (0.35 + Math.random() * 0.8);
      d.x = pos.x; d.y = Math.max(pos.y, 0.4); d.z = pos.z;
      d.vx = Math.cos(a) * v; d.vy = up * v * 0.9 + 3; d.vz = Math.sin(a) * v;
      d.rx = Math.random() * 6; d.ry = Math.random() * 6; d.rz = Math.random() * 6;
      d.wx = (Math.random() - 0.5) * 16; d.wy = (Math.random() - 0.5) * 16; d.wz = (Math.random() - 0.5) * 16;
      d.s = size * (0.25 + Math.pow(Math.random(), 2) * 0.75); d.t = 0; d.life = 3.5 + Math.random() * 2.5;
      d.hot = Math.random() < hot; d.rest = false; d.fl = 0;
      const g = 0.1 + Math.random() * 0.16, k = Math.random();
      d.r = g * (k < 0.25 ? 1.35 : 1); d.g = g * (k < 0.25 ? 1.1 : 1); d.b = g * (k < 0.25 ? 0.85 : 1.02);
    }
  }

  // concrete chunks knocked off a wall: o = { dir (outward normal), size, color, speed, floor, delay }
  rubble(pos, n, o = {}) {
    if (this.q < 1) n = Math.round(n * (0.35 + 0.65 * this.q));
    const R = Math.random, dir = o.dir || { x: 0, y: 0, z: 0 }, size = o.size ?? 0.8, spd = o.speed ?? 7;
    _c1.set(o.color ?? 0x8e8a82);
    for (let i = 0; i < n; i++) {
      let d = this.deb.length < this.debCap ? null : this.deb.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
      if (!d) { d = {}; this.deb.push(d); }
      const v = spd * (0.25 + R() * 0.9);
      d.x = pos.x + (R() - 0.5) * size * 1.6; d.y = pos.y + (R() - 0.5) * size; d.z = pos.z + (R() - 0.5) * size * 1.6;
      d.vx = dir.x * v + (R() - 0.5) * 4; d.vy = dir.y * v + R() * 3 - 1; d.vz = dir.z * v + (R() - 0.5) * 4;
      d.rx = R() * 6; d.ry = R() * 6; d.rz = R() * 6; d.wx = (R() - 0.5) * 9; d.wy = (R() - 0.5) * 9; d.wz = (R() - 0.5) * 9;
      d.s = size * (0.3 + Math.pow(R(), 1.6) * 0.9); d.t = -(o.delay ? R() * o.delay : 0); d.life = 7 + R() * 4;
      d.hot = false; d.rest = false; d.fl = o.floor ?? 0;
      const k = 0.55 + R() * 0.35; d.r = _c1.r * k; d.g = _c1.g * k; d.b = _c1.b * k;
    }
  }
  // dust pouring down a wall face from pos over a width w (m), with the wall's outward normal n
  dustFall(pos, n, w = 3, k = 1, color = 0xb8b2a6) {
    const R = Math.random, tx = -n.z, tz = n.x;
    for (let i = 0; i < Math.round(10 * k); i++) {
      const s = (R() - 0.5) * w;
      this.emit('smoke', { delay: R() * 0.5, x: pos.x + tx * s + n.x * 0.6, y: pos.y + (R() - 0.3) * 1.5, z: pos.z + tz * s + n.z * 0.6,
        vx: n.x * (0.6 + R()), vy: -(1.2 + R() * 2.2), vz: n.z * (0.6 + R()), life: 2 + R() * 1.4, s0: 0.8 + R() * 0.8, s1: 3 + R() * 2.5, c0: color, c1: 0xcfcac0, a0: 0.42, drag: 1.1 });
    }
  }
  // shattered window glass: glinting shards that rain down and lie twinkling on the ground (GPU)
  glass(pos, n, dir) {
    this.gburst(pos, n, { dir, spread: 0.9, speed: 8, up: 2, life: 2.6, size: 0.1, c0: 0xf0faff, c1: 0x5a7a94, a0: 0.85, grav: 18, drag: 0.35 });
    this.sparks(pos, dir, 4, 0xdff4ff, 10, 0.9, 0.3, 0.2);
  }
  // a building shakes off part of its roof: chunks rain from the edge facing c, dust pours down the walls, a dust wave rolls out
  collapse(box, c, o = {}) {
    const R = Math.random, cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, top = box.max.y;
    let nx = c.x - cx, nz = c.z - cz; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
    const hx = (box.max.x - box.min.x) / 2, hz = (box.max.z - box.min.z) / 2;
    const ex = Math.abs(nx) > Math.abs(nz) ? cx + Math.sign(nx) * hx : cx + nx * hx, ez = Math.abs(nx) > Math.abs(nz) ? cz + nz * hz : cz + Math.sign(nz) * hz;
    const n = Math.abs(nx) > Math.abs(nz) ? { x: Math.sign(nx), y: 0, z: 0 } : { x: 0, y: 0, z: Math.sign(nz) };
    const w = Math.abs(n.x) ? box.max.z - box.min.z : box.max.x - box.min.x, gy = box.min.y, delay = o.delay ?? 0;
    const edge = new THREE.Vector3(ex, top - 0.5, ez);
    this.later(delay, () => {
      this.rubble(edge, 14, { dir: { x: n.x, y: 0.2, z: n.z }, size: 1.4, speed: 4, color: o.color ?? 0x8a867e, floor: gy, delay: 1.4 });
      for (let k = 0; k < 4; k++) this.dustFall({ x: ex, y: top - 1 - k * (top - gy) * 0.22, z: ez }, n, w * 0.8, 1.2);
      this.later(0.9, () => { this.dust({ x: ex + n.x * 2, y: gy, z: ez + n.z * 2 }, 22, 5, 14); this.trauma = Math.min(1, this.trauma + 0.25); });
      this.gburst({ x: ex, y: top * 0.6, z: ez }, 60, { dir: n, spread: 0.9, speed: 7, life: 2.4, size: 0.1, c0: 0xf0faff, c1: 0x5a7a94, a0: 0.8, grav: 18, drag: 0.3, floor: gy });
    });
  }
  explosion(pos, size = 1, color = 0xff9a40) {
    const s = size;
    this.emit('add', { x: pos.x, y: pos.y, z: pos.z, life: 0.12, s0: 5 * s, s1: 8 * s, c0: 0xfff0c8, c1: color, a0: 0.8 });
    // rolling fireball: a few large noisy billows that drift up and cool to deep red
    for (let i = 0; i < 3 + 3 * s; i++) {
      this.emit('add', { x: pos.x + (Math.random() - 0.5) * 2 * s, y: pos.y + (Math.random() - 0.3) * 1.6 * s, z: pos.z + (Math.random() - 0.5) * 2 * s,
        vx: (Math.random() - 0.5) * 5 * s, vy: (1.5 + Math.random() * 3) * s, vz: (Math.random() - 0.5) * 5 * s,
        life: 0.5 + Math.random() * 0.4, s0: (3 + Math.random() * 2.5) * s, s1: (5.5 + Math.random() * 3) * s, c0: 0xff9a3a, c1: 0x801a04, a0: 0.55, drag: 2.5 });
    }
    for (let i = 0; i < 14 * s + 6; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2, v = (4 + Math.random() * 9) * s;
      this.emit('add', { x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * Math.cos(b) * v, vy: Math.abs(Math.sin(b)) * v * 0.8, vz: Math.sin(a) * Math.cos(b) * v,
        life: 0.45 + Math.random() * 0.4, s0: (2.2 + Math.random() * 1.8) * s, s1: 0.6 * s, c0: 0xffc070, c1: color, a0: 0.75, drag: 3.5 });
    }
    this.sparks(pos, { x: 0, y: 0.6, z: 0 }, 18 * s + 6, 0xffd080, 26 * Math.sqrt(s), 1.0, 0.7, 0.35);
    // embers: a big GPU shower that arcs out, lands and keeps glowing on the ground
    this.gburst(pos, Math.min(260, (34 + 26 * s) * s), { dir: { x: 0, y: 0.7, z: 0 }, spread: 1, speed: 15 * Math.sqrt(s), up: 4, life: 1.9, size: 0.17, c0: 0xffe0a0, c1: 0xb02a06, grav: 15, drag: 0.7 });
    this.smoke(pos, 6 * s + 3, 3.5 * s, 2.4, 0x55524e, 3 * s, 0.7);
    // the smoke column that rises once the fire has burnt out
    for (let i = 0; i < 3 + 2 * s; i++) {
      this.emit('smoke', { delay: 0.12 + Math.random() * 0.25, x: pos.x + (Math.random() - 0.5) * 2 * s, y: pos.y + Math.random() * s, z: pos.z + (Math.random() - 0.5) * 2 * s,
        vx: (Math.random() - 0.5) * 1.5, vy: (2.5 + Math.random() * 2) * Math.sqrt(s), vz: (Math.random() - 0.5) * 1.5,
        life: 2.8 + Math.random() * 1.6, s0: 3 * s, s1: 8 * s, c0: 0x575249, c1: 0x8a867e, a0: 0.5, drag: 0.9 });
    }
    if (pos.y < 2.5 * s + 1) this.dust({ x: pos.x, y: 0, z: pos.z }, Math.round(6 + 6 * s), 2.4 * s, 10 * Math.sqrt(s));
    if (s >= 0.5) this.debris(pos, Math.round(3 + 6 * s), Math.min(1.1, 0.4 + 0.25 * s), 11 + 6 * Math.sqrt(s));
    this.flash(pos, color, 28 * s, 30 * s, 0.3);
    this.ring(pos, null, 0.5 * s, 9 * s, 0.35, color);
    if (this.heat.length < 24) this.heat.push({ x: pos.x, y: pos.y + 1.5 * s, z: pos.z, r: 6 * s + 2, s: 0.18 * Math.sqrt(s), sz: s, t: 0, life: 1.8 });
    if (s >= 0.6) this.shock(pos, 9 * s + 3, { life: 0.32 + 0.14 * s, s: 0.22 * Math.sqrt(s) });
    this.trauma = Math.min(1, this.trauma + 0.12 * s);
    this.pushAt(pos.x, pos.z, 9 * s + 4, 1.6 * Math.min(1.5, s), 0.9);
    this.lensSplat(pos, s, null);
  }

  // ---------------- streaks
  streak(a, b, width, color, life = 0, fade = true) {
    const s = { ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, w: width, c: new THREE.Color(color), t: 0, life, fade };
    if (life > 0) this.streaks.push(s); else this.frameStreaks.push(s);
    return s;
  }
  // jagged bolt by midpoint displacement with a few forks; `jag` (m) sets how far it wanders. The glow layer takes the
  // bolt's own hue. Lights the ground where it lands (at most every 0.08 s, so chain zaps do not hog the flash pool).
  lightning(a, b, color = 0x9ff6ff, width = 0.35, life = 0.12, jag = 1.6) {
    const L = a.distanceTo(b); if (!(L > 0.05)) return;
    const depth = Math.max(2, Math.min(5, Math.ceil(Math.log2(L / 1.6))));
    const pts = boltPath(a, b, Math.min(jag * 0.9, L * 0.22), depth);
    _c0.set(color); const glow = _c1.setRGB(_c0.r * 0.35, _c0.g * 0.45, Math.min(1, _c0.b * 0.6 + 0.25)).getHex();
    for (let i = 1; i < pts.length; i++) { this.streak(pts[i - 1], pts[i], width, color, life); this.streak(pts[i - 1], pts[i], width * 3.2, glow, life); }
    const forks = L < 6 ? 0 : (L < 25 ? 1 : 2) + (Math.random() < 0.5 ? 1 : 0);
    for (let f = 0; f < forks; f++) {
      const i = 1 + Math.floor(Math.random() * (pts.length - 2)), o = pts[i];
      const d = _fv.subVectors(b, a).normalize();
      const end = o.clone().addScaledVector(d, L * (0.12 + Math.random() * 0.18)).add(_fw.set((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(L * 0.22));
      const fp = boltPath(o, end, Math.min(jag * 0.6, L * 0.08), Math.max(1, depth - 2));
      for (let k = 1; k < fp.length; k++) this.streak(fp[k - 1], fp[k], width * 0.55 * (1 - k / fp.length * 0.6), color, life * 0.8);
    }
    if (this.time - this._lfT > 0.08) { this._lfT = this.time; this.flash(b, color, 6 + 18 * width, 10 + 16 * width, Math.max(0.08, life)); }
  }

  // ---------------- rings / decals / lights
  ring(pos, normal, r0, r1, life, color) {
    const R = this.rings.find((r) => !r.m.visible) || this.rings[0];
    R.m.visible = true; R.t = 0; R.life = life; R.r0 = r0; R.r1 = r1;
    R.m.position.copy(pos); R.m.material.color.set(color).multiplyScalar(2.5);
    if (normal) R.m.lookAt(this._v.copy(pos).add(normal)); else R.m.rotation.set(-Math.PI / 2, 0, 0);
    R.m.position.y = Math.max(R.m.position.y, 0.15);
  }
  // ground telegraph. o: kind name (fire / elec / ice / acid / void / gold) or a colour; default red hazard stripes
  warn(pos, r, life, o) {
    if (!this.warns) this.warns = [];
    let W = this.warns.find((w) => !w.g.visible);
    if (!W) {
      if (this.warns.length >= 14) W = this.warns.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
      else {
        const u = { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uT: { value: 0 }, uEnd: { value: 0 }, uPat: { value: 0 }, uA: { value: 0 } };
        const g = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.ShaderMaterial({ uniforms: u, vertexShader: WARN_VS, fragmentShader: WARN_FS,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
        g.rotation.x = -Math.PI / 2; g.renderOrder = 2; this.scene.add(g);
        W = { g, u }; this.warns.push(W);
      }
    }
    const K = typeof o === 'string' ? WARN_KIND[o] : null;
    W.u.uCol.value.set(K ? K[0] : typeof o === 'number' ? o : 0xff3a20).multiplyScalar(1.6); W.u.uPat.value = K ? K[1] : 0;
    W.g.visible = true; W.t = 0; W.life = Math.max(0.05, life); W.g.position.set(pos.x, pos.y + 0.12, pos.z); W.g.scale.setScalar(r);
  }
  decal(pos, r) {
    const i = this.decalN % this.decalCap; this.decalN++;
    this._m.compose(this._v.set(pos.x, 0.03 + (i % 7) * 0.002, pos.z), this._q.setFromAxisAngle(_up0, Math.random() * 6.28), this._s.set(r * 1.25, 1, r * 1.25));
    this.decals.setMatrixAt(i, this._m);
    this.decals.count = this.embers.count = Math.min(this.decalCap, this.decalN);
    this.decalAge[i] = 0;
    this.decals.instanceMatrix.needsUpdate = true;
  }
  // oriented multiply decal: n = surface normal, tile 0 = strike / 1 = footprint, yaw rolls it about n (null = random)
  mark(M, pos, n, w, h, tile, tint, life, yaw = null, str = 1, vrep = 0) {
    const i = M.n % M.cap; M.n++;
    this._q.setFromUnitVectors(_z0, n); this._q2.setFromAxisAngle(_z0, yaw ?? Math.random() * 6.283); this._q.multiply(this._q2);
    const off = 0.025 + (i % 5) * 0.004;
    this._m.compose(this._v.set(pos.x + n.x * off, pos.y + n.y * off, pos.z + n.z * off), this._q, this._s.set(w, h, 1));
    M.mesh.setMatrixAt(i, this._m); M.mesh.instanceMatrix.needsUpdate = true;
    M.aT.setXYZW(i, tile, tint.r, tint.g, tint.b); M.aT.needsUpdate = true;
    if (vrep > 0) { _t4b.set(0, 1, 0).applyQuaternion(this._q); M.aV.setXY(i, (pos.x * _t4b.x + pos.y * _t4b.y + pos.z * _t4b.z - h * 0.5) / vrep, h / vrep); }
    else M.aV.setXY(i, 0, 1);
    M.aV.needsUpdate = true;
    M.age[i] = 0; M.life[i] = life; M.str[i] = str; M.mesh.count = Math.min(M.cap, M.n);
  }
  hole(pos, n, size = 0.7, life = 30) {
    const s = size * (0.8 + Math.random() * 0.45);
    this.mark(this.holes, pos, n, s, s, 0, _c1.setRGB(1, 1, 1), life);
    this.emit('add', { x: pos.x + n.x * 0.08, y: pos.y + n.y * 0.08, z: pos.z + n.z * 0.08, life: 0.5, s0: s * 0.55, s1: s * 0.2, c0: 0xff9040, c1: 0x6a1000, a0: 0.8 });   // glowing hot for a moment
    if (Math.random() < 0.5) this.emit('smoke', { x: pos.x + n.x * 0.3, y: pos.y + n.y * 0.3, z: pos.z + n.z * 0.3, vx: n.x * 1.2, vy: n.y * 1.2 + 0.4, vz: n.z * 1.2, life: 0.9, s0: s * 0.8, s1: s * 2.6, c0: 0x9a948a, c1: 0xb0aaa0, a0: 0.4, drag: 2.2 });
  }
  footprint(pos, yaw, size, tint, str = 1, life = 26) { this.mark(this.prints, pos, _up0, size * 0.62, size, 1, tint, life, yaw, str); this.dentAt(pos, yaw, size * 0.62, size, 0.9 * str); }
  // one segment of a tread or tyre track (w wide, h long along yaw)
  trackMark(pos, yaw, w, h, tint, str = 1, life = 40, tyre = false) { this.mark(this.tracks, pos, _up0, w, h / 1.05, tyre ? 1 : 0, tint, life, yaw, str * 0.85, tyre ? 0.9 : 1.15); this.dentAt(pos, yaw, w * 0.9, h * 1.2, 0.75 * str); }
  // press a print / groove / crater into snow or sand (DENT height map, read by the ground shader)
  dentAt(pos, yaw, w, h, d) {
    const E = this.env; if (!E || !E.surf) return;
    const S = E.surf(pos); if (!S || (S.surf !== 'snow' && S.surf !== 'soft')) return;
    this.dentStamp(pos.x, pos.z, yaw, w, h, Math.min(1, d));
  }
  dentStamp(x, z, yaw, w, h, d = 1) {
    const D = DENT, N = D.N, B = D.uDB.value, s = N / B.z;
    const cx = (x - B.x) * s, cz = (z - B.y) * s, rw = Math.max(0.6, w * 0.5 * s), rh = Math.max(0.6, h * 0.5 * s), R = Math.ceil(Math.max(rw, rh)) + 1;
    const c = Math.cos(yaw), sn = Math.sin(yaw), ix = Math.round(cx), iz = Math.round(cz);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const px = ix + i, pz = iz + j; if (px < 0 || pz < 0 || px >= N || pz >= N) continue;
      const dx = px - cx, dz = pz - cz, lx = (dx * c - dz * sn) / rw, lz = (dx * sn + dz * c) / rh, e = lx * lx + lz * lz;
      if (e >= 1) continue;
      const v = Math.round(255 * d * (1 - e * e)), k = pz * N + px; if (v > D.data[k]) D.data[k] = v;
    }
    D.dirty = true; B.w = 1;
  }
  // foliage push: x, z, radius, strength for `life` s (key: refresh one entry each frame instead of adding)
  pushAt(x, z, R, k, life = 0.6, key = null) {
    const P = this.pushes;
    if (key) { const e = P.find((p) => p.key === key); if (e) { e.x = x; e.z = z; e.R = R; e.k = k; e.t = 0; e.life = life; return; } }
    if (P.length >= 16) P.shift();
    P.push({ x, z, R, k, t: 0, life, key });
  }
  foamAt(x, y, z, r0, r1, life, ring = false, a = 1) {
    const F = this.foam, f = F.F[F.n % F.cap]; F.n++;
    Object.assign(f, { x, y: y + 0.05, z, r0, r1, t: 0, life, ring: ring ? 1 : 0, seed: Math.random(), yaw: Math.random() * 6.283, a });
  }
  // something on the lens: mud, snow, soot or water thrown at the camera by a close blast (drawn by the post pass)
  lensSplat(pos, s, surf) {
    if (!this.lensOn) return;
    const d = this.camPos.distanceTo(pos); if (d > 5 + 5 * s) return;
    const col = surf === 'snow' ? 0xe8eef4 : surf === 'water' ? 0 : surf === 'soft' ? 0x6a5a44 : surf === 'lava' ? 0x2a1206 : 0x2a2622;
    const n = Math.min(3, 1 + Math.floor(s * 1.5 * (1 - d / (5 + 5 * s)) + Math.random()));
    for (let i = 0; i < n; i++) {
      if (this.splats.length >= 6) this.splats.shift();
      this.splats.push({ x: pos.x, y: pos.y, z: pos.z, u: null, v: null, s: (0.08 + Math.random() * 0.08) * Math.min(1.6, 0.6 + s * 0.5), t: 0, life: 2.6 + Math.random() * 1.6, col: new THREE.Color(col), water: col === 0, seed: Math.random() });
    }
  }
  // per-mech material copies with scar / barrel-heat uniforms (at most 6 mechs a sortie)
  mx(m) {
    if (m._mx) return m._mx; if (this._mxN >= 6 || !m.root) return null;
    const U = { uScar: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uScN: { value: 0 }, uScM: { value: new THREE.Matrix4() },
      uHt: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uHa: { value: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)] } };
    m._mxMats = ownMats(m.root, U); m._mx = U; this._mxN++;
    return U;
  }
  // a scar where a shot hit a mech's armour: a dent with bright scraped metal, or a burn (energy / explosive)
  mechScar(m, at, burn = false, r = 0.5) {
    if (!m || !m.alive) return; const U = this.mx(m); if (!U) return;
    const S = m._scI = (m._scI || 0) + 1, k = (S - 1) % 12;
    _t4a.copy(at); m.root.updateMatrixWorld(); m.root.worldToLocal(_t4a);
    U.uScar.value[k].set(_t4a.x, _t4a.y, _t4a.z, (burn ? -1.25 : 1) * r * (0.8 + Math.random() * 0.5) / (m.scale || 1));
    U.uScN.value = Math.min(12, S);
  }
  // rain puddles: dark glossy patches that pick up the sky, with ripples while it rains. list = [[x, y, z, r, rot], ...] or null
  setPuddles(list) {
    if (this.pud) { this.pud.parent && this.pud.parent.remove(this.pud); this.pud.geometry.dispose(); this.pud.material.dispose(); this.pud = null; }
    this.pudList = list && list.length ? list : null; if (!this.pudList) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0x1c2836, roughness: 0.05, metalness: 0.55, transparent: true, opacity: 0.9, alphaMap: puddleTex, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: 2.4 });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, list.length);
    list.forEach((p, i) => { this._m.compose(this._v.set(p[0], p[1] + 0.03, p[2]), this._q.setFromAxisAngle(_up0, p[4]), this._s.set(p[3] * 2, 1, p[3] * 1.5)); m.setMatrixAt(i, this._m); });
    m.receiveShadow = true; m.renderOrder = 0; this.pud = m; (this.scene || this.sceneRef).add(m);
  }
  // is (x, z) in a puddle? returns its index or -1 (used for splashing footsteps)
  inPuddle(x, z) { const L = this.pudList; if (!L) return -1; for (let i = 0; i < L.length; i++) { const p = L[i]; if ((x - p[0]) ** 2 + (z - p[2]) ** 2 < p[3] * p[3] * 0.55) return i; } return -1; }
  puddleSplash(pos, s = 1) {
    this.ring({ x: pos.x, y: pos.y + 0.05, z: pos.z }, null, 0.3, 2.2 * s, 0.6, 0x90a8c0);
    for (let i = 0; i < 6; i++) this.emit('add', { x: pos.x, y: pos.y + 0.2, z: pos.z, vx: (Math.random() - 0.5) * 5, vy: 3 + Math.random() * 3, vz: (Math.random() - 0.5) * 5, grav: 18, life: 0.5, s0: 0.25, s1: 0.1, c0: 0xc8dcf0, a0: 0.6 });
  }
  // heat haze (explosion columns) and lens-dirt glints (bright flash lights), read by main for the post pass
  heatOut(out) {
    out.post = this.pfx;
    for (const h of this.heat) { const k = h.t / h.life; out.push({ x: h.x, y: h.y + k * 5 * h.sz, z: h.z, r: h.r * (0.7 + 0.6 * k), s: h.s * (1 - k) * (1 - k) }); }
    for (const S of this.shocks) { const k = S.t / S.life, r = S.R * (1 - Math.pow(1 - k, 2.4)); out.push({ x: S.x, y: S.y, z: S.z, ring: Math.max(0.3, r), w: S.w, r: r + 1, s: S.s * Math.pow(1 - k, 1.4) }); }
  }
  glintOut(out) {
    for (const L of this.lights) { const I = L.l.intensity; if (I > 18) out.push({ x: L.l.position.x, y: L.l.position.y, z: L.l.position.z, k: Math.min(1.1, (I - 18) / 100), c: L.l.color }); }
    out.sort((a, b) => b.k - a.k);
  }
  flash(pos, color, intensity, dist, life) {
    let L = this.lights[0];
    for (const l of this.lights) { if (l.l.intensity <= 0.01) { L = l; break; } if (l.t / l.life > L.t / L.life) L = l; }
    L.l.position.copy(pos); L.l.color.set(color); L.l.distance = dist; L.i0 = intensity * 4; L.l.intensity = L.i0; L.t = 0; L.life = life;
  }

  // blade swing: a crescent ribbon swept along an arc. c = pivot, fwd / right / up = unit axes, R = reach,
  // side = +1 / -1 swing direction, tilt = how far the arc leans. The head sweeps in `sweep` s and the trail fades by `life`.
  slash(o) {
    const Rb = this.ribbons.find((r) => !r.m.visible) || this.ribbons.reduce((x, y) => (x.t > y.t ? x : y));
    const R = o.R, side = o.side || 1, tilt = o.tilt || 0, arc = o.arc || 2.6, wf = o.w ?? 0.5, P = Rb.pos, N = RIB_SEG;
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = (u - 0.5) * arc, taper = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 0.55);
      const lift = Math.sin(a) * tilt * R * 0.5 + 0.3;
      for (let j = 0; j < 2; j++) {
        const rr = j ? R * 1.04 : R * (1 - wf * taper), k = (i * 2 + j) * 3, ly = lift - (j ? 0 : R * 0.2 * taper);
        P[k] = o.c.x + o.fwd.x * Math.cos(a) * rr + o.right.x * Math.sin(a) * rr * side + o.up.x * ly;
        P[k + 1] = o.c.y + o.fwd.y * Math.cos(a) * rr + o.right.y * Math.sin(a) * rr * side + o.up.y * ly;
        P[k + 2] = o.c.z + o.fwd.z * Math.cos(a) * rr + o.right.z * Math.sin(a) * rr * side + o.up.z * ly;
      }
    }
    Rb.geo.attributes.position.needsUpdate = true; Rb.geo.computeBoundingSphere();
    Rb.m.visible = true; Rb.t = 0; Rb.sweep = o.sweep || 0.11; Rb.life = o.life || 0.34; Rb.emitted = 0;
    Rb.col.set(o.color ?? 0x48d8ff); Rb.core.set(o.core ?? 0xf0ffff);
    const U = Rb.m.material.uniforms; U.uC.value.copy(Rb.col); U.uCore.value.copy(Rb.core); U.uSeed.value = Math.random() * 50; U.uH.value = 0; U.uA.value = 1;
    const m = N >> 1; this.flash(_fv.set(P[m * 6 + 3], P[m * 6 + 4], P[m * 6 + 5]), o.color ?? 0x48d8ff, 16, 18, 0.16);
  }
  // radial ground cracks with a glow that cools (heat 0..1, colour = molten orange / electric blue / ...). pos = ground point
  crack(pos, r, color = 0xff7a30, heat = 1, C = this.cracks) {
    const i = C.n % C.cap; C.n++;
    this._m.compose(this._v.set(pos.x, pos.y + 0.04 + (i % 5) * 0.003, pos.z), this._q.setFromAxisAngle(_up0, Math.random() * 6.283), this._s.set(r * 2, 1, r * 2));
    C.mesh.setMatrixAt(i, this._m); C.mesh.instanceMatrix.needsUpdate = true;
    C.mesh.setColorAt(i, _c0.set(color)); C.mesh.instanceColor.needsUpdate = true;
    C.age[i] = 0; C.heat[i] = heat; C.mesh.count = C.glow.count = Math.min(C.cap, C.n);
  }
  // shards that burst out of the ground. kind 'rock' (slabs that sink back) or 'ice' (crystals that shatter).
  // Around pos in a ring of radius r, or along dir for len metres as a travelling wave (speed m/s).
  shards(pos, o = {}) {
    const kind = o.kind || 'rock', S = this.shardPools[kind], n = o.n ?? 8, r = o.r ?? 3, h = o.h ?? 2.6;
    for (let i = 0; i < n; i++) {
      let x, z, dl = 0, ax, az;
      if (o.dir) {
        const along = (o.len || 8) * (i + Math.random() * 0.6) / n, lat = (Math.random() - 0.5) * 2 * (o.spread ?? 1.2);
        x = pos.x + o.dir.x * along - o.dir.z * lat; z = pos.z + o.dir.z * along + o.dir.x * lat; dl = along / (o.speed || 40);
        ax = -o.dir.z * Math.sign(lat || 1); az = o.dir.x * Math.sign(lat || 1);
      } else {
        const a = Math.random() * 6.283, d = r * (0.35 + Math.sqrt(Math.random()) * 0.65);
        x = pos.x + Math.cos(a) * d; z = pos.z + Math.sin(a) * d; dl = d / (o.speed || 60); ax = Math.cos(a); az = Math.sin(a);
      }
      const sh = S.free.pop() || {}; const hh = h * (0.45 + Math.random() * 0.75) * (o.dir ? 1 : 1.15 - 0.5 * Math.hypot(x - pos.x, z - pos.z) / Math.max(0.1, r));
      const lean = (o.lean ?? 0.45) * (0.5 + Math.random());
      _e.set(az * lean + (Math.random() - 0.5) * 0.3, Math.random() * 6.283, -ax * lean + (Math.random() - 0.5) * 0.3, 'YXZ');
      sh.q = (sh.q || new THREE.Quaternion()).setFromEuler(_e);
      _e.set(0, Math.random() * 6.283, 0); sh.q.multiply(_qq.setFromEuler(_e));
      const w = kind === 'ice' ? hh * (0.2 + Math.random() * 0.12) : hh * (0.35 + Math.random() * 0.3);
      Object.assign(sh, { x, y: pos.y - 0.1, z, sx: w, sy: hh, sz: w * (kind === 'ice' ? 1 : 0.7), t: -dl - (o.delay || 0), rise: 0.09 + Math.random() * 0.05, life: (o.life ?? (kind === 'ice' ? 1.7 : 2.4)) * (0.85 + Math.random() * 0.3), up: false });
      S.live.push(sh);
    }
  }
  // heavy landing / stomp: glowing cracks, rock slabs, dust, a shock ring and a light
  slam(pos, o = {}) {
    const r = o.r ?? 6, col = o.color ?? 0xff8a40;
    this.crack(pos, r, col, o.heat ?? 1);
    if (o.n !== 0) this.shards(pos, { n: o.n ?? Math.round(6 + r), r: r * 0.8, h: o.h ?? Math.min(4.5, 1.2 + r * 0.32), kind: o.kind || 'rock' });
    this.dust(pos, Math.round(6 + r), 2.4 + r * 0.12, 8 + r);
    if (o.ring !== false) this.ring(pos, null, 1, r * 1.6, 0.45, col);
    this.flash(_fv.set(pos.x, pos.y + 2, pos.z), col, 12 + r * 1.2, 10 + r * 2, 0.28);
    if (r >= 5) this.debris(pos, Math.round(r / 2), 0.55, 10 + r, 0.25);
    this.shock(_fv.set(pos.x, pos.y + 1, pos.z), r * 2.2 + 4, { life: 0.42, s: 0.2 + r * 0.02, w: 0.16 });
    this.trauma = Math.min(1, this.trauma + 0.1 + r * 0.02);
  }
  // sky bolt: two lightning layers, and on the ground a charred, electric-blue crack with a flash and a ring
  strike(from, to, o = {}) {
    const big = !!o.big;
    this.lightning(from, to, o.color ?? 0xd8f2ff, big ? 1.1 : 0.7, 0.28, 5);
    this.lightning(from, to, o.glow ?? 0x80c8ff, big ? 0.6 : 0.4, 0.2, 7);
    this.flash(_fv.set(to.x, to.y + 3, to.z), 0xbfe4ff, big ? 70 : 45, big ? 70 : 50, 0.3);
    this.sparks(to, null, 24, 0xd8f2ff, 22, 1.2, 0.4, 0.3);
    if (o.ground) {
      this.crack(to, big ? 6 : 4.5, 0x8fd0ff, 1); this.decal(to, big ? 3.2 : 2.4);
      this.ring(to, null, 1, big ? 12 : 8, 0.35, 0x9fd8ff); this.dust(to, 8, 2.2, 9);
      this.emit('add', { x: to.x, y: to.y + 0.4, z: to.z, life: 0.18, s0: big ? 9 : 6, s1: 2, c0: 0xe8f6ff, c1: 0x4080ff, a0: 0.9 });
      this.shock(_fv.set(to.x, to.y + 1.5, to.z), big ? 20 : 13, { life: 0.35, s: big ? 0.35 : 0.25 });
    }
    this.trauma = Math.min(1, this.trauma + (big ? 0.4 : 0.25));
  }
  // ice eruption: a cluster of crystals, frost mist and a cold light
  iceBurst(pos, o = {}) {
    const r = o.r ?? 2.4;
    this.shards(pos, { kind: 'ice', n: o.n ?? 7, r, h: o.h ?? 3.4, lean: 0.4, life: o.life });
    for (let i = 0; i < 8; i++) this.emit('smoke', { x: pos.x + (Math.random() - 0.5) * r * 2, y: pos.y + 0.4, z: pos.z + (Math.random() - 0.5) * r * 2, vx: (Math.random() - 0.5) * 3, vy: 0.6 + Math.random(), vz: (Math.random() - 0.5) * 3, life: 1.2, s0: 1.4, s1: 3.6, c0: 0xdff4ff, c1: 0xc0dcef, a0: 0.42, drag: 2 });
    this.sparks(_fv.set(pos.x, pos.y + 1, pos.z), { x: 0, y: 0.8, z: 0 }, 14, 0xe0f8ff, 12, 1, 0.5, 0.22);
    this.ring(pos, null, 0.5, r * 2.4, 0.4, 0x9fe8ff);
    this.flash(_fv.set(pos.x, pos.y + 2, pos.z), 0x9fe8ff, 22, 18, 0.3);
  }

  // ---------------- next tier: surfaces, sprays, shockwaves, trails, afterimages
  // what a shot hits decides what flies off it. surf: metal | concrete | soft (sand / dirt / dust, tinted by col) |
  // snow | water | ice | lava | energy. n = surface normal, k = size (1 = a rifle round)
  surfHit(pos, n, surf, o = {}) {
    const k = o.k ?? 1, R = Math.random, rn = (a) => (R() - 0.5) * a;
    const x = pos.x + n.x * 0.15, y = pos.y + n.y * 0.15, z = pos.z + n.z * 0.15;
    if (surf === 'metal' || surf === 'energy') {
      const c = surf === 'energy' ? 0xb8f4ff : 0xfff0c0;
      this.sparks(pos, n, Math.round(6 * k + 2), c, 22, 0.75, 0.22, 0.17);
      this.emit('add', { x, y, z, life: 0.05, s0: 1.3 * k, s1: 0.5, c0: 0xffffff, c1: c, a0: 0.9 });
      if (R() < 0.35) this.emit('add', { x, y, z, vx: n.x * 7 + rn(8), vy: n.y * 7 + 4 + R() * 4, vz: n.z * 7 + rn(8), grav: 26, drag: 0.6, life: 0.55, s0: 0.22, s1: 0.1, c0: 0xffe0a0, c1: 0xff5010 });
    } else if (surf === 'concrete' || surf === 'soft') {
      const soft = surf === 'soft', c = o.col ?? 0x9a958c;
      _c1.set(c).multiplyScalar(soft ? 0.55 : 0.42); const dark = _c1.getHex();
      for (let i = 0; i < (soft ? 3 : 2) + k; i++) {
        const sp = soft ? 1.5 + R() * 2 : 2 + R() * 3;
        this.emit('smoke', { x, y, z, vx: n.x * sp + rn(1.6), vy: n.y * sp + rn(1.2) + (soft ? 1.8 + R() * 2 : 0.5), vz: n.z * sp + rn(1.6),
          life: (soft ? 1.1 : 0.8) + R() * 0.5, s0: 0.5 * k, s1: (soft ? 2.2 : 1.7) * k + R(), c0: c, c1: c, a0: soft ? 0.62 : 0.52, drag: 3 });
      }
      for (let i = 0; i < Math.round((soft ? 5 : 4) * k); i++) this.emit('smoke', { x, y, z, vx: n.x * 5 + rn(7), vy: n.y * 5 + rn(5) + 3.5, vz: n.z * 5 + rn(7), grav: 24, drag: 0.4,
        life: 0.45 + R() * 0.35, s0: 0.13 + R() * 0.11, s1: 0.1, c0: dark, c1: dark, a0: 0.95, a1: 0.6 });
      if (!soft) this.sparks(pos, n, 2, 0xffc070, 14, 0.7, 0.18, 0.15);
    } else if (surf === 'snow') {
      for (let i = 0; i < 3 + k; i++) this.emit('smoke', { x, y, z, vx: n.x * 2 + rn(2.4), vy: 1.5 + R() * 2.6, vz: n.z * 2 + rn(2.4), life: 1.2 + R() * 0.6, s0: 0.6 * k, s1: (2.4 + R()) * k, c0: 0xf6f9ff, c1: 0xe6eef8, a0: 0.72, drag: 2.6 });
      for (let i = 0; i < 4; i++) this.emit('smoke', { x, y, z, vx: rn(6), vy: 3 + R() * 4, vz: rn(6), grav: 18, drag: 0.6, life: 0.6, s0: 0.2, s1: 0.12, c0: 0xffffff, a0: 0.95, a1: 0.5 });
      this.emit('add', { x, y, z, vx: rn(2), vy: 2, vz: rn(2), life: 0.25, s0: 0.25, c0: 0xf0f8ff, a0: 0.6 });
    } else if (surf === 'water') {
      const wy = o.wy ?? pos.y;
      this.ring(_fv.set(pos.x, wy + 0.05, pos.z), null, 0.2, 1.4 + 1.2 * k, 0.55, 0x3a5a74);
      for (let i = 0; i < Math.round(6 * k + 2); i++) {
        const a = R() * 6.283, h = 0.6 + R() * 1.4;
        this.emit('smoke', { x: pos.x, y: wy + 0.1, z: pos.z, vx: Math.cos(a) * h * 1.6, vy: (5 + R() * 6) * Math.sqrt(k), vz: Math.sin(a) * h * 1.6, grav: 22, drag: 0.5,
          life: 0.6 + R() * 0.3, s0: 0.24 + R() * 0.14, s1: 0.18, c0: 0xf2f8ff, c1: 0xd8e8f4, a0: 0.92, a1: 0.4 });
      }
      this.emit('smoke', { x: pos.x, y: wy + 0.4, z: pos.z, vy: 0.8, life: 0.9, s0: 0.6 * k, s1: 2.2 * k, c0: 0xeef6ff, a0: 0.32, drag: 2 });
    } else if (surf === 'ice') {
      this.sparks(pos, n, Math.round(4 * k + 2), 0xe4faff, 16, 0.8, 0.3, 0.16);
      for (let i = 0; i < Math.round(4 * k); i++) this.emit('smoke', { x, y, z, vx: n.x * 5 + rn(7), vy: n.y * 5 + 3 + rn(4), vz: n.z * 5 + rn(7), grav: 24, drag: 0.4, life: 0.5 + R() * 0.3, s0: 0.14 + R() * 0.1, s1: 0.1, c0: 0xcfeaff, a0: 0.95, a1: 0.6 });
      this.emit('smoke', { x, y, z, vx: n.x * 1.5, vy: n.y * 1.5 + 0.6, vz: n.z * 1.5, life: 0.9, s0: 0.5 * k, s1: 1.8 * k, c0: 0xe8f6ff, a0: 0.45, drag: 2.4 });
    } else if (surf === 'lava') {
      for (let i = 0; i < Math.round(5 * k + 2); i++) this.emit('add', { x, y, z, vx: rn(5), vy: 4 + R() * 6, vz: rn(5), grav: 16, drag: 0.5, life: 0.5 + R() * 0.4, s0: 0.3, s1: 0.12, c0: 0xffc060, c1: 0xff3008, a0: 0.9 });
      this.emit('add', { x, y, z, vy: 1.4, life: 0.3, s0: 1.2 * k, s1: 2 * k, c0: 0xffa040, c1: 0x801804, a0: 0.6 });
      if (R() < 0.5) this.emit('smoke', { x, y: y + 0.4, z, vy: 1.8, life: 1.1, s0: 0.6, s1: 2.2, c0: 0x3a3230, a0: 0.4, drag: 1.4 });
    }
  }
  // what a ground blast throws up besides fire: a water column, a snow / sand plume, lava splash, ice crystals
  groundBurst(pos, s, surf, o = {}) {
    const R = Math.random, rn = (a) => (R() - 0.5) * a, sq = Math.sqrt(s);
    this.lensSplat(pos, s * 1.2, surf);
    if (surf === 'water') { const wy = o.wy ?? pos.y; this.foamAt(pos.x, wy, pos.z, 1.5 * s, 7 * s + 3, 3.5, true); this.foamAt(pos.x, wy, pos.z, 1 * s, 4.5 * s + 2, 5, false); }
    if (surf === 'water') {
      const wy = o.wy ?? pos.y;
      for (let i = 0; i < Math.round(40 * s + 14); i++) {   // the column: big overlapping puffs, densest in the middle
        const a = R() * 6.283, rr = R() * R() * 1.1 * s, up = R();
        this.emit('smoke', { delay: up * 0.12, x: pos.x + Math.cos(a) * rr, y: wy + up * 1.5, z: pos.z + Math.sin(a) * rr, vx: Math.cos(a) * (0.3 + R() * 2) * s, vy: (6 + up * 11) * sq, vz: Math.sin(a) * (0.3 + R() * 2) * s,
          grav: 13, drag: 0.9, life: 1.4 + R() * 0.7, s0: (1.4 + R()) * s, s1: (3.2 + R() * 1.6) * s, c0: 0xffffff, c1: 0xe4eef6, a0: 0.9, a1: 0 });
      }
      for (let i = 0; i < Math.round(18 * s + 6); i++) {   // the crown
        const a = R() * 6.283, v = (6 + R() * 6) * sq;
        this.emit('smoke', { x: pos.x, y: wy + 0.2, z: pos.z, vx: Math.cos(a) * v, vy: (4 + R() * 5) * sq, vz: Math.sin(a) * v, grav: 22, drag: 0.6, life: 0.8 + R() * 0.4, s0: 0.35 * s + 0.2, s1: 0.25, c0: 0xf2f8ff, a0: 0.92, a1: 0.3 });
      }
      for (let i = 0; i < Math.round(5 * s + 2); i++) this.emit('smoke', { delay: 0.3 + R() * 0.4, x: pos.x + rn(3 * s), y: wy + 1 + R() * 4 * s, z: pos.z + rn(3 * s), vx: rn(1.5), vy: 1 + R(), vz: rn(1.5),
        life: 2.4 + R(), s0: 2.5 * s, s1: 7 * s, c0: 0xf0f6fc, c1: 0xd8e4ee, a0: 0.42, drag: 1 });
      this.ring(_fv.set(pos.x, wy + 0.05, pos.z), null, 0.5, 9 * s, 0.8, 0x30506a);
      this.ring(_fv.set(pos.x, wy + 0.05, pos.z), null, 0.3, 5 * s, 1.3, 0x405a70);
    } else if (surf === 'snow' || surf === 'soft') {
      const snow = surf === 'snow', c = snow ? 0xf4f8ff : (o.col ?? 0xb09a7c), c2 = snow ? 0xdde8f4 : (o.col ?? 0xb09a7c);
      _c1.set(c).multiplyScalar(snow ? 0.92 : 0.5); const dark = _c1.getHex();
      for (let i = 0; i < Math.round(12 * s + 5); i++) {   // the plume
        const a = R() * 6.283, v = (2 + R() * 5) * sq;
        this.emit('smoke', { delay: R() * 0.08, x: pos.x + rn(1.5 * s), y: pos.y + 0.4, z: pos.z + rn(1.5 * s), vx: Math.cos(a) * v, vy: (4 + R() * 7) * sq, vz: Math.sin(a) * v,
          life: 1.8 + R() * 1.2, s0: 2.2 * s, s1: (6 + R() * 2.5) * s, c0: c, c1: c2, a0: snow ? 0.85 : 0.66, drag: 1.7 });
      }
      for (let i = 0; i < Math.round(14 * s + 4); i++) {   // clods / clumps
        const a = R() * 6.283, v = (4 + R() * 8) * sq;
        this.emit('smoke', { x: pos.x, y: pos.y + 0.5, z: pos.z, vx: Math.cos(a) * v, vy: (7 + R() * 9) * sq, vz: Math.sin(a) * v, grav: 24, drag: 0.3, life: 0.9 + R() * 0.5, s0: 0.22 + R() * 0.25 * s, s1: 0.15, c0: dark, a0: 0.95, a1: 0.7 });
      }
    } else if (surf === 'lava') {
      for (let i = 0; i < Math.round(20 * s + 8); i++) {
        const a = R() * 6.283, v = (3 + R() * 7) * sq;
        this.emit('add', { x: pos.x, y: pos.y + 0.3, z: pos.z, vx: Math.cos(a) * v, vy: (8 + R() * 10) * sq, vz: Math.sin(a) * v, grav: 20, drag: 0.4, life: 0.9 + R() * 0.6, s0: 0.5 + R() * 0.4, s1: 0.2, c0: 0xffc860, c1: 0xff2a04, a0: 0.95 });
      }
      this.ring(_fv.set(pos.x, pos.y + 0.1, pos.z), null, 0.5, 7 * s, 0.6, 0x6a2008);
    } else if (surf === 'ice') {
      this.shards(pos, { kind: 'ice', n: Math.round(3 + 3 * s), r: 2.2 * s, h: 1.8 + 1.4 * s, lean: 0.5 });
      for (let i = 0; i < 6; i++) this.emit('smoke', { x: pos.x + rn(3 * s), y: pos.y + 0.4, z: pos.z + rn(3 * s), vx: rn(4), vy: 1 + R(), vz: rn(4), life: 1.3, s0: 1.4 * s, s1: 4 * s, c0: 0xe4f4ff, c1: 0xc8dcec, a0: 0.45, drag: 2 });
    }
  }
  // scorched ground under a flamethrower / acid stream (rate-limited so a stream lays a strip, not a pile)
  scorch(pos, r = 1.2, color = 0xff6a20) {
    if (this._scP.distanceToSquared(pos) < 1.1 * 1.1 && this.time - this._scT < 0.3) return;
    this._scP.copy(pos); this._scT = this.time;
    this.crack(_fv.set(pos.x, pos.y, pos.z), r * (0.85 + Math.random() * 0.3), color, 0.8, this.burns);
  }
  // expanding screen-space distortion ring (drawn by the atmosphere pass): R = final radius (m), s = push (m), w = band width (fraction of radius)
  shock(pos, R, o = {}) {
    if (this.q < 0.5) return;
    if (this.shocks.length >= 8) this.shocks.shift();
    this.shocks.push({ x: pos.x, y: pos.y, z: pos.z, R, t: 0, life: o.life ?? 0.45, s: o.s ?? 0.3, w: o.w ?? 0.2 });
  }
  // ---------------- screen kicks: radial blur from the centre, chromatic aberration, a sideways colour split
  kickBlur(k) { this.pfx.mb = Math.min(1, Math.max(this.pfx.mb, k)); }
  kickAb(k) { this.pfx.ab = Math.min(1.2, Math.max(this.pfx.ab, k)); }
  kickSplit(k) { if (k > this.pfx.sp) { const a = Math.random() * 6.283; this.pfx.sx = Math.cos(a); this.pfx.sy = Math.sin(a) * 0.4; } this.pfx.sp = Math.min(1, Math.max(this.pfx.sp, k)); }

  // per frame while something winds up an attack: motes drawn in from a shrinking shell and a core that swells with k (0..1)
  charge(pos, r, color = 0xff6040, k = 0.5) {
    const R = r * (2.6 - 1.3 * k), n = 1 + (Math.random() < 0.4 + 0.5 * k ? 1 : 0) + (k > 0.6 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u), x = q * Math.cos(a), y = u, z = q * Math.sin(a), L = 0.26 + Math.random() * 0.08;
      this.emit('add', { x: pos.x + x * R, y: pos.y + y * R, z: pos.z + z * R, vx: -x * R / L, vy: -y * R / L, vz: -z * R / L, life: L, s0: 0.22 + 0.2 * Math.sqrt(r), s1: 0.4 + 0.35 * k, c0: color, c1: 0xffffff, a0: 0.6, a1: 1 });
    }
    this.emit('add', { x: pos.x, y: pos.y, z: pos.z, life: 0.07, s0: r * (0.6 + 1.6 * k * k), s1: r * (0.5 + 1.4 * k * k), c0: color, c1: color, a0: 0.45 + 0.55 * k, a1: 0.2 });
    this.emit('add', { x: pos.x, y: pos.y, z: pos.z, life: 0.07, s0: r * (0.2 + 0.6 * k), c0: 0xffffff, a0: 0.3 + 0.6 * k, a1: 0.1 });
    if (k > 0.82 && Math.random() < 0.25) this.emit('add', { x: pos.x, y: pos.y, z: pos.z, life: 0.05, s0: r * 0.5, c0: 0xffffff, a0: 0.8 });
  }

  // something badly hurt: smoke, sparks, short arcs, and fire once sev passes 0.6 (sev 0..1, r = body size)
  damaged(pos, sev, r = 1.5, dt = 1 / 60) {
    const j = () => (Math.random() - 0.5) * r;
    if (Math.random() < dt * (2.5 + sev * 8)) this.emit('smoke', { x: pos.x + j() * 0.6, y: pos.y + r * 0.35, z: pos.z + j() * 0.6, vx: j() * 0.8, vy: 2.2 + sev * 2.4, vz: j() * 0.8,
      life: 1.3 + sev * 1.1, s0: r * 0.45, s1: r * (1.5 + sev * 1.2), c0: sev > 0.6 ? 0x26221f : 0x55514c, c1: 0x6e6a66, a0: 0.42 + 0.3 * sev, a1: 0, drag: 0.5, grav: -0.6 });
    if (Math.random() < dt * (1 + sev * 3.5)) this.sparks(_t4a.set(pos.x + j(), pos.y + j() * 0.6, pos.z + j()), null, 2 + Math.round(sev * 4), 0xffd8a0, 8, 1, 0.32, 0.15);
    if (sev > 0.6 && Math.random() < dt * 16) this.emit('add', { x: pos.x + j() * 0.5, y: pos.y + r * 0.2, z: pos.z + j() * 0.5, vx: j() * 0.5, vy: 3 + Math.random() * 2, vz: j() * 0.5,
      life: 0.5, s0: r * 0.5, s1: r * 0.1, c0: 0xffb04a, c1: 0xff3a10, a0: 0.85 });
    if (sev > 0.3 && Math.random() < dt * 0.9) this.lightning(_t4a.set(pos.x + j(), pos.y + j() * 0.6, pos.z + j()), _t4b.set(pos.x + j(), pos.y + j() * 0.6, pos.z + j()), 0xa8dcff, 0.06, 0.07, 0.4);
  }

  // a mech dying: inner pops and sparks for half a second, then it blows apart. o.still(): false cancels (revived)
  mechDeath(root, c, o = {}) {
    const p = c.clone(), still = o.still || (() => true), col = o.color ?? 0xff8040;
    this.sparks(p, null, 26, 0xffe0a0, 16, 1, 0.5, 0.22); this.flash(p, 0xffa060, 60, 30, 0.25); this.explosion(_t4a.copy(p).add(_t4b.set(0.8, 0.6, 0)), 0.7, col);
    this.later(0.2, () => { if (!still()) return; this.explosion(_t4a.copy(p).add(_t4b.set(-0.9, 1.2, 0.5)), 0.8, col); this.sparks(p, null, 14, 0xffe0a0, 12, 1, 0.4, 0.2); });
    this.later(0.36, () => { if (!still()) return; this.lightning(_t4a.copy(p).add(_t4b.set(-1.4, 1.5, 0)), _t4c.copy(p).add(_t4b.set(1.2, -0.8, 0.6)), 0xa8dcff, 0.12, 0.1, 0.8); });
    this.later(0.55, () => {
      if (!still()) return;
      root.visible = true; this.breakup(root, { n: 26, power: 1.35, chain: 3, gy: o.gy ?? 0, color: col }); root.visible = false;
      this.explosion(p, 2.6, col); this.shock(p, 34, { life: 0.5, s: 0.38 }); this.slam(_t4a.set(p.x, o.gy ?? 0, p.z), { r: 7 });
      this.flash(p, 0xffc080, 160, 70, 0.6); this.kickAb(0.8); this.trauma = Math.min(1, (this.trauma || 0) + 0.8);
    });
  }

  // arrival. style: beam (ground units: a column from the sky, scan ring, hologram resolving), warp (flyers: a burst ring
  // and inbound streaks), dig (up through the ground), boss (a heavy beam drop with a shockwave)
  spawnIn(root, c, style = 'beam', color = 0xff5a3a, gy = 0) {
    if (!root || !c) return;
    root.updateMatrixWorld(true);
    const big = style === 'boss';
    if (style === 'dig') {
      this.dust(_t4a.set(c.x, gy, c.z), 10, 3, 9); this.debris(_t4a, 8, 0.9, 12, 0); this.crack(_t4a, 3.5, 0xff8a40, 0.5); return;
    }
    if (style === 'warp') {
      this.ring(c, null, 0.2, 9, 0.45, color); this.flash(c, color, 50, 30, 0.3);
      for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, e = (Math.random() - 0.5) * 1.4; _t4a.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); this.streak(_t4b.copy(c).addScaledVector(_t4a, 14 + Math.random() * 8), _t4c.copy(c).addScaledVector(_t4a, 1.5), 0.12, color, 0.18); }
      this.ghost(root, { color, life: 0.6, a: 1 }); this.shock(c, 10, { life: 0.3, s: 0.15 });
      return;
    }
    const top = _t4a.set(c.x, c.y + 70, c.z), bot = _t4b.set(c.x, gy + 0.1, c.z);
    this.streak(top, bot, big ? 4.5 : 2.2, color, big ? 0.5 : 0.32); this.streak(top, bot, big ? 1.4 : 0.6, 0xffffff, big ? 0.4 : 0.25);
    this.ring(bot, null, 0.5, big ? 26 : 7, big ? 0.8 : 0.5, color); this.dust(bot, big ? 16 : 6, big ? 4 : 2.5, big ? 16 : 9);
    this.flash(_t4c.set(c.x, gy + 3, c.z), color, big ? 220 : 60, big ? 80 : 30, big ? 0.6 : 0.3);
    this.ghost(root, { color, life: big ? 1 : 0.65, a: 1 });
    if (big) { this.shock(bot, 40, { life: 0.6, s: 0.4 }); this.slam(bot, { r: 8 }); this.trauma = Math.min(1, (this.trauma || 0) + 0.7); }
  }
  // leaving: hologram lifts off in a column of light
  warpOut(root, c, color = 0x6fa8ff) {
    if (root) { root.updateMatrixWorld(true); this.ghost(root, { color, life: 0.5, a: 1 }); }
    this.streak(c, _t4a.set(c.x, c.y + 60, c.z), 1.6, color, 0.3); this.ring(c, null, 0.6, 6, 0.45, color); this.flash(c, color, 40, 30, 0.3);
  }

  // per-frame contact with the world for a mech: damage smoke, water wakes, thruster downwash, rain on the armour
  mechTick(m, dt) {
    if (!m.alive || !m.root.visible) return;
    const p = m.pos, sc = m.scale || 1, T = m.n && m.n.M_Torso;
    const f = m.hp / m.maxHp;
    if (T && f < 0.4) { _t4c.setFromMatrixPosition(T.matrixWorld); this.damaged(_t4c, (0.4 - f) / 0.4, 1.5 * sc, dt); }
    if (f < 0.35) this.flicker(m.root, (0.35 - f) / 0.35); else if (m.root.userData.flk) this.flicker(m.root, 0);
    if (m._mx) { m.root.updateWorldMatrix(true, false); m._mx.uScM.value.copy(m.root.matrixWorld).invert(); }
    if (m.slots) for (let i = 0; i < 2; i++) {   // barrel heat: rises with every shot (recoil kicks), glows, then steams as it cools
      const side = i ? 'R' : 'L', sl = m.slots[side]; if (!sl || !sl.muzzles || !sl.muzzles.length) continue;
      const rc = sl.recoil || 0, last = sl._rc0 ?? rc; sl._rc0 = rc;
      if (rc > last + 0.001) { sl.heatV = Math.min(1, (sl.heatV || 0) + 0.035 + (rc - last) * 0.25); sl.heatT = 0; }
      else { sl.heatT = (sl.heatT || 0) + dt; sl.heatV = Math.max(0, (sl.heatV || 0) - dt * (sl.heatT > 0.5 ? 0.16 : 0.05)); }
      const hv = sl.heatV || 0;
      if (hv > 0.08 && !m._mx) this.mx(m);
      const U = m._mx; if (!U) continue;
      const mz = sl.muzzles[0]; mz.getWorldPosition(_t4a);
      const base = sl.models && sl.models[0]; if (base) { base.getWorldPosition(_t4b); U.uHa.value[i].copy(_t4a).sub(_t4b); const L = U.uHa.value[i].length(); if (L > 0.05) U.uHa.value[i].divideScalar(L); }
      U.uHt.value[i].set(_t4a.x, _t4a.y, _t4a.z, hv > 0.3 ? (hv - 0.3) / 0.7 : 0);
      if (hv > 0.35 && sl.heatT > 0.3 && Math.random() < dt * 14 * hv) {
        const a = U.uHa.value[i], k = Math.random() * 1.6;
        this.emit('smoke', { x: _t4a.x - a.x * k, y: _t4a.y - a.y * k + 0.15, z: _t4a.z - a.z * k, vx: (Math.random() - 0.5) * 0.4, vy: 1.4 + Math.random(), vz: (Math.random() - 0.5) * 0.4,
          life: 0.9 + Math.random() * 0.5, s0: 0.35, s1: 1.4, c0: 0xdadfe2, c1: 0xc0c6ca, a0: 0.28 * hv, drag: 1.2 });
      }
    }
    const E = this.env; if (!E) return;
    const gy = E.ground(p.x, p.z, p.y + 1), W = E.water, wy = W && W.on ? W.y : -1e9, sp = Math.hypot(m.vel.x, m.vel.z);
    if (wy > gy - 0.2 && p.y < wy + 5 * sc) {   // in or just above the water: ripples, a bow spray, mist
      m._wkT = (m._wkT ?? 0) - dt;
      if (m._wkT <= 0 && (sp > 1.5 || m.hoverLv > 0.2)) { m._wkT = sp > 8 ? 0.11 : 0.25; this.ring(_t4a.set(p.x, wy + 0.04, p.z), null, 0.8 * sc, (3 + sp * 0.18) * sc, 0.9, 0x30506a); }
      m._fmT = (m._fmT ?? 0) - dt;
      if (m._fmT <= 0 && sp > 2 && p.y < wy + 2.5 * sc) {   // a V of foam spreading behind
        m._fmT = 0.16; const ux = m.vel.x / sp, uz = m.vel.z / sp;
        for (const sd of [-1, 1]) this.foamAt(p.x - ux * 1.4 * sc + uz * sd * 1.1 * sc, wy, p.z - uz * 1.4 * sc - ux * sd * 1.1 * sc, 0.6 * sc, (1.8 + sp * 0.1) * sc, 1.8 + Math.random() * 0.8, false, 0.45);
      }
      if (sp > 3 && p.y < wy + 1.5 && Math.random() < dt * (10 + sp * 1.5)) {
        const ux = m.vel.x / sp, uz = m.vel.z / sp, sd = Math.random() < 0.5 ? -1 : 1;
        this.emit('add', { x: p.x + ux * 1.2 * sc, y: wy + 0.1, z: p.z + uz * 1.2 * sc, vx: ux * sp * 0.4 - uz * sd * 3, vy: 2.5 + sp * 0.15, vz: uz * sp * 0.4 + ux * sd * 3,
          life: 0.6, s0: 0.5, s1: 0.2, c0: 0xe4eef4, c1: 0xb8cad6, a0: 0.75, grav: 14, drag: 0.6 });
      }
    }
    const thr = Math.max(m.hoverLv, m.thrustLv * 0.6), h = p.y - Math.max(gy, wy), H = 9 * sc;
    if (h < H) {   // thruster wash and the mech's own bulk push plants aside
      const kw = !m.grounded && thr > 0.2 ? thr * (1 - Math.max(0, h) / H) * 1.5 : 0, kb = sp > 1 && h < 2 ? 0.7 : 0;
      if (kw + kb > 0.05) this.pushAt(p.x, p.z, (kw > kb ? 9 : 3.5) * sc, Math.max(kw, kb), 0.2, m);
    }
    if (!m.grounded && thr > 0.2 && h > 0.2 && h < H && Math.random() < dt * 50 * thr * (1 - h / H)) {   // downwash
      const k = thr * (1 - h / H), a = Math.random() * 6.283, v = 7 + Math.random() * 7, onW = wy >= gy;
      const S = onW ? null : E.surf(_t4a.set(p.x, gy, p.z)), su = onW ? 'water' : S.surf;
      const col = su === 'water' ? 0xe6eef2 : su === 'snow' ? 0xf2f6fa : su === 'ice' ? 0xdff4ff : su === 'soft' || su === 'concrete' ? S.col : 0x8a8a88;
      if (su === 'lava') this.emit('add', { x: p.x, y: gy + 0.3, z: p.z, vx: Math.cos(a) * v, vy: 2 + Math.random() * 3, vz: Math.sin(a) * v, life: 0.5, s0: 0.25, s1: 0.06, c0: 0xffa040, c1: 0xff3010, grav: 6 });
      else this.emit('smoke', { x: p.x + Math.cos(a) * 0.8, y: Math.max(gy, wy) + 0.3, z: p.z + Math.sin(a) * 0.8, vx: Math.cos(a) * v, vy: 0.6 + Math.random(), vz: Math.sin(a) * v,
        life: 0.8 + Math.random() * 0.5, s0: 1.4 * sc, s1: 4.4 * sc, c0: col, c1: col, a0: (su === 'metal' ? 0.24 : 0.55) * Math.min(1, k * 1.8), a1: 0, drag: 2.2 });
    }
    if (this.rain && T && Math.random() < dt * 30) {   // drops bursting on the shoulders and head
      _t4c.setFromMatrixPosition(T.matrixWorld);
      const x = _t4c.x + (Math.random() - 0.5) * 2.6 * sc, y = _t4c.y + (0.6 + Math.random() * 1.4) * sc, z = _t4c.z + (Math.random() - 0.5) * 2.6 * sc;
      for (let i = 0; i < 3; i++) this.emit('add', { x, y, z, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 3, life: 0.22, s0: 0.1, s1: 0.04, c0: 0xd8e6f0, a0: 0.55, grav: 12 });
    }
  }

  // ribbon behind a moving point (thruster nozzle, dash). Call every frame with the same key while it should grow;
  // once the calls stop the tail shrinks away over `life` seconds. o: w (half width m), color, core, life, a (alpha)
  trail(key, p, o = {}) {
    let T = this.trails.find((x) => x.key === key);
    if (!T) { T = this.trails.find((x) => !x.key && !x.pts.length) || this.trails.reduce((a, b) => (a.seen < b.seen ? a : b)); T.key = key; T.pts.length = 0; }
    T.seen = this.time; T.w = o.w ?? 0.4; T.life = o.life ?? 0.3; T.a = o.a ?? 1; T.col.set(o.color ?? 0x8fd0ff); T.core.set(o.core ?? 0xffffff);
    const L = T.pts[T.pts.length - 1];
    if (!L || (p.x - L.x) ** 2 + (p.y - L.y) ** 2 + (p.z - L.z) ** 2 > 0.12) { if (T.pts.length >= TRAIL_N) T.pts.shift(); T.pts.push({ x: p.x, y: p.y, z: p.z, t: this.time }); }
    else { L.x = p.x; L.y = p.y; L.z = p.z; }
  }
  // afterimage of a model where it stands now (its last rendered pose). o: color, life, a
  ghost(root, o = {}) {
    if (!root || (this.q < 0.5 && !o.must)) return;
    const H = this.ghosts.find((g) => !g.m.visible) || this.ghosts.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    const list = this._gl; list.length = 0; let nv = 0, ni = 0, noN = false;
    root.traverseVisible((ob) => {
      if (!ob.isMesh || ob.isInstancedMesh) return;
      const m = ob.material; if (!m || Array.isArray(m) || m.transparent || m.isShaderMaterial) return;
      const P = ob.geometry && ob.geometry.attributes.position; if (!P) return;
      list.push(ob); nv += P.count; ni += ob.geometry.index ? ob.geometry.index.count : P.count;
    });
    if (!nv) return;
    const geo = H.geo;
    if (H.capV < nv) {
      H.capV = Math.ceil(nv * 1.25);
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(H.capV * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(H.capV * 3), 3));
    }
    if (H.capI < ni) { H.capI = Math.ceil(ni * 1.25); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(H.capI), 1)); }
    const PA = geo.attributes.position.array, NA = geo.attributes.normal.array, IA = geo.index.array;
    let v = 0, k = 0;
    for (const ob of list) {
      const g = ob.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index, M = ob.matrixWorld.elements;
      _nm3.getNormalMatrix(ob.matrixWorld); const E = _nm3.elements;
      for (let i = 0; i < P.count; i++) {
        const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), j = (v + i) * 3;
        PA[j] = M[0] * px + M[4] * py + M[8] * pz + M[12]; PA[j + 1] = M[1] * px + M[5] * py + M[9] * pz + M[13]; PA[j + 2] = M[2] * px + M[6] * py + M[10] * pz + M[14];
        if (N) {
          const a = N.getX(i), b = N.getY(i), c = N.getZ(i);
          const nx = E[0] * a + E[3] * b + E[6] * c, ny = E[1] * a + E[4] * b + E[7] * c, nz = E[2] * a + E[5] * b + E[8] * c, l = Math.hypot(nx, ny, nz) || 1;
          NA[j] = nx / l; NA[j + 1] = ny / l; NA[j + 2] = nz / l;
        } else noN = true;
      }
      if (I) for (let i = 0; i < I.count; i++) IA[k++] = I.getX(i) + v; else for (let i = 0; i < P.count; i++) IA[k++] = v + i;
      v += P.count;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.index.needsUpdate = true;
    geo.setDrawRange(0, k);
    if (noN) geo.computeVertexNormals();
    H.m.visible = true; H.t = 0; H.life = o.life ?? 0.32; H.a0 = o.a ?? 0.9;
    H.m.material.uniforms.uC.value.set(o.color ?? 0x8fd0ff);
  }
  updateTrails() {
    for (const T of this.trails) {
      if (!T.pts.length) { if (T.m.visible) T.m.visible = false; continue; }
      while (T.pts.length && this.time - T.pts[0].t > T.life) T.pts.shift();
      if (this.time - T.seen > 0.05 && !T.pts.length) T.key = null;
      const n = T.pts.length;
      if (n < 2) { T.m.visible = false; continue; }
      T.m.visible = true;
      for (let i = n - 1, j = 0; i >= 0; i--, j++) {
        const p = T.pts[i], q = T.pts[Math.max(0, i - 1)], r = T.pts[Math.min(n - 1, i + 1)];
        _bd.set(r.x - q.x, r.y - q.y, r.z - q.z); if (_bd.lengthSq() < 1e-8) _bd.set(0, 0, 1);
        _bp.set(p.x, p.y, p.z); _bv.subVectors(_bc, _bp); _bs.crossVectors(_bd, _bv);
        const age = Math.min(1, (this.time - p.t) / T.life), hw = T.w * (1 - 0.55 * age), sl = _bs.length() || 1; _bs.multiplyScalar(hw / sl);
        const o6 = j * 6, o4 = j * 4;
        T.pos[o6] = p.x - _bs.x; T.pos[o6 + 1] = p.y - _bs.y; T.pos[o6 + 2] = p.z - _bs.z;
        T.pos[o6 + 3] = p.x + _bs.x; T.pos[o6 + 4] = p.y + _bs.y; T.pos[o6 + 5] = p.z + _bs.z;
        T.uv[o4] = age; T.uv[o4 + 2] = age;
      }
      T.geo.attributes.position.needsUpdate = true; T.geo.attributes.uv.needsUpdate = true;
      T.geo.setDrawRange(0, (n - 1) * 6);
      const U = T.m.material.uniforms; U.uC.value.copy(T.col); U.uCore.value.copy(T.core); U.uA.value = T.a;
    }
  }
  updateGhosts(dt) {
    for (const H of this.ghosts) {
      if (!H.m.visible) continue;
      H.t += dt; const k = H.t / H.life;
      if (k >= 1) { H.m.visible = false; continue; }
      const U = H.m.material.uniforms; U.uA.value = H.a0 * (1 - k) * (1 - k); U.uT.value = this.time;
    }
  }

  // ---------------- round 5: budget, weapon signatures, hit reactions, scars, failing lights
  setQuality(k) { this.q = Math.max(0.2, Math.min(1, +k || 1)); }
  gpuLive() { const r = this.gp.recent; let n = 0; for (let i = 0; i < r.length; i += 2) if (r[i] > this.time) n += r[i + 1]; return Math.min(n, this.gp.cap); }
  stats() {
    return { add: this.add.geo.instanceCount, smoke: this.smk.geo.instanceCount, streaks: this.streakMesh.count, debris: this.deb.length, chunks: this.chunks.length,
      ghosts: this.ghosts.filter((g) => g.m.visible).length, shocks: this.shocks.length, gpu: this.gpuLive(), lights: this.lights.filter((l) => l.l.intensity > 0).length, q: this.q };
  }
  // what a weapon leaves on what it hits, on top of the surface reaction. sig: kin (ricochets off walls, a metal ping
  // on armour) | en (a molten spot that glows and cools, drips) | ice (frost crystals that cling) | acid (bubbling,
  // fuming, dripping) | elec (arcs that keep crawling over the spot). n = surface normal, v = shot velocity, ent = hit a body
  hitSig(sig, pos, n, o = {}) {
    const R = Math.random, rn = (a) => (R() - 0.5) * a, ent = !!o.ent, col = o.col ?? 0xffd27a;
    const x = pos.x + n.x * 0.06, y = pos.y + n.y * 0.06, z = pos.z + n.z * 0.06;
    if (sig === 'kin') {
      if (!ent && o.v && R() < 0.4) {   // ricochet: a tracer skips off at a glancing angle
        const vl = o.v.length() || 1, vx = o.v.x / vl, vy = o.v.y / vl, vz = o.v.z / vl, dn = vx * n.x + vy * n.y + vz * n.z;
        _t4a.set(vx - 2 * dn * n.x + rn(0.5), vy - 2 * dn * n.y + rn(0.4) + 0.15, vz - 2 * dn * n.z + rn(0.5)).normalize();
        this.streak(_t4b.set(x, y, z), _t4c.set(x + _t4a.x * 3.4, y + _t4a.y * 3.4, z + _t4a.z * 3.4), 0.09, 0xffe2a8, 0.07);
        this.emit('add', { x, y, z, vx: _t4a.x * 34, vy: _t4a.y * 34, vz: _t4a.z * 34, life: 0.14, s0: 0.22, s1: 0.08, c0: 0xfff0c8, c1: 0xff8030, drag: 1 });
      }
      if (ent) { this.sparks(pos, n, 3, 0xfff4d0, 22, 0.45, 0.16, 0.13); this.emit('add', { x, y, z, life: 0.04, s0: 0.9, c0: 0xffffff, a0: 0.8 }); }
    } else if (sig === 'en') {
      this.emit('add', { x, y, z, life: ent ? 0.5 : 1.5, s0: 1.05, s1: 0.35, c0: 0xffe8b0, c1: 0x7a1404, a0: 1, a1: 0, keep: true });   // molten spot cooling
      this.emit('add', { x, y, z, life: 0.12, s0: 2.2, s1: 0.8, c0: col, c1: col, a0: 0.9 });
      if (!ent && n.y > 0.6 && R() < 0.5) this.scorch(pos, 0.38, 0xff5a18);   // a glowing pit that cools on the floor
      if (R() < 0.55) this.emit('add', { x, y, z, vx: n.x * 1.5 + rn(1), vy: n.y * 1.5 + 0.5, vz: n.z * 1.5 + rn(1), grav: 15, drag: 0.4, life: 0.55 + R() * 0.3, s0: 0.14, s1: 0.06, c0: 0xffc060, c1: 0xff3a08 });
      if (!ent && R() < 0.5) this.emit('smoke', { x, y, z, vx: n.x * 0.6, vy: 0.9, vz: n.z * 0.6, life: 0.9, s0: 0.3, s1: 1.2, c0: 0x4e4844, c1: 0x6e6862, a0: 0.3, drag: 1.4 });
    } else if (sig === 'ice') {
      for (let i = 0; i < 5; i++) this.emit('add', { x: x + rn(0.6), y: y + rn(0.6), z: z + rn(0.6), life: 0.9 + R() * 0.6, s0: 0.34 + R() * 0.16, s1: 0.08, c0: 0xf4fdff, c1: 0x8fd8ff, a0: 1, a1: 0 });
      this.emit('add', { x, y, z, life: 0.1, s0: 1.6, s1: 0.6, c0: 0xc8f2ff, a0: 0.8 });
      this.emit('smoke', { x, y, z, vx: n.x * 0.8, vy: 0.3, vz: n.z * 0.8, life: 1.1, s0: 0.7, s1: 2.2, c0: 0xf2fbff, a0: 0.55, drag: 2 });
      if (!ent && n.y > 0.7 && R() < 0.6) this.shards(_t4a.set(pos.x, pos.y, pos.z), { kind: 'ice', n: 3, r: 0.45, h: 0.85, lean: 0.7, life: 2.6 });
    } else if (sig === 'acid') {
      for (let i = 0; i < 5; i++) this.emit('add', { delay: i * 0.14, x: x + rn(0.7), y: y + rn(0.3), z: z + rn(0.7), vy: 0.6, life: 0.32, s0: 0.2, s1: 0.5, c0: 0xd8ff70, c1: 0x5a9a10, a0: 1, a1: 0 });   // bubbles popping
      this.emit('smoke', { delay: 0.05, x, y, z, vx: n.x * 0.5, vy: 1.2, vz: n.z * 0.5, life: 1.6, s0: 0.6, s1: 2.4, c0: 0xa8e050, c1: 0x7a8a50, a0: 0.5, drag: 1.2 });
      if (!ent && n.y > 0.6 && R() < 0.5) this.scorch(pos, 0.42, 0x7aff30);
      if (R() < 0.6) this.emit('add', { x, y, z, vx: rn(0.6), vy: -0.4, vz: rn(0.6), grav: 9, life: 0.7, s0: 0.12, s1: 0.06, c0: 0xb0ff40, c1: 0x407010 });
    } else if (sig === 'elec') {
      const p = pos.clone();
      for (let k = 0; k < 4; k++) this.later(0.03 + k * 0.09 + R() * 0.05, () => this.arcAt(p, 0.7 + R() * 0.5, 0xb8e4ff));
      this.emit('add', { x, y, z, life: 0.1, s0: 1.8, c0: 0xc8ecff, a0: 0.9 });
    }
  }
  // a short crawling spark (no flash light), r = reach
  arcAt(p, r, color = 0x9fd8ff) {
    const j = () => (Math.random() - 0.5) * 2 * r;
    const pts = boltPath(_t4a.set(p.x + j(), p.y + j(), p.z + j()), _t4b.set(p.x + j(), p.y + j(), p.z + j()), r * 0.4, 2);
    for (let i = 1; i < pts.length; i++) { this.streak(pts[i - 1], pts[i], 0.08, color, 0.07); this.streak(pts[i - 1], pts[i], 0.26, 0x3a5aa8, 0.07); }
  }
  // how a gun fires, on top of fx.muzzle. kind: gat (a long flame tongue, vents, a stream of casings) | shot (a cone of
  // short flames, a thick smoke puff) | rifle (casings, a wisp) | en (a soft ring, no smoke) | rail (ring, distortion,
  // vented heat) | missile (backblast). o: right (unit vector to eject casings to), col, k (size)
  muzzleSig(kind, pos, dir, o = {}) {
    const R = Math.random, rn = (a) => (R() - 0.5) * a, k = o.k ?? 1, col = o.col ?? 0xffc060;
    if (kind === 'gat') {
      const L = 1.4 + R() * 1.2;
      this.streak(pos, _t4a.copy(pos).addScaledVector(dir, L), 0.55 * k, col, 0);
      this.streak(pos, _t4a.copy(pos).addScaledVector(dir, L * 0.55), 0.18 * k, 0xfff4d8, 0);
      if (R() < 0.5) this.casing(pos, dir, o.right, 0.7);
      if (R() < 0.12) this.emit('smoke', { x: pos.x, y: pos.y, z: pos.z, vx: dir.x * 2, vy: 0.8, vz: dir.z * 2, life: 0.8, s0: 0.4, s1: 1.6, c0: 0x8a8680, a0: 0.22, drag: 2 });
    } else if (kind === 'shot') {
      for (let i = 0; i < 6; i++) {
        _t4a.set(dir.x + rn(0.5), dir.y + rn(0.35), dir.z + rn(0.5)).normalize();
        this.streak(pos, _t4b.copy(pos).addScaledVector(_t4a, 1 + R() * 1.1), 0.3 * k, col, 0);
      }
      for (let i = 0; i < 3; i++) this.emit('smoke', { x: pos.x + dir.x * (0.6 + i * 0.6), y: pos.y + dir.y * (0.6 + i * 0.6), z: pos.z + dir.z * (0.6 + i * 0.6), vx: dir.x * (5 - i) + rn(1.5), vy: 0.6 + rn(1), vz: dir.z * (5 - i) + rn(1.5),
        life: 0.9 + R() * 0.5, s0: 0.7, s1: 2.6, c0: 0xa09a90, c1: 0x8a8680, a0: 0.38, drag: 3 });
      this.casing(pos, dir, o.right, 1.25, 0x9a2a1a);
    } else if (kind === 'rifle') {
      this.casing(pos, dir, o.right, 0.85);
      if (R() < 0.3) this.emit('smoke', { x: pos.x, y: pos.y, z: pos.z, vx: dir.x * 2.5, vy: 0.5, vz: dir.z * 2.5, life: 0.6, s0: 0.25, s1: 1.1, c0: 0x9a958c, a0: 0.22, drag: 2.5 });
    } else if (kind === 'en') {
      this.ring(_t4a.copy(pos).addScaledVector(dir, 0.6), dir, 0.15, 1.1 * k, 0.14, col);
      this.emit('add', { x: pos.x, y: pos.y, z: pos.z, life: 0.09, s0: 1.5 * k, s1: 0.6, c0: 0xffffff, c1: col, a0: 0.75 });
    } else if (kind === 'rail') {
      this.shock(_t4a.copy(pos).addScaledVector(dir, 1.2), 5 + 5 * k, { life: 0.25, s: 0.1 + 0.1 * k, w: 0.3 });
      for (let i = 0; i < 4; i++) this.emit('smoke', { x: pos.x, y: pos.y, z: pos.z, vx: rn(5) - dir.x * 2, vy: 1.5 + R() * 2, vz: rn(5) - dir.z * 2, life: 0.9, s0: 0.4, s1: 1.8, c0: 0xd8d0ec, a0: 0.3, drag: 2.5 });
    } else if (kind === 'missile') {
      for (let i = 0; i < 3; i++) this.emit('smoke', { x: pos.x - dir.x * 0.6, y: pos.y - dir.y * 0.6, z: pos.z - dir.z * 0.6, vx: -dir.x * (6 + R() * 4) + rn(2), vy: -dir.y * 3 + rn(1.5), vz: -dir.z * (6 + R() * 4) + rn(2),
        life: 0.8 + R() * 0.4, s0: 0.6, s1: 2.4, c0: 0xd0ccc4, c1: 0xa8a49c, a0: 0.4, drag: 2.6 });
      this.emit('add', { x: pos.x - dir.x * 0.5, y: pos.y - dir.y * 0.5, z: pos.z - dir.z * 0.5, life: 0.07, s0: 1.4, c0: 0xffd8a0, a0: 0.8 });
    }
  }
  // a spent case flicked out of the breech: brass (or a red shotgun hull), lit, bounces. Uses at most 40% of the debris pool.
  casing(pos, dir, right, s = 1, color = 0xc8a040) {
    if (this.deb.length > this.debCap * 0.4 || this.q < 0.5) return;
    let rx = right ? right.x : -dir.z, rz = right ? right.z : dir.x; const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
    const v = 3 + Math.random() * 2.5;
    _c0.set(color);
    this.deb.push({ x: pos.x - dir.x * 0.8 + rx * 0.4, y: pos.y + 0.25, z: pos.z - dir.z * 0.8 + rz * 0.4, vx: rx * v + (Math.random() - 0.5), vy: 3 + Math.random() * 2.5, vz: rz * v + (Math.random() - 0.5),
      rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: (Math.random() - 0.5) * 30, wy: (Math.random() - 0.5) * 30, wz: (Math.random() - 0.5) * 30,
      s: 0.13 * s, t: 0, life: 1.4 + Math.random() * 0.6, hot: false, rest: false, r: _c0.r * 0.9, g: _c0.g * 0.9, b: _c0.b * 0.9 });
  }
  // armour flakes knocked off by a heavy hit: small lit chips in the target's own colour, a spark or two. dir = away from the shot
  chips(pos, dir, n, color = 0x8a8f96) {
    if (this.q < 1) n = Math.max(1, Math.round(n * this.q));
    _c0.set(color);
    for (let i = 0; i < n; i++) {
      let d = this.deb.length < this.debCap ? null : this.deb.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
      if (!d) { d = {}; this.deb.push(d); }
      const v = 6 + Math.random() * 7;
      d.x = pos.x; d.y = pos.y; d.z = pos.z;
      d.vx = dir.x * v + (Math.random() - 0.5) * 6; d.vy = Math.abs(dir.y) * v + 2 + Math.random() * 4; d.vz = dir.z * v + (Math.random() - 0.5) * 6;
      d.rx = Math.random() * 6; d.ry = Math.random() * 6; d.rz = Math.random() * 6; d.wx = (Math.random() - 0.5) * 22; d.wy = (Math.random() - 0.5) * 22; d.wz = (Math.random() - 0.5) * 22;
      d.s = 0.16 + Math.random() * 0.2; d.t = 0; d.life = 2 + Math.random(); d.hot = false; d.rest = false;
      const g = 0.75 + Math.random() * 0.35; d.r = _c0.r * g; d.g = _c0.g * g; d.b = _c0.b * g;
    }
    this.sparks(pos, dir, 2, 0xfff0c0, 16, 0.6, 0.2, 0.15);
  }
  // soot splash on a wall (n = face normal) and a crater in the ground. Both last the whole sortie (clearMarks resets them).
  scar(pos, n, r) { this.mark(this.scars, pos, n, r * 2, r * 2, 0, _c1.setRGB(1, 1, 1), 900, null, 0.9); }
  crater(pos, r) {
    this.dentAt(pos, 0, r * 2.2, r * 2.2, 1);
    const L = this.lightRefs, d = L && L.dir;
    const yaw = d ? Math.atan2(d.x, d.z) + 2.4 : Math.random() * 6.283;   // the lit rim and wall face the sun
    this.mark(this.scars, pos, _up0, r * 2, r * 2, 1, _c1.setRGB(1, 1, 1), 900, yaw, 1);
  }
  // a dying ground unit that does not just pop: the model itself sinks to its knees (mode 'kneel') or tips over
  // (mode 'topple') toward (dx, dz) for T s, smoking and sparking, then done() runs (the final blast / breakup) and the
  // model leaves the scene. The unit's own logic has already stopped; obj is only animated here.
  wreck(obj, o = {}) {
    if (!obj || !obj.parent) { o.done && o.done(); return; }
    let dx = o.dx ?? 1, dz = o.dz ?? 0; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    obj.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(obj), h = Math.max(1, bx.max.y - bx.min.y);
    this.wrecks.push({ obj, mode: o.mode || 'topple', t: 0, T: o.T ?? 0.9, hold: o.hold ?? 0.35, dx, dz, h, y0: obj.position.y, q0: obj.quaternion.clone(), done: o.done, sm: 0, side: Math.random() < 0.5 ? -1 : 1 });
  }
  updateWrecks(dt) {
    const W = this.wrecks;
    for (let i = W.length - 1; i >= 0; i--) {
      const w = W[i], o = w.obj; w.t += dt;
      if (!o.parent) { W.splice(i, 1); continue; }   // swept away by a world reset
      const k = Math.min(1, w.t / w.T);
      let ang, roll = 0, sink = 0;
      if (w.mode === 'kneel') {   // legs give: a fast drop with a little rebound, the hull pitching forward and listing to one side
        const e = 1 - Math.pow(1 - k, 3), bounce = k > 0.55 ? Math.sin((k - 0.55) / 0.45 * Math.PI) * 0.08 : 0;
        sink = (e - bounce) * w.h * 0.3; ang = e * 0.42; roll = e * 0.18 * w.side;
      } else { ang = k * k * 1.45; if (k >= 1) ang = 1.45 - Math.sin(Math.min(1, (w.t - w.T) / 0.25) * Math.PI) * 0.06; }   // tips slowly, then slams down with a small bounce
      _wq.setFromAxisAngle(_wa.set(w.dz, 0, -w.dx), ang); _wq2.setFromAxisAngle(_wa.set(w.dx, 0, w.dz), roll);
      o.quaternion.copy(w.q0).premultiply(_wq2).premultiply(_wq); o.position.y = w.y0 - sink;
      if (!w.landed && k >= 1) {   // impact: dust and a shower of sparks where it hit
        w.landed = true; const px = o.position.x + w.dx * w.h * (w.mode === 'kneel' ? 0.25 : 0.6), pz = o.position.z + w.dz * w.h * (w.mode === 'kneel' ? 0.25 : 0.6);
        this.dust({ x: px, y: w.y0, z: pz }, 6, 2.2 + w.h * 0.3, 3); this.trauma = Math.min(1, this.trauma + 0.12);
        this.sparks({ x: px, y: w.y0 + 0.4, z: pz }, null, 10, 0xffb050, 9, 0.5, 0.25, 0.16);
      }
      w.sm -= dt;
      if (w.sm <= 0) {   // smoke pouring out of the hull, with a pop of fire now and then
        w.sm = 0.07; _wv.set(o.position.x + w.dx * w.h * 0.3 * k, w.y0 + w.h * (0.75 - 0.35 * k), o.position.z + w.dz * w.h * 0.3 * k);
        this.smoke(_wv, 1, 1.4 + w.h * 0.15, 1.6, 0x2c2a28, 2.5, 0.6);
        if (Math.random() < 0.35) this.emit('add', { x: _wv.x + (Math.random() - 0.5), y: _wv.y, z: _wv.z + (Math.random() - 0.5), life: 0.25, s0: 1.2, s1: 0.4, c0: 0xff9040, c1: 0x601000 });
        if (Math.random() < 0.25) this.sparks(_wv, null, 4, 0xffc060, 7, 0.4, 0.2, 0.12);
      }
      if (w.t >= w.T + w.hold) { W.splice(i, 1); try { w.done && w.done(); } finally { o.parent && o.parent.remove(o); } }
    }
  }
  clearMarks() {
    this.pushes.length = 0; this.splats.length = 0; this.wxT = 0; this._mxN = 0;
    for (const f of this.foam.F) f.t = f.life; this.foam.im.count = 0;
    DENT.data.fill(0); DENT.tex.needsUpdate = true; DENT.dirty = false; DENT.uDB.value.w = 0;
    for (const M of [this.holes, this.prints, this.scars, this.tracks]) { M.n = 0; M.mesh.count = 0; }
    this.decalN = 0; this.decals.count = this.embers.count = 0;
  }
  // failing lights on a badly hurt mech: its glow materials (cloned once per model) stutter and drop out. sev 0..1, 0 restores
  flicker(root, sev) {
    if (!root) return;
    let F = root.userData.flk;
    if (!F) {
      if (sev <= 0) return;
      F = root.userData.flk = { list: [], t: -1, k: 1 };
      const own = new Map();
      root.traverse((ob) => {
        const m = ob.material; if (!ob.isMesh || !m || Array.isArray(m) || !m.userData.glow || !m.emissive) return;
        let c = own.get(m);
        if (!c) { c = m.clone(); own.set(m, c); F.list.push({ m: c, e: m.emissiveIntensity, col: m.color ? m.color.clone() : null }); }
        ob.material = c;
      });
    }
    if (!F.list.length) return;
    if (this.time - F.t > 0.055) {
      F.t = this.time; const r = Math.random();
      F.k = sev <= 0 ? 1 : r < 0.1 + 0.4 * sev ? 0.04 + Math.random() * 0.18 : r < 0.45 ? 0.55 + Math.random() * 0.3 : 1;
    }
    for (const L of F.list) { L.m.emissiveIntensity = L.e * F.k; if (L.col) L.m.color.copy(L.col).multiplyScalar(0.35 + 0.65 * F.k); }
  }

  // run fn after t seconds of effect time (secondary explosions in a breakup)
  later(t, fn) { this.timers.push({ t, fn }); }

  // continuous beam from a to b, called every frame while it fires. key = any object identifying the beam
  // (weapon state + muzzle index); a beam not refreshed for 0.05 s fades out. o: w (core width m), color (glow),
  // core (centre colour), pulse (0..1 travelling bands), wobble (m, a drifting tractor-style wave), burn (true when
  // b lies on the floor: leaves a cooling scorch trail), burnColor, flare (muzzle / hit-point glow size, default on)
  beam(key, a, b, o = {}) {
    let B = this.beams.find((x) => x.key === key);
    if (!B) B = this.beams.find((x) => !x.on) || this.beams.reduce((x, y) => (x.seen < y.seen ? x : y));
    if (B.key !== key) { B.key = key; B.a0 = 0; B.lastBurn.set(1e9, 0, 0); B.seed = Math.random() * 40; }
    B.on = true; B.seen = this.time; B.a.copy(a); B.b.copy(b);
    B.w = o.w ?? 0.5; B.col.set(o.color ?? 0xff60e0); B.core.set(o.core ?? 0xfff0ff); B.pulse = o.pulse ?? 0.5; B.wobble = o.wobble ?? 0;
    B.m.visible = true;
    if (o.flare !== false && Math.random() < 0.7) {
      const fs = B.w * (o.flare || 1);
      this.emit('add', { x: a.x, y: a.y, z: a.z, life: 0.05, s0: fs * 2.4, c0: B.core.getHex(), c1: B.col.getHex(), a0: 0.8 });
      this.emit('add', { x: b.x, y: b.y, z: b.z, life: 0.07, s0: fs * 3.6, c0: B.core.getHex(), c1: B.col.getHex(), a0: 0.85 });
    }
    if (o.burn) {
      if (B.lastBurn.distanceTo(b) > Math.max(0.4, B.w * 0.8) || this.time - B.burnT > 0.35) {
        B.lastBurn.copy(b); B.burnT = this.time;
        this.crack(_fv.set(b.x, b.y, b.z), Math.max(0.7, B.w * 1.6) * (0.85 + Math.random() * 0.3), o.burnColor ?? 0xff7a30, 1, this.burns);
        if (Math.random() < 0.5) this.emit('smoke', { x: b.x, y: b.y + 0.2, z: b.z, vy: 1.6 + Math.random(), vx: (Math.random() - 0.5), vz: (Math.random() - 0.5), life: 0.9 + Math.random() * 0.6, s0: 0.5, s1: 1.8, c0: 0x3a3634, a0: 0.4 });
      }
    }
    return B;
  }

  // hex ripple on a shield surface: pos = hit point, normal = outward surface normal, r = ripple radius (m)
  shieldHit(pos, normal, r = 2.4, color = 0x60d8ff, life = 0.5) {
    const H = this.hexes.find((h) => !h.m.visible) || this.hexes.reduce((x, y) => (x.t / x.life > y.t / y.life ? x : y));
    H.m.visible = true; H.t = 0; H.life = life;
    H.m.position.set(pos.x + normal.x * 0.05, pos.y + normal.y * 0.05, pos.z + normal.z * 0.05);
    H.m.lookAt(_fv.set(pos.x + normal.x, pos.y + normal.y, pos.z + normal.z));
    H.m.scale.setScalar(r * 2);
    const U = H.m.material.uniforms; U.uC.value.set(color); U.uK.value = 0; U.uR.value = r; U.uSeed.value = Math.random() * 10;
  }
  // a shield shattering into glowing hex panels. shape: sphere (default), hemi: true (dome), or an arc of a
  // cylinder in front: { dir, arc (half angle, rad), h (half height) }
  shieldBreak(c, R, color = 0x60d8ff, o = {}) {
    const S = this.hexShards, n = o.n ?? Math.round(Math.min(90, 18 + R * 4));
    _c0.set(color);
    for (let i = 0; i < n; i++) {
      let nx, ny, nz;
      if (o.dir) {
        const yaw = Math.atan2(o.dir.x, o.dir.z) + (Math.random() * 2 - 1) * (o.arc ?? 1);
        nx = Math.sin(yaw); nz = Math.cos(yaw); ny = 0;
      } else {
        const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u);
        nx = q * Math.cos(a); nz = q * Math.sin(a); ny = o.hemi ? Math.abs(u) : u;
      }
      const yo = o.dir ? (Math.random() * 2 - 1) * (o.h ?? 1.8) : 0;
      const sp = (4 + Math.random() * 9) * (o.speed ?? 1);
      const sh = {
        x: c.x + nx * R, y: c.y + ny * R + yo, z: c.z + nz * R,
        vx: nx * sp + (Math.random() - 0.5) * 3, vy: ny * sp + 2 + Math.random() * 5, vz: nz * sp + (Math.random() - 0.5) * 3,
        rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: (Math.random() - 0.5) * 14, wy: (Math.random() - 0.5) * 14, wz: (Math.random() - 0.5) * 14,
        s: (o.size ?? 0.55) * (0.6 + Math.random() * 0.8) * Math.max(0.6, Math.min(1.8, R / 6)), t: -Math.random() * 0.08, life: 0.7 + Math.random() * 0.6,
        r: _c0.r, g: _c0.g, b: _c0.b,
      };
      if (S.live.length < S.cap) S.live.push(sh); else S.live[(S.n++) % S.cap] = sh;
    }
    this.flash(c, color, 30 + R * 3, 18 + R * 2.4, 0.35);
    this.ring(o.dir ? c : _fv.set(c.x, c.y + (o.hemi ? 0.3 : 0), c.z), o.dir ? o.dir : null, R * 0.6, R * 1.6, 0.45, color);
    this.sparks(c, null, 30, _c0.getHex(), 20, 1.2, 0.5, 0.3);
  }

  // a mech / big enemy flying apart: every mesh under root (largest first, at most o.n) becomes a tumbling,
  // charred chunk that bounces, smokes and sinks away; o.chain secondary blasts go off among the parts.
  // o: n (max chunks, 20), power (speed scale, 1), gy (ground height, 0), chain (count, 3), color (blast colour),
  // life (s, 5.5). Geometry is shared with the kit (nothing to dispose); materials are cloned and darkened.
  breakup(root, o = {}) {
    if (!root) return;
    root.updateMatrixWorld(true);
    const parts = [];
    root.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !m.visible || !m.geometry) return;
      const mt = m.material; if (!mt || Array.isArray(mt) || mt.blending === THREE.AdditiveBlending || mt.transparent) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      m.matrixWorld.decompose(_bp, _bq, _bs);
      const rad = m.geometry.boundingSphere.radius * Math.max(_bs.x, _bs.y, _bs.z);
      if (!(rad > 0.08) || !isFinite(rad)) return;
      parts.push({ m, rad, p: _bp.clone(), q: _bq.clone(), s: _bs.clone() });
    });
    if (!parts.length) return;
    parts.sort((x, y) => y.rad - x.rad);
    const N = Math.min(parts.length, Math.max(3, Math.round((o.n ?? 20) * (0.45 + 0.55 * this.q)))), pw = o.power ?? 1, gy = o.gy ?? 0;
    const cx = parts.reduce((a, p) => a + p.p.x, 0) / parts.length, cy = parts.reduce((a, p) => a + p.p.y, 0) / parts.length, cz = parts.reduce((a, p) => a + p.p.z, 0) / parts.length;
    const mats = new Map();
    for (let i = 0; i < N; i++) {
      const P = parts[i];
      let mt = mats.get(P.m.material);
      if (!mt) {   // one charred copy per source material
        mt = P.m.material.clone(); if (mt.color) mt.color.multiplyScalar(0.55);
        if (mt.emissive) { mt.emissive.setRGB(0.6, 0.15, 0.02); mt.emissiveIntensity = 1; }
        mats.set(P.m.material, mt);
      }
      const mesh = new THREE.Mesh(P.m.geometry, mt);
      mesh.position.copy(P.p); mesh.quaternion.copy(P.q); mesh.scale.copy(P.s); mesh.castShadow = true;
      this.scene.add(mesh);
      let dx = P.p.x - cx, dy = P.p.y - cy, dz = P.p.z - cz; const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      const sp = (7 + Math.random() * 10) * pw / Math.max(0.6, Math.sqrt(P.rad));
      this.chunks.push({
        mesh, mats, rad: P.rad, vx: dx * sp + (Math.random() - 0.5) * 4 * pw, vy: Math.max(0, dy) * sp * 0.6 + (3 + Math.random() * 6) * pw, vz: dz * sp + (Math.random() - 0.5) * 4 * pw,
        wx: (Math.random() - 0.5) * 9, wy: (Math.random() - 0.5) * 9, wz: (Math.random() - 0.5) * 9, t: 0, life: (o.life ?? 5.5) * (0.8 + Math.random() * 0.4),
        gy, rest: false, smokeT: Math.random() * 0.1, hot: i < 4 || Math.random() < 0.4,
      });
    }
    // the materials go away with the last chunk that uses them
    const owners = this.chunks.slice(-N); for (const ch of owners) ch.group = owners;
    while (this.chunks.length > 110) this.dropChunk(0);
    const chain = o.chain ?? 3, col = o.color ?? 0xff8a3a;
    for (let k = 0; k < chain; k++) {
      const ch = owners[Math.floor(Math.random() * owners.length)];
      this.later(0.12 + k * 0.16 + Math.random() * 0.12, () => { if (ch.mesh.parent) this.explosion(ch.mesh.position.clone(), 0.7 + Math.random() * 0.6 * pw, col); });
    }
    this.debris(_fv.set(cx, cy, cz), Math.round(8 * pw), 0.8, 16 * pw, 0.6);
  }
  dropChunk(i) {
    const ch = this.chunks[i]; this.chunks.splice(i, 1);
    if (ch.mesh.parent) ch.mesh.parent.remove(ch.mesh);
    ch.dead = true;
    if (ch.group.every((x) => x.dead)) for (const m of ch.mats.values()) m.dispose();
  }

  updateParts(S, dt) {
    const { iP, iC, iR } = S;
    let n = 0;
    for (let i = 0; i < S.cap; i++) {
      const p = S.P[i];
      if (!p.alive) continue;
      p.t += dt;
      if (p.t < p.delay) continue;
      const tl = p.t - p.delay;
      if (tl >= p.life) { p.alive = false; continue; }
      const k = tl / p.life, d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vy = p.vy * d - p.grav * dt; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05 && p.grav > 0) { p.y = 0.05; p.vy *= -0.3; }
      p.rot += p.spin * dt;
      const o4 = n * 4;
      iP[o4] = p.x; iP[o4 + 1] = p.y; iP[o4 + 2] = p.z; iP[o4 + 3] = p.s0 + (p.s1 - p.s0) * k;
      iC[o4] = p.r0 + (p.r1 - p.r0) * k; iC[o4 + 1] = p.g0 + (p.g1 - p.g0) * k; iC[o4 + 2] = p.b0 + (p.b1 - p.b0) * k;
      iC[o4 + 3] = p.a0 + (p.a1 - p.a0) * k;
      iR[n * 2] = p.rot; iR[n * 2 + 1] = p.seed;
      n++;
    }
    S.geo.instanceCount = n;
    const A = S.geo.attributes;
    for (const a of [A.iP, A.iC, A.iR]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }

  updateDebris(dt) {
    let n = 0;
    const M = this.debMesh;
    for (let i = this.deb.length - 1; i >= 0; i--) {
      const d = this.deb[i];
      d.t += dt;
      if (d.t >= d.life) { this.deb[i] = this.deb[this.deb.length - 1]; this.deb.pop(); continue; }
      if (!d.rest) {
        d.vy -= 24 * dt;
        const k = Math.exp(-0.25 * dt); d.vx *= k; d.vz *= k;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        d.rx += d.wx * dt; d.ry += d.wy * dt; d.rz += d.wz * dt;
        const floor = (d.fl || 0) + d.s * 0.28;
        if (d.y < floor) {
          d.y = floor;
          if (Math.abs(d.vy) < 2.5) { d.rest = true; d.vx = d.vz = 0; }
          else { d.vy = -d.vy * 0.32; d.vx *= 0.55; d.vz *= 0.55; d.wx *= 0.5; d.wy *= 0.5; d.wz *= 0.5; if (d.s > 0.5) this.emit('smoke', { x: d.x, y: 0.3, z: d.z, vy: 0.6, life: 0.7, s0: d.s * 1.2, s1: d.s * 3, c0: 0xa8a49c, a0: 0.35, drag: 2 }); }
        }
        if (d.hot && d.t < 1.1 && Math.random() < dt * 50) {
          const h = 1 - d.t / 1.1;
          this.emit('add', { x: d.x, y: d.y, z: d.z, life: 0.18, s0: (0.5 * d.s + 0.25) * (0.5 + h), s1: 0.1, c0: 0xffa850, c1: 0xb02808, a0: 0.8 });
          this.emit('smoke', { x: d.x + (Math.random() - 0.5) * 0.3, y: d.y, z: d.z + (Math.random() - 0.5) * 0.3, vy: 0.5, life: 0.8 + Math.random() * 0.6, s0: 0.3 + d.s * 0.4, s1: 1.6 + d.s * 2.2, c0: 0x5a5650, c1: 0x9a968e, a0: 0.28 * (0.4 + h), drag: 1.6 });
        }
      }
      const shrink = Math.min(1, (d.life - d.t) / 0.6);
      _e.set(d.rx, d.ry, d.rz); this._dq.setFromEuler(_e);
      this._m.compose(this._v.set(d.x, d.y, d.z), this._dq, this._s.setScalar(d.s * shrink));
      M.setMatrixAt(n, this._m);
      const heat = d.hot ? Math.max(0, 1 - d.t / 1.4) : 0;
      M.setColorAt(n, _c0.setRGB(d.r + heat * 1.4, d.g + heat * 0.35, d.b));
      n++;
    }
    M.count = n;
    if (n) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; }
  }

  update(dt, camera) {
    this.time += dt;
    if (camera) this.camPos.setFromMatrixPosition(camera.matrixWorld);
    this.updateR7(dt, camera);
    if (this.pudList && this.rain && camera) {   // rain ripples on the puddles near the camera
      const L = this.pudList;
      for (let k = 0; k < 2; k++) {
        const p = L[(Math.random() * L.length) | 0];
        if ((p[0] - camera.position.x) ** 2 + (p[2] - camera.position.z) ** 2 > 70 * 70) continue;
        const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * p[3] * 0.65;
        this.ring({ x: p[0] + Math.cos(a) * d, y: p[1] + 0.05, z: p[2] + Math.sin(a) * d * 0.75 }, null, 0.05, 0.45 + Math.random() * 0.3, 0.5, 0x6a7e92);
      }
    }
    { const L = this.lightRefs;   // how dark the scene is: ground light counts for little at noon and a lot at night
      if (L && L.sun && L.hemi) this.glowK = Math.max(0.3, Math.min(1.25, 1.35 - L.sun.intensity * 0.3 - L.hemi.intensity * 0.5));
      const M = this.glowIM, gl = this.glows, P = this.glowPulses; let n = 0;
      const put = (x, y, z, r, color, k) => { this._m.compose(this._v.set(x, y, z), _qI, this._s.set(r * 2, 1, r * 2)); M.setMatrixAt(n, this._m); M.setColorAt(n, _c0.set(color).multiplyScalar(Math.min(1.2, k) * this.glowK * 0.3)); n++; };
      for (let i = 0; i < gl.length && n < 128; i += 6) put(gl[i], gl[i + 1], gl[i + 2], gl[i + 3], gl[i + 4], gl[i + 5]);
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) { P.splice(i, 1); continue; } if (n < 128) put(p.x, p.y, p.z, p.r, p.color, p.k * (1 - p.t / p.life)); }
      M.count = n; if (n) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; }
      gl.length = 0; }
    { const G = this.gp; G.mat.uniforms.uT.value = this.time;
      if (G.hi >= 0) {
        for (const k in G.A) { const a = G.A[k]; a.clearUpdateRanges(); if (!G.wrap) a.addUpdateRange(G.lo * 4, (G.hi - G.lo + 1) * 4); a.needsUpdate = true; }
        G.lo = Infinity; G.hi = -1; G.wrap = false;
      } }
    // camera basis + scene lighting for the particle shaders
    if (camera) {
      const e = camera.matrixWorld.elements;
      _bk.set(e[8], e[9], e[10]);   // camera +z = towards the viewer
      const K = 600 * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 1150;
      const fog = this.scene.fog;
      for (const S of [this.add, this.smk]) {
        const u = S.pts.material.uniforms;
        u.uRight.value.set(e[0], e[1], e[2]); u.uUp.value.set(e[4], e[5], e[6]); u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
        u.uK.value = K; u.uT.value = this.time;
        if (fog) { u.uFogN.value = fog.near; u.uFogF.value = fog.far; u.uFogC.value.copy(fog.color); const gu = this.gp.mat.uniforms; gu.uFogN.value = fog.near; gu.uFogF.value = fog.far; }
      }
      const L = this.lightRefs, u = this.smk.pts.material.uniforms;
      if (L) {
        const sd = L.dir;
        u.uL.value.set(sd.dot(u.uRight.value), sd.dot(u.uUp.value), sd.dot(_bk));
        // normalised so the day preset (sun 2.2, hemi 0.6) reproduces the old unlit colours on average
        u.uSunC.value.copy(L.sun.color).multiplyScalar(0.62 * L.sun.intensity / 2.2);
        u.uAmb.value.copy(L.hemi.color).lerp(L.hemi.groundColor, 0.35).multiplyScalar(0.62 * L.hemi.intensity / 0.6);
      }
    }
    this.updateParts(this.add, dt);
    this.updateParts(this.smk, dt);
    this.updateDebris(dt); this.updateWrecks(dt);
    // streaks
    let n = 0;
    const draw = (s, fadeK) => {
      if (n >= this.streakCap) return;
      const ax = s.ax, ay = s.ay, az = s.az;
      const dx = s.bx - ax, dy = s.by - ay, dz = s.bz - az, len = Math.hypot(dx, dy, dz);
      if (len < 1e-4) return;
      this._v.set(dx / len, dy / len, dz / len);
      this._q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this._v);
      // roll the cross so one quad faces the camera
      this._m.compose(new THREE.Vector3(ax, ay, az), this._q, this._s.set(s.w, s.w, len));
      this.streakMesh.setMatrixAt(n, this._m);
      _c0.copy(s.c).multiplyScalar(fadeK * 3.2);
      this.streakMesh.setColorAt(n, _c0);
      n++;
    };
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i]; s.t += dt;
      if (s.t >= s.life) { this.streaks.splice(i, 1); continue; }
      draw(s, s.fade ? 1 - s.t / s.life : 1);
    }
    for (const s of this.frameStreaks) draw(s, 1);
    this.frameStreaks.length = 0;
    this.streakMesh.count = n;
    this.streakMesh.instanceMatrix.needsUpdate = true;
    if (this.streakMesh.instanceColor) this.streakMesh.instanceColor.needsUpdate = true;
    // rings
    for (const R of this.rings) {
      if (!R.m.visible) continue;
      R.t += dt; const k = R.t / R.life;
      if (k >= 1) { R.m.visible = false; continue; }
      const r = R.r0 + (R.r1 - R.r0) * (1 - (1 - k) * (1 - k));
      R.m.scale.set(r * 2, r * 2, 1);
      R.m.material.opacity = 1 - k;
    }
    if (this.warns) for (const W of this.warns) {
      if (!W.g.visible) continue;
      W.t += dt; const k = W.t / W.life;
      if (k >= 1) { W.g.visible = false; continue; }
      const U = W.u; U.uK.value = k; U.uT.value = W.t; U.uEnd.value = Math.max(0, Math.min(1, 1 - (W.life - W.t) / 0.3)); U.uA.value = Math.min(1, W.t / 0.08);
    }
    // screen blur / aberration / split decay
    const F = this.pfx; F.mb = Math.max(0, F.mb - dt * 3.2); F.ab = Math.max(0, F.ab - dt * 2.2); F.sp = Math.max(0, F.sp - dt * 6);
    // decals fade back to white over 25 s; embers cool over the first 4 s
    let any = false, hot = false;
    for (let i = 0; i < this.decals.count; i++) {
      this.decalAge[i] += dt;
      const k = Math.min(1, Math.max(0, (this.decalAge[i] - 15) / 10));
      this.decals.setColorAt(i, _c0.setScalar(k)); any = true;
      const h = Math.max(0, 1 - this.decalAge[i] / 4);
      this.embers.setColorAt(i, _c0.setRGB(h, 0, 0)); if (h > 0) hot = true;
    }
    // multiply blending: colour 0 = full scorch, 1 = invisible.  (texture already white at the rim)
    if (any) this.decals.instanceColor.needsUpdate = true;
    this.embers.visible = hot;
    if (hot) { this.embers.instanceColor.needsUpdate = true; this.embers.material.uniforms.uT.value = this.time; }
    for (let i = this.heat.length - 1; i >= 0; i--) { const h = this.heat[i]; h.t += dt; if (h.t >= h.life) this.heat.splice(i, 1); }
    const fog = this.scene.fog;
    for (const M of [this.holes, this.prints, this.scars, this.tracks]) {
      if (!M.mesh.count) continue;
      const F = M.aF.array;
      for (let i = 0; i < M.mesh.count; i++) { const a = (M.age[i] += dt); F[i] = M.str[i] * Math.min(1, a * 10) * (1 - Math.min(1, Math.max(0, (a - M.life[i]) / 6))); }
      M.aF.needsUpdate = true;
      const u = M.mesh.material.uniforms; if (fog) { u.uFogN.value = fog.near; u.uFogF.value = fog.far; }
      const Lr = this.lightRefs; if (Lr) u.uLum.value = Math.min(1.15, Math.max(0.12, 0.35 * Lr.hemi.intensity / 0.6 + 0.65 * Lr.sun.intensity / 2.2));
    }
    for (const L of this.lights) {
      if (L.l.intensity <= 0) continue;
      L.t += dt; const k = L.t / L.life;
      L.l.intensity = k >= 1 ? 0 : L.i0 * (1 - k) * (1 - k);
    }
    this.updateRibbons(dt); this.updateCracks(dt); this.updateCracks(dt, this.burns); for (const k in this.shardPools) this.updateShards(this.shardPools[k], dt);
    this.updateBeams(dt, camera); this.updateHex(dt); this.updateChunks(dt);
    this.updateTrails(); this.updateGhosts(dt);
    for (let i = this.shocks.length - 1; i >= 0; i--) { const S = this.shocks[i]; S.t += dt; if (S.t >= S.life) this.shocks.splice(i, 1); }
    for (let i = this.timers.length - 1; i >= 0; i--) { const T = this.timers[i]; T.t -= dt; if (T.t <= 0) { this.timers.splice(i, 1); T.fn(); } }
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
  }

  updateR7(dt, camera) {
    this.wxT += dt;   // rain soaks in within ~20 s, dust in ~1 min, snow settles over two
    WEAR_K.value.set(Math.min(1, 0.2 + this.wxT / 22), Math.min(1, 0.12 + this.wxT / 120), Math.min(1, 0.2 + this.wxT / 75));
    if (DENT.dirty && this.time - this._dentT > 0.15) { DENT.tex.needsUpdate = true; DENT.dirty = false; this._dentT = this.time; }
    { const W = FOLI.uWind.value; W.w = this.time; const P = this.pushes, A = FOLI.uPush.value;   // foliage
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) P.splice(i, 1); }
      const ord = P.slice().sort((a, b) => b.k * b.R - a.k * a.R);
      for (let i = 0; i < 6; i++) { const p = ord[i]; if (!p) { A[i].w = 0; continue; } const f = 1 - p.t / p.life; A[i].set(p.x, p.z, p.R * (0.7 + 0.3 * Math.min(1, p.t * 4)), p.k * f * (p.key ? 1 : Math.min(1, p.t * 8))); } }
    { const F = this.foam, I = F.im; let n = 0; F.mat.uniforms.uT.value = this.time;   // foam
      const L = this.lightRefs; if (L && L.sun) F.mat.uniforms.uB.value = Math.min(1.1, 0.2 + L.sun.intensity * 0.22 + L.hemi.intensity * 0.5);
      for (const f of F.F) {
        if (f.t >= f.life) continue; f.t += dt; const k = f.t / f.life, r = f.r0 + (f.r1 - f.r0) * (1 - Math.pow(1 - k, 2.2));
        this._m.compose(this._v.set(f.x, f.y, f.z), this._q.setFromAxisAngle(_up0, f.yaw + k * 0.3), this._s.set(r * 2, 1, r * 2));
        I.setMatrixAt(n, this._m); I.instanceColor.setXYZ(n, (1 - k) * (1 - k) * Math.min(1, f.t * 6) * f.a, f.seed, f.ring); n++;
      }
      I.count = n; if (n) { I.instanceMatrix.needsUpdate = true; I.instanceColor.needsUpdate = true; } }
    { const S = this.vlSrc, C = [];   // virtual lights from projectiles and beams
      for (let i = 0; i < S.length; i += 6) C.push({ x: S[i], y: S[i + 1], z: S[i + 2], R: S[i + 3], c: S[i + 4], k: S[i + 5] });
      for (const B of this.beams) if (B.on && this.time - B.seen < 0.06) {
        C.push({ x: B.b.x, y: B.b.y, z: B.b.z, R: 7 + B.w * 6, c: B.col.getHex(), k: 1.2 });
        C.push({ x: (B.a.x + B.b.x) / 2, y: (B.a.y + B.b.y) / 2, z: (B.a.z + B.b.z) / 2, R: 5 + B.w * 5, c: B.col.getHex(), k: 0.7 });
      }
      S.length = 0;
      const cp = this.camPos; for (const c of C) c.sc = c.k * c.R / (1 + Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z) / 35);
      C.sort((a, b) => b.sc - a.sc);
      const VL = VLIGHT, n = Math.min(this.vlN, C.length), gk = 0.55 + 0.75 * this.glowK;
      for (let i = 0; i < n; i++) {
        const c = C[i]; _t4a.set(c.x, c.y, c.z); if (camera) _t4a.applyMatrix4(camera.matrixWorldInverse);
        VL.uVL.value[i].set(_t4a.x, _t4a.y, _t4a.z, c.R); _c0.set(c.c); VL.uVC.value[i].set(_c0.r, _c0.g, _c0.b).multiplyScalar(Math.min(1.6, c.k) * gk * 1.5);
      }
      VL.uVN.value = n;
      const su = this.smk.pts.material.uniforms; let m = 0;   // smoke: real flash lights first, then the strongest virtual ones
      for (const L of this.lights) if (L.l.intensity > 2 && m < 8) { su.uSP.value[m].set(L.l.position.x, L.l.position.y, L.l.position.z, Math.max(6, L.l.distance * 0.8)); _c0.copy(L.l.color); su.uSC.value[m].set(_c0.r, _c0.g, _c0.b).multiplyScalar(Math.min(2.2, L.l.intensity / 40)); m++; }
      for (let i = 0; i < C.length && m < 8; i++) { const c = C[i]; su.uSP.value[m].set(c.x, c.y, c.z, c.R * 0.8); _c0.set(c.c); su.uSC.value[m].set(_c0.r, _c0.g, _c0.b).multiplyScalar(Math.min(1.4, c.k) * 0.8); m++; }
      su.uSN.value = m; }
    if (this.splats.length) for (let i = this.splats.length - 1; i >= 0; i--) { const s = this.splats[i]; s.t += dt; if (s.t >= s.life) this.splats.splice(i, 1); }
    this.pfx.rain = this.rain; this.pfx.pud = this.pudList; this.pfx.splats = this.splats;
  }
  updateBeams(dt, camera) {
    if (camera) _bc.setFromMatrixPosition(camera.matrixWorld);   // also used by updateTrails
    for (const B of this.beams) {
      if (!B.on) continue;
      const stale = this.time - B.seen > 0.05;
      B.a0 = stale ? B.a0 - dt / 0.08 : Math.min(1, B.a0 + dt / 0.04);
      if (B.a0 <= 0) { B.on = false; B.m.visible = false; B.key = null; continue; }
      const P = B.pos, N = BEAM_SEG, L = B.a.distanceTo(B.b);
      _bd.subVectors(B.b, B.a); if (!(L > 0.01)) { B.m.visible = false; continue; }
      _bd.multiplyScalar(1 / L);
      // a side axis for the wobble: perpendicular to the beam, roughly horizontal
      _bw.set(-_bd.z, 0, _bd.x); if (_bw.lengthSq() < 1e-4) _bw.set(1, 0, 0); _bw.normalize();
      const hw = B.w * 2.2;   // the quad is wider than the core so the glow has room
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        _bp.copy(B.a).addScaledVector(_bd, L * u);
        if (B.wobble) { const e = Math.sin(Math.PI * u); _bp.addScaledVector(_bw, Math.sin(u * L * 0.45 - this.time * 9 + B.seed) * B.wobble * e); _bp.y += Math.cos(u * L * 0.38 - this.time * 7.3 + B.seed) * B.wobble * 0.7 * e; }
        _bv.subVectors(_bc, _bp); _bs.crossVectors(_bd, _bv); const sl = _bs.length() || 1; _bs.multiplyScalar(hw / sl);
        const k = i * 6;
        P[k] = _bp.x - _bs.x; P[k + 1] = _bp.y - _bs.y; P[k + 2] = _bp.z - _bs.z;
        P[k + 3] = _bp.x + _bs.x; P[k + 4] = _bp.y + _bs.y; P[k + 5] = _bp.z + _bs.z;
      }
      B.geo.attributes.position.needsUpdate = true;   // never frustum-culled, so no bounding sphere
      const U = B.m.material.uniforms;
      U.uC.value.copy(B.col); U.uCore.value.copy(B.core); U.uL.value = L; U.uT.value = this.time; U.uA.value = B.a0; U.uP.value = B.pulse; U.uSeed.value = B.seed;
    }
  }
  updateHex(dt) {
    for (const H of this.hexes) {
      if (!H.m.visible) continue;
      H.t += dt; if (H.t >= H.life) { H.m.visible = false; continue; }
      H.m.material.uniforms.uK.value = H.t / H.life;
    }
    const S = this.hexShards; let n = 0;
    for (let i = S.live.length - 1; i >= 0; i--) {
      const h = S.live[i]; h.t += dt;
      if (h.t >= h.life) { S.live[i] = S.live[S.live.length - 1]; S.live.pop(); continue; }
      if (h.t < 0) continue;
      h.vy -= 9 * dt; const d = Math.exp(-1.6 * dt); h.vx *= d; h.vy *= d; h.vz *= d;
      h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.rx += h.wx * dt; h.ry += h.wy * dt; h.rz += h.wz * dt;
      const k = h.t / h.life, f = (1 - k) * (1 - k);
      _e.set(h.rx, h.ry, h.rz); this._dq.setFromEuler(_e);
      this._m.compose(this._v.set(h.x, h.y, h.z), this._dq, this._s.setScalar(h.s * (1 - k * 0.4)));
      S.mesh.setMatrixAt(n, this._m);
      const fl = 0.75 + 0.5 * Math.sin(h.t * 40 + i);
      S.mesh.setColorAt(n, _c0.setRGB(h.r * f * fl * 2.4, h.g * f * fl * 2.4, h.b * f * fl * 2.4));
      n++;
    }
    S.mesh.count = n;
    if (n) { S.mesh.instanceMatrix.needsUpdate = true; S.mesh.instanceColor.needsUpdate = true; }
  }
  updateChunks(dt) {
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i], m = c.mesh; c.t += dt;
      if (c.t >= c.life) { this.dropChunk(i); continue; }
      const floor = c.gy + c.rad * 0.35;
      if (!c.rest) {
        c.vy -= 24 * dt; const k = Math.exp(-0.3 * dt); c.vx *= k; c.vz *= k;
        m.position.x += c.vx * dt; m.position.y += c.vy * dt; m.position.z += c.vz * dt;
        m.rotation.x += c.wx * dt; m.rotation.y += c.wy * dt; m.rotation.z += c.wz * dt;
        if (m.position.y < floor) {
          m.position.y = floor;
          if (Math.abs(c.vy) < 3) { c.rest = true; }
          else {
            c.vy = -c.vy * 0.3; c.vx *= 0.5; c.vz *= 0.5; c.wx *= 0.45; c.wy *= 0.45; c.wz *= 0.45;
            this.dust({ x: m.position.x, y: c.gy, z: m.position.z }, 2, 1 + c.rad, 4);
          }
        }
      }
      // smoke while it flies and smoulders; fire licks the hot ones for the first second
      c.smokeT -= dt;
      if (c.smokeT <= 0 && c.t < c.life - 1.2) {
        c.smokeT = c.rest ? 0.22 : 0.05;
        const P = m.position, k = 1 - c.t / c.life;
        this.emit('smoke', { x: P.x, y: P.y + 0.2, z: P.z, vx: (Math.random() - 0.5) * 0.6, vy: 1.2 + Math.random() * 1.4, vz: (Math.random() - 0.5) * 0.6, life: 1.2 + Math.random() * 0.8, s0: 0.4 + c.rad * 0.5, s1: 1.4 + c.rad * 1.4, c0: 0x2c2826, a0: 0.5 * k + 0.1 });
        if (c.hot && c.t < 1.2) this.emit('add', { x: P.x, y: P.y, z: P.z, life: 0.2, s0: 0.5 + c.rad * 0.8, s1: 0.15, c0: 0xffa850, c1: 0xb02808, a0: 0.8 });
      }
      // charred glow fades; the last second the chunk sinks into the ground
      const em = Math.pow(Math.max(0, 1 - c.t / 1.3), 2); for (const mt of c.mats.values()) if (mt.emissive) mt.emissiveIntensity = Math.min(mt.emissiveIntensity, em);
      if (c.rest && c.t > c.life - 1.1) m.position.y -= dt * (c.rad * 1.2 + 0.4);
    }
  }

  updateRibbons(dt) {
    for (const Rb of this.ribbons) {
      if (!Rb.m.visible) continue;
      Rb.t += dt; const U = Rb.m.material.uniforms;
      if (Rb.t >= Rb.life) { Rb.m.visible = false; continue; }
      const h = Math.min(1.06, Rb.t / Rb.sweep); U.uH.value = h; U.uT.value = this.time;
      U.uA.value = Rb.t < Rb.sweep ? 1 : Math.pow(1 - (Rb.t - Rb.sweep) / (Rb.life - Rb.sweep), 1.6);
      // shed sparks off the edge as the head passes
      const N = RIB_SEG, P = Rb.pos, upto = Math.min(N, Math.floor(h * N));
      for (; Rb.emitted < upto; Rb.emitted++) {
        const i = Rb.emitted + 1, k = (i * 2 + 1) * 3, k0 = ((i - 1) * 2 + 1) * 3;
        const tx = (P[k] - P[k0]) / dt / N * 0.5, ty = (P[k + 1] - P[k0 + 1]) / dt / N * 0.5, tz = (P[k + 2] - P[k0 + 2]) / dt / N * 0.5;
        if (Math.random() < 0.7) this.emit('add', { x: P[k], y: P[k + 1], z: P[k + 2], vx: tx * 0.25 + (Math.random() - 0.5) * 6, vy: ty * 0.25 + Math.random() * 3, vz: tz * 0.25 + (Math.random() - 0.5) * 6, life: 0.25 + Math.random() * 0.25, s0: 0.28, s1: 0.06, c0: Rb.core.getHex(), c1: Rb.col.getHex(), grav: 14, drag: 3 });
      }
    }
  }
  updateCracks(dt, C = this.cracks) {
    if (!C.mesh.count) return;
    const A = C.aK.array; let hot = false;
    const cool = C.cool || 2.6, f0 = C.f0 || 16, f1 = C.f1 || 8;
    for (let i = 0; i < C.mesh.count; i++) {
      const a = (C.age[i] += dt);
      A[i * 2] = Math.min(1, Math.max(0, (a - f0) / f1));                       // 0 = full mark, 1 = gone
      const h = C.heat[i] * Math.pow(Math.max(0, 1 - a / cool), 1.5); A[i * 2 + 1] = h; if (h > 0) hot = true;
    }
    C.aK.needsUpdate = true; C.glow.visible = hot; C.glow.material.uniforms.uT.value = this.time;
  }
  updateShards(S, dt) {
    let n = 0; const ice = S.kind === 'ice';
    for (let i = S.live.length - 1; i >= 0; i--) {
      const s = S.live[i]; s.t += dt;
      if (s.t < 0) continue;
      if (!s.up) {   // the moment it breaks the surface
        s.up = true;
        if (ice) this.emit('add', { x: s.x, y: s.y + 0.4, z: s.z, vy: 3, life: 0.3, s0: s.sy * 0.6, s1: 0.2, c0: 0xe0f8ff, c1: 0x4090d0, a0: 0.7 });
        else { this.emit('smoke', { x: s.x, y: s.y + 0.3, z: s.z, vx: (Math.random() - 0.5) * 3, vy: 1.5, vz: (Math.random() - 0.5) * 3, life: 0.9, s0: s.sx * 1.6, s1: s.sx * 4, c0: 0x8a8278, c1: 0x9a948a, a0: 0.5, drag: 2.5 });
          if (Math.random() < 0.5) this.sparks(_fv.set(s.x, s.y + 0.3, s.z), { x: 0, y: 1, z: 0 }, 3, 0xffb060, 9, 0.9, 0.3, 0.18); }
      }
      if (s.t >= s.life) {
        S.live.splice(i, 1); S.free.push(s);
        if (ice) {   // crystals burst into glitter and mist
          this.sparks(_fv.set(s.x, s.y + s.sy * 0.5, s.z), { x: 0, y: 0.5, z: 0 }, 6, 0xe8faff, 9, 1.1, 0.45, 0.22);
          this.emit('smoke', { x: s.x, y: s.y + s.sy * 0.4, z: s.z, vy: 0.4, life: 0.8, s0: s.sx * 2, s1: s.sx * 4.5, c0: 0xe4f6ff, c1: 0xd0e8f8, a0: 0.35, drag: 2 });
        }
        continue;
      }
      const g = Math.min(1, s.t / s.rise), grow = 1 + 2.2 * Math.pow(g - 1, 3) + 1.2 * Math.pow(g - 1, 2);   // ease-out-back
      const end = ice ? 0 : Math.max(0, (s.t - (s.life - 0.7)) / 0.7);                // rock sinks back into the ground
      const k = Math.max(0.001, grow * (1 - 0.35 * end));
      this._m.compose(this._v.set(s.x, s.y - s.sy * 0.9 * end * end, s.z), s.q, this._s.set(s.sx * Math.min(1, 0.3 + g), s.sy * k, s.sz * Math.min(1, 0.3 + g)));
      S.mesh.setMatrixAt(n++, this._m);
    }
    S.mesh.count = n; if (n) S.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ helpers for the swept / ground effects
const _fv = new THREE.Vector3(), _fw = new THREE.Vector3(), _qq = new THREE.Quaternion();
// midpoint displacement between a and b, offsets perpendicular to the segment, halving each level
function boltPath(a, b, amp, depth) {
  let pts = [a.clone(), b.clone()];
  for (let d = 0; d < depth; d++) {
    const nx = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], m = p.clone().lerp(q, 0.4 + Math.random() * 0.2);
      _fv.subVectors(q, p).normalize(); _fw.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); _fw.addScaledVector(_fv, -_fw.dot(_fv));
      m.addScaledVector(_fw, amp * 2); nx.push(m, q);
    }
    pts = nx; amp *= 0.55;
  }
  return pts;
}
const RIB_SEG = 32;
const RIB_FS = `uniform vec3 uC, uCore; uniform float uH, uA, uT, uSeed; varying vec2 vUv;
  ${NOISE}
  void main(){
    float u = vUv.x, v = vUv.y, age = uH - u;
    if (age < -0.03) discard;
    float lead = smoothstep(-0.03, 0.01, age);                   // soft leading edge
    float trail = exp(-max(age, 0.0) * 2.4);                     // older parts of the arc fade behind the head
    float n = fbm(vec2(u * 16.0 - uT * 4.0 + uSeed, v * 3.0 + uSeed));
    float edge = pow(v, 6.0), body = smoothstep(0.0, 0.9, v) * (0.45 + 0.9 * n);
    float tail = smoothstep(0.0, 0.1, u);
    float I = lead * trail * tail * uA * (edge * 2.4 + body * 1.35);
    vec3 col = mix(uC, uCore, clamp(edge * 1.4 * trail, 0.0, 1.0));
    gl_FragColor = vec4(col * I * 2.2, 1.0);
  }`;
const _bp = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), _bc = new THREE.Vector3(), _bd = new THREE.Vector3(), _bv = new THREE.Vector3(), _bw = new THREE.Vector3();
const BEAM_SEG = 40;
// beam strip: x along the beam (0..1), y across (0..1). Narrow hot core, a noisy glow sheath, bands that travel
// away from the muzzle, a soft start and end
const BEAM_FS = `uniform vec3 uC, uCore; uniform float uL, uT, uA, uP, uSeed; varying vec2 vUv;
  ${NOISE}
  void main(){
    float x = vUv.x * uL, y = vUv.y * 2.0 - 1.0, ay = abs(y);
    float n = fbm(vec2(x * 0.32 - uT * 7.0 + uSeed, y * 2.2 + uT * 1.7));
    float n2 = fn(vec2(x * 1.4 - uT * 21.0, y * 5.0 + uSeed));
    float sheath = exp(-ay * ay * (4.5 - 2.0 * n)) * (0.35 + 0.75 * n);
    float core = exp(-ay * ay * 40.0) * (0.85 + 0.3 * n2);
    float band = mix(1.0, 0.7 + 0.6 * pow(0.5 + 0.5 * sin(x * 0.55 - uT * 40.0), 2.0), uP);
    float ends = smoothstep(0.0, 0.5, x) * smoothstep(0.0, 0.35, uL - x);
    float I = (core * 1.3 + sheath * band * 0.85) * ends * uA;
    vec3 col = mix(uC * 1.3, uCore, clamp(core * 1.1 - sheath * 0.2, 0.0, 1.0));
    gl_FragColor = vec4(col * I * 1.6, 1.0);
  }`;
function makeBeam(scene) {
  const N = BEAM_SEG, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = [];
  for (let i = 0; i <= N; i++) { uv[i * 4] = i / N; uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / N; uv[i * 4 + 3] = 1; if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() }, uCore: { value: new THREE.Color() }, uL: { value: 1 }, uT: { value: 0 }, uA: { value: 0 }, uP: { value: 0.5 }, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  return { m, geo, pos, key: null, on: false, seen: -1, a0: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), w: 0.5, col: new THREE.Color(), core: new THREE.Color(), pulse: 0.5, wobble: 0, seed: 0, lastBurn: new THREE.Vector3(1e9, 0, 0), burnT: -1 };
}
// shield hit: hex cells light up in a ring that runs out from the impact, with a bright centre flash
const HEX_FS = `uniform vec3 uC; uniform float uK, uR, uSeed; varying vec2 vUv;
  vec4 hexc(vec2 p){ vec2 s = vec2(1.0, 1.7320508); vec4 hc = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
    vec4 h = vec4(p - hc.xy * s, p - (hc.zw + 0.5) * s); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hc.xy) : vec4(h.zw, hc.zw + 0.5); }
  void main(){
    vec2 q = (vUv - 0.5) * 2.0; float d = length(q);
    if (d > 1.0) discard;
    vec4 h = hexc(q * uR / 0.42 + uSeed);
    vec2 a = abs(h.xy); float hd = max(dot(a, normalize(vec2(1.0, 1.7320508))), a.x);
    float edge = smoothstep(0.43, 0.5, hd);
    float front = uK * 1.05, band = exp(-pow((d - front) / 0.16, 2.0));
    float cell = fract(sin(dot(h.zw, vec2(12.9898, 78.233))) * 43758.5453);
    float fill = band * step(0.55, cell) * 0.5;
    float centre = pow(1.0 - uK, 3.0) * exp(-d * d * 10.0);
    float fade = (1.0 - uK) * smoothstep(1.0, 0.75, d);
    float I = (edge * (band * 1.6 + 0.18 * (1.0 - uK)) + fill + centre * 1.4) * fade;
    gl_FragColor = vec4(uC * I * 2.6, 1.0);
  }`;
function makeHexRipple(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() }, uK: { value: 0 }, uR: { value: 2 }, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: HEX_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.visible = false; m.renderOrder = 4; scene.add(m);
  return { m, t: 0, life: 0.5 };
}
// shattered shield panels: flat hexagons with a bright rim
function makeHexShards(scene, cap) {
  const g = new THREE.CircleGeometry(1, 6);
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vC; void main(){ float r = length(vUv - 0.5) * 2.0; float I = 0.28 + smoothstep(0.7, 0.95, r) * 1.2; gl_FragColor = vec4(vC * I, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(g, mat, cap);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh);
  return { mesh, cap, live: [], n: 0 };
}
function makeRibbon(scene) {
  const N = RIB_SEG, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = [];
  for (let i = 0; i <= N; i++) { uv[i * 4] = i / N; uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / N; uv[i * 4 + 3] = 1; if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color() }, uCore: { value: new THREE.Color() }, uH: { value: 0 }, uA: { value: 1 }, uT: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: RIB_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  return { m, geo, pos, t: 0, life: 1, sweep: 0.1, emitted: 0, col: new THREE.Color(), core: new THREE.Color() };
}
// multiply layer (dark cracks, fades out after ~16 s) + additive glow (instanceColor x heat, cools in ~2.6 s)
function makeCracks(scene, cap, tex = crackTex, glowTex = crackGlowTex) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const aK = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); geo.setAttribute('aK', aK);
  const mul = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex } },
    vertexShader: `attribute vec2 aK; varying vec2 vUv; varying float vF;
      void main(){ vUv = uv; vF = aK.x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vF;
      void main(){ gl_FragColor = vec4(mix(texture2D(map, vUv).rgb, vec3(1.0), vF), 1.0); }`,
    blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, premultipliedAlpha: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
  });
  const glw = new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTex }, uT: { value: 0 } },
    vertexShader: `attribute vec2 aK; varying vec2 vUv; varying float vH; varying vec3 vC; varying float vS;
      void main(){ vUv = uv; vH = aK.y; vC = instanceColor; vS = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.53;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uT; varying vec2 vUv; varying float vH; varying vec3 vC; varying float vS;
      ${NOISE}
      void main(){
        float g = texture2D(map, vUv).r;
        float r = length(vUv - 0.5) * 2.0;
        // the glow cools from the rim inwards; noise makes it flicker and break up along the crack
        float cool = smoothstep(vH * 1.25, vH * 1.25 - 0.35, r);
        float n = 0.65 + 0.7 * fn(vUv * 30.0 + vS + uT * 1.5);
        float I = g * cool * vH * n;
        vec3 c = mix(vC, vec3(1.6, 1.5, 1.4), clamp(I * 0.5, 0.0, 0.6));
        gl_FragColor = vec4(c * I * 3.2, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.InstancedMesh(geo, mul, cap), glow = new THREE.InstancedMesh(geo, glw, cap);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  glow.instanceMatrix = mesh.instanceMatrix; glow.instanceColor = mesh.instanceColor;
  for (const m of [mesh, glow]) { m.count = 0; m.frustumCulled = false; }
  mesh.renderOrder = 0; glow.renderOrder = 1; glow.visible = false;
  scene.add(mesh, glow);
  return { mesh, glow, aK, cap, n: 0, age: new Float32Array(cap), heat: new Float32Array(cap) };
}
// lit, shadow-casting shards: rock = flat-shaded chunk, ice = hex crystal with a pointed tip
function makeShards(scene, kind, cap) {
  let geo, mat;
  if (kind === 'ice') {
    geo = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.5, 0.02), new THREE.Vector2(0.46, 0.72), new THREE.Vector2(0, 1)], 6);
    mat = new THREE.MeshStandardMaterial({ color: 0xa8dcff, emissive: 0x2f86c4, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.86, flatShading: true, envMapIntensity: 1.8 });
  } else {
    geo = new THREE.DodecahedronGeometry(0.5, 0).scale(1, 1.1, 0.75).translate(0, 0.4, 0);
    mat = new THREE.MeshStandardMaterial({ color: 0x8a8279, roughness: 0.9, metalness: 0, flatShading: true });
  }
  const mesh = new THREE.InstancedMesh(geo, mat, cap); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  return { kind, mesh, live: [], free: [] };
}

function mergeTwo(a, b) {
  const g = new THREE.BufferGeometry();
  const pa = a.attributes.position.array, pb = b.attributes.position.array;
  const ua = a.attributes.uv.array, ub = b.attributes.uv.array;
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pa, ...pb], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...ua, ...ub], 2));
  const ia = [...a.index.array], off = pa.length / 3;
  g.setIndex([...ia, ...b.index.array].map((v, i) => (i >= ia.length ? v + off : v)));
  return g;
}
