// FX lab recipes: each one replays a game effect (or a prototype of a new one) on the lab stage.
// Edit and save: fxlab.html notices the change, re-imports this file and replays the selected recipe.
//
// recipe: { id, name (zh), en, cat, dur (seconds before a loop restarts), play(L) }
// L (the lab context):
//   L.fx            the FX instance (site/fx.js; reloaded too when fx.js changes)
//   L.THREE, L.V(x, y, z)
//   L.muzzle(slot)  world position of the caster's 'R' / 'L' arm muzzle, L.pack = shoulder launch point
//   L.F             focus point on the ground in front of the caster, L.T[i] = target centres (3 dummies)
//   L.dir(a, b)     unit vector a -> b
//   L.at(t, fn)     run fn once at t seconds (sim time) after play
//   L.tick(t0, t1, fn(k, dt, t))   run fn every frame between t0 and t1, k = 0..1
//   L.shot(o)       straight tracer {from, to, speed, color, w, len, onHit(pos, dir)}
//   L.impact(pos, dir, s)          anime impact frame (post.js ImpactPass)
//   L.light(pos, color, intensity, dist, life) = fx.flash
// Recipes run with Math.random seeded when the lab's seed lock is on, so a replay is identical.

import { WEAR_WX } from './kit.js';
const CAT = { sig: ['武器特征 / 受击 / 痕迹 / 天气', 'Signatures, hits, scars, weather'], weapon: ['武器', 'Weapons'], blast: ['爆炸', 'Blasts'], elem: ['电 / 能量', 'Energy'], world: ['环境', 'World'], shield: ['护盾', 'Shields'], death: ['击毁', 'Deaths'], surf: ['表面 / 冲击 / 残影', 'Surfaces & motion'], tele: ['预警 / 受损 / 出场 / 镜头', 'Telegraphs, damage, arrivals, camera'], proto: ['新特效试稿', 'Prototypes'], r7: ['第七轮 · 光照 / 磨损 / 环境 / 镜头', 'Round 7: light, wear, world, lens'] };
export { CAT };

const rnd = (a, b) => a + Math.random() * (b - a);

function hitSparks(L, p, d, color = 0xffc070, n = 7) {
  L.fx.sparks(p, { x: -d.x, y: -d.y + 0.3, z: -d.z }, n, color, 14, 0.7, 0.3, 0.2);
  L.fx.emit('add', { x: p.x, y: p.y, z: p.z, life: 0.06, s0: 1.4, s1: 0.6, c0: 0xfff2d0, c1: color });
}

function burst(L, slot, t0, t1, every, o) {
  const T = o.target || 1;
  for (let t = t0; t < t1; t += every) L.at(t, () => {
    const mp = L.muzzle(slot), tg = L.T[T].clone();
    tg.x += rnd(-o.spread, o.spread); tg.y += rnd(-o.spread, o.spread) * 0.7; tg.z += rnd(-o.spread, o.spread);
    const d = L.dir(mp, tg);
    L.fx.muzzle(mp, d, o.color, o.mz || 1.2);
    L.shot({ from: mp, to: tg, speed: o.speed || 260, color: o.color, w: o.w || 0.2, len: o.len || 6, onHit: (p, dd) => hitSparks(L, p, dd, o.color) });
    L.fx.trauma = Math.min(1, L.fx.trauma + (o.kick || 0.02));
  });
}

// missile with a curved path and a smoke trail
function missile(L, from, to, t0, flight, color = 0xffb060, size = 0.8) {
  const up = L.V(rnd(-4, 4), rnd(8, 13), rnd(-6, 6));
  const p1 = from.clone().add(up), p = L.V(), prev = from.clone(), trail = { d: 0 };
  L.tick(t0, t0 + flight, (k) => {
    const a = 1 - k;   // quadratic bezier
    p.set(a * a * from.x + 2 * a * k * p1.x + k * k * to.x, a * a * from.y + 2 * a * k * p1.y + k * k * to.y, a * a * from.z + 2 * a * k * p1.z + k * k * to.z);
    L.fx.streak(prev, p, 0.35, 0xfff0d0);
    L.fx.emit('add', { x: p.x, y: p.y, z: p.z, life: 0.05, s0: 1.1, c0: color });
    trail.d += prev.distanceTo(p);
    while (trail.d > 0.7) { trail.d -= 0.7; L.fx.emit('smoke', { x: p.x, y: p.y, z: p.z, vx: rnd(-0.4, 0.4), vy: 0.3, vz: rnd(-0.4, 0.4), life: 1.1, s0: 0.9, s1: 2.6, c0: 0xd8d4cc, c1: 0xb8b4ac, a0: 0.45, drag: 1.5 }); }
    prev.copy(p);
  });
  L.at(t0 + flight, () => { L.fx.explosion(to, size); if (to.y < 2) L.fx.decal(to, 3 * size); });
}

