# Iron Vanguard leaderboard: LOCAL MOCK SERVER (prototype, see ../LEADERBOARD.md).
# Python stdlib only. Not for deployment: JSON file storage, in-memory rate limits, no TLS.
#
#   python leaderboard/mock_server.py [port]          serve on 127.0.0.1:<port> (default 8215)
#   python leaderboard/mock_server.py --seed-demo     add a few fake rivals to today's daily boards, then exit
#
# API (all JSON):
#   GET  /v1/health
#   GET  /v1/board?key=daily@2026-12-08.normal&pid=<id>&limit=10   -> {key, total, entries[], you}
#   POST /v1/submit   {pid, name, key, mission, diff, time, kills, shots, hits, dmgDealt, dmgTaken, hpK, rank,
#                      mods[], frame, R, L, S, ver, daily?: {date, seed, env, boss, forceMods[]}}
#                     -> {ok, rank, total, best, improved} | {ok: false, error}
#   POST /v1/forget   {pid}  -> removes every entry of that player id
import json, os, re, sys, time, threading, datetime, random
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data.json')
LOCK = threading.Lock()
ALLOW_ORIGINS = re.compile(r'^https?://(localhost|127\.0\.0\.1)(:\d+)?$')

# ---------------------------------------------------------------- daily definition (mirror of main.js dailyMission)
# Keep in sync with site/main.js: ENV_CN key order, MODS key order, the boss list and the order rnd() is consumed.
DAILY_ALGO = 1
ENV_KEYS = ['day', 'dawn', 'dusk', 'night', 'snow', 'desert', 'storm', 'ash']
MOD_KEYS = ['glass', 'elite', 'nofix']
BOSS_KEYS = ['tyrant', 'phantom', 'colossus']
M32 = 0xFFFFFFFF

def imul(a, b): return (a * b) & M32

def mulberry32(a):
    st = [a & M32]
    def rnd():
        st[0] = (st[0] + 0x6D2B79F5) & M32
        a = st[0]
        t = imul(a ^ (a >> 15), 1 | a)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & M32) ^ t
        return ((t ^ (t >> 14)) & M32) / 4294967296
    return rnd

def daily_def(ds):
    h = 2166136261
    for ch in 'iv-daily-' + ds:
        h ^= ord(ch); h = imul(h, 16777619)
    rnd = mulberry32(h)
    pick = lambda arr: arr[int(rnd() * len(arr))]
    env = pick(ENV_KEYS)
    m1 = pick(MOD_KEYS); force = [m1]
    if rnd() < 0.5: force.append(pick([k for k in MOD_KEYS if k != m1]))
    boss = pick(BOSS_KEYS)
    return {'date': ds, 'seed': 100 + (h % 800), 'env': env, 'boss': boss, 'forceMods': force}

# ---------------------------------------------------------------- validation
DIFFS = {'easy', 'normal', 'hard'}
FRAMES = None   # unknown in the mock: any short [a-z0-9_] key is accepted
KEY_RE = re.compile(r'^[a-z0-9_]{1,24}$')
BAD_WORDS = ('admin', 'fuck', 'shit', '傻逼', '操你')
BOUNDS = dict(t_min=60, t_max=3600, kills_min=8, hit_ratio=1.5, dps_max=3000, dmg_min=1500)

def clean_name(n):
    n = re.sub(r'[\x00-\x1f\x7f<>&"\']', '', str(n or '')).strip()[:16]
    if len(n) < 2: return None
    if any(w in n.lower() for w in BAD_WORDS): return None
    return n

def num(d, k, lo=0, hi=1e9):
    v = d.get(k)
    if not isinstance(v, (int, float)) or v != v or v < lo or v > hi: raise ValueError(f'bad {k}')
    return float(v)

