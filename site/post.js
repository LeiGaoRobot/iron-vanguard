// atmosphere: screen-space light shafts (god rays) through cloud gaps, depth-based sun in-scattering (aerial perspective),
// a light colour grade + vignette, and a distant ridge silhouette ring that gives the horizon depth.
// AtmospherePass sits between the RenderPass and bloom, reads the scene colour + depth of the composer's read buffer,
// and works in linear HDR (tone mapping happens later in OutputPass).
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const HZ_N = 12, SK_N = 6;   // heat-haze sources, shockwave rings
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// pass 1 (quarter res): bright sky pixels near the sun become the occluder mask
const MASK_FS = `uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 sunUV; uniform float aspect; varying vec2 vUv;
  void main(){
    float d = texture2D(tDepth, vUv).x; vec3 c = texture2D(tColor, vUv).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec2 dv = (vUv - sunUV) * vec2(aspect, 1.0);
    float fall = exp(-length(dv) * 2.4);
    vec3 m = c * step(0.99999, d) * smoothstep(0.35, 1.6, l) * fall;
    gl_FragColor = vec4(m / (1.0 + dot(m, vec3(0.2126, 0.7152, 0.0722)) * 0.8), 1.0);   // soft-clip: the tiny sun core must not dominate (star spikes)
  }`;
// pass 2 (quarter res): radial blur toward the sun, jittered start to hide banding
const BLUR_FS = `uniform sampler2D tMask; uniform vec2 sunUV; uniform float density; uniform float decay; varying vec2 vUv;
  float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){
    const int N = 40; vec2 dl = (vUv - sunUV) * density / float(N); vec2 uv = vUv - dl * hs(gl_FragCoord.xy);
    vec3 acc = vec3(0.0); float w = 1.0;
    for (int i = 0; i < N; i++) { uv -= dl; acc += texture2D(tMask, clamp(uv, 0.0, 1.0)).rgb * w; w *= decay; }
    gl_FragColor = vec4(acc / float(N), 1.0);
  }`;
// ambient occlusion (half res, depth only): scalable-ambient-obscurance style hemisphere test around the view-space
// position rebuilt from depth; normals come from the depth neighbours (the side with the smaller step, so silhouettes
// stay clean). Grounds mechs, props and building bases. Output: r = AO (1 = open), g = view depth for the blur.
const AO_FS = `uniform sampler2D tDepth; uniform mat4 projInv; uniform vec2 res; uniform float projY; uniform float radius; uniform float aoInt; varying vec2 vUv;
  vec3 vpos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main(){
    float d0 = texture2D(tDepth, vUv).x;
    if (d0 > 0.99999) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }
    vec3 P = vpos(vUv); vec2 px = 1.0 / res;
    vec3 pr = vpos(vUv + vec2(px.x, 0.0)) - P, pl = P - vpos(vUv - vec2(px.x, 0.0));
    vec3 pu = vpos(vUv + vec2(0.0, px.y)) - P, pd = P - vpos(vUv - vec2(0.0, px.y));
    vec3 n = normalize(cross(abs(pr.z) < abs(pl.z) ? pr : pl, abs(pu.z) < abs(pd.z) ? pu : pd));
    float z = -P.z, R = radius * (1.0 + z * 0.012);                     // grow the radius a little with distance so far buildings still read
    float rpx = clamp(R * projY * 0.5 * res.y / z, 3.0, 48.0);
    const int N = 14; float a = 0.0, R2 = R * R, ang = hs(gl_FragCoord.xy) * 6.2832, jit = hs(gl_FragCoord.yx + 7.0);
    for (int i = 0; i < N; i++) {
      float t = (float(i) + jit) / float(N); float th = ang + t * 6.2832 * 3.0 + float(i) * 2.4;
      vec2 o = vec2(cos(th), sin(th)) * rpx * (0.12 + 0.88 * t) * px;
      vec3 v = vpos(vUv + o) - P; float vv = dot(v, v), vn = dot(v, n);
      float f = max(R2 - vv, 0.0); a += f * f * f * max((vn - 0.06 - 0.003 * z) / (0.01 + vv), 0.0);
    }
    float ao = max(0.0, 1.0 - a * aoInt * 5.0 / (R2 * R2 * R2 * float(N)));
    ao = mix(ao, 1.0, smoothstep(140.0, 260.0, z));
    gl_FragColor = vec4(ao, z, 0.0, 1.0);
  }`;
// depth-aware 4x4 blur of the AO (hides the per-pixel rotation noise without bleeding across silhouettes)
const AOBLUR_FS = `uniform sampler2D tAO; uniform vec2 res; varying vec2 vUv;
  void main(){
    vec2 c = texture2D(tAO, vUv).rg; float s = 0.0, w = 0.0;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
      vec2 q = texture2D(tAO, vUv + (vec2(x, y) + 0.5) / res).rg;
      float k = 1.0 / (0.002 + abs(q.y - c.y) / max(c.y, 1.0) * 40.0); s += q.x * k; w += k;
    }
    gl_FragColor = vec4(s / w, c.y, 0.0, 1.0);
  }`;
