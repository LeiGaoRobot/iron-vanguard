// Upload / preview the WeChat mini-game without WeChat DevTools, via the official miniprogram-ci package.
//
//   node ci.mjs ip                         print this machine's public IP (add it to the IP whitelist)
//   node ci.mjs check                      validate AppID + key and compile locally, upload nothing
//   node ci.mjs preview [desc]             build, upload a preview build, write preview-qr.jpg (scan with WeChat)
//   node ci.mjs upload [version] [desc]    build, upload as the development version (then submit in the console)
//
// Options: --no-build (use wechat/minigame/ as it is), --robot N (1-30, default 1).
//
// Credentials (never committed, see .gitignore):
//   drop the key downloaded from mp.weixin.qq.com → 开发管理 → 开发设置 → 小程序代码上传 into wechat/keys/.
//   Its file name is private.<appid>.key, so the AppID is taken from it. Or set WX_APPID / WX_KEY env vars.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'minigame');
const KEYS = path.join(HERE, 'keys');

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); if (i < 0) return null; argv.splice(i, 1); return true; };
const opt = (name) => { const i = argv.indexOf(name); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const noBuild = flag('--no-build');
const robot = Number(opt('--robot') || 1);
const [cmd, ...rest] = argv;

async function publicIp() {
  const r = await fetch('https://api.ipify.org?format=json');
  return (await r.json()).ip;
}

function credentials() {
  let appid = process.env.WX_APPID || '';
  let key = process.env.WX_KEY || '';
  if (!key && fs.existsSync(KEYS)) {
    const found = fs.readdirSync(KEYS).filter((f) => /^private\..+\.key$/.test(f));
    const pick = appid ? found.find((f) => f === `private.${appid}.key`) : found[0];
    if (found.length > 1 && !appid) console.warn(`several keys in keys/, using ${pick} (set WX_APPID to choose)`);
    if (pick) key = path.join(KEYS, pick);
  }
  if (key && !appid) appid = (path.basename(key).match(/^private\.(.+)\.key$/) || [])[1] || '';
  if (!key || !fs.existsSync(key) || !/^wx[0-9a-f]{16}$/.test(appid)) {
    console.error([
      'No upload key found.',
      '  1. mp.weixin.qq.com (mini-game admin) → 开发管理 → 开发设置 → 小程序代码上传 → 生成/重置 上传密钥, download private.<appid>.key',
      `  2. put it in ${KEYS}${path.sep}`,
      '  3. on the same page add this machine\'s IP to the IP 白名单 (node ci.mjs ip prints it), or turn the whitelist off',
    ].join('\n'));
    process.exit(2);
  }
  return { appid, key };
}

function build() {
  if (noBuild) return;
  execFileSync(process.execPath, [path.join(HERE, 'build.mjs')], { stdio: 'inherit', cwd: HERE });
}

// DevTools and CI read the same project.config.json, so the AppID goes there too
function syncAppid(appid) {
  const pc = path.join(OUT, 'project.config.json');
  const cfg = JSON.parse(fs.readFileSync(pc, 'utf8'));
  if (cfg.appid !== appid) { cfg.appid = appid; fs.writeFileSync(pc, JSON.stringify(cfg, null, 2)); }
}

function gitVersion() {
  try {
    const subj = execFileSync('git', ['log', '-1', '--format=%s'], { cwd: HERE, encoding: 'utf8' }).trim();
    const m = subj.match(/^v(\d+)(?:\.(\d+))?/);
    return { version: m ? `0.${m[1]}.${m[2] || 0}` : '0.0.1', desc: subj.slice(0, 60) };
  } catch { return { version: '0.0.1', desc: '' }; }
}

function explain(err) {
  const s = String(err && (err.message || err));
  const ip = s.match(/(\d{1,3}(?:\.\d{1,3}){3})/);
  if (/ip/i.test(s) && /white|invalid|whitelist|白名单/i.test(s)) {
    console.error(`\nThe IP whitelist rejected this machine${ip ? ` (${ip[1]})` : ''}. Add it under 开发设置 → 小程序代码上传 → IP 白名单, or disable the whitelist.`);
  } else if (/empty content/i.test(s)) {
    // seen with an AppID / key the server does not know: the signing nonce request comes back empty
    console.error('\nThe server refused to sign the request: the AppID and key do not match a mini-game (wrong or reset key, typo in the AppID), or this IP is not whitelisted.');
  } else if (/privatekey|private key|签名|sign/i.test(s)) {
    console.error('\nThe key was rejected: it may have been reset in the console (a reset invalidates the old file), or it belongs to another AppID.');
  } else if (/appid/i.test(s)) {
    console.error('\nAppID problem: the key file name must be private.<the mini-game AppID>.key, and the AppID must be a 小游戏 (not a 小程序).');
  }
}

const progress = (() => {
  let last = '';
  return (t) => {
    const msg = typeof t === 'string' ? t : (t && (t._msg || t.message)) || '';
    const st = t && t._status ? ` [${t._status}]` : '';
    const line = msg + st;
    if (line && line !== last) { console.log('  ' + line); last = line; }
  };
})();

const sizes = (res) => (res && res.subPackageInfo || [])
  .map((p) => `  ${p.name === '__FULL__' ? 'total' : p.name === '__APP__' ? 'main' : p.name}: ${(p.size / 1048576).toFixed(2)} MB`)
  .join('\n');

async function main() {
  if (cmd === 'ip') { console.log(await publicIp()); return; }
  if (!['check', 'preview', 'upload'].includes(cmd)) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 12).join('\n'));
    process.exit(cmd ? 1 : 0);
  }

  const { appid, key } = credentials();
  build();
  syncAppid(appid);

  const ci = require('miniprogram-ci');
  const project = new ci.Project({ appid, type: 'miniGame', projectPath: OUT, privateKeyPath: key, ignores: ['node_modules/**/*'] });
  const setting = { useProjectConfig: true };
  console.log(`AppID ${appid}, robot ${robot}, project ${OUT}`);

  if (cmd === 'check') {
    // getCompiledResult compiles locally and asks the server for the project attributes (key + IP are checked there)
    const zip = path.join(HERE, 'ci-compiled.zip');
    const out = await ci.getCompiledResult({ project, desc: 'check', setting, robot, onProgressUpdate: progress }, zip);
    console.log(`OK: key and IP accepted, ${Object.keys(out).length} files compiled → ${zip}`);
  } else if (cmd === 'preview') {
    const dest = path.join(HERE, 'preview-qr.jpg');
    const res = await ci.preview({
      project, desc: rest[0] || gitVersion().desc, setting, robot,
      qrcodeFormat: 'image', qrcodeOutputDest: dest, onProgressUpdate: progress,
    });
    console.log(`preview uploaded\n${sizes(res)}\nQR code: ${dest} (valid ~25 min, scan with a WeChat account that is admin/developer/experiencer)`);
  } else {
    const g = gitVersion();
    const version = rest[0] || g.version;
    const desc = rest[1] || g.desc;
    const res = await ci.upload({ project, version, desc, setting, robot, onProgressUpdate: progress });
    console.log(`uploaded version ${version} "${desc}"\n${sizes(res)}\nNext: mp.weixin.qq.com → 管理 → 版本管理 → 开发版本 → 选为体验版 / 提交审核`);
  }
}

// miniprogram-ci leaves its compiler child process alive, so exit explicitly
main().then(() => process.exit(0)).catch((e) => { console.error(e && (e.stack || e.message) || e); explain(e); process.exit(1); });