def validate(d):
    pid = str(d.get('pid', ''))
    if not re.fullmatch(r'[0-9a-f]{32}', pid): return 'bad player id'
    name = clean_name(d.get('name'))
    if not name: return 'nickname must be 2-16 characters'
    key = str(d.get('key', ''))
    m = re.fullmatch(r'(daily@(\d{4}-\d{2}-\d{2})|[a-z0-9_]{1,24})\.(easy|normal|hard)', key)
    if not m: return 'bad board key'
    if m.group(3) != d.get('diff'): return 'difficulty does not match the board'
    try:
        t = num(d, 'time', BOUNDS['t_min'], BOUNDS['t_max'])
        kills = num(d, 'kills', BOUNDS['kills_min'], 5000)
        shots = num(d, 'shots', 0, 1e6); hits = num(d, 'hits', 0, 1e6)
        dd = num(d, 'dmgDealt', BOUNDS['dmg_min'], 1e8); num(d, 'dmgTaken', 0, 1e8); num(d, 'hpK', 0, 1.0001)
    except ValueError as e:
        return f'{e} (outside the allowed range)'
    if hits > shots * BOUNDS['hit_ratio'] + 5: return 'more hits than shots allow'
    if dd > t * BOUNDS['dps_max']: return 'damage per second is implausible'
    for k in ('frame', 'R', 'L', 'S'):
        if not KEY_RE.match(str(d.get(k, ''))): return f'bad {k}'
    mods = d.get('mods', [])
    if not isinstance(mods, list) or any(x not in MOD_KEYS for x in mods): return 'bad modifiers'
    if m.group(2):   # daily: date must be today or yesterday (server UTC +/- a day covers time zones) and the definition must match
        ds = m.group(2)
        today = datetime.date.today()
        ok_dates = {(today + datetime.timedelta(days=k)).isoformat() for k in (-1, 0, 1)}
        if ds not in ok_dates: return 'this daily challenge is closed'
        want = daily_def(ds); got = d.get('daily') or {}
        if d.get('mission') != 'daily': return 'mission does not match the board'
        for f in ('seed', 'env', 'boss'):
            if got.get(f) != want[f]: return f'daily {f} does not match today\'s challenge'
        if sorted(got.get('forceMods') or []) != sorted(want['forceMods']): return 'daily modifiers do not match'
        if any(f not in mods for f in want['forceMods']): return 'forced modifiers missing'
    elif d.get('mission') != m.group(1): return 'mission does not match the board'
    return None

# ---------------------------------------------------------------- storage + rate limits
def load():
    try:
        with open(DATA, encoding='utf-8') as f: return json.load(f)
    except (OSError, ValueError): return {'boards': {}}

def store(db):
    tmp = DATA + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f: json.dump(db, f, ensure_ascii=False, indent=1)
    os.replace(tmp, DATA)

DB = load()
HITS = {}   # bucket -> [timestamps]

def limited(bucket, n, window):
    now = time.time(); q = [x for x in HITS.get(bucket, []) if now - x < window]
    if len(q) >= n: HITS[bucket] = q; return True
    q.append(now); HITS[bucket] = q; return False

def order(e): return (e['time'], e['dmgTaken'], e['at'])

def ranked(key):
    return sorted(DB['boards'].get(key, {}).values(), key=order)

def public(e, i):
    return {'rank': i + 1, 'name': e['name'], 'time': e['time'], 'kills': e['kills'], 'dmgTaken': e['dmgTaken'],
            'hpK': e['hpK'], 'frame': e['frame'], 'R': e['R'], 'L': e['L'], 'S': e['S'], 'mods': e['mods'], 'at': e['at']}

