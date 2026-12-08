// Friendly units: the AI wingman mech and the reactor core (defense mission).
// Both register in G.friends so enemies can pick them as targets (see pickTarget in combat.js).
import { T_, LANG } from './i18n.js';
import * as THREE from 'three';
import { G, weaponState, weaponTick, explodeAt } from './combat.js';
import { Mech } from './mech.js';
import { clearLine, addSolid, removeSolid } from './world.js';
import { cloneKit, nodes } from './kit.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3;
const _a = new V3(), _b = new V3();

// ------------------------------------------------------------------ wingman
export const WING = { loadout: { R: 'rifle', L: 'coil', S: 'missile' }, hpMul: 0.8, dmgMul: 0.5, armor: 0.75, respawn: 30 };

export class Wingman {
  constructor(scene, ctx, palette, o = {}) {
    this.scene = scene; this.ctx = ctx; this.palette = palette;
    this.o = { loadout: WING.loadout, hpMul: WING.hpMul, dmgMul: WING.dmgMul, armor: WING.armor, respawn: WING.respawn, side: 13, back: -6, ...o };
    this.foeW = o.foeW ?? 0.95;   // enemies pick it about as often as the player
    this.spawn(o.at || G.player.pos, !!o.at);
  }
  spawn(near, exact) {
    if (this.mech) this.mech.dispose();
    const lo = this.o.loadout;
    this.mech = new Mech(this.scene, this.ctx, { palette: this.palette, frame: 'std', loadout: lo, yaw: this.o.yaw ?? (G.player ? G.player.aimYaw : 0), hpMul: this.o.hpMul });
    this.mech.isAlly = true;
    if (exact) this.mech.pos.copy(near); else this.mech.pos.set(near.x + 10, near.y, near.z + 6);
    this.pos = this.mech.pos; this.vel = this.mech.vel;
    this.ws = { R: weaponState(lo.R), L: weaponState(lo.L), S: weaponState(lo.S) };
    this.ai = { tgt: null, tgT: 0, los: false, losT: 0, strafe: 1, sT: 2, jT: 3, hover: 0, side: Math.random() < 0.5 ? 1 : -1, last: new V3().copy(this.pos), stuckT: 0 };
    this.downT = 0;
    this._ent = { isAlly: true, c: new V3(), r: 2.1, get alive() { return !!this.w && this.w.alive; }, w: this, hit: (d) => this.damage(d) };
  }
  get alive() { return !!this.mech && this.mech.alive && this.downT <= 0; }
  get hp() { return this.mech ? this.mech.hp : 0; }
  set hp(v) { if (this.mech && Number.isFinite(v)) this.mech.hp = Math.max(0, Math.min(this.mech.maxHp, v)); }   // RB-3 repair beam heals friends through f.hp (a getter-only hp threw and stopped the frame loop)
  get maxHp() { return this.mech ? this.mech.maxHp : 1; }
  center(out) { return this.mech.center(out); }
  damage(d) {
    if (!this.alive || G.godMode) return;
    this.mech.hit(d * G.diff.dmg * this.o.armor);
    if (!this.mech.alive) {
      this.downT = this.o.respawn;
      G.fx.explosion(this.mech.center(_a), 2.2, 0xff8040); sfx('bigboom', G.player.pos.distanceTo(this.pos));
      this.mech.root.visible = false;
      G.onAllyDown && G.onAllyDown(this);
    }
  }
  repair(k) { if (this.alive) this.mech.hp = Math.min(this.mech.maxHp, this.mech.hp + this.mech.maxHp * k); }
  pickTarget() {
    const A = this.ai, p = G.player;
    if (A.tgt && A.tgt.alive && !A.tgt.dying && G.time < A.tgT) return A.tgt;
    A.tgT = G.time + 1.2;
    let best = null, bs = 1e9;
    for (const e of G.enemies) {
      if (!e.alive || e.dying) continue;
      const d = e.c.distanceTo(this.pos);
      if (d > 150) continue;
      // stay useful: favour what is near the player (and near the core when there is one)
      let sc = d + 0.5 * e.c.distanceTo(p.pos) + (e.kind === 'boss' ? 20 : 0);
      if (G.core && G.core.alive) sc = Math.min(sc, d + 0.6 * e.c.distanceTo(G.core.pos));
      if (sc < bs) { bs = sc; best = e; }
    }
    A.tgt = best; A.losT = 0;
    return best;
  }
  update(dt) {
    if (!this.mech) return;
    if (this.downT > 0) {
      this.downT -= dt;
      if (this.downT <= 0 && G.player.alive) { this.spawn(G.player.pos); G.onAllyBack && G.onAllyBack(this); }
      return;
    }
    if (this.held || this.cell) return;   // still behind bars / caught in a jailer's cell
    const m = this.mech, A = this.ai, p = G.player;
    const t = this.pickTarget();
    const c = m.center(_a).clone();
    // formation point: beside and a little behind the player
    const pf = new V3(-Math.sin(p.aimYaw), 0, -Math.cos(p.aimYaw)), pr = new V3(Math.cos(p.aimYaw), 0, -Math.sin(p.aimYaw));
    const home = p.pos.clone().addScaledVector(pr, this.o.side * A.side).addScaledVector(pf, this.o.back);
    const toHome = new V3(home.x - m.pos.x, 0, home.z - m.pos.z), dHome = toHome.length();
    let mx = 0, mz = 0, boost = false;
    let aimYaw = m.aimYaw, aimPitch = 0;
    if (t) {
      A.losT -= dt; if (A.losT <= 0) { A.losT = 0.35; A.los = clearLine(c, t.c); }
      const dx = t.c.x - c.x, dz = t.c.z - c.z, h = Math.hypot(dx, dz) || 1;
      aimYaw = Math.atan2(-dx, -dz); aimPitch = Math.atan2(t.c.y - c.y, h);
      A.sT -= dt; if (A.sT <= 0) { A.sT = 1.8 + Math.random() * 2; A.strafe = Math.random() < 0.5 ? 1 : -1; }
      const fwd = h > 55 ? 1 : h < 24 ? -1 : 0;
      mx = dx / h * fwd - dz / h * A.strafe * 0.8; mz = dz / h * fwd + dx / h * A.strafe * 0.8;
      if (!A.los) { mx += -dz / h * A.strafe; mz += dx / h * A.strafe; }   // sidestep to find a firing line
    }
    // leash to the player
    if (dHome > 34 || !t) { const k = dHome > 6 ? 1 : 0; mx = toHome.x / (dHome || 1) * k; mz = toHome.z / (dHome || 1) * k; boost = dHome > 40; }
    else if (dHome > 22) { mx = mx * 0.4 + toHome.x / dHome * 0.8; mz = mz * 0.4 + toHome.z / dHome * 0.8; }
    const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
    // jumps: periodic, to reach high targets, and when stuck on a wall
    A.jT -= dt; let jump = false;
    if (A.jT <= 0 && m.grounded) { A.jT = 5 + Math.random() * 5; jump = true; A.hover = 0.6 + Math.random() * 0.8; }
    if (t && t.c.y - m.pos.y > 8 && m.en > 30 && A.los === false) { if (m.grounded) jump = true; A.hover = 0.4; }
    A.stuckT += dt;
    if (A.stuckT > 1.2) { if (L > 0.5 && m.pos.distanceTo(A.last) < 1.2 && m.grounded) { jump = true; A.hover = 1; A.side = -A.side; } A.last.copy(m.pos); A.stuckT = 0; }
    A.hover -= dt;
    m.update(dt, { mx, mz, boost: boost && m.en > 30, qboost: false, jump, hover: A.hover > 0, aimYaw, aimPitch });
    // weapons (at half strength so the player still carries the fight)
    if (!t) { for (const k of ['R', 'L', 'S']) { G.curLabel = 'ally-' + this.ws[k].key; weaponTick(dt, m, k, this.ws[k], false, _b.copy(c), null, 'P', null, this.o.dmgMul); } G.curLabel = null; return; }
    const d = t.c.distanceTo(c);
    const aim = _b.copy(t.c); aim.x += (Math.random() - 0.5) * 1.6; aim.y += (Math.random() - 0.5) * 1.2; aim.z += (Math.random() - 0.5) * 1.6;
    const fire = A.los && d < 120;
    const trig = { R: fire, L: fire && d < 55, S: fire && this.ws.S.cd <= 0 && Math.random() < 0.03 };
    for (const k of ['R', 'L', 'S']) {
      G.curLabel = 'ally-' + this.ws[k].key;
      weaponTick(dt, m, k, this.ws[k], trig[k], aim, t, 'P', [t], this.o.dmgMul);
    }
    G.curLabel = null;
  }
  dispose() { if (this.mech) this.mech.dispose(); this.mech = null; this.downT = 0; }
}

