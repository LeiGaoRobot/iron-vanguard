// Synthesised sound: no audio files.  Every call is cheap and failure-safe.
// Buses: everything -> master -> compressor -> out.  Music has its own bus (volume, pause muffle, ducking for
// stingers) and ambience its own, so the sliders and the pause filter touch only what they should.
let ctx = null, master = null, sfxBus = null, noiseBuf = null, thr = null;
let musBus = null, musLP = null, musDuck = null, ambBus = null, drive = null;
export const AUDIO = { volume: 0.7, music: 0.6, muted: false };
// positional hints: the listener (camera) and, while an enemy updates, its position (`SRC.p`), so the
// hundreds of sfx(name, distance) calls in combat.js get stereo panning without passing a position
const LIS = { x: 0, z: 0, rx: 1, rz: 0 };
export const SRC = { p: null };
export function listen(x, z, yaw) { LIS.x = x; LIS.z = z; LIS.rx = Math.cos(yaw); LIS.rz = -Math.sin(yaw); }
export function panOf(p) {
  if (!p) return 0;
  const dx = p.x - LIS.x, dz = p.z - LIS.z, L = Math.hypot(dx, dz);
  if (!(L > 2)) return 0;
  return Math.max(-0.8, Math.min(0.8, (dx * LIS.rx + dz * LIS.rz) / L * 0.85));
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = AUDIO.muted ? 0 : AUDIO.volume;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musLP = ctx.createBiquadFilter(); musLP.type = 'lowpass'; musLP.frequency.value = 18000; musLP.Q.value = 0.4;
    musDuck = ctx.createGain(); musBus = ctx.createGain(); musBus.gain.value = AUDIO.music * 0.55;
    musLP.connect(musDuck); musDuck.connect(musBus); musBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.5; ambBus.connect(master);
    // soft-clip curve for the boss bass layer
    try {
      drive = ctx.createWaveShaper(); const cv = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; cv[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
      drive.curve = cv; drive.connect(musLP);
    } catch (e) { drive = musLP; }   // hosts without WaveShaperNode (WeChat) get the clean bass
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // thruster loop
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(sfxBus); src.start();
    thr = { f, g };
  } catch (e) { ctx = null; }
}
export function setVolume(v) { AUDIO.volume = v; if (master) master.gain.value = AUDIO.muted ? 0 : v; }
export function setMusicVolume(v) { AUDIO.music = v; if (musBus) musBus.gain.setTargetAtTime(v * 0.55, ctx.currentTime, 0.05); }
export function setMuted(m) { AUDIO.muted = m; if (master) master.gain.value = m ? 0 : AUDIO.volume; }

function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
// OUT / PAN: where noise() and tone() send their output; sfx() points them at the sfx bus with the
// emitter's pan, the music engine at the music bus, ambience at the ambience bus
let OUT = null, PAN = 0;
function dest(pan) {
  if (!pan) return OUT;
  const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(OUT); return p;
}
function noise(t, dur, type, freq, q, peak, dec, pan = 0, freqEnd) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ctx.createGain(); env(g, t, 0.003, peak, dec);
  s.connect(f); f.connect(g); g.connect(dest(pan || PAN));
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
function tone(t, type, f0, f1, peak, dec, a = 0.004) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + dec);
  const g = ctx.createGain(); env(g, t, a, peak, dec);
  o.connect(g); g.connect(dest(PAN)); o.start(t); o.stop(t + a + dec + 0.05);
}

// distance attenuation helper: d in metres
const att = (d = 0) => Math.max(0.05, 1 / (1 + d / 35));

