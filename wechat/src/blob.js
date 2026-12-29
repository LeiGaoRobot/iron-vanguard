// Soft contact shadows for the low quality tier (no shadow map): one dark disc under every unit near the ground.
import * as THREE from 'three';
const N = 14, pool = [];
let grp = null;
function build(scene) {
  grp = new THREE.Group(); grp.name = 'wxBlob'; scene.add(grp);
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float k; varying vec2 q; void main(){ float r = 1.0 - smoothstep(0.15, 1.0, length(q)); gl_FragColor = vec4(0.0, 0.0, 0.02, r * k); }' }));
    m.visible = false; m.renderOrder = 1; pool.push(m); grp.add(m);
  }
}
export function updateBlobs(G, scene, on) {
  if (!on) { if (grp) grp.visible = false; return; }
  if (!grp) build(scene);
  if (grp.parent !== scene) scene.add(grp);
  grp.visible = true;
  let i = 0;
  const put = (pos, r, grounded) => {
    if (i >= N || !pos) return;
    const y = grounded ? pos.y : 0, k = 0.55 * Math.max(0, 1 - (pos.y - y) / 22); if (k <= 0.02) return;
    const m = pool[i++]; m.visible = true; m.position.set(pos.x, y + 0.07, pos.z); m.scale.setScalar(r * (1 + (pos.y - y) * 0.03)); m.material.uniforms.k.value = k;
  };
  const p = G.player; if (p && p.alive) put(p.pos, 7.5 * (p.scale || 1), p.grounded);
  for (const e of G.enemies || []) if (e.alive && !e.cloaked) { const q = e.pos || e.c; if (q) put(q, e.mech ? 7.5 * (e.mech.scale || 1) : Math.min(16, (e.r || 2) * 2.6), !!(e.mech && e.mech.grounded)); }
  for (; i < N; i++) pool[i].visible = false;
}