// ------------------------------------------------------------------ freed prisoners (v68 liberation)
// a captured allied mech: stands behind bars (held) until its cage opens, then fights like a weaker wingman with no
// respawn; each one keeps its own spot round the player so a squad of five does not stack up
export const FREED = { loadouts: [{ R: 'rifle', L: 'gatling', S: 'missile' }, { R: 'shotgun', L: 'coil', S: 'rockets' }, { R: 'rail', L: 'rifle', S: 'cannon' }, { R: 'gatling', L: 'flamer', S: 'missile' }, { R: 'coil', L: 'grenade', S: 'rockets' }],
  palettes: ['kestrel', 'ronin', 'vanguard', 'specter', 'sakura'], hpMul: 0.6, dmgMul: 0.22, armor: 0.85, foeW: 0.9 };
export class Freed extends Wingman {
  constructor(scene, ctx, at, i) {
    const a = i * 1.257 + 0.6;
    super(scene, ctx, FREED.palettes[i % 5], { at, loadout: FREED.loadouts[i % 5], hpMul: FREED.hpMul, dmgMul: FREED.dmgMul, armor: FREED.armor, respawn: Infinity, foeW: FREED.foeW, side: Math.cos(a) * 20, back: Math.sin(a) * 16, yaw: i * 1.3 });
    this.idx = i; this.held = true; this.cell = null;
  }
  get alive() { return !!this.mech && this.mech.alive && !this.cell; }   // caged allies are out of the fight (and safe)
}