export function sfx(name, d = 0, pan = 0) {
  if (!ctx || AUDIO.muted) return;
  try {
    const t = ctx.currentTime, k = att(d);
    OUT = sfxBus; PAN = pan || (d > 2 && SRC.p ? panOf(SRC.p) : 0);
    switch (name) {
      // ---- big-creature / boss signatures
      case 'stomp': { const q = Math.max(0.25, k); tone(t, 'sine', 52, 24, 0.95 * q, 0.7, 0.01); noise(t, 0.6, 'lowpass', 380, 0.9, 0.75 * q, 0.55, 0, 70); noise(t + 0.03, 0.25, 'bandpass', 1400, 2, 0.12 * q, 0.2); tone(t + 0.02, 'square', 180, 90, 0.06 * q, 0.12); break; }
      case 'roar': { const q = Math.max(0.35, k); for (let i = 0; i < 3; i++) tone(t + i * 0.015, 'sawtooth', 92 + i * 7, 58 + i * 5, 0.14 * q, 1.3, 0.18); noise(t, 1.4, 'bandpass', 520, 1.6, 0.4 * q, 1.25, 0, 260); noise(t, 0.9, 'highpass', 2400, 0.7, 0.12 * q, 0.8); break; }
      case 'screech': { const q = Math.max(0.35, k); tone(t, 'sawtooth', 900, 1900, 0.09 * q, 0.35, 0.06); tone(t + 0.02, 'square', 1340, 2600, 0.05 * q, 0.3, 0.05); noise(t, 0.45, 'bandpass', 3200, 2.5, 0.2 * q, 0.4, 0, 1800); break; }
      case 'chug': tone(t, 'sine', 64, 40, 0.28 * k, 0.12); noise(t, 0.14, 'lowpass', 900, 1, 0.22 * k, 0.12, 0, 300); tone(t + 0.01, 'square', 1800, 1700, 0.018 * k, 0.04); break;
      case 'bossin': OUT = sfxBus; PAN = 0; tone(t, 'sine', 55, 30, 0.9, 1.6, 0.01); for (const f of [55, 82.4, 110]) tone(t + 0.05, 'sawtooth', f, f * 0.97, 0.07, 2.2, 0.25); noise(t, 2.4, 'lowpass', 700, 0.6, 0.5, 2.2, 0, 60); noise(t + 0.1, 2.6, 'bandpass', 3100, 6, 0.05, 2.5); break;

      case 'rifle': noise(t, 0.12, 'lowpass', 2600, 0.8, 0.5 * k, 0.1, pan, 600); tone(t, 'square', 180, 60, 0.12 * k, 0.07); break;
      case 'gatling': noise(t, 0.06, 'bandpass', 1800, 1.2, 0.32 * k, 0.05, pan); tone(t, 'square', 120, 70, 0.06 * k, 0.04); break;
      case 'spin': tone(t, 'sawtooth', 90, 260, 0.05, 0.35, 0.02); break;
      case 'perfect': tone(t, 'square', 170, 52, 0.2 * k, 0.12); noise(t, 0.1, 'lowpass', 3200, 0.8, 0.42 * k, 0.09, pan, 500); tone(t, 'sine', 1568, 1568, 0.07, 0.25); tone(t + 0.035, 'sine', 2093, 2093, 0.05, 0.28); break;
      case 'fever': OUT = sfxBus; PAN = 0; for (let i = 0; i < 6; i++) tone(t + i * 0.055, 'square', 440 * Math.pow(1.26, i), 440 * Math.pow(1.26, i), 0.045, 0.16); noise(t, 0.9, 'highpass', 4000, 0.7, 0.08, 0.8); break;
      case 'zapfloor': tone(t, 'sawtooth', 130, 62, 0.06, 0.12); noise(t, 0.12, 'bandpass', 2600, 3, 0.1, 0.1); break;
      case 'tick': tone(t, 'square', 2600, 2500, 0.035 * k, 0.025); tone(t + 0.003, 'sine', 1300, 1250, 0.07 * k, 0.07); noise(t, 0.03, 'highpass', 5000, 1, 0.05 * k, 0.025, pan); break;
      case 'coil': noise(t, 0.3, 'highpass', 3000, 0.5, 0.35 * k, 0.25, pan); tone(t, 'sawtooth', 900, 120, 0.12 * k, 0.25); tone(t, 'square', 1400, 300, 0.05 * k, 0.15); break;
      case 'charge': tone(t, 'sawtooth', 120, 900, 0.07, 1.1, 0.05); tone(t, 'sine', 240, 1800, 0.05, 1.1, 0.05); break;
      case 'rail': noise(t, 0.6, 'lowpass', 5000, 0.6, 0.6 * k, 0.5, pan, 200); tone(t, 'sawtooth', 600, 50, 0.3 * k, 0.5); tone(t, 'sine', 90, 30, 0.5 * k, 0.6); break;
      case 'missile': noise(t, 0.4, 'bandpass', 900, 0.8, 0.3 * k, 0.35, pan, 3000); break;
      case 'cannon': noise(t, 0.5, 'lowpass', 1800, 0.7, 0.7 * k, 0.45, pan, 200); tone(t, 'sine', 110, 35, 0.6 * k, 0.45); break;
      case 'laser': tone(t, 'sawtooth', 520, 500, 0.06 * k, 0.12, 0.01); tone(t, 'square', 1040, 1000, 0.03 * k, 0.12, 0.01); break;
      case 'eshot': { const r = 0.8 + Math.random() * 0.45; noise(t, 0.1, 'bandpass', 1300 * r, 1, 0.22 * k, 0.08, pan); tone(t, 'square', 320 * r, 120 * r, 0.05 * k, 0.07); break; }
      case 'eshell': noise(t, 0.25, 'lowpass', 1200, 0.8, 0.4 * k, 0.2, pan, 300); tone(t, 'sine', 140, 60, 0.25 * k, 0.2); break;
      case 'boom': noise(t, 1.1, 'lowpass', 1400, 0.6, 0.9 * k, 1.0, pan, 120); tone(t, 'sine', 80, 28, 0.8 * k, 0.9); break;
      case 'bigboom': noise(t, 2.0, 'lowpass', 1000, 0.6, 1.0, 1.8, 0, 80); tone(t, 'sine', 60, 20, 1.0, 1.6); noise(t + 0.15, 1.0, 'bandpass', 400, 0.5, 0.6, 0.9); break;
      case 'thunder': noise(t, 0.25, 'highpass', 2500, 0.5, 0.35 * k, 0.2); noise(t + 0.05, 3.2, 'lowpass', 600, 0.4, 0.9 * k, 2.8, 0, 60); noise(t + 0.6, 2.4, 'lowpass', 300, 0.5, 0.6 * k, 2.2, 0, 40); break;
      case 'hit': tone(t, 'square', 1800, 1500, 0.05, 0.04); break;
      case 'ping': noise(t, 0.08, 'highpass', 4000, 1, 0.15 * k, 0.06, pan); tone(t, 'triangle', 2400, 1800, 0.05 * k, 0.05); break;
      case 'hurt': noise(t, 0.25, 'bandpass', 500, 1.5, 0.5, 0.22, 0, 200); tone(t, 'square', 140, 70, 0.15, 0.18); break;
      case 'step': tone(t, 'sine', 70, 38, 0.35 * k, 0.16); noise(t, 0.1, 'lowpass', 400, 1, 0.18 * k, 0.08); break;
      case 'land': tone(t, 'sine', 80, 30, 0.6, 0.3); noise(t, 0.3, 'lowpass', 600, 0.7, 0.5, 0.28, 0, 100); break;
      case 'qboost': noise(t, 0.35, 'bandpass', 700, 0.6, 0.5, 0.3, 0, 2400); tone(t, 'sawtooth', 160, 420, 0.05, 0.2); break;
      case 'reload': tone(t, 'square', 600, 600, 0.05, 0.03); tone(t + 0.12, 'square', 900, 900, 0.05, 0.03); break;
      case 'empty': tone(t, 'square', 300, 200, 0.06, 0.05); break;
      case 'repair': [523, 659, 784].forEach((f, i) => tone(t + i * 0.07, 'triangle', f, f, 0.12, 0.2)); break;
      case 'lock': tone(t, 'square', 1500, 1500, 0.04, 0.04); break;
      case 'drone': [660, 880, 1100].forEach((f, i) => tone(t + i * 0.06, 'triangle', f, f * 1.2, 0.1 * k, 0.12)); noise(t, 0.3, 'bandpass', 2400, 2, 0.2 * k, 0.3, pan, 2400); break;
      case 'dronefire': tone(t, 'square', 1400, 700, 0.05 * k, 0.03); break;
      case 'snipe': for (let i = 0; i < 2; i++) tone(t + i * 0.16, 'sine', 1900, 1900, 0.09 * Math.max(0.4, k), 0.1); break;
      case 'mend': tone(t, 'sine', 520, 780, 0.05 * k, 0.5); tone(t + 0.12, 'sine', 780, 1040, 0.04 * k, 0.4); break;
      case 'grenade': tone(t, 'square', 140, 60, 0.18 * k, 0.16); noise(t, 0.18, 'lowpass', 900, 1, 0.35 * k, 0.15, pan, 300); break;
      case 'pile': noise(t, 0.12, 'lowpass', 3000, 0.8, 0.5 * k, 0.1, pan, 300); tone(t, 'square', 240, 90, 0.18 * k, 0.12); break;
      case 'pilehit': noise(t, 0.5, 'lowpass', 1600, 0.6, 0.9 * k, 0.45, pan, 120); tone(t, 'sine', 70, 24, 0.9 * k, 0.5); tone(t, 'square', 1200, 300, 0.12 * k, 0.1); break;
      case 'crawl': for (let i = 0; i < 3; i++) tone(t + i * 0.08, 'square', 2200, 2200, 0.06 * k, 0.05); break;
      case 'skitter': noise(t, 0.08, 'highpass', 3500, 1, 0.07 * k, 0.06, pan); break;
      case 'flame': noise(t, 0.16, 'lowpass', 900, 0.6, 0.22 * k, 0.15, pan, 500); break;
      case 'hose': noise(t, 0.17, 'bandpass', 2200, 0.7, 0.2 * k, 0.15, pan, 1500); break;
      case 'minedrop': tone(t, 'sine', 300, 120, 0.12 * k, 0.15); noise(t, 0.1, 'bandpass', 1200, 1, 0.12 * k, 0.08, pan); break;
      case 'minebeep': for (let i = 0; i < 4; i++) tone(t + i * 0.11, 'square', 2600, 2600, 0.08 * Math.max(0.5, k), 0.05); break;
      case 'artillery': { const q = Math.max(0.4, k); tone(t, 'sine', 75, 28, 0.7 * q, 0.9); noise(t, 0.9, 'lowpass', 500, 0.8, 0.8 * q, 0.9, pan); tone(t, 'square', 140, 40, 0.15 * q, 0.25); break; }
      case 'decoy': tone(t, 'sine', 500, 1500, 0.16, 0.45); tone(t + 0.06, 'triangle', 800, 2200, 0.1, 0.4); noise(t, 0.3, 'highpass', 3000, 0.5, 0.15, 0.3); break;
      case 'orbital': for (let i = 0; i < 4; i++) tone(t + i * 0.12, 'sine', 900 + i * 260, 1400 + i * 260, 0.07 * k, 0.12); noise(t + 0.4, 1.0, 'bandpass', 2200, 3, 0.12 * k, 0.9, pan, 5000); break;
      case 'horn': tone(t, 'sawtooth', 233, 228, 0.16 * k, 1.1, 0.06); tone(t, 'sawtooth', 294, 290, 0.13 * k, 1.1, 0.06); tone(t, 'square', 117, 115, 0.05 * k, 1.1, 0.06); break;
      case 'harpoon': noise(t, 0.25, 'bandpass', 900, 1.5, 0.3 * k, 0.2, pan, 2400); tone(t, 'square', 180, 60, 0.12 * k, 0.2); break;
      case 'hookhit': tone(t, 'square', 320, 90, 0.18 * k, 0.18); noise(t, 0.12, 'lowpass', 1400, 1, 0.3 * k, 0.1, pan); break;
      case 'reel': tone(t, 'sawtooth', 140 + Math.random() * 30, 110, 0.05 * k, 0.25); break;
      case 'shrink': tone(t, 'sine', 820 + Math.random() * 160, 380, 0.045 * k, 0.14); tone(t, 'triangle', 1700, 2500, 0.025 * k, 0.1); break;
      case 'siren': for (let i = 0; i < 2; i++) { tone(t + i * 0.55, 'sawtooth', 640, 1150, 0.06, 0.5, 0.03); tone(t + i * 0.55, 'square', 1280, 2300, 0.02, 0.5, 0.03); } break;
      case 'crush': noise(t, 0.22, 'lowpass', 520, 1, 0.5 * k, 0.16, pan); tone(t, 'square', 170, 40, 0.18 * k, 0.2); tone(t + 0.05, 'sine', 900, 200, 0.08 * k, 0.12); break;
      case 'flyby': noise(t, 1.5, 'bandpass', 500, 1.1, 0.45 * k, 1.3, pan, 2600); noise(t + 0.3, 1.0, 'lowpass', 900, 0.7, 0.3 * k, 0.9, pan, 300); tone(t, 'sawtooth', 220, 80, 0.05 * k, 1.3); break;
      case 'whip': noise(t, 0.09, 'highpass', 3600, 0.8, 0.5 * k, 0.07, pan); tone(t, 'sawtooth', 2400, 500, 0.08 * k, 0.12); tone(t + 0.02, 'sine', 900, 1500, 0.06 * k, 0.1); noise(t + 0.04, 0.18, 'bandpass', 1800, 2, 0.12 * k, 0.15, pan, 4000); break;
      case 'snap': tone(t, 'triangle', 1800, 300, 0.14 * k, 0.15); noise(t, 0.08, 'highpass', 3000, 1, 0.2 * k, 0.06, pan); break;
      case 'blink': tone(t, 'sine', 300, 1600, 0.16 * k, 0.16); tone(t + 0.05, 'sine', 1800, 600, 0.08 * k, 0.2); noise(t, 0.2, 'bandpass', 2600, 3, 0.14 * k, 0.18, pan); break;
      case 'eelcoil': tone(t, 'sawtooth', 90, 420, 0.07 * k, 0.8); noise(t, 0.8, 'bandpass', 3000, 4, 0.06 * k, 0.7, pan, 5000); break;
      case 'eellunge': noise(t, 0.4, 'bandpass', 700, 1.2, 0.3 * k, 0.35, pan, 2200); tone(t, 'square', 600, 120, 0.08 * k, 0.3); break;
      case 'zap': noise(t, 0.15, 'highpass', 2500, 1, 0.3 * k, 0.12, pan); tone(t, 'square', 1400, 200, 0.1 * k, 0.12); break;
      case 'sonar': tone(t, 'sine', 1250, 1180, 0.22 * k, 0.9); tone(t + 0.02, 'sine', 2500, 2400, 0.05 * k, 0.5); tone(t + 0.35, 'sine', 1250, 1200, 0.07 * k, 0.8); break;
      case 'jetdive': noise(t, 1.4, 'bandpass', 600, 0.8, 0.22 * k, 1.2, pan, 2400); tone(t, 'sawtooth', 220, 520, 0.05 * k, 1.2); break;
      case 'meteor': noise(t, 2.2, 'bandpass', 900, 1.2, 0.16 * k, 2.1, pan, 260); tone(t, 'sine', 1300, 320, 0.05 * k, 2.1); break;
      case 'sentry': tone(t, 'square', 180, 90, 0.12, 0.18); noise(t + 0.4, 0.2, 'lowpass', 900, 1, 0.3, 0.2); tone(t + 0.5, 'sine', 900, 1800, 0.08, 0.25); break;
      case 'hook': noise(t, 0.12, 'highpass', 2000, 1, 0.35 * k, 0.1, pan); tone(t, 'sawtooth', 300, 900, 0.08 * k, 0.15); for (let i = 1; i < 6; i++) tone(t + i * 0.04, 'square', 1800, 1700, 0.03 * k, 0.02); break;
      case 'sonic': tone(t, 'sine', 90, 40, 0.5 * k, 0.35); noise(t, 0.25, 'bandpass', 700, 1.2, 0.4 * k, 0.2, pan); tone(t, 'square', 220, 110, 0.08 * k, 0.18); tone(t + 0.04, 'sine', 440, 300, 0.06 * k, 0.2); break;
      case 'hive': tone(t, 'sawtooth', 180, 320, 0.05 * k, 0.5); noise(t, 0.4, 'bandpass', 900, 3, 0.12 * k, 0.4, pan); break;
      case 'fence': tone(t, 'sawtooth', 110, 260, 0.07 * k, 0.9); tone(t, 'square', 55, 130, 0.05 * k, 0.9); tone(t + 0.85, 'sawtooth', 260, 240, 0.08 * k, 0.6); break;
      case 'stasis': tone(t, 'sine', 1400, 140, 0.12 * k, 1.1); tone(t + 0.05, 'triangle', 2200, 300, 0.05 * k, 0.9); noise(t, 0.6, 'lowpass', 700, 1, 0.2 * k, 0.4, pan); break;
      case 'prism': tone(t, 'sine', 1800, 2600, 0.06 * k, 0.5); tone(t + 0.05, 'triangle', 3200, 3600, 0.04 * k, 0.35); break;
      case 'smoke': noise(t, 0.6, 'lowpass', 1200, 0.8, 0.35, 0.6); tone(t, 'sine', 160, 60, 0.15, 0.25); noise(t + 0.15, 1.2, 'bandpass', 2400, 0.6, 0.12, 1.1); break;
      case 'spit': noise(t, 0.35, 'bandpass', 700, 1.4, 0.25 * k, 0.3, pan); tone(t, 'sawtooth', 240, 90, 0.08 * k, 0.3); break;
      case 'jetgun': for (let i = 0; i < 10; i++) noise(t + i * 0.07, 0.05, 'lowpass', 1800, 1, 0.22 * k, 0.04, pan); break;
      case 'stormz': noise(t, 0.6, 'bandpass', 500, 1.2, 0.08 * k, 0.5, pan, 900); break;
      case 'disc': noise(t, 0.18, 'bandpass', 1800, 2, 0.22 * k, 0.15, pan, 3200); tone(t, 'sawtooth', 520, 900, 0.05 * k, 0.12); break;
      case 'whirr': tone(t, 'sawtooth', 300 + Math.random() * 60, 340, 0.025 * k, 0.12); break;
      case 'ric': tone(t, 'triangle', 2600, 1400, 0.09 * k, 0.12); noise(t, 0.06, 'highpass', 4000, 1, 0.12 * k, 0.05, pan); break;
      case 'catch': tone(t, 'square', 880, 1320, 0.05 * k, 0.06); noise(t, 0.05, 'bandpass', 2400, 2, 0.1 * k, 0.04, pan); break;
      case 'cryo': noise(t, 0.09, 'highpass', 3500, 1, 0.14 * k, 0.08, pan); tone(t, 'triangle', 2400, 1600, 0.04 * k, 0.06); break;
      case 'freeze': noise(t, 0.5, 'highpass', 2500, 2, 0.3 * k, 0.45, pan, 6000); for (let i = 0; i < 5; i++) tone(t + i * 0.04, 'sine', 2600 + i * 400, 1800 + i * 300, 0.06 * k, 0.15); break;
      case 'ricochet': tone(t, 'triangle', 2400, 900, 0.035 * k, 0.16); noise(t, 0.05, 'highpass', 3000, 1, 0.05 * k, 0.05, pan, 5000); break;
      case 'rumble': noise(t, 0.7, 'lowpass', 140, 1, 0.3 * k, 0.6, pan, 90); tone(t, 'sine', 48, 36, 0.14 * k, 0.6, 0.08); break;
      case 'erupt': noise(t, 1.0, 'lowpass', 600, 1, 0.55 * k, 0.9, pan, 120); tone(t, 'sawtooth', 70, 30, 0.2 * k, 0.8); break;
      case 'grav': tone(t, 'sine', 220, 38, 0.32 * k, 1.1); tone(t, 'sawtooth', 110, 30, 0.08 * k, 1.0); noise(t, 1.0, 'lowpass', 400, 1, 0.25 * k, 0.9, pan, 80); for (let i = 0; i < 4; i++) tone(t + 0.15 + i * 0.12, 'triangle', 900 - i * 160, 300 - i * 50, 0.05 * k, 0.12); break;
      case 'emp': tone(t, 'sawtooth', 1600, 60, 0.22, 0.5); noise(t, 0.7, 'bandpass', 1800, 0.5, 0.6, 0.6, 0, 200); tone(t + 0.04, 'sine', 90, 30, 0.7, 0.6); for (let i = 0; i < 5; i++) tone(t + 0.1 + i * 0.05, 'square', 2400 - i * 300, 2400 - i * 300, 0.04, 0.04); break;
      case 'jam': for (let i = 0; i < 4; i++) tone(t + i * 0.05, 'square', 300 + Math.random() * 1500, 200 + Math.random() * 900, 0.03, 0.05); noise(t, 0.25, 'bandpass', 2600, 3, 0.05, 0.2, 0); break;
      case 'medal': [659, 784, 988, 1319].forEach((f, i) => tone(t + i * 0.08, 'triangle', f, f, 0.1, 0.25)); break;
      case 'cloak': noise(t, 0.5, 'highpass', 3000, 0.5, 0.12 * k, 0.4, pan, 600); tone(t, 'sine', 900, 200, 0.06 * k, 0.4); break;
      case 'alarm': for (let i = 0; i < 3; i++) { tone(t + i * 0.5, 'sawtooth', 440, 440, 0.12, 0.3, 0.02); tone(t + i * 0.5 + 0.25, 'sawtooth', 330, 330, 0.12, 0.2, 0.02); } break;
      case 'ui': tone(t, 'triangle', 880, 990, 0.08, 0.06); break;
      case 'comms': noise(t, 0.07, 'bandpass', 2600, 1.4, 0.045, 0.05); tone(t + 0.05, 'square', 1250, 1250, 0.028, 0.045); tone(t + 0.11, 'square', 1660, 1660, 0.024, 0.055); break;
      case 'wave': [392, 523, 659, 784].forEach((f, i) => tone(t + i * 0.09, 'square', f, f, 0.06, 0.18)); break;
      case 'blade': noise(t, 0.28, 'bandpass', 2200, 0.7, 0.45 * k, 0.25, pan, 5000); tone(t, 'sawtooth', 300, 1400, 0.08 * k, 0.2); tone(t, 'sine', 180, 90, 0.2 * k, 0.25); break;
      case 'bladehit': noise(t, 0.2, 'highpass', 2500, 0.8, 0.5 * k, 0.18, pan); tone(t, 'square', 900, 200, 0.15 * k, 0.18); tone(t, 'sine', 70, 30, 0.6 * k, 0.3); break;
      case 'shield': tone(t, 'sine', 1300, 900, 0.07 * k, 0.12); tone(t, 'triangle', 2600, 2000, 0.03 * k, 0.08); break;
      case 'clang': tone(t, 'square', 210, 120, 0.12 * k, 0.22); tone(t, 'triangle', 517, 430, 0.16 * k, 0.4); noise(t, 0.16, 'bandpass', 900, 1.2, 0.4 * k, 0.14, pan); break;
      case 'shieldbreak': noise(t, 0.6, 'highpass', 1800, 0.6, 0.5 * k, 0.5, pan); tone(t, 'sawtooth', 1200, 100, 0.2 * k, 0.5); break;
      case 'warn': tone(t, 'square', 1700, 1700, 0.05, 0.06); tone(t + 0.09, 'square', 1700, 1700, 0.05, 0.06); break;
      case 'rotor': noise(t, 0.12, 'lowpass', 220, 1.5, 0.35 * k, 0.1, pan); break;
      case 'coin': tone(t, 'triangle', 1320, 1760, 0.06, 0.08); break;
      case 'od': tone(t, 'sawtooth', 90, 900, 0.2, 0.7, 0.02); tone(t + 0.05, 'square', 180, 1800, 0.07, 0.6, 0.02); noise(t, 0.9, 'bandpass', 600, 0.6, 0.5, 0.8, 0, 4000); tone(t + 0.45, 'sine', 70, 30, 0.8, 0.9); break;
      case 'odend': tone(t, 'sawtooth', 700, 120, 0.08, 0.5); break;
      case 'overheat': tone(t, 'sawtooth', 300, 120, 0.12, 0.4); break;
    }
  } catch (e) { /* ignore */ }
}