export const RECIPES = [
  // ------------------------------------------------------------ weapons (game look, for before / after comparisons)
  { id: 'rifle', name: '步枪连射', en: 'Rifle burst', cat: 'weapon', dur: 1.8,
    play(L) { burst(L, 'R', 0.1, 1.1, 0.11, { color: 0xffd27a, spread: 0.6 }); } },
  { id: 'gatling', name: '加特林扫射', en: 'Gatling', cat: 'weapon', dur: 2,
    play(L) { burst(L, 'L', 0.1, 1.5, 0.045, { color: 0xffc060, spread: 1.1, w: 0.16, len: 5, mz: 1, kick: 0.012, target: 0 }); } },
  { id: 'shotgun', name: '霰弹', en: 'Shotgun', cat: 'weapon', dur: 1.8,
    play(L) {
      for (const t of [0.15, 0.85]) L.at(t, () => {
        const mp = L.muzzle('R'); L.fx.muzzle(mp, L.dir(mp, L.T[1]), 0xffd27a, 2);
        for (let i = 0; i < 9; i++) { const tg = L.T[1].clone().add(L.V(rnd(-2.2, 2.2), rnd(-1.4, 1.4), rnd(-2.2, 2.2))); L.shot({ from: mp, to: tg, speed: 220, color: 0xffd27a, w: 0.14, len: 3.5, onHit: (p, d) => hitSparks(L, p, d, 0xffc070, 4) }); }
        L.fx.trauma = Math.min(1, L.fx.trauma + 0.12);
      });
    } },
  { id: 'missiles', name: '导弹齐射', en: 'Missile salvo', cat: 'weapon', dur: 3.2,
    play(L) { for (let i = 0; i < 6; i++) missile(L, L.pack.clone(), L.T[i % 3].clone().setY(rnd(0.5, 2.5)).add(L.V(rnd(-2, 2), 0, rnd(-2, 2))), 0.1 + i * 0.09, rnd(1.0, 1.35)); } },
  { id: 'railgun', name: '磁轨炮蓄力', en: 'Railgun', cat: 'weapon', dur: 2.6,
    play(L) {
      L.tick(0, 0.9, (k) => {
        const mp = L.muzzle('R');
        L.fx.emit('add', { x: mp.x, y: mp.y, z: mp.z, life: 0.05, s0: 0.6 + k * 1.8, c0: 0x9fc0ff });
        if (Math.random() < 0.6) { const a = rnd(0, 6.28), b = rnd(-1, 1), r = 2.2; const p = L.V(mp.x + Math.cos(a) * r, mp.y + b * r, mp.z + Math.sin(a) * r); L.fx.emit('add', { x: p.x, y: p.y, z: p.z, vx: (mp.x - p.x) * 4, vy: (mp.y - p.y) * 4, vz: (mp.z - p.z) * 4, life: 0.25, s0: 0.25, s1: 0.1, c0: 0xc8dcff, c1: 0x4060ff }); }
      });
      L.at(0.9, () => {
        const mp = L.muzzle('R'), end = L.T[1].clone();
        L.fx.streak(mp, end, 2.2, 0x7a9cff, 0.18); L.fx.streak(mp, end, 0.7, 0xe0f0ff, 0.18);
        L.fx.ring(end, L.dir(end, mp), 0.5, 6, 0.35, 0x7a9cff);
        L.fx.explosion(end, 0.6, 0x7a9cff);
        L.fx.flash(mp, 0x9fc0ff, 30, 26, 0.2);
        L.fx.trauma = Math.min(1, L.fx.trauma + 0.35);
      });
    } },
  { id: 'laser', name: 'LZ-1 光束炮（扫地）', en: 'LZ-1 beam laser (sweep)', cat: 'weapon', dur: 2.6,
    play(L) {
      // same call as combat.js: two beams from the shoulder pods; this one sweeps across the floor then onto a target
      const key = {};
      L.tick(0.1, 2.2, (k, dt, t) => {
        const mp = L.muzzle('R');
        const end = k < 0.55 ? L.V(-2 + k * 22, 0.05, 6 - k * 14) : L.T[1].clone();
        L.fx.beam(key, mp, end, { w: 0.55, color: 0xb02aa0, core: 0xffd8f8, pulse: 0.6, burn: k < 0.55, burnColor: 0xff50d0 });
        if (Math.random() < 0.5) hitSparks(L, end, L.dir(mp, end), 0xff90f0, 2);
      });
    } },
  { id: 'melter', name: 'HL-5 热熔光束（升温）', en: 'HL-5 melt beam (ramp)', cat: 'weapon', dur: 3,
    play(L) {
      const key = {};
      L.tick(0.1, 2.6, (k, dt, t) => {
        const mp = L.muzzle('L'), end = L.T[0].clone(), h = Math.min(1, k * 1.3);
        L.fx.beam(key, mp, end, { w: 0.22 + 0.4 * h, color: h > 0.7 ? 0xffb040 : 0xff6a18, core: 0xfff4e0, pulse: 0.35 + 0.5 * h });
        if (Math.random() < 0.3 + 0.5 * h) hitSparks(L, end, L.dir(mp, end), 0xffc060, 2);
      });
    } },
  { id: 'shrink', name: 'SR-1 缩放射线', en: 'SR-1 shrink ray', cat: 'weapon', dur: 2,
    play(L) {
      const key = {};
      L.tick(0.1, 1.7, (k, dt, t) => { const mp = L.muzzle('R'); L.fx.beam(key, mp, L.T[2].clone(), { w: 0.32, color: 0x8a28ff, core: 0xf4dcff, pulse: 0.9 }); });
    } },
  { id: 'tractor', name: 'TB-3 牵引光束', en: 'TB-3 tractor beam', cat: 'weapon', dur: 2.4,
    play(L) {
      const key = {};
      L.tick(0.1, 2.1, (k, dt, t) => { const mp = L.muzzle('L'), tp = L.T[0].clone().add(L.V(-k * 4, 1 + Math.sin(t * 4) * 0.3, 0)); L.fx.beam(key, mp, tp, { w: 0.34, color: 0x40ffc0, core: 0xd8fff0, pulse: 0.2, wobble: 0.45 }); });
    } },
  { id: 'repair', name: '维修光束', en: 'Repair beam', cat: 'weapon', dur: 2,
    play(L) {
      const key = {};
      L.tick(0.1, 1.7, (k, dt, t) => { L.fx.beam(key, L.T[2].clone(), L.T[1].clone(), { w: 0.2, color: 0x40ff80, core: 0xe0fff0, pulse: 0.8, wobble: 0.15 }); });
    } },
  { id: 'saber', name: '光束剑斩击', en: 'Beam sword slash', cat: 'weapon', dur: 1.6,
    play(L) {
      // same call as combat.js bladeLunge: the arc pivots on the mech centre, R = blade range x 0.85, side alternates
      const up = L.V(0, 1, 0), fwd = L.V(1, 0, 0), right = L.V().crossVectors(fwd, up).normalize(), R = 7.5 * 0.85;
      for (const [t, side] of [[0.15, 1], [0.75, -1]]) L.at(t, () => {
        const oc = L.caster.clone().add(L.V(0, 3, 0));
        L.fx.slash({ c: oc, fwd, right, up, R, side, tilt: side * 0.45, color: 0x48d8ff, core: 0xf0ffff });
      });
    } },
  // ------------------------------------------------------------ shields
  { id: 'dome', name: '穹盾受击 → 击破', en: 'Warden dome hits -> break', cat: 'shield', dur: 3.4,
    play(L) {
      const c = L.F.clone().add(L.V(4, 0, -1)), R = 9;
      const dome = L.add(new L.THREE.Mesh(new L.THREE.SphereGeometry(R, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), new L.THREE.MeshBasicMaterial({ color: 0xffa63a, transparent: true, opacity: 0.08, blending: L.THREE.AdditiveBlending, depthWrite: false, side: L.THREE.DoubleSide })));
      dome.position.copy(c); dome.traverse((m) => { m.userData.labOwn = true; });
      for (let i = 0; i < 9; i++) L.at(0.1 + i * 0.22, () => {
        const mp = L.muzzle(i % 2 ? 'L' : 'R'), d = L.dir(mp, c.clone().add(L.V(0, 3 + Math.random() * 2, (Math.random() - 0.5) * 6)));
        // where the shot meets the dome
        const o = L.V().subVectors(mp, c), b = o.dot(d), q = o.lengthSq() - R * R, tt = -b - Math.sqrt(Math.max(0, b * b - q));
        const hp = mp.clone().addScaledVector(d, tt), n = L.V().subVectors(hp, c).normalize();
        L.shot({ from: mp, to: hp, speed: 300, color: 0xffd27a, w: 0.2, len: 6, onHit: () => { L.fx.shieldHit(hp, n, 2.6, 0xffa63a); L.fx.sparks(hp, n, 4, 0xffc070, 12, 1, 0.25, 0.25); } });
      });
      L.at(2.3, () => { dome.visible = false; L.fx.shieldBreak(c, R, 0xffa040, { hemi: true }); });
    } },
  { id: 'bulwark', name: '护盾坦克正面盾', en: 'Bulwark front shield', cat: 'shield', dur: 2.8,
    play(L) {
      const c = L.T[0].clone(), fwd = L.V(-1, 0, 0);
      for (let i = 0; i < 7; i++) L.at(0.1 + i * 0.2, () => {
        const hp = c.clone().addScaledVector(fwd, 4).add(L.V(0, (Math.random() - 0.3) * 2, (Math.random() - 0.5) * 3));
        L.shot({ from: L.muzzle('R'), to: hp, speed: 300, color: 0xffd27a, w: 0.2, len: 6, onHit: () => L.fx.shieldHit(hp, fwd, 1.8, 0x60d8ff, 0.4) });
      });
      L.at(1.8, () => L.fx.shieldBreak(c, 4.1, 0x60d8ff, { dir: fwd, arc: 1.05, h: 1.9 }));
    } },
  { id: 'aegis', name: '神盾护盾受击', en: 'Aegis shield hit', cat: 'shield', dur: 1.6,
    play(L) {
      const c = L.caster.clone().add(L.V(0, 3, 0));
      for (let i = 0; i < 4; i++) L.at(0.1 + i * 0.25, () => { const d = L.V(Math.cos(i * 1.7), 0.2, Math.sin(i * 1.7)).normalize(); L.fx.shieldHit(c.clone().addScaledVector(d, 3.4), d, 2, 0x6ab8ff, 0.45); });
    } },
  // ------------------------------------------------------------ death
  { id: 'breakup', name: '敌方机甲解体', en: 'Enemy mech breakup', cat: 'death', dur: 6,
    play(L) {
      const p = L.F.clone().add(L.V(5, 0, -2)), m = L.mech(p, Math.PI / 2, { palette: 'specter' });
      for (let i = 0; i < 4; i++) L.at(0.1 + i * 0.25, () => L.fx.explosion(p.clone().add(L.V((Math.random() - 0.5) * 3, 2 + Math.random() * 4, (Math.random() - 0.5) * 3)), 0.6));
      L.at(1.2, () => { L.fx.explosion(p.clone().setY(3.5), 2.4); L.fx.breakup(m.root, { n: 22, power: 1.2, chain: 4 }); m.root.parent && m.root.parent.remove(m.root); });
    } },
  { id: 'wrecks', name: '步行机跪倒 / 炮台倾倒', en: 'Kneel & topple deaths', cat: 'death', dur: 3,
    play(L) {
      const w = L.prop('E_Walker', L.V(1, 0, 8), Math.PI / 2), t = L.prop('E_Turret', L.V(9, 0, 3));
      L.at(0.2, () => { L.fx.explosion(L.V(1, 2.5, 8), 0.55); L.fx.wreck(w, { mode: 'kneel', T: 0.75, hold: 0.55, dx: 0.3, dz: 1, done: () => { L.fx.breakup(w, { n: 12, power: 0.8 }); L.fx.explosion(L.V(1, 1.5, 8.6), 1.2); } }); });
      L.at(0.5, () => { L.fx.explosion(L.V(9, 1.8, 3), 0.55); L.fx.wreck(t, { mode: 'topple', T: 0.8, hold: 0.35, dx: 1, dz: -0.3, done: () => L.fx.explosion(L.V(10, 1, 2.7), 0.95) }); });
    } },
  { id: 'breakup_s', name: '步行机解体', en: 'Walker breakup', cat: 'death', dur: 5,
    play(L) {
      const p = L.T[0].clone().setY(0), o = L.prop('E_Walker', p, Math.PI / 2);
      L.at(0.2, () => { L.fx.explosion(p.clone().setY(2), 1.3); L.fx.breakup(o, { n: 12, power: 0.9, chain: 1 }); o.parent && o.parent.remove(o); });
    } },
  // ------------------------------------------------------------ blasts
  { id: 'boom_s', name: '小爆炸', en: 'Small blast', cat: 'blast', dur: 2.5, play(L) { L.at(0.1, () => L.fx.explosion(L.F.clone().setY(0.8), 0.6)); } },
  { id: 'boom_m', name: '爆炸 + 焦痕', en: 'Blast + scorch', cat: 'blast', dur: 3.5,
    play(L) { L.at(0.1, () => { const p = L.F.clone().setY(1); L.fx.explosion(p, 1.2); L.fx.decal(p, 4); }); } },
  { id: 'boom_l', name: '头目殉爆', en: 'Boss death', cat: 'blast', dur: 5,
    play(L) {
      for (let i = 0; i < 5; i++) L.at(0.1 + i * 0.22, () => L.fx.explosion(L.F.clone().add(L.V(rnd(-4, 4), rnd(1, 5), rnd(-4, 4))), rnd(0.6, 1)));
      L.at(1.3, () => { const p = L.F.clone().setY(2); L.fx.explosion(p, 2.4); L.fx.decal(p, 8); L.fx.crack(L.F.clone(), 7, 0xff7a30, 1); L.fx.debris(p, 20, 1.2, 18, 0.6); });
    } },
  { id: 'orbital', name: '轨道打击', en: 'Orbital strike', cat: 'blast', dur: 3.6,
    play(L) {
      const g = L.F.clone().setY(0);
      L.at(0, () => L.fx.warn(g, 9, 1.4));
      L.tick(1.4, 2.0, (k) => { const w = 6 * (1 - k * 0.7); L.fx.streak(g.clone().setY(90), g, w, 0xffc070); L.fx.streak(g.clone().setY(90), g, w * 0.35, 0xffffff); });
      L.at(1.4, () => { L.fx.explosion(g.clone().setY(1), 2.4, 0x9fe8ff); L.fx.ring(g, null, 1, 14, 0.5, 0x9fe8ff); L.fx.decal(g, 7); L.fx.crack(g, 9, 0x7fe0ff, 1); L.fx.shards(g, { n: 10, r: 8, h: 2.4 }); L.fx.trauma = Math.min(1, L.fx.trauma + 0.5); });
    } },
  { id: 'impact', name: '冲击帧', en: 'Impact frame', cat: 'blast', dur: 2.6,
    play(L) { L.at(0.2, () => { const p = L.T[1].clone(); L.fx.explosion(p, 1.2); L.impact(p, L.dir(L.caster, p), 1.3); }); } },
  { id: 'pound', name: '俯冲重击落地', en: 'Ground pound', cat: 'blast', dur: 3,
    play(L) {
      // combat.js poundLand at 14 m drop: radius 7, blue-white rings + slam with rock slabs
      const at = L.F.clone().setY(0.3), R = 7;
      L.at(0.15, () => {
        L.fx.ring(at, null, 1, R, 0.45, 0x80c8ff); L.fx.ring(at, null, 1, R * 0.6, 0.3, 0xe0f4ff); L.fx.sparks(at, null, 30, 0xc8e0ff, 18, 1, 0.45, 0.3);
        L.fx.emit('add', { x: at.x, y: at.y + 0.5, z: at.z, vy: 1, life: 0.5, s0: R * 0.6, s1: R * 1.4, c0: 0xc0d8f0, c1: 0x404858 });
        L.fx.slam(L.F.clone(), { r: R, color: 0x9fd0ff, ring: false });
      });
    } },
  { id: 'stomp', name: '巨像踩踏', en: 'Colossus stomp', cat: 'blast', dur: 4,
    play(L) {
      const gp = L.F.clone().setY(0);
      L.at(0, () => L.fx.warn(gp, 22, 1.3));
      L.at(1.3, () => { L.fx.ring(gp, null, 2, 26, 0.6, 0xff8a40); L.fx.ring(gp, null, 1, 13, 0.4, 0xffc080); L.fx.dust(gp, 8, 6, 20); L.fx.slam(gp, { r: 12, n: 20, color: 0xff7a30, ring: false }); L.fx.trauma = 1; });
    } },
  { id: 'seismic', name: '震地波', en: 'Quake driver', cat: 'blast', dur: 2.6,
    play(L) {
      // combat.js updateSeismic: three waves at 30 m/s, a pair of rock slabs every 2.4 m
      for (const a of [-0.2, 0, 0.2]) {
        const ux = Math.cos(a), uz = Math.sin(a), w = { d: 0, acc: 0 };
        L.tick(0.1, 0.1 + 36 / 30, (k, dt) => {
          w.d += 30 * dt; w.acc += 30 * dt; const x = L.caster.x + 3 + ux * w.d, z = L.caster.z + uz * w.d;
          if (Math.random() < 0.9) L.fx.emit('smoke', { x: x + rnd(-0.8, 0.8), y: 0.4, z: z + rnd(-0.8, 0.8), vy: rnd(3, 6), vx: ux * 3, vz: uz * 3, life: 0.8, s0: 1.2, s1: 2.8, c0: 0x8a7558, a0: 0.55 });
          if (w.acc > 2.4) { w.acc -= 2.4; L.fx.shards(L.V(x, 0, z), { n: 2, r: 1.2, h: 1.9, kind: 'rock', lean: 0.6 }); }
        });
      }
    } },
  { id: 'icewall', name: '冰墙', en: 'Ice wall', cat: 'world', dur: 3,
    play(L) {
      // combat.js IW-1: five pillars in a row; each erupts with a crystal burst at its base
      for (let i = 0; i < 5; i++) L.at(0.1 + i * 0.04, () => L.fx.iceBurst(L.V(L.F.x - 3, 0, L.F.z - 6 + i * 3), { r: 1.6, n: 5, h: 2.6 }));
    } },
  { id: 'crystal', name: '冰晶破土（试稿）', en: 'Crystal eruption (proto)', cat: 'proto', dur: 3,
    play(L) {
      L.at(0.1, () => { L.fx.shards(L.V(L.caster.x + 4, 0, L.caster.z), { kind: 'ice', dir: L.V(1, 0, 0), len: 16, n: 16, speed: 45, h: 3.2, spread: 1.4 }); });
      L.at(0.45, () => { L.fx.iceBurst(L.F.clone(), { r: 3.2, n: 12, h: 5.5 }); L.fx.crack(L.F.clone(), 5, 0x7fd0ff, 0.8); });
    } },
  // ------------------------------------------------------------ energy
  { id: 'chain', name: '电弧连锁', en: 'Arc chain', cat: 'elem', dur: 1.6,
    play(L) {
      L.tick(0.1, 0.55, (k, dt, t) => {
        if (((t * 20) | 0) === (((t - dt) * 20) | 0)) return;   // re-jag 20 times a second
        let from = L.muzzle('R');
        for (let i = 0; i < 3; i++) { L.fx.lightning(from, L.T[i], 0x9ff6ff, i === 0 ? 0.4 : 0.3); from = L.T[i]; }
      });
      L.at(0.1, () => { for (const p of L.T) { L.fx.sparks(p, null, 10, 0x9ff6ff, 14, 1, 0.3, 0.24); L.fx.flash(p, 0x9ff6ff, 12, 14, 0.3); } });
    } },
  { id: 'storm', name: '落雷', en: 'Storm bolt', cat: 'elem', dur: 2.4,
    play(L) {
      // combat.js boltFx: a bolt that lands on the ground leaves a charged crack
      const to = L.F.clone().setY(0), from = to.clone().add(L.V(rnd(-6, 6), 70, rnd(-6, 6)));
      L.at(0.2, () => L.fx.strike(from, to, { big: true, ground: true }));
      L.at(0.34, () => L.fx.lightning(from, to, 0xd8f2ff, 0.7, 0.18, 5));
    } },
  { id: 'emp', name: '电磁脉冲', en: 'EMP', cat: 'elem', dur: 2,
    play(L) {
      const c = L.caster.clone().setY(2.5);
      L.at(0.1, () => { L.fx.ring(c.clone().setY(0.3), null, 1, 26, 0.5, 0x7ad8ff); L.fx.ring(c.clone().setY(0.6), null, 0.5, 14, 0.35, 0xbfeaff); L.fx.flash(c, 0x7ad8ff, 40, 34, 0.3); });
      L.tick(0.1, 0.5, () => { if (Math.random() < 0.5) { const a = rnd(0, 6.28), r = rnd(6, 24); L.fx.lightning(c, L.V(c.x + Math.cos(a) * r, rnd(0.3, 4), c.z + Math.sin(a) * r), 0x9fe8ff, 0.25, 0.1, 1.4); } });
    } },
  // ------------------------------------------------------------ world
  { id: 'fire', name: '燃烧区', en: 'Burning ground', cat: 'world', dur: 4,
    play(L) {
      L.tick(0, 3.2, () => {
        for (let i = 0; i < 3; i++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 4; L.fx.emit('add', { x: L.F.x + Math.cos(a) * r, y: 0.3, z: L.F.z + Math.sin(a) * r, vy: rnd(2, 4), life: rnd(0.4, 0.8), s0: rnd(1.2, 2.2), s1: 0.3, c0: 0xffa040, c1: 0x801a04, a0: 0.7, drag: 1 }); }
        if (Math.random() < 0.3) L.fx.smoke(L.F.clone().setY(2), 1, 2.4, 2.2, 0x46423e, 2.5, 0.5);
        if (Math.random() < 0.15) L.fx.flash(L.F.clone().setY(1.5), 0xff7a30, 8, 18, 0.25);
      });
    } },
  { id: 'debris', name: '碎片飞溅', en: 'Debris', cat: 'world', dur: 4, play(L) { L.at(0.1, () => { const p = L.F.clone().setY(1.5); L.fx.debris(p, 18, 1, 16, 0.6); L.fx.dust(L.F, 12, 2.6, 10); }); } },
  { id: 'dust', name: '落地扬尘', en: 'Landing dust', cat: 'world', dur: 2, play(L) { L.at(0.1, () => { L.fx.dust(L.caster, 10, 2.6, 9); L.fx.ring(L.caster.clone().setY(0.2), null, 1, 5, 0.4, 0xd8d0c0); }); } },
  // ------------------------------------------------------------ next tier: surfaces, sprays, shockwaves, motion
  { id: 'surfaces', name: '弹着面材质', en: 'Hits by surface', cat: 'surf', dur: 2.6,
    play(L) {
      const S = [['concrete', 0x9a958c], ['soft', 0xc8a878], ['snow', 0], ['water', 0], ['ice', 0], ['lava', 0]], up = L.V(0, 1, 0);
      S.forEach(([surf, col], i) => {
        const g = L.V(5 + (i - 2.5) * 2.9, 0, 2.5 + (i - 2.5) * 2.1);   // a row across the close-up view
        for (let t = 0.1 + i * 0.06; t < 2.1; t += 0.3) L.at(t, () => {
          const mp = L.muzzle('R'), tg = g.clone(); tg.x += rnd(-0.4, 0.4); tg.z += rnd(-0.4, 0.4);
          L.shot({ from: mp, to: tg, speed: 260, color: 0xffd27a, w: 0.2, len: 6, onHit: (p) => L.fx.surfHit(p, up, surf, { k: 1, col, wy: 0 }) });
        });
      });
    } },
  ...[['water', '水柱', 'Blast in water'], ['snow', '雪地爆炸', 'Blast in snow'], ['soft', '沙地爆炸', 'Blast in sand'], ['lava', '熔岩爆炸', 'Blast in lava'], ['ice', '冰面爆炸', 'Blast on ice']].map(([surf, zh, en]) => ({
    id: 'gb_' + surf, name: zh, en, cat: 'surf', dur: 3.4,
    play(L) { L.at(0.2, () => { const p = L.F.clone().setY(0.4); L.fx.explosion(p, 1.3); L.fx.groundBurst(L.F.clone().setY(0), 1.3, surf, { col: 0xc8a878, wy: 0 }); }); },
  })),
  { id: 'shock', name: '冲击波扭曲', en: 'Shockwave', cat: 'surf', dur: 2.4,
    play(L) {
      L.at(0.2, () => { L.fx.explosion(L.F.clone().setY(1.5), 1.8); });
      L.at(1.2, () => { const c = L.caster.clone().setY(2.5); L.fx.ring(c.clone().setY(0.3), null, 1, 26, 0.5, 0x7ad8ff); L.fx.flash(c, 0x7ad8ff, 40, 34, 0.3); L.fx.shock(c, 28, { life: 0.5, s: 0.45, w: 0.14 }); });
    } },
  { id: 'flamer', name: '火焰喷射 · 焦痕', en: 'Flamethrower', cat: 'surf', dur: 3,
    play(L) {
      L.tick(0.1, 2.4, (k, dt, t) => {
        const mp = L.muzzle('R'), tg = L.F.clone(); tg.z += Math.sin(t * 2.2) * 6; tg.y = 0;
        const d = L.dir(mp, tg), dist = mp.distanceTo(tg);
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * 0.42, p = mp.clone().addScaledVector(d, dist * a / 0.42 * 0.98);
          L.fx.emit('add', { x: p.x + rnd(-0.3, 0.3), y: p.y + rnd(-0.2, 0.3), z: p.z + rnd(-0.3, 0.3), vx: d.x * 12, vy: d.y * 12 + 1, vz: d.z * 12, life: 0.11, s0: 0.5 + a * 6, s1: 0.8 + a * 7.5, c0: a < 0.12 ? 0xffe6a8 : 0xffa040, c1: 0xff3a10 });
        }
        if (Math.random() < 0.3) L.fx.heat.push({ x: tg.x, y: 1, z: tg.z, r: 2.5, s: 0.06, sz: 0.2, t: 0, life: 0.35 });
        if (Math.random() < 0.06) L.fx.emit('add', { x: tg.x, y: 0.5, z: tg.z, vx: rnd(-1.5, 1.5), vy: rnd(2, 5), vz: rnd(-1.5, 1.5), grav: -2, drag: 1.2, life: 0.8, s0: 0.16, s1: 0.06, c0: 0xffd080, c1: 0xff4010 });
        L.fx.emit('add', { x: tg.x, y: 0.4, z: tg.z, vy: 1.5, life: 0.25, s0: 1.4, s1: 2.4, c0: 0xffa040, c1: 0xff3010 });
        L.fx.scorch(tg, 1.15);
      });
    } },
  { id: 'hose', name: '高压水炮', en: 'Water cannon', cat: 'surf', dur: 2.6,
    play(L) {
      const up = L.V(0, 1, 0);
      L.tick(0.1, 2.2, (k, dt, t) => {
        const mp = L.muzzle('R'), tg = L.F.clone(); tg.z += Math.sin(t * 1.6) * 4; tg.y = 0;
        const d = L.dir(mp, tg), dist = mp.distanceTo(tg);
        for (let i = 0; i < 4; i++) {
          const a = Math.random(), p = mp.clone().addScaledVector(d, dist * a);
          L.fx.emit('add', { x: p.x, y: p.y, z: p.z, vx: d.x * 6, vy: d.y * 6, vz: d.z * 6, life: 0.1, s0: 0.55 + a * 1.2, s1: 0.8 + a * 1.5, c0: 0xe0f6ff, c1: 0x3a8cff });
          L.fx.emit('smoke', { x: p.x, y: p.y, z: p.z, vx: d.x * 30, vy: d.y * 30, vz: d.z * 30, grav: 11, life: 0.09, s0: 0.3 + a * 0.6, s1: 0.45 + a, c0: 0xf4faff, c1: 0xd4e6f4, a0: 0.75, a1: 0.3 });
        }
        if (Math.random() < 0.5) L.fx.surfHit(tg, up, 'water', { k: 0.55, wy: 0.05 });
      });
    } },
  { id: 'dash', name: '急闪残影 · 推进尾迹', en: 'Quick boost', cat: 'surf', dur: 2.4,
    play(L) {
      const m = L.mech(L.caster.clone().add(L.V(6, 0, -14)), 0); let t0 = 0;
      L.tick(0, 2.0, (k, dt, t) => {
        const qb = (t > 0.15 && t0 === 0) || (t > 1.05 && t0 === 1); if (qb) t0++;
        m.update(dt, { mx: 0, mz: t < 1 ? 1 : -1, boost: true, qboost: qb, aimYaw: Math.PI, aimPitch: 0 });
        m.root.updateMatrixWorld(true);
      });
    } },
  { id: 'blinkfx', name: '跃迁残影', en: 'Blink afterimage', cat: 'surf', dur: 2,
    play(L) {
      const p0 = L.caster.clone().add(L.V(8, 0, -8)), m = L.mech(p0, -Math.PI / 2);
      L.at(0.4, () => {
        m.root.updateMatrixWorld(true); L.fx.ghost(m.root, { color: 0x7a9cff, life: 0.42, a: 1.1 });
        const a = p0.clone().setY(2.5); m.root.position.z += 16; const b = m.root.position.clone().setY(2.5);
        L.fx.streak(a, b, 2.2, 0x7a9cff, 0.18); L.fx.streak(a, b, 0.7, 0xe0f0ff, 0.18);
        L.fx.flash(a, 0x7a9cff, 30, 26, 0.25); L.fx.ring(p0.clone().setY(0.2), null, 1, 7, 0.35, 0x7a9cff);
      });
    } },
  // ---- round 4: telegraphs, damage states, arrivals, ground contact, screen kicks
  { id: 'warns', name: '地面预警 · 五种类型', en: 'Telegraphs', cat: 'tele', dur: 2.6,
    play(L) {
      const kinds = [undefined, 'fire', 'elec', 'ice', 'void'];
      kinds.forEach((k, i) => L.at(i * 0.08, () => L.fx.warn(L.V(-2 + i * 7, 0, 4 + (i % 2) * 6), 3.2, 2.2, k)));
    } },
  { id: 'charge', name: '敌人蓄力', en: 'Wind-up glow', cat: 'tele', dur: 2.2,
    play(L) {
      const cols = [0xff6040, 0xb060ff, 0x60e0ff];
      L.tick(0, 1.4, (k) => L.T.forEach((t, i) => L.fx.charge(t, 1 + i * 0.4, cols[i], k)));
      L.at(1.4, () => L.T.forEach((t, i) => { L.fx.flash(t, cols[i], 60, 20, 0.2); L.fx.ring(t, null, 0.3, 4, 0.3, cols[i]); }));
    } },
  { id: 'damaged', name: '受损冒烟 · 起火', en: 'Damage states', cat: 'tele', dur: 3,
    play(L) { L.tick(0, 3, (k, dt) => L.T.forEach((t, i) => L.fx.damaged(t, [0.25, 0.6, 1][i], 1.6, dt))); } },
  { id: 'mechdeath', name: '机甲阵亡', en: 'Mech death', cat: 'tele', dur: 3.4,
    play(L) {
      const m = L.mech(L.F.clone(), -0.6);
      L.at(0.3, () => { m.root.updateMatrixWorld(true); L.fx.mechDeath(m.root, L.F.clone().setY(3), { gy: 0 }); });
    } },
  { id: 'spawnin', name: '出场 · 光柱 / 跃迁 / 头目', en: 'Spawn-in', cat: 'tele', dur: 2.4,
    play(L) {
      const w = L.prop('E_Walker', L.V(2, 0, 8)), d = L.prop('E_Drone', L.V(12, 7, 2)), b = L.mech(L.V(-4, 0, -4), 0.4);
      L.at(0.1, () => L.fx.spawnIn(w, L.V(2, 2.5, 8), 'beam', 0xff5a3a, 0));
      L.at(0.5, () => L.fx.spawnIn(d, L.V(12, 7, 2), 'warp', 0xff5a3a, 0));
      L.at(0.9, () => { b.root.updateMatrixWorld(true); L.fx.spawnIn(b.root, L.V(-4, 3, -4), 'boss', 0xff4a30, 0); });
    } },
  { id: 'warpout', name: '撤离', en: 'Warp-out', cat: 'tele', dur: 1.6,
    play(L) { const w = L.prop('E_Walker', L.V(5, 0, 4)); L.at(0.2, () => { w.updateMatrixWorld(true); L.fx.warpOut(w, L.V(5, 2.5, 4), 0x6fa8ff); w.visible = false; }); } },
  { id: 'downwash', name: '悬停下洗 · 涉水尾迹', en: 'Downwash & wakes', cat: 'tele', dur: 3,
    play(L) {
      const env0 = L.fx.env;
      const a = L.mech(L.V(0, 0, 6), 0), b = L.mech(L.V(10, 0, -2), -1.2);
      const sand = { surf: 'soft', col: 0xc8a070 };
      L.fx.env = { ground: () => 0, surf: () => sand, water: { on: false } };
      L.tick(0, 2.8, (k, dt, t) => {
        a.pos.y = 3.2 + Math.sin(t * 2) * 0.6; a.grounded = false; a.hoverLv = 1; a.thrustLv = 0; a.vel.set(0, 0, 0); a.root.updateMatrixWorld(true);
        L.fx.env.water = { on: false }; L.fx.mechTick(a, dt);
        b.pos.z = -2 + t * 9; b.pos.y = 0; b.grounded = true; b.hoverLv = 0; b.thrustLv = 0; b.vel.set(0, 0, 9); b.root.updateMatrixWorld(true);
        L.fx.env.water = { on: true, y: 0.9 }; L.fx.mechTick(b, dt);
      });
      L.at(2.9, () => { L.fx.env = env0; });
    } },
  { id: 'screen', name: '镜头: 模糊 / 色差 / 分离', en: 'Screen kicks', cat: 'tele', dur: 2.4,
    play(L) {
      L.at(0.1, () => L.fx.kickBlur(1));
      L.at(0.9, () => L.fx.kickAb(1.1));
      L.at(1.7, () => L.fx.kickSplit(1));
    } },
  // ---- round 5: weapon signatures, hit reactions, scars, failing lights, weather on the armour
  { id: 'sigs', name: '命中特征 · 五类武器', en: 'Hit signatures', cat: 'sig', dur: 2.8,
    play(L) {
      const S = [['kin', 0xffd27a], ['en', 0xff3050], ['ice', 0x9fe8ff], ['acid', 0x90ff30], ['elec', 0x7fe8ff]], up = L.V(0, 1, 0);
      S.forEach(([sig, col], i) => {
        const g = L.V(5 + (i - 2) * 3.2, 0, 2.5 + (i - 2) * 2.3);
        for (let t = 0.1 + i * 0.05; t < 1.6; t += 0.32) L.at(t, () => {
          const mp = L.muzzle('R'), tg = g.clone(); tg.x += rnd(-0.3, 0.3); tg.z += rnd(-0.3, 0.3);
          L.shot({ from: mp, to: tg, speed: 260, color: col, w: 0.2, len: 6, onHit: (p, d) => { L.fx.surfHit(p, up, 'concrete', { k: 1 }); L.fx.hitSig(sig, p, up, { v: L.V(d.x * 200, d.y * 200, d.z * 200), col }); } });
        });
      });
    } },
  { id: 'sigs_close', name: '命中特征 · 近看', en: 'Hit signatures (close)', cat: 'sig', dur: 2.4,
    play(L) {
      const S = [['kin', 0xffd27a], ['en', 0xff3050], ['ice', 0x9fe8ff], ['acid', 0x90ff30], ['elec', 0x7fe8ff]], up = L.V(0, 1, 0);
      S.forEach(([sig, col], i) => [0.15, 0.7, 1.25].forEach((t) => L.at(t + i * 0.03, () => {
        const p = L.V(-3.4 + i * 1.15 + rnd(-0.15, 0.15), 0, 4.6 + rnd(-0.3, 0.3));
        L.fx.surfHit(p, up, 'concrete', { k: 0.8 }); L.fx.hitSig(sig, p, up, { v: L.V(rnd(-60, 60), -120, -160), col });
      })));
    } },
  { id: 'gpu', name: 'GPU 火花 / 余烬', en: 'GPU sparks & embers', cat: 'sig', dur: 2.6,
    play(L) {
      L.at(0.1, () => L.fx.gburst(L.F.clone().setY(1.5), 900, { dir: { x: 0, y: 0.7, z: 0 }, spread: 1, speed: 18, up: 4, life: 1.9, size: 0.17, c0: 0xffe0a0, c1: 0xb02a06, grav: 15, drag: 0.7 }));
      L.at(0.6, () => L.fx.gburst(L.T[1].clone(), 500, { dir: { x: -1, y: 0.3, z: 0 }, spread: 0.5, speed: 30, life: 0.8, size: 0.12, c0: 0xfff4d0, c1: 0xffa040, grav: 20, drag: 2 }));
      L.at(1.1, () => L.fx.gburst(L.T[2].clone(), 400, { spread: 1, speed: 10, life: 1.6, size: 0.14, c0: 0xc0f0ff, c1: 0x3070ff, grav: 3, drag: 1.5, land: false }));
    } },
  { id: 'wallbreak', name: '墙体崩落 · 碎块 / 粉尘 / 玻璃', en: 'Wall break', cat: 'sig', dur: 4,
    play(L) {
      const wall = new L.THREE.Mesh(new L.THREE.BoxGeometry(16, 12, 1), new L.THREE.MeshStandardMaterial({ color: 0x8e8a84, roughness: 0.9 }));
      wall.position.set(9, 6, -4); wall.castShadow = wall.receiveShadow = true; L.add(wall);
      const n = { x: 0, y: 0, z: 1 };
      L.at(0.2, () => { const p = L.V(6, 5, -3.4); L.fx.explosion(p, 1.3); L.fx.scar(L.V(6, 5, -3.49), L.V(0, 0, 1), 2.6); L.fx.rubble(p, 8, { dir: n, size: 0.75, speed: 7.6, color: 0x8e8a82, floor: 0 }); L.fx.dustFall(p, n, 2.8, 0.9); L.fx.glass(p, 60, n); });
      L.at(1.4, () => { const p = L.V(12, 2.2, -3.4); L.fx.explosion(p, 1); L.fx.rubble(p, 6, { dir: n, size: 0.65, speed: 7, color: 0x8e8a82, floor: 0 }); L.fx.dustFall(p, n, 2.5, 0.8); });
    } },
  { id: 'collapse', name: '头目倒下 · 建筑崩落', en: 'Boss-death collapse', cat: 'sig', dur: 5,
    play(L) {
      const b = new L.THREE.Mesh(new L.THREE.BoxGeometry(12, 16, 10), new L.THREE.MeshStandardMaterial({ color: 0x7c7a78, roughness: 0.9 }));
      b.position.set(10, 8, -8); b.castShadow = b.receiveShadow = true; L.add(b);
      L.at(0.1, () => { L.fx.explosion(L.F.clone().setY(2), 2.2); L.fx.collapse({ min: L.V(4, 0, -13), max: L.V(16, 16, -3) }, L.F, { delay: 0.3 }); });
    } },
  { id: 'puddles', name: '雨中水洼 · 涟漪 / 踩水', en: 'Rain puddles', cat: 'sig', dur: 3,
    play(L) {
      L.at(0, () => { L.fx.setPuddles([[2, 0, 6, 2.6, 0.4], [9, 0, 3, 3.2, 1.9], [-3, 0, 1, 2.2, 3.1], [12, 0, -4, 2.8, 0.9]]); L.fx.rain = true; });
      [0.4, 1.1, 1.8].forEach((t, i) => L.at(t, () => L.fx.puddleSplash(L.V(2 + i * 3.5, 0, 6 - i * 1.5), 1)));
      L.at(2.95, () => { L.fx.rain = false; });
    } },
  { id: 'tracks', name: '履带印 / 轮印 / 深脚印', en: 'Tracks & prints', cat: 'sig', dur: 2,
    play(L) {
      const tint = new L.THREE.Color(0.6, 0.47, 0.34);
      L.at(0.05, () => {
        for (let i = 0; i < 10; i++) { const z = 8 - i * 1.4; for (const sd of [-1, 1]) L.fx.trackMark(L.V(0 + sd * 1.05, 0, z), 0, 0.75, 1.45, tint, 1); }
        for (let i = 0; i < 10; i++) { const a = i * 0.08, x = 6 + Math.sin(a) * 4, z = 8 - i * 1.2; for (const sd of [-1, 1]) L.fx.trackMark(L.V(x + sd * 0.8, 0, z), a, 0.36, 1.25, tint, 1, 40, true); }
        for (let i = 0; i < 8; i++) L.fx.footprint(L.V(12 + (i % 2) * 1.2, 0, 8 - i * 1.6), 0, 2.1, tint, 1, 70);
      });
    } },
  { id: 'muzzles', name: '枪口特征 · 加特林 / 霰弹 / 步枪 / 能量 / 磁轨 / 导弹', en: 'Muzzle signatures', cat: 'sig', dur: 3,
    play(L) {
      const K = [['gat', 0.0, 0.7], ['shot', 0.85, 0.86], ['rifle', 1.1, 1.5], ['en', 1.65, 2.0], ['rail', 2.15, 2.16], ['missile', 2.45, 2.46]];
      for (const [k, t0, t1] of K) for (let t = t0; t <= t1; t += k === 'gat' ? 0.06 : 0.2) L.at(t, () => {
        const mp = L.muzzle('R'), d = L.dir(mp, L.T[1]); L.fx.muzzle(mp, d, 0xffd27a, k === 'shot' ? 1.9 : k === 'gat' ? 0.9 : 1.1);
        L.fx.muzzleSig(k, mp, d, { right: L.V(-d.z, 0, d.x), col: k === 'en' ? 0xff3050 : 0xffc060, k: 1 });
      });
    } },
  { id: 'chips', name: '受击装甲碎片', en: 'Armour chips', cat: 'sig', dur: 2.4,
    play(L) { [0.1, 0.5, 0.9, 1.3].forEach((t, i) => L.at(t, () => { const p = L.T[i % 3].clone(), d = L.dir(L.caster, p).negate(); L.fx.chips(p, d, 3 + i, [0x8a8f96, 0x5a6a4a, 0x9a4030][i % 3]); L.fx.explosion(p, 0.3); })); } },
  { id: 'scars', name: '弹坑 · 墙面焦痕', en: 'Craters & wall soot', cat: 'sig', dur: 4,
    play(L) {
      const wall = new L.THREE.Mesh(new L.THREE.BoxGeometry(14, 8, 1), new L.THREE.MeshStandardMaterial({ color: 0x8e8a84, roughness: 0.9 }));
      wall.position.set(9, 4, -4); wall.castShadow = wall.receiveShadow = true; L.add(wall);
      L.at(0.2, () => { const p = L.V(7, 1.2, -3.2); L.fx.explosion(p, 1.2); L.fx.scar(L.V(7, 1.6, -3.49), L.V(0, 0, 1), 2.4); L.fx.crater(L.V(7, 0, -1.6), 2.2); });
      L.at(1.0, () => { const p = L.V(2, 0.4, 6); L.fx.explosion(p, 1.6); L.fx.crater(L.V(2, 0, 6), 2.9); });
      L.at(1.6, () => { const p = L.V(11, 3.5, -3.2); L.fx.explosion(p, 0.8); L.fx.scar(L.V(11, 3.5, -3.49), L.V(0, 0, 1), 1.6); });
      for (let t = 2; t < 3.4; t += 0.08) L.at(t, () => { const p = L.V(rnd(4, 14), rnd(0.8, 6.5), -3.49); L.fx.hole(p, L.V(0, 0, 1), 0.7, 300); });
    } },
  { id: 'flicker', name: '机甲重伤 · 灯光闪烁', en: 'Failing lights', cat: 'sig', dur: 3,
    play(L) {
      const m = L.mech(L.F.clone(), -0.6);
      L.tick(0, 3, (k, dt) => { m.root.updateMatrixWorld(true); L.fx.flicker(m.root, 0.3 + 0.7 * k); L.fx.damaged(L.F.clone().setY(3.4), 0.5 + 0.5 * k, 1.5, dt); });
    } },
  ...[['wet', '雨湿装甲', 'Wet armour', [0.9, 0, 0]], ['snowy', '积雪装甲', 'Snow on armour', [0, 0.9, 0]], ['dusty', '沙尘装甲', 'Dusty armour', [0, 0, 0.85]]].map(([id, zh, en, w]) => ({
    id, name: zh, en, cat: 'sig', dur: 3,
    play(L) {
      L.mech(L.F.clone(), -0.6); L.prop('E_Walker', L.V(1, 0, 8));
      L.at(0, () => { WEAR_WX.value.x = w[0]; WEAR_WX.value.y = w[1]; WEAR_WX.value.z = w[2]; });
      L.tick(0, 3, (k, dt, t) => { WEAR_WX.value.w = t; });
      L.at(2.95, () => { WEAR_WX.value.set(0, 0, 0, 0); });
    } })),
  // ------------------------------------------------------------ round 7
  { id: 'mechwear', name: '机体伤痕 · 枪管过热冒汽', en: 'Armour scars & barrel heat', cat: 'r7', dur: 4.5,
    play(L) {
      L.fx._mxN = 0;
      const m = L.mech(L.V(6, 0, 0), -Math.PI / 2);
      L.at(0.05, () => {
        // world points on the side facing the 'mech' view (+x); the torso aims there, the legs may not
        const pts = [[4.3, 0.4, 0], [3.6, -0.6, 1], [4.8, 1.6, 0], [4.5, -1.7, 1], [2.3, 0.3, 0], [5.1, -0.3, 0], [3.1, 1.0, 1]];
        for (const q of pts) L.fx.mechScar(m, L.V(m.pos.x + 1.2, q[0], m.pos.z + q[1]), !!q[2], 0.55);
      });
      let n = 0;
      L.tick(0.1, 4.4, (k, dt, t) => {
        const sl = m.slots.L;
        if (t < 2.3 && Math.floor(t * 14) > n) { n = Math.floor(t * 14); sl.recoil = (sl.recoil || 0) + 0.12; }
        sl.recoil = Math.max(0, (sl.recoil || 0) - dt * 3);
        m.root.updateMatrixWorld(true); L.fx.mechTick(m, dt);
      });
    } },
  { id: 'vlight', name: '弹丸照亮机体 / 地面', en: 'Projectile light on mechs', cat: 'r7', dur: 3.2,
    play(L) {
      L.mech(L.V(2, 0, 1), -Math.PI / 2);
      for (const [z, y, c, t0] of [[5, 3.5, 0xff8a40, 0], [-3, 2.5, 0x80c8ff, 0.8], [2, 5.5, 0xff60e0, 1.6]]) L.tick(t0, t0 + 1.4, (k, dt, t) => {
        const x = -22 + k * 46; L.fx.groundGlow(x, y, z, 0, c, 1.3, 3);
        L.fx.emit('add', { x, y, z, life: 0.05, s0: 1.6, c0: c, a0: 0.9 }); L.fx.emit('add', { x: x - 0.8, y, z, life: 0.25, s0: 0.9, s1: 0.3, c0: c, a0: 0.5 });
      });
    } },
  { id: 'smokelit', name: '烟里的火光', en: 'Fire inside smoke', cat: 'r7', dur: 4,
    play(L) {
      const p = L.F.clone().setY(2);
      for (let i = 0; i < 6; i++) L.at(i * 0.08, () => L.fx.smoke(p.clone().add(L.V(rnd(-2, 2), rnd(0, 2), rnd(-2, 2))), 6, 3.5, 3.6, 0x4a4744, 1.2, 0.7));
      for (const t of [0.9, 1.6, 2.1, 2.7]) L.at(t, () => { const q = p.clone().add(L.V(rnd(-1.5, 1.5), rnd(0, 2.5), rnd(-1.5, 1.5))); L.fx.flash(q, 0xff7a28, 55, 22, 0.45); L.fx.emit('add', { x: q.x, y: q.y, z: q.z, life: 0.2, s0: 2.2, s1: 3.4, c0: 0xffb060, c1: 0x902a06, a0: 0.5 }); });
    } },
  { id: 'foliage', name: '植被 · 推进气流 / 爆炸压倒', en: 'Foliage push', cat: 'r7', dur: 4,
    play(L) {
      for (let i = 0; i < 5; i++) L.prop(i % 2 ? 'P_JTree2' : 'P_JTree', L.V(-6 + i * 3.4, 0, -5 + (i % 2) * 2.5), i);
      for (let i = 0; i < 14; i++) L.prop('P_Fern', L.V(rnd(-8, 10), 0, rnd(-2, 6)), rnd(0, 6));
      const m = L.mech(L.V(-2, 3.5, 2), -Math.PI / 2);
      L.tick(0, 2, (k, dt, t) => { m.pos.set(-2 + t * 3, 3 + Math.sin(t * 2) * 0.5, 2); m.root.position.copy(m.pos); m.grounded = false; m.hoverLv = 1; m.thrustLv = 0; m.vel.set(3, 0, 0); m.root.updateMatrixWorld(true); L.fx.mechTick(m, dt); });
      L.at(2.4, () => L.fx.explosion(L.V(2, 1, -2), 1.1));
    } },
  { id: 'foam', name: '涉水尾迹 · 水面爆炸泡沫', en: 'Wakes & blast foam', cat: 'r7', dur: 4.5,
    play(L) {
      const env0 = L.fx.env, m = L.mech(L.V(-10, 0, 2), -Math.PI / 2);
      L.fx.env = { ground: () => 0, surf: () => ({ surf: 'water', col: 0x30506a }), water: { on: true, y: 0.6 } };
      L.tick(0, 3, (k, dt, t) => { m.pos.set(-10 + t * 8, 0, 2); m.root.position.copy(m.pos); m.grounded = true; m.hoverLv = 0; m.thrustLv = 0; m.vel.set(8, 0, 0); m.root.updateMatrixWorld(true); L.fx.mechTick(m, dt); });
      L.at(1.8, () => L.fx.groundBurst(L.V(6, 0.6, -4), 1.2, 'water', { wy: 0.6 }));
      L.at(4.4, () => { L.fx.env = env0; });
    } },
  { id: 'lens', name: '镜头 · 泥点 / 雪 / 闪光拉丝', en: 'Lens splats & flash streaks', cat: 'r7', dur: 4,
    play(L) {
      const c = L.fx.camPos.clone(), d = L.dir(c, L.F.clone().setY(1.5)), at = (k) => c.clone().addScaledVector(d, k);
      L.at(0.2, () => { const p = at(5); L.fx.explosion(p, 1); L.fx.groundBurst(p.clone().setY(0), 1, 'soft'); });
      L.at(1.4, () => { const p = at(6).add(L.V(2, 0, 2)); L.fx.explosion(p, 0.8); L.fx.groundBurst(p.clone().setY(0), 1, 'snow'); });
      L.at(2.4, () => L.fx.explosion(at(18).add(L.V(0, 3, 0)), 1.6));
    } },
];