// ------------------------------------------------------------------ reactor core
// armored transport for the escort mission: follows a (smoothed) road polyline up to `target` metres
export class Convoy {
  constructor(scene, path, hp) {
    let P = path.map(([x, z]) => new V3(x, 0, z));
    for (let it = 0; it < 3; it++) {   // Chaikin: round the corners so the truck turns instead of snapping
      const Q = [P[0]];
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push(a.clone().lerp(b, 0.25), a.clone().lerp(b, 0.75)); }
      Q.push(P[P.length - 1]); P = Q;
    }
    this.pts = P; this.cum = [0];
    for (let i = 1; i < P.length; i++) this.cum.push(this.cum[i - 1] + P[i].distanceTo(P[i - 1]));
    this.total = this.cum[this.cum.length - 1];
    this.obj = cloneKit('F_Truck'); scene.add(this.obj);
    this.n = nodes(this.obj); this.wheels = []; for (let i = 0; i < 8; i++) if (this.n['F_TW' + i]) this.wheels.push(this.n['F_TW' + i]);
    this.pos = this.obj.position; this.vel = new V3(); this.tan = new V3(1, 0, 0);
    this.d = 0; this.target = 0; this.speed = 0; this.maxSpeed = 7; this.wait = false;
    this.maxHp = hp; this.hp = hp; this.alive = true; this.flash = 0; this.smokeT = 0; this.label = T_('运输车');
    this.foeW = 0.5; this.foeWAir = 0.85;
    this.c = new V3();
    this._ent = { isCore: true, c: this.c, r: 2.9, get alive() { return this.w.alive; }, w: this, hit: (d) => this.damage(d) };
    this.solid = addSolid(0, 0, 4, 4, 1.2, 0, 'core');   // low: a full-height box would stop every shot before it reaches the hit sphere
    this.sample(0, this.pos, this.tan); this.yaw = Math.atan2(-this.tan.x, -this.tan.z); this.place();
  }
  sample(d, out, tan) {
    d = Math.max(0, Math.min(this.total, d));
    let i = 1; while (i < this.cum.length - 1 && this.cum[i] < d) i++;
    const a = this.pts[i - 1], b = this.pts[i], k = (d - this.cum[i - 1]) / Math.max(1e-6, this.cum[i] - this.cum[i - 1]);
    out.copy(a).lerp(b, k); if (tan) tan.subVectors(b, a).normalize();
    return out;
  }
  heading(ahead = 40) { this.sample(this.d + ahead, _a, null); return Math.atan2(_a.z - this.pos.z, _a.x - this.pos.x); }
  place() {
    this.obj.rotation.y = this.yaw;
    this.c.set(this.pos.x, 2.6, this.pos.z);
    const s = this.solid; s.min.set(this.pos.x - 2, 0, this.pos.z - 2); s.max.set(this.pos.x + 2, 1.2, this.pos.z + 2);
  }
  center(out) { return out.copy(this.c); }
  damage(d) {
    if (!this.alive || G.godMode) return;
    const x = d * G.diff.dmg;
    this.hp -= x; this.flash = 0.12;
    G.dmgLog = G.dmgLog || {}; G.dmgLog['truck<-' + (G.curLabel || '?')] = (G.dmgLog['truck<-' + (G.curLabel || '?')] || 0) + x;
    G.onCoreHit && G.onCoreHit(x);
    if (this.hp <= 0) {
      this.hp = 0; this.alive = false; this.speed = 0;
      explodeAt(this.c.clone(), 12, 0, 'P', 3.0, 0xffa050);
      this.obj.visible = false; removeSolid(this.solid);
    }
  }
  update(dt) {
    if (!this.alive) return;
    const go = !this.wait && this.d < this.target - 0.05;
    const brake = Math.min(1, (this.target - this.d) / 12);   // ease into each stop
    const want = go ? this.maxSpeed * Math.max(0.25, brake) : 0;
    this.speed += Math.max(-9 * dt, Math.min(3 * dt, want - this.speed));
    if (this.speed < 0.01 && !go) this.speed = 0;
    this.d = Math.min(this.target, this.d + this.speed * dt);
    this.sample(this.d, this.pos, this.tan);
    const yw = Math.atan2(-this.tan.x, -this.tan.z);
    let dy = yw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 3);
    this.vel.copy(this.tan).multiplyScalar(this.speed);
    for (const w of this.wheels) w.rotation.x -= this.speed * dt / 0.78;
    this.place();
    this.flash = Math.max(0, this.flash - dt);
    if (this.speed > 1 && Math.random() < 0.5) G.fx.dust(_a.set(this.pos.x - this.tan.x * 4, 0, this.pos.z - this.tan.z * 4), 1, 2.4, 4);
    const k = this.hp / this.maxHp;
    if (k < 0.5) {
      this.smokeT -= dt;
      if (this.smokeT <= 0) { this.smokeT = k < 0.25 ? 0.08 : 0.2; G.fx.smoke(_a.set(this.pos.x + (Math.random() - 0.5) * 2, 4.5, this.pos.z + (Math.random() - 0.5) * 2), 1, 2, 1.6, 0x3a3836, 1, 0.7); }
    }
  }
  dispose() { this.obj.parent && this.obj.parent.remove(this.obj); removeSolid(this.solid); this.alive = false; }
}