// continuous thruster level 0..1
export function thrust(level) {
  if (!ctx || !thr) return;
  const t = ctx.currentTime;
  thr.g.gain.setTargetAtTime(AUDIO.muted ? 0 : level * 0.28, t, 0.05);
  thr.f.frequency.setTargetAtTime(500 + level * 900, t, 0.08);
}

// ------------------------------------------------------------------ footsteps
// w: body scale (light 0.9 ... titan 1.15, bosses more), kind: leg part, surface from the mission's environment
export function footstep(d = 0, w = 1, kind = 'std', pan = 0) {
  if (!ctx || AUDIO.muted) return;
  try {
    const t = ctx.currentTime, k = att(d), f = 1 / Math.max(0.6, w), m = Math.min(1.6, w);
    OUT = sfxBus; PAN = pan;
    const quad = kind === 'quad', L = quad ? 0.6 : 1;
    const hit = (dt) => {
      const q = t + dt;
      tone(q, 'sine', 74 * f, 36 * f, 0.36 * k * m * L, 0.15 * m);
      tone(q, 'triangle', 240 * f * (kind === 'rev' ? 1.4 : 1), 170 * f, 0.045 * k * L, 0.05);
      switch (AMBS.surf) {
        case 'sand': noise(q, 0.2, 'lowpass', 900, 0.8, 0.2 * k * L, 0.16, 0, 300); break;
        case 'snow': noise(q, 0.18, 'highpass', 1600, 0.7, 0.16 * k * L, 0.14); noise(q, 0.12, 'lowpass', 500, 1, 0.12 * k * L, 0.1); break;
        case 'ice': noise(q, 0.08, 'lowpass', 500, 1, 0.12 * k * L, 0.06); tone(q, 'triangle', 3100, 2700, 0.025 * k * L, 0.08); break;
        case 'water': noise(q, 0.3, 'bandpass', 1100, 0.9, 0.24 * k * L, 0.26, 0, 400); break;
        case 'soft': noise(q, 0.14, 'lowpass', 520, 1, 0.16 * k * L, 0.12); break;
        default: noise(q, 0.1, 'lowpass', 420, 1, 0.18 * k * L, 0.08); noise(q, 0.05, 'bandpass', 2600, 2, 0.04 * k * L, 0.04);
      }
    };
    hit(0);
    if (quad) hit(0.07);
    if (kind === 'rev') noise(t + 0.02, 0.05, 'highpass', 4200, 1, 0.05 * k, 0.04);   // the reverse-joint spring
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------------ movement loops for wheel / tread / hover legs
let mv = null;
function loopSrc(type, freq, q, out) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0;
  s.connect(f); f.connect(g); g.connect(out); s.start(0, Math.random() * 1.8);
  return { f, g };
}
function loopOsc(type, freq, cut, out) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut;
  const g = ctx.createGain(); g.gain.value = 0;
  o.connect(f); f.connect(g); g.connect(out); o.start();
  return { o, f, g };
}
// kind: 'tread' | 'wheel' | 'hover' | null, v: ground speed 0..1, on: grounded and alive
export function moveLoop(kind, v, on, dt = 1 / 60) {
  if (!ctx) return;
  if (!mv) {
    mv = {
      trR: loopSrc('bandpass', 170, 1.4, sfxBus), trM: loopOsc('sawtooth', 48, 220, sfxBus), clk: 0,
      whO: loopOsc('sawtooth', 140, 900, sfxBus), whN: loopSrc('bandpass', 1300, 0.8, sfxBus),
      hvN: loopSrc('bandpass', 380, 0.9, sfxBus), hvO: loopOsc('sine', 92, 400, sfxBus),
    };
  }
  const t = ctx.currentTime, s = AUDIO.muted ? 0 : 1, set = (n, g) => n.g.gain.setTargetAtTime(g * s, t, 0.08);
  const T = kind === 'tread' && on, W = kind === 'wheel' && on, H = kind === 'hover';
  set(mv.trR, T ? 0.05 + v * 0.3 : 0); set(mv.trM, T ? 0.05 + v * 0.06 : 0);
  if (T) mv.trM.o.frequency.setTargetAtTime(46 + v * 34, t, 0.15);
  set(mv.whO, W ? v * 0.05 : 0); set(mv.whN, W ? v * 0.14 : 0);
  if (W) { mv.whO.o.frequency.setTargetAtTime(110 + v * 300, t, 0.1); mv.whN.f.frequency.setTargetAtTime(900 + v * 1400, t, 0.1); }
  set(mv.hvN, H ? (on ? 0.07 : 0.04) + v * 0.12 : 0); set(mv.hvO, H ? 0.045 + v * 0.02 : 0);
  if (H) mv.hvO.o.frequency.setTargetAtTime(88 + v * 26 + Math.sin(t * 1.7) * 3, t, 0.2);
  // track links clanking over the sprockets
  if (T && v > 0.08 && !AUDIO.muted) {
    mv.clk -= dt * (5 + v * 16);
    if (mv.clk <= 0) { mv.clk += 1; OUT = sfxBus; PAN = 0; tone(t, 'triangle', 760 + Math.random() * 180, 600, 0.03 + v * 0.03, 0.03); }
  }
}

