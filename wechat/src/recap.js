// "How did I lose?" — sums this run's G.dmgLog by enemy kind and names them in Chinese.
// Labels look like 'walker', 'raider-shotgun', 'gunship-missile', 'core<-drone' (damage to the reactor / truck / airship).
// Enemy kinds are named from main.js's KIND_NAME (__iv.kindNames, the names the codex uses); NAMES covers the rest:
// hazards, labels that are not a kind (lev, nem, beh, fork) and the older short names.
const NAMES = {
  drone: '无人机', turret: '炮台', walker: '步行机', bulwark: '护盾坦克', gunship: '武装直升机', boss: '头目', raider: '敌方机甲', lancer: '敌方机甲',
  relay: '中继塔', stalker: '隐形狙击机', mender: '维修无人机', crawler: '自爆蜘蛛', sapper: '布雷机', mine: '地雷', jammer: '干扰机', dropship: '运输机',
  howitzer: '自走炮', warden: '穹盾发生器', burrower: '钻地虫', train: '装甲列车', eel: '雷鳗', jet: '攻击机', splitter: '分裂球', skimmer: '气垫炮艇',
  lev: '沙海巨虫', prism: '棱镜反射', fencer: '激光栅栏', fence: '激光栅栏', hive: '蜂巢', swarm: '自爆蜂群', blinker: '闪影', watch: '瞭望塔炮击',
  frost: '寒霜炮', blimp: '飞艇炸弹', colossus: '巨像', grappler: '钩锁机', echo: '镜像', lava: '熔岩', eruption: '火山弹', meteor: '陨石',
  acid: '酸雾', thunder: '雷击', twister: '龙卷', icehole: '冰窟', grid: '电网', storm: '风暴圈', p: '自己的弹药', ally: '友军', X: '爆炸', sentry: '哨戒炮',
  nem: '追猎者', beh: '巨龟', fork: '装卸机油桶', aer: '甲板坠落', abyss: '坠入深渊', bh: '黑洞', blackhole: '黑洞', bolt: '闪电', burn: '灼烧',
  canopy: '激光天幕', creep: '菌毯', crowd: '观众投掷物', fire: '火焰', fissure: '地裂', flare: '太阳耀斑', fuse: '定时炸弹', lance: '轨道激光',
  mazewall: '升降墙', napalm: '燃烧弹', paint: '敌方涂料', paradox: '时间悖论', press: '液压机', radiation: '辐射', truck: '高速卡车', tsunami: '巨浪',
  vent: '火焰喷口', depot: '油罐爆炸', sabot: '炸药', scrap: '废铁', holo: '全息幻象', ebullet: '敌方子弹', hack: '被入侵的敌机', inj: '注入塔', furn: '太阳能熔炉', quake: '地震落石',
};
export const kindOf = (label) => String(label).replace(/^(core|truck|ship)<-/, '').split('-')[0];
export const nameOf = (kind) => {
  const t = typeof window !== 'undefined' && window.__iv && window.__iv.kindNames, n = t && t[kind];
  return n ? n[0] : NAMES[kind] || (/^ace_/.test(kind) ? '王牌机师' : '其他');   // raider labels start with the palette: ace_fox-blade
};

let base = {};
export function snapRun(G) { base = { ...(G.dmgLog || {}) }; }
// top sources of damage this run; target 'player' (default) or 'core' (reactor / convoy)
export function topSources(G, target = 'player', n = 2) {
  const sum = {};
  for (const [k, v] of Object.entries(G.dmgLog || {})) {
    const isCore = /^(core|truck|ship)<-/.test(k);
    if ((target === 'core') !== isCore) continue;
    const d = v - (base[k] || 0); if (d < 1) continue;
    const kk = kindOf(k); sum[kk] = (sum[kk] || 0) + d;
  }
  return Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ kind: k, name: nameOf(k), dmg: Math.round(v) }));
}