# ---------------------------------------------------------------- HTTP
class H(BaseHTTPRequestHandler):
    def cors(self):
        o = self.headers.get('Origin', '')
        if ALLOW_ORIGINS.match(o): self.send_header('Access-Control-Allow-Origin', o); self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def reply(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code); self.cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Content-Length', str(len(b)))
        self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(b)

    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n > 4096: raise ValueError('too large')
        return json.loads(self.rfile.read(n) or b'{}')

    def do_GET(self):
        u = urlparse(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}
        ip = self.client_address[0]
        if u.path == '/v1/health': return self.reply(200, {'ok': True, 'algo': DAILY_ALGO, 'today': daily_def(datetime.date.today().isoformat())})
        if u.path != '/v1/board': return self.reply(404, {'ok': False, 'error': 'not found'})
        if limited('r:' + ip, 60, 60): return self.reply(429, {'ok': False, 'error': 'too many requests'})
        key = q.get('key', ''); pid = q.get('pid', '')
        lim = max(1, min(50, int(q.get('limit', '10') or 10)))
        with LOCK:
            rows = ranked(key)
            you = next((public(e, i) for i, e in enumerate(rows) if e['pid'] == pid), None) if pid else None
            self.reply(200, {'ok': True, 'key': key, 'total': len(rows), 'entries': [public(e, i) for i, e in enumerate(rows[:lim])], 'you': you})

    def do_POST(self):
        u = urlparse(self.path); ip = self.client_address[0]
        try: d = self.body()
        except (ValueError, json.JSONDecodeError): return self.reply(400, {'ok': False, 'error': 'bad request body'})
        if u.path == '/v1/forget':
            pid = str(d.get('pid', ''))
            if not re.fullmatch(r'[0-9a-f]{32}', pid): return self.reply(400, {'ok': False, 'error': 'bad player id'})
            with LOCK:
                n = 0
                for b in DB['boards'].values():
                    if b.pop(pid, None): n += 1
                store(DB)
            return self.reply(200, {'ok': True, 'removed': n})
        if u.path != '/v1/submit': return self.reply(404, {'ok': False, 'error': 'not found'})
        if limited('s:' + ip, 60, 600) or limited('p:' + str(d.get('pid')), 6, 600):
            return self.reply(429, {'ok': False, 'error': 'too many submissions, try again in a few minutes'})
        err = validate(d)
        if err: print(f'[reject] {d.get("key")} {d.get("name")!r}: {err}', flush=True); return self.reply(422, {'ok': False, 'error': err})
        e = {'pid': d['pid'], 'name': clean_name(d['name']), 'time': round(float(d['time']), 1), 'kills': int(d['kills']),
             'shots': int(d['shots']), 'hits': int(d['hits']), 'dmgDealt': int(d['dmgDealt']), 'dmgTaken': int(d['dmgTaken']),
             'hpK': round(float(d['hpK']), 3), 'rank': str(d.get('rank', ''))[:1], 'mods': d.get('mods', []),
             'frame': d['frame'], 'R': d['R'], 'L': d['L'], 'S': d['S'], 'ver': str(d.get('ver', ''))[:16], 'at': int(time.time())}
        with LOCK:
            b = DB['boards'].setdefault(d['key'], {})
            old = b.get(e['pid']); improved = not old or order(e) < order(old)
            if improved: b[e['pid']] = e
            else: old['name'] = e['name']   # a rename still applies
            for x in b.values():
                if x['pid'] == e['pid']: x['name'] = e['name']
            store(DB)
            rows = ranked(d['key'])
            i = next(i for i, x in enumerate(rows) if x['pid'] == e['pid'])
        print(f'[submit] {d["key"]} {e["name"]} {e["time"]}s -> #{i + 1}/{len(rows)}{" (best)" if improved else ""}', flush=True)
        self.reply(200, {'ok': True, 'rank': i + 1, 'total': len(rows), 'best': rows[i]['time'], 'improved': improved})

    def log_message(self, *a): pass

def seed_demo():
    ds = datetime.date.today().isoformat(); dd = daily_def(ds)
    names = ['Kestrel', '赤狐', 'NightOwl', '雷鸣', 'Vanguard7', '白夜', 'Hammerhead', '流星']
    rng = random.Random(ds)
    for diff, base in (('easy', 150), ('normal', 190), ('hard', 260)):
        b = DB['boards'].setdefault(f'daily@{ds}.{diff}', {})
        for n in names[: 5 + rng.randrange(3)]:
            pid = '%032x' % rng.getrandbits(128)
            b[pid] = {'pid': pid, 'name': n, 'time': round(base + rng.random() * 160, 1), 'kills': rng.randrange(30, 60),
                      'shots': 900, 'hits': 500, 'dmgDealt': 40000, 'dmgTaken': rng.randrange(200, 1400), 'hpK': round(rng.random(), 3),
                      'rank': 'A', 'mods': dd['forceMods'], 'frame': rng.choice(['std', 'light', 'heavy']), 'R': 'rifle', 'L': 'gatling',
                      'S': 'missile', 'ver': 'demo', 'at': int(time.time())}
    store(DB); print(f'seeded demo rivals for {ds}: {dd}')

if __name__ == '__main__':
    if '--seed-demo' in sys.argv: seed_demo(); sys.exit(0)
    port = int(next((a for a in sys.argv[1:] if a.isdigit()), '8215'))
    print(f'leaderboard mock on http://127.0.0.1:{port}  (data: {DATA})', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
