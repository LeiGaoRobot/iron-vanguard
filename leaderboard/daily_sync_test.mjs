// The daily definition exists three times: site/main.js dailyMission() (the game), worker/src/rules.js dailyDef()
// (Cloudflare) and mock_server.py daily_def() (local mock). This checks they agree.
//   node leaderboard/daily_sync_test.mjs        (run from D:\AI\mech_arena)
import fs from 'fs';
import { execFileSync } from 'child_process';
import { dailyDef } from './worker/src/rules.js';

let fails = 0;
const ok = (c, m, x) => { if (c) console.log('  ok  ', m); else { fails++; console.log('  FAIL', m, x ?? ''); } };
const src = fs.readFileSync('site/main.js', 'utf8');
const keysOf = (name) => { const m = new RegExp(`const ${name} = \\{([^\\n]*)\\};`).exec(src); return m ? [...m[1].matchAll(/(?:^\s*|, )(\w+): /g)].map((x) => x[1]) : null; };
const fnStart = src.indexOf('function dailyMission()'), fn = src.slice(fnStart, src.indexOf('\n}\n', fnStart));
const rules = fs.readFileSync('leaderboard/worker/src/rules.js', 'utf8');
const listIn = (s, name) => { const m = new RegExp(`const ${name} = (\\[[^\\]]*\\])`).exec(s); return m ? JSON.parse(m[1].replace(/'/g, '"')) : null; };

ok(JSON.stringify(keysOf('ENV_CN')) === JSON.stringify(listIn(rules, 'ENV_KEYS')), 'lighting list and order match main.js ENV_CN', keysOf('ENV_CN'));
const modsBlock = /const MODS = \{([\s\S]*?)\n\};/.exec(src), modKeys = modsBlock ? [...modsBlock[1].matchAll(/^\s+(\w+): \{/gm)].map((x) => x[1]) : null;
ok(JSON.stringify(modKeys) === JSON.stringify(listIn(rules, 'MOD_KEYS')), 'modifier list and order match main.js MODS', modKeys);
ok(fn.includes("pick(['tyrant', 'phantom', 'colossus'])"), 'boss list matches main.js');
ok(fn.includes("'iv-daily-' + ds") && fn.includes('seed: 100 + (h % 800)'), 'hash salt and seed formula match main.js');
const order = ['const env = pick(', 'const mk = Object.keys(MODS), m1 = pick(mk)', 'if (rnd() < 0.5) forceMods.push(', "const boss = pick("].map((s) => fn.indexOf(s));
ok(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1])), 'rnd() is consumed in the same order (env, mod, second mod, boss)', order);

const dates = []; for (let d = new Date(Date.UTC(2026, 0, 1)); dates.length < 400; d = new Date(d.getTime() + 864e5)) dates.push(d.toISOString().slice(0, 10));
const py = JSON.parse(execFileSync('python', ['-c', 'import sys, json; sys.path.insert(0, "leaderboard"); import mock_server as m; print(json.dumps([m.daily_def(d) for d in sys.argv[1:]]))', ...dates], { encoding: 'utf8' }));
const bad = dates.filter((d, i) => JSON.stringify(dailyDef(d)) !== JSON.stringify(py[i]));
ok(!bad.length, `Worker and mock agree on ${dates.length} dates`, bad.slice(0, 3));
process.exit(fails ? 1 : 0);
