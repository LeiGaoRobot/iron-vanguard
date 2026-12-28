// Run from the repository root. The Pages release is separate from the offline standalone build.
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import esbuild from '../wechat/node_modules/esbuild/lib/main.js';
const capture=process.argv.includes('--capture');
const dir=capture?'dist/record':'docs';
fs.mkdirSync(dir,{recursive:true});
const put=(name,data)=>fs.writeFileSync(dir+'/'+name,data);
const [hero,...assets]=['hero','kit','parts','gorge','scorp'].map(k=>{
  const bytes=gzipSync(fs.readFileSync('site/assets/'+k+'.glb'),{level:9});
  const url='./'+k+'.bin?v='+createHash('sha256').update(bytes).digest('hex').slice(0,12);
  put(k+'.bin',bytes);
  return url;
});
const {outputFiles:[game]}=await esbuild.build({
  stdin:{resolveDir:process.cwd(),contents:
    "import {gunzipSync} from 'three/addons/libs/fflate.module.js';\n"+
    "const load=async r=>{const res=await r;if(!res.ok)throw Error('Asset '+res.status);return gunzipSync(new Uint8Array(await res.arrayBuffer())).buffer};"+
    "const assets="+JSON.stringify(assets)+".map(url=>fetch(url).catch(()=>({ok:false,status:'offline'})));"+
    "window.__MA_KIT_LOAD=()=>load(assets[0]);window.__MA_PARTS_LOAD=()=>load(assets[1]);window.__MA_GORGE_LOAD=()=>load(assets[2]);window.__MA_SCORP_LOAD=()=>load(assets[3]);"+
    // large and only used in the rain gorge: main.js asks for it once the title is up, and it is inflated off the main thread
    "window.__MA_HERO_LOAD=async()=>{const res=await fetch("+JSON.stringify(hero)+");if(!res.ok||!window.DecompressionStream)return load(res);return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};require('./site/main.js');"},
  nodePaths:['wechat/node_modules'],bundle:true,write:false,format:'iife',charset:'utf8',target:'es2020',minify:true,
  plugins:[{name:'pages',setup(b){b.onLoad({filter:/[\\/]site[\\/]main\.js$/},({path})=>{
    let contents=fs.readFileSync(path,'utf8').replace("diff: 'normal', mission: 'drill'","diff: 'easy', mission: 'drill'");
    if(capture) contents=contents.replace(/requestAnimationFrame\(frame\);/g,'').replace('if (!pad.active) requestLock()', 'if (!pad.active) freeMouse=true').replace(/renderer.setPixelRatio\(.*?;/,'renderer.setPixelRatio(1);');
    else contents=contents.replace(/\/\/ -+ test hooks[\s\S]+?(?=^lbInit\()/m,'');
    return {contents};
  })}}]
});
put('game.js',game.contents);
put('three-license.txt',fs.readFileSync('wechat/node_modules/three/LICENSE'));
const ver=createHash('sha256').update(game.contents).digest('hex').slice(0,12);
const head=assets.map(url=>'<link rel="preload" href="'+url+'" as="fetch" crossorigin>').join('\n');
let html=fs.readFileSync('site/index.html','utf8').replaceAll('\r\n','\n').replace(/<link [^\n]*fonts\..*\n/g,'')
.replace(/<script type="importmap">[\s\S]*?<\/script>/,head)
.replace(/<script type="module" src="\.\/main\.js.*?<\/script>/,'<script defer src="./game.js?v='+ver+'"></script>')
.replace('<title>钢翼先锋 Iron Vanguard</title>','<title>Iron Vanguard · Mech Combat</title>')
.replace('<html lang="zh-CN">','<html lang="en">');
const css=fs.readFileSync('youtube/playables.css','utf8');
html=html.replace('</style>',css.slice(css.indexOf('.overlay {'))+'\n</style>');
if(capture) html=html.replace('</body>','<script defer src="./record.js"></script></body>');
else html=html.replace('</head>',fs.readFileSync('tools/pages-head.html','utf8')+'</head>')
  .replace('<div class="tside">','<button type="button" id="reel"><img src="./cover.jpg" alt="Iron Vanguard"><span data-en="▶ WATCH · 12s">▶ 实机 · 12秒</span></button><div class="tside">')
  .replace(/<div id="loading".*<\/div>/,'<div id="loading" class="overlay"><img src="./cover.jpg" alt="Iron Vanguard"><span>LOADING…</span></div>')
  .replace('</body>',fs.readFileSync('tools/pages-ui.html','utf8')+'</body>');
if (/fonts\.googleapis\.com|fonts\.gstatic\.com|type="importmap"/.test(html) ||
    !html.includes('./game.js?v='+ver) || !assets.every(url=>html.includes(url)) || html.includes(hero) ||
    (!capture && !html.includes('id="reel"'))) throw Error('Check Pages HTML replacements');
put('index.html',html);
console.log(dir,game.contents.length,'JS bytes',gzipSync(game.contents).length,'gzipped',[...assets,hero]);
