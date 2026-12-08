// Iron Vanguard leaderboard Worker (Cloudflare Workers + D1). Same API as ../mock_server.py:
//   GET  /v1/health
//   GET  /v1/board?key=daily@2026-12-08.normal&pid=<id>&limit=10   -> {ok, key, total, entries[], you}
//   POST /v1/submit  {pid, name, key, mission, diff, time, kills, shots, hits, dmgDealt, dmgTaken, hpK, rank, mods[],
//                     frame, R, L, S, ver, daily?: {date, seed, env, boss, forceMods[]}} -> {ok, rank, total, best, improved}
//   POST /v1/forget  {pid}                                         -> {ok, removed}
//   POST /v1/admin/delete  (Authorization: Bearer ADMIN_TOKEN) {pid, board?, ban?}
// Checks (LEADERBOARD.md §3): the daily definition is recomputed from the date, sanity bounds on the stats,
// rate limits per player id and per salted IP hash, nickname cleaning, bans.

import { DAILY_ALGO, dailyDef, validate, cleanName, PID_RE, BOARD_RE, isoDay } from './rules.js';

// ---------------------------------------------------------------- helpers
const json = (obj, status, cors) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors } });
function corsFor(req, env) {
  const o = req.headers.get('Origin') || '';
  const allow = String(env.ALLOW_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const h = { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', Vary: 'Origin' };
  if (allow.includes(o)) h['Access-Control-Allow-Origin'] = o;
  return h;
}
async function ipHash(req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode((env.IP_SALT || 'dev-salt') + '|' + ip));
  return [...new Uint8Array(buf).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function limited(env, bucket, n, windowS) {   // counts accepted requests in D1 (authoritative across isolates)
  const now = Math.floor(Date.now() / 1000);
  const r = await env.DB.prepare('SELECT COUNT(*) AS c FROM hits WHERE bucket = ?1 AND at > ?2').bind(bucket, now - windowS).first();
  return (r ? r.c : 0) >= n;
}
const note = (env, bucket) => env.DB.prepare('INSERT INTO hits (bucket, at) VALUES (?1, ?2)').bind(bucket, Math.floor(Date.now() / 1000));
const READS = new Map();   // best-effort read limit per isolate (D1 writes on every read would be wasteful)
function readLimited(ip) {
  const now = Date.now(), q = (READS.get(ip) || []).filter((x) => now - x < 60000);
  if (READS.size > 5000) READS.clear();
  if (q.length >= 60) { READS.set(ip, q); return true; }
  q.push(now); READS.set(ip, q); return false;
}
const pub = (e, rank) => ({ rank, name: e.name, time: e.time, kills: e.kills, dmgTaken: e.dmg_taken, hpK: e.hp_k, frame: e.frame, R: e.r, L: e.l, S: e.s, mods: JSON.parse(e.mods || '[]'), at: e.at });
const BETTER = 'board = ?1 AND (time < ?2 OR (time = ?2 AND (dmg_taken < ?3 OR (dmg_taken = ?3 AND at < ?4))))';
async function rankOf(env, board, e) {
  const r = await env.DB.prepare(`SELECT COUNT(*) AS c FROM scores WHERE ${BETTER}`).bind(board, e.time, e.dmg_taken, e.at).first();
  return (r ? r.c : 0) + 1;
}
async function total(env, board) { const r = await env.DB.prepare('SELECT COUNT(*) AS c FROM scores WHERE board = ?1').bind(board).first(); return r ? r.c : 0; }

// ---------------------------------------------------------------- routes
async function board(url, env, cors, ih) {
  if (readLimited(ih)) return json({ ok: false, error: 'too many requests' }, 429, cors);
  const key = url.searchParams.get('key') || '', pid = url.searchParams.get('pid') || '';
  if (!BOARD_RE.test(key)) return json({ ok: false, error: 'bad board key' }, 400, cors);
  const lim = Math.max(1, Math.min(50, parseInt(url.searchParams.get('limit') || '10', 10) || 10));
  const rows = (await env.DB.prepare('SELECT * FROM scores WHERE board = ?1 ORDER BY time, dmg_taken, at LIMIT ?2').bind(key, lim).all()).results || [];
  let you = null;
  if (PID_RE.test(pid)) {
    const mine = await env.DB.prepare('SELECT * FROM scores WHERE board = ?1 AND pid = ?2').bind(key, pid).first();
    if (mine) you = pub(mine, await rankOf(env, key, mine));
  }
  return json({ ok: true, key, total: await total(env, key), entries: rows.map((e, i) => pub(e, i + 1)), you }, 200, cors);
}

async function submit(req, env, cors, ih) {
  let d; try { d = await readBody(req); } catch (e) { return json({ ok: false, error: 'bad request body' }, 400, cors); }
  const pb = 'p:' + String(d.pid || '').slice(0, 32), ib = 'i:' + ih;
  if (await limited(env, ib, +(env.IP_LIMIT || 60), 600) || await limited(env, pb, 6, 600)) return json({ ok: false, error: 'too many submissions, try again in a few minutes' }, 429, cors);
  const err = validate(d);
  if (err) { await note(env, ib).run(); return json({ ok: false, error: err }, 422, cors); }   // rejected tries count toward the IP limit
  if (await env.DB.prepare('SELECT 1 FROM bans WHERE pid = ?1').bind(d.pid).first()) return json({ ok: false, error: 'this player id is banned' }, 403, cors);
  const name = cleanName(d.name);
  const e = { board: d.key, pid: d.pid, name, time: Math.round(d.time * 10) / 10, dmg_taken: Math.round(d.dmgTaken), kills: Math.round(d.kills), shots: Math.round(d.shots),
    hits: Math.round(d.hits), dmg_dealt: Math.round(d.dmgDealt), hp_k: Math.round(d.hpK * 1000) / 1000, rank: String(d.rank || '').slice(0, 1), mods: JSON.stringify(d.mods),
    frame: d.frame, r: d.R, l: d.L, s: d.S, ver: String(d.ver || '').slice(0, 16), at: Math.floor(Date.now() / 1000) };
  const old = await env.DB.prepare('SELECT time, dmg_taken, at FROM scores WHERE board = ?1 AND pid = ?2').bind(e.board, e.pid).first();
  const improved = !old || e.time < old.time || (e.time === old.time && e.dmg_taken < old.dmg_taken);
  const stmts = [note(env, ib), note(env, pb), env.DB.prepare('UPDATE scores SET name = ?2 WHERE pid = ?1').bind(e.pid, name)];   // a rename applies to every board
  if (improved) {
    const cols = Object.keys(e);
    stmts.push(env.DB.prepare(`INSERT OR REPLACE INTO scores (${cols.join(', ')}) VALUES (${cols.map((c, i) => '?' + (i + 1)).join(', ')})`).bind(...cols.map((c) => e[c])));
  }
  await env.DB.batch(stmts);
  const cur = improved ? e : { ...old };
  return json({ ok: true, rank: await rankOf(env, e.board, cur), total: await total(env, e.board), best: cur.time, improved }, 200, cors);
}

async function forget(req, env, cors, ih) {
  let d; try { d = await readBody(req); } catch (e) { return json({ ok: false, error: 'bad request body' }, 400, cors); }
  if (!PID_RE.test(String(d.pid || ''))) return json({ ok: false, error: 'bad player id' }, 400, cors);
  if (await limited(env, 'f:' + ih, 10, 600)) return json({ ok: false, error: 'too many requests' }, 429, cors);
  const r = await env.DB.batch([note(env, 'f:' + ih), env.DB.prepare('DELETE FROM scores WHERE pid = ?1').bind(d.pid), env.DB.prepare("DELETE FROM hits WHERE bucket = ?1").bind('p:' + d.pid)]);
  return json({ ok: true, removed: r[1].meta.changes || 0 }, 200, cors);
}

async function adminDelete(req, env, cors) {
  const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.ADMIN_TOKEN || tok !== env.ADMIN_TOKEN) return json({ ok: false, error: 'unauthorised' }, 401, cors);
  const d = await readBody(req);
  if (!PID_RE.test(String(d.pid || ''))) return json({ ok: false, error: 'bad player id' }, 400, cors);
  const st = [d.board ? env.DB.prepare('DELETE FROM scores WHERE pid = ?1 AND board = ?2').bind(d.pid, d.board) : env.DB.prepare('DELETE FROM scores WHERE pid = ?1').bind(d.pid)];
  if (d.ban) st.push(env.DB.prepare('INSERT OR REPLACE INTO bans (pid, at) VALUES (?1, ?2)').bind(d.pid, Math.floor(Date.now() / 1000)));
  const r = await env.DB.batch(st);
  return json({ ok: true, removed: r[0].meta.changes || 0, banned: !!d.ban }, 200, cors);
}

async function readBody(req) {
  const t = await req.text();
  if (t.length > 4096) throw new Error('too large');
  const d = JSON.parse(t || '{}');
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('not an object');
  return d;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), cors = corsFor(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const ih = await ipHash(req, env);
      if (req.method === 'GET' && url.pathname === '/v1/health') return json({ ok: true, algo: DAILY_ALGO, today: dailyDef(isoDay(Date.now())) }, 200, cors);
      if (req.method === 'GET' && url.pathname === '/v1/board') return await board(url, env, cors, ih);
      if (req.method === 'POST' && url.pathname === '/v1/submit') return await submit(req, env, cors, ih);
      if (req.method === 'POST' && url.pathname === '/v1/forget') return await forget(req, env, cors, ih);
      if (req.method === 'POST' && url.pathname === '/v1/admin/delete') return await adminDelete(req, env, cors);
      return json({ ok: false, error: 'not found' }, 404, cors);
    } catch (e) {
      console.error(e && e.stack ? e.stack : e);
      return json({ ok: false, error: 'server error' }, 500, cors);
    }
  },
  async scheduled(ev, env) {   // daily housekeeping
    await env.DB.prepare('DELETE FROM hits WHERE at < ?1').bind(Math.floor(Date.now() / 1000) - 86400).run();
  },
};