// pass 3 (full res): heat haze + ambient occlusion + aerial perspective + rays + grade + lens flare / dirt.
// heat haze: up to HZ_N screen-space sources (thruster exhaust, explosions, fires) wobble the pixels behind them with
// rising value noise; the displaced fetch is rejected when it would pull a foreground object into the background.
const COMP_FS = `uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tRays; uniform sampler2D tAO; uniform float aoStr;
  uniform mat4 projInv; uniform mat4 camWorld; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 hiTint; uniform vec3 loTint;
  uniform float aDen; uniform float aStr; uniform float rayStr; uniform float grade; uniform float vig; uniform float desat; uniform float gSat; uniform float gCon; uniform vec3 gGain; uniform vec3 gLift; varying vec2 vUv;
  uniform vec4 hz[${HZ_N}]; uniform float hzZ[${HZ_N}]; uniform int hzN; uniform float aspect; uniform float uT;
  uniform vec4 sk[${SK_N}]; uniform float skW[${SK_N}]; uniform float skZ[${SK_N}]; uniform int skN;
  uniform float mb; uniform float ab; uniform vec3 spl; uniform float dofF; uniform float dofK;
  uniform vec2 sunUV; uniform float flareK; uniform sampler2D tDirt; uniform float dirtOn; uniform vec4 dl[4]; uniform vec3 dlC[4];
  uniform mat4 viewProj; uniform mat4 prevVP; uniform float mbK; uniform float mbZ; uniform float ssrK; uniform float wetK; uniform vec4 pd[48]; uniform int pdN;
  uniform float rainL; uniform vec4 lsp[6]; uniform vec4 lspC[6]; uniform int lsN;
  uniform float chK; uniform vec3 chG; uniform float chS; uniform float chC; uniform vec3 chL; uniform vec3 chSh; uniform vec3 chHi;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vh(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float vz(vec2 uv){ float d = texture2D(tDepth, uv).x; if (d > 0.99999) return 1e5; vec4 p = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return -p.z / p.w; }
  // rain on the lens: two layers of drops that bead, sit and (some) run down, refracting what is behind them
  vec3 lensDrops(vec2 p){
    vec2 q = p * vec2(aspect, 1.0) * 7.0; vec3 acc = vec3(0.0);
    for (int L = 0; L < 2; L++) {
      float fl = float(L), sc = L == 0 ? 1.0 : 1.9;
      vec2 g = q * sc + fl * 7.3; g.y += (L == 0 ? 0.0 : uT * 0.05);
      vec2 id = floor(g), f = fract(g) - 0.5; float h = h21(id + fl * 13.0);
      float life = fract(uT * (0.07 + 0.09 * h) + h * 7.0);
      vec2 c = vec2(h21(id + 3.1) - 0.5, h21(id + 5.7) - 0.5) * 0.55;
      c.y -= h > 0.72 ? smoothstep(0.5, 1.0, life) * 0.95 : 0.0;
      float r = (0.07 + 0.1 * h21(id + 9.2)) * (L == 0 ? 1.0 : 0.75);
      vec2 dv = f - c; dv.y *= 1.0 + (h > 0.72 ? smoothstep(0.5, 1.0, life) * 0.6 : 0.0);
      float d = length(dv);
      float m = smoothstep(r, r * 0.8, d) * smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.82, 1.0, life)) * step(L == 0 ? 0.8 : 0.86, h);
      acc.xy -= dv / r * m * 0.035 / sc; acc.z = max(acc.z, m * smoothstep(0.55, 1.0, d / r));
    }
    return acc;
  }
  vec3 ghost(vec2 ax, float k, float r, vec3 col, float ring){
    float d = length((vUv - sunUV - ax * k) * vec2(aspect, 1.0));
    float disc = smoothstep(r, r * 0.55, d) * (0.55 + 0.45 * d / r);
    float rg = exp(-pow((d - r) / (r * 0.1), 2.0));
    return col * mix(disc, rg, ring);
  }
  void main(){
    float d = texture2D(tDepth, vUv).x; vec2 uv = vUv;
    if (hzN > 0 || skN > 0) {
      float pz = vz(vUv), zMin = 1e6; vec2 off = vec2(0.0);
      for (int i = 0; i < ${SK_N}; i++) {   // shockwave rings: a lens-like band that bends the picture outward as it runs
        if (i >= skN) break;
        vec4 k = sk[i]; vec2 q = (vUv - k.xy) * vec2(aspect, 1.0); float dq = length(q), b = (dq - k.z) / skW[i];
        if (abs(b) > 2.5 || pz < skZ[i]) continue;
        zMin = min(zMin, skZ[i]);
        off -= q / max(dq, 1e-4) * b * exp(-b * b) * k.w;
      }
      for (int i = 0; i < ${HZ_N}; i++) {
        if (i >= hzN) break;
        vec4 h = hz[i]; vec2 q = (vUv - h.xy) * vec2(aspect, 1.0) / h.z; float r2 = dot(q, q);
        if (r2 >= 1.0 || pz < hzZ[i]) continue;
        float f = 1.0 - r2; f *= f; zMin = min(zMin, hzZ[i]);
        vec2 nq = q * 3.2 + vec2(float(i) * 7.31, -uT * 2.8);
        off += vec2(vh(nq) - vh(nq + vec2(5.2, 1.3)), vh(nq + vec2(2.7, 8.1)) - vh(nq + vec2(9.4, 3.6))) * f * h.w;
      }
      if (dot(off, off) > 1e-10) { vec2 u2 = clamp(vUv + off * vec2(1.0 / aspect, 1.0), 0.001, 0.999); if (vz(u2) >= zMin) uv = u2; }
    }
    float dropM = 0.0, sM = 0.0; vec3 sC = vec3(0.0);
    if (rainL > 0.01) { vec3 dr = lensDrops(vUv); uv = clamp(uv + dr.xy * rainL, 0.001, 0.999); dropM = dr.z * rainL; }
    for (int i = 0; i < 6; i++) {   // mud / snow / soot / water thrown onto the lens by a close blast
      if (i >= lsN) break;
      vec4 S = lsp[i]; vec2 q = (vUv - S.xy) * vec2(aspect, 1.0);
      float n = vh(q * 38.0 + lspC[i].w * 40.0) * 0.6 + vh(q * 11.0 + lspC[i].w * 9.0) * 0.4;
      float rl = length(q) / S.z;
      float m = (1.0 - smoothstep(0.55, 1.0, rl + (n - 0.5) * 0.75)) * S.w;
      vec2 fg = q / S.z * 5.0 + lspC[i].w * 31.0, fid = floor(fg), ff = fract(fg) - 0.5;   // round flecks thrown around the blob
      float fh = fract(sin(dot(fid, vec2(12.9898, 78.233))) * 43758.5453), fr = 0.12 + 0.18 * fract(fh * 7.3);
      float sat = step(0.72, fh) * (1.0 - smoothstep(fr * 0.6, fr, length(ff - (vec2(fract(fh * 3.1), fract(fh * 5.7)) - 0.5) * 0.4))) * (1.0 - smoothstep(1.2, 2.3, rl)) * step(0.8, rl) * S.w * 0.85;
      m = max(m, sat);
      if (lspC[i].r < 0.0) uv = clamp(uv + q / S.z * m * 0.02, 0.001, 0.999);
      else { uv = clamp(uv - q / S.z * m * 0.008, 0.001, 0.999); if (m > sM) { sM = m; sC = lspC[i].rgb; } }
    }
    vec2 mv = vec2(0.0);
    if (mbK > 0.001) {   // camera motion blur: reproject this pixel with last frame's camera; the near field (your mech) stays sharp
      float dd = min(texture2D(tDepth, uv).x, 0.99999);
      vec4 pv = projInv * vec4(uv * 2.0 - 1.0, dd * 2.0 - 1.0, 1.0); pv.xyz /= pv.w;
      vec4 pp = prevVP * (camWorld * vec4(pv.xyz, 1.0));
      if (pp.w > 0.05) { mv = (uv - (pp.xy / pp.w * 0.5 + 0.5)) * mbK * smoothstep(mbZ, mbZ + 9.0, -pv.z); float ml = length(mv); if (ml > 0.03) mv *= 0.03 / ml; if (ml < 0.0012) mv = vec2(0.0); }
    }
    vec3 c;
    if (mb > 0.002 || ab > 0.002 || spl.x > 0.002 || dot(mv, mv) > 0.0) {   // dash blur (radial, edges only), camera motion blur, overdrive aberration, hit colour split
      vec2 dv = uv - 0.5; float rr = length(dv * vec2(aspect, 1.0));
      float w = mb * smoothstep(0.1, 0.75, rr) * 0.09;
      vec2 oa = dv * ab * 0.016 * (0.25 + rr) + spl.yz * spl.x * 0.006;
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        vec2 u = clamp(uv - dv * w * float(i) / 7.0 - mv * (float(i) / 7.0 - 0.5), 0.001, 0.999);
        acc += vec3(texture2D(tColor, clamp(u + oa, 0.001, 0.999)).r, texture2D(tColor, u).g, texture2D(tColor, clamp(u - oa, 0.001, 0.999)).b);
      }
      c = acc / 8.0;
    } else if (dofK > 0.001) {   // photo-mode depth of field: sharp within 22% of the focus distance, then a golden-angle disc that grows with distance
      float z0 = vz(uv), coc = clamp(max(0.0, abs(z0 - dofF) - dofF * 0.22) / max(z0, 0.5) * 1.8, 0.0, 1.0) * dofK;
      vec3 acc = texture2D(tColor, uv).rgb; float ws = 1.0;
      for (int i = 0; i < 32; i++) {
        float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 32.0);
        vec2 u = clamp(uv + vec2(cos(a), sin(a)) * r * coc * 0.016 * vec2(1.0 / aspect, 1.0), 0.001, 0.999);
        float zs = vz(u), cs = clamp(max(0.0, abs(zs - dofF) - dofF * 0.22) / max(zs, 0.5) * 1.8, 0.0, 1.0) * dofK;
        float w = zs < z0 - 0.5 ? cs : 1.0;   // a sharp foreground edge does not smear over the blurred background behind it
        acc += texture2D(tColor, u).rgb * w; ws += w;
      }
      c = acc / ws;
    } else c = texture2D(tColor, uv).rgb;
    if (aoStr > 0.0 && d < 0.99999) {   // bright emitters (glow strips, muzzle flashes) are not occluded
      float ao = texture2D(tAO, vUv).r, lc = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c *= mix(1.0, ao, aoStr * (1.0 - smoothstep(1.2, 3.0, lc)));
    }
    vec4 vp = projInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vp.xyz /= vp.w;
    vec3 wd = normalize((camWorld * vec4(vp.xyz, 0.0)).xyz);
    float mu = max(dot(wd, sunDir), 0.0);
    if (ssrK > 0.0) {   // screen-space reflections on puddles (pd) and, while it rains, the wet streets
      vec3 W = (camWorld * vec4(vp.xyz, 1.0)).xyz;
      vec3 nW = normalize(cross(dFdx(W), dFdy(W))); if (nW.y < 0.0) nW = -nW;
      if (d < 0.99999 && nW.y > 0.5 && abs(W.y) < 0.4 && (pdN > 0 || wetK > 0.0)) {   // street level only (the derivative normal is noisy at grazing angles)
        float pm = 0.0;
        for (int i = 0; i < 48; i++) {
          if (i >= pdN) break;
          vec4 P = pd[i]; vec2 q = W.xz - P.xy; float cs = cos(P.w), sn = sin(P.w);
          vec2 l = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs) / vec2(P.z, P.z * 0.75);
          pm = max(pm, 1.0 - smoothstep(0.42, 0.85, dot(l, l) + (vh(W.xz * 1.3 + float(i)) - 0.5) * 0.3));
        }
        float wet = max(pm, wetK * 0.3 * smoothstep(0.35, 0.65, vh(W.xz * 0.16) * 0.7 + vh(W.xz * 0.7) * 0.3));
        if (wet > 0.01) {
          vec2 rp = vec2(0.0);
          if (wetK > 0.0) { vec2 g = W.xz * 1.7; vec2 id = floor(g), f = fract(g) - 0.5; float h = h21(id), ph = fract(uT * 1.4 + h);
            vec2 o = f - (vec2(h21(id + 1.3), h21(id + 2.7)) - 0.5) * 0.5; float rr = length(o);
            rp = o / max(rr, 1e-3) * sin((rr - ph * 0.45) * 46.0) * exp(-abs(rr - ph * 0.45) * 16.0) * (1.0 - ph) * 0.07; }
          vec3 R = reflect(wd, normalize(vec3(rp.x, 1.0, rp.y)));
          vec3 hc = vec3(0.0); float hk = 0.0, t = 0.35; vec2 lu = vUv;
          for (int i = 0; i < 22; i++) {
            vec4 cp = viewProj * vec4(W + R * t, 1.0); if (cp.w <= 0.05) break;
            vec2 su = cp.xy / cp.w * 0.5 + 0.5; if (su.x < 0.0 || su.x > 1.0 || su.y < 0.0 || su.y > 1.0) break;
            lu = su; float sz = vz(su);
            if (cp.w > sz + 0.04 && cp.w - sz < 0.7 + t * 0.3) { hc = texture2D(tColor, su).rgb; vec2 e = smoothstep(0.0, 0.07, su) * smoothstep(1.0, 0.93, su); hk = e.x * e.y * (1.0 - smoothstep(22.0, 40.0, t)); break; }
            t = t * 1.22 + 0.12;
          }
          if (hk == 0.0 && texture2D(tDepth, lu).x > 0.99999) { hc = texture2D(tColor, lu).rgb; hk = 0.8; }
          float fres = 0.05 + 0.95 * pow(1.0 - max(-wd.y, 0.0), 5.0);
          float k = clamp(hk * (pm * 0.9 + (1.0 - pm) * 0.7) * wet * ssrK, 0.0, 1.0);
          c = mix(c, mix(c * 0.55, hc, 0.4 + 0.55 * fres), k);
        }
      }
    }
    if (d < 0.99999) {   // geometry: hazy forward-scatter glow toward the sun grows with distance
      float fa = 1.0 - exp(-length(vp.xyz) * aDen);
      c += sunCol * (pow(mu, 7.0) * 0.8 + pow(mu, 2.0) * 0.22) * fa * aStr;
    }
    c += texture2D(tRays, vUv).rgb * rayStr;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= mix(vec3(1.0), mix(loTint, hiTint, smoothstep(0.03, 0.8, l)), grade);   // split tone: cool shadows, warm highlights
    c = max(mix(vec3(l), c, 1.0 + 0.08 * grade), 0.0);
    c = 0.18 * pow(c / 0.18, vec3(1.0 + 0.1 * grade));   // a touch more contrast around mid grey
    c *= gGain;   // per-mission look (GRADES): temperature / tint, saturation, contrast, a tinted shadow lift
    float lg = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = max(mix(vec3(lg), c, gSat), 0.0);
    c = 0.18 * pow(c / 0.18, vec3(gCon));
    c += gLift * (1.0 - smoothstep(0.0, 0.3, lg));
    if (chK > 0.0) {   // optional per-chapter film look: gain, saturation, contrast, lifted shadows, split tone
      vec3 cc = c * chG; float lc = dot(cc, vec3(0.2126, 0.7152, 0.0722));
      cc = max(mix(vec3(lc), cc, chS), 0.0); cc = 0.18 * pow(cc / 0.18, vec3(chC)); cc += chL * (1.0 - smoothstep(0.0, 0.3, lc));
      cc *= mix(chSh, chHi, smoothstep(0.04, 0.7, lc));
      c = mix(c, cc, chK);
    }
    // lens: ghosts mirrored through the centre, a chromatic halo, an anamorphic streak and dirt lit by the sun / flashes
    if (dirtOn > 0.5) {
      vec3 dt = texture2D(tDirt, vUv * vec2(aspect, 1.0) * 0.75).rgb;
      if (flareK > 0.002) {
        float occ = 0.0;
        for (int k = 0; k < 5; k++) {
          vec2 s = sunUV + vec2(float(k - 2), float(k == 1 ? 2 : k == 3 ? -2 : 0)) * 0.007;
          occ += (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) ? step(0.99999, texture2D(tDepth, s).x) : 0.0;
        }
        float fk = flareK * occ * 0.2;
        if (fk > 0.0) {
          vec2 ax = (vec2(0.5) - sunUV) * 2.0, sv = (vUv - sunUV) * vec2(aspect, 1.0); float d0 = length(sv);
          vec3 fl = ghost(ax, 0.3, 0.032, vec3(1.0, 0.62, 0.3), 0.0) + ghost(ax, 0.52, 0.07, vec3(0.35, 0.8, 1.0), 0.0) * 0.55
                  + ghost(ax, 0.74, 0.018, vec3(0.6, 1.0, 0.5), 0.0) + ghost(ax, 1.0, 0.12, vec3(0.5, 0.62, 1.0), 1.0) * 0.8
                  + ghost(ax, 1.2, 0.05, vec3(0.95, 0.5, 1.0), 0.0) * 0.65 + ghost(ax, -0.2, 0.045, vec3(1.0, 0.8, 0.5), 0.0) * 0.5;
          vec3 halo = vec3(exp(-pow((d0 - 0.335) / 0.022, 2.0)), exp(-pow((d0 - 0.32) / 0.022, 2.0)), exp(-pow((d0 - 0.305) / 0.022, 2.0))) * 0.09;
          float streak = exp(-abs(sv.y) * 110.0) * exp(-abs(sv.x) * 2.0);
          c += sunCol * fk * (fl * 0.34 + halo * 1.3 + vec3(0.55, 0.72, 1.0) * streak * 0.35 + exp(-d0 * 9.0) * 0.35);
          c += dt * sunCol * fk * (0.035 + 2.0 * exp(-d0 * 3.4));
        }
      }
      for (int i = 0; i < 4; i++) {
        vec4 g = dl[i]; if (g.w <= 0.0) continue;
        vec2 dq = (vUv - g.xy) * vec2(aspect, 1.0); float dd = length(dq);
        c += dt * dlC[i] * g.w * exp(-dd / g.z);
        c += dlC[i] * g.w * (exp(-abs(dq.y) * 170.0) * exp(-abs(dq.x) * 3.2) * 0.3 + exp(-dd * 26.0) * 0.12);   // anamorphic streak + bloom core
        vec2 gq = (vUv - (vec2(1.0) - g.xy)) * vec2(aspect, 1.0);
        c += dlC[i] * g.w * 0.07 * (1.0 - smoothstep(0.025, 0.045, length(gq)));   // a ghost mirrored through the centre
      }
    }
    if (dropM > 0.0) c *= 1.0 - 0.3 * dropM;   // a thin dark rim; the refraction does the rest
    if (sM > 0.0) { float lb = dot(c, vec3(0.2126, 0.7152, 0.0722)); float rim = smoothstep(0.15, 0.5, sM) * (1.0 - smoothstep(0.5, 0.9, sM));
      c = mix(c, sC * (0.35 + 0.55 * min(lb, 1.2)), sM * 0.85) + vec3(0.9, 0.85, 0.75) * rim * 0.12 * min(lb + 0.3, 1.0); }   // wet edge catches light
    if (desat > 0.0) { float lm = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(lm) * vec3(0.88, 0.96, 1.12), desat); }   // still time
    vec2 q = (vUv - 0.5) * vec2(1.0, 0.82); c *= 1.0 - vig * pow(length(q) * 1.32, 2.6);
    gl_FragColor = vec4(c, 1.0);
  }`;

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _c = new THREE.Color();
// lens dirt: soft dust specks, a few larger smears and wipe streaks (linear data, sampled additively)
function dirtTex() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  let sd = 91; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const blob = (x, y, rad, a) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const X = x + ox, Y = y + oy; if (X < -rad || X > S + rad || Y < -rad || Y > S + rad) continue; const gr = g.createRadialGradient(X, Y, 0, X, Y, rad); gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(0.6, 'rgba(255,255,255,' + a * 0.45 + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(X - rad, Y - rad, rad * 2, rad * 2); } };
  for (let i = 0; i < 26; i++) blob(r() * S, r() * S, 30 + r() * 70, 0.05 + r() * 0.07);    // broad smudges
  for (let i = 0; i < 160; i++) blob(r() * S, r() * S, 2 + r() * 9, 0.12 + r() * 0.3);       // dust specks
  for (let i = 0; i < 9; i++) {                                                            // wipe streaks
    g.save(); g.translate(r() * S, r() * S); g.rotate(r() * 3.14); g.scale(1, 0.08 + r() * 0.1);
    const L = 60 + r() * 120, gr = g.createRadialGradient(0, 0, 0, 0, 0, L); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-L, -L, L * 2, L * 2); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const lumOf = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