// ------------------------------------------------------------------ music
// A small step sequencer.  Each theme: tempo, key, a four-bar chord progression (scale degrees) and 16-step
// patterns.  Melodic patterns are scale steps above the bar's chord (0-9, a=10, b=11, c=12, '.' rest).
// Layers come in with intensity: pad and arp always, then bass, kick, hats, snare; the lead and the
// overdriven bass only at 1 (a boss is on the field).
const MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], PHR = [0, 1, 3, 5, 7, 8, 10];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const THEMES = {
  title: { bpm: 76, root: 45, sc: MIN, prog: [0, 5, 3, 6], pad: 'sawtooth', padCut: 1100, padG: 0.05,
    arp: '0.2.4.7.4.2.4.2.', arpT: 'triangle', arpO: 24, arpG: 0.03, arpDec: 0.4,
    bass: '0.......0.......', bassDec: 1.4, kick: 'x...............', kickG: 0.35, snare: '', hat: '' },
  garage: { bpm: 90, root: 50, sc: DOR, prog: [0, 3, 6, 4], pad: 'triangle', padCut: 1600, padG: 0.045,
    arp: '0..4..2..7..4...', arpT: 'triangle', arpO: 12, arpG: 0.05, arpDec: 0.35, bell: true,
    bass: '0..0..4...0.4...', bassDec: 0.3, kick: 'x.....x...x.....', kickG: 0.4, snare: '....x.......x...', snareG: 0.5, hat: '..x...x...x...x.' },
  drive: { bpm: 128, root: 45, sc: MIN, prog: [0, 0, 5, 6], pad: 'sawtooth', padCut: 900, padG: 0.03,
    arp: '0.4.7.4.0.4.7.4.', arpT: 'square', arpO: 12, arpG: 0.022, arpDec: 0.12,
    bass: '0.0.0.7.0.0.0.7.', bassDec: 0.16, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    lead: '7...6.4...4.6.7.9...7...6.4.2...' },
  dark: { bpm: 90, root: 41, sc: PHR, prog: [0, 1, 0, 6], pad: 'sawtooth', padCut: 600, padG: 0.045,
    arp: '0..4..7..4..0...', arpT: 'sine', arpO: 24, arpG: 0.04, arpDec: 0.5, bell: true,
    bass: '0...0...0..0.7..', bassDec: 0.35, kick: 'x.....x...x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.',
    lead: '0.......1...0...4.......3.1.0...' },
  heat: { bpm: 112, root: 40, sc: PHR, prog: [0, 1, 0, 6], pad: 'sawtooth', padCut: 800, padG: 0.03,
    arp: '0.1.4.1.0.1.4.7.', arpT: 'triangle', arpO: 12, arpG: 0.04, arpDec: 0.15,
    bass: '0..0..0.1..0..7.', bassDec: 0.18, kick: 'x..x..x...x..x..', snare: '....x..x....x...', hat: '..x...x...x.x.x.', tom: '.......x......xx',
    lead: '7.8.7.4...4.5.4.1.......0.1.4...' },
  cold: { bpm: 100, root: 47, sc: MIN, prog: [0, 5, 2, 6], pad: 'triangle', padCut: 1400, padG: 0.05,
    arp: '0..4..7..9..7..4', arpT: 'sine', arpO: 24, arpG: 0.045, arpDec: 0.6, bell: true,
    bass: '0.......4.......', bassDec: 0.8, kick: 'x.......x.......', snare: '........x.......', hat: '..x...x...x...x.',
    lead: '9.......7...4...7.......9.b.9...' },
  club: { bpm: 128, root: 41, sc: MIN, prog: [0, 0, 5, 3], pad: 'sawtooth', padCut: 1500, padG: 0.026,
    arp: '0.7.4.7.0.7.4.9.', arpT: 'square', arpO: 24, arpG: 0.016, arpDec: 0.08, arpI: 0.2,
    bass: '.0.0.0.0.0.0.5.4', bassDec: 0.14, kick: 'x...x...x...x...', kickG: 1.25, snare: '....x.......x...', hat: '..x...x...x...x.',
    lead: '7.7.9.7...4.5.4.7.7.9.b.9.7.4...' },
  neon: { bpm: 118, root: 45, sc: MIN, prog: [0, 5, 3, 4], pad: 'sawtooth', padCut: 1300, padG: 0.03,
    arp: '0247024702470247', arpT: 'square', arpO: 12, arpG: 0.018, arpDec: 0.09,
    bass: '.0.0.0.0.0.0.0.7', bassDec: 0.12, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '.x.x.x.x.x.x.x.x',
    lead: '7.9.a.9.7...4...7.9.a.c.a.9.7...' },
};
THEMES.result = { ...THEMES.title, kick: '', bass: '', arpG: 0.022 };
const THEME_OF = {};
for (const [th, keys] of Object.entries({
  dark: 'antares gorge storm night eclipse lockdown void hunted sabot fog thunder decap liberate cave',
  heat: 'desert dune forge ash heatwave noon haze quake twister salt beh flare refinery scrap',
  cold: 'snow icelake abyss lunar sky1 sky2 sky3 sky4 overcast meteor aerie surge tsunami gale',
  neon: 'cyber grid rift ion tloop polar paint ctf glad sprint highway atom stadium',
  club: 'club',
})) for (const k of keys.split(' ')) THEME_OF[k] = th;
export const themeFor = (env) => THEME_OF[env] || 'drive';

