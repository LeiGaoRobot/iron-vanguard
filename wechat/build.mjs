// Builds the WeChat mini-game project into wechat/minigame/ (open that folder in WeChat DevTools).
//   node build.mjs            (from wechat/)
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'minigame');
const SITE = path.join(HERE, '..', 'site');
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

// site/ imports local modules as './x.js?v=N' (cache busting) and three as a bare import-map name
const stripQuery = {
  name: 'strip-query',
  setup(b) {
    b.onResolve({ filter: /\?/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?.*$/, '')) }));
  },
};

await esbuild.build({
  entryPoints: [path.join(HERE, 'src', 'entry.js')],
  outfile: path.join(OUT, 'game.js'),
  bundle: true, format: 'iife', minify: true, target: ['es2019'], charset: 'utf8', legalComments: 'none',
  nodePaths: [path.join(HERE, 'node_modules')],
  plugins: [stripQuery],
  // see adapter.js: WeChat DevTools' own document cannot be replaced, and a phone's clocks may disagree on units
  define: { document: '__ivDocument', 'performance.now': '__ivNow', requestAnimationFrame: '__ivRaf' },
  logLevel: 'warning',
});

// the GLBs ship gzipped (adapter.js inflates them with three's bundled fflate): 13.4 MB of raw GLB is about 1.1 MB
// hero.glb (the rain gorge's 447k-triangle mech, 4.6 MB gzipped) stays out: too heavy for a phone, the gorge uses the player's own mech
const GLB = ['kit.glb', 'parts.glb', 'gorge.glb', 'scorp.glb'];
for (const f of GLB) {
  fs.writeFileSync(path.join(OUT, 'assets', f + '.gz'), zlib.gzipSync(fs.readFileSync(path.join(SITE, 'assets', f)), { level: 9 }));
  fs.rmSync(path.join(OUT, 'assets', f), { force: true });   // a raw copy left by an older build would still be uploaded
}
fs.writeFileSync(path.join(OUT, 'assets', 'game.js'), '// subpackage entry: only carries the .glb.gz models\n');
fs.mkdirSync(path.join(OUT, 'openData'), { recursive: true });
fs.copyFileSync(path.join(HERE, 'openData', 'index.js'), path.join(OUT, 'openData', 'index.js'));
fs.writeFileSync(path.join(OUT, 'game.json'), JSON.stringify({
  deviceOrientation: 'landscape', openDataContext: 'openData',
  showStatusBar: false,
  networkTimeout: { request: 10000, downloadFile: 10000 },
  subpackages: [{ name: 'assets', root: 'assets/' }],
}, null, 2));
const pc = path.join(OUT, 'project.config.json');
if (!fs.existsSync(pc)) fs.writeFileSync(pc, JSON.stringify({
  description: '钢翼先锋 Iron Vanguard WeChat mini-game prototype',
  compileType: 'game',
  appid: 'touristappid',
  projectname: '钢翼先锋 Iron Vanguard',
  setting: { es6: true, minified: false, postcss: false, enhance: false },
  libVersion: 'latest',
  packOptions: { ignore: [] },
}, null, 2));

const size = (p) => fs.statSync(p).size / 1048576;
const main = size(path.join(OUT, 'game.js'));
const sum = (list) => list.reduce((a, p) => a + size(p), 0);
const sub = sum(GLB.map((f) => path.join(OUT, 'assets', f + '.gz'))), raw = sum(GLB.map((f) => path.join(SITE, 'assets', f)));
console.log(`main package game.js ${main.toFixed(2)} MB (limit 4 MB)`);
console.log(`total ${(main + sub).toFixed(2)} MB (limit 30 MB)`);
console.log(`subpackage assets/   ${sub.toFixed(2)} MB (gzipped GLB, ${raw.toFixed(2)} MB inflated)`);
