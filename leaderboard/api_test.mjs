// API contract test for the leaderboard backends (mock server and the Cloudflare Worker).
//   node leaderboard/api_test.mjs http://127.0.0.1:8217 [ADMIN_TOKEN]
// Uses fresh random player ids, so it can run against a database that already has entries.
// Exercises: health / daily definition, valid daily submit, improvement / no improvement, ranking order,
// sanity rejections, wrong daily definition, rename, per-player rate limit, forget, CORS, admin delete + ban.
const base = (process.argv[2] || 'http://127.0.0.1:8215').replace(/\/+$/, '');
const admin = process.argv[3] || '';
const ORIGIN = 'http://localhost:8211';
let fails = 0, n = 0;
const ok = (cond, msg, extra) => { n++; if (cond) console.log('  ok  ', msg); else { fails++; console.log('  FAIL', msg, extra !== undefined ? JSON.stringify(extra) : ''); } };
const pid = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function call(path, body, headers = {}) {
  const r = await fetch(base + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...headers }, body: JSON.stringify(body) } : { headers: { Origin: ORIGIN } });
  return { status: r.status, cors: r.headers.get('access-control-allow-origin'), j: await r.json().catch(() => ({})) };
}

const h = await call('/v1/health');
ok(h.status === 200 && h.j.ok, 'health', h);
const D = h.j.today, diff = 'hard', key = `daily@${D.date}.${diff}`;
ok(h.cors === ORIGIN, 'CORS allows the dev origin', h.cors);
const run = (p, extra = {}) => ({ pid: p, name: 'Tester', key, mission: 'daily', diff, time: 200, kills: 40, shots: 1000, hits: 600, dmgDealt: 50000,
  dmgTaken: 500, hpK: 0.5, rank: 'A', mods: D.forceMods.slice(), frame: 'std', R: 'rifle', L: 'gatling', S: 'missile', ver: 'test',
  daily: { date: D.date, seed: D.seed, env: D.env, boss: D.boss, forceMods: D.forceMods.slice() }, ...extra });

const A = pid(), Bp = pid();
let r = await call('/v1/submit', run(A, { name: 'Alpha', time: 300 }));
ok(r.status === 200 && r.j.ok && r.j.improved, 'valid daily win accepted', r.j);
const before = r.j.total;
r = await call('/v1/submit', run(Bp, { name: 'Bravo', time: 250 }));
ok(r.j.ok && r.j.total === before + 1, 'second player adds a row', r.j);
r = await call('/v1/submit', run(A, { name: 'Alpha', time: 320 }));
ok(r.j.ok && !r.j.improved && r.j.best === 300, 'slower run keeps the best', r.j);
r = await call('/v1/submit', run(A, { name: 'Alpha2', time: 240 }));
ok(r.j.ok && r.j.improved && r.j.best === 240, 'faster run improves', r.j);
let b = await call(`/v1/board?key=${encodeURIComponent(key)}&limit=50&pid=${A}`);
const ia = b.j.entries.findIndex((e) => e.name === 'Alpha2'), ib = b.j.entries.findIndex((e) => e.name === 'Bravo');
ok(b.j.ok && ia >= 0 && ib >= 0 && ia < ib, 'board is ordered by time (240 before 250)', b.j.entries.map((e) => [e.name, e.time]));
ok(b.j.you && b.j.you.name === 'Alpha2' && b.j.you.rank === ia + 1, '"you" row matches', b.j.you);
ok(b.j.entries.every((e) => !('pid' in e)), 'player ids are not exposed');

const bad = async (extra, msg, p = pid()) => { const x = await call('/v1/submit', run(p, extra)); ok(x.status >= 400 && !x.j.ok, `rejects ${msg}`, x.j); };
await bad({ time: 20 }, 'a 20 s run');
await bad({ kills: 2 }, 'too few kills');
await bad({ dmgDealt: 900000 }, 'implausible damage per second');
await bad({ hits: 5000 }, 'more hits than shots');
await bad({ daily: { date: D.date, seed: D.seed + 1, env: D.env, boss: D.boss, forceMods: D.forceMods } }, 'a wrong daily seed');
await bad({ mods: [] }, 'missing forced modifiers');
await bad({ key: 'daily@2020-01-01.hard', daily: { date: '2020-01-01' } }, 'a closed daily');
await bad({ name: 'x' }, 'a one-letter nickname');
{ const p = pid(), x = await call('/v1/submit', run(p, { name: '<b>Neo</b>' }));
  const bb = await call(`/v1/board?key=${encodeURIComponent(key)}&limit=1&pid=${p}`);
  ok(x.j.ok && bb.j.you && !/[<>]/.test(bb.j.you.name), 'markup is stripped from nicknames', bb.j.you); await call('/v1/forget', { pid: p }); }
await bad({ diff: 'easy' }, 'difficulty / board mismatch');
await bad({ frame: '../etc' }, 'a bad frame key');

const C = pid(); let last;
for (let i = 0; i < 7; i++) last = await call('/v1/submit', run(C, { name: 'Charlie', time: 400 - i }));
ok(last.status === 429, 'per-player rate limit (7th submit in 10 min)', last);

r = await call('/v1/submit', run(pid(), { key: 'drill.normal', mission: 'drill', diff: 'normal', daily: undefined, mods: [] }));
ok(r.j.ok, 'per-mission board accepts a drill win', r.j);

r = await call('/v1/forget', { pid: A });
ok(r.j.ok && r.j.removed >= 1, 'forget removes the entries', r.j);
b = await call(`/v1/board?key=${encodeURIComponent(key)}&limit=50&pid=${A}`);
ok(b.j.you === null && !b.j.entries.some((e) => e.name === 'Alpha2'), 'forgotten player is gone');

if (admin) {
  r = await call('/v1/admin/delete', { pid: Bp, ban: true }, { Authorization: 'Bearer wrong' });
  ok(r.status === 401, 'admin endpoint refuses a wrong token', r.j);
  r = await call('/v1/admin/delete', { pid: Bp, ban: true }, { Authorization: 'Bearer ' + admin });
  ok(r.j.ok && r.j.removed >= 1 && r.j.banned, 'admin delete + ban', r.j);
  r = await call('/v1/submit', run(Bp, { name: 'Bravo', time: 230 }));
  ok(r.status === 403, 'banned player cannot submit', r.j);
}
console.log(`\n${n - fails} / ${n} passed against ${base}`);
process.exit(fails ? 1 : 0);