export class Reactor {
  constructor(scene, pos, hp) {
    const S = 1.5;   // the kit is ~10 m; scaled so it reads as the centrepiece next to 6 m mechs
    this.obj = cloneKit('F_Reactor'); this.obj.position.copy(pos); this.obj.scale.setScalar(S); scene.add(this.obj);
    // the shared Coil glow is tuned for small parts; at this size it blooms out, so give the core its own dimmer copies
    const dim = new Map();
    this.obj.traverse((m) => { if (!m.isMesh || !m.material || !(m.material.emissiveIntensity > 0)) return; if (!dim.has(m.material)) { const c = m.material.clone(); c.emissiveIntensity *= 0.32; dim.set(m.material, c); } m.material = dim.get(m.material); });
    this.n = nodes(this.obj); this.pos = this.obj.position; this.vel = new V3();
    this.maxHp = hp; this.hp = hp; this.alive = true; this.flash = 0; this.smokeT = 0; this.label = T_('反应堆');
    this.foeW = 0.5; this.foeWAir = 0.85;   // ground units go for the core, flyers split between core and mechs
    this.c = new V3(pos.x, pos.y + 6 * S, pos.z);
    this._ent = { isCore: true, c: this.c, r: 3.6, get alive() { return this.w.alive; }, w: this, hit: (d) => this.damage(d) };
    // collision: base + lower housing + top cap only; the hit sphere sits in the open gap so line-of-sight reaches it
    this.solids = [addSolid(pos.x, pos.z, 11 * S, 11 * S, 1.0 * S, 0, 'core'), addSolid(pos.x, pos.z, 5.2 * S, 5.2 * S, 2.4 * S, 1.0 * S, 'core'), addSolid(pos.x, pos.z, 4.6 * S, 4.6 * S, 1.2 * S, 8.6 * S, 'core')];
  }
  center(out) { return out.copy(this.c); }
  damage(d) {
    if (!this.alive || G.godMode) return;
    const x = d * G.diff.dmg;
    this.hp -= x; this.flash = 0.12;
    G.dmgLog = G.dmgLog || {}; G.dmgLog['core<-' + (G.curLabel || '?')] = (G.dmgLog['core<-' + (G.curLabel || '?')] || 0) + x;
    G.onCoreHit && G.onCoreHit(x);
    if (this.hp <= 0) {
      this.hp = 0; this.alive = false;
      explodeAt(this.c.clone(), 16, 0, 'P', 3.6, 0x80e0ff);
      G.fx.flash(this.c, 0x80e8ff, 80, 40, 0.8);
      this.obj.visible = false;
      for (const s of this.solids) removeSolid(s);
    }
  }
  update(dt) {
    if (!this.alive) return;
    this.n.F_RRing.rotation.y += dt * (0.6 + (1 - this.hp / this.maxHp) * 2.5);
    this.flash = Math.max(0, this.flash - dt);
    const k = this.hp / this.maxHp;
    if (k < 0.5) {
      this.smokeT -= dt;
      if (this.smokeT <= 0) { this.smokeT = k < 0.25 ? 0.08 : 0.2; G.fx.smoke(_a.set(this.pos.x + (Math.random() - 0.5) * 6, 14.5, this.pos.z + (Math.random() - 0.5) * 4), 1, 2.2, 1.6, 0x3a3836, 1, 0.7); if (k < 0.25 && Math.random() < 0.3) G.fx.sparks(this.c, null, 6, 0x9ff6ff, 14, 1, 0.3, 0.3); }
    }
  }
  dispose() { this.obj.parent && this.obj.parent.remove(this.obj); for (const s of this.solids) removeSolid(s); this.alive = false; }
}