const MS = { th: null, next: null, t: 0, step: 0, I: 0, hold: 0, on: false };
const dig = (c) => (c >= '0' && c <= '9' ? c.charCodeAt(0) - 48 : c >= 'a' && c <= 'c' ? c.charCodeAt(0) - 87 : -1);
const note = (T, n) => T.root + 12 * Math.floor(n / 7) + T.sc[((n % 7) + 7) % 7];
function voice(t, type, freq, peak, a, dec, cut, out, det = 0) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; if (det) o.detune.value = det;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut;
  const g = ctx.createGain(); env(g, t, a, peak, dec);
  o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + a + dec + 0.05);
}
function pad(T, t, chord, len) {
  for (const n of [0, 2, 4]) {
    const fr = mtof(note(T, chord + n) + 12);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = T.pad; o.frequency.value = fr; o.detune.value = det;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = T.padCut;
      const g = ctx.createGain(); const pk = T.padG * 0.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + Math.min(0.6, len * 0.3));
      g.gain.setValueAtTime(pk, t + len * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.5);
      o.connect(f); f.connect(g); g.connect(musLP); o.start(t); o.stop(t + len + 0.6);
    }
  }
}
function musStep(T, t, I, boss) {
  const s = MS.step % 16, bar = Math.floor(MS.step / 16) % 4, chord = T.prog[bar], st = 60 / T.bpm / 4;
  OUT = musLP; PAN = 0;
  if (s === 0) pad(T, t, chord, st * 16);
  const at = (p, i = s) => p && p[i] && p[i] !== '.' ? p[i] : null;
  const c = at(T.arp);
  if (c && I >= (T.arpI ?? 0.25) || (c && MS.menu)) {
    const n = dig(c), fr = mtof(note(T, chord + n) + T.arpO);
    voice(t, T.arpT, fr, T.arpG * (0.7 + I * 0.5), 0.005, T.arpDec, 3200, musLP);
    if (T.bell) voice(t, 'sine', fr * 2.76, T.arpG * 0.25, 0.002, T.arpDec * 0.4, 9000, musLP);
  }
  const b = at(T.bass);
  if (b && I >= 0.15) {
    const fr = mtof(note(T, chord + dig(b)) - 12);
    voice(t, 'sawtooth', fr, 0.13 * Math.min(1, I + 0.2), 0.006, T.bassDec, 220 + I * 650, boss ? drive : musLP);
    voice(t, 'sine', fr, 0.12, 0.006, T.bassDec, 400, musLP);
  }
  if (at(T.kick) && I >= 0.2) tone(t, 'sine', 150, 42, 0.5 * (T.kickG || 1) * Math.min(1, I + 0.3), 0.2);
  if (at(T.snare) && I >= 0.45) { noise(t, 0.16, 'bandpass', 1800, 0.8, 0.22 * (T.snareG || 1), 0.14); tone(t, 'triangle', 230, 170, 0.06 * (T.snareG || 1), 0.08); }
  if (at(T.tom) && I >= 0.45) tone(t, 'sine', 190, 90, 0.28, 0.22);
  const hatOn = at(T.hat) || (boss && s % 2 === 1);
  if (hatOn && I >= 0.35) noise(t, 0.04, 'highpass', 7500, 1, 0.045 * I, 0.03);
  if (boss && T.lead) {
    const l = T.lead[MS.step % 32];
    if (l && l !== '.') {
      const fr = mtof(note(T, chord + dig(l)) + 12);
      voice(t, 'sawtooth', fr, 0.045, 0.02, st * 3.2, 2600, musLP, -6);
      voice(t, 'square', fr, 0.03, 0.02, st * 3.2, 2000, musLP, 6);
    }
    if (s === 0 && bar % 2 === 0) noise(t, 1.2, 'highpass', 5000, 0.6, 0.06, 1.1);   // crash
  }
}
// mode: a THEMES key or 'off'; I: 0..1 (1 = boss).  Call every frame in every state.
export function music(mode, I = 0.3, menu = false, sync) {
  if (!ctx || !musLP) return;
  const now = ctx.currentTime;
  if (now < MS.hold) return;
  if (!THEMES[mode] || AUDIO.muted || AUDIO.music <= 0) {
    if (MS.on) { musDuck.gain.setTargetAtTime(0, now, 0.4); MS.on = false; MS.th = MS.next = null; }
    return;
  }
  if (!MS.on) { musDuck.gain.cancelScheduledValues(now); musDuck.gain.setTargetAtTime(1, now, 0.6); MS.on = true; }
  MS.menu = menu;
  if (MS.th !== mode) { if (!MS.th) { MS.th = mode; MS.step = 0; MS.t = now + 0.1; } else MS.next = mode; }
  MS.I += (I - MS.I) * 0.03;
  if (MS.t < now - 0.2) MS.t = now + 0.05;   // resync after the tab was throttled
  if (sync !== undefined && MS.th === mode && !MS.next) {   // v89 pulse club: lock the step grid to the game's beat clock (sync = steps elapsed)
    const T = THEMES[MS.th], st = 60 / T.bpm / 4;
    if (MS.gn === undefined || MS.gn > sync + 4 || MS.gn < sync - 1) MS.gn = Math.ceil(sync);
    while (MS.gn < sync + 0.3 / st) { const t = now + (MS.gn - sync) * st; if (t > now - 0.02 && MS.gn >= 0) { MS.step = MS.gn; musStep(T, Math.max(now, t), MS.I, MS.I > 0.93); } MS.gn++; }
    MS.step = MS.gn; MS.t = now + (MS.gn - sync) * st; return;
  }
  MS.gn = undefined;
  while (MS.t < now + 0.3) {
    if (MS.next && MS.step % 16 === 0) { MS.th = MS.next; MS.next = null; MS.step = 0; }
    const T = THEMES[MS.th];
    musStep(T, MS.t, MS.I, MS.I > 0.93);
    MS.t += 60 / T.bpm / 4; MS.step++;
  }
}
export function musicMuffle(on) {
  if (!musLP) return;
  musLP.frequency.setTargetAtTime(on ? 650 : 18000, ctx.currentTime, 0.12);
}

