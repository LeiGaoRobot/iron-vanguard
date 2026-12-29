// Ambient light that does not depend on the phone's GPU getting three's environment map right.
// A player's screenshot (2026-12-29) matched the game with scene.environment missing: near-black buildings, ground at half
// brightness. So the map is tested at boot by rendering a white surface lit by nothing else; when that comes out dark it is
// built once more, and if it is still dark the same room light is supplied as a light probe (plain uniforms, no float textures).
import * as THREE from 'three';

export const ENV = { mode: 'map', lum: -1 };   // map | probe; lum: tested brightness (about 0.7 - 1 when healthy)
// RoomEnvironment as L2 spherical harmonics (LightProbeGenerator on a desktop GPU); grey, so one number per coefficient
const SH = [3.8128, 1.7629, 1.6363, 0.279, 0.2171, 1.0862, 1.2138, -0.3469, -0.6342];

function test(renderer, tex) {
  const sc = new THREE.Scene(); sc.environment = tex;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), geo = new THREE.PlaneGeometry(4, 4);
  sc.add(new THREE.Mesh(geo, mat));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10), rt = new THREE.WebGLRenderTarget(4, 4), px = new Uint8Array(64);
  let low = 1;
  try {
    for (const up of [false, true]) {   // facing the horizon, then facing the sky
      const m = sc.children[0]; if (up) { m.rotation.x = -Math.PI / 2; cam.position.set(0, 3, 0); cam.up.set(0, 0, -1); } else cam.position.set(0, 0, 3);
      cam.lookAt(0, 0, 0);
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, 4, 4, px);
      low = Math.min(low, (px[20] + px[21] + px[22]) / 765);
    }
  } finally { renderer.setRenderTarget(null); rt.dispose(); mat.dispose(); geo.dispose(); }
  return low;
}

// metal takes its colour from reflections, which a light probe does not give: read the probe along the reflected direction
function patchSpecular() {
  THREE.ShaderChunk.lights_fragment_maps += `
#if defined( RE_IndirectSpecular ) && defined( USE_LIGHT_PROBES ) && ! defined( USE_ENVMAP )
  radiance += getLightProbeIrradiance( lightProbe, normalize( reflect( - geometryViewDir, geometryNormal ) ) ) * RECIPROCAL_PI;
#endif
`;
}

function useProbe(scene) {
  const p = new THREE.LightProbe(); p.sh.coefficients.forEach((c, i) => c.setScalar(SH[i]));
  scene.environment = null; scene.add(p); patchSpecular();
  scene.onBeforeRender = () => { p.intensity = scene.environmentIntensity; };   // main.js sets this per mission
  ENV.mode = 'probe'; ENV.probe = p;
}

window.__MA_ENV = (renderer, scene, make) => {
  try {
    if (window.__MA_ENV_BREAK) scene.environment = new THREE.Texture();   // the simulator's ?fail=env
    ENV.lum = test(renderer, scene.environment);
    if (ENV.lum < 0.3 && !window.__MA_ENV_BREAK) { scene.environment = make(); ENV.lum = test(renderer, scene.environment); }
    if (ENV.lum < 0.3) useProbe(scene);
  } catch (e) { console.warn('environment test failed:', e && e.message || e); }
};