// per-mission look on top of the sky-derived split tone. s saturation, c contrast (gamma about mid grey), t temperature
// (+ warm / - cool), g tint (+ green / - magenta), l shadow lift (linear rgb). Missing keys keep the neutral look.
const GRADES = {
  antares: { s: 1.06, c: 1.08, t: -0.2, l: [0, 0.005, 0.013] },
  storm: { s: 0.82, c: 1.06, t: -0.25, l: [0, 0.004, 0.01] }, thunder: { s: 0.8, c: 1.08, t: -0.3, l: [0, 0.004, 0.012] }, surge: { s: 0.84, c: 1.05, t: -0.25, l: [0, 0.006, 0.01] },
  snow: { s: 0.86, c: 1.02, t: -0.35, l: [0.004, 0.008, 0.016] }, icelake: { s: 0.84, c: 1.03, t: -0.4, l: [0.004, 0.008, 0.018] },
  desert: { s: 1.1, c: 1.06, t: 0.35, l: [0.012, 0.006, 0] }, dune: { s: 1.12, c: 1.07, t: 0.4, l: [0.014, 0.006, 0] }, salt: { s: 0.95, c: 1.04, t: 0.15 },
  flare: { s: 1.06, c: 1.08, t: 0.35, l: [0.012, 0.004, 0] }, noon: { s: 1.05, c: 1.1, t: 0.15 }, heatwave: { s: 1.1, c: 1.08, t: 0.45, l: [0.014, 0.004, 0] },
  dusk: { s: 1.12, c: 1.05, t: 0.25, l: [0.01, 0.004, 0.008] }, sprint: { s: 1.08, c: 1.04, t: 0.15 }, front: { s: 0.95, c: 1.06, t: 0.25, l: [0.01, 0.006, 0] }, evac: { s: 1.06, c: 1.05, t: 0.25, l: [0.01, 0.004, 0.008] },
  night: { s: 0.85, c: 1.08, t: -0.3, l: [0, 0.006, 0.014] }, lockdown: { s: 0.8, c: 1.1, t: -0.25, l: [0, 0.006, 0.014] }, wanted: { s: 0.9, c: 1.08, t: -0.2, g: -0.15, l: [0.006, 0, 0.014] }, fog: { s: 0.78, c: 0.98, t: -0.15, g: 0.1, l: [0.006, 0.01, 0.01] },
  toxic: { s: 1.05, c: 1.06, t: 0.05, g: 0.3, l: [0.004, 0.012, 0] }, creep: { s: 1.06, c: 1.05, g: -0.2, l: [0.008, 0, 0.01] }, atom: { s: 1.02, c: 1.05, t: 0.1, g: 0.28, l: [0.004, 0.012, 0] },
  ash: { s: 0.88, c: 1.12, t: 0.3, l: [0.014, 0.004, 0] }, forge: { s: 0.95, c: 1.12, t: 0.35, l: [0.016, 0.004, 0] }, inferno: { s: 1.0, c: 1.12, t: 0.4, l: [0.018, 0.004, 0] }, quake: { s: 0.9, c: 1.08, t: 0.25, l: [0.01, 0.006, 0.002] },
  cyber: { s: 1.18, c: 1.1, t: -0.1, g: -0.2, l: [0.006, 0, 0.016] }, club: { s: 1.2, c: 1.12, g: -0.25, l: [0.01, 0, 0.016] }, rift: { s: 1.12, c: 1.08, t: -0.1, g: -0.2, l: [0.008, 0, 0.016] }, void: { s: 1.05, c: 1.12, t: -0.15, g: -0.15, l: [0.004, 0, 0.014] }, ion: { s: 1.12, c: 1.06, g: -0.2, l: [0.008, 0, 0.014] },
  abyss: { s: 0.9, c: 1.0, t: -0.45, g: 0.15, l: [0, 0.01, 0.014] }, lunar: { s: 0.8, c: 1.14, t: -0.1, l: [0, 0, 0.006] }, sky4: { s: 0.85, c: 1.12, t: -0.15, l: [0, 0, 0.008] }, eclipse: { s: 0.85, c: 1.12, t: -0.05, g: -0.1, l: [0.004, 0, 0.01] },
  jungle: { s: 1.12, c: 1.04, t: 0.05, g: 0.15, l: [0, 0.008, 0.002] }, autumn: { s: 1.15, c: 1.04, t: 0.3, l: [0.01, 0.004, 0] }, dawn: { s: 1.05, c: 1.03, t: 0.15, l: [0.006, 0.002, 0.008] }, overcast: { s: 0.9, c: 1.0, t: -0.1 },
  gale: { s: 0.9, c: 1.04, t: -0.1 }, twister: { s: 0.88, c: 1.08, t: 0.1, g: 0.05 }, scrap: { s: 0.92, c: 1.06, t: 0.2 }, wreck: { s: 0.86, c: 1.06, t: 0.1 }, refinery: { s: 1.05, c: 1.06, t: 0.3, l: [0.01, 0.004, 0] },
  stadium: { s: 1.12, c: 1.06, g: -0.05 }, glad: { s: 1.08, c: 1.06, t: 0.2 }, paint: { s: 1.15, c: 1.04 }, polar: { s: 1.1, c: 1.08, g: -0.2, l: [0.006, 0, 0.012] }, tloop: { s: 1.06, c: 1.06, t: -0.1, g: -0.15, l: [0.004, 0, 0.012] },
};
// optional film looks per campaign chapter (settings: Chapter look). g gain, s saturation, c contrast, l shadow lift,
// sh / hi split-tone multipliers for shadows / highlights. 0 = special ops, 1..7 = chapters in order.
const CH_LOOK = [
  { g: [1, 1, 1], s: 1.02, c: 1.04, sh: [0.97, 0.99, 1.03], hi: [1.03, 1.01, 0.97] },
  { g: [1.03, 1, 0.96], s: 1.08, c: 1.06, sh: [0.9, 1.0, 1.08], hi: [1.08, 1.0, 0.9] },          // First Light: warm teal-orange
  { g: [0.95, 1, 1.06], s: 0.84, c: 1.08, sh: [0.88, 0.96, 1.1], hi: [1.0, 1.0, 1.04] },         // Far Reaches: cold, thin
  { g: [1, 1, 1], s: 0.7, c: 1.16, l: [0.01, 0.01, 0.012], sh: [0.95, 1.0, 1.02], hi: [1.04, 1.02, 0.96] },   // Weather War: bleach bypass
  { g: [1, 0.98, 1.03], s: 1.15, c: 1.1, sh: [0.9, 0.92, 1.15], hi: [1.1, 0.95, 1.05] },          // City of Steel: neon noir
  { g: [1, 1.02, 0.94], s: 0.9, c: 1.07, sh: [0.95, 1.02, 0.92], hi: [1.06, 1.02, 0.9] },         // Deep Strike: khaki
  { g: [1, 0.98, 1.02], s: 1.12, c: 1.05, sh: [0.92, 0.98, 1.12], hi: [1.08, 0.94, 1.08] },       // Anomaly: magenta / cyan
  { g: [1.02, 0.99, 0.95], s: 0.95, c: 1.16, sh: [0.92, 0.9, 0.95], hi: [1.12, 0.98, 0.86] },     // Endgame: hard red-amber
];
export class AtmospherePass extends Pass {
  constructor(w, h) {
    super();
    const opt = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rtA = new THREE.WebGLRenderTarget(1, 1, opt); this.rtB = new THREE.WebGLRenderTarget(1, 1, opt);
    this.mU = { tColor: { value: null }, tDepth: { value: null }, sunUV: { value: new THREE.Vector2() }, aspect: { value: 1 } };
    this.bU = { tMask: { value: this.rtA.texture }, sunUV: this.mU.sunUV, density: { value: 0.92 }, decay: { value: 0.965 } };
    this.cU = { tColor: { value: null }, tDepth: { value: null }, tRays: { value: this.rtB.texture }, projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, hiTint: { value: new THREE.Color(1, 1, 1) }, loTint: { value: new THREE.Color(1, 1, 1) },
      viewProj: { value: new THREE.Matrix4() }, prevVP: { value: new THREE.Matrix4() }, mbK: { value: 0 }, mbZ: { value: 12 }, ssrK: { value: 0 }, wetK: { value: 0 },
      pd: { value: Array.from({ length: 48 }, () => new THREE.Vector4()) }, pdN: { value: 0 }, rainL: { value: 0 },
      lsp: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, lspC: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, lsN: { value: 0 },
      chK: { value: 0 }, chG: { value: new THREE.Vector3(1, 1, 1) }, chS: { value: 1 }, chC: { value: 1 }, chL: { value: new THREE.Vector3() }, chSh: { value: new THREE.Vector3(1, 1, 1) }, chHi: { value: new THREE.Vector3(1, 1, 1) },
      aDen: { value: 0.004 }, aStr: { value: 0.5 }, rayStr: { value: 0 }, grade: { value: 0.5 }, vig: { value: 0.22 }, desat: { value: 0 }, dofF: { value: 10 }, dofK: { value: 0 }, gSat: { value: 1 }, gCon: { value: 1 }, gGain: { value: new THREE.Vector3(1, 1, 1) }, gLift: { value: new THREE.Vector3() }, tAO: { value: null }, aoStr: { value: 0 },
      hz: { value: Array.from({ length: HZ_N }, () => new THREE.Vector4()) }, hzZ: { value: new Array(HZ_N).fill(0) }, hzN: { value: 0 }, aspect: this.mU.aspect, uT: { value: 0 },
      sk: { value: Array.from({ length: SK_N }, () => new THREE.Vector4()) }, skW: { value: new Array(SK_N).fill(0.01) }, skZ: { value: new Array(SK_N).fill(0) }, skN: { value: 0 },
      mb: { value: 0 }, ab: { value: 0 }, spl: { value: new THREE.Vector3() },
      sunUV: this.mU.sunUV, flareK: { value: 0 }, tDirt: { value: dirtTex() }, dirtOn: { value: 0 },
      dl: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, dlC: { value: Array.from({ length: 4 }, () => new THREE.Color()) } };
    this.rtO = new THREE.WebGLRenderTarget(1, 1, opt); this.rtO2 = new THREE.WebGLRenderTarget(1, 1, opt);
    this.oU = { tDepth: { value: null }, projInv: this.cU.projInv, res: { value: new THREE.Vector2(1, 1) }, projY: { value: 1 }, radius: { value: 2.2 }, aoInt: { value: 4.0 } };
    this.obU = { tAO: { value: this.rtO.texture }, res: this.oU.res };
    this.cU.tAO.value = this.rtO2.texture;
    const mk = (u, fs) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }));
    this.qMask = mk(this.mU, MASK_FS); this.qBlur = mk(this.bU, BLUR_FS); this.qComp = mk(this.cU, COMP_FS);
    this.qAO = mk(this.oU, AO_FS); this.qAOB = mk(this.obU, AOBLUR_FS);
    this.env = { rays: 0.5, air: 0.5, ao: 0.7, flare: 0.5 }; this.rayK = 0; this.raysOn = true; this.aoOn = true; this.hazeOn = true; this.flareOn = true;
    this.ssrOn = true; this.mbOn = 0; this.lensOn = true; this.rainK = 0; this._vpOK = false;   // round 7: reflections, motion blur strength (0..1), lens drops / splats
    this.heat = []; this.glints = [];   // filled by main each frame: heat sources {x,y,z,r,s} (world) and bright flashes {x,y,z,k,c}
    this.setSize(w, h);
  }
  setSize(w, h) {
    const qw = Math.max(1, Math.floor(w / 4)), qh = Math.max(1, Math.floor(h / 4));
    this.rtA.setSize(qw, qh); this.rtB.setSize(qw, qh); this.mU.aspect.value = w / Math.max(1, h);
    const hw = Math.max(1, Math.floor(w / 2)), hh = Math.max(1, Math.floor(h / 2));
    this.rtO.setSize(hw, hh); this.rtO2.setSize(hw, hh); this.oU.res.value.set(hw, hh);
  }
  // per-environment look: E is an ENVS entry, sunColor/top/hor are linear THREE.Colors
  setEnv(E, sunColor, top, hor) {
    const disc = E.disc || 0, vacuum = +E.stars >= 0.9;   // moon / orbit / data space: no air to scatter in
    this.env.rays = E.rays ?? (vacuum ? 0 : Math.min(1.2, disc) * 0.55);
    this.env.air = E.air ?? (vacuum ? 0 : 0.18 + Math.min(1, disc) * 0.5);
    this.cU.aDen.value = 2.2 / Math.max(60, E.fog[1]);
    this.cU.sunCol.value.copy(sunColor).multiplyScalar(Math.min(1.4, E.sun[1] / 2));
    const norm = (c, k) => { const l = Math.max(1e-3, lumOf(c)); return new THREE.Color(Math.pow(c.r / l, k), Math.pow(c.g / l, k), Math.pow(c.b / l, k)); };
    this.cU.hiTint.value.copy(norm(sunColor, 0.32)); this.cU.loTint.value.copy(norm(top, 0.28));
    this.cU.grade.value = E.grade ?? 0.55;
    { const g = GRADES[this.envKey] || {}, t = g.t || 0, gt = g.g || 0, l = g.l || [0, 0, 0];
      this.cU.gSat.value = g.s ?? 1; this.cU.gCon.value = g.c ?? 1; this.cU.gLift.value.set(l[0], l[1], l[2]);
      this.cU.gGain.value.set(1 + 0.09 * t - 0.03 * gt, 1 + 0.01 * t + 0.06 * gt, 1 - 0.09 * t - 0.03 * gt); }
    this.env.ao = E.ao ?? 0.7;
    this.env.flare = E.flare ?? (vacuum ? 0.7 : Math.min(1, disc) * 0.55);
  }
  // per frame: sun screen position + how visible it is
  update(camera, sunDir) {
    camera.updateMatrixWorld();
    this.cU.projInv.value.copy(camera.projectionMatrixInverse); this.cU.camWorld.value.copy(camera.matrixWorld); this.cU.sunDir.value.copy(sunDir);
    camera.getWorldDirection(_f);
    _v.copy(camera.position).addScaledVector(sunDir, 1000).project(camera);
    const su = _v.x * 0.5 + 0.5, sv = _v.y * 0.5 + 0.5; this.mU.sunUV.value.set(su, sv);
    const facing = THREE.MathUtils.smoothstep(_f.dot(sunDir), 0.05, 0.55);
    const off = Math.max(Math.abs(su - 0.5), Math.abs(sv - 0.5)) - 0.5;
    const vis = facing * (1 - THREE.MathUtils.smoothstep(off, 0, 0.7)) * THREE.MathUtils.smoothstep(sunDir.y, -0.03, 0.08);
    this.rayK = this.raysOn ? vis * this.env.rays : 0;
    this.cU.rayStr.value = this.rayK * 3.4; this.cU.aStr.value = this.env.air;
    this.oU.projY.value = camera.projectionMatrix.elements[5];
    this.cU.aoStr.value = this.aoOn ? this.env.ao : 0;
    this.cU.uT.value = performance.now() / 1000;
    const inView = su > -0.05 && su < 1.05 && sv > -0.05 && sv < 1.05;
    this.cU.flareK.value = this.flareOn && inView ? facing * THREE.MathUtils.smoothstep(sunDir.y, -0.03, 0.08) * this.env.flare : 0;
    this.packHeat(camera); this.packGlints(camera);
    { const U = this.cU;   // round 7
      if (this._vpOK) U.prevVP.value.copy(U.viewProj.value); U.viewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!this._vpOK) { U.prevVP.value.copy(U.viewProj.value); this._vpOK = true; }
      U.mbK.value = this.mbOn; U.mbZ.value = this.mbNear || 12; }
  }
  // chapter film look (index into CH_LOOK, or -1 / off)
  setLook(i) {
    const L = i >= 0 ? CH_LOOK[i % CH_LOOK.length] : null, U = this.cU;
    U.chK.value = L ? 1 : 0; if (!L) return;
    U.chG.value.set(...L.g); U.chS.value = L.s; U.chC.value = L.c; U.chL.value.set(...(L.l || [0, 0, 0])); U.chSh.value.set(...L.sh); U.chHi.value.set(...L.hi);
  }
  resetMotion() { this._vpOK = false; }
  // puddles, wet streets, lens rain and splats (from fx.pfx, riding on the heat list)
  packWet(camera, F) {
    const U = this.cU, on = this.ssrOn && F;
    const P = on && F.pud ? F.pud : null; let n = 0;
    if (P) { const cx = camera.position.x, cz = camera.position.z, L = P.slice().sort((a, b) => ((a[0] - cx) ** 2 + (a[2] - cz) ** 2) - ((b[0] - cx) ** 2 + (b[2] - cz) ** 2));
      for (; n < Math.min(48, L.length); n++) U.pd.value[n].set(L[n][0], L[n][2], L[n][3], L[n][4]); }
    U.pdN.value = n;
    this.rainK += ((F && F.rain ? 1 : 0) - this.rainK) * 0.03;
    U.wetK.value = on ? this.rainK : 0; U.ssrK.value = on && (n > 0 || this.rainK > 0.01) ? 1 : 0;
    U.rainL.value = this.lensOn && camera.position.y > -1 ? this.rainK * (this.roofed ? 0 : 1) : 0;
    let m = 0;
    if (this.lensOn && F && F.splats) for (const S of F.splats) {
      if (m >= 6) break;
      if (S.u === null) { _v.set(S.x, S.y, S.z).project(camera); const k = Math.abs(_v.z) < 1 ? 0.55 : 0; S.u = 0.5 + _v.x * 0.5 * k + (Math.random() - 0.5) * 0.6; S.v = 0.42 + _v.y * 0.5 * k + (Math.random() - 0.5) * 0.4; }
      const a = Math.min(1, S.t * 12) * (1 - THREE.MathUtils.smoothstep(S.t / S.life, 0.55, 1));
      U.lsp.value[m].set(S.u, S.v, S.s, a); if (S.water) U.lspC.value[m].set(-1, 0, 0, S.seed); else U.lspC.value[m].set(S.col.r, S.col.g, S.col.b, S.seed); m++;
    }
    U.lsN.value = m;
  }
  // heat shimmer: project the world-space sources, keep the HZ_N that cover the most screen
  packHeat(camera) {
    const U = this.cU, py = camera.projectionMatrix.elements[5], H = [], K = [];
    if (this.hazeOn) for (const h of this.heat) {
      _v.set(h.x, h.y, h.z).applyMatrix4(camera.matrixWorldInverse); const z = -_v.z;
      if (h.ring !== undefined) {   // shockwave ring: screen radius / band width / push, rejected in front of nearer geometry
        if (z < 0.5 || z > 220 || h.s <= 0) continue;
        const rs = h.ring * py / (2 * z); if (rs < 0.003) continue;
        _v.set(h.x, h.y, h.z).project(camera);
        K.push({ u: _v.x * 0.5 + 0.5, v: _v.y * 0.5 + 0.5, r: rs, w: Math.max(0.004, rs * h.w), a: Math.min(0.035, h.s * py / (2 * z) * 2.6), z: Math.max(0.3, z - h.ring) });
        continue;
      }
      if (z < 0.5 || z > 160) continue;
      const r = h.r * py / (2 * z); if (r < 0.004) continue;
      _v.set(h.x, h.y, h.z).project(camera); const u = _v.x * 0.5 + 0.5, v = _v.y * 0.5 + 0.5, ra = r / U.aspect.value;
      if (u < -ra || u > 1 + ra || v < -r || v > 1 + r) continue;
      H.push({ u, v, r, w: Math.min(0.014, h.s * py / (2 * z)), z: Math.max(0.3, z - h.r) });
    }
    H.sort((a, b) => b.r * b.w - a.r * a.w);
    const n = Math.min(HZ_N, H.length); U.hzN.value = n;
    for (let i = 0; i < n; i++) { U.hz.value[i].set(H[i].u, H[i].v, H[i].r, H[i].w); U.hzZ.value[i] = H[i].z; }
    K.sort((a, b) => b.a - a.a);
    const m = Math.min(SK_N, K.length); U.skN.value = m;
    for (let i = 0; i < m; i++) { U.sk.value[i].set(K[i].u, K[i].v, K[i].r, K[i].a); U.skW.value[i] = K[i].w; U.skZ.value[i] = K[i].z; }
    const F = this.heat.post, on = this.hazeOn && F;   // screen kicks ride along with the heat list (fx.heatOut)
    this.packWet(camera, F);
    U.mb.value = on ? F.mb : 0; U.ab.value = on ? F.ab : 0; U.spl.value.set(on ? F.sp : 0, on ? F.sx : 1, on ? F.sy : 0);
    this.heat.length = 0;
  }
  // lens dirt lights up around bright on-screen flashes (explosions, muzzle blasts) as well as the sun
  packGlints(camera) {
    const U = this.cU; let n = 0;
    if (this.flareOn) for (const g of this.glints) {
      if (n >= 4) break;
      _v.set(g.x, g.y, g.z).applyMatrix4(camera.matrixWorldInverse); if (-_v.z < 1) continue;
      _v.set(g.x, g.y, g.z).project(camera); if (Math.abs(_v.x) > 1.3 || Math.abs(_v.y) > 1.3) continue;
      U.dl.value[n].set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5, 0.35, g.k); U.dlC.value[n].copy(g.c); n++;
    }
    for (let i = n; i < 4; i++) U.dl.value[i].w = 0;
    U.dirtOn.value = n > 0 || U.flareK.value > 0.002 ? 1 : 0;
    this.glints.length = 0;
  }
  render(renderer, writeBuffer, readBuffer) {
    const dt = readBuffer.depthTexture;
    this.cU.tColor.value = readBuffer.texture; this.cU.tDepth.value = dt;
    if (this.rayK > 0.004) {
      this.mU.tColor.value = readBuffer.texture; this.mU.tDepth.value = dt;
      renderer.setRenderTarget(this.rtA); this.qMask.render(renderer);
      renderer.setRenderTarget(this.rtB); this.qBlur.render(renderer);
    }
    if (this.cU.aoStr.value > 0) {
      this.oU.tDepth.value = dt;
      renderer.setRenderTarget(this.rtO); this.qAO.render(renderer);
      renderer.setRenderTarget(this.rtO2); this.qAOB.render(renderer);
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.qComp.render(renderer);
  }
  dispose() { this.rtA.dispose(); this.rtB.dispose(); this.qMask.dispose(); this.qBlur.dispose(); this.qComp.dispose(); this.rtO.dispose(); this.rtO2.dispose(); this.qAO.dispose(); this.qAOB.dispose(); }
}

