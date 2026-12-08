// Rules shared by the Worker routes (kept out of index.js: a Worker's entry module may only export handlers).
// ---------------------------------------------------------------- daily definition (mirror of site/main.js dailyMission)
// Keep in sync with main.js: ENV_CN key order, MODS key order, the boss list and the order rnd() is consumed.
export const DAILY_ALGO = 1;
const ENV_KEYS = ['day', 'dawn', 'dusk', 'night', 'snow', 'desert', 'storm', 'ash'];
const MOD_KEYS = ['glass', 'elite', 'nofix'];
const BOSS_KEYS = ['tyrant', 'phantom', 'colossus'];
function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function dailyDef(ds) {
  let h = 2166136261; for (const ch of 'iv-daily-' + ds) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = mulberry32(h), pick = (a) => a[Math.floor(rnd() * a.length)];
  const env = pick(ENV_KEYS);
  const m1 = pick(MOD_KEYS), forceMods = [m1];
  if (rnd() < 0.5) forceMods.push(pick(MOD_KEYS.filter((k) => k !== m1)));
  const boss = pick(BOSS_KEYS);
  return { date: ds, seed: 100 + (h % 800), env, boss, forceMods };
}

// ---------------------------------------------------------------- validation
const B = { tMin: 60, tMax: 3600, killsMin: 8, hitRatio: 1.5, dpsMax: 3000, dmgMin: 1500 };
const BAD_WORDS = ['admin', 'fuck', 'shit', '傻逼', '操你'];
const KEY_RE = /^[a-z0-9_]{1,24}$/;
export const PID_RE = /^[0-9a-f]{32}$/;
export const BOARD_RE = /^(daily@(\d{4}-\d{2}-\d{2})|[a-z0-9_]{1,24})\.(easy|normal|hard)$/;

export function cleanName(n) {
  n = String(n ?? '').replace(/[\x00-\x1f\x7f<>&"']/g, '').trim().slice(0, 16);
  if ([...n].length < 2) return null;
  const lo = n.toLowerCase();
  if (BAD_WORDS.some((w) => lo.includes(w))) return null;
  return n;
}
export const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export function validate(d, now = Date.now()) {
  if (!PID_RE.test(String(d.pid || ''))) return 'bad player id';
  if (!cleanName(d.name)) return 'nickname must be 2-16 characters';
  const m = BOARD_RE.exec(String(d.key || ''));
  if (!m) return 'bad board key';
  if (m[3] !== d.diff) return 'difficulty does not match the board';
  const num = (k, lo, hi) => { const v = d[k]; if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw new Error(`bad ${k}`); return v; };
  let t, dd;
  try {
    t = num('time', B.tMin, B.tMax); num('kills', B.killsMin, 5000);
    const shots = num('shots', 0, 1e6), hits = num('hits', 0, 1e6);
    if (hits > shots * B.hitRatio + 5) return 'more hits than shots allow';
    dd = num('dmgDealt', B.dmgMin, 1e8); num('dmgTaken', 0, 1e8); num('hpK', 0, 1.0001);
  } catch (e) { return `${e.message} (outside the allowed range)`; }
  if (dd > t * B.dpsMax) return 'damage per second is implausible';
  for (const k of ['frame', 'R', 'L', 'S']) if (!KEY_RE.test(String(d[k] ?? ''))) return `bad ${k}`;
  const mods = d.mods;
  if (!Array.isArray(mods) || mods.some((x) => !MOD_KEYS.includes(x))) return 'bad modifiers';
  if (m[2]) {   // daily: today or a day either side (time zones), and the definition must match the date
    const ds = m[2];
    if (![-1, 0, 1].map((k) => isoDay(now + k * 864e5)).includes(ds)) return 'this daily challenge is closed';
    if (d.mission !== 'daily') return 'mission does not match the board';
    const want = dailyDef(ds), got = d.daily || {};
    for (const f of ['seed', 'env', 'boss']) if (got[f] !== want[f]) return `daily ${f} does not match today's challenge`;
    if (JSON.stringify([...(got.forceMods || [])].sort()) !== JSON.stringify([...want.forceMods].sort())) return 'daily modifiers do not match';
    if (want.forceMods.some((f) => !mods.includes(f))) return 'forced modifiers missing';
  } else if (d.mission !== m[1]) return 'mission does not match the board';
  return null;
}