// victory / defeat cues: duck the music, play, hold it off for a few seconds
export function stinger(kind) {
  if (!ctx || AUDIO.muted) return;
  try {
    const t = ctx.currentTime + 0.05;
    musDuck.gain.cancelScheduledValues(t); musDuck.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    MS.on = false; MS.th = MS.next = null; MS.hold = t + (kind === 'win' ? 4.2 : 4.8);
    OUT = sfxBus; PAN = 0;
    const brass = (q, notes, dur, pk) => { for (const n of notes) for (const det of [-8, 8]) voice(q, 'sawtooth', mtof(n), pk, 0.04, dur, 2400, sfxBus, det); };
    const timp = (q, f) => { tone(q, 'sine', f, f * 0.7, 0.5, 0.5); noise(q, 0.2, 'lowpass', 300, 1, 0.25, 0.18); };
    if (kind === 'win') {
      [[[60, 64, 67], 0, 0.22], [[60, 65, 69], 0.24, 0.22], [[62, 67, 71], 0.48, 0.24], [[64, 67, 72, 76], 0.78, 2.4]].forEach(([n, d, len], i) => {
        brass(t + d, n, len, i === 3 ? 0.05 : 0.04); timp(t + d, i === 3 ? 65 : 82);
      });
      noise(t + 0.78, 2.6, 'highpass', 5000, 0.5, 0.12, 2.4);
      [84, 88, 91, 96].forEach((n, i) => voice(t + 1.0 + i * 0.09, 'triangle', mtof(n), 0.04, 0.005, 0.6, 6000, sfxBus));
    } else {
      [[[57, 60, 64], 0, 0.9], [[55, 58, 61], 0.95, 0.9], [[52, 55, 59], 1.9, 2.6]].forEach(([n, d, len]) => brass(t + d, n, len, 0.035));
      tone(t + 1.9, 'sine', 41, 30, 0.5, 2.6, 0.2); noise(t + 1.9, 2.8, 'lowpass', 400, 0.7, 0.25, 2.6, 0, 80);
      timp(t, 70); timp(t + 0.95, 62);
    }
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------------ ambience
// continuous layers (noise or oscillator loops) plus occasional one-shots (crickets, birds, bubbles...),
// mixed per environment.  `AMBS.surf` also picks the footstep sound.
const AMB = {
  rain: 'gorge storm thunder surge', wind: 'snow icelake desert dune gale twister haze salt sky1 sky2 aerie autumn',
  rumble: 'ash forge quake void cave', water: 'antares surge tsunami abyss fog', hum: 'cyber grid factory atom lockdown scrap refinery club',
  space: 'lunar void sky3 sky4 meteor rift cyber ion', crowd: 'glad stadium', city: 'day dusk dawn lens topple blackout ctf paint highway chase evac shield front fort supply fuse sprint maze decap polar',
  cicada: 'heatwave jungle noon', crickets: 'night lockdown sabot fog liberate', birds: 'jungle autumn dawn', bubbles: 'abyss toxic', crackle: 'forge ash refinery heatwave',
  clank: 'gorge factory scrap wreck refinery atom liberate', drip: 'creep abyss cave', foghorn: 'antares fog',
};
const AMB_G = { rain: 0.35, wind: 0.6, rumble: 0.3, water: 0.4, hum: 0.35, space: 0.25, crowd: 0.55, city: 0.25, cicada: 0.3 };
const AMB_R = { crickets: 1.6, birds: 0.35, bubbles: 1.2, crackle: 2.5, clank: 0.3, drip: 0.5, foghorn: 0.04 };
const SURF = { snow: 'snow', icelake: 'ice', desert: 'sand', dune: 'sand', gale: 'sand', twister: 'sand', salt: 'sand', beh: 'sand',
  jungle: 'soft', creep: 'soft', autumn: 'soft', abyss: 'water', gorge: 'water', antares: 'water', storm: 'water', thunder: 'water', surge: 'water', tsunami: 'water' };
export const AMBS = { surf: 'hard', env: null, lvl: 1, crowd: 0 };
let amb = null, ambOn = {}, gust = 0.5, gustT = 0;
function buildAmb() {
  // wide layers: two decorrelated noise loops panned apart
  const side = (p) => { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(ambBus); return n; }, pl = side(-0.65), pr = side(0.65);
  amb = {
    rain: [loopSrc('bandpass', 2800, 0.4, pl), loopSrc('bandpass', 3300, 0.4, pr), loopSrc('lowpass', 900, 0.5, ambBus)],
    wind: [loopSrc('bandpass', 500, 1.3, pl), loopSrc('bandpass', 760, 1.6, pr)],
    rumble: [loopSrc('lowpass', 110, 1, ambBus), loopOsc('sine', 38, 200, ambBus)],
    water: [loopSrc('lowpass', 520, 0.6, pl), loopSrc('lowpass', 610, 0.6, pr)],
    hum: [loopOsc('sawtooth', 50, 240, ambBus), loopOsc('sine', 100, 300, ambBus)],
    space: [loopOsc('sine', 41, 300, ambBus), loopOsc('sine', 61.8, 300, ambBus), loopSrc('highpass', 7000, 0.5, ambBus)],
    crowd: [loopSrc('bandpass', 650, 0.7, pl), loopSrc('bandpass', 1500, 0.8, pr)],
    city: [loopSrc('lowpass', 260, 0.7, ambBus), loopOsc('sawtooth', 58, 160, ambBus)],
    cicada: [loopSrc('bandpass', 5200, 7, ambBus)],
  };
  // cicadas pulse: modulate the layer's gain with a 34 Hz LFO
  const lfo = ctx.createOscillator(); lfo.frequency.value = 34; const lg = ctx.createGain(); lg.gain.value = 0.5;
  lfo.connect(lg); const cg = ctx.createGain(); cg.gain.value = 0.5; lg.connect(cg.gain); lfo.start();
  amb.cicada[0].g.disconnect(); amb.cicada[0].g.connect(cg); cg.connect(ambBus);
}
// env: the mission's lighting preset key, 'hangar', or null for silence; lvl scales it (quieter on menus)
export function ambience(env, lvl = 1) {
  if (!ctx) return;
  if (!amb) buildAmb();
  AMBS.env = env; AMBS.lvl = lvl; AMBS.surf = SURF[env] || 'hard';
  ambOn = {};
  if (env === 'hangar') ambOn = { hum: 0.5, clank: 0.4 };
  else if (env) for (const [k, list] of Object.entries(AMB)) if (list.split(' ').includes(env)) ambOn[k] = 1;
  if (env && !ambOn.wind && !ambOn.water && env !== 'hangar' && !ambOn.space) ambOn.wind = 0.35;   // a little air everywhere
  if (ambOn.space && env !== 'void' && env !== 'lunar') ambOn.space = 0.5;
}
const AMB_CONT = ['rain', 'wind', 'rumble', 'water', 'hum', 'space', 'crowd', 'city', 'cicada'];
export function ambTick(dt) {
  if (!ctx || !amb) return;
  const t = ctx.currentTime, mute = AUDIO.muted ? 0 : 1, L = AMBS.lvl * mute;
  gustT -= dt; if (gustT <= 0) { gustT = 1.5 + Math.random() * 3; gust = 0.25 + Math.random() * 0.75; }
  const swell = 0.6 + 0.4 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
  for (const k of AMB_CONT) {
    const on = (ambOn[k] || 0) * L * AMB_G[k];
    const layer = amb[k];
    layer.forEach((n, i) => {
      let g = on;
      if (k === 'wind') { g *= gust * (i ? 0.8 : 1); n.f.frequency.setTargetAtTime((i ? 700 : 380) + gust * 500, t, 0.8); }
      else if (k === 'water') g *= i ? 0.9 * (0.6 + 0.4 * Math.sin(t * 0.5 + 2)) : swell;
      else if (k === 'rain') g *= i === 2 ? 0.6 : 0.5;
      else if (k === 'rumble') g *= i ? 0.25 : 0.9 + 0.3 * Math.sin(t * 0.4);
      else if (k === 'hum') g *= i ? 0.12 : 0.1;
      else if (k === 'space') g *= i === 2 ? 0.05 : 0.18;
      else if (k === 'crowd') g *= (0.35 + AMBS.crowd * 0.9) * (i ? 0.7 : 1) * (0.85 + 0.15 * swell);
      else if (k === 'city') g *= i ? 0.05 : 0.6;
      n.g.gain.setTargetAtTime(g, t, 0.6);
    });
  }
  if (!L) return;
  OUT = ambBus;
  for (const [k, r] of Object.entries(AMB_R)) {
    if (!ambOn[k] || Math.random() > r * ambOn[k] * dt) continue;
    PAN = (Math.random() - 0.5) * 1.4;
    const q = t + 0.02, v = L;
    switch (k) {
      case 'crickets': { const f = 4200 + Math.random() * 700; for (let i = 0; i < 3 + (Math.random() * 3 | 0); i++) tone(q + i * 0.055, 'sine', f, f, 0.012 * v, 0.03); break; }
      case 'birds': { let f = 2000 + Math.random() * 1200; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) { tone(q + i * 0.13, 'sine', f, f * (1.2 + Math.random() * 0.4), 0.018 * v, 0.09, 0.01); f *= 0.9 + Math.random() * 0.3; } break; }
      case 'bubbles': { const f = 280 + Math.random() * 500; tone(q, 'sine', f, f * 2.2, 0.03 * v, 0.06, 0.005); break; }
      case 'crackle': noise(q, 0.03, 'highpass', 2500 + Math.random() * 2500, 1, 0.05 * v, 0.02); break;
      case 'clank': { const f = 300 + Math.random() * 300; for (const m of [1, 2.76, 5.4]) tone(q, 'sine', f * m, f * m * 0.98, 0.025 * v / m, 0.9); noise(q, 0.05, 'lowpass', 1200, 1, 0.04 * v, 0.04); break; }
      case 'drip': tone(q, 'sine', 1500 + Math.random() * 600, 600, 0.025 * v, 0.06, 0.002); break;
      case 'foghorn': PAN = 0; for (const f of [98, 146.8]) voice(q, 'sawtooth', f, 0.035 * v, 0.6, 2.8, 450, ambBus); break;
    }
  }
}
