// Headless smoke test of real mission, save and HUD logic; only GPU/audio/platform are simulated.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const here = fileURLToPath(new URL('.', import.meta.url));
const { outputFiles } = await build({
  absWorkingDir: here, entryPoints: ['src/entry.js'], bundle: true, write: false,
  nodePaths: [here + 'node_modules'], format: 'iife', define: { document: '__ivDocument', 'performance.now': '__ivNow', requestAnimationFrame: '__ivRaf' },
  plugins: [{ name:'mock-gpu', setup(b) {
    b.onLoad({filter:/[\\/]site[\\/]main\.js$/}, ({path}) => ({
      contents: readFileSync(path,'utf8')
        .replace(/const renderer = new THREE.WebGLRenderer.*;/,'const renderer = globalThis.stubRenderer;')
        .replace(/const pmrem = new THREE.PMREMGenerator.*;/,'const pmrem = {dispose(){}, fromScene(){return {texture:null}}};')
        .replaceAll('composer.render();','')
    }));
  }}]
});
const noop = () => {}, storage = new Map(), labels = new Map();
const ctx = new Proxy({
  createRadialGradient: () => ctx, createLinearGradient: () => ctx,
  measureText: t => ({width:String(t).length*14}),
  createImageData: (w,h) => ({data:new Uint8ClampedArray(w*h*4)}),
  getImageData: (x,y,w,h) => ({data:new Uint8ClampedArray(w*h*4)}),
  fillText: (t,x,y) => labels.set(t,[x,y]),
}, {get:(o,k)=>o[k] ?? noop});
let touch, end;
Object.assign(globalThis, {
  self:globalThis, GameGlobal:globalThis, requestAnimationFrame:noop,
  stubRenderer:{shadowMap:{},setSize:noop,setPixelRatio:noop,getPixelRatio:()=>1,render:noop,setRenderTarget:noop},
  wx:{
    getSystemInfoSync:()=>({windowWidth:844,windowHeight:390,pixelRatio:1,platform:'devtools'}),
    createCanvas:()=>({getContext:()=>ctx}),createImage:()=>({}),
    getStorageSync:k=>storage.get(k),setStorageSync:(k,v)=>storage.set(k,v),removeStorageSync:k=>storage.delete(k),
    getFileSystemManager:()=>({readFileSync:p=>Uint8Array.from(readFileSync(here+'minigame/'+p)).buffer}),
    onTouchStart:f=>touch=f,onTouchEnd:f=>end=f,onTouchCancel:noop,onTouchMove:noop,
  },
});
new Function(outputFiles[0].text)();
const I = globalThis.__iv, H = globalThis.__ivwx;
for(let i=0;i<100 && I.state()==='loading';i++) await new Promise(r=>setTimeout(r,30));
assert.equal(I.state(),'title');
const regular = Object.entries(I.MISSIONS).filter(([k,m])=>k!=='daily'&&!m.endless&&!m.range&&!m.custom);
assert(regular.length >= 74, "regular missions: " + regular.length); console.log("Regular missions:", regular.length);   // 74 at 1.0; grows with each new mission, chapters page dynamically
assert(I.MISSIONS.gorge && I.MISSIONS.antares, 'rain gorge / red tide models missing');
H.SPL.min=0;
function frame(){ labels.clear(); I.step(1); I.step(1); }
function click(label){
  assert(labels.has(label), 'Missing '+label+': '+[...labels.keys()].join(' / '));
  const [clientX,clientY]=labels.get(label), ev={changedTouches:[{identifier:1,clientX,clientY}]};
  touch(ev);end(ev);frame();
}
frame();
assert.equal(I.cfg.mission,'wx_intro');
assert.equal(I.state(),'play');
for(let i=0;i<90 && I.state()==='play';i++) I.sim(1);
frame(); console.log('Training', I.state(),I.run.won,I.run.t,H.RW.notes);
assert.equal(I.state(),'result');assert(I.run.won);
assert.equal(I.cfg.parts.head,'hawk');
assert(JSON.parse(storage.get('ironvanguard.save.v1')).parts['head.hawk']);
click('去机库'); click('出击');
assert.equal(I.cfg.mission,'drill');
assert(H.stats.sent.some(([id,v])=>id==='sortie_build' && v.mission==='drill' && v.right && v.shoulder));
I.run.won=true; I.finish(true); frame();
assert([...labels.keys()].some(k=>k.startsWith('下一关')));
click('去机库');click('返回');
click('章节地图');click('下一章');click('上一章');click('机甲收藏');click('好友榜');click('返回大厅');
click('无尽防线'); assert.equal(I.cfg.mission,'endless');
I.auto.on=false;
I.wave(4);frame();assert(I.run.waves[4].boss);
I.draft.open();frame();assert.equal(I.state(),'draft');
const hand=I.draft.view();
assert.equal(hand.cards.length,3);assert(hand.boss);
I.draft.pick(0);frame();assert.equal(I.state(),'play');
I.run.wave=5;I.finish(false);frame();assert.equal(I.save.best['endless.easy'],5);
assert(I.save.wxPaint.wxTide);
click('立即重试');assert.equal(I.cfg.mission,'endless');
I.setState('title'); frame();click('机甲收藏');click('潮汐 · 换上');
assert.equal(I.cfg.palette,'wxTide'); assert.equal(I.state(),'garage');
click('返回');click('远征');assert.equal(I.state(),'exped');click('开始远征');
assert(I.xp.reach().length);
if (I.xp.state().visit) { I.xp.take(0);frame(); }
if (I.xp.state().pend) { click('领取奖励');if (I.state()==='draft') I.draft.pick(0);frame(); }
assert([...labels.keys()].some(t=>t.includes('路线建议')),JSON.stringify([...labels.keys()]));
I.xp.quit();frame();I.xp.end();frame();
I.start({mission:'daily'});frame(); I.run.won=true; I.finish(true);frame();
assert.equal(H.RW.next,null); assert.equal(H.frontier(),1);
console.log('PASS: game boot, training, equipment, hangar, map, collection, offline ranking, endless');
if (process.argv.includes('--sweep')) {
  const missions = Object.keys(I.MISSIONS).filter(k => !['custom','range'].includes(k));
  for(const mission of missions) {
    I.start({mission});frame();I.sim(3);
    assert(Number.isFinite(I.G.player.pos.x + I.G.player.pos.y + I.G.player.pos.z), mission);
    assert.equal(I.state(),'play', mission);
  }
  console.log('PASS: boot and 3 seconds per mission:', missions.length);
}
process.exit(0);