// distant ridge ring: two layers of mesa-like silhouettes far outside the arena, hazed into the horizon colour.
// ridges toward the sun read as dark backlit silhouettes with a bright rim, ridges away from it as warm lit rock.
export function makeRidge(seed = 1) {
  let s = seed >>> 0 || 1; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const pos = [], vh = [], lay = [], idx = [];
  const layers = [[860, 30, 95, 0], [1380, 70, 190, 1]];
  for (const [R, H0, H1, L] of layers) {
    const N = 420, waves = []; for (let k = 0; k < 7; k++) waves.push([1 + Math.floor(rnd() * (3 + k * 5)), rnd() * 6.28, 1 / (1 + k * 0.7)]);
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2; let n = 0, ws = 0;
      for (const [f, ph, w] of waves) { n += Math.sin(a * f + ph) * w; ws += w; }
      n = n / ws * 0.5 + 0.5;
      const mesa = THREE.MathUtils.smoothstep(n, 0.42, 0.58) * 0.72 + n * 0.28 + (rnd() - 0.5) * 0.035;
      const h = H0 + (H1 - H0) * mesa, x = Math.cos(a) * R, z = Math.sin(a) * R;
      pos.push(x, -40, z, x, h, z); vh.push(0, 1); lay.push(L, L);
    }
    for (let i = 0; i < N; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('vh', new THREE.Float32BufferAttribute(vh, 1)); g.setAttribute('lay', new THREE.Float32BufferAttribute(lay, 1));
  g.setIndex(idx);
  const U = { hor: { value: new THREE.Color() }, top: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, vis: { value: 0.8 }, lit: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, fog: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float vh; attribute float lay; varying float vH; varying float vL; varying vec3 vW; void main(){ vH = vh; vL = lay; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 hor; uniform vec3 top; uniform vec3 sunC; uniform vec3 sunDir; uniform float vis; uniform float lit; varying float vH; varying float vL; varying vec3 vW;
      float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){
        vec2 dirH = normalize(vW.xz), sunH = normalize(sunDir.xz + 1e-4);
        float toward = max(dot(dirH, sunH), 0.0), away = max(-dot(dirH, sunH), 0.0);
        float hgt = clamp(vW.y / 190.0, 0.0, 1.0);
        float strata = 0.92 + 0.08 * sin(vW.y * 0.35 + hs(floor(vW.xz / 40.0)) * 6.0);
        vec3 rock = mix(hor, top, 0.25) * mix(0.3, 0.52, vL) * strata;                // backlit: a dark silhouette
        rock += sunC * away * 0.3 * lit * (1.0 - vL * 0.5);                          // front-lit faces warm up
        float rim = smoothstep(0.9, 1.0, vH) * pow(toward, 2.0) * lit;               // bright rim on backlit crests
        rock += sunC * rim * 0.45;
        vec3 c = mix(hor, rock, smoothstep(0.2, 0.7, vH) * (1.0 - 0.3 * vL));       // haze pools at the base and on the far layer
        gl_FragColor = vec4(mix(hor, c, vis * (0.8 + 0.2 * hgt)), 1.0);
      }` }));
  m.frustumCulled = false; m.renderOrder = -5; m.userData.U = U;
  return m;
}

// ------------------------------------------------------------------ impact frame
// anime-style "impact frame" on heavy hits: for a few frames the screen turns to ink — paper-white background, everything
// above the floor and nearer than the hit point becomes a black silhouette, far geometry keeps only its outlines, and a jagged
// burst of spikes is thrown from the hit point along the hit direction. Full strength runs positive -> negative -> positive,
// then fades out through a desaturated frame; the "soft" setting keeps a single positive frame and the fade (no inversion).
// It sits after OutputPass (LDR, display-encoded) and is disabled when idle, so OutputPass renders to screen and it costs nothing.
// grab (right after the scene render, only while an impact is running): r = linear view depth, g = world height, b = sky
const GRAB_FS = `uniform sampler2D tDepth; uniform mat4 projInv; uniform mat4 camWorld; uniform float near, far; varying vec2 vUv;
  void main(){
    float d = texture2D(tDepth, vUv).x;
    vec4 vp = projInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vp /= vp.w;
    gl_FragColor = vec4(-vp.z, (camWorld * vp).y, step(0.99999, d), 1.0);
  }`;
// unit mask: player, enemies and allies drawn alone with their view depth, so only units turn into ink silhouettes
// (buildings stay outlines). Instancing / skinning chunks keep any unit mesh type working with the override.
const MASK_VS = `#include <common>
#include <skinning_pars_vertex>
varying float vZ;
  void main(){
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
  vZ = -mvPosition.z; }`;
const MASKZ_FS = 'varying float vZ; void main(){ gl_FragColor = vec4(vZ, 0.0, 0.0, 1.0); }';
const IMPACT_FS = `uniform sampler2D tColor; uniform sampler2D tGrab; uniform sampler2D tMask;
  uniform vec2 hit; uniform vec2 dir; uniform vec2 res; uniform float aspect, hitZ, str, seed, ph, grow, fade, floorY, soft;
  varying vec2 vUv;
  float lz(vec2 uv){ return texture2D(tGrab, uv).x; }
  float hs(float x){ return fract(sin(x * 127.1 + seed * 311.7) * 43758.5453); }
  float pn(float a, float n){ float x = a * n, i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hs(mod(i, n)), hs(mod(i + 1.0, n)), f); }   // periodic in angle
  float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  void main(){
    vec3 c = texture2D(tColor, vUv).rgb; float l = lum(c);
    if (ph > 3.5) { gl_FragColor = vec4(c, 1.0); return; }
    vec3 gr = texture2D(tGrab, vUv).xyz; float z = gr.x; float wy = gr.y; float sky = gr.z;
    // outlines: relative depth jumps + strong luminance jumps
    vec2 px = 1.25 / res;
    float zl = lz(vUv - vec2(px.x, 0.0)), zr = lz(vUv + vec2(px.x, 0.0));
    float zd = lz(vUv - vec2(0.0, px.y)), zu = lz(vUv + vec2(0.0, px.y));
    float ez = max(max(abs(zl - z), abs(zr - z)), max(abs(zd - z), abs(zu - z))) / max(z, 0.5);
    float edge = smoothstep(0.05, 0.14, ez) * (1.0 - sky);
    float ll = lum(texture2D(tColor, vUv - vec2(px.x, 0.0)).rgb), lr = lum(texture2D(tColor, vUv + vec2(px.x, 0.0)).rgb);
    float ld = lum(texture2D(tColor, vUv - vec2(0.0, px.y)).rgb), lu = lum(texture2D(tColor, vUv + vec2(0.0, px.y)).rgb);
    edge = max(edge, smoothstep(0.28, 0.5, abs(lr - ll) + abs(lu - ld)) * step(floorY, wy) * (1.0 - sky));
    // silhouettes: anything standing above the floor that is not far behind the hit
    float mz = texture2D(tMask, vUv).r;
    float sil = step(0.05, mz) * step(mz, z + 1.0) * step(mz, hitZ + 60.0);   // a unit, not hidden behind scenery
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
    float glow = smoothstep(0.9, 0.99, mx) * smoothstep(0.3, 0.55, mx - mn);   // visors, sparks, fire (bright AND saturated) stay white; white paint does not
    // the burst: jagged spikes around the hit point, longest along the hit direction
    vec2 q = (vUv - hit) * vec2(aspect, 1.0); float r = length(q);
    float a = atan(q.y, q.x) / 6.28318 + 0.5;
    float al = dot(q / max(r, 1e-4), dir);
    float L = str * grow * (0.03 + 0.085 * pow(pn(a, 9.0), 2.2) + 0.17 * pow(pn(a, 31.0), 7.0)) * (1.0 + 1.2 * max(0.0, al) * max(0.0, al));
    float spike = step(r, L);
    float core = step(r, L * 0.33 + 0.012 * str);
    float lines = step(0.83, pn(a, 140.0)) * smoothstep(0.18 * str, 0.75, r) * step(0.5, ph) * (1.0 - step(2.5, ph));   // speed lines on the later frames
    float ink = max(max(sil * (1.0 - glow), edge), max(spike, lines));
    if (ph > 1.5 && ph < 2.5) ink = max(ink * (1.0 - core), 0.0);   // last ink frame: white-hot core inside the burst
    vec3 paper = vec3(0.97, 0.96, 0.93), inkC = vec3(0.025, 0.02, 0.03);
    vec3 o = mix(paper, inkC, clamp(ink, 0.0, 1.0));
    if (ph > 0.5 && ph < 1.5 && soft < 0.5) o = vec3(1.0) - o;   // negative frame
    if (ph > 2.5) {                                          // fade: punchy greyscale back into colour
      o = mix(c, vec3(smoothstep(0.06, 0.92, l)), fade);
    }
    gl_FragColor = vec4(o, 1.0);
  }`;
const IMPACT_SEQ = [0.045, 0.085, 0.125, 0.26];   // end of each phase (s): ink, negative, ink + core, fade
export class ImpactPass extends Pass {
  constructor(atmo) {
    super();
    this.atmo = atmo; this.enabled = false; this.t = 0; this.cool = 0; this.mode = 2; this.cur = 0;
    this.rtG = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.gU = { tDepth: { value: null }, projInv: atmo.cU.projInv, camWorld: atmo.cU.camWorld, near: { value: 0.1 }, far: { value: 1000 } };
    this.rtM = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.maskScene = new THREE.Scene(); this.maskScene.matrixWorldAutoUpdate = false;   // borrows the units; their world matrices are already current
    this.maskScene.overrideMaterial = new THREE.ShaderMaterial({ vertexShader: MASK_VS, fragmentShader: MASKZ_FS, side: THREE.DoubleSide });
    this.roots = null; this.camera = null;   // set by main: () => [Object3D...] of units, and the scene camera
    this.U = { tColor: { value: null }, tGrab: { value: this.rtG.texture }, tMask: { value: this.rtM.texture }, hit: { value: new THREE.Vector2(0.5, 0.5) }, dir: { value: new THREE.Vector2(1, 0) },
      res: { value: new THREE.Vector2(1, 1) }, aspect: { value: 1 }, hitZ: { value: 20 }, str: { value: 1 }, seed: { value: 0 },
      ph: { value: 9 }, grow: { value: 1 }, fade: { value: 1 }, floorY: { value: 0.4 }, soft: { value: 0 } };
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: IMPACT_FS, depthTest: false, depthWrite: false }));
    this.qG = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.gU, vertexShader: VS, fragmentShader: GRAB_FS, depthTest: false, depthWrite: false }));
    // the scene depth is only intact straight after the RenderPass (later passes reuse that target), so a tiny pass placed
    // there copies what the ink needs; add `impact.grabPass` to the composer right after the RenderPass
    const self = this;
    this.grabPass = new (class extends Pass {
      constructor() { super(); this.needsSwap = false; this.enabled = false; }
      render(renderer, writeBuffer, readBuffer) { self.gU.tDepth.value = readBuffer.depthTexture; renderer.setRenderTarget(self.rtG); self.qG.render(renderer); self.drawMask(renderer); }
    })();
    this.count = 0;
  }
  setSize(w, h) { this.U.res.value.set(w, h); this.U.aspect.value = w / Math.max(1, h); this.rtG.setSize(w, h); this.rtM.setSize(w, h); }
  drawMask(renderer) {
    const S = this.maskScene, oc = renderer.getClearColor(_c), oa = renderer.getClearAlpha(), sm = renderer.shadowMap.autoUpdate;
    S.children = this.roots && this.camera ? this.roots() : [];
    renderer.setClearColor(0x000000, 0); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rtM); renderer.clear();
    if (S.children.length) renderer.render(S, this.camera);
    renderer.setClearColor(oc, oa); renderer.shadowMap.autoUpdate = sm; S.children = [];
  }
  // pos / dir: world-space hit point and hit direction; s: 0.6 small kill ... 1.5 boss. Returns false when skipped.
  trigger(camera, pos, wdir, s = 1, floorY = 0.4) {
    if (!this.mode || (this.cool > 0 && s <= this.cur)) return false;
    camera.updateMatrixWorld();
    _v.copy(pos).applyMatrix4(camera.matrixWorldInverse); const z = -_v.z;
    if (z < 0.5) return false;
    _v.copy(pos).project(camera); if (Math.abs(_v.x) > 1.15 || Math.abs(_v.y) > 1.15) return false;
    const u = _v.x * 0.5 + 0.5, v = _v.y * 0.5 + 0.5, A = this.U.aspect.value;
    _v.copy(pos).addScaledVector(wdir, 3).project(camera);
    let dx = (_v.x * 0.5 + 0.5 - u) * A, dy = _v.y * 0.5 + 0.5 - v; const dl = Math.hypot(dx, dy);
    if (dl < 1e-4) { const a = Math.random() * 6.28; dx = Math.cos(a); dy = Math.sin(a); } else { dx /= dl; dy /= dl; }
    const U = this.U; U.hit.value.set(u, v); U.dir.value.set(dx, dy); U.hitZ.value = z; U.str.value = s; U.seed.value = Math.random() * 100;
    this.gU.near.value = camera.near; this.gU.far.value = camera.far; U.floorY.value = floorY; U.soft.value = this.mode === 1 ? 1 : 0;
    this.full = this.mode === 2 && s >= 1.2 && !(this.fullCool > 0); if (this.full) this.fullCool = 2;   // at most one inverting sequence per 2 s
    this.t = 0; this.cur = this.s = s; this.cool = 0.9;   // <= ~3 light/dark flips per second (photosensitivity)
    this.enabled = this.grabPass.enabled = true; this.count++;
    return true;
  }
  tick(dt) {
    this.cool = Math.max(0, this.cool - dt); if (this.cool === 0) this.cur = 0; this.fullCool = Math.max(0, (this.fullCool || 0) - dt);
    if (!this.enabled) return;
    this.t += Math.min(dt, 1 / 30);   // never skip a phase on a slow frame
    // full sequence (ink, negative, ink + core) only for big moments; ordinary heavy hits and the soft setting get a
    // single ink frame with speed lines, so a melee string does not strobe black/white every second
    const t = this.t, S = IMPACT_SEQ, U = this.U, short = !this.full;
    let ph = t < S[0] ? 0 : t < S[1] ? 1 : t < S[2] ? 2 : t < S[3] ? 3 : 9;
    if (short) ph = t < S[0] ? 2 : t < S[3] - 0.04 ? 3 : 9;
    U.ph.value = ph; U.grow.value = short ? 1 : 0.75 + 0.5 * Math.min(1, t / S[2]);
    U.fade.value = ph === 3 ? 1 - THREE.MathUtils.smoothstep(t, short ? S[0] : S[2], short ? S[3] - 0.04 : S[3]) : 1;
    if (ph === 9) this.enabled = this.grabPass.enabled = false;
  }
  render(renderer, writeBuffer, readBuffer) {
    this.U.tColor.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.q.render(renderer);
  }
  dispose() { this.q.dispose(); this.qG.dispose(); this.rtG.dispose(); this.rtM.dispose(); }
}
