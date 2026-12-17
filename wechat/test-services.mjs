// Offline tests. No real ad units, friend records, or network requests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = name => readFileSync(new URL(name,import.meta.url),'utf8');
let message, writes = 0, stored = 9, rows = [], unavailable = false;
const key = 'waves_easy';
const record = n => ({ KVDataList: [{key,value:String(n)}] });
const canvas = { getContext: () => ({
  fillRect(){ rows=[]; }, fillText(t){ rows.push(t); },
}) };
const wx = {
  getSharedCanvas: () => canvas, onMessage: f => { message = f; },
  getFriendCloudStorage({success,fail}) {
    if(unavailable) return fail();
    success({data:[2,8,16,0,4,3,1,5,17].map(n=>({...record(n),nickname:'Pilot'+n}))});
  },
  getUserCloudStorage: ({success}) => success(record(stored)),
  setUserCloudStorage({KVDataList,success}) { writes++; stored=Number(KVDataList[0].value); success(); },
};
runInNewContext(read('./openData/index.js'),{wx});
message({key,score:12});
assert.equal(writes,0);
assert.deepEqual(rows.filter(t=>t.startsWith('Pilot')), [17,16,8,5,4,3,2].map(n=>'Pilot'+n));
message({key,score:5,submit:true}); assert.equal(writes,0);
message({key,score:12,submit:true}); assert.equal(writes,1); assert.equal(stored,12);
message({key:'other',score:40,submit:true}); assert.equal(writes,1);
unavailable=true; message({key}); assert(rows[0].includes('暂不可用'));

const source = read('./src/ads.js').replace(/^import .*config.js';/m,
  "const GAME_NAME='测试', AD_UNIT_REWARDED='mock', SHARE_IMAGE='';");
let close, fail = false;
globalThis.wx = {createRewardedVideoAd: () => ({
  onClose:f=>{close=f;},onError(){},show:async()=>{if(fail) throw Error('unavailable');},
  load:async()=>{throw Error('no fill');},
})};
const ads = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
ads.initAds();
const results=[], give=v=>results.push(v);
ads.showRewarded(give); ads.showRewarded(give); close({isEnded:false});
ads.showRewarded(give); close({isEnded:true}); close({isEnded:true});
fail=true; ads.showRewarded(give);
await new Promise(r=>setImmediate(r));
assert.deepEqual(results,[false,true,true]);
assert.equal(ads.adBusy(),false);
console.log('PASS: opt-in, best score, ranking, unavailable service, video completion/skip/retry');
