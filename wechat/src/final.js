// Phone version of three's OutputPass: the 3D frame is rendered below screen resolution, so the last pass scales it up with
// edge smoothing (FXAA, on range-compressed colour so bright sky edges smooth too) and a little sharpening. On the low tier,
// where the atmosphere pass is off, it also applies a cheap colour grade and vignette.
import * as THREE from 'three';

const PARS = `
  uniform vec2 px; uniform float gradeK;
  vec3 pk(vec2 u) { vec3 c = texture2D(tDiffuse, u).rgb; return c / (1.0 + max(c.r, max(c.g, c.b))); }
  float lm(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
  vec3 smoothEdges(vec2 uv) {
    vec3 m = pk(uv), a = pk(uv + vec2(-0.5, -0.5) * px), b = pk(uv + vec2(0.5, -0.5) * px), c = pk(uv + vec2(-0.5, 0.5) * px), d = pk(uv + vec2(0.5, 0.5) * px);
    float la = lm(a), lb = lm(b), lc = lm(c), ld = lm(d), l = lm(m);
    float lo = min(l, min(min(la, lb), min(lc, ld))), hi = max(l, max(max(la, lb), max(lc, ld)));
    vec3 o;
    if (hi - lo < max(0.02, hi * 0.1)) {
      o = m + (m - (a + b + c + d) * 0.25) * 0.55;
    } else {
      vec2 dir = vec2((lc + ld) - (la + lb), (la + lc) - (lb + ld));
      float k = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((la + lb + lc + ld) * 0.03, 0.008));
      dir = clamp(dir * k, -6.0, 6.0) * px;
      vec3 A = 0.5 * (pk(uv - dir / 6.0) + pk(uv + dir / 6.0));
      vec3 B = A * 0.5 + 0.25 * (pk(uv - dir * 0.5) + pk(uv + dir * 0.5));
      float lB = lm(B); o = lB < lo || lB > hi ? A : B;
    }
    o = clamp(o, 0.0, 0.995);
    return o / (1.0 - max(o.r, max(o.g, o.b)));
  }
  vec3 cheapGrade(vec3 c, vec2 uv) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 g = c * mix(vec3(0.94, 0.99, 1.08), vec3(1.05, 1.0, 0.94), smoothstep(0.03, 0.8, l));
    g = max(mix(vec3(l), g, 1.14), 0.0); g = 0.18 * pow(g / 0.18, vec3(1.07));
    vec2 q = (uv - 0.5) * vec2(1.0, 0.82); g *= 1.0 - 0.2 * pow(length(q) * 1.32, 2.6);
    return mix(c, g, gradeK);
  }
`;
export function patchOutput(G) {
  const p = G.composer && G.composer.passes.find((q) => q.isOutputPass); if (!p || p.wxPatched) return p;
  p.wxPatched = true;
  p.uniforms.px = { value: new THREE.Vector2(1, 1) }; p.uniforms.gradeK = { value: 0 };
  const fs = p.material.fragmentShader;
  const out = fs.replace('void main() {', PARS + '\nvoid main() {').replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = vec4( cheapGrade( smoothEdges( vUv ), vUv ), 1.0 );');
  if (out.indexOf('cheapGrade( smoothEdges') < 0) { console.warn('OutputPass shader changed, phone upscale not applied'); return p; }
  p.material.fragmentShader = out; p.material.needsUpdate = true;
  return p;
}
