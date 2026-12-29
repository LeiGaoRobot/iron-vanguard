// IRON VANGUARD — main loop, camera, input, aiming, waves, HUD, hangar.
import { T_, LANG } from './i18n.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadKit, loadParts, loadGorge, KIT, cloneKit, WEAR_WX, WEAR_WXC } from './kit.js';
import { buildArena, addSolid, ARENA, solids, raySolids, groundAt, pointInSolid, clearLine, relaySites, mulberry32, STORM_RODS, LAVA, lavaAt, PLAT, WATER, GRID, HEX, hexIdx, CAVE } from './world.js';
import { FX, TEX } from './fx.js';
import { AtmospherePass, ImpactPass, makeRidge } from './post.js';
import { initAudio, sfx, thrust, setVolume, setMusicVolume, music, musicMuffle, stinger, themeFor, ambience, ambTick, AMBS, footstep, moveLoop, listen, panOf } from './audio.js';
import { Mech, FLY, PALETTES, FRAMES, angDiff, PHYS, MECHS, PARTS, PART_SLOTS, SLOT_NAMES, BUILDS, PATTERNS, partStats, partsReady, partAvail } from './mech.js';
import { Wingman, Reactor, Convoy, WING, Freed, FREED } from './ally.js';
import { GORGE_CFG, startGorge, clearGorge, gorgeLogic, gorgePose, gorgeCamera, gorgeTime, gorgeScene, gorgeHud, gorgeStatus, gorgeAuto, gorgeLimits, gorgeModel } from './gorge.js';
import { Antares, startScorp, clearScorp, scorpTick, scorpScene, scorpCamera, scorpAuto, scorpStatus, scorpModel, SCORP_OK } from './scorp.js';
import { CHAPTERS, MNEED, TAGS, MINFO } from './campaign.js';
import { storyInit, storyPlay, storyNext, storySkip, storyTick, storyKey, storyOn, storyLines, STORY_SCENES, STORY_AFTER, commsMission, commsTick, commsBoss, commsAce, commsReset, commsView } from './story.js';
import { CARDS, RAR, TAG, newRun, rollHand, applyCard, tuneWeapon, stackOf } from './draft.js';
import { XNODE, XSEC, XCOLS, XPR, XEV, xEventOf, xBoonsOf, xWeekId, xWeekSeed, XWEEK_DIFF, xSecOf, xReach, xLinked, newXp, loadXp, saveXp, xNodeScale, XASC, XASC_MAX, xAsc, XSHOP, XAFFIX, XAFFIX_CR, xAffixOf, XRELIC, XRNODE, xRelicOffer, XBOUNTY, XBOUNTY_CR, xBountyOf } from './expedition.js';
import { lbInit, lbSettings, lbTitle, lbBadge, lbAfterRun } from './leaderboard.js';
import { CODEX, CODEX_CAT } from './codex.js';
import { collapseNear, G, OD, ACES, explodeAt, WEAPONS, ARM_KEYS, SHOULDER_KEYS, weaponState, weaponTick, updateCombat, Turret, Drone, Walker, Dummy, Bulwark, Gunship, Relay, Boss, BOSSES, RAIDERS, Colossus, Stalker, Mender, Crawler, Sapper, Jammer, JAM_R, Dropship, Howitzer, Warden, Burrower, Train, TRAIN, setEcho, Eel, Jet, Splitter, clearMeteors, Skimmer, clearHooks, Leviathan, Prism, PRISM, Fencer, FENCE, Hive, clearGrid, Blinker, BLINK, Watchtower, WATCH, clearBarrage, Frostcaster, FROST, ICE, startIce, clearIce, Airship, BLIMP, WIND, startWind, clearWind, Mirage, MIRAGE, clearStickies, Deflector, DEFL, MAGNET, startCranes, clearCranes, clearPMines, Rammer, RAM, QUAKE, startQuakes, clearQuakes, fissureDist, Leaper, LEAP, FLARE, Herald, HERALD, Tower, Citadel, Trooper, Shade, SHADE, LANE, Marshal, DECAP, startDecap, clearDecap, Dazzler, DAZZ, clearLinkB, Pulsar, PULSE, MAZE, startMaze, clearMaze, clearRings, clearBWalls, Forklift, FACT, startFactory, clearFactory, clearTBeams, TSU, Swapper, SWAP, startTsunami, clearTsunami, clearNano, tsuEta, inWave, BIO, Seeder, SEED, startBio, clearBio, clearPlOrbs, inCreep, ATOM, Bloater, BLOAT, startAtom, clearAtom, decaySpread, GLAD, Adaptor, ADAPT, Sprayer, SPRAY, Scrambler, SCRAM, FUSE, startFuse, clearFuse, fuseNear, POL, DYAD, Dyad, spawnDyads, startPolar, clearPolar, togglePol, setPol, polThreat, Raptor, RAPT, CTF, startCTF, clearCTF, Gyro, GYRO, BH, startBH, clearBH, AER, aerPads, startAerie, clearAerie, Swatter, SWAT, clearAG, NEM, Nemesis, nemPylons, startHunted, clearHunted, HEATW, heatSites, startHeatwave, clearHeatwave, heatAdd, inPool, Scorcher, SCORCH, clearTrips, TLOOP, tlSites, startTLoop, clearTLoop, Reverter, REVERT, BEAST, BEH_PATH, Behemoth, behAboard, Interceptor, ICPT, clearSeismic, BUB, clearBubbles, TURF, startTurf, clearTurf, turfShare, turfAt, turfKill, startGlad, clearGlad, gladGate, gladKill, gladVentAt, clearSaws, Reviver, REVIVE, noteWreck, CAMO, clearCamo, clearWrecks, SABOT, startSabot, clearSabot, sabTarget, Weaver, WEAVE, HACK, hackable, EVAC, EVAC_ROAD, startEvac, clearEvac, evacWalking, clearWebs, clearHacks, Launcher, Cruise, SKY, startSky, clearSky, Courier, COURIER, COURIER_PATH, startPursuit, clearPursuit, Torcher, TORCH, clearFires, clearNets, Dish, Anchor, ANCHOR, LANCE, startLance, clearLance, Engineer, ENG, BEACON, BEACON_GATES, BEACON_PATH, startBeacon, clearBeacon, beaconNext, beaconTime, clearBurn, startLane, clearLane, laneObjective, laneEscorted, clearRBeam, Bastion, Hijacker, HIJACK, FORT, FORT_PADS, startFort, clearFort, padAction, fortGoal, clearRefl, Scav, SCAV, SALV, startSalvage, clearSalvage, dropCores, nearestCore, Planter, PLANT, DEPOT, startDepots, clearDepots, nearestCharge, Lurker, LURK, FOG, startFog, clearFog, fogSeen, fogFar, resetRewind, Snatcher, SNATCH, SUPPLY, startSupply, clearSupply, nearestCrate, Disarmer, DISARM, RIFT, startRifts, clearRifts, Leech, LEECH, TRAFFIC, startTraffic, clearTraffic, truckAhead, THUNDER, startThunder, clearThunder, rodCover, clearRods, startFlares, clearFlares, inShade, resetNeedles, startTwisters, clearTwisters, TWIST, startAcid, clearAcid, clearStasis, clearSmokes, Grappler, hurtPlayer, domeAt, clearWells, clearChill, clearStrikes, clearDiscs, clearDecoys, clearMines, clearMinis, spawnPackDrone, thermalScan, swarmSalvo, MECHX, dropRepair, enemyEnts, rayEnts, JAIL, jailSites, startJail, clearJail, Jailer, JAILER, jailBreak, clearWhips, HILL, hillSites, startHill, clearHill, hillGoal, hillInside, Mason, MASON, clearMasonWalls, clearAirstrikes, WANTED, startWanted, clearWanted, wantedKill, wantedBonus, wantedExtract, addSiren, inHideout, Designator, DESIG, clearShrink, BALL, startBall, clearBall, Dribbler, DRIB, clearKnocks, SHAT, Shatterer, startShatter, clearShatter, clearPads, FIRE, startFire, clearFire, fireStatus, Firebug, makeFirebug, STILL, METRO, startStill, clearStill, Metronome, makeMetronome, SKYSHIP, BOARD, Skyship, Boarder, makeBoarder, boardersOn, clearKcap, CAVEX, startCave, clearCave, caveFalling, Screecher, SCREECH, makeScreecher, clearTethers, spawnFx, CLUB, startClub, clearClub, clubOff, clubDrop, clubHot, Dancer, makeDancer, LENS, startLens, clearLens, lensLanes, lensSites, lensPlan, lensDanger, Tuner, makeTuner, makeLensGen, TOPPLE, startTopple, clearTopple, toppleLanes, toppleSites, topplePlan, toppleDanger, Wrecker, makeWrecker, BLACK, startBlackout, clearBlackout, blackoutLanes, blackoutSites, Snuffer, makeSnuffer, clearStarshells, STARS } from './combat.js';

const $ = (id) => document.getElementById(id);
// rail loop for the train mission: a 118 x 82 m oval, closed (last point == first)
const TRACK = (() => { const a = []; for (let i = 0; i <= 96; i++) { const t = i / 96 * Math.PI * 2; a.push([118 * Math.cos(t), 82 * Math.sin(t)]); } a[96] = a[0]; a.rail = true; return a; })();
const V3 = THREE.Vector3;
const DIFFS = {
  easy: { name: T_('新兵'), desc: T_('受到伤害 ×0.5 · 敌方耐久 ×0.8 · 报酬 ×0.7'), dmg: 0.5, hp: 0.8, cr: 0.7 },
  normal: { name: T_('正规'), desc: T_('标准 · 报酬 ×1'), dmg: 0.8, hp: 1, cr: 1 },
  hard: { name: T_('王牌'), desc: T_('受到伤害 ×1.6 · 敌方耐久 ×1.25 · 报酬 ×1.5'), dmg: 1.25, hp: 1.25, cr: 1.5 },
};
const CTF_LANES = Object.assign([[0, -158], [0, 158], [-80, -158], [-80, 158], [80, -158], [80, 158], [-80, -140], [80, -140], [-80, 140], [80, 140]], { skip: [1, 3, 5, 7] });   // v61: three clear north-south lanes + a cross lane at each base
const MISSIONS = {
  drill: { name: T_('演习场'), en: 'PROVING GROUND', desc: T_('白天 · 炮台 / 无人机 / 步行机 · 头目「暴君」'), seed: 3, env: 'day', reward: 2000, waves: [
    { title: 'WAVE 1', sub: T_('清除外围炮台与无人机'), spawn: { turret: 5, drone: 6 } },
    { title: 'WAVE 2', sub: T_('装甲步行机接近'), spawn: { walker: 3, drone: 6, turret: 3 } },
    { title: 'WAVE 3', sub: T_('全面进攻'), spawn: { walker: 4, drone: 8, turret: 4 } },
    { title: 'FINAL WAVE', sub: T_('击破重装指挥机「暴君」'), spawn: { boss: 'tyrant', drone: 3 } },
  ] },
  harbor: { name: T_('夜袭 · 港湾区'), en: 'NIGHT RAID', desc: T_('夜间 · 护盾坦克 / 武装直升机 · 头目「幻影」'), seed: 11, env: 'night', reward: 3200, waves: [
    { title: 'WAVE 1', sub: T_('护盾坦克推进 · 从侧面、背后、上方攻击，或用光束剑斩开'), spawn: { bulwark: 2, drone: 5, turret: 3 } },
    { title: 'WAVE 2', sub: T_('武装直升机来袭 · 导弹警报时急闪躲避 · 布雷机会在你周围撒地雷'), spawn: { gunship: 1, walker: 2, drone: 3, sapper: 1 } },
    { title: 'WAVE 3', sub: T_('全面进攻 · 当心隐形狙击机「潜猎者」的红色激光'), spawn: { gunship: 2, bulwark: 2, turret: 3, drone: 3, stalker: 1 } },
    { title: 'FINAL WAVE', sub: T_('击破强袭机「幻影」 · 注意它的光束剑'), spawn: { boss: 'phantom', drone: 2 } },
  ] },
  snow: { name: T_('雪原 · 中继站强袭'), en: 'SNOWFIELD STRIKE', desc: T_('暴雪 · 摧毁 3 座中继塔 · 双头目「暴君」与「幻影」'), seed: 21, env: 'snow', reward: 4400, waves: [
    { title: 'OBJECTIVE', sub: T_('摧毁 3 座通讯中继塔 · 塔会持续呼叫增援，贴近会遭电磁脉冲'), spawn: { relay: 3, turret: 4, walker: 2, drone: 3 } },
    { title: 'WAVE 2', sub: T_('敌军反扑'), spawn: { bulwark: 2, gunship: 1, walker: 2, drone: 4 } },
    { title: 'FINAL WAVE', sub: T_('双头目来袭：「暴君」与「幻影」'), spawn: { boss: 'tyrant', boss2: 'phantom', bossHp: 0.62 } },
  ] },
  defense: { name: T_('要塞 · 反应堆防卫'), en: 'REACTOR DEFENSE', desc: T_('黄昏 · 守住中央反应堆 · 敌军四面合围'), seed: 31, env: 'dusk', reward: 3800, defense: true, coreHp: 7000, waves: [
    { title: 'WAVE 1', sub: T_('敌军接近反应堆 · 守住它'), spawn: { walker: 4, drone: 6 }, late: { walker: 2, drone: 4 } },
    { title: 'WAVE 2', sub: T_('护盾坦克推进 · 迫击炮会轰击反应堆'), spawn: { bulwark: 2, walker: 3, drone: 4 }, late: { bulwark: 1, walker: 2, drone: 3 } },
    { title: 'WAVE 3', sub: T_('空中突击 · 布雷机随行'), spawn: { gunship: 2, drone: 5, walker: 2, sapper: 1 }, late: { gunship: 1, drone: 5 } },
    { title: 'WAVE 4', sub: T_('全面合围 · 维修无人机随行'), spawn: { bulwark: 2, walker: 3, gunship: 1, drone: 4, mender: 1 }, late: { gunship: 1, walker: 2, drone: 4 } },
    { title: 'FINAL WAVE', sub: T_('击破「暴君」 · 它会直扑反应堆'), spawn: { boss: 'tyrant', walker: 3, drone: 4, bossHp: 0.85 }, late: { bulwark: 2, drone: 4 } },
  ] },
  storm: { name: T_('暴雨 · 机甲猎杀'), en: 'STORM HUNT', desc: T_('雷暴夜雨 · 敌方机甲小队「掠夺者」「枪骑兵」 · 头目「幻影」'), seed: 41, env: 'storm', reward: 4200, waves: [
    { title: 'WAVE 1', sub: T_('掠夺者小队接近 · 它们和你一样会推进、急闪'), spawn: { raider: 2, drone: 4, turret: 3 } },
    { title: 'WAVE 2', sub: T_('枪骑兵加入 · 光束剑冲刺前会红光预警 · 雨中有隐形狙击机'), spawn: { raider: 2, lancer: 1, walker: 2, drone: 3, stalker: 1 } },
    { title: 'WAVE 3', sub: T_('机甲猎杀队 · 干扰机随行，靠近它锁定会失效'), spawn: { lancer: 1, raider: 2, gunship: 1, jammer: 1 }, late: { lancer: 1, drone: 3 } },
    { title: 'FINAL WAVE', sub: T_('猎杀队队长「幻影」亲自出击'), spawn: { boss: 'phantom' } },
  ] },
  convoy: { name: T_('沙漠 · 运输车护送'), en: 'CONVOY ESCORT', desc: T_('白天 · 护送装甲运输车穿越敌区 · 头目「暴君」'), seed: 51, env: 'desert', reward: 4000, convoy: true, coreHp: 4200,
    path: [[-140, 135], [-40, 135], [10, 90], [60, 60], [90, -10], [60, -80], [-20, -110], [-100, -100], [-140, -140]],
    stops: [45, 185, 315, 430, 520], waves: [
    { title: 'AMBUSH', sub: T_('车队遭遇伏击 · 运输车停车等待 · 清除敌人后继续前进'), spawn: { turret: 4, drone: 5, walker: 3 } },
    { title: 'WAVE 2', sub: T_('装甲部队拦截 · 布雷机在路上撒雷，地雷也会炸运输车'), spawn: { walker: 3, bulwark: 2, drone: 3, sapper: 1 }, late: { walker: 2, drone: 3 } },
    { title: 'WAVE 3', sub: T_('空中拦截 · 掠夺者出现'), spawn: { gunship: 2, raider: 1, drone: 4 }, late: { walker: 2, raider: 1 } },
    { title: 'WAVE 4', sub: T_('敌方机甲小队 · 维修无人机随行'), spawn: { bulwark: 2, raider: 2, lancer: 1, drone: 3, mender: 1 }, late: { gunship: 1, walker: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」封锁撤离点'), spawn: { boss: 'tyrant', drone: 3, walker: 2 }, late: { raider: 1, bulwark: 1, drone: 3 } },
  ] },
  ash: { name: T_('灰烬 · 巨像'), en: 'COLOSSUS', desc: T_('火山灰夜幕 · 巨型四足攻城兵器「巨像」 · 先毁武器舱再打核心'), seed: 61, env: 'ash', reward: 5200, waves: [
    { title: 'WAVE 1', sub: T_('先遣部队'), spawn: { walker: 3, drone: 5, turret: 3 } },
    { title: 'WAVE 2', sub: T_('护卫机甲'), spawn: { raider: 2, bulwark: 1, drone: 4 } },
    { title: 'FINAL WAVE', sub: T_('巨像来袭 · 摧毁两座武器舱，再攻击腹部核心 · 别站在它脚下'), spawn: { colossus: 1, drone: 3 } },
  ] },
  uplink: { name: T_('工业区 · 据点争夺'), en: 'UPLINK CONTROL', desc: T_('白天 · 占领并守住 A / B / C 三个据点，上行链路满载后击破「暴君」'), seed: 71, env: 'day', reward: 4600, capture: true,
    zones: [[-100, 30], [96, 10], [-4, -104]], waves: [
    { title: 'CAPTURE', sub: T_('占领 A / B / C 据点 · 站进圈内，并清除圈内的敌方地面单位'), spawn: { drone: 4, mender: 1 }, zoneDef: { turret: 1, walker: 2 } },
    { title: 'COUNTERATTACK', sub: T_('敌军反攻据点 · 维修无人机随行'), spawn: { walker: 3, bulwark: 2, drone: 4, mender: 1 }, at: 0.3 },
    { title: 'COUNTERATTACK', sub: T_('掠夺者小队前来夺点 · 当心隐形狙击机与干扰机'), spawn: { raider: 2, lancer: 1, walker: 2, drone: 3, stalker: 1, mender: 1, jammer: 1 }, at: 0.65 },
    { title: 'FINAL WAVE', sub: T_('上行链路完成 · 击破来袭的「暴君」'), spawn: { boss: 'tyrant', drone: 3, mender: 1 } },
  ] },
  extract: { name: T_('废城 · 数据撤离'), en: 'EXTRACTION', desc: T_('黎明 · 下载 3 处数据终端，再到撤离点坚守 30 秒等待回收 · 自爆蜘蛛群 · 头目「幻影」追击'), seed: 81, env: 'dawn', reward: 5000, extract: true,
    zones: [[-112, 18], [104, -40], [-10, -118]], evac: [126, 116], waves: [
    { title: 'INFILTRATE', sub: T_('潜入废城 · 站在数据终端旁下载（12 秒）· 每个终端都有守军'), spawn: { turret: 3, drone: 4 }, zoneDef: { turret: 1, walker: 1 } },
    { title: 'AMBUSH', sub: T_('下载被发现 · 自爆蜘蛛群来袭 · 扑击前会闪红光，跳起或急闪躲开'), spawn: { crawler: 10, drone: 3, walker: 1 } },
    { title: 'AMBUSH', sub: T_('掠夺者追踪信号而来 · 维修无人机随行'), spawn: { crawler: 12, raider: 1, walker: 1, mender: 1 } },
    { title: 'AMBUSH', sub: T_('全面追击 · 当心隐形狙击机'), spawn: { crawler: 14, bulwark: 1, lancer: 1, stalker: 1 } },
    { title: 'EXTRACT', sub: T_('数据已全部取得 · 前往撤离点坚守 30 秒 · 「幻影」正在追击'), spawn: { crawler: 8, drone: 3 }, lateBoss: { type: 'phantom', hp: 0.5, t: 8 } },
  ] },
  forge: { name: T_('熔岩 · 地心锻炉'), en: 'MAGMA FORGE', desc: T_('熔岩河横贯战场，踩上去持续受伤 · 火山弹从河中喷发 · 钻地虫从脚下破土而出 · 头目「暴君」'), seed: 131, env: 'forge', reward: 5000, waves: [
    { title: 'WAVE 1', sub: T_('熔岩河 · 跳起或悬停越过 · 当心追着你的尘土'), spawn: { turret: 2, walker: 3, drone: 3, burrower: 3 } },
    { title: 'WAVE 2', sub: T_('钻地虫群 · 红圈出现立刻离开 · 它钻出地面才能被击中'), spawn: { walker: 3, burrower: 3, gunship: 2, crawler: 5 } },
    { title: 'WAVE 3', sub: T_('重装部队在熔岩对岸推进'), spawn: { bulwark: 1, raider: 2, burrower: 3, drone: 3, howitzer: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」踏着熔岩而来'), spawn: { boss: 'tyrant', burrower: 3, drone: 3 } },
  ] },
  ion: { name: T_('离子风暴 · 收缩战区'), en: 'ION STORM', desc: T_('离子风暴从四周收拢 · 安全区每波缩小并移动，区外持续受伤 · 钩锁机躲在风暴里把你拖出去 · 头目「暴君」'), seed: 161, env: 'ion', reward: 5600, storm: true, waves: [
    { title: 'WAVE 1', sub: T_('风暴正在收拢 · 留在安全区内'), spawn: { drone: 4, walker: 4, grappler: 2, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('钩锁机 · 被钩中立刻急闪或跃迁挣脱'), spawn: { walker: 3, grappler: 2, gunship: 1, crawler: 6, stalker: 1 } },
    { title: 'WAVE 3', sub: T_('安全区再次缩小 · 敌机守在风暴边缘'), spawn: { raider: 2, grappler: 3, drone: 3, sapper: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」在风暴眼中等你'), spawn: { boss: 'tyrant', bossHp: 1.2, grappler: 2, drone: 2 } },
  ] },
  abyss: { name: T_('深渊 · 海底基地'), en: 'ABYSS', desc: T_('海底 · 浮力让跳跃更高、下坠更慢 · 能见度低 · 雷鳗蓄力后高速冲刺撕咬 · 隐形狙击机藏在暗处 · 头目「幻影」'), seed: 171, env: 'abyss', grav: 0.55, reward: 5800, waves: [
    { title: 'WAVE 1', sub: T_('雷鳗 · 蓄力时蓝线就是它的冲刺路线，横向闪开'), spawn: { drone: 3, walker: 3, eel: 3, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('暗处的隐形狙击机与干扰机 · 声呐能把它们照出来'), spawn: { eel: 3, stalker: 1, sapper: 2, walker: 2, jammer: 1 } },
    { title: 'WAVE 3', sub: T_('鳗群与敌方机甲小队'), spawn: { raider: 2, lancer: 1, eel: 3, mender: 1, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「幻影」在深渊中潜行'), spawn: { boss: 'phantom', eel: 2, drone: 2 } },
  ] },
  elevator: { name: T_('天梯 · 轨道电梯'), en: 'SKY ELEVATOR', desc: T_('在爬升的轨道电梯平台上作战 · 平台外是万丈虚空 · 攻击机俯冲扫射，地面红线就是弹道 · 越往上重力越弱 · 头目「暴君」乘运输机降落'), seed: 181, env: 'sky1', platform: 140, reward: 6000,
    ascend: [{ env: 'sky1', y: -140, cA: 0xffffff, cB: 0x9fb4c8, cover: 0.45, puff: 1, v: 18, g: 1 }, { env: 'sky2', y: -420, cA: 0xffd2b0, cB: 0x7a5a78, cover: 0.5, puff: 0.7, v: 24, g: 0.92 },
      { env: 'sky3', y: -1100, cA: 0xdde6ff, cB: 0x2a4680, cover: 0.56, puff: 0.25, v: 30, g: 0.8 }, { env: 'sky4', y: -2600, cA: 0xeef4ff, cB: 0x103470, cover: 0.62, puff: 0, v: 36, g: 0.6 }], waves: [
    { title: 'WAVE 1', sub: T_('海拔 3 km · 平台开始爬升'), spawn: { drone: 4, walker: 3, jet: 2, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('海拔 12 km · 黄昏云海 · 运输机在平台上卸兵'), spawn: { jet: 2, dropship: 2, gunship: 1, walker: 2, drone: 2 } },
    { title: 'WAVE 3', sub: T_('海拔 40 km · 平流层 · 敌方机甲小队登台'), spawn: { jet: 2, raider: 2, lancer: 1, sapper: 1, dropship: 1 } },
    { title: 'FINAL WAVE', sub: T_('海拔 100 km · 轨道 · 重力减弱 · 「暴君」乘重型运输机降落'), spawn: { dropBoss: 'tyrant', bossHp: 1.15, jet: 3, drone: 2 } },
  ] },
  dune: { name: T_('沙海 · 巨虫'), en: 'DUNE LEVIATHAN', desc: T_('无边沙海 · 沙下有东西在追着震动走 · 红圈是它破土的位置 · 终波头目「沙海巨虫」'), seed: 211, env: 'dune', reward: 5800, waves: [
    { title: 'WAVE 1', sub: T_('沙海 · 地面在动 · 红圈出现立刻离开'), spawn: { walker: 3, drone: 3, burrower: 3, crawler: 6, gunship: 1 } },
    { title: 'WAVE 2', sub: T_('沙暴中的炮火 · 用烟幕或建筑挡住视线'), spawn: { walker: 2, burrower: 3, gunship: 1, howitzer: 1, bulwark: 1, drone: 2 } },
    { title: 'WAVE 3', sub: T_('敌方机甲小队 · 钻地虫掩护'), spawn: { raider: 2, lancer: 1, burrower: 2, mender: 1, sapper: 1, drone: 1 } },
    { title: 'FINAL WAVE', sub: T_('「沙海巨虫」破沙而出 · 它露出身体时才能被击中 · 头部受伤更重'), spawn: { leviathan: 1, drone: 2, burrower: 1 } },
  ] },
  toxic: { name: T_('毒沼 · 化工厂'), en: 'TOXIC WORKS', desc: T_('泄漏的化工厂 · 绿色酸雾随风飘移，雾里持续腐蚀装甲（敌机同样）· 「栅栏机」两两拉起激光栅栏横扫 · 头目「暴君」'), seed: 231, env: 'toxic', acid: 5, reward: 6000, waves: [
    { title: 'WAVE 1', sub: T_('泄漏区 · 红线闪烁就是栅栏要扫过来了 · 起跳越过它，别站在绿雾里'), spawn: { fencer: 2, walker: 2, drone: 3, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('储罐区 · 栅栏与炮火'), spawn: { fencer: 2, bulwark: 1, gunship: 1, walker: 1, drone: 2 } },
    { title: 'WAVE 3', sub: T_('反应釜 · 敌方机甲小队'), spawn: { fencer: 2, raider: 1, lancer: 1, mender: 1, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与栅栏网 · 把它引进酸雾里'), spawn: { boss: 'tyrant', bossHp: 0.9, fencer: 2, drone: 2 } },
  ] },
  lane: { name: T_('前线 · 兵线推进'), en: 'PUSH THE LINE', desc: T_('黄昏兵线 · 友军坦克每 18 秒从基地出发推进 · 两座防御塔不倒，敌方要塞就有护盾 · 幽影会隐藏身边的敌机（开火时现形）· 守住基地，攻破要塞'), seed: 373, env: 'front', reward: 8200, lane: true, coreHp: 4000, bossHp: 1.0, sites: [[125, 0], [-130, 0], [-60, 16], [-60, -16]], waves: [
    { title: 'PUSH THE LINE', sub: T_('跟随友军坦克推进 · 摧毁两座防御塔，再攻破敌方要塞'), spawn: {} },
  ] },
  decap: { name: T_('斩首 · 指挥官'), en: 'DECAPITATION', desc: T_('琥珀暮色 · 敌方指挥官混在三台全息诱饵里，都罩着干扰力场（只吃 15% 伤害）· 进入 30 m 黄圈扫描 3.5 秒识别真身 · 真身会逃向运输机，登机前击毁它 · 小心眩惑机的强光'), seed: 433, env: 'decap', reward: 8400, decap: true, sites: DECAP.sites.concat(DECAP.pads), waves: [
    { title: 'DECAPITATION', sub: T_('找出真正的指挥官'), spawn: {} },
  ] },
  factory: { name: T_('工厂 · 流水线'), en: 'ASSEMBLY LINE', desc: T_('黄昏的总装车间 · 传送带会把站在上面的一切往前推 · 液压机砸下前地面红色闪烁 · 摧毁 3 座不停造兵的制造厂，再击破「暴君」 · 装卸机举着油桶时一打就炸'), seed: 461, env: 'factory', reward: 8800, factory: true, bossHp: 1.0,
    sites: [-60, 0, 60].flatMap((z) => [-140, -115, -90, -65, -40, -15, 10, 35, 60, 85, 110, 135].map((x) => [x, z])), waves: [
    { title: 'ASSEMBLY LINE', sub: T_('摧毁 3 座制造厂 · 当心液压机'), spawn: {} },
  ] },
  hotfuse: { name: T_('引信 · 定时炸弹'), en: 'HOT FUSE', desc: T_('定时炸弹轮流挂在你和敌机身上 · 在你身上时贴近敌机 7 m 把它传出去，在敌机身上时它会冲过来塞回给你 · 时间到就爆：炸你 110，炸敌机直接炸毁 · 扰频机让你方向反转 · 头目「暴君」'), seed: 559, env: 'fuse', reward: 9400, hotfuse: true, waves: [
    { title: 'WAVE 1', sub: T_('第一枚炸弹 · 扰频机'), spawn: { scrambler: 1, walker: 4, crawler: 6, drone: 3 } },
    { title: 'WAVE 2', sub: T_('护盾坦克 · 双扰频'), spawn: { scrambler: 2, walker: 4, bulwark: 1, drone: 3, crawler: 6 } },
    { title: 'WAVE 3', sub: T_('敌方机甲'), spawn: { scrambler: 2, raider: 1, walker: 2, crawler: 6, drone: 2 } },
    { title: 'WAVE 4', sub: T_('爬虫潮 · 三扰频'), spawn: { scrambler: 3, walker: 3, crawler: 10, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」· 把炸弹塞给它'), spawn: { boss: 'tyrant', bossHp: 1.1, scrambler: 1, crawler: 4 } },
  ] },
  polar: { name: T_('极性 · 双色战场'), en: 'POLARITY', desc: T_('你和每台敌机都带红或蓝极性 · 按 X 切换 · 打异色 ×1.5、打同色 ×0.6 · 同色的子弹被你吸收并充能超载 · 每 25 秒极性波让敌机全部翻转 · 双子机的光索只放同色通过 · 「暴君」每 10 秒换色'), seed: 560, env: 'polar', reward: 9600, polar: true, waves: [
    { title: 'WAVE 1', sub: T_('双色敌军 · 第一对双子机'), spawn: { dyad: 1, walker: 5, drone: 4, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('护盾坦克 · 两对双子机'), spawn: { dyad: 2, walker: 4, bulwark: 1, drone: 3, crawler: 6 } },
    { title: 'WAVE 3', sub: T_('炮艇 · 两对双子机'), spawn: { dyad: 2, walker: 4, gunship: 1, crawler: 6 } },
    { title: 'WAVE 4', sub: T_('敌方机甲 · 两种颜色交替开火'), spawn: { dyad: 1, raider: 2, walker: 2, drone: 2, crawler: 6 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」· 每 10 秒换色 · 双色火力'), spawn: { boss: 'tyrant', bossHp: 1.35, dyad: 1, walker: 2, crawler: 4 } },
  ] },
  ctf: { name: T_('夺旗 · 双基地'), en: 'CAPTURE THE FLAG', desc: T_('两端各一座基地 · 在红旗旁站 1.5 秒拔旗、扛着它变慢，趁你的旗在家时带回得分 · 夺 3 次获胜 · 迅猛机会偷你的旗，被带回 3 次就输 · 击毁携旗者、碰一下落地的旗就能送回 · 夺 2 次后「暴君」守旗'), seed: 561, env: 'ctf', reward: 9800, ctf: true, bossHp: 0.9, path: CTF_LANES, sites: [[0, 140], [0, -140]], waves: [
    { title: 'CAPTURE THE FLAG', sub: T_('夺取敌旗 3 次 · 别让迅猛机把你的旗带走'), spawn: {} },
  ] },
  singularity: { name: T_('奇点 · 黑洞'), en: 'SINGULARITY', desc: T_('广场上空悬着一个黑洞，把机甲和子弹都往里拽，掉进视界每秒 70 伤害 · 普通敌机会被它整个吞掉 · 摧毁四座注入塔让它缩小、坍缩，再击破「暴君」'), seed: 562, env: 'void', reward: 9900, singularity: true, bossHp: 1.1, sites: [[95, 95], [-95, 95], [95, -95], [-95, -95], [0, 0]], waves: [
    { title: 'SINGULARITY', sub: T_('摧毁 4 座注入塔 · 别被吸进视界'), spawn: {} },
  ] },
  aerie: { name: T_('浮岛 · 空中要塞'), en: 'AERIE', desc: T_('四座浮空平台悬在 24–45 m 高空，各由一台升力引擎托着 · 踩地面的跳台弹上平台 · 打掉引擎平台就坠落、砸毁下方敌机 · 拍击机专把飞着的你拍回地面'), seed: 563, env: 'aerie', reward: 9900, aerie: true, bossHp: 0.8, sites: [...AER.decks.map((d) => [d.x, d.z]), ...aerPads()], waves: [
    { title: 'AERIE', sub: T_('摧毁 4 台升力引擎 · 小心拍击机'), spawn: {} },
  ] },
  beh: { name: T_('荒原 · 巨龟'), en: 'BEHEMOTH', desc: T_('36 m 的移动堡垒巨龟沿环路行进 · 外壳挡住远程火力，跳上龟背近距离打排气口 · 红光闪起就跳 · 最后打爆核心'), seed: 567, env: 'beh', reward: 10800, beast: true, bossHp: 1, path: BEH_PATH, waves: [
    { title: 'BEHEMOTH', sub: T_('跳上龟背 · 近距离摧毁 4 个排气口'), spawn: {} },
  ] },
  liberate: { name: T_('解放 · 战俘营'), en: 'LIBERATION', desc: T_('五座牢笼关着被俘的友军机甲 · 打掉笼顶的锁放他们出来并肩作战 · 典狱机会把友军关进能量牢笼，7 秒内打碎才救得回 · 全部解放后「暴君」出场'), seed: 568, env: 'liberate', reward: 11000, liberate: true, bossHp: 2.0, sites: jailSites(), waves: [
    { title: 'LIBERATION', sub: T_('打掉 5 座牢笼的锁 · 保护放出来的友军'), spawn: {} },
  ] },
  hill: { name: T_('高地 · 王者之丘'), en: 'KING OF THE HILL', desc: T_('一座发光的王座高地每 45 秒换一个广场 · 站在圈里且圈里没有敌人就得分 · 敌人独占时他们得分 · 先到 100 分获胜 · 筑墙机会用能量墙挡住你'), seed: 569, env: 'hill', reward: 11000, hill: true, bossHp: 0.85, sites: hillSites(), waves: [
    { title: 'KING OF THE HILL', sub: T_('占住王座高地 · 先到 100 分'), spawn: {} },
  ] },
  wanted: { name: T_('通缉 · 悬赏'), en: 'MOST WANTED', desc: T_('全城通缉 · 击毁追兵赚赏金，星级越高赏金越多、追兵越凶 · 标定机的激光让你受伤 +25% · 甩开视线或躲进蓝色停车棚降温 · 攒满 140 赏金后登上撤离穿梭机'), seed: 570, env: 'wanted', reward: 11200, wanted: true, bossHp: 1.0, sites: [...WANTED.hides, ...WANTED.pads], waves: [
    { title: 'MOST WANTED', sub: T_('攒满 140 赏金 · 然后登上撤离穿梭机'), spawn: {} },
  ] },
  ball: { name: T_('球场 · 机甲足球'), en: 'MECH BALL', desc: T_('夜场球赛 · 朝能量球开火就能把它推开，冲过去撞球就是大脚射门 · 把球打进西边的红色球门，别让带球机把球送进你身后的青色球门 · 先进 3 球获胜'), seed: 571, env: 'stadium', reward: 11400, ball: true, bossHp: 0.75, waves: [
    { title: 'MECH BALL', sub: T_('先进 3 球获胜'), spawn: {} },
  ] },
  collapse: { name: T_('碎裂穹顶 · 坍塌'), en: 'COLLAPSE', desc: T_('悬在深渊上的六角石板平台 · 地震会让你附近的石板发红开裂，随后坠入深渊，20 秒后重新升起 · 掉下去损失一成装甲并被送回最近的石板 · 站在空洞上的地面敌机直接坠亡 · 碎裂机俯冲砸地会砸碎周围的石板 · 蓝色石板永不坠落'), seed: 572, env: 'collapse', platform: 108, reward: 11600, collapse: true, waves: [
    { title: 'WAVE 1', sub: T_('石板在晃 · 看到红光立刻离开'), spawn: { walker: 4, drone: 3, crawler: 8, shatterer: 2 } },
    { title: 'WAVE 2', sub: T_('碎裂机俯冲时地上有红圈 · 别站在里面'), spawn: { walker: 3, bulwark: 1, shatterer: 3, gunship: 1, drone: 3 } },
    { title: 'WAVE 3', sub: T_('把地面敌机引到空洞上 · 掉下去就回不来了'), spawn: { walker: 3, bulwark: 2, shatterer: 2, raider: 2, crawler: 8 } },
    { title: 'FINAL WAVE', sub: T_('击破「暴君」 · 它掉下去还会爬回来'), spawn: { boss: 'tyrant', bossHp: 1.35, shatterer: 2, drone: 2 } },
  ] },
  skyship: { name: T_('空护 · 飞艇护航'), en: 'SKYSHIP ESCORT', desc: T_('晴空 · 友军飞艇在城区上空绕圈航行，敌人会集火它，飞艇被击落任务失败 · 登舰钩会扑上船体钻孔，钩住 9 秒就爆破，看到就打（钻孔时受伤 +40%） · 飞艇下方两门轻炮会帮忙 · 头目「暴君」'), seed: 597, env: 'skyship', reward: 12400, skyship: true, coreHp: 4600, waves: [
    { title: 'WAVE 1', sub: T_('飞艇起航 · 登舰钩会扑向船体'), spawn: { drone: 5, boarder: 3, gunship: 1, walker: 2 } },
    { title: 'WAVE 2', sub: T_('钩在船体上的登舰钩 9 秒后爆破 · 先打它们'), spawn: { boarder: 5, jet: 1, drone: 4, walker: 2 } },
    { title: 'WAVE 3', sub: T_('攻击机与炮艇拦截'), spawn: { boarder: 5, gunship: 2, jet: 2, drone: 3, bulwark: 1 } },
    { title: 'FINAL WAVE', sub: T_('击破「暴君」 · 登舰钩还在来'), spawn: { boss: 'tyrant', bossHp: 1.0, boarder: 3 } },
  ] },
  still: { name: T_('凝滞 · 动则时行'), en: 'STILL TIME', desc: T_('时间跟着你走 · 你站着不动时，敌机、敌弹和它们的齐射都慢到一成；走动、冲刺会让时间加快，开火也会推动时间 · 头目和敌方机甲最低四成 · 守时者不受影响，还让它周围 22 m 内的时间照常流动，先打掉它'), seed: 584, env: 'still', reward: 11800, still: true, waves: [
    { title: 'WAVE 1', sub: T_('站定瞄准 · 你不动，它们就几乎不动'), spawn: { walker: 5, drone: 5, crawler: 10, gunship: 1 } },
    { title: 'WAVE 2', sub: T_('守时者不受影响 · 它身边的时间照常流动'), spawn: { metronome: 3, walker: 4, gunship: 1, drone: 4, bulwark: 2 } },
    { title: 'WAVE 3', sub: T_('先打掉守时者'), spawn: { metronome: 3, raider: 2, walker: 4, drone: 4, crawler: 8 } },
    { title: 'FINAL WAVE', sub: T_('击破「幻影」 · 头目最低仍有四成时间'), spawn: { boss: 'phantom', bossHp: 1.6, metronome: 3 } },
  ] },
  club: { name: T_('霓虹 · 节拍舞池'), en: 'PULSE CLUB', desc: T_('地下舞池 · 128 BPM · 踩着节拍命中伤害 ×1.3，律动满了进入 FEVER（16 拍伤害 ×1.5）· 按住扳机只能维持律动，跟着节拍点射才会涨 · 每 32 拍地板隔格放电 8 拍、每拍换一组 · 舞者只在节拍上闪身 · 头目「幻影」'), seed: 1128, env: 'club', reward: 12400, club: true, waves: [
    { title: 'WAVE 1', sub: T_('跟着节拍开火 · 准星会随节拍跳动'), spawn: { walker: 4, drone: 4, dancer: 2, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('舞者在两拍之间定住 · 那时打它'), spawn: { dancer: 3, walker: 4, bulwark: 1, raider: 1, drone: 4 } },
    { title: 'WAVE 3', sub: T_('把敌人留在要放电的格子上'), spawn: { dancer: 3, raider: 1, walker: 4, drone: 3, bulwark: 2 } },
    { title: 'FINAL WAVE', sub: T_('击破「幻影」 · FEVER 时全力开火'), spawn: { boss: 'phantom', bossHp: 1.0, crawler: 6 } },
  ] },
  cave: { name: T_('晶洞 · 共鸣'), en: 'CRYSTAL CAVERNS', desc: T_('地下晶洞 · 洞顶只有 22 m，飞不高 · 洞顶挂满水晶钟乳石：附近的爆炸、地震和尖啸者的叫声会把它们震落，地上的红圈就是落点，砸到谁伤谁 · 射中钟乳石能主动把它打下来砸敌人 · 尖啸者倒挂在洞顶，张翅蓄力时打它 140 伤害就能把它打下来 · 头目「暴君」'), seed: 619, env: 'cave', reward: 12200, cave: true, waves: [
    { title: 'WAVE 1', sub: T_('看到红圈就离开 · 射钟乳石砸下面的敌机'), spawn: { walker: 5, crawler: 10, drone: 4, screecher: 3 } },
    { title: 'WAVE 2', sub: T_('尖啸者倒挂在洞顶 · 它张开翅膀时打断它'), spawn: { screecher: 4, walker: 4, bulwark: 2, raider: 1, crawler: 8 } },
    { title: 'WAVE 3', sub: T_('把敌人引到钟乳石下面'), spawn: { screecher: 4, raider: 1, walker: 4, drone: 4, bulwark: 2 } },
    { title: 'FINAL WAVE', sub: T_('击破「暴君」 · 晶簇照样砸它'), spawn: { boss: 'tyrant', bossHp: 1.4, screecher: 3, crawler: 6 } },
  ] },
  inferno: { name: T_('火海 · 救火'), en: 'INFERNO', desc: T_('城区起火了 · 燃烧的楼房越烧越旺，还会蔓延到旁边的楼，烧满 10 秒后彻底烧毁 · 烧毁 9 座任务失败 · 站在燃烧的楼房 8 m 内会自动喷冷却剂，WC-2 高压水炮灭火快得多 · 纵火机专门给楼房点火，优先击落'), seed: 573, env: 'inferno', reward: 11800, inferno: true, waves: [
    { title: 'WAVE 1', sub: T_('三处起火 · 先灭火，再清敌'), spawn: { walker: 3, drone: 3, crawler: 6, firebug: 2 } },
    { title: 'WAVE 2', sub: T_('纵火机悬停在楼顶时最脆弱 · 打断它'), spawn: { firebug: 3, torcher: 2, walker: 2, drone: 2, gunship: 1 } },
    { title: 'WAVE 3', sub: T_('火势在蔓延 · 别让大火连成一片'), spawn: { firebug: 2, bulwark: 1, raider: 1, torcher: 1, walker: 2 } },
    { title: 'FINAL WAVE', sub: T_('击破「暴君」 · 纵火机还在点火'), spawn: { boss: 'tyrant', bossHp: 1.0, firebug: 2 } },
  ] },
  duel: { name: T_('王牌 · 车轮战'), en: 'ACE DUEL', desc: T_('黑曜联合体的王牌机师轮番上阵 · 每轮只有一名王牌，没有援军 · 赢下一轮修复一半装甲 · 最后一轮两名王牌同时出击 · 每击败一名王牌都有赏金，第一次击败还会解锁它的涂装'), seed: 574, env: 'duel', reward: 9000, duel: true, waves: [
    { title: 'DUEL 1', sub: T_('第一名王牌入场 · 一对一，没有援军'), spawn: { duel: 1, duelHp: 1.5, duelDmg: 1.1 } },
    { title: 'DUEL 2', sub: T_('第二名王牌 · 比上一名更耐打'), spawn: { duel: 1, duelHp: 1.7, duelDmg: 1.15 } },
    { title: 'DUEL 3', sub: T_('第三名王牌 · 撑住'), spawn: { duel: 1, duelHp: 1.9, duelDmg: 1.2 } },
    { title: 'FINAL DUEL', sub: T_('两名王牌同时出击'), spawn: { duel: 2, duelHp: 1.0, duelDmg: 0.9 } },
  ] },
  range: { name: T_('试射场'), en: 'FIRING RANGE', desc: T_('机库里的试射场 · 四个不会还手的靶机：轻型、移动、重型（3000 血以上，按重型目标结算）、空中 · 被打掉 2 秒后重新出现 · 你不会受伤 · 右上角显示 5 秒平均伤害 · 不计战绩、勋章和奖励'), seed: 750, env: 'day', reward: 0, range: true, waves: [], sites: [[0, 100], [0, 80], [0, 58], [-12, 96], [12, 62], [0, 120]] },
  tloop: { name: T_('时环 · 循环'), en: 'TIME LOOP', desc: T_('每 36 秒时间回卷：时序锚恢复本轮 75% 的损伤，上一轮的你化作回声重演路线和射击 · 回声被毁会引发悖论 · 摧毁 3 座时序锚后「镜像」出场'), seed: 566, env: 'tloop', reward: 10600, tloop: true, bossHp: 1.2, sites: [...tlSites(), [0, -10]], waves: [
    { title: 'TIME LOOP', sub: T_('摧毁 3 座时序锚 · 每个循环集中打同一座'), spawn: {} },
  ] },
  heatwave: { name: T_('酷暑 · 过热'), en: 'HEATWAVE', desc: T_('开火、推进和烈日都会让机甲升温，过热会锁死全部武器 3.5 秒 · 站进蓝色冷却池降温 · 摧毁 3 座太阳能熔炉后「暴君」出场'), seed: 565, env: 'heatwave', reward: 10400, heatwave: true, bossHp: 1, sites: heatSites(), waves: [
    { title: 'HEATWAVE', sub: T_('摧毁 3 座太阳能熔炉 · 别让机甲过热'), spawn: {} },
  ] },
  blackout: { name: T_('停电 · 黑夜'), en: 'BLACKOUT', desc: T_('联合体切断了全城的电 · 漆黑里只有头灯、枪口火光和恢复供电的街区能照出敌人，黑暗中的敌机不上雷达 · 落地站上变电站台座 7 秒恢复供电（16 m 内有地面敌机会暂停）· 熄灯者会飞去切断亮着的变电站 · 五座同时亮起时电网稳住 · 头目「暴君」'), seed: 931, env: 'blackout', reward: 11800, blackout: true, bossHp: 1.5, path: blackoutLanes(), sites: blackoutSites(), waves: [
    { title: 'BLACKOUT', sub: T_('站上变电站台座恢复供电 · 五座同时亮起电网才会稳住'), spawn: {} },
  ] },
  topple: { name: T_('爆破 · 倒塔'), en: 'DEMOLITION', desc: T_('联合体的四座中继高塔立在车道交叉口，枪炮打不动塔身 · 打断塔基四面的支柱炸药，高塔会倒向你最后打断的那一面，压毁那条车道上的一切 · 只剩最后一根支柱时，红色条带标出倒塌范围 · 破拆机甩着铁球，铁球也能砸断支柱 · 头目「暴君」'), seed: 917, env: 'topple', reward: 11600, topple: true, bossHp: 0.85, path: toppleLanes(), sites: toppleSites(), waves: [
    { title: 'DEMOLITION', sub: T_('打断支柱推倒高塔 · 塔会倒向最后打断的那一面'), spawn: {} },
  ] },
  lens: { name: T_('镜阵 · 折光'), en: 'MIRROR ARRAY', desc: T_('东墙上的巨型透镜炮沿中央车道射出一道光束 · 九座镜塔立在车道交叉口，射击镜塔顶端的核心让镜面转向：放下 → ／ → ＼ · 把光束折进三座护盾发生器，只有光束能伤到它们 · 光束会灼烧碰到的一切，包括你 · 调谐机会去拧镜子 · 头目「暴君」'), seed: 641, env: 'lens', reward: 11400, lens: true, bossHp: 1.45, path: lensLanes(), sites: lensSites(), waves: [
    { title: 'MIRROR ARRAY', sub: T_('射击镜塔核心转动镜面 · 把光束折进发生器'), spawn: {} },
  ] },
  hunted: { name: T_('猎杀 · 追猎者'), en: 'HUNTED', desc: T_('一台打不死的追猎者全程追着你 · 收集城区四周的 5 个能量电池点亮中央陷阱 · 把它引进品红色陷阱圈击碎护盾再击毁它 · 短时间内打它够狠会让它踉跄'), seed: 564, env: 'hunted', reward: 10200, hunted: true, bossHp: 1, sites: [...NEM.cells, [0, 0], ...nemPylons()], waves: [
    { title: 'HUNTED', sub: T_('收集 5 个能量电池 · 把追猎者引进陷阱'), spawn: {} },
  ] },
  turf: { name: T_('涂装 · 领地争夺'), en: 'TURF WAR', desc: T_('你走过、打中地面、击毁敌机的地方涂成青色，敌人走过和打中的地方涂成洋红 · 站在青色上移速 ×1.2、能量回复 ×1.6，站在洋红上减速并掉装甲 · 喷涂车专涂你的地盘，背后的油漆罐是弱点 · 4 分钟后覆盖多的一方获胜'), seed: 558, env: 'paint', reward: 9800, turf: true, bossHp: 0.8, waves: [
    { title: 'TURF WAR', sub: T_('4 分钟内涂得比敌人多'), spawn: {} },
  ] },
  coliseum: { name: T_('角斗场 · 人气'), en: 'COLISEUM', desc: T_('五轮角斗 · 观众的人气随击杀上涨、随时间回落：换着武器杀、空中杀、连杀、把敌人引进火焰喷口都更加分 · 人气 80% 以上全场沸腾（伤害 ×1.25、扔修理包），25% 以下喝倒彩往场里扔东西，冷场 7 秒就被轰下台 · 适应者的装甲会适应你最常用的伤害类型'), seed: 557, env: 'glad', platform: 116, reward: 9600, glad: true, bossHp: 1.15,
    waves: [
    { title: 'COLISEUM', sub: T_('五轮角斗 · 让观众保持兴奋'), spawn: {} },
  ] },
  meltdown: { name: T_('核电站 · 熔毁'), en: 'MELTDOWN', desc: T_('核电站堆芯过热 · 四台冷却泵泡在辐射区里，落地站在泵旁 4 秒重启它 · 待在辐射里会积累剂量：受伤加重，过 100 rad 还会掉装甲，去洗消台洗掉 · 胀辐球吸饱辐射后会冲过来炸你 · 堆芯到 100% 就熔毁'), seed: 503, env: 'atom', reward: 9400, meltdown: true, bossHp: 1.1,
    sites: ATOM.pumps.concat(ATOM.decon, ATOM.towers, [[0, 0], [14, -8]]), waves: [
    { title: 'MELTDOWN', sub: T_('重启 4 台冷却泵 · 别让堆芯过热'), spawn: {} },
  ] },
  creep: { name: T_('虫巢 · 菌毯'), en: 'HIVE CREEP', desc: T_('外星虫巢落在城郊 · 三座菌巢不断向外蔓延菌毯，站在上面减速并掉装甲，敌机在上面会回血 · 播种者把菌瘤种到菌毯前沿，一路种向中央净化塔，菌毯碰到净化塔就会侵蚀它 · 摧毁菌巢让菌毯退去'), seed: 491, env: 'creep', reward: 9200, creep: true, coreHp: 4000, bossHp: 0.9,
    sites: BIO.nodes.concat([[0, 0]]), waves: [
    { title: 'HIVE CREEP', sub: T_('摧毁 3 座菌巢 · 打断播种者，别让菌毯碰到净化塔'), spawn: {} },
  ] },
  tsunami: { name: T_('海啸 · 巨浪'), en: 'TSUNAMI', desc: T_('风暴将至的港口城 · 西侧海边三台潮汐泵每 26 秒掀起一道 15 m 巨浪，自西向东横扫全图，浪里的一切都被卷走并受伤 · 飞到浪头之上或躲上屋顶 · 每摧毁一台泵浪就矮 3 m · 交换机锁定后会和你互换位置'), seed: 477, env: 'tsunami', reward: 9000, tsunami: true, bossHp: 1.0,
    sites: TSU.pumps.concat([[-150, -45], [-150, 45]]), waves: [
    { title: 'TSUNAMI', sub: T_('摧毁 3 台潮汐泵 · 巨浪来时升到浪头之上'), spawn: {} },
  ] },
  maze: { name: T_('迷城 · 升降壁垒'), en: 'SHIFTING WALLS', desc: T_('钢灰午后的迷城 · 两组墙体每 20 秒升降换位，黄色条纹处的墙将升起，站在上面会被掀飞 · 11 m 以上会被激光天幕灼烧 · 「脉冲塔」放出低环（跳过去）与高环（落地躲）'), seed: 457, env: 'maze', reward: 8600, maze: true,
    sites: [[-66, -66], [-22, -66], [22, -66], [66, -66], [-66, -22], [-22, -22], [22, -22], [66, -22], [-66, 22], [-22, 22], [22, 22], [66, 22], [-66, 66], [-22, 66], [22, 66], [66, 66]], waves: [
    { title: 'WAVE 1', sub: T_('外环 · 橙色低环跳过去，青色高环落地躲 · 墙壁挡得住脉冲环'), spawn: { pulsar: 1, walker: 2, drone: 2, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('中庭 · 把敌人引到黄色条纹上，让升起的墙掀飞它们'), spawn: { pulsar: 2, bulwark: 1, walker: 3, gunship: 1, drone: 2 } },
    { title: 'WAVE 3', sub: T_('内城 · 敌方机甲小队'), spawn: { pulsar: 2, raider: 1, lancer: 1, mender: 1, walker: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」入场 · 墙会掀飞它，也挡得住它的子弹'), spawn: { boss: 'tyrant', bossHp: 1.2, pulsar: 2, walker: 1, drone: 2 } },
  ] },
  sabot: { name: T_('破袭 · 敌后爆破'), en: 'SABOTAGE', desc: T_('黎明前的敌后基地 · 四座能源塔为敌军轨道炮供能，武器打不动它们：落地站在塔下 2.5 秒安放炸药，22 秒后引爆 · 敌方步行机会冲过去拆弹 · 复苏者能把残骸重建成敌机 · 轨道炮充能完毕前炸掉全部能源塔，再击破「幻影」'), seed: 427, env: 'sabot', reward: 8300, sabot: true, sites: SABOT.sites, bossHp: 0.75, waves: [
    { title: 'SABOTAGE', sub: T_('炸掉四座能源塔'), spawn: {} },
  ] },
  rescue: { name: T_('撤离 · 平民疏散'), en: 'EVACUATION', desc: T_('黄昏战火 · 三座避难所里的平民沿道路走向中央撤离点，救援穿梭机每隔一阵降落接走一批 · 敌军优先攻击平民，织网者的蛛网会把平民和你粘住 · 撤离 40 人即胜利（「暴君」出现后须先击破），平民伤亡 15 人即失败'), seed: 417, env: 'evac', reward: 8200, rescue: true, path: EVAC_ROAD, sites: [...EVAC.routes.map((r) => r[0]), EVAC.pad], bossHp: 1.0, waves: [
    { title: 'EVACUATION', sub: T_('掩护平民前往撤离点'), spawn: {} },
  ] },
  sky: { name: T_('防空 · 导弹拦截'), en: 'SKYSHIELD', desc: T_('暮色 · 敌方导弹车在城郊的隐蔽点之间转移，停车架起发射架后向三座避难所发射巡航导弹 · 导弹飞得慢、可以击落 · 在发射前摧毁导弹车 · 三座避难所全毁即失败 · 三波，最后一波「暴君」压阵'), seed: 409, env: 'shield', reward: 8000, sky: true, sites: [...SKY.shelters, ...SKY.sites], bossHp: 1.0, waves: [
    { title: 'SKYSHIELD', sub: T_('击落巡航导弹 · 摧毁导弹车'), spawn: {} },
  ] },
  pursuit: { name: T_('追击 · 数据信使'), en: 'PURSUIT', desc: T_('暮色城区 · 一辆装甲信使车载着情报沿环城路狂奔，每到一座上传站就停车上传 · 传满 100% 任务失败 · 上传时贴近它 24 m 内能干扰 · 车头装甲厚、车尾是弱点 · 它会沿路撒地雷，残血时放烟幕加速 · 喷火坦克会来拦你'), seed: 401, env: 'chase', reward: 7800, pursuit: true, path: COURIER_PATH, sites: COURIER.stations.map((i) => { const [x, z] = COURIER.path[i], l = Math.hypot(x, z) || 1; return [x + x / l * 11, z + z / l * 11]; }), bossHp: 0.8, waves: [
    { title: 'PURSUIT', sub: T_('追上数据信使 · 在它上传完之前击毁它'), spawn: {} },
  ] },
  lance: { name: T_('轨道炮 · 灼光'), en: 'SUNLANCE', desc: T_('正午 · 敌方的轨道激光炮从天而降、一路追着你烧（飞得再高也躲不开光柱）· 摧毁 3 座卫星天线，每座让光柱变慢变细 · 三座全毁就能夺取光柱，它会转去追烧敌机 · 重力锁会把你按在地上'), seed: 397, env: 'noon', reward: 7800, lance: true, sites: LANCE.sites, bossHp: 1.1, waves: [
    { title: 'SUNLANCE', sub: T_('摧毁 3 座卫星天线 · 别让光柱追上你'), spawn: {} },
  ] },
  beacon: { name: T_('赛道 · 信标冲刺'), en: 'BEACON RUN', desc: T_('两圈飞过 14 道信标门（青色光柱指向下一道）· 过门 +2.5 秒，击毁敌机 +1.5 秒 · 工程车会在前方门边焊出炮台 · 时间耗尽即失败，最后击破「幻影」'), seed: 383, env: 'sprint', reward: 7600, beacon: true, path: BEACON_PATH, bossHp: 0.75, waves: [
    { title: 'BEACON RUN', sub: T_('飞过第一道信标门 · 计时开始'), spawn: {} },
  ] },
  fortify: { name: T_('防线 · 炮台工事'), en: 'FORTIFY', desc: T_('晨雾前线 · 守住中央反应堆 · 击毁敌机赚工事点，站上周围 6 个基座建造永久炮台（再站一次升级，受损可维修）· 劫控机炮台看不见，会入侵炮台让它掉转枪口：击落它或打断入侵'), seed: 363, env: 'fort', reward: 7800, defense: true, fortify: true, coreHp: 5000, sites: [[0, 0], ...FORT_PADS], waves: [
    { title: 'WAVE 1', sub: T_('击毁敌机赚取工事点 · 站上基座建造炮台'), spawn: { walker: 4, drone: 6 }, late: { walker: 2, drone: 4 } },
    { title: 'HIJACKERS', sub: T_('劫控机会入侵炮台 · 炮台看不见它，只能靠你'), spawn: { walker: 4, bulwark: 1, gunship: 1, drone: 5, hijack: 2 }, late: { walker: 2, drone: 4, hijack: 1 } },
    { title: 'WAVE 3', sub: T_('空中突击 · 两架劫控机'), spawn: { gunship: 1, walker: 4, drone: 5, hijack: 2, raider: 1 }, late: { gunship: 1, walker: 2, drone: 3, hijack: 1 } },
    { title: 'WAVE 4', sub: T_('全面合围 · 维修无人机随行'), spawn: { bulwark: 2, walker: 4, drone: 5, hijack: 3, mender: 1, raider: 1 }, late: { gunship: 1, walker: 2, drone: 4, hijack: 1 } },
    { title: 'FINAL WAVE', sub: T_('击破「暴君」 · 劫控机随行'), spawn: { boss: 'tyrant', walker: 3, raider: 1, drone: 4, hijack: 2, bossHp: 1.6 }, late: { bulwark: 1, walker: 2, drone: 3, hijack: 1 } },
  ] },
  salvage: { name: T_('残骸场 · 回收'), en: 'SALVAGE RUN', desc: T_('阴天的机甲残骸场 · 击毁敌机会掉出发光的回收核心，飞过去就能拾取（最多带 4 个，每个减速 5%）· 送回中央回收台交付 · 受到 30 以上的重击会掉一个 · 拾荒者会把地上的核心抢走飞出地图，还会扑过来偷你身上的 · 交满 24 个后头目「暴君」来袭'), seed: 353, env: 'wreck', reward: 7600, salvage: true, quota: 24, waves: [
    { title: 'SALVAGE', sub: T_('击毁敌机 · 把掉出的核心送回回收台'), spawn: { walker: 2, drone: 3, scav: 1 } },
    { title: 'SCAVENGERS', sub: T_('拾荒者成群而来 · 别让它们把核心带走'), spawn: { walker: 1, bulwark: 1, drone: 2, scav: 2 }, at: 0.3 },
    { title: 'RAID', sub: T_('掠夺者护送拾荒者'), spawn: { raider: 1, walker: 1, drone: 2, scav: 2, mender: 1 }, at: 0.65 },
    { title: 'FINAL WAVE', sub: T_('回收完成 · 击破「暴君」'), spawn: { boss: 'tyrant', bossHp: 1.4, drone: 2 } },
  ] },
  refinery: { name: T_('炼油厂 · 拆弹'), en: 'REFINERY DEFUSE', desc: T_('黄昏的炼油厂 · 守住三座油罐 · 爆破机会开到油罐边装炸药，16 秒后爆炸（同时最多三枚），炸掉油罐一半耐久 · 站到炸药旁 5 m 内 2 秒就能拆除 · 爆破机装炸药要 2.2 秒，这时击毁它炸药就装不上 · 三座油罐全被炸毁则任务失败 · 头目「暴君」'), seed: 347, env: 'refinery', reward: 7500, depot: true, waves: [
    { title: 'WAVE 1', sub: T_('爆破机'), spawn: { planter: 2, walker: 3, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('掩护爆破'), spawn: { planter: 2, bulwark: 1, walker: 3, gunship: 1 } },
    { title: 'WAVE 3', sub: T_('多点爆破'), spawn: { planter: 3, raider: 1, walker: 3, mender: 1, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与爆破机'), spawn: { boss: 'tyrant', bossHp: 1.3, planter: 2 } },
  ] },
  fog: { name: T_('雾港 · 伏击'), en: 'FOG HARBOR', desc: T_('浓雾笼罩的港口 · 雷达只显示 40 m 内、刚开过火、或靠近已点亮雾灯的敌机 · 在四盏雾灯旁站 3 秒点亮它，每点亮一盏雾气退后 30 m · 伏击者伪装成货箱，靠近 20 m 才会醒来——眼睛偶尔会闪红光，趁它沉睡开火伤害 ×1.5 · 头目「暴君」'), seed: 341, env: 'fog', reward: 7400, fog: true, waves: [
    { title: 'WAVE 1', sub: T_('雾中的货箱'), spawn: { lurker: 3, walker: 3, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('看不见的狙击手'), spawn: { lurker: 3, stalker: 1, walker: 2, gunship: 1, bulwark: 1 } },
    { title: 'WAVE 3', sub: T_('伏击圈'), spawn: { lurker: 4, raider: 1, walker: 3, mender: 1, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与伏击者'), spawn: { boss: 'tyrant', bossHp: 1.3, lurker: 2 } },
  ] },
  supply: { name: T_('空投 · 补给争夺'), en: 'SUPPLY RACE', desc: T_('晴空下的城区 · 每 16–20 秒有一个补给箱伞降到你附近（地面金圈标出落点）· 抢到能修理、充超载或 15 秒伤害强化 · 让敌人先碰到，它就被强化：血量 ×1.5、伤害 ×1.4 · 抢夺机会把箱子抢走送给同伴，打爆它箱子就掉下来 · 头目「暴君」'), seed: 337, env: 'supply', reward: 7300, supply: true, waves: [
    { title: 'WAVE 1', sub: T_('第一批空投 · 抢夺机'), spawn: { snatcher: 2, walker: 3, drone: 2, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('争夺补给线'), spawn: { snatcher: 2, bulwark: 1, walker: 3, gunship: 1 } },
    { title: 'WAVE 3', sub: T_('抢夺机群'), spawn: { snatcher: 3, raider: 1, bulwark: 1, walker: 3, mender: 1, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与抢夺机'), spawn: { boss: 'tyrant', bossHp: 1.4, snatcher: 2 } },
  ] },
  rift: { name: T_('裂隙 · 传送门'), en: 'RIFT GATES', desc: T_('紫夜废城里开着三对相连的传送门（同色一对）· 机甲和子弹飞进一扇门就从另一扇出来 · 隔着门开枪能打到远处的敌人 · 每 32 秒门会闪烁后换位置，每 20 秒有一扇门吐出增援 · 缴械机的紫色光球会锁死你一个武器槽 4 秒 · 头目「暴君」'), seed: 331, env: 'rift', reward: 7200, rift: true, waves: [
    { title: 'WAVE 1', sub: T_('裂隙初开 · 缴械机'), spawn: { disarmer: 1, walker: 3, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('门后来客'), spawn: { disarmer: 1, gunship: 1, bulwark: 1, walker: 3, leech: 3 } },
    { title: 'WAVE 3', sub: T_('双缴械机 · 闪影'), spawn: { disarmer: 2, raider: 1, walker: 2, drone: 3, blinker: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」穿门而来'), spawn: { boss: 'tyrant', bossHp: 1.35, disarmer: 1 } },
  ] },
  highway: { name: T_('高速 · 车流'), en: 'HIGHWAY RUSH', desc: T_('黄昏的四车道高速穿城而过 · 装甲卡车不停地呼啸而过，挡子弹也挡视线，路面上的机甲（敌我都算）会被撞飞 · 跳起或悬空就能让它从脚下开过 · 寄生体会扑到你背上吸能量，急闪（Shift）甩掉 · 头目「暴君」'), seed: 317, env: 'highway', reward: 7100, highway: true, waves: [
    { title: 'WAVE 1', sub: T_('匝道口 · 寄生体'), spawn: { leech: 4, walker: 3, drone: 2 } },
    { title: 'WAVE 2', sub: T_('高架下 · 寄生体群'), spawn: { leech: 5, bulwark: 1, gunship: 1, walker: 2, crawler: 4 } },
    { title: 'WAVE 3', sub: T_('收费站 · 敌方机甲'), spawn: { leech: 4, raider: 1, lancer: 1, mender: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与车流'), spawn: { boss: 'tyrant', bossHp: 1.3, leech: 4 } },
  ] },
  thunder: { name: T_('雷暴 · 避雷塔'), en: 'THUNDERHEAD', desc: T_('雷暴压城 · 每 5–7 秒一道闪电锁定离地最高、又不在避雷塔保护圈里的机甲（敌我都算），1.4 秒后劈下 · 落地或躲进蓝色圈里就能躲开 · 号令机让红圈里的敌机更快更狠，战号响起时还会减伤 · 头目「暴君」'), seed: 313, env: 'thunder', reward: 7000, thunder: true, waves: [
    { title: 'WAVE 1', sub: T_('雷云压境 · 号令机'), spawn: { herald: 1, walker: 3, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('避雷塔之间 · 空中部队'), spawn: { herald: 1, gunship: 1, bulwark: 1, walker: 3, leaper: 1, drone: 2 } },
    { title: 'WAVE 3', sub: T_('双号令 · 敌方机甲'), spawn: { herald: 2, raider: 1, walker: 3, drone: 2, crawler: 4 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与雷暴'), spawn: { boss: 'tyrant', bossHp: 1.45, herald: 2 } },
  ] },
  flare: { name: T_('日冕 · 太阳风暴'), en: 'SOLAR FLARE', desc: T_('低悬的烈日 · 每二十多秒一次耀斑：警报 3 秒后持续 5.5 秒，站在建筑阴影外的机甲（敌我都算）都会被灼烧 · 看地上的影子躲进阴影里 · 跃击者会跳到你身上，空中打掉它四分之一血就会摔下来 · 头目「暴君」'), seed: 311, env: 'flare', reward: 6900, flare: true, waves: [
    { title: 'WAVE 1', sub: T_('烈日街区 · 跃击者'), spawn: { leaper: 3, walker: 3, drone: 2 } },
    { title: 'WAVE 2', sub: T_('长影广场 · 跃击小队'), spawn: { leaper: 3, bulwark: 1, gunship: 1, walker: 1, crawler: 4 } },
    { title: 'WAVE 3', sub: T_('日冕之下 · 敌方机甲'), spawn: { leaper: 2, raider: 1, lancer: 1, mender: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与耀斑'), spawn: { boss: 'tyrant', bossHp: 1.4, leaper: 2 } },
  ] },
  quake: { name: T_('断层城 · 地震'), en: 'FAULT LINE', desc: T_('断层带上的废城 · 每二十秒一次地震：先闷响预警，随后三条地裂依次喷发（橙色线预警，站在地面上会被灼烧，悬空可以躲开），碎石落在你周围（红圈）· 破城锤会瞄准冲锋，正面装甲很厚，撞墙后瘫痪 · 头目「暴君」'), seed: 307, env: 'quake', reward: 6800, quake: true, waves: [
    { title: 'WAVE 1', sub: T_('断层带 · 破城锤'), spawn: { rammer: 1, walker: 3, drone: 2, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('塌陷街区 · 双破城锤'), spawn: { rammer: 2, bulwark: 1, walker: 2, gunship: 1 } },
    { title: 'WAVE 3', sub: T_('震中 · 敌方机甲'), spawn: { rammer: 1, raider: 1, lancer: 1, mender: 1, crawler: 4 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」在震中等你'), spawn: { boss: 'tyrant', bossHp: 1.2, rammer: 1 } },
  ] },
  scrap: { name: T_('废料场 · 电磁吊'), en: 'SCRAPYARD', desc: T_('生锈的废料场 · 三台电磁起重机轮流通电，把四周的机甲（敌我都算）吸到磁盘下面，断电时整堆废铁砸下来 · 偏导机的磁场会把你的实弹推偏，导弹、光束、近战不受影响 · 头目「暴君」'), seed: 301, env: 'scrap', cranes: [[-58, -36, 0.4], [62, -18, -0.9], [4, 62, 1.6]], reward: 6700, waves: [
    { title: 'WAVE 1', sub: T_('废料场 · 偏导机护着谁'), spawn: { deflector: 1, walker: 4, drone: 2, crawler: 5 } },
    { title: 'WAVE 2', sub: T_('吊臂下 · 双偏导机'), spawn: { deflector: 2, bulwark: 1, walker: 3, gunship: 1, drone: 2 } },
    { title: 'WAVE 3', sub: T_('熔炉区 · 敌方机甲'), spawn: { deflector: 1, raider: 1, lancer: 1, mender: 1, crawler: 4 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」在磁盘下等你'), spawn: { boss: 'tyrant', bossHp: 1.35, deflector: 1 } },
  ] },
  salt: { name: T_('盐湖 · 海市蜃楼'), en: 'MIRAGE FLATS', desc: T_('刺眼的盐壳平原 · 低悬的太阳晃眼 · 幻象机躲在太阳方向，带着两个镜像分身和一群全息无人机（打一下就碎、子弹无害）· 声呐能照出真身 · 头目「幻影」'), seed: 297, env: 'salt', glare: true, reward: 6600, waves: [
    { title: 'WAVE 1', sub: T_('盐壳平原 · 哪个才是真的'), spawn: { mirage: 1, walker: 3, drone: 2 } },
    { title: 'WAVE 2', sub: T_('烈日 · 背着太阳的敌人'), spawn: { mirage: 1, gunship: 1, bulwark: 1, walker: 2, crawler: 4 } },
    { title: 'WAVE 3', sub: T_('镜面 · 双幻象机与隐形狙击'), spawn: { mirage: 2, raider: 1, stalker: 1, mender: 1 } },
    { title: 'FINAL WAVE', sub: T_('「幻影」从光里走出来'), spawn: { boss: 'phantom', bossHp: 0.65, mirage: 1 } },
  ] },
  gale: { name: T_('狂风 · 高原'), en: 'GALE RIDGE', desc: T_('风电高原 · 狂风每十几秒转向，把机甲（尤其空中）和弹道都吹偏 · 飞艇顺风飘到头顶投弹 · 头目「暴君」'), seed: 293, env: 'gale', wind: true, reward: 6500, waves: [
    { title: 'WAVE 1', sub: T_('山脊 · 迎风悬停会被吹走，贴地更稳'), spawn: { blimp: 1, walker: 3, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('风电场 · 飞艇与炮火'), spawn: { blimp: 1, bulwark: 1, gunship: 1, walker: 3, drone: 2 } },
    { title: 'WAVE 3', sub: T_('垭口 · 双飞艇与敌方机甲'), spawn: { blimp: 2, raider: 1, lancer: 1, mender: 1, crawler: 5 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」顶风而来'), spawn: { boss: 'tyrant', bossHp: 1, blimp: 1, drone: 2 } },
  ] },
  icelake: { name: T_('冰湖 · 薄冰'), en: 'FROZEN LAKE', desc: T_('结冰的湖港 · 冰面打滑，脚下冰层会裂开成冰窟 · 寒霜炮的冰弹叠满就把你冻住 · 头目「暴君」'), seed: 289, env: 'icelake', ice: true, grip: 0.3, reward: 6400, waves: [
    { title: 'WAVE 1', sub: T_('冰面 · 刹车要提前 · 冰层裂纹处马上会塌'), spawn: { frost: 2, walker: 3, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('码头 · 寒霜炮编队'), spawn: { frost: 3, bulwark: 1, gunship: 1, walker: 2 } },
    { title: 'WAVE 3', sub: T_('湖心 · 敌方机甲小队'), spawn: { frost: 3, raider: 1, lancer: 1, mender: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」踏冰而来'), spawn: { boss: 'tyrant', bossHp: 1, frost: 2, drone: 2 } },
  ] },
  lockdown: { name: T_('封锁线 · 探照灯'), en: 'LOCKDOWN', desc: T_('宵禁中的封锁区 · 瞭望塔探照灯来回扫，被照到就招来炮击 · 打掉灯塔或躲进阴影 · 头目「暴君」'), seed: 277, env: 'lockdown', reward: 6300, waves: [
    { title: 'WAVE 1', sub: T_('检查站 · 别站进探照灯的光圈 · 被照到后用掩体挡住视线'), spawn: { watch: 2, walker: 2, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('仓储区 · 灯塔与炮火'), spawn: { watch: 2, bulwark: 1, gunship: 1, walker: 2 } },
    { title: 'WAVE 3', sub: T_('指挥所 · 敌方机甲小队'), spawn: { watch: 3, raider: 1, lancer: 1, mender: 1, walker: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」入场 · 先熄灯'), spawn: { boss: 'tyrant', bossHp: 1, watch: 3, drone: 2, gunship: 1 } },
  ] },
  twister: { name: T_('龙卷 · 荒原'), en: 'TWISTER PLAINS', desc: T_('雷暴下的荒原 · 四股龙卷游走，卷住就被抛起甩出（敌机同样）· 「闪影」瞬移到侧后开火 · 头目「暴君」'), seed: 263, env: 'twister', twisters: 4, reward: 6200, waves: [
    { title: 'WAVE 1', sub: T_('麦田 · 侧后方地上的红圈是「闪影」要瞬移过去的地方 · 转身对准它'), spawn: { blinker: 2, walker: 2, drone: 3, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('风场 · 把敌人引进龙卷里'), spawn: { blinker: 3, bulwark: 1, gunship: 1, walker: 2 } },
    { title: 'WAVE 3', sub: T_('农庄 · 敌方机甲小队'), spawn: { blinker: 3, raider: 1, lancer: 1, mender: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」入场 · 它不怕龙卷'), spawn: { boss: 'tyrant', bossHp: 0.9, blinker: 2, drone: 2 } },
  ] },
  grid: { name: T_('电网 · 发电站'), en: 'POWER GRID', desc: T_('夜间发电站 · 地块轮流通电，黄框预警后放电 · 「蜂巢」放出成群自爆无人机 · 头目「暴君」'), seed: 247, env: 'grid', reward: 6100, waves: [
    { title: 'WAVE 1', sub: T_('变电区 · 黄框闪烁的地块马上通电 · 离开那一格，或起跳悬停躲过去'), spawn: { hive: 1, walker: 2, drone: 2, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('冷却塔 · 蜂巢与护盾坦克'), spawn: { hive: 1, bulwark: 1, gunship: 1, walker: 2 } },
    { title: 'WAVE 3', sub: T_('主控室 · 敌方机甲小队'), spawn: { hive: 2, raider: 1, lancer: 1, mender: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」入场 · 把它引到通电的地块上'), spawn: { boss: 'tyrant', bossHp: 0.9, hive: 2, drone: 2 } },
  ] },
  jungle: { name: T_('丛林 · 雨林遗迹'), en: 'JUNGLE RUINS', desc: T_('雨林吞没的旧城 · 「棱镜」的镜面会把子弹和导弹原路弹回 · 绕到侧后、从高处打，或用光束 / 爆炸 / 近战 / 音波 · 头目「暴君」'), seed: 221, env: 'jungle', reward: 5900, waves: [
    { title: 'WAVE 1', sub: T_('遗迹外围 · 青色镜面朝着你时别开枪 · 绕到侧面，或等它开火后镜面放下散热'), spawn: { prism: 2, walker: 2, drone: 3, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('密林伏击 · 棱镜掩护炮击'), spawn: { prism: 3, walker: 1, howitzer: 1, gunship: 1, drone: 2 } },
    { title: 'WAVE 3', sub: T_('镜阵 · 敌方机甲小队'), spawn: { prism: 3, raider: 1, lancer: 1, mender: 1, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」与镜阵 · 先拆镜子'), spawn: { boss: 'tyrant', bossHp: 0.9, prism: 2, drone: 2 } },
  ] },
  surge: { name: T_('港湾 · 风暴潮'), en: 'STORM SURGE', desc: T_('暴风雨中的港区 · 每波潮水上涨，水里走得慢 · 气垫炮艇绕圈扫射、放鱼雷 · 爬上屋顶占高处 · 头目「幻影」'), seed: 201, env: 'surge', tide: [0.5, 1.5, 2.5, 3.3], reward: 5600, waves: [
    { title: 'WAVE 1', sub: T_('潮位 0.5 m · 气垫炮艇贴着水面绕圈扫射'), spawn: { skimmer: 3, walker: 3, drone: 3 } },
    { title: 'WAVE 2', sub: T_('潮位 1.5 m · 水里移动变慢 · 用推进或爬上屋顶'), spawn: { skimmer: 4, gunship: 1, bulwark: 1, drone: 2 } },
    { title: 'WAVE 3', sub: T_('潮位 2.5 m · 敌方机甲小队'), spawn: { skimmer: 4, raider: 1, lancer: 1, mender: 1, jammer: 1 } },
    { title: 'FINAL WAVE', sub: T_('潮位 3.3 m · 「幻影」踏浪而来'), spawn: { boss: 'phantom', bossHp: 0.9, skimmer: 2, drone: 2 } },
  ] },
  meteor: { name: T_('陨坑 · 流星雨'), en: 'METEOR FALL', desc: T_('紫夜流星雨 · 陨石砸向红圈，敌我都会被砸中 · 有的陨石里滚出分裂球，打碎会一分为二、二分为四 · 头目「暴君」'), seed: 191, env: 'meteor', meteors: true, reward: 5400, waves: [
    { title: 'WAVE 1', sub: T_('分裂球 · 大球远处放散射，打碎后分成两个中球、再分成小球'), spawn: { splitter: 3, walker: 3, drone: 4, crawler: 6 } },
    { title: 'WAVE 2', sub: T_('中球蓄力后直线冲撞 · 横向闪开'), spawn: { splitter: 4, gunship: 1, bulwark: 1, mender: 1, drone: 3 } },
    { title: 'WAVE 3', sub: T_('流星雨加密 · 敌方机甲小队'), spawn: { splitter: 4, raider: 2, lancer: 1, sapper: 1, howitzer: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」在陨石雨中出击'), spawn: { boss: 'tyrant', bossHp: 1.1, splitter: 3, drone: 2 } },
  ] },
  mirror: { name: T_('数据空间 · 镜像试炼'), en: 'MIRROR TRIAL', desc: T_('赛博空间 · 霓虹网格 · 隐形狙击机与干扰机 · 头目「镜像」复制你当前的全部武装，变身后分裂出镜像碎片'), seed: 151, env: 'cyber', reward: 5400, waves: [
    { title: 'WAVE 1', sub: T_('数据空间 · 当心隐形狙击机'), spawn: { turret: 2, drone: 4, walker: 4, stalker: 1 } },
    { title: 'WAVE 2', sub: T_('防火墙 · 敌方机甲小队与干扰机'), spawn: { raider: 1, lancer: 1, jammer: 1, walker: 3, mender: 1, drone: 2 } },
    { title: 'FINAL WAVE', sub: T_('「镜像」读取了你的机体数据 · 它用的就是你的武器'), spawn: { boss: 'echo', drone: 2, walker: 2 } },
  ] },
  rail: { name: T_('铁道 · 装甲列车拦截'), en: 'RAIL INTERCEPT', desc: T_('秋日午后 · 装甲列车沿环形铁轨巡行 · 先毁三节武装车厢，再打车头反应堆 · 三圈内不击毁就让它逃了'), seed: 141, env: 'autumn', reward: 5200, track: TRACK, waves: [
    { title: 'WAVE 1', sub: T_('铁道沿线的守备部队 · 别在铁轨上停留'), spawn: { turret: 2, walker: 3, drone: 4, crawler: 4 } },
    { title: 'WAVE 2', sub: T_('护卫部队 · 列车即将进站'), spawn: { walker: 3, bulwark: 1, gunship: 2, raider: 2 } },
    { title: 'FINAL WAVE', sub: T_('装甲列车 IRONCLAD · 三圈内击毁它 · 先打武装车厢'), spawn: { train: 1, drone: 3, walker: 2, raider: 1 } },
  ] },
  lunar: { name: T_('月面 · 静海基地'), en: 'LUNAR BASE', desc: T_('低重力 · 跳得更高、滞空更久 · 穹盾发生器护住敌群，从外面打不进去 · 冲进护罩内作战 · 头目「幻影」'), seed: 121, env: 'lunar', grav: 0.4, reward: 4800, waves: [
    { title: 'WAVE 1', sub: T_('低重力 · 跳得更高、落得更慢 · 琥珀色穹盾从外面打不进去'), spawn: { turret: 2, walker: 3, drone: 3, warden: 1 } },
    { title: 'WAVE 2', sub: T_('两座穹盾 · 冲进护罩，或用电磁脉冲 / 重力井破局'), spawn: { walker: 3, bulwark: 1, warden: 2, drone: 3, crawler: 5 } },
    { title: 'WAVE 3', sub: T_('掠夺者小队在穹盾下推进'), spawn: { raider: 2, warden: 1, mender: 1, drone: 3 } },
    { title: 'FINAL WAVE', sub: T_('「幻影」在穹盾掩护下现身'), spawn: { boss: 'phantom', warden: 1, drone: 2 } },
  ] },
  canyon: { name: T_('峡谷 · 炮火压制'), en: 'BOMBARDMENT', desc: T_('沙尘 · 自走炮在远处隔山轰击 · 红圈是落点 · 找到并摧毁炮兵 · 头目「暴君」'), seed: 111, env: 'haze', reward: 4600, waves: [
    { title: 'WAVE 1', sub: T_('炮击来袭 · 地面红圈是落点 · 自走炮躲在远处，不需要视线'), spawn: { turret: 3, drone: 3, walker: 1, howitzer: 2 } },
    { title: 'WAVE 2', sub: T_('炮兵阵地推进 · 无人机在为炮兵校射'), spawn: { walker: 2, bulwark: 1, drone: 4, turret: 2, howitzer: 2, sapper: 1 } },
    { title: 'WAVE 3', sub: T_('三门自走炮 · 掠夺者与维修无人机护卫'), spawn: { howitzer: 3, raider: 1, gunship: 1, drone: 3, mender: 1 } },
    { title: 'FINAL WAVE', sub: T_('「暴君」在炮火掩护下推进'), spawn: { boss: 'tyrant', howitzer: 3, drone: 3, walker: 1 } },
  ] },
  airborne: { name: T_('高原 · 空降拦截'), en: 'AIRBORNE', desc: T_('阴天 · 敌军用运输机空投部队 · 在舱门打开前击落运输机，连货一起消灭 · 头目「暴君」乘重型运输机降落'), seed: 101, env: 'overcast', reward: 4800, waves: [
    { title: 'WAVE 1', sub: T_('敌方运输机接近 · 地面红圈是投放点 · 在舱门打开前击落它，连货一起消灭'), spawn: { turret: 3, drone: 3, drops: [{ walker: 2 }, { walker: 2 }] } },
    { title: 'WAVE 2', sub: T_('第二批空降 · 武装直升机掩护'), spawn: { drone: 3, gunship: 1, drops: [{ bulwark: 1, drone: 2 }, { walker: 2 }, { walker: 1, sapper: 1 }] } },
    { title: 'WAVE 3', sub: T_('精锐空降 · 掠夺者小队 · 干扰机随行'), spawn: { drone: 3, jammer: 1, drops: [{ raider: 1 }, { lancer: 1 }, { walker: 2 }] } },
    { title: 'FINAL WAVE', sub: T_('重型运输机载着「暴君」降落 · 击落它挡不住暴君，但能让它带伤出场'), spawn: { drone: 2, drops: [{ walker: 2 }], dropBoss: 'tyrant', bossHp: 1 } },
  ] },
  gauntlet: { name: T_('头目连战'), en: 'GAUNTLET', desc: T_('日蚀 · 连续四场头目战，最后「暴君」与「幻影」同时出击 · 每场之间修复 50% 装甲 · 当心干扰机'), seed: 91, env: 'eclipse', reward: 6000, gauntlet: true, waves: [
    { title: 'ROUND 1', sub: T_('击破「暴君」'), spawn: { boss: 'tyrant', drone: 2 } },
    { title: 'ROUND 2', sub: T_('击破「幻影」 · 干扰机随行，靠近它锁定与雷达失效'), spawn: { boss: 'phantom', jammer: 1 } },
    { title: 'ROUND 3', sub: T_('巨像 · 先毁武器舱再打核心'), spawn: { colossus: 1, bossHp: 0.8, drone: 2 } },
    { title: 'FINAL ROUND', sub: T_('「暴君」与「幻影」同时出击'), spawn: { boss: 'tyrant', boss2: 'phantom', bossHp: 0.55, jammer: 1 } },
  ] },
  antares: { name: T_('夜潮 · 赤蝎'), en: 'RED TIDE', desc: T_('退潮的沙洲上，24 m 高的蝎形机甲从海里站起来 · 打断巨钳和尾炮，对应招式就会消失 · 浪墙来了就跳起或站上栈桥 · 最后切开它胸口的核心'), seed: 402, env: 'antares', reward: 7000, scorp: true, desktop: true, waves: [
    { title: T_('沙洲警戒'), sub: T_('清掉巡逻机 · 水下有东西在靠近'), spawn: { drone: 5, gunship: 1 } },
    { title: T_('赤蝎出水'), sub: T_('先打断巨钳或尾炮，它会失去平衡'), spawn: { scorp: 1 } } ] },
  gorge: { name: T_('雨夜 · 工业峡谷'), en: 'RAIN GORGE', desc: T_('右臂固定为光束剑 · 按住推进高速飞行，抬高准星就爬升 · 连按挥刀三段连斩，把敌机一刀两断（顺带回一点装甲）· 冲破三道激光门 · 头目「收割者」'), seed: 401, env: 'gorge', reward: 7000, gorge: true, desktop: true, bossHp: 1, waves: [
    { title: 'BLOCKADE 1', sub: '', spawn: {} }, { title: 'BLOCKADE 2', sub: '', spawn: {} }, { title: 'BLOCKADE 3', sub: '', spawn: {} }, { title: 'REAPER', sub: '', spawn: {} },
  ] },
  endless: { name: T_('无尽防线'), en: 'ENDLESS', desc: T_('黄昏 · 无限波次，越来越强 · 每波清完三选一强化 · 每 5 波一个头目，打完可换装'), seed: 5, env: 'dusk', endless: true, reward: 0 },
};
const ENVS = {
  day: { top: 0x6f98bf, hor: 0xc4cfd8, fog: [90, 560], hemi: [0xdfe9f2, 0x6a6660, 0.6], sun: [0xfff1de, 2.2], env: 0.42, exp: 0.9, dir: [0.45, 0.55, 0.7], disc: 1 },
  dusk: { top: 0x3c4f7c, hor: 0xd99a74, fog: [80, 520], hemi: [0xffd6b8, 0x4c4240, 0.5], sun: [0xffb47a, 2.5], env: 0.34, exp: 0.95, dir: [-0.62, 0.2, 0.46], disc: 1.4 },
  snow: { top: 0x8ea3b8, hor: 0xd6dee6, fog: [40, 300], hemi: [0xeef4ff, 0x8f99a6, 0.72], sun: [0xf2f6ff, 1.5], env: 0.36, exp: 0.82, dir: [0.35, 0.42, 0.65], disc: 0.35, snow: true },
  desert: { top: 0x6f9cc6, hor: 0xe8d2a8, fog: [80, 520], hemi: [0xfff0d8, 0x8a6a48, 0.62], sun: [0xffe4b8, 2.6], env: 0.4, exp: 0.86, dir: [0.5, 0.62, -0.38], disc: 1.3 },
  ash: { top: 0x1f1716, hor: 0x7a4a36, fog: [45, 360], hemi: [0xffc0a0, 0x2a2020, 0.42], sun: [0xff9060, 1.5], env: 0.22, exp: 1.02, dir: [-0.45, 0.32, 0.6], disc: 0.8, ash: true },
  antares: { top: 0x070d1c, hor: 0x24364e, fog: [110, 760], hemi: [0x8fa8d0, 0x10161e, 0.42], sun: [0xc4d6f4, 1.75], env: 0.26, exp: 1.08, dir: [0.5, 0.4, -0.78], disc: 0.1, flare: 0.04, rays: 0, air: 0.14, stars: 0.4, earth: [0, -1, 0], cl: 0.34 },
  gorge: { top: 0x26303a, hor: 0x4d565e, fog: [12, 330], hemi: [0x9db0c8, 0x40342a, 0.42], sun: [0xb8c6dc, 0.6], env: 0.24, exp: 1.12, dir: [0.35, 0.78, 0.3], disc: 0.02, rain: true, cl: 1.15 },
  storm: { top: 0x1c232c, hor: 0x46505c, fog: [30, 230], hemi: [0x9aacc0, 0x26282c, 0.42], sun: [0xc0cce0, 0.8], env: 0.2, exp: 1.02, dir: [0.25, 0.7, 0.4], disc: 0.05, rain: true },
  dawn: { top: 0x56658f, hor: 0xf0b49c, fog: [70, 480], hemi: [0xffd8cc, 0x4a4250, 0.52], sun: [0xffc49a, 2.1], env: 0.34, exp: 0.95, dir: [0.75, 0.16, -0.25], disc: 1.6 },
  haze: { top: 0x8a7468, hor: 0xe2aa7c, fog: [55, 400], hemi: [0xffe2c4, 0x5e4232, 0.6], sun: [0xffc890, 2.2], env: 0.32, exp: 0.94, dir: [-0.5, 0.42, 0.35], disc: 1.1 },
  forge: { top: 0x1c0d0a, hor: 0x7a2e16, fog: [50, 380], hemi: [0xffb090, 0x3a1810, 0.42], sun: [0xffa070, 1.45], env: 0.2, exp: 1.0, dir: [0.4, 0.34, -0.6], disc: 0.3, ash: true, ember: true },
  ion: { top: 0x15112a, hor: 0x4e3c6e, fog: [45, 330], hemi: [0xbcaeff, 0x1c1a26, 0.46], sun: [0xd4c4ff, 1.05], env: 0.22, exp: 1.02, dir: [-0.35, 0.5, 0.55], disc: 0.2, bolts: true, dust: true },
  cyber: { top: 0x05030c, hor: 0x2a0c40, fog: [60, 440], hemi: [0x9080ff, 0x140a20, 0.42], sun: [0xc0b0ff, 1.1], env: 0.22, exp: 1.0, dir: [0.3, 0.7, 0.4], disc: 0, stars: true, earth: [0, -1, 0] },
  autumn: { top: 0x4673a8, hor: 0xe2a46a, fog: [110, 620], hemi: [0xffdcb0, 0x5a3a22, 0.48], sun: [0xffb878, 2.5], env: 0.3, exp: 0.84, dir: [-0.5, 0.34, 0.62], disc: 1.3, leaves: true },
  lunar: { top: 0x020308, hor: 0x0c0f16, fog: [160, 950], hemi: [0xa8b4cc, 0x1c1c20, 0.28], sun: [0xfffaf2, 2.5], env: 0.2, exp: 0.95, dir: [0.55, 0.36, -0.5], disc: 0.15, stars: true, earth: [-0.42, 0.55, -0.72] },
  overcast: { top: 0x7a8590, hor: 0xb4bcc4, fog: [60, 420], hemi: [0xe0e6ec, 0x5a5c5e, 0.7], sun: [0xf0f2f4, 1.25], env: 0.4, exp: 0.92, dir: [0.3, 0.75, 0.4], disc: 0.15 },
  eclipse: { top: 0x120c1c, hor: 0x5c2a40, fog: [55, 420], hemi: [0xd8c0ff, 0x1c1620, 0.36], sun: [0xff9a80, 1.25], env: 0.18, exp: 1.04, dir: [-0.3, 0.38, 0.7], disc: 0.5 },
  abyss: { top: 0x03121c, hor: 0x0c4a58, fog: [30, 200], hemi: [0x7fd0e0, 0x081418, 0.48], sun: [0x98e4f4, 0.8], env: 0.16, exp: 0.96, dir: [0.15, 0.92, 0.2], disc: 0, bubbles: true },
  sky1: { top: 0x3f7fc8, hor: 0xcfe2f2, fog: [220, 1500], hemi: [0xe4f0ff, 0x7088a0, 0.6], sun: [0xfff2e0, 2.3], env: 0.35, exp: 0.88, dir: [0.4, 0.6, 0.5], disc: 1.0, earth: [0, -1, 0] },
  sky2: { top: 0x2a3c78, hor: 0xf0a070, fog: [240, 1700], hemi: [0xffd0b0, 0x40406a, 0.5], sun: [0xffb070, 2.2], env: 0.3, exp: 0.9, dir: [-0.6, 0.28, 0.5], disc: 1.4, earth: [0, -1, 0] },
  sky3: { top: 0x060c26, hor: 0x3a6ab8, fog: [300, 2400], hemi: [0xb8ccff, 0x202838, 0.42], sun: [0xfff6ec, 2.5], env: 0.24, exp: 0.95, dir: [-0.4, 0.42, 0.55], disc: 0.6, stars: 0.5, earth: [0, -1, 0] },
  sky4: { top: 0x000002, hor: 0x0c1c40, fog: [500, 3200], hemi: [0xa8b4cc, 0x101420, 0.3], sun: [0xffffff, 2.6], env: 0.2, exp: 0.95, dir: [0.5, 0.42, -0.5], disc: 0.2, stars: 1, earth: [0, -1, 0] },
  dune: { top: 0x8a6e58, hor: 0xe0b890, fog: [50, 340], hemi: [0xffe4c4, 0x6a5038, 0.6], sun: [0xffd4a4, 2.0], env: 0.32, exp: 0.9, dir: [-0.4, 0.45, 0.45], disc: 0.7, sand: true },
  factory: { top: 0x46444c, hor: 0xd0b494, fog: [80, 450], hemi: [0xe8d8c0, 0x2c2a28, 0.55], sun: [0xffd8a8, 1.7], env: 0.26, exp: 0.95, dir: [0.55, 0.42, -0.4], disc: 0.75, cl: 0.4 },
  duel: { top: 0x1c1020, hor: 0xe0965a, fog: [130, 640], hemi: [0xffdcb4, 0x2c1c2c, 0.55], sun: [0xffb070, 2.3], env: 0.24, exp: 0.97, dir: [-0.62, 0.2, -0.5], disc: 1.3, cl: 0.38 },
  collapse: { top: 0x140c2a, hor: 0xc8786c, fog: [110, 640], hemi: [0xd8c4ff, 0x3a2030, 0.52], sun: [0xffc49a, 2.0], env: 0.26, exp: 0.95, dir: [-0.5, 0.32, -0.6], disc: 1.1, stars: 0.35, earth: [0, -1, 0], cl: 0.3 },
  skyship: { top: 0x2a64b8, hor: 0xbfe0ff, fog: [140, 820], hemi: [0xdcefff, 0x506070, 0.6], sun: [0xfff2dc, 2.3], env: 0.3, exp: 0.92, dir: [0.4, 0.55, 0.35], disc: 1.0, cl: 0.6 },
  club: { top: 0x07020e, hor: 0x2c0a3c, fog: [55, 400], hemi: [0xb488ff, 0x180a24, 0.46], sun: [0xff8ae0, 0.95], env: 0.2, exp: 1.0, dir: [0.25, 0.78, 0.35], disc: 0, cl: 0, rays: 0, air: 0.1, stars: true, earth: [0, -1, 0] },
  blackout: { top: 0x020309, hor: 0x0c1220, fog: [18, 170], hemi: [0x4c5c80, 0x040506, 0.09], sun: [0x8a9ac8, 0.12], env: 0.035, exp: 1.12, dir: [0.35, 0.7, -0.4], disc: 0, stars: 0.6, earth: [0, -1, 0] },
  blackout_lit: { top: 0x0a1222, hor: 0x3a3048, fog: [45, 330], hemi: [0x9aa6c8, 0x161418, 0.32], sun: [0xc0c8ff, 0.7], env: 0.12, exp: 1.06, dir: [0.35, 0.7, -0.4], disc: 0, stars: 0.6, earth: [0, -1, 0] },
  topple: { top: 0x7c8ea6, hor: 0xe6d6bc, fog: [160, 640], hemi: [0xfff0e0, 0x4a4038, 0.6], sun: [0xffe2b4, 2.6], env: 0.3, exp: 0.9, dir: [-0.4, 0.55, 0.45], disc: 0.7, cl: 0.3 },
  lens: { top: 0x4a7ec0, hor: 0xd8e6f0, fog: [170, 700], hemi: [0xf0f6ff, 0x3c4048, 0.6], sun: [0xfff4e0, 2.5], env: 0.3, exp: 0.9, dir: [0.35, 0.6, 0.5], disc: 0.7, cl: 0.35 },
  cave: { top: 0x06070e, hor: 0x141828, fog: [30, 240], hemi: [0x8fa4ff, 0x241a30, 0.62], sun: [0xa8dcff, 1.0], env: 0.22, exp: 1.0, dir: [0.18, 0.95, 0.12], disc: 0, cl: 0, rays: 0, air: 0.12, dust: true },
  still: { top: 0x1b2034, hor: 0x9aa4c4, fog: [90, 560], hemi: [0xc8d4ff, 0x2a2e3c, 0.5], sun: [0xe4e8ff, 1.5], env: 0.24, exp: 0.96, dir: [-0.45, 0.4, 0.5], disc: 0.8, cl: 0.4 },
  inferno: { top: 0x140806, hor: 0x8a3818, fog: [60, 400], hemi: [0xffb488, 0x2a1410, 0.44], sun: [0xff9a5a, 1.15], env: 0.18, exp: 1.04, dir: [0.4, 0.36, -0.55], disc: 0.5, cl: 0.85, ash: true, ember: true },
  stadium: { top: 0x060a16, hor: 0x1c2644, fog: [80, 400], hemi: [0xb4c4e4, 0x26341f, 0.55], sun: [0xf6f4ff, 1.45], env: 0.24, exp: 1.0, dir: [0.3, 0.9, 0.3], disc: 0 },
  wanted: { top: 0x04060f, hor: 0x221a38, fog: [40, 310], hemi: [0x7a7cc0, 0x100c16, 0.3], sun: [0xb4bcff, 0.6], env: 0.12, exp: 1.08, dir: [-0.35, 0.66, 0.45], disc: 0.2 },
  hill: { top: 0x3d6ea8, hor: 0xf0d6a4, fog: [170, 720], hemi: [0xe8eefa, 0x4c4636, 0.6], sun: [0xffe0b0, 2.5], env: 0.3, exp: 0.9, dir: [0.55, 0.42, 0.4], disc: 0.85, cl: 0.35 },
  liberate: { top: 0x34506e, hor: 0xd6b48c, fog: [150, 680], hemi: [0xd4def0, 0x4a4436, 0.56], sun: [0xffd2a0, 2.3], env: 0.28, exp: 0.88, dir: [-0.5, 0.3, 0.52], disc: 0.9, cl: 0.45 },
  beh: { top: 0x4a7ab4, hor: 0xead2a0, fog: [170, 720], hemi: [0xffe8c8, 0x5a4a32, 0.6], sun: [0xffe2b4, 2.5], env: 0.3, exp: 0.9, dir: [0.5, 0.42, -0.4], disc: 1.0, cl: 0.35 },
  tloop: { top: 0x1c2450, hor: 0xd0a8e8, fog: [150, 660], hemi: [0xc8d4ff, 0x3a3050, 0.55], sun: [0xffd8b8, 2.3], env: 0.26, exp: 0.88, dir: [-0.45, 0.34, -0.55], disc: 1.0, cl: 0.25 },
  heatwave: { top: 0x5a8cc8, hor: 0xffe0b0, fog: [160, 720], hemi: [0xfff2dc, 0x6a5038, 0.58], sun: [0xfff0c4, 2.9], env: 0.26, exp: 0.84, dir: [0.5, 0.58, 0.36], disc: 1.2, cl: 0.08 },
  hunted: { top: 0x2a1a34, hor: 0xd8704e, fog: [130, 680], hemi: [0xffc8b0, 0x2a161a, 0.52], sun: [0xff9a70, 2.0], env: 0.24, exp: 0.9, dir: [-0.6, 0.24, 0.42], disc: 0.7, cl: 0.45 },
  aerie: { top: 0x3a74c8, hor: 0xf2dcb4, fog: [170, 820], hemi: [0xfff0dc, 0x40382c, 0.6], sun: [0xffe2b4, 2.4], env: 0.28, exp: 0.92, dir: [0.5, 0.36, -0.5], disc: 0.6, cl: 0.55 },
  void: { top: 0x020108, hor: 0x1e1230, fog: [110, 640], hemi: [0x9c8cf0, 0x120e18, 0.36], sun: [0xc8b8ff, 1.15], env: 0.18, exp: 0.88, dir: [-0.45, 0.42, 0.55], disc: 0, stars: 1, cl: 0.12, earth: [0, -1, 0] },
  ctf: { top: 0x3a68a8, hor: 0xc8dcea, fog: [150, 620], hemi: [0xe8f0ff, 0x3a3a34, 0.6], sun: [0xfff0d8, 2.4], env: 0.28, exp: 0.92, dir: [0.42, 0.55, 0.45], disc: 0.5, cl: 0.45 },
  polar: { top: 0x2c3260, hor: 0xd8b0d8, fog: [130, 560], hemi: [0xe8dcff, 0x2e2a3c, 0.58], sun: [0xffe4f0, 2.2], env: 0.28, exp: 0.94, dir: [0.5, 0.4, -0.5], disc: 0.55, cl: 0.3 },
  fuse: { top: 0x46587a, hor: 0xf0a878, fog: [120, 520], hemi: [0xffe2cc, 0x403830, 0.55], sun: [0xffb878, 2.3], env: 0.26, exp: 0.92, dir: [-0.6, 0.35, 0.45], disc: 0.5, cl: 0.35 },
  paint: { top: 0x3f8ee0, hor: 0xe4ecf2, fog: [150, 650], hemi: [0xf4f8ff, 0x5a6058, 0.62], sun: [0xfff4e0, 2.6], env: 0.3, exp: 0.9, dir: [0.45, 0.75, 0.35], disc: 0.6, cl: 0.25 },
  glad: { top: 0x5f86b8, hor: 0xeccc9c, fog: [140, 640], hemi: [0xfff0d8, 0x6a5038, 0.6], sun: [0xffe0ae, 2.5], env: 0.32, exp: 0.92, dir: [0.55, 0.5, 0.42], disc: 1.1, cl: 0.3 },
  atom: { top: 0x3c4232, hor: 0xb4b48c, fog: [60, 380], hemi: [0xdcdcc0, 0x2a2e22, 0.6], sun: [0xfff0c4, 1.5], env: 0.26, exp: 0.9, dir: [0.35, 0.5, -0.3], disc: 0.8, cl: 0.7 },
  creep: { top: 0x352840, hor: 0xa08896, fog: [60, 400], hemi: [0xd8c6d8, 0x2a2230, 0.6], sun: [0xffd6c0, 1.4], env: 0.26, exp: 0.9, dir: [-0.4, 0.45, 0.35], disc: 0.8, cl: 0.6 },
  tsunami: { top: 0x2e3e4c, hor: 0x9aacb8, fog: [70, 430], hemi: [0xc4d8e4, 0x262e34, 0.6], sun: [0xe4eeff, 1.45], env: 0.27, exp: 0.92, dir: [0.35, 0.55, 0.35], disc: 0.7, cl: 0.75 },
  maze: { top: 0x3e5670, hor: 0xb4c4cc, fog: [70, 420], hemi: [0xc8d8e8, 0x2a2c30, 0.55], sun: [0xfff0dc, 1.45], env: 0.24, exp: 0.98, dir: [-0.45, 0.6, -0.4], disc: 0.8, cl: 0.5 },
  decap: { top: 0x2c2430, hor: 0xc08a5c, fog: [60, 380], hemi: [0xe0b890, 0x22201c, 0.5], sun: [0xffb070, 1.25], env: 0.22, exp: 0.95, dir: [0.62, 0.24, -0.42], disc: 0.85, cl: 0.62 },
  sabot: { top: 0x0e1626, hor: 0x5a6e8c, fog: [55, 360], hemi: [0x9ab0d0, 0x161a22, 0.42], sun: [0xc8d4ff, 0.95], env: 0.18, exp: 1.02, dir: [-0.55, 0.3, 0.5], disc: 0.4 },
  evac: { top: 0x2c2232, hor: 0xd8784a, fog: [70, 430], hemi: [0xdcc8c0, 0x34261e, 0.5], sun: [0xff8a50, 1.55], env: 0.26, exp: 0.95, dir: [0.42, 0.24, -0.6], disc: 1.0 },
  shield: { top: 0x1c2a56, hor: 0xe4945e, fog: [90, 520], hemi: [0xd0d4ec, 0x302c38, 0.46], sun: [0xff9c68, 1.7], env: 0.24, exp: 0.95, dir: [-0.52, 0.2, 0.6], disc: 1.0 },
  chase: { top: 0x2a3658, hor: 0xd08a66, fog: [70, 440], hemi: [0xe8ccc0, 0x34303c, 0.5], sun: [0xffa070, 1.9], env: 0.26, exp: 0.94, dir: [0.6, 0.24, -0.58], disc: 0.9 },
  noon: { top: 0x4c7cb4, hor: 0xeee0c6, fog: [110, 540], hemi: [0xf6ecda, 0x5c4c38, 0.6], sun: [0xfff2dc, 2.5], env: 0.3, exp: 0.84, dir: [0.18, 0.94, 0.28], disc: 0.45 },
  sprint: { top: 0x3e74b8, hor: 0xcadbe6, fog: [90, 480], hemi: [0xe2ecf6, 0x4e4638, 0.6], sun: [0xfff0d6, 2.2], env: 0.3, exp: 0.9, dir: [-0.42, 0.6, -0.45], disc: 0.5 },
  front: { top: 0x6e6a60, hor: 0xd0ae84, fog: [60, 380], hemi: [0xe8dcc8, 0x4a3e30, 0.62], sun: [0xffd0a0, 1.8], env: 0.26, exp: 0.88, dir: [0.55, 0.42, -0.5], disc: 0.4 },
  fort: { top: 0x5c7ea8, hor: 0xdcd4c2, fog: [70, 400], hemi: [0xe0e8f0, 0x4a463c, 0.64], sun: [0xfff0d8, 1.85], env: 0.28, exp: 0.9, dir: [-0.5, 0.55, -0.45], disc: 0.35 },
  wreck: { top: 0x58606c, hor: 0xb8b0a0, fog: [80, 420], hemi: [0xd8dce0, 0x3a3630, 0.62], sun: [0xe8e0d0, 1.6], env: 0.26, exp: 0.9, dir: [0.4, 0.55, -0.5], disc: 0.3 },
  refinery: { top: 0x46548a, hor: 0xe8a070, fog: [100, 480], hemi: [0xffe0c0, 0x40342a, 0.55], sun: [0xffb070, 2.2], env: 0.24, exp: 0.9, dir: [-0.6, 0.35, 0.4], disc: 0.6 },
  fog: { top: 0x3c4848, hor: 0x8c9894, fog: [6, 70], hemi: [0xc0d0cc, 0x2c3634, 0.55], sun: [0xdce4e0, 0.85], env: 0.22, exp: 0.92, dir: [0.3, 0.6, 0.5], disc: 0.1 },
  supply: { top: 0x4a86d0, hor: 0xd8e6f0, fog: [120, 520], hemi: [0xf0f6ff, 0x50604a, 0.6], sun: [0xfff2d8, 2.4], env: 0.26, exp: 0.9, dir: [0.5, 0.7, 0.3], disc: 0.5 },
  rift: { top: 0x140c2a, hor: 0x6a4a9a, fog: [60, 300], hemi: [0xc0a8ff, 0x241a34, 0.5], sun: [0xd0b0ff, 1.25], env: 0.22, exp: 0.95, dir: [0.4, 0.5, -0.6], disc: 0.4, stars: 0.5, earth: [0, -1, 0] },
  highway: { top: 0x3a3c64, hor: 0xe0946a, fog: [70, 360], hemi: [0xffd8c0, 0x3a3038, 0.5], sun: [0xffb078, 1.6], env: 0.24, exp: 0.95, dir: [-0.7, 0.32, 0.45], disc: 0.6 },
  thunder: { top: 0x1a2228, hor: 0x44525a, fog: [40, 260], hemi: [0xa0b8c4, 0x262a2c, 0.5], sun: [0xb8c8d8, 0.85], env: 0.22, exp: 1.0, dir: [0.3, 0.7, 0.35], disc: 0.05, rain: true },
  flare: { top: 0x7c86a8, hor: 0xf2d6aa, fog: [60, 340], hemi: [0xfff0d8, 0x584838, 0.45], sun: [0xfff0cc, 2.4], env: 0.2, exp: 0.82, dir: [0.55, 0.42, -0.72], disc: 0.9 },
  quake: { top: 0x786e64, hor: 0xc8b49a, fog: [50, 300], hemi: [0xe4d6c2, 0x463c34, 0.55], sun: [0xffe0b8, 1.6], env: 0.24, exp: 0.86, dir: [0.45, 0.42, -0.6], disc: 0.45, dust: true },
  scrap: { top: 0x6a6470, hor: 0xc8a888, fog: [50, 320], hemi: [0xe8d0b8, 0x4a3a30, 0.55], sun: [0xffd8a8, 1.5], env: 0.24, exp: 0.86, dir: [-0.5, 0.38, 0.55], disc: 0.4, dust: true },
  salt: { top: 0x5f8fc8, hor: 0xf0e4d0, fog: [80, 440], hemi: [0xfff2e0, 0x9a9286, 0.62], sun: [0xfff0d6, 1.7], env: 0.26, exp: 0.78, dir: [0.15, 0.2, -0.97], disc: 0.9 },
  gale: { top: 0x55626e, hor: 0xc0bfb2, fog: [55, 340], hemi: [0xd8dccc, 0x4a463a, 0.58], sun: [0xfff0d8, 1.45], env: 0.26, exp: 0.9, dir: [-0.45, 0.42, 0.5], disc: 0.3, sand: true },
  icelake: { top: 0x5a7aa2, hor: 0xc4d2de, fog: [60, 360], hemi: [0xd6e8ff, 0x4c5c6c, 0.55], sun: [0xffe2c4, 1.35], env: 0.24, exp: 0.82, dir: [0.55, 0.32, -0.45], disc: 0.3 },
  lockdown: { top: 0x04060b, hor: 0x161c2a, fog: [30, 250], hemi: [0x5a6a8a, 0x0a0c10, 0.26], sun: [0x9ab0d8, 0.45], env: 0.1, exp: 1.1, dir: [-0.3, 0.7, 0.4], disc: 0.25 },
  twister: { top: 0x3e4236, hor: 0xb4a47a, fog: [50, 320], hemi: [0xd8d0b0, 0x3a3424, 0.6], sun: [0xffe6b8, 1.5], env: 0.28, exp: 0.95, dir: [0.5, 0.5, -0.4], disc: 0.35, sand: true },
  grid: { top: 0x0c1424, hor: 0x2e3e58, fog: [45, 330], hemi: [0x9ab4e0, 0x141820, 0.34], sun: [0xb8ccff, 0.8], env: 0.16, exp: 1.04, dir: [0.4, 0.55, -0.5], disc: 0.3 },
  toxic: { top: 0x48562a, hor: 0xc4c27a, fog: [40, 300], hemi: [0xe6eec0, 0x343a20, 0.58], sun: [0xf6eec0, 1.8], env: 0.3, exp: 0.92, dir: [-0.35, 0.6, 0.45], disc: 0.5, spores: true },
  jungle: { top: 0x3c6a58, hor: 0xb8d0a0, fog: [40, 300], hemi: [0xe0f0c8, 0x2c3a20, 0.6], sun: [0xfff0c8, 1.9], env: 0.3, exp: 0.92, dir: [0.35, 0.62, 0.4], disc: 0.6, pollen: true },
  surge: { top: 0x34424e, hor: 0x8a98a2, fog: [55, 400], hemi: [0xc8d8e4, 0x30383c, 0.56], sun: [0xd8e4f0, 1.15], env: 0.3, exp: 0.95, dir: [0.3, 0.6, 0.45], disc: 0.1, rain: true },
  meteor: { top: 0x050414, hor: 0x3c2050, fog: [110, 680], hemi: [0xd0b0ff, 0x2a1a2c, 0.5], sun: [0xffc0a0, 1.7], env: 0.26, exp: 0.98, dir: [-0.45, 0.4, 0.55], disc: 0.4, stars: 0.8, earth: [0, -1, 0] },
  night: { top: 0x060b18, hor: 0x18223a, fog: [45, 340], hemi: [0x6880b8, 0x141419, 0.22], sun: [0xa8bcff, 0.55], env: 0.1, exp: 1.08, dir: [0.3, 0.62, -0.5], disc: 0.45 },
};
const KILL_CR = { mantis: 110, hornet: 30, reaper: 900, snuffer: 240, wrecker: 260, tuner: 220, lensgen: 600, dancer: 220, boarder: 140, metronome: 230, firebug: 200, shatterer: 240, dribbler: 220, designator: 200, mason: 220, jailer: 200, jaillock: 450, icpt: 200, revert: 220, chrono: 650, scorch: 200, furnace: 600, nemesis: 900, swatter: 180, aerogen: 500, gyro: 170, injector: 600, raptor: 160, dyad: 190, scrambler: 200, sprayer: 220, adaptor: 260, bloater: 200, seeder: 220, tumor: 70, bionode: 600, swapper: 190, pump: 600, forklift: 200, fab: 600, pulsar: 230, marshal: 600, dazzler: 200, reviver: 240, weaver: 190, launcher: 260, cruise: 25, courier: 1200, torcher: 170, dish: 600, anchor: 220, engineer: 180, tower: 400, citadel: 1200, shade: 160, hijack: 130, scav: 140, planter: 150, lurker: 160, snatcher: 140, disarmer: 200, leech: 45, herald: 260, leaper: 220, rammer: 240, deflector: 200, mirage: 260, blimp: 420, frost: 180, watch: 250, blinker: 160, hive: 300, swarm: 5, fencer: 110, prism: 220, skimmer: 200, splitter: 60, jet: 220, eel: 200, grappler: 240, train: 2500, burrower: 180, warden: 200, howitzer: 220, dropship: 350, jammer: 180, sapper: 160, crawler: 20, mender: 140, stalker: 260, drone: 40, turret: 60, walker: 120, bulwark: 150, gunship: 220, raider: 300, relay: 450, boss: 1200 };
const UPGRADES = {
  armor: { name: T_('装甲强化'), desc: 'AP +8%' },
  gen: { name: T_('发电机'), desc: T_('EN 上限与回复 +8%') },
  thr: { name: T_('推进器'), desc: T_('推进与急闪速度 +4%') },
  fcs: { name: T_('火控系统'), desc: T_('全武器伤害 +6%') },
};
const UP_COST = [600, 1200, 2000, 3000, 4200];
// passive chips: one slot, a second one for CHIP2_COST
const CHIPS = {
  nano: { name: T_('纳米自修复'), desc: T_('5 秒未受伤后每秒修复 0.6% AP') },
  mag: { name: T_('扩容弹匣'), desc: T_('臂部弹匣 +40% · 换弹 −20%') },
  cool: { name: T_('冷却回路'), desc: T_('肩部武器冷却 −25%') },
  thrust: { name: T_('推进增压'), desc: T_('推进 +10% · EN 回复 +25%') },
  cap: { name: T_('超载电容'), desc: T_('超载充能 +40% · 持续 +3 秒') },
  leech: { name: T_('吸能装甲'), desc: T_('每次击毁回复 2.5% AP') },
};
const CHIP2_COST = 3000;
// challenge modifiers: toggled on the title screen, each raises the payout
const MODS = {
  glass: { name: T_('玻璃机体'), desc: T_('机体 AP ×0.6'), cr: 0.3 },
  elite: { name: T_('精锐敌军'), desc: T_('敌方耐久 ×1.3'), cr: 0.3 },
  nofix: { name: T_('无补给'), desc: T_('敌人不掉修理包 · 波间不修复装甲'), cr: 0.25 },
};
// daily challenge: one seeded mission per local date: arena, lighting, enemy mix, final boss and forced modifiers
const ENV_CN = { day: T_('白天'), dawn: T_('黎明'), dusk: T_('黄昏'), night: T_('夜间'), snow: T_('暴雪'), desert: T_('沙漠'), storm: T_('雷暴'), ash: T_('火山灰') };
function dailyMission() {
  const now = new Date(), ds = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let h = 2166136261; for (const ch of 'iv-daily-' + ds) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = mulberry32(h), pick = (a) => a[Math.floor(rnd() * a.length)];
  const env = pick(Object.keys(ENV_CN));
  const mk = Object.keys(MODS), m1 = pick(mk), forceMods = [m1];
  if (rnd() < 0.5) forceMods.push(pick(mk.filter((k) => k !== m1)));
  const boss = pick(['tyrant', 'phantom', 'colossus']);
  const waves = [3, 6, 9].map((n, i) => ({ title: `WAVE ${i + 1}`, sub: [T_('今日敌情：先遣部队'), T_('敌军增援'), T_('主力部队')][i], spawn: mixWave(n, rnd) }));
  waves.push(boss === 'colossus' ? { title: 'FINAL WAVE', sub: T_('今日头目：巨像 · 先毁武器舱再打核心'), spawn: { colossus: 1, drone: 3 } }
    : { title: 'FINAL WAVE', sub: T_`今日头目：${BOSSES[boss].name.split(' ')[0]}`, spawn: { boss, drone: 3, stalker: rnd() < 0.5 ? 1 : 0 } });
  const mods = forceMods.map((k) => MODS[k].name).join(' / ');
  return { name: T_('每日挑战'), en: 'DAILY ' + ds.slice(5), desc: T_`${ds} · ${ENV_CN[env]} · 强制词条：${mods} · 头目 ${boss === 'colossus' ? T_('巨像') : BOSSES[boss].name.split(' ')[0]} · 每天一套新地图与敌军`,
    seed: 100 + (h % 800), env, reward: 4800, waves, forceMods, boss, bestKey: 'daily@' + ds, date: ds };
}
MISSIONS.daily = dailyMission();
// v78 custom battle: lighting, enemy theme, wave count, density, boss and map seed come from cfg.cust (set in the 自定义战斗 panel)
const CUST = {
  envs: [['day', '白天', 'Day'], ['dawn', '黎明', 'Dawn'], ['dusk', '黄昏', 'Dusk'], ['night', '夜间', 'Night'], ['snow', '暴雪', 'Blizzard'], ['desert', '沙漠', 'Desert'],
    ['storm', '雷暴', 'Storm'], ['ash', '火山灰', 'Ash'], ['fog', '浓雾', 'Fog'], ['jungle', '雨林', 'Jungle'], ['icelake', '冰湖', 'Ice lake'], ['salt', '盐湖', 'Salt flats'],
    ['toxic', '毒雾', 'Toxic'], ['lockdown', '宵禁之夜', 'Curfew'], ['meteor', '流星夜', 'Meteor night'], ['cyber', '数据空间', 'Cyberspace']],
  themes: {
    mix: ['混编', 'Mixed', null],
    ground: ['地面部队', 'Ground', ['walker', 'turret', 'bulwark', 'crawler', 'burrower', 'howitzer', 'rammer', 'leaper', 'torcher', 'raptor', 'gyro', 'prism', 'anchor', 'splitter', 'lurker']],
    air: ['空中编队', 'Air wing', ['drone', 'gunship', 'jet', 'hive', 'blimp', 'swatter', 'mirage', 'dazzler', 'scrambler', 'sapper', 'disarmer', 'dropship']],
    elite: ['精英小队', 'Elites', ['raider', 'lancer', 'stalker', 'blinker', 'adaptor', 'anchor', 'shatterer', 'weaver', 'prism', 'rammer', 'torcher', 'walker']],
    swarm: ['虫群', 'Swarm', ['crawler', 'drone', 'splitter', 'hive', 'leech', 'gyro', 'raptor', 'swatter']],
  },
  waves: [3, 5, 8],
  dens: { light: ['轻', 'Light', 0.7], normal: ['标准', 'Normal', 1], heavy: ['重', 'Heavy', 1.35] },
  bosses: { none: ['无', 'None'], tyrant: ['暴君', 'Tyrant'], phantom: ['幻影', 'Phantom'], colossus: ['巨像', 'Colossus'] },
};
const cuTx = (z, e) => (LANG === 'en' ? e : z);   // tx() is defined further down and cfg.lang is only set from LANG after cfg loads (a first English visit used to get the Chinese card)
function custCfg() {
  const d = { env: 'day', theme: 'mix', waves: 5, dens: 'normal', boss: 'tyrant', seed: 321 };
  const c = cfg.cust && typeof cfg.cust === 'object' ? cfg.cust : (cfg.cust = { ...d });
  for (const k in d) if (c[k] === undefined) c[k] = d[k];
  if (!CUST.envs.some((e) => e[0] === c.env)) c.env = d.env;
  if (!CUST.themes[c.theme]) c.theme = d.theme;
  if (!CUST.waves.includes(c.waves)) c.waves = d.waves;
  if (!CUST.dens[c.dens]) c.dens = d.dens;
  if (!CUST.bosses[c.boss]) c.boss = d.boss;
  c.seed = Math.max(100, Math.min(899, Math.round(+c.seed) || d.seed));
  return c;
}
function customMission() {
  const c = custCfg(), th = CUST.themes[c.theme], only = th[2] ? new Set(th[2]) : null, D = CUST.dens[c.dens][2];
  const rnd = mulberry32(c.seed * 7919 + c.waves * 31 + (only ? th[2].length : 0));
  const waves = [];
  for (let i = 0; i < c.waves; i++) {
    const n = Math.max(1, Math.min(12, Math.round((2 + i * 7 / Math.max(1, c.waves - 1)) * D)));
    waves.push({ title: `WAVE ${i + 1}`, sub: cuTx(`自定义 · ${th[0]} · 第 ${i + 1} / ${c.waves} 波`, `Custom · ${th[1]} · wave ${i + 1} of ${c.waves}`), spawn: mixWave(n, rnd, only) });
  }
  const bn = CUST.bosses[c.boss];
  if (c.boss === 'colossus') waves.push({ title: 'FINAL WAVE', sub: cuTx('头目：巨像 · 先毁武器舱再打核心', 'Boss: Colossus · break the weapon pods before the core'), spawn: { colossus: 1, drone: 2 } });
  else if (c.boss !== 'none') waves.push({ title: 'FINAL WAVE', sub: cuTx(`头目：${bn[0]}`, `Boss: ${bn[1]}`), spawn: { boss: c.boss, drone: 2 } });
  else waves[waves.length - 1].title = 'FINAL WAVE';
  const env = CUST.envs.find((e) => e[0] === c.env);
  const reward = Math.round((1500 + c.waves * 500 * D + (c.boss !== 'none' ? 1200 : 0)) / 100) * 100;
  return { name: cuTx('自定义战斗', 'Custom Battle'), en: 'CUSTOM BATTLE', custom: true, seed: c.seed, env: c.env, reward, waves, bestKey: `custom@${c.env}.${c.theme}.${c.waves}.${c.dens}.${c.boss}.${c.seed}`,   // best time per set-up
    desc: cuTx(`${env[1]} · ${th[0]} · ${c.waves} 波 · 强度${CUST.dens[c.dens][0]} · ${c.boss === 'none' ? '无头目' : '头目「' + bn[0] + '」'} · 地图 #${c.seed}`,
      `${env[2]} · ${th[1]} · ${c.waves} waves · ${CUST.dens[c.dens][1]} density · ${c.boss === 'none' ? 'no boss' : 'boss: ' + bn[1]} · map #${c.seed}`) };
}
const forcedMod = (k) => !!(MISSIONS[cfg.mission] && (MISSIONS[cfg.mission].forceMods || []).includes(k)) || (typeof wkOp === 'function' && !!wkOp() && wkOp().mods.includes(k));
const modOn = (k) => !!(cfg.mods && cfg.mods[k]) || forcedMod(k);
const modMul = () => 1 + Object.keys(MODS).reduce((a, k) => a + (modOn(k) ? MODS[k].cr : 0), 0);
const SAVE_KEY = 'ironvanguard.save.v1';
const save = { cr: 0, up: { armor: 0, gen: 0, thr: 0, fcs: 0 }, best: {}, bestWave: 0, earned: 0, wing: false, medals: {}, tally: {} };
const WING_COST = 2500, WING_CR = 0.85;
try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (o) { Object.assign(save, o); save.up = { armor: 0, gen: 0, thr: 0, fcs: 0, ...(o.up || {}) }; } } catch (e) { /* storage unavailable */ }
// 制空 (10 jets) used to share the id 'ace' with 王牌驾驶员, so earning either marked both. It is 'jetace' now;
// a save that already counts 10 jets keeps it (no second payout).
if (save.medals && save.medals.ace && ((save.tally || {}).jet || 0) >= 10 && !save.medals.jetace) save.medals.jetace = save.medals.ace;
const partOwned = (slot, id) => id === 'std' || !!(save.parts && save.parts[slot + '.' + id]);
const patOwned = (k) => k === 'none' || !!(save.pats && save.pats[k]);
const myPattern = () => (PATTERNS[cfg.pattern] && patOwned(cfg.pattern) ? cfg.pattern : 'none');
const frameOwned = (k) => !!FRAMES[k] && (!FRAMES[k].cost || !!(save.frames && save.frames[k]));
const myFrame = () => (frameOwned(cfg.frame) ? cfg.frame : 'std');
const myParts = () => { const r = {}; for (const s of PART_SLOTS) { const id = (cfg.parts || {})[s]; if (id && PARTS[s][id] && partOwned(s, id)) r[s] = id; } return r; };
const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } };
const playerMods = () => { const u = save.up, th = chipOn('thrust'); return { hp: 1 + 0.08 * u.armor, en: 1 + 0.08 * u.gen, regen: (1 + 0.08 * u.gen) * (th ? 1.25 : 1), boost: (1 + 0.04 * u.thr) * (th ? 1.1 : 1), speed: 1 + 0.02 * u.thr }; };
const chipSlots = () => (save.chip2 ? 2 : 1);
const chipOn = (k) => Array.isArray(cfg.chips) && cfg.chips.slice(0, chipSlots()).includes(k);
const scaleDmg = (v, k) => (Array.isArray(v) ? v.map((x) => x * k) : v * k);   // the rail gun's dmg is [min, max]
function playerWeapon(key) {   // weapon state with chip modifiers applied to a private copy of the weapon data
  const ws = weaponState(key), d = { ...ws.d };
  if (chipOn('mag') && d.slot === 'arm' && d.mag) { d.mag = Math.round(d.mag * 1.4); d.reload *= 0.8; }
  const PSm = partStats(myParts());
  if (d.slot === 'arm' && d.reload) d.reload *= PSm.reload;   // brace / brawler arms
  if (d.slot === 'arm' && d.spread) d.spread *= PSm.spread;   // stabiliser / rapid arms
  if (d.slot === 'arm' && d.rate) d.rate *= PSm.rate;   // rapid / coil arms
  if (d.slot === 'arm' && d.dmg && d.type !== 'blade' && d.type !== 'pile') d.dmg = scaleDmg(d.dmg, PSm.adm);   // coil arms
  if (d.slot === 'shoulder' && d.cd && FRAMES[myFrame()] && FRAMES[myFrame()].cmd) d.cd *= 0.9;   // commander frame
  if (d.slot === 'arm' && d.type === 'bullet' && d.speed) d.speed *= PSm.pspd;
  if (d.slot === 'shoulder' && d.cd) d.cd *= PSm.scd;   // pod arms
  if ((d.type === 'blade' || d.type === 'pile') && d.dmg) d.dmg = scaleDmg(d.dmg, PSm.melee);   // brawler arms
  if (chipOn('cool') && d.slot === 'shoulder' && d.cd) d.cd *= 0.75;
  ws.d = d; ws.ammo = d.mag || 0; return ws;
}
const freshPW = () => ({ R: playerWeapon(cfg.R), L: playerWeapon(cfg.L), S: playerWeapon(cfg.S) });
const dmgMul = () => (1 + 0.06 * save.up.fcs) * (G.rl ? G.rl.dmg : 1);   // endless draft cards stack on top

// ------------------------------------------------------------------ config (per-viewer convenience only)
const CFG_KEY = 'ironvanguard.cfg.v1';
const cfg = { palette: 'vanguard', frame: 'std', R: 'rifle', L: 'gatling', S: 'missile', diff: 'normal', mission: 'drill', sens: 1, vol: 0.7, mus: 0.6, invY: false, wing: true, shake: 1, cvd: false, unlockAll: false, lang: 'zh', keys: {} };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(CFG_KEY) || '{}')); } catch (e) { /* storage unavailable */ }
MISSIONS.custom = customMission();
const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(G.xpStash ? { ...cfg, ...G.xpStash } : G.rangeBack ? { ...cfg, mission: G.rangeBack } : cfg)); } catch (e) { /* ignore */ } };
// migrate the v1 per-difficulty best times (proving ground only)
try { const old = JSON.parse(localStorage.getItem('ironvanguard.best') || '{}'); for (const k in old) if (!save.best['drill.' + k]) save.best['drill.' + k] = old[k]; } catch (e) { /* ignore */ }
if (!MISSIONS[cfg.mission]) cfg.mission = 'drill';
if (!cfg.mods || typeof cfg.mods !== 'object') cfg.mods = {};
if (!Array.isArray(cfg.chips)) cfg.chips = [];
if (!cfg.parts || typeof cfg.parts !== 'object') cfg.parts = {};
if (!cfg.keys || typeof cfg.keys !== 'object') cfg.keys = {};
cfg.lang = LANG;   // i18n.js decides at load (saved choice, ?lang=, or the browser language)
const EN = () => cfg.lang === 'en';
const tx = (zh, en) => (EN() ? en : zh);
// ---- key bindings (keyboard only; mouse buttons stay on the arms)
const KB_DEF = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', boost: 'ShiftLeft', sh: 'KeyE', reload: 'KeyR', od: 'KeyV', pol: 'KeyX' };
const KB_NAME = { fwd: [T_('前进'), 'Forward'], back: [T_('后退'), 'Back'], left: [T_('左移'), 'Strafe left'], right: [T_('右移'), 'Strafe right'], jump: [T_('跳跃 / 悬浮'), 'Jump / hover'], boost: [T_('推进 / 急闪'), 'Boost / dash'], sh: [T_('肩部武器'), 'Shoulder weapon'], reload: [T_('换弹'), 'Reload'], od: [T_('超载'), 'Overdrive'], pol: [T_('切换极性'), 'Switch polarity'] };
const kb = (a) => cfg.keys[a] || KB_DEF[a];
const SHIFTS = ['ShiftLeft', 'ShiftRight'];
const keyIs = (a, code) => { const c = kb(a); return code === c || (SHIFTS.includes(c) && SHIFTS.includes(code)); };
const keyLabel = (c) => ({ Space: 'SPACE', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CTRL', ControlRight: 'R-CTRL', AltLeft: 'ALT', AltRight: 'R-ALT', Tab: 'TAB', CapsLock: 'CAPS', Enter: 'ENTER', Backspace: 'BKSP', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' }[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM '));
const kl = (a) => keyLabel(kb(a));
function setBind(a, code) {   // swap with whatever action had this key
  const old = kb(a);
  for (const o of Object.keys(KB_DEF)) if (o !== a && keyIs(o, code)) cfg.keys[o] = old;
  cfg.keys[a] = code;
  for (const o of Object.keys(KB_DEF)) if (cfg.keys[o] === KB_DEF[o]) delete cfg.keys[o];
  saveCfg();
}

// ------------------------------------------------------------------ renderer / scene
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, navigator.maxTouchPoints > 0 ? 1.15 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;   // r184 deprecated PCFSoft and used PCF anyway; asking for it directly drops the console warning
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
const scene = new THREE.Scene();
const HORIZON = new THREE.Color(0xc4cfd8);
scene.fog = new THREE.Fog(HORIZON, 90, 560);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;
if (window.__MA_ENV) window.__MA_ENV(renderer, scene, () => pmrem.fromScene(new RoomEnvironment(), 0.04).texture);   // WeChat build: test it on this GPU (wechat/src/env.js)
// sky dome
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x6f98bf) }, hor: { value: HORIZON }, sun: { value: new V3(0.45, 0.55, 0.7).normalize() }, disc: { value: 1 }, stars: { value: 0 }, earth: { value: new V3(-0.45, 0.32, -0.83).normalize() },
    sunC: { value: new THREE.Color(1, 0.92, 0.8) }, cover: { value: 0.4 }, cT: { value: 0 }, cLit: { value: new THREE.Color(1, 1, 1) }, cDark: { value: new THREE.Color(0.4, 0.45, 0.5) } },
  vertexShader: 'varying vec3 vDi; void main(){ vDi = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
  // vDi is renormalised per pixel: the linearly interpolated direction made the sharp sun disc a cross along the sphere's triangle edges
  // clouds: one fbm layer projected onto a flat ceiling, lit by sampling the density a step toward the sun (thin edges facing the
  // sun glow, thick cores go dark underneath); they hide the sun disc so light shafts come out of the gaps
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sun; uniform float disc; uniform float stars; uniform vec3 earth; varying vec3 vDi; vec3 vD;
    uniform vec3 sunC; uniform float cover; uniform float cT; uniform vec3 cLit; uniform vec3 cDark;
    float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p, float hi){ float v = 0.0, a = 0.5; mat2 R = mat2(1.6, 1.2, -1.2, 1.6);
      for (int i = 0; i < 5; i++) { v += a * vn(p) * (i > 2 ? hi : 1.0); p = R * p; a *= 0.5; } return v; }
    void main(){ vD = normalize(vDi); float h = clamp(vD.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.55));
      float s = max(dot(vD, sun), 0.0);
      c += sunC * (pow(s, 8.0) * 0.15 + pow(s, 3.0) * 0.1 * (1.0 - h) * (1.0 - h)) * disc;
      float sd = pow(s, 600.0) * 4.0, ca = 0.0;
      if (cover > 0.001 && vD.y > 0.0) {
        float t = 1.0 / (vD.y + 0.06), hi = smoothstep(0.03, 0.22, vD.y);
        vec2 p = vD.xz * t * 2.1 + vec2(0.9, 0.35) * cT;
        p += 0.75 * vec2(vn(p * 0.4 + 3.1), vn(p * 0.4 + 9.7));
        float d = fbm(p, hi), th = mix(0.74, 0.3, cover);
        float a = smoothstep(th, th + 0.12, d);
        if (a > 0.001) {
          float d2 = fbm(p + normalize(sun.xz + 1e-4) * 0.2, hi);
          float core = smoothstep(th + 0.02, th + 0.24, d);   // thick middles go dark underneath, thin edges stay bright
          float lit = clamp(0.5 + (d - d2) * 8.0, 0.0, 1.0) * (1.0 - 0.62 * core);
          vec3 cc = mix(cDark, cLit, lit) + sunC * pow(s, 5.0) * (1.0 - core * 0.85) * 1.6 * disc;
          cc = mix(cc, hor, smoothstep(0.3, 0.0, vD.y) * 0.65);
          ca = a * smoothstep(0.0, 0.07, vD.y) * 0.97;
          c = mix(c, cc, ca); sd *= 1.0 - ca;
        }
      }
      c += sunC * sd;
      if (stars > 0.01) {
        vec3 q = floor(vD * 220.0); float st = hs(q); c += vec3(0.85, 0.9, 1.0) * step(0.9965, st) * (0.4 + 2.2 * fract(st * 97.0)) * smoothstep(0.0, 0.12, vD.y) * min(stars, 1.0) * (1.0 - ca);
        float e = dot(vD, earth);
        if (e > 0.9975) {   // earth: blue disc with cloud bands, lit from the sun side
          vec3 n = normalize(vD - earth * e); float r = sqrt(max(0.0, 1.0 - e * e)) / 0.0707;
          vec3 l = normalize(sun - earth * dot(sun, earth)); float lit = smoothstep(-0.35, 0.45, dot(n, l) * r);
          float cl = smoothstep(0.55, 0.8, hs(floor(vD * 900.0)) * 0.5 + 0.5 * sin(vD.y * 700.0 + vD.x * 300.0));
          vec3 ec = mix(vec3(0.08, 0.22, 0.5), vec3(0.15, 0.4, 0.25), step(0.7, hs(floor(vD * 500.0))));
          c = mix(ec, vec3(0.92), cl * 0.75) * (0.04 + 1.3 * lit) + vec3(0.3, 0.5, 1.0) * smoothstep(0.7, 1.0, r) * 0.5 * lit;
        } else c += vec3(0.25, 0.45, 1.0) * smoothstep(0.9965, 0.9975, e) * 0.35;
      }
      if (vD.y < 0.0) c = hor; gl_FragColor = vec4(c, 1.0); }`,
}));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
const hemi = new THREE.HemisphereLight(0xdfe9f2, 0x6a6660, 0.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1de, 2.2);
const GFX_HI = !window.__MA_KIT_LOAD && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);   // desktop: 4K shadows + SSAO
sun.castShadow = true; sun.shadow.mapSize.setScalar(GFX_HI ? 4096 : 2048);   // WeChat quality tiers override this
const SC = sun.shadow.camera; SC.left = -70; SC.right = 70; SC.top = 70; SC.bottom = -70; SC.near = 10; SC.far = 400; SC.updateProjectionMatrix();
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
const envBase = { exp: 1, sun: 1, top: new THREE.Color() }, FLARE_TOP = new THREE.Color(0xfff0d0);
const SUN_DIR = new V3(0.45, 0.55, 0.7).normalize(); G.sunDir = SUN_DIR; const _shX = new V3(), _shY = new V3(), _shP = new V3(), _shUp = new V3(0, 1, 0); const _glv = new V3(), _glp = new V3();
// cloud cover per lighting preset (0 = clear sky); anything not listed gets 0.4
const CLOUD = { day: 0.42, dusk: 0.52, snow: 0.85, desert: 0.28, ash: 0.7, storm: 0.95, dawn: 0.48, haze: 0.55, forge: 0.6, ion: 0.5, cyber: 0, autumn: 0.48, lunar: 0,
  overcast: 0.95, eclipse: 0.3, abyss: 0, cave: 0, club: 0, sky1: 0.35, sky2: 0.32, sky3: 0.08, sky4: 0, dune: 0.4, evac: 0.52, shield: 0.46, chase: 0.5, noon: 0.3, sprint: 0.42,
  front: 0.55, fort: 0.5, wreck: 0.7, refinery: 0.46, fog: 0.9, supply: 0.4, rift: 0.2, highway: 0.46, thunder: 0.95, flare: 0.25, quake: 0.6, scrap: 0.6,
  salt: 0.22, gale: 0.66, icelake: 0.6, lockdown: 0.4, twister: 0.85, grid: 0.4, toxic: 0.6, jungle: 0.55, surge: 0.9, meteor: 0.15, night: 0.35, stadium: 0.15 };
const clOf = (E) => E.cl ?? CLOUD[Object.keys(ENVS).find((k) => ENVS[k] === E)] ?? 0.4;
const lumOf = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
function applyEnv(key) {
  if (typeof key === 'string') setFoot(key);
  const E = typeof key === 'object' ? key : ENVS[key] || ENVS.day, U = sky.material.uniforms;
  U.top.value.set(E.top); HORIZON.set(E.hor); scene.fog.color.copy(HORIZON); scene.fog.near = E.fog[0]; scene.fog.far = E.fog[1];
  SUN_DIR.set(...E.dir).normalize(); U.sun.value.copy(SUN_DIR); U.disc.value = E.disc;
  hemi.color.set(E.hemi[0]); hemi.groundColor.set(E.hemi[1]); hemi.intensity = E.hemi[2];
  sun.color.set(E.sun[0]); sun.intensity = E.sun[1];
  U.stars.value = +E.stars || 0; if (E.earth) U.earth.value.set(...E.earth).normalize();
  scene.environmentIntensity = E.env; renderer.toneMappingExposure = E.exp; envBase.exp = E.exp; envBase.sun = E.sun[1]; envBase.top.set(E.top);
  snowFx.visible = !!(E.snow || E.ash || E.leaves || E.dust || E.bubbles || E.sand || E.pollen || E.spores); rainFx.visible = fx.rain = !!E.rain;
  snowFx.material.color.set(E.spores ? 0xc8e060 : E.pollen ? 0xe8f0a0 : E.sand ? 0xd8b080 : E.bubbles ? 0x8fdcec : E.dust ? 0xa890d8 : E.leaves ? 0xd0782a : E.ember ? 0xff8a40 : E.ash ? 0x6a605a : 0xffffff); snowFx.userData.k = E.spores ? -0.12 : E.pollen ? -0.06 : E.sand ? 0.18 : E.bubbles ? -0.45 : E.dust ? -0.15 : E.leaves ? 0.22 : E.ash ? 0.35 : 1;
  storm.on = !!(E.rain || E.bolts); storm.hemi = E.hemi[2]; storm.top.set(E.top); storm.k = 0; storm.t = 4 + Math.random() * 6;
  if (typeof key === 'string') { atmo.envKey = key; wearWeather(key, E); }
  applyAtmo(E);
}
// rain soaks, snow settles and dust coats every kit model (mechs, enemies, props): kit.js WEAR_WX
const DUSTY = { dune: 0.85, desert: 0.7, haze: 0.45, salt: 0.35, quake: 0.55, chase: 0.3, noon: 0.3, sprint: 0.25, twister: 0.45, wreck: 0.35, scrap: 0.3, heatwave: 0.35, front: 0.3, flare: 0.25 };
const WET = { antares: 0.6, surge: 0.75, tsunami: 0.75, abyss: 0.55, fog: 0.35, toxic: 0.2, jungle: 0.25 };
function wearWeather(key, E) {
  WEAR_WX.value.x = E.rain ? 0.85 : WET[key] || 0;
  WEAR_WX.value.y = E.snow ? 0.9 : key === 'icelake' ? 0.45 : 0;
  WEAR_WX.value.z = DUSTY[key] || 0;
  WEAR_WXC.value.set(E.hor).lerp(_wxDust, 0.55);
}
const _wxDust = new THREE.Color(0xb89a70);
// clouds, light shafts / aerial perspective / grade and the distant ridge follow the preset's sky and sun colours
function applyAtmo(E) {
  const U = sky.material.uniforms, hl = lumOf(HORIZON);
  U.cover.value = clOf(E); U.sunC.value.copy(sun.color);
  U.cLit.value.copy(sun.color).multiplyScalar(THREE.MathUtils.clamp(hl * 1.5 + 0.2, 0.18, 1.25)).lerp(HORIZON, 0.2);
  U.cDark.value.copy(U.top.value).lerp(HORIZON, 0.45).multiplyScalar(0.52);
  atmo.setEnv(E, sun.color, U.top.value, HORIZON);
  const R = ridge.userData.U; R.hor.value.copy(HORIZON); R.top.value.copy(U.top.value); R.sunC.value.copy(sun.color); R.sunDir.value.copy(SUN_DIR);
  R.vis.value = THREE.MathUtils.clamp((E.fog[1] - 180) / 380, 0, 0.92); R.lit.value = THREE.MathUtils.clamp(hl * 1.6 + 0.15, 0.1, 1.2);
}
let arenaKey = '';
// Free the GPU buffers under a group that has left the scene. Every sortie builds a new arena (and so does picking a
// mission on the title page): without this each one stayed in memory and a long session grew by gigabytes.
// Kit geometries are shared by every clone, so they are kept (boot fills kitGeo).
// A geometry or canvas texture that something else still uses is simply uploaded again by three.js on its next draw.
const kitGeo = new WeakSet(), gone = new Set();
function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry && !kitGeo.has(o.geometry)) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    const m = o.material;
    if (m) for (const q of Array.isArray(m) ? m : [m]) if (q.map && q.map.isCanvasTexture) q.map.dispose();   // name tags, labels
  });
}
function sweepGone() {
  for (const o of gone) if (!o.parent) disposeTree(o);
  gone.clear();
}
function gorgeModelsKeep() { for (const k in KIT) if (k.startsWith('G_')) KIT[k].traverse((o) => { if (o.geometry) kitGeo.add(o.geometry); }); }   // shared by every canyon
function ensureArena() {
  const M = MISSIONS[cfg.mission], key = M.seed + M.env;
  if (key === arenaKey && arenaGroup) return;
  if (arenaGroup) { scene.remove(arenaGroup); disposeTree(arenaGroup); }
  gorgeLimits(!!M.gorge); if (M.gorge) gorgeModelsKeep();
  PLAT.R = M.platform || 0; asc = null; tide = null; WATER.on = false; WATER.y = -50; ridge.visible = !PLAT.R || !!M.glad;
  arenaGroup = buildArena(scene, M.seed, M.env, M.path || M.track || (M.highway || M.lane ? Object.assign([[-ARENA - 40, 0], [ARENA + 40, 0]], { wide: M.lane ? 22 : 28 }) : null), M.zones ? (M.evac ? [...M.zones, M.evac] : M.zones) : M.cranes ? M.cranes.map((c) => [c[0], c[1]]) : M.sites || null); arenaKey = key;
  applyEnv(M.env);
  fx.setPuddles(ENVS[M.env] && ENVS[M.env].rain && !PLAT.R && !M.gorge ? makePuddles(M.seed) : null);
  if (M.platform && !M.glad && !M.collapse) buildAscent(arenaGroup);   // the coliseum only borrows the round boundary, not the elevator
  if (M.tide) buildTide(arenaGroup, M);
}

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 2000);
// falling snow: a box of flakes that follows the camera and wraps around it
const SNOW_N = 3200, SNOW_BOX = 70;
const snowFx = (() => {
  const g = new THREE.BufferGeometry(), a = new Float32Array(SNOW_N * 3);
  for (let i = 0; i < SNOW_N * 3; i++) a[i] = (Math.random() - 0.5) * SNOW_BOX;
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, map: TEX.softTex, alphaTest: 0.02, transparent: true, opacity: 0.9, depthWrite: false });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  pts.userData.ph = new Float32Array(SNOW_N).map(() => Math.random() * 6.28);
  return pts;
})();
// rain: line streaks in a box that follows the camera; lightning flashes the hemisphere light and sky
const RAIN_N = 2400, RAIN_BOX = 60;
const rainFx = (() => {
  const g = new THREE.BufferGeometry(), a = new Float32Array(RAIN_N * 6);
  for (let i = 0; i < RAIN_N; i++) { const x = (Math.random() - 0.5) * RAIN_BOX, y = (Math.random() - 0.5) * RAIN_BOX, z = (Math.random() - 0.5) * RAIN_BOX; a.set([x, y, z, x, y, z], i * 6); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa8bcd0, transparent: true, opacity: 0.32, depthWrite: false }));
  l.frustumCulled = false; l.visible = false; scene.add(l);
  return l;
})();
// storm surge: a wide water plane with a tiling procedural normal map; the tide rises each wave
let tide = null, waterTex = null;
function makeWaterNormals() {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), im = g.createImageData(N, N), h = new Float32Array(N * N);
  const waves = []; for (let k = 0; k < 14; k++) waves.push([1 + Math.floor(Math.random() * 6), Math.floor(Math.random() * 7) - 3, Math.random() * 6.28, 1 / (1 + k * 0.4)]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [a, b, ph, w] of waves) v += Math.sin((a * x + b * y) / N * 6.2832 * 2 + ph) * w; h[y * N + x] = v; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const nx = -dx * 0.6, ny = -dy * 0.6, L = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    im.data[i] = (nx / L * 0.5 + 0.5) * 255; im.data[i + 1] = (ny / L * 0.5 + 0.5) * 255; im.data[i + 2] = (1 / L * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); return t;
}
function buildTide(group, M) {
  waterTex = waterTex || makeWaterNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x183e4a, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.9, normalMap: waterTex, normalScale: new THREE.Vector2(0.55, 0.55), depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), mat); m.renderOrder = 2; group.add(m);
  tide = { m, y: M.tide[0], yT: M.tide[0], splT: 0 };
  WATER.on = true; WATER.y = tide.y; m.position.y = tide.y;
}
function tideLogic(dt) {
  if (!tide) return;
  const dy = tide.yT - tide.y; tide.y += Math.sign(dy) * Math.min(Math.abs(dy), 0.12 * dt);
  WATER.y = tide.y; tide.m.position.y = tide.y;
  waterTex.offset.x += dt * 0.012; waterTex.offset.y += dt * 0.007;
  const p = G.player; if (!p || state !== 'play') return;
  tide.splT -= dt;
  if (p.wade > 0.05 && Math.hypot(p.vel.x, p.vel.z) > 3 && tide.splT <= 0) {
    tide.splT = 0.05;
    for (let k = 0; k < 2; k++) fx.emit('add', { x: p.pos.x + (Math.random() - 0.5) * 3, y: tide.y + 0.2, z: p.pos.z + (Math.random() - 0.5) * 3, vy: 3 + Math.random() * 2, life: 0.45, s0: 1, s1: 2.2, c0: 0xd0eaf2 });
  }
  if (p.wade > 0.3 && !G.wadeSaid) { G.wadeSaid = true; showHint(T_('涨潮 · 在水里移动变慢 · 用推进或钩爪 / 跳跃爬上屋顶占据高处'), 4); }
}
const storm = { on: false, k: 0, t: 6, hemi: 0.4, top: new THREE.Color(), flashTop: new THREE.Color(0xb8c8e8) };
function updateRain(dt) {
  if (!storm.on) return;
  const a = rainFx.geometry.attributes.position.array, c = camera.position, H = RAIN_BOX / 2, vx = 3, vy = -34, L = 0.045, gy = WATER.on ? WATER.y : 0;
  if (rainFx.visible) for (let i = 0; i < RAIN_N; i++) {
    const j = i * 6;
    let x = a[j] + vx * dt, y = a[j + 1] + vy * dt, z = a[j + 2];
    if (y - c.y < -H) y += RAIN_BOX; if (x - c.x > H) x -= RAIN_BOX; else if (x - c.x < -H) x += RAIN_BOX; if (z - c.z > H) z -= RAIN_BOX; else if (z - c.z < -H) z += RAIN_BOX;
    if (y - c.y > H) y -= RAIN_BOX;
    if (a[j + 1] > gy && y <= gy && Math.random() < 0.45) {   // splash where the drop crosses the floor / water, near the camera
      const dx = x - c.x, dz = z - c.z;
      if (dx * dx + dz * dz < 1400) {
        fx.emit('add', { x, y: gy + 0.04, z, life: 0.17, s0: 0.12, s1: 0.95, c0: 0xc8d8ea, a0: 0.38 });
        if (Math.random() < 0.35) fx.emit('add', { x, y: gy + 0.1, z, vx: (Math.random() - 0.5) * 1.6, vy: 1.8 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.6, grav: 18, life: 0.28, s0: 0.11, s1: 0.06, c0: 0xd8e6f4, a0: 0.5 });
      }
    }
    a[j] = x; a[j + 1] = y; a[j + 2] = z; a[j + 3] = x - vx * L; a[j + 4] = y - vy * L; a[j + 5] = z;
  }
  if (rainFx.visible) rainFx.geometry.attributes.position.needsUpdate = true;
  // lightning
  storm.t -= dt;
  if (storm.t <= 0) {
    storm.t = 7 + Math.random() * 9; storm.k = 1; storm.second = Math.random() < 0.6 ? 0.18 : 0;
    const d = 120 + Math.random() * 260; G.queue.push({ label: 'thunder', t: d / 340, fn: () => sfx('thunder', d * 0.25) });
  }
  if (storm.second > 0) { storm.second -= dt; if (storm.second <= 0) storm.k = 0.8; }
  storm.k = Math.max(0, storm.k - dt * 4.5);
  hemi.intensity = storm.hemi + storm.k * 2.6;
  sky.material.uniforms.top.value.copy(storm.top).lerp(storm.flashTop, storm.k * 0.8);
}
function updateSnow(dt) {
  if (!snowFx.visible) return;
  const a = snowFx.geometry.attributes.position.array, ph = snowFx.userData.ph, c = camera.position, H = SNOW_BOX / 2, t = G.time;
  const cc = [c.x, c.y, c.z];
  for (let i = 0; i < SNOW_N; i++) {
    const j = i * 3;
    a[j] += (Math.sin(t * 0.9 + ph[i]) * 0.6 + 2.2) * dt; a[j + 1] -= (2.6 + (ph[i] % 1.3)) * dt * (snowFx.userData.k || 1); a[j + 2] += Math.cos(t * 0.7 + ph[i]) * 0.5 * dt;
    for (let k = 0; k < 3; k++) { const d = a[j + k] - cc[k]; if (d > H) a[j + k] -= SNOW_BOX; else if (d < -H) a[j + k] += SNOW_BOX; }
  }
  snowFx.geometry.attributes.position.needsUpdate = true;
}
// the composer's buffers carry a depth texture so the atmosphere pass can tell sky from geometry and measure distance
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(innerWidth, innerHeight) }));
composer.addPass(new RenderPass(scene, camera));
const atmo = new AtmospherePass(innerWidth, innerHeight); composer.addPass(atmo); G.atmo = atmo;
atmo.aoOn = GFX_HI; atmo.ssrOn = GFX_HI; atmo.mbOn = [0, 0.45, 0.9][cfg.mblur ?? 1] ?? 0.45;   // round 7: puddle / wet-street reflections (desktop), camera motion blur   // SSAO is a desktop extra (a WeChat quality tier may turn it on)
const ridge = makeRidge(7); scene.add(ridge); G.ridge = ridge;
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.45, 2.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const impact = new ImpactPass(atmo); composer.insertPass(impact.grabPass, 1); composer.addPass(impact); impact.mode = cfg.impact ?? 2; G.impactPass = impact;
impact.camera = camera;
impact.roots = () => {   // the units that become ink silhouettes on an impact frame
  const R = [], add = (o) => { if (o && o.visible && o.parent) R.push(o); };
  if (G.player) add(G.player.root);
  for (const e of G.enemies) if (e.alive || e.dying) add(e.obj || (e.mech && e.mech.root));
  for (const f of G.friends) add(f.obj || (f.mech && f.mech.root) || f.root);
  return R;
};   // anime impact frame, idle = disabled
// heavy hit: a few frames of ink (post.js ImpactPass) plus an optional hitstop. s: 0.7 heavy kill ... 1.5 boss
const _ip = new V3();
G.impact = (pos, dir, s = 1, stop = 0) => {
  if (state !== 'play' || !pos) return false;
  const fy = Math.max(groundAt(pos.x, pos.z, pos.y), WATER.on ? WATER.y : 0) + 0.4;
  if (!dir) { const a = Math.random() * 6.28; dir = _ip.set(Math.cos(a), 0.3, Math.sin(a)); }
  const ok = impact.trigger(camera, pos, dir, s, fy);
  if (ok && stop > 0) G.hitStop = Math.max(G.hitStop || 0, stop);
  return ok;
};
function resize() {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

G.scene = scene; G.camera = camera; G.renderer = renderer; G.composer = composer; G.bloom = bloom;
// Whatever a run takes off the scene (dead enemies, mission props, one-off effect meshes) is remembered here, and
// clearWorld() frees the GPU buffers of what is still detached. Mission code only has to scene.remove() its objects.
{ const rm = scene.remove.bind(scene); scene.remove = (...a) => { for (const o of a) if (o && o.isObject3D) gone.add(o); return rm(...a); }; }
const fx = new FX(scene); G.fx = fx; fx.lightRefs = { sun, hemi, dir: SUN_DIR }; if (!GFX_HI) fx.setQuality(Math.min(fx.q, 0.75));   // phones: thinner long-lived particles

// footprints: [strength, r, g, b] - strong in snow / sand / dust, faint scuffs on hard ground; rgb is the print colour
const FOOT = { snow: [1, 0.36, 0.44, 0.6], icelake: [0.55, 0.5, 0.6, 0.75], dune: [1, 0.6, 0.47, 0.34], desert: [0.9, 0.6, 0.48, 0.36], salt: [0.75, 0.62, 0.55, 0.5],
  glad: [0.85, 0.6, 0.48, 0.36], lunar: [1, 0.45, 0.45, 0.47], meteor: [0.6, 0.5, 0.46, 0.5], abyss: [0.8, 0.5, 0.55, 0.55], cave: [0.45, 0.42, 0.4, 0.46], ash: [0.8, 0.45, 0.43, 0.42],
  jungle: [0.7, 0.45, 0.42, 0.32], toxic: [0.55, 0.5, 0.5, 0.36], creep: [0.5, 0.48, 0.36, 0.44], twister: [0.6, 0.55, 0.5, 0.4], gale: [0.5, 0.52, 0.5, 0.44],
  autumn: [0.55, 0.52, 0.42, 0.34], forge: [0.55, 0.42, 0.36, 0.34], sky1: [0, 1, 1, 1], sky2: [0, 1, 1, 1], sky3: [0, 1, 1, 1], sky4: [0, 1, 1, 1], cyber: [0, 1, 1, 1], club: [0, 1, 1, 1] };
const _fp1 = new THREE.Vector3(), _fp2 = new THREE.Vector3();
function setFoot(key) { const f = FOOT[key] || [0.3, 0.3, 0.29, 0.28]; G.footK = f[0]; G.footTint = new THREE.Color(f[1], f[2], f[3]); }
// rain maps get puddles on open flat ground (fx.setPuddles): footsteps splash in them
function makePuddles(seed) {
  const R = mulberry32((seed | 0) * 7919 + 17), out = [];
  for (let t = 0; t < 600 && out.length < 46; t++) {
    const x = (R() * 2 - 1) * ARENA * 0.85, z = (R() * 2 - 1) * ARENA * 0.85, r = 1.6 + R() * 2.6;
    const y = groundAt(x, z, 2); if (Math.abs(y) > 0.15) continue;
    let ok = true; for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (pointInSolid({ x: x + dx, y: 0.5, z: z + dz })) { ok = false; break; }
    if (ok && !out.some((p) => (p[0] - x) ** 2 + (p[2] - z) ** 2 < (p[3] + r + 2) ** 2)) out.push([x, y, z, r, R() * 6.28]);
  }
  return out;
}
// tread and wheel legs leave a continuous track instead of steps
const _tk = new THREE.Vector3();
function trackPrint(m) {
  if (!G.footK || !m.grounded || (m.legKind !== 'tread' && m.legKind !== 'wheel') || (WATER.on && m.pos.y < WATER.y + 0.3)) return;
  if (!m._tk) { m._tk = m.pos.clone(); return; }
  const d = Math.hypot(m.pos.x - m._tk.x, m.pos.z - m._tk.z), seg = (m.legKind === 'tread' ? 1.4 : 1.2) * m.scale;
  if (d < seg) return;
  const yaw = Math.atan2(m.pos.x - m._tk.x, m.pos.z - m._tk.z), off = (m.legKind === 'tread' ? 1.05 : 0.8) * m.scale, cx = Math.cos(yaw), sx = Math.sin(yaw);
  const mx = (m.pos.x + m._tk.x) / 2, mz = (m.pos.z + m._tk.z) / 2;
  for (const sd of [-1, 1]) fx.trackMark(_tk.set(mx + cx * off * sd, m.pos.y, mz - sx * off * sd), yaw, (m.legKind === 'tread' ? 0.75 : 0.36) * m.scale, d * 1.05, G.footTint, G.footK, G.footK >= 0.7 ? 70 : 34, m.legKind === 'wheel');
  m._tk.copy(m.pos);
  if (fx.pudList && fx.inPuddle(m.pos.x, m.pos.z) >= 0 && Math.random() < 0.5) fx.puddleSplash(m.pos, m.scale * 0.8);
}
function stepPrint(m) {
  if (!G.footK || !m.n || !m.n.M_FootL || !m.n.M_FootR) return;
  if ((WATER.on && m.pos.y < WATER.y + 0.3) || (LAVA.on && lavaAt(m.pos.x, m.pos.z))) return;
  const a = m.n.M_FootL.getWorldPosition(_fp1), b = m.n.M_FootR.getWorldPosition(_fp2), p = a.y < b.y ? a : b;
  if (fx.pudList && fx.inPuddle(p.x, p.z) >= 0) { fx.puddleSplash({ x: p.x, y: m.pos.y, z: p.z }, m.scale); return; }
  fx.footprint({ x: p.x, y: m.pos.y, z: p.z }, m.legYaw, 2.1 * m.scale, G.footTint, G.footK, G.footK >= 0.7 ? 70 : 26);   // deep prints in snow and sand last longer
}
// heat haze sources (thrusters, explosions, burning ground) and lens-dirt glints for the atmosphere pass
function feedPost() {
  atmo.mbNear = G.player && state === 'play' ? camera.position.distanceTo(G.player.pos) + 2 : 12;
  atmo.cU.desat.value = G.still && (state === 'play' || state === 'pause') ? (1 - G.still.k) * 0.62 : 0;   // still time: the world drains of colour while its clock is slow
  for (const m of MECHS) { if (!m.root.parent) { if (m._seen) MECHS.delete(m); continue; } m._seen = true; m.heat(atmo.heat); if (state === 'play') trackPrint(m); }
  fx.heatOut(atmo.heat);
  if (G.fires) for (const f of G.fires) atmo.heat.push({ x: f.x, y: (f.y || 0) + 1.4, z: f.z, r: f.R * 1.1, s: 0.04 });
  fx.glintOut(atmo.glints);
}

// ------------------------------------------------------------------ mech callbacks (sounds, dust, shake)
const mctx = {
  onStep(m) { const d = m.pos.distanceTo(G.player ? G.player.pos : m.pos); footstep(d * (m === G.player ? 1 : 0.8), m.scale, m.legKind, m === G.player ? 0 : panOf(m.pos)); if (m.scale > 1.2 || m === G.player) fx.dust(m.pos, 2, 1.6 * m.scale, 3); if (m === G.player) fx.trauma = Math.min(1, fx.trauma + 0.03); stepPrint(m); },
  onLand(m, imp) { fx.dust(m.pos, 10, 2.6 * m.scale, 9); fx.ring(m.pos, null, 1, 5 * m.scale, 0.4, 0xd8d0c0); if (m === G.player) { sfx('land'); fx.trauma = Math.min(1, fx.trauma + imp / 60); } else sfx('step', m.pos.distanceTo(G.player.pos)); },
  onQuickBoost(m) {
    m.qbAt = G.time;
    sfx('qboost', m === G.player ? 0 : m.pos.distanceTo(G.player.pos));
    for (const fl of m.flames) if (fl.back) { const p = fl.holder.getWorldPosition(new V3()); fx.sparks(p, new V3(-m.vel.x, -6, -m.vel.z).normalize(), 10, m.isBoss ? 0xffa060 : 0x9fdcff, 16, 0.5, 0.3, 0.3); fx.smoke(p, 2, 1.6, 0.8, 0xcfd6dc, 0.5, 0.35); }
    if (m.grounded) fx.dust(m.pos, 6, 2, 6);
  },
  onJump(m) { fx.dust(m.pos, 6, 2, 5); },
  onDJump(m) { const q = m.pos.clone(); fx.ring(q, null, 0.4, 3.2, 0.3, 0xffd27a); fx.sparks(q, new V3(0, -1, 0), 8, 0xffd27a, 10, 0.4, 0.25, 0.25); if (m === G.player) { sfx('qboost', 0); G.stats.djumps = (G.stats.djumps || 0) + 1; } },
  onAnchor(m, k) { if (m === G.player) { G.stats.anchored = (G.stats.anchored || 0) + k; G.stats.anchors = (G.stats.anchors || 0) + 1; if (k > 5) fx.sparks(m.pos.clone(), new V3(0, 1, 0), 5, 0xffd27a, 8, 0.4, 0.25, 0.2); } },
  anchorFree(m) { return m === G.player && (!!G.pound || G.time - (m.blinkAt ?? -9) < 0.15 || !!(G.hooks && G.hooks.some && G.hooks.some((h) => h.owner === m))); },
  onBrace(m) { fx.ring(m.pos.clone(), null, 0.8, 4.2, 0.45, 0xffb347); if (m === G.player) { sfx('shield', 0); G.stats.braces = (G.stats.braces || 0) + 1; } },
  onOverheat(m) { if (m === G.player) { sfx('overheat'); showHint(T_('能量过热！停止推进 2 秒'), 1.6); } },
};

// ------------------------------------------------------------------ input
const keys = new Set();
const mouse = { b0: false, b2: false, dx: 0, dy: 0, x: innerWidth / 2, y: innerHeight / 2 };
let pointerLocked = false, freeMouse = false, ePressed = false;
let kbWait = null;   // action waiting for a new key in the settings panel
addEventListener('keydown', (e) => {
  if (kbWait) { e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape') setBind(kbWait, e.code); kbWait = null; buildKeyBinds(); return; }
  if (e.repeat) { return; }
  keys.add(e.code);
  if (state === 'story') { storyKey(e.code); e.preventDefault(); return; }
  if (keyIs('sh', e.code)) ePressed = true;
  if (keyIs('reload', e.code) && state === 'play') manualReload();
  if (keyIs('od', e.code) && state === 'play') odPressed = true;
  if (keyIs('pol', e.code) && state === 'play') togglePol();
  if (state === 'photo') { if (e.code === 'Escape') photoExit(); else if (e.code === 'KeyP' || e.code === 'Enter') photoSave(); else if (e.code === 'KeyH') $('phHide').click(); return; }
  if (state === 'draft') draftKey(e.code);
  if (state === 'exped') xpKey(e.code);
  if (e.code === 'Escape' && state === 'play' && !pointerLocked) setState('pause');
  else if (e.code === 'Escape' && state === 'pause') resume();
  else if (e.code === 'Escape' && (state === 'settings' || state === 'help')) closePanel();
  if (state === 'play' && (['Space', 'ShiftLeft', 'ShiftRight', 'Tab'].includes(e.code) || Object.keys(KB_DEF).some((a) => keyIs(a, e.code)))) e.preventDefault();
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (keyIs('sh', e.code)) ePressed = false; });
addEventListener('blur', () => { keys.clear(); mouse.b0 = mouse.b2 = false; ePressed = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  initAudio();
  if (state === 'play') {
    if (!pointerLocked && !freeMouse) requestLock();
    if (e.button === 0) mouse.b0 = true; if (e.button === 2) mouse.b2 = true;
  } else if (state === 'garage' || state === 'title' || state === 'codex') { gDrag = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.b0 = false; if (e.button === 2) mouse.b2 = false; gDrag = false; });
addEventListener('mousemove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (pad.active) { pad.moveAcc += Math.abs(e.movementX) + Math.abs(e.movementY); if (pad.moveAcc > 40) { pad.moveAcc = 0; setPadActive(false); } }
  if (pointerLocked) { mouse.dx += e.movementX; mouse.dy += e.movementY; }
  if (gDrag && (state === 'garage' || state === 'title' || state === 'codex')) gYaw -= e.movementX * 0.008;
});
function requestLock() {
  try {
    const r = canvas.requestPointerLock && canvas.requestPointerLock();
    if (r && r.catch) r.catch(() => { freeMouse = true; showHint(T_('浏览器不允许锁定鼠标：准星跟随光标，光标靠近屏幕边缘会转动视角'), 4); });
  } catch (e) { freeMouse = true; }
}
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  if (!pointerLocked && state === 'play' && !freeMouse && !pad.active && !touch.active) setState('pause');
});

// ------------------------------------------------------------------ gamepad (standard mapping)
// LS move · RS look · RT / LT arm weapons · RB shoulder · A jump / hover · B or LB boost (tap = quick boost) · X reload · Start pause
const pad = { active: false, b: [], prev: [], lx: 0, ly: 0, rx: 0, ry: 0, moveAcc: 0 };
const padDz = (v, d) => { const a = Math.abs(v); return a < d ? 0 : Math.sign(v) * Math.pow((a - d) / (1 - d), 1.6); };
const padHit = (i) => !!pad.b[i] && !pad.prev[i];
function setPadActive(on) {
  if (pad.active === on) return;
  pad.active = on;
  if (G.pw && G.pw.R) buildWeaponPanel();
  $('keyHints') && $('keyHints').classList.toggle('pad', on);
  if (on && state === 'play') showHint(T_('手柄：左摇杆移动 · 右摇杆视角 · RT/LT 双臂 · RB 肩部 · A 跳跃 · B 推进 · X 装填'), 4);
}
function pollPad() {
  let gp = null;
  try { for (const g of (navigator.getGamepads ? navigator.getGamepads() : [])) if (g && g.connected) { gp = g; break; } } catch (e) { /* blocked by permissions policy */ }
  pad.prev = pad.b;
  if (!gp) { pad.b = []; pad.lx = pad.ly = pad.rx = pad.ry = 0; return; }
  pad.b = gp.buttons.map((x) => x.value > 0.4);
  const ax = gp.axes;
  pad.lx = padDz(ax[0] || 0, 0.2); pad.ly = padDz(ax[1] || 0, 0.2); pad.rx = padDz(ax[2] || 0, 0.12); pad.ry = padDz(ax[3] || 0, 0.12);
  if (!pad.active && (pad.b.some(Boolean) || Math.abs(pad.lx) + Math.abs(pad.ly) + Math.abs(pad.rx) + Math.abs(pad.ry) > 0.2)) setPadActive(true);
  // menu buttons
  if (state === 'story') { if (padHit(0)) storyNext(); else if (padHit(1) || padHit(9)) storySkip(); }
  else if (state === 'exped') xpPadNav();
  else if (state === 'result' && G.xp && !$('rExp').classList.contains('hidden')) { if (padHit(0) || padHit(1)) { sfx('ui'); xpToMap(); } }
  else if (state === 'pause' && G.xp && G.xp.node && padHit(1)) { /* B does nothing mid-node: retreat is on the pause panel */ }
  else if (state === 'title' && padHit(5)) { initAudio(); sfx('ui'); setState('exped'); }
  else if (state === 'title' && padHit(0)) uiSortie();
  else if (state === 'title' && padHit(3)) { initAudio(); setState('garage'); }
  else if (state === 'title' && padHit(2)) { initAudio(); setState('medals'); }
  else if (state === 'title' && padHit(4)) { initAudio(); sfx('ui'); setState('contract'); }
  else if (state === 'contract' && (padHit(0) || padHit(1))) { sfx('ui'); setState('title'); }
  else if (state === 'medals' && padHit(2)) setState('career');
  else if ((state === 'medals' || state === 'career') && padHit(3)) { sfx('ui'); setState('codex'); }
  else if (state === 'codex' && (padHit(4) || padHit(14))) cxStep(-1);
  else if (state === 'codex' && (padHit(5) || padHit(15))) cxStep(1);
  else if (state === 'codex' && padHit(1)) cxBack();
  else if (state === 'custom' && padHit(0)) { sfx('ui'); sortie(); }
  else if (state === 'custom' && padHit(1)) custBack();
  else if (state === 'custom' && padHit(2)) $('cuRand').onclick();
  else if (state === 'career' && (padHit(1) || padHit(0))) setState('medals');
  else if (state === 'medals' && (padHit(1) || padHit(0))) setState('title');
  else if ((state === 'settings' || state === 'help') && padHit(1)) closePanel();
  else if (state === 'garage' && padHit(0)) uiSortie();
  else if (state === 'garage' && padHit(1)) { saveCfg(); setState('title'); }
  else if (state === 'garage' && padHit(2)) rangeEnter();
  else if (state === 'draft' && padHit(14)) draftSel(-1);
  else if (state === 'draft' && padHit(15)) draftSel(1);
  else if (state === 'draft' && padHit(0)) pickDraft(G.rl ? G.rl.sel : 0);
  else if (state === 'draft' && padHit(3)) rerollDraft();
  else if (state === 'pause' && (padHit(9) || padHit(0))) resume();
  else if (state === 'pause' && padHit(3)) photoEnter();
  else if (state === 'photo' && padHit(0)) photoSave();
  else if (state === 'photo' && padHit(1)) photoExit();
  else if (state === 'pause' && padHit(1)) { clearWorld(); makePlayer(); setState('garage'); }
  else if (state === 'result' && padHit(0)) uiSortie();
  else if (state === 'result' && padHit(1)) { clearWorld(); makePlayer(); setState('garage'); }
  else if (state === 'play' && padHit(9)) setState('pause');
  if (state === 'play' && padHit(2)) manualReload();
}
addEventListener('gamepadconnected', () => { pollPad(); });

// ------------------------------------------------------------------ touch (left: move stick · right: drag to look · buttons)
const touch = { active: false, stick: null, ox: 0, oy: 0, mx: 0, my: 0, look: null, lx: 0, ly: 0, dx: 0, dy: 0, b: {} };
function setTouch(on) {
  if (touch.active === on) return;
  touch.active = on; document.body.classList.toggle('touchmode', on);
  $('touch').classList.toggle('hidden', !(on && state === 'play'));
  if (on) { freeMouse = true; layoutTouch(); }
}
function layoutTouch() {
  const k = Math.max(0.55, Math.min(1, innerWidth / 430, (innerHeight - 34) / 310));
  $('tBtns').style.transform = `scale(${k.toFixed(3)})`;
}
addEventListener('resize', layoutTouch);
addEventListener('touchstart', () => { if (!touch.active) setTouch(true); initAudio(); }, { capture: true, passive: true });
const stickEl = $('tStick'), knob = $('tKnob'), base = $('tBase');
stickEl.addEventListener('touchstart', (e) => {
  e.preventDefault(); if (touch.stick !== null) return;
  const t = e.changedTouches[0], r = stickEl.getBoundingClientRect();
  touch.stick = t.identifier; touch.ox = t.clientX; touch.oy = t.clientY;
  base.style.left = (t.clientX - r.left) + 'px'; base.style.top = (t.clientY - r.top) + 'px';
}, { passive: false });
const STICK_R = 52;
function releaseTouch() {
  if (!touch.active) return;
  touch.stick = touch.look = null;
  touch.mx = touch.my = touch.dx = touch.dy = 0;
  knob.style.transform = base.style.left = base.style.top = '';
  for (const b of document.querySelectorAll('#tBtns button')) {
    touch.b[b.dataset.k] = false;
    b.classList.remove('on');
  }
}
addEventListener('blur', releaseTouch);
addEventListener('resize', releaseTouch);
function stickMove(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === touch.stick) {
      let dx = t.clientX - touch.ox, dy = t.clientY - touch.oy; const L = Math.hypot(dx, dy);
      if (L > STICK_R) { dx *= STICK_R / L; dy *= STICK_R / L; }
      const strength = Math.max(0, Math.min(1, (L - 5) / (STICK_R - 5)));
      const divisor = Math.max(1, Math.min(STICK_R, L));
      touch.mx = dx / divisor * strength; touch.my = dy / divisor * strength;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (t.identifier === touch.look) {
      touch.dx += t.clientX - touch.lx; touch.dy += t.clientY - touch.ly; touch.lx = t.clientX; touch.ly = t.clientY;
    }
  }
}
function stickEnd(e) {
  for (const t of e.changedTouches) {
    if (t.identifier === touch.stick) { touch.stick = null; touch.mx = touch.my = 0; knob.style.transform = ''; }
    if (t.identifier === touch.look) touch.look = null;
  }
}
addEventListener('touchmove', (e) => { stickMove(e); if (state === 'play') e.preventDefault(); }, { passive: false });
addEventListener('touchend', stickEnd); addEventListener('touchcancel', stickEnd);
canvas.addEventListener('touchstart', (e) => {   // drag anywhere else on the screen to look
  if (state !== 'play') return;
  e.preventDefault();
  if (touch.look !== null) return;
  const t = e.changedTouches[0]; touch.look = t.identifier; touch.lx = t.clientX; touch.ly = t.clientY;
}, { passive: false });
for (const b of document.querySelectorAll('#tBtns button')) {
  const k = b.dataset.k;
  const down = (e) => { e.preventDefault(); e.stopPropagation(); touch.b[k] = true; b.classList.add('on'); if (k === 'reload' && state === 'play') manualReload(); if (k === 'pol' && state === 'play') togglePol(); };
  const up = (e) => { e.preventDefault(); touch.b[k] = false; b.classList.remove('on'); };
  b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
}
$('tPause').addEventListener('touchstart', (e) => { e.preventDefault(); if (state === 'play') setState('pause'); }, { passive: false });
document.addEventListener('pointerlockerror', () => { freeMouse = true; showHint(T_('浏览器不允许锁定鼠标：准星跟随光标，光标靠近屏幕边缘会转动视角'), 4); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') setState('pause'); });
// lost WebGL context (mobile browsers and Android WebViews drop it under memory pressure): three.js prevents the default and rebuilds its GL
// state on restore (checked with WEBGL_lose_context: the frame comes back), but nothing is drawn meanwhile, so stop the fight instead of playing blind
if (canvas && canvas.addEventListener) canvas.addEventListener('webglcontextlost', () => { G.ctxLost = (G.ctxLost || 0) + 1; if (state === 'play') setState('pause'); });

// ------------------------------------------------------------------ camera
const cam = { yaw: 0, pitch: -0.05, dist: 11, fov: 68 };
let gYaw = 0.6, gDrag = false;
const _p = new V3(), _q = new V3(), _r = new V3();
// the last boss falls: the camera swings round the wreck for a moment, letterboxed (real time, so slow motion does not stretch it)
const KCAM = { life: 2.6 }, _kc = new V3(), _kd = new V3();
function killCam(e) {
  if (!G.player || !G.player.alive || state !== 'play') return;
  const other = G.enemies.some((x) => x !== e && x.alive && !x.dying && (x.kind === 'boss' || x.isColossus || x.isTrain || x.isBeast || x.isLev) && x.type !== 'shard');
  if (other) return;
  const c = e.mech ? e.mech.center(new V3()) : (e.c || e.pos).clone(), sz = e.mech ? e.mech.scale : Math.max(1, (e.r || 4) / 3.5);
  G.kcam = { t0: performance.now(), c, r: Math.max(16, Math.min(62, 13 + 7 * sz)), yaw0: cam.yaw + 0.5, pitch: 0.3 };
  G.impact(c, null, 1.5);
  $('kbars').classList.add('on');
}
function killCamera() {
  const K = G.kcam, p = G.player;
  const t = (performance.now() - K.t0) / 1000;
  if (t > KCAM.life || !p || !p.alive || state !== 'play') { G.kcam = null; $('kbars').classList.remove('on'); return false; }
  const k = t / KCAM.life, e = 1 - Math.pow(1 - k, 2), yaw = K.yaw0 + 0.75 * e, pitch = K.pitch + 0.08 * e;
  _kd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const w = raySolids(K.c, _kd, K.r, true), d = Math.max(5, Math.min(K.r * (1.08 - 0.12 * e), w.t - 1));
  camera.position.copy(K.c).addScaledVector(_kd, d); if (camera.position.y < 0.8) camera.position.y = 0.8;
  camera.lookAt(_kc.copy(K.c));
  return true;
}
function updateCamera(dt) {
  const p = G.player; if (!p) return;
  if (G.scorp && scorpCamera(camera)) return;
  if (G.kcam && killCamera()) return;
  if (G.camYawKick) { cam.yaw += G.camYawKick; G.camYawKick = 0; }
  G.camYaw = cam.yaw; G.camPitch = cam.pitch;
  const s = p.scale;
  const right = _r.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
  const pivot = _p.set(p.pos.x, p.pos.y + 4.6 * s, p.pos.z).addScaledVector(right, 3.1 * s);
  const dir = _q.set(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
  const back = dir.clone().negate();
  const w = raySolids(pivot, back, cam.dist * s + 0.6, true);   // the floor never pushes the camera in (it just stays above it)
  let d = Math.min(cam.dist * s, w.t - 0.6);
  d = Math.max(2.5, d);
  camera.position.copy(pivot).addScaledVector(back, d);
  if (camera.position.y < 0.6) camera.position.y = 0.6;
  if (CAVE.on && camera.position.y > CAVE.ceil - 0.9) camera.position.y = CAVE.ceil - 0.9;   // under the cave roof
  const tr = fx.trauma * fx.trauma * (cfg.shake ?? 1);
  camera.position.x += (Math.random() - 0.5) * tr * 0.9; camera.position.y += (Math.random() - 0.5) * tr * 0.9; camera.position.z += (Math.random() - 0.5) * tr * 0.9;
  _gT.set(pivot.x + dir.x * 20, pivot.y + dir.y * 20, pivot.z + dir.z * 20); camera.lookAt(_gT);
  camera.rotation.z += (Math.random() - 0.5) * tr * 0.05;
  const fovT = 68 + (p.thrustLv > 0.5 ? 9 * p.thrustLv : 0);
  cam.fov += (fovT - cam.fov) * (1 - Math.exp(-6 * dt));
  const viewFov = Math.min(112, cam.fov + Math.max(0, 1-camera.aspect)*62);
  if (Math.abs(camera.fov - viewFov) > 0.01) { camera.fov = viewFov; camera.updateProjectionMatrix(); }
  if (run.won && !G.vdone && !G.kcam && p.alive) { G.vdone = true; G.cine = { kind: 'win', t: 0, life: 3.4 }; }   // the victory pose
  if (G.gorge) gorgeCamera(camera, dt, viewFov);
  if (G.cine) cinematic();
}
// short camera moves laid over the gameplay camera (real time): 'intro' swings from in front of your mech round to the
// chase view at the start of a sortie, 'boss' frames an arriving boss over your shoulder, 'win' circles your mech while
// MISSION COMPLETE shows. Input fast-forwards intro / boss; the gameplay pose is blended back in at the end.
const _gT = new V3(), _cP = new V3(), _cL = new V3(), _cD = new V3(), _cC = new V3();
function cineStart(kind, o = {}) {
  if (state !== 'play' || !G.player || G.kcam || (cfg.cine ?? 1) === 0) return;
  G.cine = Object.assign({ kind, t: 0, life: kind === 'intro' ? 2.4 : 2.2, yaw: cam.yaw, pitch: cam.pitch }, o);
}
function cinematic() {
  const C = G.cine, p = G.player, now = performance.now();
  const rdt = C.last ? Math.min(0.1, (now - C.last) / 1000) : 0; C.last = now;
  if (!p || !p.alive || state !== 'play' || G.kcam) { G.cine = null; $('kbars').classList.remove('on'); return; }
  if (C.kind !== 'win' && (keys.size || Math.abs(cam.yaw - C.yaw) > 0.03 || Math.abs(cam.pitch - C.pitch) > 0.03 || (pad.active && Math.abs(pad.lx) + Math.abs(pad.ly) + Math.abs(pad.rx) + Math.abs(pad.ry) > 0.4))) C.fast = true;
  C.t += rdt * (C.fast ? 4 : 1);
  if (C.t >= C.life && C.kind !== 'win') { G.cine = null; $('kbars').classList.remove('on'); return; }
  const k = Math.min(1, C.t / C.life), e = k * k * (3 - 2 * k), s = p.scale, c = p.center(_cC);
  let w;   // weight of the gameplay camera
  if (C.kind === 'intro') {
    const a = cam.yaw + 2.75 * (1 - e), R = (26 - 14 * e) * s, H = (12 - 8.5 * e) * s;
    _cD.set(Math.sin(a) * R, H, Math.cos(a) * R); const L = _cD.length(); _cD.divideScalar(L);
    const hit = raySolids(c, _cD, L, true); _cP.copy(c).addScaledVector(_cD, Math.max(4, Math.min(L, hit.t - 1)));
    _cL.copy(c); _cL.y += 1.2 * s; w = THREE.MathUtils.smoothstep(k, 0.62, 1);
  } else if (C.kind === 'boss') {
    const b = C.b, bc = b && (b.mech ? b.mech.center(_cL) : _cL.copy(b.c || b.pos));
    if (!bc) { G.cine = null; return; }
    _cD.subVectors(bc, c); _cD.y = 0; _cD.normalize();
    _cP.copy(c).addScaledVector(_cD, -(9 - 2.5 * e) * s); _cP.y += 5 * s; _cP.x += -_cD.z * 3.5 * s; _cP.z += _cD.x * 3.5 * s;
    w = Math.max(1 - THREE.MathUtils.smoothstep(k, 0, 0.16), THREE.MathUtils.smoothstep(k, 0.74, 1));
    $('kbars').classList.toggle('on', w < 0.5);
  } else {   // win: from your mech's front quarter, slowly circling, a little below eye level
    const a = cam.yaw + Math.PI - 0.7 + 0.45 * k, R = 10.5 * s;
    _cD.set(Math.sin(a), 0.16, Math.cos(a)).normalize();
    const hit = raySolids(c, _cD, R, true); _cP.copy(c).addScaledVector(_cD, Math.max(4, Math.min(R, hit.t - 1)));
    _cL.copy(c); _cL.y += 0.8 * s; w = 1 - THREE.MathUtils.smoothstep(k, 0, 0.3);
    if (w > 0.001) {   // swing round the mech from the gameplay camera, not straight through it
      const g = camera.position, ga = Math.atan2(g.x - c.x, g.z - c.z), pa = Math.atan2(_cP.x - c.x, _cP.z - c.z);
      let da = pa - ga; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
      const u = 1 - w, gr = Math.hypot(g.x - c.x, g.z - c.z), pr = Math.hypot(_cP.x - c.x, _cP.z - c.z), r = Math.max(4 * s, gr + (pr - gr) * u), an = ga + da * u;
      _cP.set(c.x + Math.sin(an) * r, g.y + (_cP.y - g.y) * u, c.z + Math.cos(an) * r); _cL.lerp(_gT, w); w = 0;
    }
  }
  if (_cP.y < 0.8) _cP.y = 0.8;
  if (CAVE.on && _cP.y > CAVE.ceil - 0.9) _cP.y = CAVE.ceil - 0.9;
  camera.position.lerpVectors(_cP, camera.position, w); _cL.lerp(_gT, w); camera.lookAt(_cL);
}
// ------------------------------------------------------------------ photo mode (v76): pause -> 拍照
// The world is frozen (step() returns before any simulation), the HUD is hidden, and the camera orbits a target that
// starts on your mech: drag to rotate, wheel / pinch to zoom, WASD to pan, Q / E down / up. Save renders the frame at
// up to twice the screen size (3840 px wide at most) and downloads a PNG; a preview stays on screen for builds that
// cannot download (Artifact viewer, Android WebView).
const PH = { yaw: 0, pitch: 0.2, dist: 11, t: new V3(), fov: 60, drag: false, pinch: 0, hide: false, tx: 0, ty: 0 };
function photoEnter() {
  const p = G.player; if (!p || state !== 'pause') return;
  sfx('ui');
  PH.yaw = cam.yaw; PH.pitch = Math.max(-0.15, Math.min(1.3, 0.18 - cam.pitch)); PH.dist = 11 * p.scale; PH.fov = 60; PH.hide = false;
  p.center(PH.t); PH.t.y += 0.6 * p.scale;
  $('phFov').value = PH.fov; $('phHide').classList.remove('on'); $('phPrev').classList.add('hidden');
  setState('photo');
}
function photoExit() {
  if (state !== 'photo') return;
  sfx('ui'); if (G.player) G.player.root.visible = G.player.alive;
  atmo.cU.dofK.value = 0; camera.fov = cam.fov; camera.updateProjectionMatrix();
  setState('pause');
}
function photoCamera(dt) {
  const k = (c) => keys.has(c);
  const rot = (k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0), tilt = (k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0);
  PH.yaw += (rot * 1.4 - (pad.active ? pad.rx * 2 : 0)) * dt; PH.pitch += (tilt * 1.0 + (pad.active ? pad.ry * 1.4 : 0)) * dt;
  const mv = (k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0) - (pad.active ? pad.ly : 0), st = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0) + (pad.active ? pad.lx : 0);
  const up = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0) + (pad.active ? (pad.b[7] || 0) - (pad.b[6] || 0) : 0), sp = 9 + PH.dist * 0.6;
  PH.t.x += (-Math.sin(PH.yaw) * mv + Math.cos(PH.yaw) * st) * sp * dt; PH.t.z += (-Math.cos(PH.yaw) * mv - Math.sin(PH.yaw) * st) * sp * dt;
  PH.t.y = Math.max(0.3, PH.t.y + up * sp * 0.6 * dt);
  if (pad.active && (pad.b[4] || pad.b[5])) PH.dist *= Math.exp(((pad.b[4] ? 1 : 0) - (pad.b[5] ? 1 : 0)) * dt * 1.2);
  PH.pitch = Math.max(-0.45, Math.min(1.45, PH.pitch)); PH.dist = Math.max(2.5, Math.min(140, PH.dist));
  const c = Math.cos(PH.pitch);
  camera.position.set(PH.t.x + Math.sin(PH.yaw) * c * PH.dist, PH.t.y + Math.sin(PH.pitch) * PH.dist, PH.t.z + Math.cos(PH.yaw) * c * PH.dist);
  if (camera.position.y < 0.4) camera.position.y = 0.4;
  camera.lookAt(PH.t);
  if (camera.fov !== PH.fov) { camera.fov = PH.fov; camera.updateProjectionMatrix(); }
  if (G.player) G.player.root.visible = G.player.alive && !PH.hide;
  atmo.cU.dofF.value = camera.position.distanceTo(PH.t); atmo.cU.dofK.value = PH.dof || 0;   // focus on the orbit target
}
function photoSave() {
  if (state !== 'photo') return;
  const dpr = renderer.getPixelRatio(), W = Math.min(3840, Math.round(innerWidth * dpr * 2)), w = W / dpr, h = w * innerHeight / innerWidth;   // output pixels: twice the screen, 3840 wide at most
  let url = '', ow = 0, oh = 0;
  try {
    renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    feedPost(); atmo.update(camera, SUN_DIR); composer.render();
    url = canvas.toDataURL('image/png'); ow = canvas.width; oh = canvas.height;
  } finally { resize(); }
  if (!url || url.length < 100) return;
  sfx('repair');
  const d = new Date(), z = (n) => String(n).padStart(2, '0'), name = `iron-vanguard-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.png`;
  try { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { /* no download permission */ }
  $('phImg').src = url; $('phPrev').classList.remove('hidden');
  $('phMsg').textContent = T_('已保存截图') + ` · ${ow}×${oh} · ` + T_('没有自动下载的话，长按或右键这张图另存');
}
canvas.addEventListener('mousedown', (e) => { if (state === 'photo') { PH.drag = true; e.preventDefault(); } });
addEventListener('mouseup', () => { PH.drag = false; });
addEventListener('mousemove', (e) => { if (PH.drag && state === 'photo') { PH.yaw -= e.movementX * 0.006; PH.pitch += e.movementY * 0.005; } });
canvas.addEventListener('wheel', (e) => { if (state !== 'photo') return; e.preventDefault(); PH.dist *= Math.exp(Math.max(-1, Math.min(1, e.deltaY * 0.0012))); }, { passive: false });
canvas.addEventListener('touchstart', (e) => {
  if (state !== 'photo') return;
  if (e.touches.length === 2) PH.pinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  else { PH.tx = e.touches[0].clientX; PH.ty = e.touches[0].clientY; PH.pinch = 0; }
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (state !== 'photo') return;
  if (e.touches.length === 2 && PH.pinch) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    PH.dist *= PH.pinch / Math.max(1, d); PH.pinch = d;
  } else if (e.touches.length === 1 && !PH.pinch) {
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    PH.yaw -= (x - PH.tx) * 0.008; PH.pitch += (y - PH.ty) * 0.006; PH.tx = x; PH.ty = y;
  }
}, { passive: true });
function garageCamera(dt, auto) {
  const p = G.player; if (!p) return;
  if (auto && !gDrag) gYaw += dt * 0.18;
  const c = new V3(p.pos.x, p.pos.y + 3.2 * p.scale, p.pos.z);
  const r = 11.5 * p.scale;
  camera.position.set(c.x + Math.sin(gYaw) * r, c.y + 1.6, c.z + Math.cos(gYaw) * r);
  camera.lookAt(c);
  if (camera.fov !== 50) { camera.fov = 50; cam.fov = 68; camera.updateProjectionMatrix(); }
}

// ------------------------------------------------------------------ aiming + locks
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), _sp = new V3();
const lockK = () => (G.player && G.player.frame.lock) || 1;   // hawk head widens both lock circles
const lockR = () => innerHeight * 0.16 * lockK(), mslR = () => innerHeight * 0.3 * lockK();
function reticlePx() { return freeMouse && !pad.active && !touch.active && state === 'play' ? { x: mouse.x, y: mouse.y } : { x: innerWidth / 2, y: innerHeight / 2 }; }
function updateAim() {
  const p = G.player; const rp = reticlePx();
  ndc.set(rp.x / innerWidth * 2 - 1, -(rp.y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  const skip = camera.position.distanceTo(p.center(_sp)) * 0.9;
  const o2 = o.clone().addScaledVector(d, skip);
  const w = raySolids(o2, d, 500);
  const ents = enemyEnts();
  const h = rayEnts(o2, d, w.t, ents);
  G.aimPoint.copy(o2).addScaledVector(d, h ? h.t : w.t);
  // locks
  const locks = [];
  for (const e of ents) {
    if (e.cloaked) continue;
    _sp.copy(e.c).project(camera);
    if (_sp.z > 1 || _sp.z < -1) continue;
    const sx = (_sp.x + 1) / 2 * innerWidth, sy = (1 - _sp.y) / 2 * innerHeight;
    const sd = Math.hypot(sx - rp.x, sy - rp.y), wd = e.c.distanceTo(p.pos);
    e.sx = sx; e.sy = sy;
    if (wd > 240 || sd > mslR()) continue;
    e.plosT = (e.plosT || 0) - 1;
    if (e.plosT <= 0) { e.plosT = 12; e.plos = clearLine(p.center(_q).clone(), e.c); }
    if (!e.plos) continue;
    locks.push({ e, sd });
  }
  locks.sort((a, b) => a.sd - b.sd);
  if (G.jammed) locks.length = 0;
  if (G.dazzleT > 0) locks.length = 0;
  const prevPrim = G.lockTarget;
  G.lockTarget = locks.length && locks[0].sd < lockR() ? locks[0].e : null;
  G.locks = locks.slice(0, 6).map((l) => l.e);
  if (G.lockTarget && G.lockTarget !== prevPrim) sfx('lock');
  // when the reticle is on a locked target, pull the aim point onto it (small assist)
  if (G.lockTarget && !h) {
    const lt = G.lockTarget; const sd = Math.hypot(lt.sx - rp.x, lt.sy - rp.y);
    if (sd < innerHeight * 0.05) G.aimPoint.copy(lt.c);
  }
}

// ------------------------------------------------------------------ game flow
let state = 'loading', arenaGroup = null;
let snipeSaid = false;
const run = { wave: -1, breakT: 0, t: 0, over: false, deathT: 0, won: false, bossPhaseT: 0, droneT: 0, waves: [], cr: 0, msslT: 0 };

// endless: each wave spends a growing budget on a random mix; every 5th wave brings a boss
function endlessWave(i) {
  const n = i + 1;
  if (n % 5 === 0) {
    if (n % 10 === 0) return { title: `WAVE ${n}`, sub: T_('巨像来袭：先摧毁武器舱'), boss: true, spawn: { colossus: 1, bossHp: 0.7 + 0.1 * (n / 10 - 1), drone: Math.min(6, 2 + n / 10) } };
    const type = ((n - 5) / 10) % 2 ? 'phantom' : 'tyrant';
    return { title: `WAVE ${n}`, sub: T_`头目来袭：${BOSSES[type].name}`, boss: true, spawn: { boss: type, bossHp: 0.75 + 0.15 * (n / 5 - 1), drone: Math.min(6, 1 + n / 5), turret: n >= 10 ? 2 : 0 } };
  }
  const sp = mixWave(n, Math.random);
  const subs = [T_('敌军增援抵达'), T_('更多敌机接近'), T_('防线承压'), T_('坚守阵地')];
  return { title: `WAVE ${n}`, sub: subs[i % subs.length] + T_` · 敌方耐久 +${Math.round(i * 5)}%`, spawn: sp };
}
const curWave = () => run.waves[run.wave];
function mixWave(n0, rnd, only) {
  const n = only ? 9 : n0;   // a themed (custom battle) wave may use any kind in its theme
  const pool = [['drone', 1, 99], ['turret', 1.5, 8]];
  if (n >= 2) pool.push(['walker', 3, 6]);
  if (n >= 3) pool.push(['bulwark', 3.5, 4]);
  if (n >= 4) pool.push(['gunship', 5, 3]);
  if (n >= 4) pool.push(['mender', 2.5, 2]);
  if (n >= 3) pool.push(['crawler', 0.7, 10], ['burrower', 3, 2]);
  if (n >= 4) pool.push(['sapper', 3, 2], ['warden', 3.5, 1]);
  if (n >= 5) pool.push(['stalker', 4, 2], ['jammer', 3.5, 1], ['howitzer', 4, 2]);
  if (n >= 6) pool.push(['raider', 4.5, 3], ['lancer', 4.5, 2], ['dropship', 5, 2]);
  if (n >= 5) pool.push(['grappler', 4, 2]);
  if (n >= 4) pool.push(['eel', 3.5, 2]);
  if (n >= 5) pool.push(['jet', 4, 2]);
  if (n >= 3) pool.push(['splitter', 3, 2]);
  if (n >= 4) pool.push(['skimmer', 3.5, 2]);
  if (n >= 3) pool.push(['prism', 3.5, 2]);
  if (n >= 4) pool.push(['fencer', 3.5, 2]);
  if (n >= 4) pool.push(['hive', 4, 1]);
  if (n >= 3) pool.push(['blinker', 3, 2]);
  if (n >= 3) pool.push(['dancer', 3, 2]);
  if (n >= 4) pool.push(['watch', 3.5, 1]);
  if (n >= 3) pool.push(['frost', 3, 2]);
  if (n >= 5) pool.push(['blimp', 5, 1]);
  if (n >= 4) pool.push(['mirage', 4, 1]);
  if (n >= 3) pool.push(['deflector', 3, 1]);
  if (n >= 3) pool.push(['rammer', 3, 1]);
  if (n >= 2) pool.push(['leaper', 2, 2]);
  if (n >= 2) pool.push(['herald', 1, 1]);
  if (n >= 1) pool.push(['leech', 3, 1]);
  if (n >= 2) pool.push(['disarmer', 1, 1]);
  if (n >= 1) pool.push(['snatcher', 2, 1]);
  if (n >= 2) pool.push(['lurker', 2, 1]);
  if (n >= 3) pool.push(['raptor', 2.5, 2], ['gyro', 3, 2], ['dazzler', 3, 1], ['swapper', 3, 1], ['scrambler', 3, 1]);
  if (n >= 4) pool.push(['pulsar', 3.5, 1], ['swatter', 3, 1], ['weaver', 3.5, 1], ['torcher', 3.5, 1], ['reviver', 3.5, 1]);
  if (n >= 5) pool.push(['adaptor', 4, 1], ['anchor', 4, 1], ['shatterer', 4, 1]);
  if (only) { const f = pool.filter(([k]) => only.has(k)); if (f.length) pool.splice(0, pool.length, ...f); }
  const sp = {}; let budget = 5 + n0 * 2.6, total = 0;
  while (budget > 0.9 && total < 24) {
    const [k, c, max] = pool[Math.floor(rnd() * pool.length)];
    if ((sp[k] || 0) >= max || c > budget + 0.5) { if (pool.every(([kk, cc, mm]) => (sp[kk] || 0) >= mm || cc > budget + 0.5)) break; continue; }
    sp[k] = (sp[k] || 0) + 1; budget -= c; total++;
  }
  return sp;
}

function makePlayer() {
  if (G.player) G.player.dispose();
  G.player = new Mech(scene, mctx, { palette: cfg.palette, frame: myFrame(), parts: myParts(), pattern: myPattern(), loadout: { R: cfg.R, L: cfg.L, S: cfg.S }, yaw: 0, mods: playerMods() });
  G.player.pos.set(0, 0, 128);
  G.pw = freshPW();
  cam.yaw = 0; cam.pitch = -0.05;
  buildWeaponPanel();
}

const wingOn = () => !!(save.wing && cfg.wing);
function clearWorld() {
  if (G.wing) G.wing.dispose(); if (G.core) G.core.dispose();
  fx.clearMarks(); G.kcam = null; G.cine = null; G.vdone = false; killMarks.length = 0; hurtArcs.length = 0;
  clearGorge(); clearScorp(); clearDecoys(); clearWells(); clearChill(); clearStrikes(); clearDiscs(); clearMeteors(); clearHooks(); clearSmokes(); clearStasis(); clearAcid(); clearGrid(); clearTwisters(); clearBarrage(); clearIce(); clearWind(); clearStickies(); clearCranes(); clearPMines(); clearQuakes(); clearFlares(); resetNeedles(); clearThunder(); clearRods(); clearTraffic(); clearRifts(); clearSupply(); clearDepots(); clearSalvage(); clearFort(); clearRefl(); clearKcap(); clearLane(); clearRBeam(); clearBeacon(); clearBurn(); clearLance(); clearPursuit(); clearFires(); clearNets(); clearDecap(); clearLinkB(); clearMaze(); clearRings(); clearBWalls(); clearFactory(); clearTBeams(); clearTsunami(); clearNano(); clearBio(); clearPlOrbs(); clearAtom(); clearGlad(); clearSaws(); clearTurf(); clearFuse(); clearBubbles(); clearPolar(); clearCTF(); clearBH(); clearAerie(); clearAG(); clearHunted(); G.xswaps = 0; clearHeatwave(); clearLens(); clearTopple(); clearBlackout(); clearStarshells(); clearTrips(); clearJail(); clearWhips(); clearHill(); clearMasonWalls(); clearAirstrikes(); clearWanted(); clearShrink(); clearBall(); clearKnocks(); clearShatter(); clearPads(); G.shatHits = 0; G.shatSlams = 0; G.shatBossFalls = 0; G.shatDropped = 0; G.padJumps = 0; G.padTossed = 0; G.padSlams = 0; G.shQSaid = false; clearStill(); clearCave(); clearTethers(); clearClub(); G.caveSaid = null; G.boardBreach = 0; G.boardLatch = 0; G.boardTrick = 0; clearFire(); G.fireDoused = 0; G.fireNearT = 0; G.fireSpread = 0; G.fireBugAbort = 0; G.fireBugFizzle = 0; G.wetBonus = 0; G.fireSaid = {}; G.knockN = 0; G.knockSlam = 0; G.knockSlamDmg = 0; G.knockBowl = 0; G.ballBlast = 0; G.dribGrab = 0; G.dribFumble = 0; G.dribShots = 0; G.slamSaid = false; G.desigT = 0; G.desigBy = null; G.desigN = 0; G.desigTime = 0; G.desigBroke = 0; G.desigDodge = 0; G.desigBonus = 0; G.shrinkBonus = 0; G.shrinkSaved = 0; G.shrinkN = 0; G.shrinkSmall = 0; G.crushN = 0; G.desigSaid = false; G.desigBreakSaid = false; G.shrinkSaid = false; G.mwallN = 0; G.mwallDmg = 0; G.mwallBroke = 0; G.masonCharges = 0; G.asCalls = 0; G.asDmg = 0; G.asHits = 0; G.hillSaidE = 0; G.jailHits = 0; G.jailBroke = 0; G.jailCharges = 0; G.jailOrbs = 0; G.whipLashes = 0; G.whipHits = 0; G.whipPulls = 0; G.libSaid = false; G.cellSaid = false; clearTLoop(); clearSeismic(); G.beast = null; G.sdWaves = 0; G.sdHits = 0; G.icptKills = 0; G.icptShots = 0; G.icptOver = 0; G.bhSaid = false; G.bhWarnSaid = false; G.lagT = 0; G.lagN = 0; G.lagHits = 0; G.lagTime = 0; G.lagBolts = 0; G.revertN = 0; G.revertHeal = 0; G.haltVolleys = 0; G.tlSaid = false; G.heatBonus = 0; G.scorchN = 0; G.scorchT = 0; G.tripDmg = 0; G.tripsCast = 0; G.hwSaid = false; G.swatHits = 0; G.swatSlams = 0; G.swatSaid = false; G.agLifted = 0; G.agDrops = 0; G.aerPadSaid = false; G.gyroBounces = 0; G.gyroHits = 0; G.gyroRuns = 0; G.gyroWobbles = 0; G.gyroSaid = false; G.chgPierce = 0; G.bhEaten = 0; G.arcChains = 0; G.raptorHops = 0; G.raptorHopSaid = false; G.dySweeps = 0; G.dyRebuilt = 0; G.javN = 0; G.javHits = 0; G.javPins = 0; G.javMulti = 0; G.dySaid = false; G.scramT = 0; G.scrams = 0; G.scramDodge = 0; G.scramBreak = 0; G.scramCharges = 0; G.scramTime = 0; G.bubbled = 0; G.bubDrops = 0; G.bubSlows = 0; G.scrSaid = false; G.pressCrush = 0; G.pwSaid = false; G.fpSaid = false; G.fbSaid = false; G.mzSaid = false; G.cnSaid = false; G.puSaid = false; G.bwSaid = false; G.dazzleT = 0; G.dazzled = 0; G.dazzleDodge = 0; G.linkUses = 0; G.linkDmg = 0; G.linkedN = 0; G.linkFizz = 0; G.decoysOut = 0; G.vipBoarded = false; G.shroudBlocked = 0; G.dazSaid = false; G.dcSaid = false; G.lkSaid = false; clearCamo(); clearWrecks(); clearSabot(); G.camoUses = 0; G.camoT = 0; G.camoBonus = 0; G.camoLost = 0; G.wrecksMade = 0; G.wrecksBroken = 0; G.revived = 0; G.reviveBreaks = 0; G.sabPlanted = 0; G.sabCamoPlant = 0; G.sabDefused = 0; G.sabSaid = false; G.revSaid = false; G.camoSaid = false; G.defSaid = false; clearWebs(); clearHacks(); clearEvac(); G.webHits = 0; G.webBroke = 0; G.webbedT = 0; G.websMade = 0; G.websBurnt = 0; G.webShots = 0; G.hacked = 0; G.hackTries = 0; G.hackFail = 0; G.hackShots = 0; G.civDmg = 0; G.civLog = {}; G.rescueSaid = false; G.civSaid = false; G.webSaid = false; G.hackSaid = false; G.shuttleSaid = 0; clearSky(); G.ciwsL.length = 0; G.cruiseN = 0; G.cruiseDown = 0; G.ciwsEat = 0; G.ciwsHit = 0; G.skySaid = false; G.cruiseSaid = false; G.netHits = 0; G.torchHit = 0; G.fireT = 0; G.courierUp = null; G.pursuitSaid = false; G.jamSaid = false; G.lanceSaid = false; G.gravSaid = false; G.gravT = 0; G.drillThru = 0; G.drillWallHits = 0; G.welded = 0; G.withdrawn = 0; G.engSaid = false; G.planted = 0; G.defused = 0; G.detonated = 0; G.tanksLost = 0; G.meltPeak = 0; G.plantSaid = false; clearFog(); resetRewind(); G.lampsLit = 0; G.lurkers = 0; G.lurkWakes = 0; G.lurkWokenHit = 0; G.lurkSniped = 0; G.lurkHides = 0; G.lurkSaid = false; G.fogSaid = false; G.pound = null; G.pBoostT = 0; G.crates = 0; G.cratesP = 0; G.cratesE = 0; G.empowered = 0; G.snatched = 0; G.snatchDeliver = 0; G.pounds = 0; G.poundHits = 0; G.poundMaxH = 0; G.supplySaid = false; G.empSaid = false; G.snatchSaid = false; G.jam.R = G.jam.L = G.jam.S = 0; G.jamHits = 0; G.jamOrbs = 0; G.jamSaid2 = false; G.riftP = 0; G.riftE = 0; G.riftShots = 0; G.riftSaid = false; G.siphonHeal = 0; G.leechOn = 0; G.leechLatch = 0; G.leechShaken = 0; G.leechT = 0; G.leechSaid = false; G.trucks = 0; G.truckHits = 0; G.truckE = 0; G.roadkill = 0; G.corrStacks = 0; G.corrBonus = 0; G.boltSaid = false; G.hornHintSaid = false; G.heraldSaid = false; G.bolts = 0; G.boltLocks = 0; G.boltHits = 0; G.boltDodged = 0; G.boltE = 0; G.boltRod = 0; G.rodZaps = 0; G.rodsUsed = 0; G.horns = 0; G.hornBlocked = 0; G.rallyHits = 0; G.leapSaid = false; G.leapDownSaid = false; G.flareSaid = false; G.leaps = 0; G.leapDowned = 0; G.leapHits = 0; G.flares = 0; G.flareT = 0; G.flareE = 0; G.needleBursts = 0; G.ramSaid = false; G.ramStunSaid = false; G.quakeSaid = false; G.ramCharges = 0; G.ramHits = 0; G.ramStuns = 0; G.ramBlocked = 0; G.quakes = 0; G.fisT = 0; G.ricochets = 0; G.ricoSeek = 0; G.defl = []; G.deflected = 0; G.magnetOn = 0; G.scrapDrops = 0; G.pmBlown = 0; G.deflDown = 0; G.magSaid = false; G.deflSaid = false; G.holoSpawned = 0; G.holoPopped = 0; G.stuckN = 0; G.holoSaid = false; G.bombsDropped = 0; G.windSaid = false; G.bombSaid = false; G.frozeSaid = false; G.holeSaid = false; G.spotSaid = false; G.twistSaid = false; G.blinkSaid = false; G.gridSaid = false; G.hiveSaid = false; G.levSaid = false; G.levSwimSaid = false; G.smokeN = 0; G.levBreaches = 0; G.meteorSaid = false; G.wadeSaid = false; G.tether = null; G.blinkInv = 0; G.eelSaid = false; G.jetSaid = false; G.train = null; G.hornSaid = false; G.wing = null; G.core = null; G.friends.length = 0;
  for (const e of G.enemies) e.remove ? e.remove() : null;
  G.enemies.length = 0; G.shots.length = 0; G.queue.length = 0; clearMinis(); clearMines(); snipeSaid = false; G.mendSaid = false; G.mineSaid = false; G.jamSaid = false; G.jammed = null; clearZones();
  for (const k of G.pickups) scene.remove(k.o);
  G.pickups.length = 0;
  sweepGone();
}

function newGame() {
  run.late = null;
  clearWorld();
  arenaKey = ''; ensureArena();   // rebuild so barrels and props are fresh
  G.diff = { key: cfg.diff, ...DIFFS[cfg.diff] };
  if (modOn('elite')) G.diff.hp *= 1.3;
  G.noRepair = modOn('nofix');
  { const keepR = cfg.R; if (MISSIONS[cfg.mission].gorge) cfg.R = 'blade'; makePlayer(); cfg.R = keepR; }   // the gorge is a blade mission; your loadout is kept
  if (modOn('glass')) { G.player.maxHp = Math.round(G.player.maxHp * 0.6); G.player.hp = G.player.maxHp; }
  Object.assign(G.stats, { shots: 0, hits: 0, kills: 0, dmgTaken: 0, dmgDealt: 0, blocked: 0, fb: null, braced: 0, braces: 0, reclaim: 0, djumps: 0, dodged: 0, bulked: 0, aegis: 0, nanite: 0, react: 0, reactCut: 0, anchored: 0, anchors: 0, thermal: 0, swarm: 0, cmdSaved: 0 });   // frame / part tallies too
  G.ctRun = { k: {}, all: 0, boss: 0 };   // daily contract progress for this run
  const M = MISSIONS[cfg.mission];
  G.echoLo = setEcho({ R: cfg.R, L: cfg.L, S: cfg.S, frame: myFrame(), parts: myParts(), pattern: myPattern() });
  PHYS.g = M.grav || 1; PHYS.grip = M.grip || 1; if (M.ice) startIce(); if (M.wind) startWind(); G.glare = !!M.glare; if (M.cranes) startCranes(M.cranes); if (M.quake) startQuakes(); if (M.flare) startFlares(); if (M.thunder) startThunder(STORM_RODS); if (M.highway) startTraffic(); if (M.rift) startRifts(); if (M.supply) startSupply(); if (M.fog) startFog(); if (M.depot) startDepots(); if (M.salvage) startSalvage(); if (M.fortify) startFort(); if (M.lane) startLane(); G.meteorOn = !!M.meteors; if (M.acid) startAcid(M.acid); if (M.twisters) startTwisters(M.twisters); G.acidSaid = false; G.fenceSaid = false; G.linkSaid = false; if (tide) { tide.y = tide.yT = M.tide[0]; WATER.y = tide.y; } if (M.ascend) setStage(0, true); clearWells(); G.eruptT = 8; G.freezes = 0; G.lavaT = 0; G.eruptions = 0; G.burrowUps = 0;
  if (M.defense) {
    G.core = new Reactor(scene, new V3(0, 0, 0), M.coreHp); G.friends.push(G.core);
    G.player.pos.set(0, 0, 22);
  }
  if (M.lane) {
    G.core = new Reactor(scene, new V3(LANE.home[0], 0, LANE.home[1]), M.coreHp); G.core.label = T_('基地'); G.friends.push(G.core);
    G.player.pos.set(LANE.home[0] - 24, 0, 0); cam.yaw = Math.PI / 2; G.player.aimYaw = cam.yaw;
  }
  if (M.maze) startMaze();
  if (M.glad) { startGlad(); G.player.pos.set(0, 0, -66); }
  if (M.hotfuse) startFuse();
  if (M.polar) { startPolar(); showHint(T_('按 X 切换红 / 蓝极性 · 同色的子弹会被你吸收 · 打异色的敌机伤害更高'), 4.5); }
  document.body.classList.toggle('polarmode', !!M.polar);
  if (M.turf) { startTurf(); G.player.pos.set(0, 0, -70); turfGarrison(); }
  if (M.meltdown) { startAtom(); G.player.pos.set(-30, 0, -96); atomGarrison(); }
  if (M.creep) { G.core = new Reactor(scene, new V3(0, 0, 0), M.coreHp); G.core.label = T_('净化塔'); G.core.foeW = 1.8; G.core.foeWAir = 1.8; G.core.foeWBoss = 4; G.friends.push(G.core); G.player.pos.set(0, 0, 24); startBio(); creepGarrison(); }
  if (M.tsunami) { startTsunami(); G.player.pos.set(40, 0, 0); cam.yaw = Math.PI / 2; G.player.aimYaw = cam.yaw; tsunamiGarrison(); }
  if (M.beast) { G.player.pos.set(0, 0, -10); cam.yaw = 0; G.player.aimYaw = 0; }
  if (M.tloop) { startTLoop((lo) => new Mech(scene, mctx, { palette: cfg.palette, frame: myFrame(), parts: myParts(), pattern: myPattern(), cosmetic: true, loadout: lo, yaw: 0, hpMul: TLOOP.ghostHp })); G.player.pos.set(0, 0, -10); cam.yaw = 0; G.player.aimYaw = 0; tlGarrison(); }
  if (M.liberate) { startJail(); libGarrison(); }
  if (M.wanted) { startWanted(); wantedGarrison(); showHint(T_('你被通缉了 · 击毁追兵赚赏金 · 甩开视线或躲进蓝色停车棚可以降低星级'), 4.5); }
  if (M.ball) { G.player.pos.set(64, 0, 0); cam.yaw = Math.PI / 2; G.player.aimYaw = cam.yaw; startBall(); ballGarrison(); showHint(T_('朝能量球开火把它推向西边的红色球门 · 冲过去撞球就是大脚射门 · 别让带球机把球带到你身后的青色球门'), 5); }
  if (M.collapse) { startShatter(); G.player.pos.set(0, 0, 70); cam.yaw = 0; G.player.aimYaw = 0; showHint(T_('脚下的石板会塌 · 发红光的马上坠落 · 蓝色石板永不坠落'), 4.5); }
  if (M.club) { startClub(); showHint(T_('128 BPM · 准星随节拍跳动 · 踩着节拍命中伤害 ×1.3，律动满了进入 FEVER · 按住扳机不放只能维持律动，跟着节拍点射'), 6); }
  if (M.cave) { startCave(); showHint(T_('洞顶只有 22 m · 爆炸会震落水晶钟乳石，地上的红圈就是落点 · 射中钟乳石能把它打下来砸敌人'), 5); }
  if (M.still) { startStill(); showHint(T_('你不动，敌人的时间就几乎停下 · 移动、冲刺和开火都会让时间流动'), 5); }
  if (M.inferno) { startFire(); showHint(T_('城区起火了 · 靠近燃烧的楼房会自动喷冷却剂，烧毁 9 座就失守'), 4.5); }
  if (M.hill) { startHill(); hillGarrison(); showHint(T_('站进金色的王座高地得分 · 圈里有敌人时谁都不得分 · 先到 100 分'), 4.5); }
  if (M.heatwave) { startHeatwave(); G.player.pos.set(HEATW.pools[0][0], 0, HEATW.pools[0][1] + 3); cam.yaw = 0; G.player.aimYaw = 0; heatGarrison(); }
  if (M.blackout) { startBlackout(); G.player.pos.set(0, 0, 150); cam.yaw = 0; G.player.aimYaw = 0; blackoutGarrison(); }
  if (M.topple) { startTopple(); G.player.pos.set(70, 0, 150); cam.yaw = 0; G.player.aimYaw = 0; toppleGarrison(); }
  if (M.lens) { startLens(); G.player.pos.set(80, 0, 140); cam.yaw = 0; G.player.aimYaw = 0; lensGarrison(); }
  if (M.hunted) { startHunted(); G.player.pos.set(0, 0, 30); cam.yaw = 0; G.player.aimYaw = 0; hunGarrison(); }
  if (M.aerie) { startAerie(); G.player.pos.set(0, 0, 20); cam.yaw = 0; G.player.aimYaw = 0; aerGarrison(); }
  if (M.singularity) { startBH(); G.player.pos.set(0, 0, 132); cam.yaw = 0; G.player.aimYaw = 0; bhGarrison(); }
  if (M.ctf) { startCTF(); G.player.pos.set(0, 0, 126); cam.yaw = 0; G.player.aimYaw = 0; ctfGarrison(); }
  if (M.factory) { startFactory(); G.player.pos.set(0, 0, 30); cam.yaw = 0; G.player.aimYaw = 0; factoryGarrison(); }
  if (M.decap) { startDecap(); G.player.pos.set(0, 0, 116); cam.yaw = 0; G.player.aimYaw = cam.yaw; decapGarrison(); }
  if (M.sabot) { startSabot(); G.player.pos.set(0, 0, 112); cam.yaw = 0; G.player.aimYaw = cam.yaw; sabotGarrison(); }
  if (M.rescue) { startEvac(); G.player.pos.set(EVAC.pad[0] + 16, 0, EVAC.pad[1] + 18); cam.yaw = 0.7; G.player.aimYaw = cam.yaw; }
  if (M.sky) { startSky(); G.player.pos.set(0, 0, 8); cam.yaw = 0; G.player.aimYaw = 0; }
  if (M.pursuit) { startPursuit(); G.player.pos.set(-136, 0, -30); cam.yaw = Math.atan2(-16, 30); G.player.aimYaw = cam.yaw; }
  if (M.lance) { startLance(); G.player.pos.set(0, 0, -20); cam.yaw = 0; G.player.aimYaw = 0; }
  if (M.beacon) {
    startBeacon(); const [gx, gz] = BEACON_GATES[0], [hx, hz] = BEACON_GATES[BEACON.n - 1], dl = Math.hypot(gx - hx, gz - hz);
    G.player.pos.set(gx - (gx - hx) / dl * 26, 0, gz - (gz - hz) / dl * 26); cam.yaw = Math.atan2(-(gx - hx), -(gz - hz)); G.player.aimYaw = cam.yaw;
  }
  if (M.skyship) {
    G.core = new Skyship(scene, M.coreHp); G.friends.push(G.core);
    G.player.pos.set(G.core.pos.x - 14, 0, G.core.pos.z + 18); cam.yaw = Math.atan2(14, -18); G.player.aimYaw = cam.yaw;
    showHint(T_('护送飞艇绕城航行 · 登舰钩钩住船体后会钻孔，9 秒后爆破，看到就打'), 5);
  }
  if (M.convoy) {
    G.core = new Convoy(scene, M.path, M.coreHp); G.friends.push(G.core);
    G.player.pos.set(M.path[0][0] + 6, 0, M.path[0][1] - 9); cam.yaw = -Math.PI / 2; G.player.aimYaw = cam.yaw;
  }
  G.od = { k: 0, t: 0, ringT: 0, dur: OD.dur + (chipOn('cap') ? 3 : 0) }; G.odGain = (chipOn('cap') ? 1.4 : 1) * (G.player.frame.od || 1); G.hurtAt = -99; G.nanBank = 0; G.aegisSaid = false; G.reactT = -99; G.swarmT = 3; G.rageFxT = 0;
  G.rl = M.endless ? newRun(G.player) : null; run.draftT = 0;
  if (G.xp && G.xp.node) xpReplay();
  $('coreName').textContent = G.core ? (M.creep ? T_('净化塔 PURIFIER') : M.skyship ? T_('飞艇 SKYSHIP') : M.convoy ? T_('运输车 CONVOY') : M.lane ? T_('基地 HQ') : T_('反应堆 REACTOR')) : '';
  if (wingOn()) { G.wing = new Wingman(scene, mctx, cfg.palette === 'kestrel' ? 'vanguard' : 'kestrel'); G.friends.push(G.wing); }
  aceReset(); run.range = !!M.range; G.range = null; if (!M.range) rangeMarks(false); run.duel = !!M.duel; run.duelQ = M.duel ? duelOrder() : []; run.coreLost = false; run.trainLost = false; run.depotLost = false; run.salvage = !!M.salvage; run.quota = M.quota || 0; run.fortify = !!M.fortify; run.hackSaid = false; run.decap = !!M.decap; run.dcT = 16; run.dcN = 0; run.vipLost = false; run.dcWarn = 0; run.sabot = !!M.sabot; run.sbT = 14; run.sbN = 0; run.sbBoss = false; run.orbLost = false; run.sbWarn = 0; run.rescue = !!M.rescue; run.rsT = 10; run.rsN = 0; run.rsCap = 5; run.rsBoss = false; run.civLost = false; run.sky = !!M.sky; run.skyW = 0; run.skyBreak = 5; run.skyT = 16; run.skyB = 12; run.cityLost = false; run.pursuit = !!M.pursuit; run.prsT = 10; run.prsN = 0; run.dataLost = false; run.lance = !!M.lance; run.factory = !!M.factory; run.ctf = !!M.ctf; run.beh = !!M.beast; run.bhT = 25; run.bhSq = 0; run.bhOn = false; run.tloop = !!M.tloop; run.tlT = 30; run.tlSq = 0; run.heatwave = !!M.heatwave; run.hwT = 36; run.hwSq = 0; run.lens = !!M.lens; run.lnT = 22; run.lnSq = 0; run.topple = !!M.topple; run.tpT = 20; run.tpSq = 0; run.blackout = !!M.blackout; run.bkT = 18; run.bkSq = 0; run.bkEnv = null; run.liberate = !!M.liberate; run.lbT = 20; run.lbSq = 0; run.lbBoss = false; run.ball = !!M.ball; run.collapse = !!M.collapse; run.inferno = !!M.inferno; run.fireLost = false; run.still = !!M.still; run.stillSaid = false; run.cave = !!M.cave; run.club = !!M.club; run.skyship = !!M.skyship; run.boardSaid = false; run.bsT = 16; run.blSq = 0; run.blBoss = false; run.blBossDown = false; run.ballLost = false; run.blDrT = 6; run.blGrabSaid = false; run.blFumSaid = false; run.wanted = !!M.wanted; run.apHide = 0; run.apHideCd = 0; run.wdT = 12; run.wdSq = 0; run.wdBoss = false; run.wdBossDown = false; run.wdSqSaid = false; run.wdCoolSaid = false; run.hill = !!M.hill; run.hlT = 14; run.hlSq = 0; run.hlBoss = false; run.hillLost = false; run.hunted = !!M.hunted; run.hnT = 26; run.hnSq = 0; run.nemT = NEM.spawnT; run.aerie = !!M.aerie; run.aeSqT = 30; run.aeSq = 0; run.singularity = !!M.singularity; run.bhSqT = 22; run.bhSq = 0; run.flagLost = false; run.rpT = 7; run.sqT = 26; run.ctfSq = 0; run.raidSaid = false; run.fcT = 20; run.tsunami = !!M.tsunami; run.tsT = 18; run.tsN = 0; run.creep = !!M.creep; run.crT = 16; run.crN = 0; run.seedT = 14; run.glad = !!M.glad; run.turf = !!M.turf; run.hf = !!M.hotfuse; run.tfC = 0; run.tfT = 10; run.tfN = 0; run.tfLast = false; run.tfBoss = false; run.turfLost = false; run.gRound = -1; run.gT = 5; run.gBreak = false; run.gq = []; run.gRe = false; run.gN0 = 0; run.hypeLost = false; run.hypeMsg = ''; run.hypeMsgT = 0; run.meltdown = !!M.meltdown; run.mdT = 20; run.mdN = 0; run.blT = 10; run.meltLost = false; run.lcnT = 6; run.lcnN = 0; run.beacon = !!M.beacon; run.bcnT = 3; run.bcnN = 0; run.timeUp = false; run.lane = !!M.lane; run.laneT = 8; run.laneN = 0; run.shadeSaid = false; run.squadSaid = false; run.armorSaid = false;
  run.ring = M.storm ? { x: 0, z: 0, r: STORM.r0, x0: 0, z0: 0, r0: STORM.r0, x1: 0, z1: 0, r1: STORM.r0, t: 0, T: 1, wait: 0, outT: 0, said: false } : null; G.ring = run.ring; G.tether = null; G.blinkInv = 0; G.grapHits = 0; G.snaps = 0; G.blinks = 0; G.stormT = 0; run.tetherSaid = false;
  stormWall.visible = !!M.storm; stormNext.visible = false;
  run.extract = !!M.extract; run.dlN = 0; run.got = 0; run.evac = null; run.lateBoss = null;
  run.capture = !!M.capture; run.zones = M.capture ? makeZones(M.zones) : M.extract ? makeZones(M.zones, { R: 8, kind: 'cache' }) : []; run.up = 0; run.finalOn = false; run.trickT = 22; run.zoneWarnT = {}; run.spotC = null;
  Object.assign(run, { dropSaid: false, gauntlet: !!M.gauntlet, escort: !!M.convoy, stops: M.stops || [], driving: false, harT: 8, waitSaid: 0, wave: -1, defense: !!M.defense, coreWarnT: -99, coreLowSaid: false, breakT: 1.5, t: 0, over: false, deathT: 0, won: false, droneT: 0, cr: 0, msslT: 0, boss2: null, relayHintT: 0, waves: M.endless ? [] : M.waves, endless: !!M.endless, retreat: false });
  if (M.fortify) run.breakT = 9;
  run.coach = cfg.mission === 'drill' && cfg.diff === 'easy' && !G.xp &&
    !Object.keys(save.best).some(k => k.startsWith('drill.') && save.best[k]);
  run.lesson = 0;
  if (run.coach) run.breakT = 0.35;
  if (M.range) startRange();
  G.boss = null; G.bosses = [];
  if (M.scorp) startScorp(scorpApi);
  if (M.gorge) startGorge({ run, banner, hint: showHint, bossHp: M.bossHp || 1, repair: (k) => { const q = G.player; if (!G.noRepair) q.hp = Math.min(q.maxHp, q.hp + q.maxHp * k); }, bossBar: (n) => { $('bossName').textContent = n; $('bossBox').classList.remove('hidden'); } });
  $('bossBox').classList.add('hidden');
}

function spot(minD, maxD, air, bearing) {
  const p = run.spotC || ((run.defense || run.escort || run.skyship) && G.core ? G.core.pos : G.player.pos);
  for (let i = 0; i < 300; i++) {
    const a = bearing === undefined || i > 200 ? Math.random() * Math.PI * 2 : bearing + (Math.random() - 0.5) * 2.1, r = minD + Math.random() * (maxD - minD);
    const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    if (Math.abs(x) > ARENA - 10 || Math.abs(z) > ARENA - 10) continue;
    if (PLAT.R && Math.hypot(x, z) > PLAT.R - 12) continue;
    if (HEX.on) { const hi = hexIdx(x, z); if (hi < 0 || HEX.st[hi] !== 0) continue; }   // collapse: not over a hole or a cracking tile
    if (!air && pointInSolid(new V3(x, 1, z), 4)) continue;
    if (air) { let y = groundAt(x, z, 99) + 10 + Math.random() * 6; if (CAVE.on) y = Math.min(y, CAVE.ceil - 4); return new V3(x, y, z); }
    return new V3(x, 0, z);
  }
  return new V3((Math.random() - 0.5) * 100, air ? 15 : 0, (Math.random() - 0.5) * 100);
}
function roofSpot(minD, maxD) {
  const p = G.player.pos;
  const roofs = solids.filter((s) => s.kind === 'building' && s.max.y > 6 && s.max.y <= 15 && s.max.x - s.min.x >= 8 && !solids.some((o) => o !== s && o.min.y >= s.max.y - 0.1 && o.max.x > s.min.x && o.min.x < s.max.x && o.max.z > s.min.z && o.min.z < s.max.z));
  const ok = roofs.filter((s) => { const d = Math.hypot((s.min.x + s.max.x) / 2 - p.x, (s.min.z + s.max.z) / 2 - p.z); return d > minD && d < maxD; });
  if (!ok.length) return null;
  const s = ok[Math.floor(Math.random() * ok.length)];
  return new V3((s.min.x + s.max.x) / 2, s.max.y, (s.min.z + s.max.z) / 2);
}

const scorpApi = { banner: (...a) => banner(...a), hint: (...a) => showHint(...a), bars: (on) => $('kbars').classList.toggle('on', on) };
function startWave(i) {
  if (run.endless && !run.waves[i]) run.waves[i] = endlessWave(i);
  run.wave = i; const W = run.waves[i];
  if (run.ring) shrinkStorm(i);
  if (MISSIONS[cfg.mission] && MISSIONS[cfg.mission].ascend && i > 0) setStage(i, false);
  if (tide && MISSIONS[cfg.mission].tide) tide.yT = MISSIONS[cfg.mission].tide[Math.min(i, MISSIONS[cfg.mission].tide.length - 1)];
  if (run.endless) G.diff.hp = DIFFS[cfg.diff].hp * (1 + 0.05 * i + 0.003 * i * i) * (modOn('elite') ? 1.3 : 1);   // quadratic: draft builds snowball, the waves have to as well
  if (run.endless) G.diff.dmg = DIFFS[cfg.diff].dmg * (1 + 0.03 * Math.max(0, i - 4)) * (G.rl ? G.rl.edmg : 1);
  if (G.rl && G.rl.odStart && G.od && !(G.od.t > 0)) G.od.k = Math.min(1, G.od.k + 0.35 * G.rl.odStart);
  const S = W.spawn, R = run.defense ? 1.15 : 1;
  banner(W.title, W.sub, !!(S.boss || S.scorp || S.colossus || S.train || S.leviathan));
  sfx(S.boss ? 'alarm' : 'wave');
  // defense: the first group comes from one side; a second group follows from the opposite side
  const b0 = run.defense ? Math.atan2(G.player.pos.z, G.player.pos.x) + Math.PI * (0.5 + Math.random()) : run.escort && G.core ? G.core.heading() : undefined;
  const n0 = G.enemies.length;
  let goalZ = null;
  if (run.capture && W.at) { goalZ = attackZone(); run.spotC = goalZ.pos; }
  if (run.coach && i === 0 && S.drone >= 2) {
    // Keep the wave budget intact. Lead with two visible targets in the starting lane.
    for (const [x,z] of [[-3,48],[9,61]]) {
      const p = G.player.pos;
      new Drone(new V3(p.x+x, groundAt(p.x+x,p.z-z,99)+10, p.z-z));
    }
    spawnGroup({...S, drone:S.drone-2}, R, b0);
  } else spawnGroup(S, R, b0);
  run.spotC = null;
  if ((run.capture || run.extract) && W.zoneDef) for (const z of run.zones) {
    const m0 = G.enemies.length;
    for (let k = 0; k < (W.zoneDef.turret || 0); k++) new Turret(zoneSpot(z, 4, 8));
    for (let k = 0; k < (W.zoneDef.walker || 0); k++) new Walker(zoneSpot(z, 3, 9));
    for (const e of G.enemies.slice(m0)) { e.goalP = z.pos; e.goalR = 7; }
  }
  if (goalZ) { for (const e of G.enemies.slice(n0)) if (GROUND.has(e.kind)) { e.goalP = goalZ.pos; e.goalR = 7; } showHint(T_`敌军目标：据点 ${goalZ.name}`, 3); }
  run.late = W.late || null; run.lateT = run.t + 20; run.lateB = b0 === undefined ? undefined : b0 + Math.PI;
  for (let k = 0; k < (S.relay || 0); k++) new Relay(relaySites[k].clone());
  G.bosses = [];
  if (S.train) {
    G.boss = G.train = new Train(TRACK, S.bossHp || 1); G.bosses.push(G.boss);
    $('bossName').textContent = G.boss.B.name; $('bossBox').classList.remove('hidden');
    sfx('alarm'); sfx('horn', 60);
  }
  if (S.leviathan) {
    G.boss = new Leviathan(spot(70, 100), S.bossHp || 1); G.bosses.push(G.boss);
    $('bossName').textContent = G.boss.B.name; $('bossBox').classList.remove('hidden');
    sfx('alarm');
  }
  if (S.scorp) {
    if (!G.scorp) startScorp(scorpApi);
    const q = G.player.pos, l = Math.hypot(q.x, q.z); G.boss = new Antares(l > 40 ? new V3(q.x * (1 - 74 / l), 0, q.z * (1 - 74 / l)) : new V3(q.x, 0, q.z - 74), S.bossHp || 1); G.bosses.push(G.boss);
    $('bossName').textContent = G.boss.B.name; $('bossBox').classList.remove('hidden');
    sfx('alarm');
  }
  if (S.colossus) {
    G.boss = new Colossus(spot(110, 140), S.bossHp || 1); G.bosses.push(G.boss);
    $('bossName').textContent = G.boss.B.name; $('bossBox').classList.remove('hidden');
    sfx('alarm');
  }
  if (S.boss) {
    G.boss = new Boss(spot(90 * R, 120 * R), mctx, S.boss, S.bossHp || 1); G.bosses.push(G.boss);
    run.boss2 = S.boss2 ? { type: S.boss2, hp: S.bossHp || 1, t: 0 } : null;   // the second boss drops in mid-fight
    $('bossName').textContent = BOSSES[S.boss].name;
    $('bossBox').classList.remove('hidden');
  }
  if (S.duel) {
    const names = [];
    for (let k = 0; k < S.duel; k++) {
      const id = run.duelQ.length ? run.duelQ.shift() : duelOrder()[0], A = ACES[id];
      const e = new Boss(spot(80, 110), mctx, id, S.duelHp || 1);
      e.dmgK = S.duelDmg || 1; G.bosses.push(e); if (!G.boss) G.boss = e;
      if (!save.aceSeen) save.aceSeen = {};
      save.aceSeen[id] = true; names.push(A.short);
      fx.ring(e.mech.pos.clone(), null, 2, 14, 0.6, 0xffd040);
      if (k === 0) banner(T_('王牌出击 · ') + names.join(' · '), A.trait, true);
    }
    writeSave();
    if (names.length > 1) banner(T_('王牌出击 · ') + names.join(' · '), T_('两名王牌同时出击'), true);
    $('bossName').textContent = names.join(' · '); $('bossBox').classList.remove('hidden');
    sfx('alarm');
  }
}

// dropships enter from outside the arena, staggered by distance
function dropEntry(k, b) {
  const a = (b === undefined ? Math.random() * 6.28 : b) + (Math.random() - 0.5) * 1.4, r = ARENA + 30 + k * 45;
  return new V3(Math.cos(a) * r, 46 + Math.random() * 6, Math.sin(a) * r);
}
G.onDrop = (at, cg, ds, crashed) => {
  const ring = (i, n, r) => { const a = i / n * 6.283 + Math.random() * 0.5; const p = new V3(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r); return pointInSolid(new V3(p.x, 1, p.z), 3) ? at.clone() : p; };
  if (cg.boss) {
    const b = new Boss(at.clone(), mctx, cg.boss, cg.hp || 1);
    if (crashed) b.hp = b.maxHp * 0.7;
    G.boss = b; G.bosses = (G.bosses || []).concat([b]);
    $('bossName').textContent = BOSSES[cg.boss].name; $('bossBox').classList.remove('hidden');
    banner(crashed ? T_('暴君从残骸中走出') : T_('头目着陆'), crashed ? T_`${BOSSES[cg.boss].name} · 带伤出场（70%）` : BOSSES[cg.boss].name, true); sfx('alarm');
    fx.trauma = Math.min(1, fx.trauma + 0.6);
    return;
  }
  let i = 0; const n = Object.values(cg).reduce((a, v) => a + v, 0);
  for (let k = 0; k < (cg.walker || 0); k++) new Walker(ring(i++, n, 4));
  for (let k = 0; k < (cg.bulwark || 0); k++) new Bulwark(ring(i++, n, 4));
  for (const t of Object.keys(RAIDERS)) for (let k = 0; k < (cg[t] || 0); k++) new Boss(ring(i++, n, 4), mctx, t, 1);
  for (let k = 0; k < (cg.drone || 0); k++) { const p = ring(i++, n, 3); p.y = 10; new Drone(p); }
  for (let k = 0; k < (cg.sapper || 0); k++) { const p = ring(i++, n, 3); p.y = 11; new Sapper(p); }
  for (let k = 0; k < (cg.crawler || 0); k++) new Crawler(ring(i++, n, 3));
};
G.onSpot = (e) => { if (!G.spotSaid) { G.spotSaid = true; showHint(T_('被探照灯照到了 · 炮弹会落在你脚下的红圈 · 躲到掩体后挡住灯光、用干扰弹，或打掉灯塔头部的探照灯'), 4.5); } };
G.onDeflDown = (f) => { if (!G.deflSaid) { G.deflSaid = true; showHint(T_('偏导场过载 · 3 秒内实弹能打进去 · 持续射击会让磁场过载，贴进磁场里开火也不会被推偏'), 4.5); } };
G.onTally = (k) => { save.tally[k] = (save.tally[k] || 0) + 1; };
G.onSquad = (n) => { if (!run.squadSaid) { run.squadSaid = true; showHint(T_('友军坦克出发了 · 它们会沿兵线推进，攻击防御塔'), 3); } };
G.onArmor = () => { if (!run.armorSaid) { run.armorSaid = true; showHint(T_('防御塔装甲很厚 · 友军坦克在旁边时才能打出全额伤害 · 掩护坦克推进'), 4); } };
G.onCitadelOpen = () => { fx.trauma = Math.min(1, fx.trauma + 0.5); };
G.onFortWork = (k) => { G.onTally('build'); sfx('wave'); showHint(k === 'build' ? T_('炮台已建成 · 它会自动射击敌机') : k === 'up' ? T_('炮台已升级 · 耐久提升、射速加快、加装导弹') : T_('炮台已修复'), 2.5); };
G.onFortLost = () => { showHint(T_('一座炮台被摧毁 · 基座空出来了，可以重建'), 3); };
G.onHackGo = () => { if (!run.hackSaid) { run.hackSaid = true; showHint(T_('劫控机飞向你的炮台 · 炮台看不见它，击落它'), 4); } };
G.onHackStart = () => { banner('HIJACK', T_('劫控机正在入侵炮台 · 2 秒内打断它'), true); };
G.onFortHack = () => { banner(T_('炮台被劫持'), T_('它在向你开火 · 击落劫控机即可夺回'), true); sfx('warn'); };
G.onFortFree = () => { showHint(T_('炮台已夺回'), 2); };
G.onHackBreak = () => { showHint(T_('入侵被打断'), 1.6); };
G.onSalvDeliver = (n) => { G.onTally('salvage'); if (n === 1) showHint(T_('核心已交付 · 继续击毁敌机回收核心'), 3); };
G.onSalvPick = (n) => { if (n === 1 && !run.salvPickSaid) { run.salvPickSaid = true; showHint(T_('拾取了回收核心 · 带回中央回收台（雷达上的绿圈）· 最多带 4 个，带得越多越慢'), 5); } };
G.onSalvKnock = () => { showHint(T_('重击打掉了一个核心 · 捡回来'), 2); };
G.onScavSteal = () => { banner('STOLEN', T_('拾荒者偷走了一个核心 · 击落它就会掉出来'), true); };
G.onScavExit = (e) => { if (e.load > 0) showHint(T_`拾荒者带着 ${e.load} 个核心飞向地图边缘 · 拦住它`, 3); };
G.onScavEscape = (e, n) => { if (n > 0) banner('LOST', T_`拾荒者带走了 ${n} 个核心`, true); };
G.onPlant = (t) => { banner('CHARGE', T_('油罐上被装了炸药 · 16 秒后爆炸 · 站到旁边 2 秒拆除'), true); if (!G.plantSaid) { G.plantSaid = true; showHint(T_('雷达上闪红的方块是炸药 · 落到它 5 m 内站 2 秒就能拆除（悬空 6 m 以上不算）'), 5); } };
G.onDefuse = () => { banner('DEFUSED', T_('炸药已拆除')); };
G.onTankLost = () => { const D = G.depot; banner('TANK LOST', T_`一座油罐被炸毁 · 剩余 ${D.tanks.filter((t) => t.alive).length}/${D.tanks.length}`, true); };
G.onLamp = (n, N) => { banner('LAMP', n >= N ? T_('雾灯全部点亮 · 港口的雾散开了') : T_`雾灯 ${n}/${N} · 雾气退后、灯下 60 m 的敌机显示在雷达上`); };
G.onLurk = (e) => { if (!G.lurkSaid && state === 'play') { G.lurkSaid = true; showHint(T_('货箱醒了——那是伏击者 · 离它 34 m 以上它会重新缩回箱子里 · 看见闪红光的货箱就先开火'), 4); } };
G.onSupply = () => { if (!G.supplySaid) { G.supplySaid = true; showHint(T_('补给箱正在伞降 · 地面金圈是落点 · 抢在敌人之前碰到它'), 4); } };
G.onCrate = (k) => { banner('SUPPLY', k === 'repair' ? T_('补给 · 修理 +35%') : k === 'od' ? T_('补给 · 超载 +50%') : T_('补给 · 伤害强化 15 秒')); };
G.onEmpower = (e) => { if (!G.empSaid && state === 'play') { G.empSaid = true; showHint(T_('一台敌机抢到了补给 · 金圈标记的敌机血量 ×1.5、伤害 ×1.4 · 优先解决它'), 4); } };
G.onSnatch = () => { if (!G.snatchSaid) { G.snatchSaid = true; showHint(T_('抢夺机抓走了补给箱 · 它要把箱子送给同伴 · 打爆它箱子就会掉下来'), 4); } };
G.onJam = (k) => { if (!G.jamSaid2) { G.jamSaid2 = true; showHint(T_('武器槽被缴械机锁死 4 秒 · 紫色光球会慢慢追你，侧向急闪就能甩开'), 4); } };
G.onJamOrb = (sh) => { sh.react = Math.random() < 0.5; };
G.onRift = () => { if (!G.riftSaid) { G.riftSaid = true; showHint(T_('穿过了传送门 · 同色的两扇门相连 · 子弹也能穿门，隔门开火打远处的敌人'), 4); } };
G.onRiftMove = () => { if (state === 'play') showHint(T_('传送门换位置了'), 2); };
G.onRiftSpawn = (p) => { if (state !== 'play' || !run || run.over) return; if (Math.random() < 0.6) { for (let j = 0; j < 3; j++) new Crawler(new V3(p.x + (Math.random() - 0.5) * 4, 0, p.z + (Math.random() - 0.5) * 4)); } else new Walker(new V3(p.x, 0, p.z)); };
G.onLeech = () => { if (!G.leechSaid) { G.leechSaid = true; showHint(T_('寄生体扑到背上了 · 它在吸你的能量 · 急闪（Shift）把它们全甩下去'), 4); } };
G.onBolt = (k) => { if (k === 'strike') storm.k = 1; else if (k === 'lock' && !G.boltSaid) { G.boltSaid = true; showHint(T_('雷击锁定 · 1.4 秒后闪电劈下 · 立刻落地，或躲进避雷塔的蓝色圈里'), 4); } };
G.onFlare = () => { if (!G.flareSaid) { G.flareSaid = true; showHint(T_('耀斑警报 · 3 秒后烈日灼烧一切不在阴影里的机甲 · 看地上的影子，躲到建筑背光的一侧（悬空太高也会暴露）'), 5); } };
G.onQuake = () => { if (!G.quakeSaid) { G.quakeSaid = true; showHint(T_('地震要来了 · 地裂会沿橙色线喷发（站在地面上才会被烧，悬空能躲）· 碎石落在红圈里'), 4.5); } };
G.onMagnet = (c) => { if (!G.magSaid) { G.magSaid = true; showHint(T_('电磁吊在通电 · 38 m 内的机甲会被吸到磁盘下，断电后废铁砸下（红圈）· 推进逃开，或者把敌人引过去'), 5); } };
G.onHolo = (e) => { if (!G.holoSaid) { G.holoSaid = true; showHint(T_('幻象机投出了全息无人机和两个镜像分身 · 幻象一碰就碎、子弹无害 · 真身躲在太阳方向 · 声呐能把幻象全部照没'), 5); } };
G.onWindShift = () => { G.windShiftT = 3; if (!G.windSaid) { G.windSaid = true; showHint(T_('风向 3 秒后改变 · 右上角箭头是风吹去的方向 · 空中被吹得最厉害，火箭和炮弹也会顺风偏'), 4.5); } };
G.onBombRun = (e) => { if (!G.bombSaid && e.tg() === G.player) { G.bombSaid = true; showHint(T_('飞艇在头顶投弹 · 红圈是每颗炸弹的落点，炸弹会顺风飘 · 侧向闪开或者打掉它'), 4); } };
G.onFrozen = () => { if (!G.frozeSaid) { G.frozeSaid = true; showHint(T_('被冻住了 · 冰弹会叠加寒冷，叠满就冻结 1 秒 · 躲开淡蓝色冰弹，或用冰墙挡住寒霜炮'), 4.5); } };
G.onHole = () => { if (!G.holeSaid) { G.holeSaid = true; showHint(T_('掉进冰窟了 · 冰水持续扣装甲并减速 · 看到冰面裂纹和红圈就跳开，悬停也能越过'), 4.5); } };
G.onBlink = (e) => { if (!G.blinkSaid && e.lockOn === G.player) { G.blinkSaid = true; showHint(T_('闪影 · 地上的紫红圈就是它要瞬移到的位置 · 转身对准，或在它现身前急闪离开 · 开火后它会停顿片刻'), 4.5); } };
G.onHive = (e) => { if (!G.hiveSaid && G.player && e.c.distanceTo(G.player.pos) < 110) { G.hiveSaid = true; showHint(T_('蜂巢 · 一次放出六架自爆无人机 · 优先打掉蜂巢，蜂群用高射炮或范围武器清'), 4.5); } };
G.onFence = (e) => { if (!G.fenceSaid && G.player && e.c.distanceTo(G.player.pos) < 90) { G.fenceSaid = true; showHint(T_('激光栅栏 · 两台栅栏机之间的红线马上横扫过来 · 起跳或推进越过它，绕到端头，或击毁其中一台'), 4.5); } };
G.onFenceLink = () => { if (!G.linkSaid) { G.linkSaid = true; showHint(T_('落单的栅栏机和另一台重新组网了'), 3); } };
G.onDropWarn = () => { if (!run.dropSaid) { run.dropSaid = true; showHint(T_('运输机正在降落投放 · 舱门打开前击落它，货物一起报废'), 3.5); } };

function spawnGroup(S, R = 1, b) { const n0 = G.enemies.length; spawnGroup0(S, R, b); spawnFx(G.enemies.slice(n0)); }   // arrivals beam / warp in
function spawnGroup0(S, R = 1, b) {
  for (let k = 0; k < (S.turret || 0); k++) new Turret((Math.random() < 0.45 && roofSpot(50, 150)) || spot(55, 140));
  for (let k = 0; k < (S.drone || 0); k++) new Drone(spot(70 * R, 140 * R, true, b));
  for (let k = 0; k < (S.walker || 0); k++) new Walker(spot(95 * R, 140 * R, false, b));
  for (let k = 0; k < (S.bulwark || 0); k++) new Bulwark(spot(95 * R, 130 * R, false, b));
  for (let k = 0; k < (S.gunship || 0); k++) new Gunship(spot(110 * R, 150 * R, true, b));
  for (let k = 0; k < (S.stalker || 0); k++) new Stalker(spot(80 * R, 130 * R, false, b));
  for (let k = 0; k < (S.mender || 0); k++) new Mender(spot(90 * R, 140 * R, true, b));
  for (let k = 0; k < (S.sapper || 0); k++) new Sapper(spot(90 * R, 140 * R, true, b));
  for (let k = 0; k < (S.jammer || 0); k++) new Jammer(spot(70 * R, 110 * R, true, b));
  for (let k = 0; k < (S.howitzer || 0); k++) new Howitzer(spot(115 * R, 150 * R, false, b));
  for (let k = 0; k < (S.warden || 0); k++) new Warden(spot(80 * R, 105 * R, false, b));
  for (let k = 0; k < (S.burrower || 0); k++) new Burrower(spot(60 * R, 100 * R, false, b));
  for (let k = 0; k < (S.grappler || 0); k++) new Grappler(spot(70 * R, 115 * R, true, b));
  for (let k = 0; k < (S.eel || 0); k++) new Eel(spot(60 * R, 100 * R, true, b));
  for (let k = 0; k < (S.shade || 0); k++) new Shade(spot(90 * R, 130 * R, true, b));
  for (let k = 0; k < (S.hijack || 0); k++) new Hijacker(spot(80 * R, 120 * R, true, b));
  for (let k = 0; k < (S.scav || 0); k++) new Scav(spot(80 * R, 130 * R, true, b));
  for (let k = 0; k < (S.planter || 0); k++) new Planter(spot(95 * R, 150 * R, false, b));
  for (let k = 0; k < (S.dazzler || 0); k++) new Dazzler(spot(55, 85, true, b));
  for (let k = 0; k < (S.pulsar || 0); k++) new Pulsar(spot(60 * R, 100 * R, false, b));
  for (let k = 0; k < (S.forklift || 0); k++) new Forklift(spot(50 * R, 90 * R, false, b));
  for (let k = 0; k < (S.swapper || 0); k++) new Swapper(spot(50, 85, true, b));
  for (let k = 0; k < (S.seeder || 0); k++) new Seeder(spot(50 * R, 90 * R, false, b));
  for (let k = 0; k < (S.bloater || 0); k++) new Bloater(spot(60, 95, true, b));
  for (let k = 0; k < (S.adaptor || 0); k++) new Adaptor(spot(50 * R, 90 * R, false, b));
  for (let k = 0; k < (S.sprayer || 0); k++) new Sprayer(spot(60 * R, 100 * R, false, b));
  for (let k = 0; k < (S.scrambler || 0); k++) new Scrambler(spot(55 * R, 85 * R, true, b));
  for (let k = 0; k < (S.dyad || 0); k++) spawnDyads(spot(60 * R, 90 * R, true, b));
  for (let k = 0; k < (S.raptor || 0); k++) new Raptor(spot(45 * R, 75 * R, false, b), false);
  for (let k = 0; k < (S.gyro || 0); k++) new Gyro(spot(45 * R, 75 * R, false, b));
  for (let k = 0; k < (S.swatter || 0); k++) new Swatter(spot(50 * R, 80 * R, true, b));
  for (let k = 0; k < (S.reviver || 0); k++) new Reviver(spot(60, 95, true, b));
  for (let k = 0; k < (S.weaver || 0); k++) new Weaver(spot(55 * R, 90 * R, false, b));
  for (let k = 0; k < (S.launcher || 0); k++) new Launcher(spot(70 * R, 110 * R, false, b));
  for (let k = 0; k < (S.torcher || 0); k++) new Torcher(spot(60 * R, 110 * R, false, b));
  for (let k = 0; k < (S.anchor || 0); k++) new Anchor(spot(70 * R, 120 * R, false, b));
  for (let k = 0; k < (S.engineer || 0); k++) new Engineer(spot(80 * R, 130 * R, false, b));
  for (let k = 0; k < (S.lurker || 0); k++) new Lurker(spot(30 * R, 90 * R, false, b));
  for (let k = 0; k < (S.snatcher || 0); k++) new Snatcher(spot(70 * R, 120 * R, false, b));
  for (let k = 0; k < (S.disarmer || 0); k++) new Disarmer(spot(70 * R, 115 * R, true, b));
  for (let k = 0; k < (S.leech || 0); k++) new Leech(spot(70 * R, 120 * R, true, b));
  for (let k = 0; k < (S.herald || 0); k++) new Herald(spot(80 * R, 120 * R, false, b));
  for (let k = 0; k < (S.leaper || 0); k++) new Leaper(spot(70 * R, 115 * R, false, b));
  for (let k = 0; k < (S.rammer || 0); k++) new Rammer(spot(80 * R, 125 * R, false, b));
  for (let k = 0; k < (S.deflector || 0); k++) new Deflector(spot(40 * R, 70 * R, true, b));
  for (let k = 0; k < (S.mirage || 0); k++) new Mirage(spot(45 * R, 80 * R, true, b));
  for (let k = 0; k < (S.blimp || 0); k++) new Airship(spot(60 * R, 110 * R, true, b));
  for (let k = 0; k < (S.frost || 0); k++) new Frostcaster(spot(55 * R, 100 * R, false, b));
  for (let k = 0; k < (S.watch || 0); k++) new Watchtower(spot(55 * R, 110 * R, false, b));
  for (let k = 0; k < (S.blinker || 0); k++) new Blinker(spot(60 * R, 100 * R, true, b));
  for (let k = 0; k < (S.hive || 0); k++) new Hive(spot(70 * R, 110 * R, true, b));
  for (let k = 0; k < (S.prism || 0); k++) new Prism(spot(80 * R, 130 * R, false, b));
  for (let k = 0; k < (S.fencer || 0); k++) { const s0 = spot(75 * R, 125 * R, true, b), a = new Fencer(s0); new Fencer(new V3(s0.x + 12, s0.y, s0.z + 4), a); }   // fencers come in linked pairs
  for (let k = 0; k < (S.skimmer || 0); k++) new Skimmer(spot(80 * R, 135 * R, false, b));
  for (let k = 0; k < (S.splitter || 0); k++) new Splitter(spot(75 * R, 125 * R, false, b), 0);
  for (let k = 0; k < (S.shatterer || 0); k++) new Shatterer(spot(50 * R, 85 * R, true, b));
  for (let k = 0; k < (S.firebug || 0); k++) new Firebug(spot(70 * R, 120 * R, true, b));
  for (let k = 0; k < (S.metronome || 0); k++) new Metronome(spot(55 * R, 95 * R, true, b));
  for (let k = 0; k < (S.dancer || 0); k++) new Dancer(spot(50 * R, 90 * R, false, b));
  for (let k = 0; k < (S.screecher || 0); k++) { const q = spot(55 * R, 105 * R, true, b); q.y = CAVE.on ? CAVE.ceil - 2 : q.y + 6; new Screecher(q); }
  for (let k = 0; k < (S.boarder || 0); k++) { const q = spot(80 * R, 130 * R, true, b); q.y = Math.max(q.y, 30); new Boarder(q); }
  for (let k = 0; k < (S.jet || 0); k++) { const a = (b === undefined ? Math.random() * 6.28 : b) + (Math.random() - 0.5) * 2, r = 230 + k * 30; new Jet(new V3(Math.cos(a) * r, 50, Math.sin(a) * r)); }
  const drops = (S.drops || []).concat(Array.from({ length: S.dropship || 0 }, () => ({ walker: 2 })));
  drops.forEach((cg, k) => new Dropship(dropEntry(k, b), cg, false));
  if (S.dropBoss) new Dropship(dropEntry(drops.length + 0.5, b), { boss: S.dropBoss, hp: S.bossHp || 1 }, true);
  for (let k = 0; k < (S.crawler || 0); k += 6) {   // crawlers come in packs of up to 6
    const c0 = spot(55 * R, 95 * R, false, b);
    for (let j = 0; j < Math.min(6, S.crawler - k); j++) { const a = Math.random() * 6.28, r = Math.random() * 4; new Crawler(new V3(c0.x + Math.cos(a) * r, 0, c0.z + Math.sin(a) * r)); }
  }
  for (const t of Object.keys(RAIDERS)) for (let k = 0; k < (S[t] || 0); k++) new Boss(spot(85 * R, 130 * R, false, b), mctx, t, 1);
}

G.onKill = (e) => {
  if (e.isAce) aceKilled(e);
  { const p = G.player; if (p && p.alive && p.frame.reclaim && e._lastTeam === 'P' && !(e._lastLbl || '').startsWith('ally')) {   // reclaim core: salvage your own kills
    const big = e.kind === 'boss' || e.kind === 'raider' || (e.maxHp || 0) >= 3000, h = Math.min(p.maxHp - p.hp, p.maxHp * p.frame.reclaim * (big ? 4 : 1));
    if (h > 0) { p.hp += h; G.stats.reclaim = (G.stats.reclaim || 0) + h; fx.ring(p.pos.clone(), null, 0.5, 3, 0.35, 0x7dffb0); }
  } }
  noteWreck(e); decaySpread(e); gladKill(e); turfKill(e); if (G.wanted) wantedKill(e);
  G.hud.kill = 0.3;
  if (e._lastTeam === 'P' && !(e._lastLbl || '').startsWith('ally') && G.player && (e.c || e.pos)) {   // impact frame on heavy kills
    const big = e.kind === 'boss' || e.isAce || e.isColossus || e.isLev || e.isTrain || e.isBeast || e.kind === 'reaper';
    if (big || (!G.gorge && (e.maxHp || 0) >= 650)) { const c = e.c || e.pos; G.impact(c, new V3().subVectors(c, G.player.center(new V3())).normalize(), big ? 1.5 : 0.75, big ? 0 : 0.05); }
  }
  if (e.kind === 'dummy') { if (G.range) G.range.kills++; return; }   // firing range: no tally, credits or drops
  if (G.rl && e._lastTeam === 'P' && !(e._lastLbl || '').startsWith('ally') && (e.c || e.pos)) {
    if (G.rl.boom && G.rl.booms.length < 24) G.rl.booms.push({ p: (e.c || e.pos).clone(), t: 0.14 });
    if (G.rl.odKill && G.od && G.od.t > 0) G.od.t += G.rl.odKill;
  }
  const T = save.tally; T.all = (T.all || 0) + 1; T[e.kind] = (T[e.kind] || 0) + 1;
  if (G.ctRun) { G.ctRun.all++; G.ctRun.k[e.kind] = (G.ctRun.k[e.kind] || 0) + 1; if (ctBig(e)) G.ctRun.boss++; }
  if (e.isColossus) T.colossus = (T.colossus || 0) + 1;
  if (e.isLev) T.leviathan = (T.leviathan || 0) + 1;
  if (e.isTrain) T.train = (T.train || 0) + 1;
  if (e.isBeast) T.beast = (T.beast || 0) + 1;
  if (e.isScorp) T.antares = (T.antares || 0) + 1;
  if (e.type === 'echo') T.echo = (T.echo || 0) + 1;
  if (e.kind === 'dropship' && e.full) T.dropFull = (T.dropFull || 0) + 1;
  if (chipOn('leech') && G.player.alive) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.025);
  const cr = Math.round((KILL_CR[e.isTrain ? 'train' : e.kind] || 50) * DIFFS[cfg.diff].cr);
  run.cr += Math.round(cr * (G.rl ? G.rl.cr : 1)); G.hud.cr = 1.2; G.hud.crLast = cr;
  if (e.kind === 'bulwark' && Math.random() < 0.5) dropRepair(e.c);
  if (e.kind === 'gunship') dropRepair(e.c);
  if (e.kind === 'walker' && Math.random() < 0.6) dropRepair(e.c);
  else if (e.kind === 'drone' && Math.random() < 0.12) dropRepair(e.c);
  else if (e.kind === 'turret' && Math.random() < 0.2) dropRepair(e.c);
  if (e.kind === 'boss') { fx.trauma = 1; timeScaleT = 1.6; }
  if ((e.kind === 'boss' || e.isColossus || e.isTrain || e.isBeast || e.isLev) && e.type !== 'shard') { if (!e.isScorp) killCam(e); collapseNear(e.c || e.pos); }
  if (e.c || e.pos) killMarks.push({ p: (e.c || e.pos).clone(), t: performance.now(), big: e.kind === 'boss' || (e.maxHp || 0) >= 3000 });
  if (G.salv && !run.finalOn) dropCores(e.c || e.pos, SALV.drops[e.kind] ?? 1);
  if (G.fort) G.fort.pts += FORT.pts[e.kind] ?? FORT.ptsDef;
  if (G.beacon && G.beacon.i > 0) beaconTime(BCN_SMALL.has(e.kind) ? 'small' : null);
  if (e.kind === 'tower') { fx.trauma = Math.min(1, fx.trauma + 0.6); const n = G.lane ? G.lane.towers.filter((x) => x.alive).length : 0; banner(T_('防御塔已摧毁'), n ? T_`还剩 ${n} 座 · 要塞护盾仍在` : T_('要塞护盾正在瓦解'), false); sfx('repair'); }
  if (e.kind === 'courier') { G.courierUp = G.courier ? G.courier.up : 0; fx.trauma = Math.min(1, fx.trauma + 0.9); }
  if (e.kind === 'fab') { fx.trauma = Math.min(1, fx.trauma + 0.7); const n = G.factory ? G.factory.fabs.filter((x) => x.alive).length : 0; if (n) banner(T_('制造厂已摧毁'), T_`还剩 ${n} 座 · 这条传送带不再出兵`, false); sfx('repair'); }
  if (e.kind === 'dish') { fx.trauma = Math.min(1, fx.trauma + 0.6); const n = G.lance ? G.lance.dishes.filter((x) => x.alive).length : 0; if (n) banner(T_('卫星天线已摧毁'), T_`还剩 ${n} 座 · 光柱变慢变细了`, false); sfx('repair'); }
  if (e.kind === 'anchor' && !G.gravSaid0) { G.gravSaid0 = true; showHint(T_('重力锁已击毁 · 紫色力场消失'), 2); }
  if (e.kind === 'relay') { fx.trauma = Math.min(1, fx.trauma + 0.6); const n = G.enemies.filter((x) => x.kind === 'relay' && x.alive).length; banner(T_('中继塔已摧毁'), n ? T_`剩余 ${n} 座` : T_('全部中继塔已摧毁 · 清除残敌'), false); }
};
G.onBossPhase = (b) => {
  G.impact(b.c, null, 1.3, 0.09);
  banner(b.B.phase2[0], b.B.phase2[1], true); sfx('alarm');
  if (b.type === 'echo') { for (let k = 0; k < 2; k++) { const a = Math.random() * 6.28; const q = new V3(b.pos.x + Math.cos(a) * 9, 0, b.pos.z + Math.sin(a) * 9); if (pointInSolid(q.clone().setY(1.5), 3)) q.copy(spot(30, 50)); new Boss(q, mctx, 'shard', 1); fx.flash(q.clone().setY(3), 0xff40e0, 40, 30, 0.4); fx.ring(q, null, 1, 10, 0.5, 0xff40e0); } return; }
  if (!b.isTrain && !b.isBeast && !b.isLev && !b.isScorp && !run.ball && !run.topple && !run.blackout) for (let k = 0; k < 3; k++) new Drone(spot(50, 90, true));   // the Leviathan's second phase is its surface swim and acid
};
G.onRelayCall = (r) => {
  if (G.enemies.filter((e) => e.kind === 'drone' && e.alive).length >= 7) return;
  for (let k = 0; k < 2; k++) { const a = Math.random() * 6.28; new Drone(new V3(r.pos.x + Math.cos(a) * 8, 15 + Math.random() * 4, r.pos.z + Math.sin(a) * 8)); }
  G.fx.ring(new V3(r.pos.x, 13.5, r.pos.z), null, 1, 10, 0.6, 0xff6040);
  if (!run.relayHintT || run.t - run.relayHintT > 40) { run.relayHintT = run.t; showHint(T_('中继塔正在呼叫增援 · 优先摧毁中继塔'), 2.5); }
};
G.onHint = (t, d) => showHint(t, d);
G.onMazeWarn = () => { if (!G.mzSaid) { G.mzSaid = true; showHint(T_('黄色条纹处的墙 2.4 秒后升起 · 站在上面会被掀飞受伤 · 把敌人引过去'), 5); } };
G.onCanopy = () => { if (!G.cnSaid) { G.cnSaid = true; showHint(T_('激光天幕 · 飞到 11 m 以上会被灼烧 · 墙高 9 m，可以贴着墙顶翻过去'), 4.5); } };
G.onPulseCharge = (e) => { if (!G.puSaid && e.c.distanceTo(G.player.pos) < 80) { G.puSaid = true; showHint(T_('脉冲塔 · 核心橙色 = 低环，跳起越过 · 青色 = 高环，落地躲在下面 · 墙壁挡得住脉冲环'), 5); } };
G.onSnipe = (e, tg) => { if (tg === G.player && !snipeSaid) { snipeSaid = true; showHint(T_('狙击警报 · 隐形的潜猎者正在瞄准你 · 红线定住闪烁时立刻急闪，或打它打断瞄准'), 4.5); } };
G.onEnemyMissile = () => { if (run.msslT <= 0) { sfx('warn'); run.msslT = 1; } };
G.onPlayerHit = () => {};
G.onAllyDown = (w) => { if (w && w instanceof Freed) { if (G.jail) G.jail.dead++; showHint(T_('一名友军机甲被击毁'), 2.2); return; } showHint(T_`僚机被击毁 · ${WING.respawn} 秒后重新空投`, 3); };
G.onAllyBack = () => { showHint(T_('僚机已重新空投'), 2.5); sfx('repair'); };
G.onCoreHit = () => {
  const c = G.core; if (!c) return;
  if (run.t - run.coreWarnT > 9) { run.coreWarnT = run.t; showHint(T_`${c.label}遭受攻击 · 剩余 ${Math.ceil(c.hp / c.maxHp * 100)}%`, 2.2); sfx('warn'); }
  if (!run.coreLowSaid && c.hp < c.maxHp * 0.3) { run.coreLowSaid = true; banner(c.label + T_('危急'), T_('耐久低于 30%'), true); sfx('alarm'); }
};
let timeScaleT = 0;
let odPressed = false;
function activateOD() {
  const p = G.player, o = G.od;
  if (!o || o.t > 0 || o.k < 1 || !p.alive || run.won) return;
  o.t = o.dur; o.k = 0; o.ringT = 0; o.uses = (o.uses || 0) + 1; G.pChill = 0; G.frozenT = 0;
  const c = p.center(new V3());
  G.curLabel = 'p-od'; explodeAt(c, 16, 160, 'P', 2.2, 0xffa040); G.curLabel = null;
  fx.ring(new V3(p.pos.x, 0.4, p.pos.z), null, 1, 22, 0.6, 0xffa040);
  fx.trauma = Math.min(1, fx.trauma + 0.6); timeScaleT = Math.max(timeScaleT, 0.45); G.impact(c, null, 1.2);
  p.en = p.maxEn; p.overheat = 0;
  banner('OVERDRIVE', T_('超载启动 · 伤害 ×1.4 · 受伤 −35% · 能量无限'), false); sfx('od');
}
function updateOD(dt) {
  const o = G.od, p = G.player; if (!o || !(o.t > 0)) return;
  o.t = Math.max(0, o.t - dt);
  if (p.alive) {
    p.en = p.maxEn; p.overheat = 0;
    for (const k of ['R', 'L']) { const w = G.pw[k]; if (w.reloadT > 0) w.reloadT -= dt; }
    if (G.pw.S.cd > 0) G.pw.S.cd -= dt * 0.8;
    if (Math.random() < 0.5) fx.sparks(p.center(new V3()).add(new V3((Math.random() - 0.5) * 2, (Math.random() - 0.3) * 3, (Math.random() - 0.5) * 2)), { x: 0, y: 1, z: 0 }, 1, 0xffb050, 6, 0.8, 0.4, 0.22);
    o.ringT -= dt; if (o.ringT <= 0) { o.ringT = 0.55; fx.ring(new V3(p.pos.x, 0.3, p.pos.z), null, 1.5, 6, 0.4, 0xff9030); }
  }
  if (o.t <= 0) { showHint(T_('超载结束'), 1.6); sfx('odend'); }
}

// ---- v63.2 ace pilots (combat.js ACES): in 35% of runs one named ace drops in 45-120 s after the sortie (it waits
// while a boss is up). Unbeaten aces are picked first. Kill: +1500 C (difficulty-scaled) and, the first time, its paint.
const ACE_CHANCE = 0.35, ACE_BONUS = 1500, ACE_SKIP = new Set(['gorge', 'antares', 'mirror', 'gauntlet', 'coliseum', 'duel', 'range']);
function aceWon(id) { return !!(save.aces && save.aces[id]); }
// v75 firing range (hangar -> 试射场): four respawning target dummies, armour refilled every frame, a rolling 5-second DPS readout.
// cfg.mission is 'range' only while you are in it; G.rangeBack keeps your selected mission, which saveCfg() writes instead.
const RANGE = [
  { lb: T_('轻型'), at: [-9, 0, 103], lh: 5, kit: 'E_Turret', hp: 400, r: 2.1, cy: 1.8 },                                           // light, 25 m
  { lb: T_('移动'), at: [0, 0, 83], lh: 6, kit: 'E_Bulwark', hp: 1200, r: 3.3, cy: 2, move: 'strafe', amp: 11 },                    // moving, 45 m
  { lb: T_('重型'), at: [11, 0, 58], lh: 10, kit: 'E_Walker', hp: 4000, r: 3.9, cy: 3.4, scale: 1.4 },                               // heavy (3000+ counts as a heavy target), 70 m
  { lb: T_('空中'), at: [0, 14, 92], lh: 5, kit: 'E_Drone', hp: 300, r: 2.1, cy: 0, scale: 1.3, move: 'orbit', amp: 16 },           // air, circling about 36 m out
];
function startRange() {
  G.range = { slots: RANGE.map((o) => ({ o, e: null, t: 0 })), log: [], dps: 0, peak: 0, kills: 0 };
  G.player.pos.set(0, 0, 128); cam.yaw = 0; G.player.aimYaw = 0;
  rangeMarks(true);
  showHint(T_('试射场 · 你不会受伤，不计战绩和奖励 · 靶机被打掉 2 秒后重新出现 · 暂停 → 机库可以换装再来'), 5);
}
// cyan rings on the ground and a name / distance label over each target's lane
function rangeMarks(on) {
  if (G.rangeMk) { G.rangeMk.parent && G.rangeMk.parent.remove(G.rangeMk); G.rangeMk = null; }
  if (!on) return;
  const mk = G.rangeMk = new THREE.Group(); scene.add(mk);
  for (const o of RANGE) {
    const [x, y, z] = o.at, g = groundAt(x, z, 99), d = Math.round(Math.hypot(x, z - 128));
    if (!y) {
      const w = o.move === 'strafe' ? o.amp : 0, ring = new THREE.Mesh(new THREE.RingGeometry(o.r + 1.3, o.r + 1.7, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7dd8ff, transparent: true, opacity: 0.7, depthWrite: false }));
      ring.position.set(x, g + 0.06, z); mk.add(ring);
      if (w) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 0.35).rotateX(-Math.PI / 2), ring.material); bar.position.set(x, g + 0.06, z); mk.add(bar); }
    }
    const txt = o.lb + ' · ' + o.hp + ' HP · ' + d + ' m', cv = document.createElement('canvas'), c2 = cv.getContext('2d'), font = '600 30px Rajdhani, sans-serif';
    c2.font = font; const W = Math.ceil(c2.measureText(txt).width) + 28; cv.width = W; cv.height = 64;
    c2.fillStyle = 'rgba(6,16,26,0.6)'; c2.fillRect(0, 6, W, 52);
    c2.font = font; c2.textAlign = 'center'; c2.fillStyle = '#c6ecff'; c2.fillText(txt, W / 2, 43);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }));
    const k = 1.5 * (1 + d / 90); sp.scale.set(k * W / 64, k, 1); sp.position.set(x, g + y + o.lh, z); mk.add(sp);
  }
}
function rangeLogic(dt) {
  const R = G.range, p = G.player; if (!R || !p) return;
  if (p.alive) p.hp = p.maxHp;
  for (const s of R.slots) {
    if (s.e && !s.e.gone) continue;
    if (s.e) { s.e = null; s.t = 2; }
    s.t -= dt; if (s.t > 0) continue;
    const [x, y, z] = s.o.at, g = groundAt(x, z, 99);
    s.e = new Dummy(new V3(x, g + y, z), s.o); fx.ring(s.e.c.clone(), null, 1, 6, 0.4, 0x7dd8ff);
  }
  R.log.push([run.t, G.stats.dmgDealt]);
  while (R.log.length > 2 && run.t - R.log[0][0] > 5) R.log.shift();
  const a = R.log[0], span = run.t - a[0];
  R.dps = span > 0.25 ? (G.stats.dmgDealt - a[1]) / Math.max(1, span) : 0;
  if (span > 4.5) R.peak = Math.max(R.peak, R.dps);
}
function rangeSub() {
  const R = G.range, s = G.stats, acc = s.shots ? Math.min(100, Math.round(s.hits / s.shots * 100)) : 0;
  return T_`5 秒伤害 ${Math.round(R.dps)}/秒 · 峰值 ${Math.round(R.peak)} · 累计 ${Math.round(G.stats.dmgDealt)} · 命中 ${acc}% · 击落 ${R.kills}`;
}
function rangeEnter() {
  if (G.xpStash || state !== 'garage') return;
  sfx('ui'); if (cfg.mission !== 'range') G.rangeBack = cfg.mission;
  cfg.mission = 'range'; sortie();
}
function rangeExit() { rangeMarks(false); if (G.rangeBack) { cfg.mission = G.rangeBack; G.rangeBack = null; saveCfg(); } }
// Ace Duel order: aces you have not beaten yet first, each group shuffled
function duelOrder() {
  const sh = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ids = Object.keys(ACES);
  return sh(ids.filter((k) => !aceWon(k))).concat(sh(ids.filter((k) => aceWon(k))));
}
function aceReset() {
  const M = MISSIONS[cfg.mission];
  run.aceE = null;
  run.aceT = M && !ACE_SKIP.has(cfg.mission) && Math.random() < ACE_CHANCE ? 45 + Math.random() * 75 : Infinity;
  if (G.xp && G.xp.node && G.xp.node.ax === 'ace' && M && !ACE_SKIP.has(cfg.mission)) run.aceT = 35;   // expedition elite affix
}
function aceSpawn(id) {
  const ids = Object.keys(ACES);
  if (!id) { const fresh = ids.filter((k) => !aceWon(k)); const pool = fresh.length && Math.random() < 0.7 ? fresh : ids; id = pool[Math.floor(Math.random() * pool.length)]; }
  const A = ACES[id]; if (!A) return null;
  const e = new Boss(spot(80, 110), mctx, id, 1);
  run.aceE = e; run.aceT = Infinity;
  if (!save.aceSeen) save.aceSeen = {};
  save.aceSeen[id] = true; writeSave();
  banner(T_('王牌出击 · ') + A.short, T_`${A.trait} · 击败可解锁「${A.short}」涂装`, true); sfx('alarm'); commsAce(id);
  fx.ring(e.mech.pos.clone(), null, 2, 14, 0.6, 0xffd040);
  return e;
}
function aceLogic() {
  if (!(run.t >= run.aceT) || run.won || !G.player.alive) return;
  if (G.bosses && G.bosses.some((b) => b && b.alive)) { run.aceT = run.t + 10; return; }
  aceSpawn();
}
function aceKilled(e) {
  const A = ACES[e.type]; if (!A) return;
  if (!save.aces) save.aces = {};
  const first = !save.aces[e.type];
  save.aces[e.type] = (save.aces[e.type] || 0) + 1; writeSave();
  const bonus = Math.round(ACE_BONUS * DIFFS[cfg.diff].cr);
  run.cr += bonus; G.hud.cr = 1.2;
  banner(T_('击败王牌 · ') + A.short, `+${bonus} C` + (first ? T_` · 解锁涂装「${A.short}」` : ''), false); sfx('medal');
}
function buildAces() {
  const el = $('gAces'); if (!el) return;
  const ids = Object.keys(ACES), n = $('gAceN');
  if (n) n.textContent = `${ids.filter(aceWon).length} / ${ids.length}`;
  el.innerHTML = ids.map((k) => {
    const A = ACES[k], P = PALETTES[A.palette], seen = !!(save.aceSeen && save.aceSeen[k]), w = (save.aces || {})[k] || 0;
    const sw = seen ? `linear-gradient(135deg, ${P.Armor} 0 55%, ${P.Accent} 55% 75%, ${P.Armor2} 75%)` : '#2a2d33';
    return `<div class="opt ace${w ? ' on' : ''}"><i style="background:${sw}"></i>${seen ? A.short : '？？？'}<small>${w ? T_`击败 ${w} 次 · 涂装已解锁` : seen ? A.trait : T_('尚未遭遇')}</small></div>`;
  }).join('');
}
function waveLogic(dt) {
  const p = G.player;
  if (run.over) return;
  run.t += dt;
  if (run.coach && run.t < 30 && !run.won && G.player.alive && hintT <= 0 && !auto.on) {
    const key = (action, button, gamepad) => touch.active ? button : pad.active ? gamepad : kl(action);
    if (run.lesson === 0 && run.t > 2.5) {
      run.lesson++;
      const fire = touch.active ? tx('右臂','R ARM') : pad.active ? 'RT' : tx('鼠标左键','LMB');
      showHint(tx('瞄准无人机 · 按住','Track a drone · Hold ') + fire, 3.5);
    } else if (run.lesson === 1 && (run.t > 10 || G.stats.kills > 0)) {
      run.lesson++;
      showHint((G.stats.kills ? tx('击毁！','Target down! ') : '') + key('boost',tx('推进','BOOST'),'B') + tx(' + 移动方向闪避',' + move to dash'), 3);
    } else if (run.lesson === 2 && run.t > 16) {
      run.lesson++;
      showHint(tx('按住悬浮 · ','Hover · Hold ') + key('jump',tx('跳跃','JUMP'),'A'), 3);
    } else if (run.lesson === 3 && run.t > 23) {
      run.lesson++;
      showHint(tx('肩部武器 · ','Shoulder · ') + key('sh',tx('肩部','SHLDR'),'RB'), 3);
    }
  }
  if (run.range) { rangeLogic(dt); return; }
  if (run.ring) stormLogic(dt);
  aceLogic();
  if (G.hf) G.hf.pause = run.breakT > 0 || !!run.won;
  if (G.polar) G.polar.pause = run.breakT > 0 || !!run.won;
  if (!p.alive) {
    if (!run.deathT) { run.deathT = 2.8; fx.mechDeath(p.root, p.center(new V3()), { gy: groundAt(p.pos.x, p.pos.z, p.pos.y + 1), still: () => !p.alive && G.player === p }); timeScaleT = Math.max(timeScaleT, 1.1); sfx('bigboom'); banner(T_('机体损毁'), 'SYSTEM DOWN', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.core && !G.core.alive) {
    if (!run.deathT) { run.deathT = 3.2; run.coreLost = true; fx.trauma = 1; sfx('bigboom'); banner(G.core.label + T_('被摧毁'), run.skyship ? 'SKYSHIP DOWN' : run.escort ? 'CONVOY LOST' : 'REACTOR LOST', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.decap && G.decap.lost) {
    if (!run.deathT) { run.deathT = 3.4; run.vipLost = true; sfx('alarm', 0); banner(T_('目标已撤离'), 'DECAPITATION FAILED', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.sabot && G.sabot.lost) {
    if (!run.deathT) { run.deathT = 3.4; run.orbLost = true; fx.trauma = 0.9; fx.flash(G.player.center(new V3()), 0xffe0c0, 300, 200, 0.6); sfx('bigboom', 0); banner(T_('轨道炮充能完毕'), 'SABOTAGE FAILED', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.evac && G.evac.lost >= EVAC.maxLost && G.evac.saved < EVAC.goal) {
    if (!run.deathT) { run.deathT = 3.2; run.civLost = true; fx.trauma = 0.6; sfx('alarm'); banner(T_('平民伤亡过多'), 'EVACUATION FAILED', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.sky && G.sky.lost) {
    if (!run.deathT) { run.deathT = 3.2; run.cityLost = true; fx.trauma = 1; sfx('bigboom'); banner(T_('避难所全部被摧毁'), 'CITY LOST', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.courier && G.courier.done) {
    if (!run.deathT) { run.deathT = 3.2; run.dataLost = true; fx.trauma = 0.6; sfx('alarm'); banner(T_('情报已上传完毕'), 'DATA LOST', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.turf && G.turf.lost) {
    if (!run.deathT) { const [a, b] = turfShare(); run.deathT = 3; run.turfLost = true; fx.trauma = 0.5; banner(T_('地盘被抢走'), T_`青色 ${Math.round(a * 100)}% · 洋红 ${Math.round(b * 100)}%`, true); sfx('alarm'); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.glad && G.glad.lost) {
    if (!run.deathT) { run.deathT = 3; run.hypeLost = true; fx.trauma = 0.6; banner(T_('被轰下台'), T_('观众冷场太久，把你赶出了角斗场'), true); sfx('alarm'); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (run.inferno && G.fire && G.fire.lost >= FIRE.maxLost) {
    if (!run.deathT) { run.deathT = 3; run.fireLost = true; fx.trauma = 0.5; banner(T_('城区失守'), T_`${G.fire.lost} 座建筑烧毁 · 火势失控`, true); sfx('alarm'); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.ball && G.ball.score[1] >= BALL.need) {
    if (!run.deathT) { run.deathT = 3; run.ballLost = true; fx.trauma = 0.5; banner(T_('比赛输了'), T_`你 ${G.ball.score[0]} : ${G.ball.score[1]} 敌 · 对手先进了 ${BALL.need} 球`, true); sfx('alarm'); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.hill && G.hill.es >= HILL.win) {
    if (!run.deathT) { run.deathT = 3; run.hillLost = true; G.hill.pause = true; fx.trauma = 0.5; banner(T_('王座失守'), T_`敌方先拿到 ${HILL.win} 分 · ${Math.floor(G.hill.ps)} : ${HILL.win}`, true); sfx('alarm'); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.ctf && G.ctf.lost >= CTF.foeNeed) {
    if (!run.deathT) { run.deathT = 3; run.flagLost = true; G.ctf.done = true; fx.trauma = 0.5; banner(T_('旗帜失守'), T_`敌方已 ${G.ctf.lost} 次把你的旗带回基地`, true); sfx('alarm'); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.atom && G.atom.melted) {
    if (!run.deathT) { run.deathT = 3.4; run.meltLost = true; fx.trauma = 1; fx.flash(new V3(0, 10, 0), 0x9cff3a, 400, 300, 0.8); sfx('bigboom', 0); banner(T_('堆芯熔毁'), 'MELTDOWN', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.depot && G.depot.lost) {
    if (!run.deathT) { run.deathT = 3.2; run.depotLost = true; fx.trauma = 1; banner(T_('油罐全部被炸毁'), 'DEPOTS LOST', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (G.train && G.train.escaped) {
    if (!run.deathT) { run.deathT = 3.2; run.trainLost = true; sfx('horn', 30); banner(T_('装甲列车逃脱'), 'TARGET ESCAPED', true); }
    run.deathT -= dt;
    if (run.deathT <= 0) finish(false);
    return;
  }
  if (run.escort && run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (run.draftT > 0) { run.draftT -= dt; if (run.draftT <= 0) openDraft(); }
  if (run.breakT > 0) {
    run.breakT -= dt;
    if (run.breakT <= 0) {
      if (run.escort) { const nx = run.wave + 1; G.core.target = nx < run.stops.length ? run.stops[nx] : G.core.total; run.driving = true; if (nx > 0) showHint(nx < run.stops.length ? T_('运输车继续前进 · 跟紧车队') : T_('前往撤离点'), 2.5); }
      else startWave(run.wave + 1);
    }
    return;
  }
  if (run.decap) { decapLogic(dt); return; }
  if (run.sabot) { sabotLogic(dt); return; }
  if (run.rescue) { rescueLogic(dt); return; }
  if (run.sky) { skyLogic(dt); return; }
  if (run.pursuit) { pursuitLogic(dt); return; }
  if (run.beh) { behLogic(dt); return; }
  if (run.tloop) { tlLogic(dt); return; }
  if (run.ball) { ballLogic(dt); return; }
  if (run.wanted) { wantedLogic(dt); return; }
  if (run.hill) { hillLogic(dt); return; }
  if (run.liberate) { libLogic(dt); return; }
  if (run.heatwave) { heatLogic(dt); return; }
  if (run.lens) { lensLogic(dt); return; }
  if (G.gorge) { gorgeLogic(dt); if (run.won && run.deathT <= 0) finish(true); return; }
  if (run.topple) { toppleLogic(dt); return; }
  if (run.blackout) { blackoutLogic(dt); return; }
  if (run.hunted) { hunLogic(dt); return; }
  if (run.aerie) { aerLogic(dt); return; }
  if (run.singularity) { bhLogic(dt); return; }
  if (run.ctf) { ctfLogic(dt); return; }
  if (run.factory) { factoryLogic(dt); return; }
  if (run.tsunami) { tsunamiLogic(dt); return; }
  if (run.creep) { creepLogic(dt); return; }
  if (run.meltdown) { meltdownLogic(dt); return; }
  if (run.glad) { gladLogic(dt); return; }
  if (run.turf) { turfLogic(dt); return; }
  if (run.lance) { lanceLogic(dt); return; }
  if (run.beacon) { beaconLogic(dt); return; }
  if (run.lane) { laneLogic(dt); return; }
  if (run.salvage) { salvageLogic(dt); return; }
  if (run.capture) { captureLogic(dt); return; }
  if (run.extract) { extractLogic(dt); return; }
  if (run.driving) {
    const c = G.core, far = c.pos.distanceTo(p.pos) > 60;
    c.wait = far;
    if (far && run.t - run.waitSaid > 8) { run.waitSaid = run.t; showHint(T_('运输车在等你 · 回到车队附近'), 2.2); }
    run.harT -= dt;
    if (run.harT <= 0) {   // light harassment on the road
      run.harT = 13 + Math.random() * 5;
      if (G.enemies.filter((e) => e.alive && e.kind === 'drone').length < 4) { const b = c.heading(); for (let k = 0; k < 2; k++) new Drone(spot(60, 90, true, b)); }
    }
    if (c.d >= c.target - 0.06) {
      run.driving = false; c.wait = false;
      const nx = run.wave + 1;
      if (nx < run.waves.length) startWave(nx);
      else { run.won = true; banner('MISSION COMPLETE', T_('运输车安全抵达撤离点'), false); sfx('wave'); run.deathT = 3.5; }
    }
    return;
  }
  const alive = G.enemies.filter((e) => !e.gone).length;
  run.msslT -= dt;
  if (run.late && (run.t > run.lateT || alive <= 2)) {
    spawnGroup(run.late, run.defense ? 1.15 : 1, run.lateB); run.late = null;
    banner(T_('敌军增援'), run.defense ? T_('从反应堆另一侧逼近') : run.escort ? T_('从车队后方逼近') : T_('更多敌机接近'), true); sfx('warn');
    return;
  }
  if (run.boss2 && G.boss) {
    run.boss2.t += dt;
    if (run.boss2.t > 45 || G.boss.hp < G.boss.maxHp * 0.5 || !G.boss.alive) {
      const T = run.boss2.type; run.boss2 = null;
      G.bosses.push(new Boss(spot(70, 100), mctx, T, curWave().spawn.bossHp || 1));
      $('bossName').textContent = G.bosses.map((b) => b.B.name.split(' · ')[0]).join(' ＆ ');
      $('bossBox').classList.remove('hidden');
      banner(T_('增援头目出现'), BOSSES[T].name, true); sfx('alarm');
      return;
    }
  }
  if (G.bosses && G.bosses.some((b) => b.phase === 2 && b.alive)) {
    run.droneT -= dt;
    if (run.droneT <= 0) { run.droneT = 22; if (G.enemies.filter((e) => e.kind === 'drone' && e.alive).length < 3) for (let k = 0; k < 2; k++) new Drone(spot(60, 100, true)); }
  }
  if (alive === 0) {
    if (!run.endless && !run.escort && run.wave >= run.waves.length - 1) { if (!run.won) { run.won = true; banner('MISSION COMPLETE', T_('头目已击破'), false); run.deathT = 3.5; } run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
    if (run.endless) { const b = Math.round(150 * (run.wave + 1) * DIFFS[cfg.diff].cr); run.cr += b; }
    G.boss = null; G.bosses = [];
    banner(run.gauntlet || run.duel ? 'ROUND CLEAR' : run.waves[run.wave].spawn.relay ? 'OBJECTIVE CLEAR' : run.escort && run.wave >= run.waves.length - 1 ? 'AREA CLEAR' : 'WAVE CLEAR', run.endless ? T_`第 ${run.wave + 1} 波完成 · 弹药补满 · 修复 25% 装甲` : (G.noRepair ? T_('短暂整备 · 弹药补满') : T_('短暂整备 · 弹药补满 · 修复 25% 装甲')), false);
    sfx('repair');
    if (G.fort) { G.fort.pts += FORT.clear; showHint(T_`整备时间 · 工事点 +${FORT.clear} · 站上基座建造或升级炮台`, 4); }
    for (const k of ['R', 'L', 'S']) { const w = G.pw[k]; w.ammo = w.d.mag || 0; w.reloadT = 0; w.cd = 0; }
    const nx = run.waves[run.wave + 1], big = nx && (nx.spawn.boss2 || run.gauntlet || run.duel);
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (big ? 0.5 : 0.25));
    if (big) showHint(nx.spawn.boss2 ? T_('下一波是双头目 · 已额外修复装甲') : T_('连战整备 · 修复 50% 装甲'), 3);
    if (G.wing) G.wing.repair(0.4);
    if (G.rl) { if (G.rl.fix && !G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.15 * G.rl.fix); if (run.endless) { if ((run.wave + 1) % 5 === 0) G.rl.rerolls++; run.draftT = 1.1; } }
    if (run.gauntlet) G.od.k = Math.min(1, G.od.k + 0.35);
    if (G.core && G.core.alive) { G.core.hp = Math.min(G.core.maxHp, G.core.hp + G.core.maxHp * (run.skyship ? 0.08 : 0.15)); if (G.core.hp > G.core.maxHp * 0.3) run.coreLowSaid = false; }
    run.breakT = run.gauntlet ? 6 : run.fortify ? 11 : 4.5;
  }
}

// ------------------------------------------------------------------ endless draft (roguelite pick-one-of-three)
function draftCtx() {
  return { p: G.player, G, rl: G.rl, pw: G.pw, od: G.od, fresh: (k) => playerWeapon(k),
    heal: (f) => { const p = G.player; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * f); },
    addCr: (n) => { const v = Math.round(n * DIFFS[cfg.diff].cr); if (G.xp && G.xp.pend) { save.cr += v; G.xp.cr += v; writeSave(); } else run.cr += v; },
    swap: (slot, key) => { const lo = { R: G.pw.R.key, L: G.pw.L.key, S: G.pw.S.key }; lo[slot] = key; G.player.mount(lo); G.pw[slot] = tuneWeapon(playerWeapon(key), G.rl); } };
}
const SLOT_CN = { R: ['右臂', 'right arm'], L: ['左臂', 'left arm'], S: ['肩部', 'shoulder'] };
function draftWeapon() {   // boss clears: one card swaps a random slot for a weapon you are not carrying
  const slot = ['R', 'L', 'S'][Math.floor(Math.random() * 3)], have = [G.pw.R.key, G.pw.L.key, G.pw.S.key];
  const pool = (slot === 'S' ? SHOULDER_KEYS : ARM_KEYS).filter((k) => WEAPONS[k] && !have.includes(k));
  return pool.length ? { slot, w: pool[Math.floor(Math.random() * pool.length)] } : null;
}
function openDraft() {
  const rl = G.rl; if (!rl || !G.player || !G.player.alive || run.over || run.won) return;
  rl.boss = (run.wave + 1) % 5 === 0;
  rl.hand = rollHand(draftCtx(), { boss: rl.boss, weapon: rl.boss ? draftWeapon() : null }); rl.sel = 0;
  if (auto.on || G.autoDraft) { pickDraft(typeof G.autoDraft === 'function' ? G.autoDraft(rl.hand) : Math.floor(Math.random() * rl.hand.length)); return; }
  buildDraft(); setState('draft'); sfx('ui');
}
function cardInfo(k) {   // display fields for a hand entry (card key or weapon-swap object)
  if (typeof k === 'object') {
    const W = WEAPONS[k.w];
    return { r: 'w', tag: TAG.gear, name: W.name, d: tx(`替换${SLOT_CN[k.slot][0]}：`, `Replaces your ${SLOT_CN[k.slot][1]}: `) + (W.desc || ''), lv: 0, max: 0 };
  }
  const C = CARDS[k];
  return { r: C.r, tag: TAG[C.tag], name: tx(C.name, C.en), d: tx(C.d, C.de), lv: stackOf(G.rl, k), max: C.once || C.fallback ? 0 : C.max };
}
function buildDraft() {
  const rl = G.rl; if (!rl || !rl.hand) return;
  $('dTitle').textContent = tx('选择强化', 'CHOOSE AN UPGRADE');
  $('dSub').textContent = G.xp && G.xp.pend ? xpDraftSub() : tx(`第 ${run.wave + 1} 波完成${rl.boss ? ' · 头目奖励：史诗与换装' : ''} · ${touch.active ? '点一张卡' : pad.active ? '方向键选择 · A 确认 · Y 重抽' : '按 1 / 2 / 3 选择'}`, `Wave ${run.wave + 1} cleared${rl.boss ? ' · boss reward: epic and new weapon' : ''} · ${touch.active ? 'tap a card' : pad.active ? 'd-pad to choose · A to take · Y to reroll' : 'press 1 / 2 / 3'}`);
  const box = $('dHand'); box.innerHTML = '';
  rl.hand.forEach((k, i) => {
    const c = cardInfo(k), R = RAR[c.r], b = document.createElement('button');
    b.type = 'button'; b.className = 'dcard' + (i === rl.sel ? ' sel' : ''); b.style.setProperty('--rc', R.col);
    const pips = c.max && c.max <= 5 ? Array.from({ length: c.max }, (_, j) => `<i class="${j < c.lv ? 'on' : j === c.lv ? 'nx' : ''}"></i>`).join('') : '';
    b.innerHTML = `<span class="dk">${i + 1}</span><div class="dt">${tx(c.tag[0], c.tag[1])} · ${tx(R.zh, R.en)}</div><div class="dn">${c.name}</div><div class="dd">${c.d}</div><div class="dl">${pips}${c.lv ? ` Lv ${c.lv} → ${c.lv + 1}` : ''}</div>`;
    b.onclick = () => pickDraft(i);
    box.appendChild(b);
  });
  $('dBuild').innerHTML = rl.picks.length ? tx('已有：', 'Build: ') + buildChips(rl) : G.xp && G.xp.pend ? tx('还没有强化。每赢下一站都会再选一次，强化一路带到远征结束。', 'No upgrades yet. You pick again after every stop you win, and upgrades last the whole expedition.')
    : tx('还没有强化。每波清完都会再选一次。', 'No upgrades yet. You pick again after every wave.');
  const rr = $('dReroll'); rr.textContent = tx(`重抽 (${rl.rerolls})  [R]`, `Reroll (${rl.rerolls})  [R]`); rr.disabled = rl.rerolls <= 0; rr.onclick = rerollDraft;
}
function buildChips(rl) {   // stacked picks as small chips, in the order first taken
  const seen = [];
  for (const k of rl.picks) { const id = typeof k === 'object' ? 'w:' + k.w : k; if (!seen.includes(id)) seen.push(id); }
  return seen.map((id) => {
    if (id.startsWith('w:')) return `<span class="bchip" style="--rc:${RAR.w.col}">${WEAPONS[id.slice(2)].name}</span>`;
    const C = CARDS[id], n = rl.picks.filter((x) => x === id).length;
    return `<span class="bchip" style="--rc:${RAR[C.r].col}">${tx(C.name, C.en)}${n > 1 ? `<b>×${n}</b>` : ''}</span>`;
  }).join('');
}
function draftView() {   // for the WeChat canvas HUD and tests
  const rl = G.rl; if (!rl || !rl.hand) return null;
  return { wave: run.wave + 1, boss: rl.boss, rerolls: rl.rerolls, sel: rl.sel, cards: rl.hand.map((k) => { const c = cardInfo(k); return { ...c, col: RAR[c.r].col, rar: tx(RAR[c.r].zh, RAR[c.r].en), tag: tx(c.tag[0], c.tag[1]) }; }),
    build: (() => { const out = []; for (const k of rl.picks) { const nm = typeof k === 'object' ? WEAPONS[k.w].name : tx(CARDS[k].name, CARDS[k].en); const o = out.find((x) => x.name === nm); if (o) o.n++; else out.push({ name: nm, n: 1, col: RAR[typeof k === 'object' ? 'w' : CARDS[k].r].col }); } return out; })() };
}
function pickDraft(i) {
  const rl = G.rl; if (!rl || !rl.hand) return;
  const k = rl.hand[i]; if (k === undefined) return;
  rl.hand = null;
  applyCard(k, draftCtx());
  const c = typeof k === 'object' ? { name: WEAPONS[k.w].name } : { name: tx(CARDS[k].name, CARDS[k].en) };
  sfx('repair'); showHint(tx(`获得强化：${c.name}`, `Upgrade: ${c.name}`), 2.4);
  if (G.xp && G.xp.pend) { xpAfterPick(); return; }
  if (state === 'draft') resume();
}
function rerollDraft() {
  const rl = G.rl; if (!rl || !rl.hand || rl.rerolls <= 0) return;
  rl.rerolls--; rl.hand = rollHand(draftCtx(), { boss: rl.boss, weapon: rl.boss && !rl.noW ? draftWeapon() : null }); rl.sel = 0;
  sfx('ui'); if (state === 'draft') buildDraft();
}
function draftSel(d) { const rl = G.rl; if (!rl || !rl.hand) return; rl.sel = (rl.sel + d + rl.hand.length) % rl.hand.length; sfx('ui'); buildDraft(); }
function draftKey(code) {
  const m = /^(?:Digit|Numpad)([1-3])$/.exec(code);
  if (m) pickDraft(+m[1] - 1);
  else if (code === 'KeyR') rerollDraft();
  else if (code === 'ArrowLeft' || code === 'KeyA') draftSel(-1);
  else if (code === 'ArrowRight' || code === 'KeyD') draftSel(1);
  else if (code === 'Enter' || code === 'Space') pickDraft(G.rl ? G.rl.sel : 0);
}

// ------------------------------------------------------------------ expedition (roguelite run over a branching mission map, expedition.js)
// A node borrows cfg (mission / difficulty / the run's loadout) for its sortie; G.xpStash keeps the player's own values,
// which saveCfg() writes instead and xpUnstash() puts back. Cards live in G.xp.picks and are replayed on every fresh player.
let xpSel = null, xpQuitArm = 0;
const xpMenu = () => !!(G.xp && G.xp.pend && state === 'draft');
const xpNodeName = (n) => tx(XNODE[n.type].zh, XNODE[n.type].en);
const xpWName = (k) => (WEAPONS[k] ? WEAPONS[k].name : k);
function xpStash(m) {
  const x = G.xp;
  if (!G.xpStash) G.xpStash = { mission: cfg.mission, diff: cfg.diff, R: cfg.R, L: cfg.L, S: cfg.S, mods: cfg.mods };
  Object.assign(cfg, { mission: m || cfg.mission, diff: x.diff, R: x.lo.R, L: x.lo.L, S: x.lo.S, mods: {} });
}
function xpUnstash() { if (G.xpStash) { Object.assign(cfg, G.xpStash); G.xpStash = null; saveCfg(); } }
function xpReplay() {   // the run's cards on a fresh player (one-off heals and credits are not paid twice), then the carried armour
  const x = G.xp, p = G.player, rl = newRun(p); rl.rerolls = x.rerolls; G.rl = rl; run.retreat = false;
  const c = { ...draftCtx(), heal: () => {}, addCr: () => {}, swap: () => {} };
  for (const k of x.picks) applyCard(typeof k === 'object' ? { ...k } : k, c);
  if (xpHas('glass')) { rl.dmg *= 1.25; rl.taken *= 1.2; }
  if (xpHas('frame')) { p.maxHp = Math.round(p.maxHp * 1.25); rl.dmg *= 0.9; }
  if (xpHas('cap')) { p.maxHp = Math.round(p.maxHp * 0.9); rl.odStart += 1; }
  p.hp = Math.max(1, Math.round(p.maxHp * Math.min(1, x.hpK)));
  if (x.node && G.diff) { const sc = xNodeScale(x.node, x); G.diff.hp *= sc.hp * (xpHas('bounty') ? 1.1 : 1); G.diff.dmg *= sc.dmg * (x.node.ax === 'fury' ? 1.2 : 1); }
}
const xpHas = (k) => !!(G.xp && G.xp.relics && G.xp.relics.includes(k));   // boss relic owned this run
const xpRelicNames = (x) => (x.relics || []).map((k) => tx(XRELIC[k].zh, XRELIC[k].en)).join(' · ');
function xpStart(seed, week) {
  const sd = seed !== undefined ? seed : ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  G.xp = newXp(sd, MISSIONS, week ? XWEEK_DIFF : cfg.diff, { R: cfg.R, L: cfg.L, S: cfg.S }, week ? 0 : xpAscSel()); if (week) G.xp.week = week;
  G.xp.visit = { c: -1, l: 1, type: 'event', ev: 'start', offers: null }; xpOpt = 0;   // every run opens with the departure supplies
  xpSel = null; saveXp(G.xp);
  sfx('ui'); buildExp();
}
function xpWeekStart() { const id = xWeekId(); xpStart(xWeekSeed(id), id); }
const xpWeekBest = (id) => save.best['xpw.' + (id || xWeekId())] || 0;
// ascension: save.xpAsc = highest unlocked, save.xpAscSel = the level the next run starts at
const xpAscMax = () => Math.max(0, Math.min(XASC_MAX, save.xpAsc || 0));
const xpAscSel = () => Math.max(0, Math.min(xpAscMax(), save.xpAscSel || 0));
function xpAscStep(k) { const n = xpAscMax() + 1, v = (xpAscSel() + k + n) % n; if (v === xpAscSel()) return; save.xpAscSel = v; writeSave(); sfx('ui'); buildExp(); }
const xpAscRules = (lv) => tx(XASC[lv].zh, XASC[lv].en) + (lv > 1 ? tx(`（另含 Lv 1${lv > 2 ? '–' + (lv - 1) : ''} 的规则）`, ` (plus Lv 1${lv > 2 ? '–' + (lv - 1) : ''})`) : '');   // the newest rule; the rest are listed in the README
function xpBest() {
  const x = G.xp, k = 'xp.' + x.diff, v = x.won ? XCOLS : x.path.length;
  if (v > (save.best[k] || 0)) save.best[k] = v;
  if (x.week && v > xpWeekBest(x.week)) save.best['xpw.' + x.week] = v;
  save.xpRuns = (save.xpRuns || 0) + 1; if (x.won) save.xpWins = (save.xpWins || 0) + 1;
  if (x.won && !x.week && (x.asc || 0) >= xpAscMax() && xpAscMax() < XASC_MAX) { save.xpAsc = (x.asc || 0) + 1; save.xpAscSel = save.xpAsc; x.ascUp = save.xpAsc; }   // a clear at the top level unlocks the next
  const now = new Date(), d2 = (n) => String(n).padStart(2, '0');
  save.xpLog = [{ d: `${d2(now.getMonth() + 1)}-${d2(now.getDate())}`, diff: x.diff, wk: x.week || 0, lv: x.asc || 0, s: v, w: x.won ? 1 : 0, a: x.abandoned ? 1 : 0, m: x.lostAt ? x.lostAt.m : 0, k: x.kills, n: x.picks.length }, ...(save.xpLog || [])].slice(0, 8);
  writeSave();
}
// finish(): a node's mission ended. Returns the line appended to the result subtitle.
function xpFinish(win, tm, earned, res = {}) {   // res: { rank, dmgK } for bounty stops
  const x = G.xp, n = x.node, p = G.player; x.node = null;
  x.kills += G.stats.kills; x.t += tm; x.cr += earned; x.missions++;
  if (!win) {   // destroyed: the run is over. Objective failed (or retreated) with the mech standing: no reward, armour penalty, carry on
    const fc = xpHas('insure') ? 0 : XPR.failCost, k = p && p.alive && p.hp > 0 ? p.hp / p.maxHp - fc : 0;
    if (k <= 0.05 || n.c === x.cols.length - 1) { x.over = true; x.hpK = Math.max(0, k); x.lostAt = { c: n.c, l: n.l, m: n.m }; xpBest(); saveXp(x); return tx(`远征终止 · 推进 ${x.path.length}/${XCOLS} 站`, `Expedition over · ${x.path.length}/${XCOLS} stops`); }
    x.hpK = k; x.at = { c: n.c, l: n.l }; x.path.push({ c: n.c, l: n.l, f: 1 }); x.fails = (x.fails || 0) + 1; saveXp(x);
    return fc ? tx(`任务失败但机体幸存 · 无奖励 · 装甲 −${fc * 100}% · 远征继续`, `Objective lost, mech intact · no reward · AP −${fc * 100}% · the run goes on`)
      : tx('任务失败但机体幸存 · 无奖励 · 保险条款：装甲不扣 · 远征继续', 'Objective lost, mech intact · no reward · insured: no armour lost · the run goes on');
  }
  x.at = { c: n.c, l: n.l }; x.path.push({ c: n.c, l: n.l });
  const A = xAsc(x); x.hpK = Math.min(1, p.hp / p.maxHp + XPR.carry - A.carry + XPR.fixK * (G.rl ? G.rl.fix : 0));
  let extra = '';
  if (xpHas('medic')) x.hpK = Math.min(1, x.hpK + 0.12);
  if (xpHas('bounty') && earned > 0) { const v = Math.round(earned * 0.3); save.cr += v; x.cr += v; extra += tx(` · 赏金 +${v} C`, ` · bounty +${v} C`); }
  if (n.type === 'elite') { const v = Math.round(XPR.eliteCr * DIFFS[x.diff].cr * (n.ax ? XAFFIX_CR : 1) * (xpHas('insure') ? 0.5 : 1)); save.cr += v; x.cr += v; extra += tx(` · 精英奖金 +${v} C`, ` · elite bonus +${v} C`); }
  if (n.type === 'boss') { x.hpK = Math.min(1, x.hpK + XPR.bossFix * A.fix); x.rerolls++; }
  let bqMet = false;
  if (n.type === 'bounty' && n.bq && XBOUNTY[n.bq]) {
    bqMet = !!XBOUNTY[n.bq].test({ tm, dmgK: res.dmgK || 0, rank: res.rank || 'B' });
    if (bqMet) { const v = xpBountyCr(); save.cr += v; x.cr += v; x.bounties = (x.bounties || 0) + 1; extra += tx(` · 悬赏达成 +${v} C · 精英级三选一`, ` · bounty met +${v} C · elite-grade pick`); }
    else extra += tx(' · 悬赏未达成', ' · bounty missed');
  }
  if (n.c === x.cols.length - 1) {
    const v = Math.round(XPR.winCr * DIFFS[x.diff].cr * A.cr); save.cr += v; x.cr += v; x.over = true; x.won = true; xpBest(); saveXp(x);
    return tx(`远征完成 · 奖金 +${v} C`, `Expedition complete · bonus +${v} C`) + (x.ascUp ? tx(` · 解锁远征等级 Lv ${x.ascUp}`, ` · ascension Lv ${x.ascUp} unlocked`) : '');
  }
  x.pend = { tier: n.type === 'bounty' ? (bqMet ? 'elite' : 'fight') : n.type }; saveXp(x);
  return tx(`远征第 ${x.path.length}/${XCOLS} 站完成`, `Stop ${x.path.length}/${XCOLS} cleared`) + extra;
}
function xpResultUi(line) {
  const on = !!line;
  $('rAgain').classList.toggle('hidden', on); $('rGarage').classList.toggle('hidden', on); $('rExp').classList.toggle('hidden', !on);
  if (!on) return;
  if (run.retreat) $('rSub').textContent = `${misName(cfg.mission)} · ${tx(DIFFS[cfg.diff].name, DIFF_EN[cfg.diff])} · ${tx('撤退', 'Retreated')}`;
  $('rSub').textContent += ' · ' + line;
  $('rExp').textContent = G.xp.pend ? tx('领取奖励', 'CLAIM REWARD') : tx('返回远征', 'BACK TO EXPEDITION');
}
function xpToMap() {
  clearWorld(); xpUnstash(); makePlayer();
  if (!G.xp) G.xp = loadXp();
  if (G.xp && G.xp.pend) { xpOpenReward(); return; }
  setState('exped');
}
// reward draft after a won node, on a fresh player wearing the run's build (also works after a page reload)
function xpOpenReward() {
  const x = G.xp; if (!x || !x.pend) return;
  xpStash(null); makePlayer(); G.diff = { key: x.diff, ...DIFFS[x.diff] }; xpReplay();
  const t = x.pend.tier, rl = G.rl;
  rl.boss = t !== 'fight'; rl.noW = t !== 'boss'; rl.hand = rollHand(draftCtx(), { boss: t !== 'fight', weapon: t === 'boss' ? draftWeapon() : null }); rl.sel = 0;
  if (G.autoDraft) { pickDraft(typeof G.autoDraft === 'function' ? G.autoDraft(rl.hand) : Math.floor(Math.random() * rl.hand.length)); return; }
  buildDraft(); setState('draft'); sfx('ui');
}
function xpDraftSub() {
  const t = G.xp.pend.tier;
  const ev = G.xp.pend.ev && XEV[G.xp.pend.ev];
  return tx(`远征奖励 · ${ev ? ev.zh + (t === 'elite' ? '：必有史诗' : '') : t === 'boss' ? '头目：史诗与换装' : t === 'elite' ? '精英：必有史诗' : '战斗'} · ${touch.active ? '点一张卡' : pad.active ? '方向键选择 · A 确认 · Y 重抽' : '按 1 / 2 / 3 选择'}`,
    `Expedition reward · ${ev ? ev.en + (t === 'elite' ? ': one epic' : '') : t === 'boss' ? 'boss: epic and new weapon' : t === 'elite' ? 'elite: one epic' : 'battle'} · ${touch.active ? 'tap a card' : pad.active ? 'd-pad to choose · A to take · Y to reroll' : 'press 1 / 2 / 3'}`);
}
function xpAfterPick() {
  const x = G.xp, rl = G.rl, p = G.player;
  x.picks = rl.picks.map((k) => (typeof k === 'object' ? { ...k } : k));
  const boss = x.pend && x.pend.tier === 'boss' && !x.pend.ev;
  x.hpK = Math.min(1, p.hp / p.maxHp); x.lo = { R: G.pw.R.key, L: G.pw.L.key, S: G.pw.S.key }; x.rerolls = rl.rerolls; x.pend = null;
  if (boss && !x.over) { const of = xRelicOffer(x.seed, x.at.c, x.relics); if (of.length) { x.visit = { c: x.at.c, l: x.at.l, type: 'relic', offers: of }; xpOpt = 0; } }
  saveXp(x); xpUnstash(); G.rl = null; xpSel = null;
  setState('exped');
}
function xpArmsOffers() {   // one weapon you are not carrying for each slot
  const x = G.xp, have = [x.lo.R, x.lo.L, x.lo.S], out = [];
  for (const slot of ['R', 'L', 'S']) {
    const pool = (slot === 'S' ? SHOULDER_KEYS : ARM_KEYS).filter((k) => WEAPONS[k] && !have.includes(k) && !out.some((o) => o.w === k));
    if (pool.length) out.push({ slot, w: pool[Math.floor(Math.random() * pool.length)] });
  }
  return out;
}
function xpAffix(n) {
  if (!n || n.type !== 'elite' || !G.xp) return null;
  const k = xAffixOf(G.xp.seed, n.c, n.l);
  return k === 'ace' && ACE_SKIP.has(n.m) ? 'fury' : k;
}
const xpBounty = (n) => (n && n.type === 'bounty' && G.xp ? xBountyOf(G.xp.seed, n.c, n.l) : null);
const xpBountyCr = () => Math.round(XBOUNTY_CR * DIFFS[(G.xp && G.xp.diff) || cfg.diff].cr);
const xpBountyLine = (k) => { const B = XBOUNTY[k]; return tx(`悬赏条件：${B.zh} · 达成后奖励升为精英级三选一，另得 ${xpBountyCr()} C`, `Bounty: ${B.en} · meet it for an elite-grade pick and ${xpBountyCr()} C`); };
const xpAffixLine = (k) => { const A = XAFFIX[k]; return tx(`词缀「${A.zh}」：${A.d} · 精英奖金 +${Math.round((XAFFIX_CR - 1) * 100)}%`, `Affix ${A.en}: ${A.de} · elite bonus +${Math.round((XAFFIX_CR - 1) * 100)}%`); };
function xpShopOffers() {   // two cards you can still stack: one common, one rare (or two commons)
  const x = G.xp, n = (k) => x.picks.filter((p) => p === k).length, ok = XSHOP.cards.filter((k) => CARDS[k] && n(k) < CARDS[k].max);
  const take = (r) => { const ks = ok.filter((k) => (!r || CARDS[k].r === r) && !out.includes(k)); return ks.length ? ks[Math.floor(Math.random() * ks.length)] : null; };
  const out = []; for (const r of ['c', 'r']) { const k = take(r) || take(null); if (k) out.push(k); }
  return out;
}
function xpOptions() {   // repair bay / armoury choices for the node being visited
  const x = G.xp, v = x.visit; if (!v) return [];
  if (v.type === 'event') return xpEventOptions(x, v.ev);
  if (v.type === 'relic') return [...(v.offers || []).map((k) => ({ t: tx(XRELIC[k].zh, XRELIC[k].en), d: tx(XRELIC[k].d, XRELIC[k].de), col: XRNODE.col, f: () => { (x.relics = x.relics || []).push(k); } })),
    { t: tx('不拿', 'Take nothing'), d: tx('每件战利品都有代价，可以不要', 'every relic has a cost; you can pass'), col: '#9fb4c4', f: () => {} }];
  if (v.type === 'shop') {   // prices in hangar credits (scaled like income by difficulty); an option you cannot afford is off
    const P = (c) => Math.round((c * DIFFS[x.diff].cr) / 50) * 50, broke = tx('资金不足 · ', 'Not enough credits · ');   // price in the title: long card texts get clamped
    const card = (k) => { const C = CARDS[k], p = P(C.r === 'r' ? XSHOP.r : XSHOP.c), off = save.cr < p;
      return { t: `${tx(C.name, C.en)} · ${p} C`, d: (off ? broke : '') + tx(C.d, C.de), col: RAR[C.r].col, off, f: () => { save.cr -= p; writeSave(); x.picks.push(k); } }; };
    const fp = P(XSHOP.fixCr), fk = Math.round(XSHOP.fix * xAsc(x).fix * 100) / 100, foff = save.cr < fp || x.hpK >= 1;
    return [...(v.offers || []).map(card),
      { t: `${tx('整备', 'Overhaul')} · ${fp} C`, d: (save.cr < fp ? broke : x.hpK >= 1 ? tx('装甲已满 · ', 'Armour is full · ') : '') + tx(`修复 ${Math.round(fk * 100)}% 装甲`, `repair ${Math.round(fk * 100)}% AP`), off: foff, f: () => { save.cr -= fp; writeSave(); x.hpK = Math.min(1, x.hpK + fk); } },
      { t: tx('离开', 'Leave'), d: tx(`不买 · 现有资金 ${save.cr} C`, `buy nothing · you have ${save.cr} C`), col: '#9fb4c4', f: () => {} }];
  }
  const mk = xpHas('medic') ? 0.5 : 1, rA = Math.round(XPR.repairA * xAsc(x).fix * mk * 100) / 100, rB = Math.round(XPR.repairB * xAsc(x).fix * mk * 100) / 100;
  if (v.type === 'repair') return [
    { t: tx('全面维修', 'Full service'), d: tx(`修复 ${Math.round(rA * 100)}% 装甲`, `repair ${Math.round(rA * 100)}% AP`), f: () => { x.hpK = Math.min(1, x.hpK + rA); } },
    { t: tx('快修 · 情报', 'Patch and intel'), d: tx(`修复 ${Math.round(rB * 100)}% 装甲 · 重抽 +1`, `repair ${Math.round(rB * 100)}% AP · +1 reroll`), f: () => { x.hpK = Math.min(1, x.hpK + rB); x.rerolls++; } },
    { t: tx('出售零件', 'Sell spares'), d: tx(`资金 +${Math.round(XPR.cash * DIFFS[x.diff].cr)} C`, `+${Math.round(XPR.cash * DIFFS[x.diff].cr)} credits`), f: () => { const c = Math.round(XPR.cash * DIFFS[x.diff].cr); save.cr += c; x.cr += c; writeSave(); } },
  ];
  return v.offers.map((o) => ({ t: xpWName(o.w), d: tx(`替换${SLOT_CN[o.slot][0]} ${xpWName(x.lo[o.slot])}`, `replaces your ${SLOT_CN[o.slot][1]} ${xpWName(x.lo[o.slot])}`) + (WEAPONS[o.w].desc ? ' · ' + WEAPONS[o.w].desc : ''), col: RAR.w.col,
    f: () => { x.lo[o.slot] = o.w; x.picks.push({ w: o.w, slot: o.slot }); } }))
    .concat([{ t: tx('保留现有武器', 'Keep your weapons'), d: tx('改为领取：重抽 +1', 'take +1 reroll instead'), f: () => { x.rerolls++; } }]);
}
function xpEventOptions(x, ev) {   // costs never take armour below 10%; a pick sets x.pend, so the map's button turns into 'claim reward'
  const cash = (k) => Math.round(XPR.cash * k * DIFFS[x.diff].cr), give = (c) => { save.cr += c; x.cr += c; writeSave(); };
  const fix = (k) => { x.hpK = Math.min(1, x.hpK + k); }, hurt = (k) => { x.hpK = Math.max(0.1, x.hpK - k); };
  const pick = (tier) => { x.pend = { tier, ev }; };
  if (ev === 'start') {   // departure supplies: three of five, fixed by the seed; the two cards go straight into the build
    const B = {
      epic: { t: tx('史诗补给', 'Epic cache'), d: tx('立刻进行一次必有史诗的三选一', 'pick one of three right away, one of them epic'), col: '#ff8a5a', f: () => pick('elite') },
      rr: { t: tx('情报包', 'Intel pack'), d: tx('重抽 +3', '+3 rerolls'), f: () => { x.rerolls += 3; } },
      cash: { t: tx('军费', 'War chest'), d: tx(`资金 +${cash(2)} C`, `+${cash(2)} credits`), f: () => give(cash(2)) },
      fcs: { t: tx('火控预装', 'Tuned fire control'), d: tx('带着「火控超频」出发：全武器伤害 +8%', 'start with Fire Control OC: all weapon damage +8%'), f: () => { x.picks.push('fcs'); } },
      plate: { t: tx('加挂装甲', 'Extra plating'), d: tx('带着「附加装甲板」出发：最大装甲 +12%', 'start with Bolt-on Plates: max AP +12%'), f: () => { x.picks.push('plate'); } },
    };
    return xBoonsOf(x.seed).map((k) => B[k]);
  }
  if (ev === 'depot') return [
    { t: tx('撬开主舱', 'Force the hatch'), d: tx('装甲 −10% · 三选一强化', '−10% AP · pick one of three upgrades'), f: () => { hurt(0.1); pick('fight'); } },
    { t: tx('抽走燃料', 'Drain the fuel'), d: tx('修复 20% 装甲', 'repair 20% AP'), f: () => fix(0.2) },
    { t: tx('搜刮零件', 'Strip the shelves'), d: tx(`资金 +${cash(0.8)} C`, `+${cash(0.8)} credits`), f: () => give(cash(0.8)) },
  ];
  if (ev === 'overclock') return [
    { t: tx('接受超频', 'Take the module'), d: tx('装甲 −20% · 必有史诗的三选一', '−20% AP · a pick with one epic'), col: '#ff8a5a', f: () => { hurt(0.2); pick('elite'); } },
    { t: tx('只要冷却液', 'Just the coolant'), d: tx('修复 10% 装甲 · 重抽 +1', 'repair 10% AP · +1 reroll'), f: () => { fix(0.1); x.rerolls++; } },
  ];
  if (ev === 'crew') return [
    { t: tx('全面检修', 'Full overhaul'), d: tx('修复 30% 装甲', 'repair 30% AP'), f: () => fix(0.3) },
    { t: tx('情报简报', 'Briefing'), d: tx('重抽 +2', '+2 rerolls'), f: () => { x.rerolls += 2; } },
  ];
  const rr = x.rerolls >= 2;   // salvage
  return [
    { t: tx('拆解重组', 'Rebuild from parts'), d: rr ? tx('消耗 2 次重抽 · 必有史诗的三选一', 'spend 2 rerolls · a pick with one epic') : tx('重抽不足：改为装甲 −15% · 必有史诗的三选一', 'not enough rerolls: −15% AP instead · a pick with one epic'), col: '#ff8a5a',
      f: () => { if (rr) x.rerolls -= 2; else hurt(0.15); pick('elite'); } },
    { t: tx('整批变卖', 'Sell the lot'), d: tx(`资金 +${cash(1.4)} C`, `+${cash(1.4)} credits`), f: () => give(cash(1.4)) },
  ];
}
function xpTake(i) {
  const x = G.xp, o = xpOptions()[i]; if (!o) return;
  if (o.off) { showHint(tx('买不起或用不上', 'Not available'), 1.4); return; }
  o.f(); const v = x.visit; if (v.c >= 0 && v.type !== 'relic') { x.at = { c: v.c, l: v.l }; x.path.push({ c: v.c, l: v.l }); }   // c −1: the departure supplies, not a stop
  x.visit = null; xpSel = null;
  saveXp(x); sfx('repair'); buildExp();
}
function xpGo() {
  const x = G.xp;
  if (!x) { xpStart(); return; }
  if (x.over) { xpEnd(); return; }
  if (x.pend) { sfx('ui'); xpOpenReward(); return; }
  if (x.visit) return;
  const n = xpSel && xReach(x).find((m) => m.c === xpSel.c && m.l === xpSel.l); if (!n) return;
  if (n.type === 'repair' || n.type === 'arms' || n.type === 'event' || n.type === 'shop') { x.visit = { c: n.c, l: n.l, type: n.type, offers: n.type === 'arms' ? xpArmsOffers() : n.type === 'shop' ? xpShopOffers() : null, ev: n.type === 'event' ? xEventOf(x.seed, n.c, n.l) : null }; xpOpt = 0; saveXp(x); sfx('ui'); buildExp(); return; }
  x.node = { c: n.c, l: n.l, type: n.type, m: n.m, ax: xpAffix(n), bq: xpBounty(n) }; xpStash(n.m);
  if (x.node.ax && XAFFIX[x.node.ax].mod) cfg.mods = { [XAFFIX[x.node.ax].mod]: true };
  sortie();
  if (x.node.bq) showHint(tx(`悬赏：${XBOUNTY[x.node.bq].zh}`, `Bounty: ${XBOUNTY[x.node.bq].en}`), 6);
}
function xpQuit() {
  const x = G.xp; if (!x || x.over) return;
  if (Date.now() - xpQuitArm > 3000) { xpQuitArm = Date.now(); $('xQuit').textContent = tx('再按一次确认放弃', 'Press again to abandon'); sfx('ui'); return; }
  xpQuitArm = 0; x.over = true; x.abandoned = true; x.pend = null; x.visit = null; xpBest(); saveXp(x); buildExp();
}
// keyboard / gamepad on the map: move the selection through the stops in reach, or through the repair / armoury cards
let xpOpt = 0;
function xpMove(k) {
  const x = G.xp; if (!x) { xpAscStep(k); return; }
  if (x.over) return;
  if (x.visit) { const n = xpOptions().length; xpOpt = (xpOpt + k + n) % n; sfx('ui'); buildExp(); return; }
  const r = x.pend ? [] : xReach(x).sort((a, b) => a.l - b.l); if (!r.length) return;
  const i = Math.max(0, r.findIndex((n) => xpSel && n.c === xpSel.c && n.l === xpSel.l));
  const n = r[Math.max(0, Math.min(r.length - 1, i + k))]; xpSel = { c: n.c, l: n.l }; sfx('ui'); buildExp();
}
function xpConfirm() { const x = G.xp; if (x && x.visit && !x.over) { xpTake(Math.min(xpOpt, xpOptions().length - 1)); xpOpt = 0; } else xpGo(); }
function xpKey(c) {
  if (c === 'ArrowLeft' || c === 'ArrowUp' || c === 'KeyW' || c === 'KeyA') xpMove(-1);
  else if (c === 'ArrowRight' || c === 'ArrowDown' || c === 'KeyS' || c === 'KeyD') xpMove(1);
  else if (c === 'Enter' || c === 'Space') { const f = document.activeElement; if (!(f && f.tagName === 'BUTTON' && f.closest && f.closest('#exped'))) xpConfirm(); }   // a focused button clicks itself
  else if (/^Digit[1-4]$/.test(c) && G.xp && G.xp.visit) { const i = +c.slice(5) - 1; if (i < xpOptions().length) { xpOpt = 0; xpTake(i); } }
  else if (c === 'Escape') { sfx('ui'); setState('title'); }
}
function xpPadNav() {
  if (padHit(14) || padHit(12)) xpMove(-1);
  else if (padHit(15) || padHit(13)) xpMove(1);
  else if (padHit(0)) xpConfirm();
  else if (padHit(3)) { if (G.xp) xpQuit(); else xpWeekStart(); }   // Y twice: abandon; with no run, Y starts the weekly route
  else if (padHit(1)) { sfx('ui'); setState('title'); }
}
function xpEnd() { saveXp(null); G.xp = null; xpSel = null; sfx('ui'); setState('title'); }
function xpTitleBtn() { const x = G.xp || loadXp(); $('btnExp').textContent = x && !x.over ? tx('继续远征', 'CONTINUE EXPEDITION') : tx('远征', 'EXPEDITION'); }

function xpLogLine(r) {   // one finished run from save.xpLog
  const D = tx(DIFFS[r.diff] ? DIFFS[r.diff].name : r.diff, DIFF_EN[r.diff] || r.diff);
  const end = r.w ? tx('通关', 'cleared') : r.a ? tx('放弃', 'abandoned') : r.m ? tx(`倒在「${misName(r.m)}」`, `fell at ${misName(r.m)}`) : tx('机体损毁', 'mech lost');
  return `${r.d} · ${r.wk ? tx('本周航线', 'weekly') + ' · ' : ''}${D}${r.lv ? ' Lv' + r.lv : ''} · ${r.w ? XCOLS : r.s}/${XCOLS} · ${end} · ${tx(`击毁 ${r.k} · ${r.n} 张卡`, `${r.k} kills · ${r.n} cards`)}`;
}
function xpLogHtml() {
  const L = (save.xpLog || []).slice(0, 4);
  if (!L.length) return '';
  return `<div class="xlog"><b>${tx('最近远征', 'Recent runs')}</b>${L.map((r) => `<div class="${r.w ? 'won' : ''}">${xpLogLine(r)}</div>`).join('')}</div>`;
}
function buildExp() {
  if (!G.xp) G.xp = loadXp();
  const x = G.xp; if (x && x.node) x.node = null;   // a reload mid-mission: the node is still there to retry
  const D = (k) => tx(DIFFS[k].name, DIFF_EN[k]), fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const go = $('xGo'), quit = $('xQuit'), info = $('xInfo');
  quit.textContent = tx('放弃远征', 'ABANDON'); xpQuitArm = 0;
  // header
  const nc = x ? Math.min(XCOLS - 1, x.at.c + 1) : 0, sec = xSecOf(nc);
  $('xSub').textContent = x ? `${tx(XSEC[sec].zh, XSEC[sec].en)} · ${x.week ? tx(`本周航线 ${x.week} · `, `Weekly route ${x.week} · `) : ''}${D(x.diff)}${x.asc ? tx(` · 远征等级 Lv ${x.asc}`, ` · ascension Lv ${x.asc}`) : ''}` : tx('三段航线 · 十二站 · 装甲、强化卡与武器一路继承，机体被击毁即远征结束', 'Three sectors · twelve stops · armour, cards and weapons carry over; lose your mech and the run is over');
  $('xStat').innerHTML = x ? `<span>${tx('装甲', 'AP')} <i class="xhp"><i style="width:${Math.round(x.hpK * 100)}%"></i></i> <b>${Math.round(x.hpK * 100)}%</b></span><span>${tx('进度', 'Stops')} <b>${x.path.length}/${XCOLS}</b></span><span>${tx('重抽', 'Rerolls')} <b>${x.rerolls}</b></span><span>${tx('本次资金', 'Credits')} <b>${x.cr} C</b></span>` : '';
  $('xSecs').innerHTML = XSEC.map((S, i) => `<div class="${x && i === sec && !x.over ? 'on' : ''}">${tx(S.zh, S.en)}</div>`).join('');
  // map
  const map = $('xMap'); map.innerHTML = '';
  const cols = x ? x.cols : null, reach = x && !x.pend && !x.visit ? xReach(x) : [];
  if (x && !xpSel && reach.length) xpSel = { c: reach[0].c, l: reach[0].l };
  const done = (n) => !!x && x.path.some((q) => q.c === n.c && q.l === n.l);
  const isGo = (n) => reach.some((q) => q.c === n.c && q.l === n.l);
  const X = (c) => ((c + 0.5) / XCOLS) * 100, Y = (l) => 16 + l * 34;
  if (cols) {
    let lines = '';
    for (let c = 0; c + 1 < cols.length; c++) for (const a of cols[c]) for (const b of cols[c + 1]) {
      if (!xLinked(a, b)) continue;
      const walked = done(a) && done(b), live = x.at.c === a.c && x.at.l === a.l && isGo(b);
      lines += `<line x1="${X(a.c) * 12}" y1="${Y(a.l) * 3}" x2="${X(b.c) * 12}" y2="${Y(b.l) * 3}" class="${walked ? 'w' : live ? 'g' : ''}"/>`;
    }
    map.innerHTML = `<svg viewBox="0 0 1200 300" preserveAspectRatio="none">${lines}</svg>`;
    for (const col of cols) for (const n of col) {
      const N = XNODE[n.type], b = document.createElement('button'), here = x.at.c === n.c && x.at.l === n.l, sel = xpSel && xpSel.c === n.c && xpSel.l === n.l;
      b.type = 'button'; b.className = 'xn' + (n.type === 'boss' ? ' boss' : '') + (done(n) ? ' done' : '') + (x.path.some((q) => q.f && q.c === n.c && q.l === n.l) ? ' fail' : '') + (isGo(n) ? ' go' : '') + (sel && isGo(n) ? ' sel' : '') + (here ? ' here' : '') + (x.lostAt && x.lostAt.c === n.c && x.lostAt.l === n.l ? ' lost' : '');
      b.style.setProperty('--nc', N.col); b.style.left = X(n.c) + '%'; b.style.top = Y(n.l) + '%';
      { const ax = !done(n) && xpAffix(n); if (ax) { b.classList.add('ax'); b.dataset.ax = tx(XAFFIX[ax].g, XAFFIX[ax].ge); } }   // affix badge on elites still ahead
      b.textContent = tx(N.g, N.ge); b.title = xpNodeName(n) + (n.m ? ' · ' + misName(n.m) : '') + (xpAffix(n) ? ' · ' + tx(XAFFIX[xpAffix(n)].zh, XAFFIX[xpAffix(n)].en) : '') + (xpBounty(n) ? ' · ' + tx(XBOUNTY[xpBounty(n)].zh, XBOUNTY[xpBounty(n)].en) : '');
      b.onclick = () => { if (!isGo(n)) return; xpSel = { c: n.c, l: n.l }; sfx('ui'); buildExp(); };
      map.appendChild(b);
    }
  } else map.innerHTML = `<div class="xempty"><div class="xleg">${Object.keys(XNODE).map((k) => `<span style="--nc:${XNODE[k].col}"><i>${tx(XNODE[k].g, XNODE[k].ge)}</i>${tx(XNODE[k].zh, XNODE[k].en)}</span>`).join('')}</div>${xpLogHtml()}</div>`;
  // info panel + main button
  go.classList.remove('hidden'); go.disabled = false; quit.classList.toggle('hidden', !x || x.over); $('xWeek').classList.toggle('hidden', !!x);
  const best = save.best['xp.' + (x ? x.diff : cfg.diff)] || 0;
  if (!x) {
    info.innerHTML = `<div class="xt" style="--nc:#ffc24a">${tx('新远征', 'NEW EXPEDITION')} · ${D(cfg.diff)}</div>`
      + `<div class="xd">${tx('从三条航线中挑路线：战斗与精英任务后三选一强化卡，维修站修理装甲，军械库更换武器，事件站随机遭遇。每段终点是头目任务，最后一站是头目连战。装甲只在任务之间少量恢复；机体被击毁远征即结束，任务目标失败则没有奖励并扣 30% 装甲。',
        'Pick your route across three lanes: battles and elites end with a pick-one-of-three upgrade, repair bays fix your armour, armouries swap weapons, event stops hold a random encounter. Each sector ends in a boss mission and the last stop is the Gauntlet. Armour only recovers a little between missions; if your mech is destroyed the run is over, and a lost objective pays nothing and costs 30% AP.')}</div>`
      + `<div class="xd">${tx('出发配装：', 'Starting loadout: ')}${xpWName(cfg.R)} · ${xpWName(cfg.L)} · ${xpWName(cfg.S)} · ${tx('难度跟随标题页选择', 'difficulty follows the title screen')} · ${tx('最佳', 'Best')} ${best >= XCOLS ? tx('通关', 'cleared') : best + '/' + XCOLS}${save.xpWins ? tx(` · 已通关 ${save.xpWins} 次`, ` · cleared ${save.xpWins}×`) : ''}</div>`
      + (xpAscMax() ? `<div class="xd xasc"><button type="button" class="xa" data-k="-1">◀</button><b>${tx('远征等级', 'Ascension')} Lv ${xpAscSel()}</b><button type="button" class="xa" data-k="1">▶</button><span title="${XASC.slice(1, xpAscSel() + 1).map((r, i) => `Lv ${i + 1} ${tx(r.zh, r.en)}`).join(' / ')}">${tx(`已解锁 Lv ${xpAscMax()}`, `Lv ${xpAscMax()} unlocked`)} · ${xpAscRules(xpAscSel())}${xpAscSel() ? tx(` · 通关奖金 +${xpAscSel() * 15}%`, ` · clear bonus +${xpAscSel() * 15}%`) : ''}</span></div>`
        : `<div class="xd dim">${tx('通关一次远征解锁「远征等级」：每级叠加一条更难的规则，通关奖金更高。', 'Clear an expedition to unlock ascension levels: each adds a harder rule on top of the last, for a bigger clear bonus.')}</div>`)
      + `<div class="xd">${tx(`本周航线 ${xWeekId()}：这一周所有人是同一张图、同样的事件，固定正规难度，每周一换。本周最佳 ${xpWeekBest() >= XCOLS ? '通关' : xpWeekBest() + '/' + XCOLS}`, `Weekly route ${xWeekId()}: the same map and events for everyone this week, always on Regular, new every Monday. Best this week ${xpWeekBest() >= XCOLS ? 'cleared' : xpWeekBest() + '/' + XCOLS}`)}</div>`;
    go.textContent = tx('开始远征', 'START EXPEDITION'); $('xWeek').textContent = tx('本周航线', 'WEEKLY ROUTE');
    info.querySelectorAll('.xa').forEach((b) => { b.onclick = () => xpAscStep(+b.dataset.k); });
  } else if (x.over) {
    info.innerHTML = `<div class="xt" style="--nc:${x.won ? '#ffc24a' : '#ff6a5a'}">${x.won ? tx('远征完成', 'EXPEDITION COMPLETE') : x.abandoned ? tx('远征已放弃', 'EXPEDITION ABANDONED') : tx('远征失败', 'EXPEDITION FAILED')}</div>`
      + `<div class="xm">${tx(`推进 ${x.won ? XCOLS : x.path.length}/${XCOLS} 站`, `${x.won ? XCOLS : x.path.length}/${XCOLS} stops`)}${x.lostAt ? ' · ' + tx('倒在 ', 'fell at ') + misName(x.lostAt.m) : ''}</div>`
      + `<div class="xd">${tx('任务', 'Missions')} ${x.missions}${x.fails ? tx(`（失败 ${x.fails}）`, ` (${x.fails} failed)`) : ''}${x.bounties ? ' · ' + tx(`悬赏 ${x.bounties}`, `Bounties ${x.bounties}`) : ''} · ${tx('击毁', 'Kills')} ${x.kills} · ${tx('作战时间', 'Time')} ${fmt(x.t)} · ${tx('资金', 'Credits')} ${x.cr} C · ${tx('最佳', 'Best')} ${best >= XCOLS ? tx('通关', 'cleared') : best + '/' + XCOLS}${x.week ? tx(` · 本周航线最佳 ${xpWeekBest(x.week) >= XCOLS ? '通关' : xpWeekBest(x.week) + '/' + XCOLS}`, ` · weekly best ${xpWeekBest(x.week) >= XCOLS ? 'cleared' : xpWeekBest(x.week) + '/' + XCOLS}`) : ''}</div>`;
    go.textContent = tx('结束远征', 'END EXPEDITION');
  } else if (x.pend) {
    info.innerHTML = `<div class="xt" style="--nc:#ffc24a">${tx('待领取', 'UNCLAIMED')}</div><div class="xm">${x.pend.ev && XEV[x.pend.ev] ? tx(`${XEV[x.pend.ev].zh}：三选一强化${x.pend.tier === 'elite' ? '（必有史诗）' : ''}`, `${XEV[x.pend.ev].en}: pick one of three${x.pend.tier === 'elite' ? ' (one epic)' : ''}`) : tx('任务奖励：三选一强化', 'Mission reward: pick one of three')}</div>`;
    go.textContent = tx('领取奖励', 'CLAIM REWARD');
  } else if (x.visit) {
    const N = XNODE[x.visit.type] || XRNODE, E = x.visit.type === 'event' && XEV[x.visit.ev];
    info.innerHTML = E ? `<div class="xt" style="--nc:${N.col}">${tx(N.zh, N.en)} · ${tx(E.zh, E.en)}</div><div class="xd">${tx(E.d, E.de)}</div><div class="xopts"></div>`
      : `<div class="xt" style="--nc:${N.col}">${tx(N.zh, N.en)}</div><div class="xd">${x.visit.type === 'repair' ? tx('选一项：', 'Choose one:') : x.visit.type === 'relic' ? tx('头目战利品：选一件遗物带完整趟远征，每件都有代价，也可以不拿：', 'Boss spoils: take one relic for the rest of the run. Each has a cost; you can pass:') : x.visit.type === 'shop' ? tx(`用机库资金购买一项（现有 ${save.cr} C），也可以直接离开：`, `Buy one thing with hangar credits (you have ${save.cr} C), or just leave:`) : tx('选一把武器换上，或者不换：', 'Take one weapon, or keep yours:')}</div><div class="xopts"></div>`;
    const box = info.querySelector('.xopts');
    xpOptions().forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--nc', o.col || N.col); b.innerHTML = `<b></b><span></span>`; b.querySelector('b').textContent = o.t; b.querySelector('span').textContent = o.d; b.title = o.d; b.onclick = () => xpTake(i); if (o.off) b.classList.add('off'); if (!touch.active && i === xpOpt) b.classList.add('on'); box.appendChild(b); });
    go.classList.add('hidden');
  } else {
    const n = xpSel && reach.find((q) => q.c === xpSel.c && q.l === xpSel.l);
    if (!n) { info.innerHTML = `<div class="xd">${tx('选择下一站', 'Choose your next stop')}</div>`; go.disabled = true; go.textContent = tx('出发', 'GO'); }
    else {
      const N = XNODE[n.type];
      let h = `<div class="xt" style="--nc:${N.col}">${xpNodeName(n)}${n.c === XCOLS - 1 ? tx(' · 终点', ' · FINAL') : ''}</div>`;
      if (n.m) {
        const M = MISSIONS[n.m], sc = xNodeScale(n, x), I = MINFO[n.m] || {};
        h += `<div class="xm">${misName(n.m)}</div><div class="xd">${M.desc}</div>`;
        h += `<div class="xd">${tx('敌方耐久', 'Enemy AP')} ×${sc.hp.toFixed(2)} · ${tx('敌方伤害', 'enemy damage')} ×${sc.dmg.toFixed(2)} · ${tx('奖励：', 'Reward: ')}${n.type === 'boss' ? (n.c < x.cols.length - 1 ? tx('史诗 + 换装三选一 · 修复 30% · 重抽 +1 · 遗物三选一', 'epic + weapon pick · repair 30% · +1 reroll · one of three relics') : tx('史诗 + 换装三选一 · 修复 30% · 重抽 +1', 'epic + weapon pick · repair 30% · +1 reroll')) : n.type === 'elite' ? tx(`必有史诗的三选一 · 资金 +${Math.round(XPR.eliteCr * DIFFS[x.diff].cr * (xpAffix(n) ? XAFFIX_CR : 1))} C`, `a pick with one epic · +${Math.round(XPR.eliteCr * DIFFS[x.diff].cr * (xpAffix(n) ? XAFFIX_CR : 1))} C`) : tx('三选一强化', 'pick one of three')}</div>`;
        const ax = xpAffix(n); if (ax) h += `<div class="xd xax">${xpAffixLine(ax)}</div>`;
        const bq = xpBounty(n); if (bq) h += `<div class="xd xbq">${xpBountyLine(bq)}</div>`;
        if (I.b) h += `<div class="xd dim">${tx(I.b, I.be)}</div>`;
      } else h += `<div class="xd">${n.type === 'event' ? tx('未知遭遇：补给、交易或冒险，进去才知道。不用作战，每个选项都有代价或收获。', 'An unknown encounter: supplies, a trade or a gamble, revealed when you enter. No fighting; every choice has a price or a payoff.') : n.type === 'repair' ? tx('修理装甲、换取重抽，或者出售零件换资金。', 'Repair armour, buy a reroll, or sell spares for credits.') : n.type === 'shop' ? tx(`用机库资金买一张强化卡或整备装甲（现有 ${save.cr} C），也可以什么都不买。`, `Spend hangar credits on an upgrade card or an overhaul (you have ${save.cr} C), or buy nothing.`) : tx('三把你没有的武器任选其一换上，也可以不换。', 'Three weapons you are not carrying: swap one in, or keep yours.')}</div>`;
      info.innerHTML = h; go.textContent = n.m ? tx('出击', 'SORTIE') : tx('进入', 'ENTER');
    }
  }
  const cards = x ? x.picks.filter((k) => typeof k !== 'object') : [];   // weapon swaps already show in the loadout line
  $('xBuild').innerHTML = x ? `${tx('配装：', 'Loadout: ')}${xpWName(x.lo.R)} · ${xpWName(x.lo.L)} · ${xpWName(x.lo.S)}` + (cards.length ? `<br>${tx('构筑：', 'Build: ')}${buildChips({ picks: cards })}` : '') + ((x.relics || []).length ? `<br>${tx('遗物：', 'Relics: ')}<span class="xrel">${xpRelicNames(x)}</span>` : '') : '';
  if (!touch.active) $('xBuild').innerHTML += `<div class="xkeys">${pad.active ? (x ? tx('手柄：方向键选择 · A 确认 · B 返回 · Y 两次放弃', 'Pad: d-pad to choose · A to confirm · B back · Y twice to abandon') : tx('手柄：A 开始远征 · Y 本周航线 · B 返回', 'Pad: A to start · Y for the weekly route · B back')) : tx('键盘：方向键选择 · 回车确认 · 数字键选维修 / 武器 · Esc 返回', 'Keys: arrows to choose · Enter to confirm · 1–4 for repairs / weapons · Esc back')}</div>`;
}

// ------------------------------------------------------------------ ion storm (shrinking safe zone)
// Each wave start picks a smaller circle inside the current one; after a short delay the wall closes in on it.
// Outside the wall the player takes damage that grows with how far out they are. Enemies are unaffected.
const STORM = { r0: 165, k: 0.72, minR: 44, wait: 9, dur: 32, dps: 20 };
const stormWall = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true).translate(0, 0.5, 0);
  const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying float vY; void main() { vUv = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; varying vec2 vUv; varying float vY;
      void main() {
        float s = 0.5 + 0.5 * sin(vUv.x * 420.0 + vY * 9.0 - uT * 2.6);
        float s2 = 0.5 + 0.5 * sin(vUv.x * 150.0 - vY * 5.0 + uT * 1.3);
        float edge = exp(-vY * 30.0);
        float fade = 1.0 - smoothstep(0.35, 1.0, vY);
        vec3 c = mix(vec3(0.55, 0.22, 1.0), vec3(0.15, 1.0, 0.8), s * s2);
        gl_FragColor = vec4(c * (0.55 + 1.6 * edge), ((0.1 + 0.22 * s * s2) * fade + edge * 0.7));
      }` });
  const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.renderOrder = 5; scene.add(o); return o;
})();
const stormNext = (() => {
  const g = new THREE.RingGeometry(0.985, 1, 160).rotateX(-Math.PI / 2);
  const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe0f0ff).multiplyScalar(1.4), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  o.visible = false; o.renderOrder = 4; scene.add(o); return o;
})();
// ------------------------------------------------------------------ sky elevator: tether + collar rings sliding down, rising cloud
// puffs, a cloud sea that falls away below the deck, and the sky blended from stage to stage as the platform climbs
let asc = null;
const _ecA = new THREE.Color(), _ecB = new THREE.Color();
const lcol = (a, b, k) => _ecA.set(a).lerp(_ecB.set(b), k).getHex(), lnum = (a, b, k) => a + (b - a) * k;
function mixEnv(A, B, k) {
  return { top: lcol(A.top, B.top, k), hor: lcol(A.hor, B.hor, k), fog: [lnum(A.fog[0], B.fog[0], k), lnum(A.fog[1], B.fog[1], k)],
    hemi: [lcol(A.hemi[0], B.hemi[0], k), lcol(A.hemi[1], B.hemi[1], k), lnum(A.hemi[2], B.hemi[2], k)], sun: [lcol(A.sun[0], B.sun[0], k), lnum(A.sun[1], B.sun[1], k)],
    env: lnum(A.env, B.env, k), exp: lnum(A.exp, B.exp, k), dir: [0, 1, 2].map((i) => lnum(A.dir[i], B.dir[i], k)), disc: lnum(A.disc, B.disc, k),
    stars: lnum(+A.stars || 0, +B.stars || 0, k), earth: B.earth, cl: lnum(clOf(A), clOf(B), k) };
}
function buildAscent(group) {
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.4, metalness: 0.8 });
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 3600, 24, 1, true), metal));
  const glow = new THREE.MeshBasicMaterial({ color: 0x7fe8ff });
  for (let k = 0; k < 4; k++) group.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 3600, 0.45).translate(Math.cos(k * Math.PI / 2 + 0.4) * 5.6, 0, Math.sin(k * Math.PI / 2 + 0.4) * 5.6), glow));
  addSolid(0, 0, 11, 11, 400, 0, 'tether');
  const ringG = new THREE.TorusGeometry(6.8, 0.5, 8, 32).rotateX(Math.PI / 2), ringM = new THREE.MeshBasicMaterial({ color: 0x58d8ff });
  const rings = []; for (let i = 0; i < 16; i++) { const r = new THREE.Mesh(ringG, ringM); r.position.y = -360 + i * 45; group.add(r); rings.push(r); }
  const seaU = { uT: { value: 0 }, cA: { value: new THREE.Color(0xffffff) }, cB: { value: new THREE.Color(0x9fb4c8) }, cover: { value: 0.45 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: seaU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT; uniform vec3 cA; uniform vec3 cB; uniform float cover; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){ vec2 p = vW.xz * 0.0016 + vec2(uT * 0.004, uT * 0.0025); float f = fbm(p);
        float m = smoothstep(cover - 0.12, cover + 0.18, f);
        vec3 c = mix(cB, cA, m * (0.75 + 0.25 * fbm(p * 3.0 + 7.0)));
        float d = length(vW.xz - cameraPosition.xz), fade = 1.0 - smoothstep(2400.0, 4400.0, d);
        gl_FragColor = vec4(c, fade); }` }));
  sea.position.y = -140; sea.renderOrder = -5; sea.frustumCulled = false; group.add(sea);
  const pm = new THREE.SpriteMaterial({ map: TEX.softTex, color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false });
  const puffs = [];
  const placePuff = (s, y) => { const a = Math.random() * 6.283, r = PLAT.R + 25 + Math.random() * 260; s.position.set(Math.cos(a) * r, y, Math.sin(a) * r); s.scale.setScalar(50 + Math.random() * 70); };
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(pm); placePuff(s, -260 + Math.random() * 480); group.add(s); puffs.push(s); }
  asc = { rings, sea, seaU, pm, puffs, placePuff, v: 18, vT: 18, y: -140, yT: -140, puff: 1, puffT: 1, cA: new THREE.Color(0xffffff), cB: new THREE.Color(0x9fb4c8), cover: 0.45 };
}
function setStage(i, now) {
  const M = MISSIONS[cfg.mission], L = M.ascend, st = L[Math.min(i, L.length - 1)], E = ENVS[st.env];
  PHYS.g = st.g;
  if (now || !run.envCur) { applyEnv(E); run.envCur = E; run.envBl = null; }
  else run.envBl = { A: run.envCur, B: E, t: 0, T: 9 };
  if (!asc) return;
  asc.yT = st.y; asc.vT = st.v; asc.puffT = st.puff; asc.cA.set(st.cA); asc.cB.set(st.cB); asc.cover = st.cover;
  if (now) { asc.y = st.y; asc.v = st.v; asc.puff = st.puff; asc.seaU.cA.value.copy(asc.cA); asc.seaU.cB.value.copy(asc.cB); asc.seaU.cover.value = st.cover; }
}
function ascentLogic(dt) {
  if (!asc || !PLAT.R) return;
  const b = run.envBl;
  if (b) { b.t += dt; const k = Math.min(1, b.t / b.T), e = k * k * (3 - 2 * k), E = mixEnv(b.A, b.B, e); applyEnv(E); if (k >= 1) { run.envBl = null; run.envCur = b.B; } else run.envCur = E; }
  const k = Math.min(1, dt * 0.25);
  asc.y += (asc.yT - asc.y) * k; asc.v += (asc.vT - asc.v) * k; asc.puff += (asc.puffT - asc.puff) * k;
  asc.sea.position.y = asc.y; asc.pm.opacity = 0.5 * asc.puff;
  asc.seaU.cA.value.lerp(asc.cA, k); asc.seaU.cB.value.lerp(asc.cB, k); asc.seaU.cover.value += (asc.cover - asc.seaU.cover.value) * k; asc.seaU.uT.value += dt;
  for (const r of asc.rings) { r.position.y -= asc.v * dt; if (r.position.y < -360) r.position.y += 16 * 45; }
  for (const s of asc.puffs) { s.position.y -= asc.v * 1.6 * dt; if (s.position.y < -280) asc.placePuff(s, 220 + Math.random() * 60); }
}

function shrinkStorm(i) {
  const R = run.ring, last = i >= run.waves.length - 1;
  const r1 = Math.max(STORM.minR, R.r * (i === 0 ? 0.82 : STORM.k) * (last ? 0.85 : 1));
  const room = Math.max(0, R.r - r1) * 0.75, a = Math.random() * 6.28, m = Math.random() * room;
  let x1 = R.x + Math.cos(a) * m, z1 = R.z + Math.sin(a) * m;
  const lim = ARENA - r1 * 0.6; x1 = Math.max(-lim, Math.min(lim, x1)); z1 = Math.max(-lim, Math.min(lim, z1));
  Object.assign(R, { x0: R.x, z0: R.z, r0: R.r, x1, z1, r1, t: 0, T: STORM.dur * (last ? 0.8 : 1), wait: i === 0 ? 4 : STORM.wait });
  stormNext.visible = true; stormNext.position.set(x1, 0.25, z1); stormNext.scale.setScalar(r1);
  if (i > 0) showHint(T_`风暴将在 ${Math.round(R.wait)} 秒后收缩 · 白圈是下一个安全区`, 3);
}
function stormLogic(dt) {
  const R = run.ring, p = G.player;
  if (R.wait > 0) R.wait -= dt;
  else if (R.t < R.T) {
    R.t = Math.min(R.T, R.t + dt); const k = R.t / R.T, e = k * k * (3 - 2 * k);
    R.x = R.x0 + (R.x1 - R.x0) * e; R.z = R.z0 + (R.z1 - R.z0) * e; R.r = R.r0 + (R.r1 - R.r0) * e;
    if (R.t >= R.T) stormNext.visible = false;
  }
  stormWall.position.set(R.x, -1, R.z); stormWall.scale.set(R.r, 70, R.r); stormWall.material.uniforms.uT.value = G.time;
  const out = p.alive ? Math.hypot(p.pos.x - R.x, p.pos.z - R.z) - R.r : -1;
  R.out = out;
  if (out > 0) {
    hurtPlayer(STORM.dps * (1 + Math.min(2, out / 25)) * dt, 'storm'); G.stormT += dt; R.outT += dt;
    if (!R.said) { R.said = true; showHint(T_('离子风暴 · 安全区外持续受伤，离得越远越痛 · 回到圈内'), 3.5); }
    if (Math.random() < dt * 3) sfx('stormz', 0);
    if (Math.random() < 0.4) fx.sparks(p.center(new V3()).add(new V3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4)), null, 1, Math.random() < 0.5 ? 0xb080ff : 0x50ffd0, 9, 0.8, 0.25, 0.15);
  } else R.outT = 0;
}
G.onTether = () => { if (!run.tetherSaid) { run.tetherSaid = true; showHint(T_('被钩锁拖拽 · 急闪（Shift）或跃迁挣断钢缆 · 也可以集火钩锁机'), 4); } };

// ------------------------------------------------------------------ capture zones (uplink mission)
const ZONE_R = 13, CAP_T = 6, UP_RATE = 0.0045, GROUND = new Set(['walker', 'prism', 'bulwark', 'raider', 'turret', 'boss']);
const ZCOL = { P: 0x5fe3ff, E: 0xff4a3a, N: 0xe8e8e8 };
let zoneGroup = null;
const zoneKits = [];
function clearZones() {
  for (const o of zoneKits) scene.remove(o); zoneKits.length = 0;
  if (!zoneGroup) return;
  zoneGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  scene.remove(zoneGroup); zoneGroup = null;
}
function makeZones(list, o = {}) {
  const ZR = o.R || ZONE_R, kind = o.kind || 'zone';
  if (!o.append) { clearZones(); zoneGroup = new THREE.Group(); scene.add(zoneGroup); }
  const addM = (op) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  return list.map(([x, z], i) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(ZR - 0.5, ZR, 72).rotateX(-Math.PI / 2), addM(0.9)); ring.position.set(x, 0.14, z);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(ZR, 48).rotateX(-Math.PI / 2), addM(0.07)); disc.position.set(x, 0.1, z);
    const prog = new THREE.Mesh(new THREE.RingGeometry(ZR - 2.4, ZR - 1.3, 72, 1, 0, 0.01).rotateX(-Math.PI / 2), addM(0.85)); prog.position.set(x, 0.16, z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.1, 70, 12, 1, true), addM(0.22)); beam.position.set(x, 35, z);
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.6, metalness: 0.4 })); pylon.position.set(x, 1.1, z); pylon.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), addM(1)); lamp.position.set(x, 2.5, z);
    zoneGroup.add(ring, disc, prog, beam);
    if (kind === 'cache') {   // data terminal model (shared kit geometry: removed, never disposed)
      const q = Math.round(Math.random() * 4) % 4, m = cloneKit('F_Cache'); m.position.set(x, 0, z); m.rotation.y = q * Math.PI / 2;
      scene.add(m); zoneKits.push(m); addSolid(x, z, q % 2 ? 1.2 : 1.8, q % 2 ? 1.8 : 1.2, 2.4);
    } else zoneGroup.add(pylon, lamp);
    const Z = { name: o.names ? o.names[i] : 'ABC'[i], kind, R: ZR, x, z, pos: new V3(x, 0, z), k: kind === 'zone' ? -1 : 0, own: kind === 'zone' ? 'E' : 'N', pin: false, ein: 0, ring, disc, prog, beam, lamp, shownK: 9, col: -1 };
    paintZone(Z, 0);
    return Z;
  });
}
function paintZone(z, t) {
  const contest = z.pin && z.ein > 0;
  let base = z.own === 'P' ? ZCOL.P : z.own === 'E' ? ZCOL.E : ZCOL.N;
  if (z.kind === 'cache' && z.own !== 'P') base = z.pin ? (Math.sin(t * 8) > 0 ? 0xffd23a : 0xfff0a0) : z.k > 0 ? 0xffd23a : ZCOL.N;
  if (z.kind === 'evac') base = 0x6dff9a;
  const c = contest && Math.sin(t * 12) > 0 ? 0xffd23a : base;
  if (c !== z.col) { z.col = c; for (const m of [z.ring, z.disc, z.beam, z.lamp]) m.material.color.set(c); }
  z.beam.material.opacity = z.own === 'P' ? 0.3 : 0.18;
  z.disc.material.opacity = z.pin ? 0.13 : 0.07;
  const kk = Math.round(Math.abs(z.k) * 60) / 60;
  if (kk !== z.shownK) {
    z.shownK = kk; z.prog.geometry.dispose();
    z.prog.geometry = new THREE.RingGeometry(z.R - 2.4, z.R - 1.3, 72, 1, Math.PI / 2, Math.max(0.01, kk * Math.PI * 2)).rotateX(-Math.PI / 2);
  }
  z.prog.material.color.set(z.kind === 'evac' ? 0x6dff9a : z.k >= 0 ? ZCOL.P : ZCOL.E);
}
function zoneSpot(z, r0, r1) {
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0), q = new V3(z.x + Math.cos(a) * r, 0, z.z + Math.sin(a) * r);
    if (!pointInSolid(new V3(q.x, 1, q.z), 3)) return q;
  }
  return new V3(z.x, 0, z.z);
}
// counterattack target: a zone the player holds and is far from (else the nearest one)
function attackZone() {
  const p = G.player.pos; let best = null, bs = -1;
  for (const z of run.zones) { const d = Math.hypot(z.x - p.x, z.z - p.z) + (z.own === 'P' ? 400 : 0); if (d > bs) { bs = d; best = z; } }
  return best;
}
// ------------------------------------------------------------------ push the line (v44): squads roll out, the enemy sends waves
const LANE_WAVE = { t: 20, cap: 10 };
function laneWave(n, room) {
  const t = run.t;
  const S = t < 60 ? { walker: 2, drone: 2 } : t < 140 ? { walker: 3, drone: 2, bulwark: 1, shade: 1 } : { walker: 3, drone: 3, bulwark: 1, shade: 1, gunship: Math.random() < 0.4 ? 1 : 0 };
  for (const k of ['gunship', 'shade', 'bulwark', 'drone', 'walker']) { let tot = Object.values(S).reduce((a, v) => a + v, 0); while (tot > room && S[k] > (k === 'walker' ? 1 : 0)) { S[k]--; tot--; } }
  const at = (air) => {
    for (let i = 0; i < 40; i++) {
      const x = LANE.cit[0] - 18 - Math.random() * 10, z = (Math.random() - 0.5) * 44;   // behind the citadel
      if (!air && pointInSolid(new V3(x, 1, z), 3)) continue;
      return new V3(x, air ? groundAt(x, z, 99) + 10 + Math.random() * 5 : 0, z);
    }
    return new V3(LANE.cit[0] - 20, air ? 12 : 0, 0);
  };
  const n0 = G.enemies.length;
  for (let k = 0; k < (S.walker || 0); k++) new Walker(at(false));
  for (let k = 0; k < (S.bulwark || 0); k++) new Bulwark(at(false));
  for (let k = 0; k < (S.drone || 0); k++) new Drone(at(true));
  for (let k = 0; k < (S.gunship || 0); k++) new Gunship(at(true));
  for (let k = 0; k < (S.shade || 0); k++) new Shade(at(true));
  for (const e of G.enemies.slice(n0)) if (GROUND.has(e.kind) && G.core) { e.goalP = G.core.pos; e.goalR = 22; }
  if (S.shade && !run.shadeSaid) { run.shadeSaid = true; showHint(T_('幽影（紫色光环）正在隐藏身边的敌机 · 隐身的敌机无法锁定，开火或靠近时现形 · 先击落幽影'), 5); }
}
function laneLogic(dt) {
  const L = G.lane, p = G.player; if (!L) return;
  if (!L.cit.alive) {
    if (!run.won) { run.won = true; banner('MISSION COMPLETE', T_('敌方要塞已攻破'), false); sfx('wave'); run.deathT = 3.5; }
    run.deathT -= dt; if (run.deathT <= 0) finish(true);
    return;
  }
  if (!run.finalOn && !L.towers.some((t) => t.alive)) {
    run.finalOn = true;
    const M = MISSIONS[cfg.mission];
    G.boss = new Boss(new V3(LANE.cit[0] + 26, 0, 0), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('要塞护盾已瓦解'), T_('「暴君」从要塞出击 · 攻破要塞即可获胜'), true); sfx('alarm'); run.laneT = Math.max(run.laneT, 30);
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
  }
  run.laneT -= dt;
  if (run.laneT <= 0) {
    run.laneT = LANE_WAVE.t; run.laneN++;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && !e.isObjective && e.kind !== 'boss').length;
    if (LANE_WAVE.cap - foes >= 2) laneWave(run.laneN, LANE_WAVE.cap - foes);
  }
}

// ---- v45 beacon run director: squads appear around the gates ahead of you, engineers race on to weld turrets there
const BCN_SMALL = new Set(['drone', 'crawler', 'swarm', 'turret']);
function nearGate(i, air, r0 = 16, r1 = 34) {
  const B = G.beacon, g = B.gates[i % BEACON.n];
  for (let k = 0; k < 40; k++) {
    const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0), x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r;
    if (Math.abs(x) > ARENA - 10 || Math.abs(z) > ARENA - 10) continue;
    if (!air && pointInSolid(new V3(x, 1, z), 3)) continue;
    return new V3(x, air ? groundAt(x, z, 99) + 9 + Math.random() * 7 : 0, z);
  }
  return new V3(g.x + 20, air ? 14 : 0, g.z);
}
function beaconSquad() {
  const B = G.beacon, k = B.i / BEACON.total, at = B.i + 2;
  const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss').length;
  if (foes >= 7) return;
  const engs = G.enemies.filter((e) => e.kind === 'engineer' && e.alive).length, n0 = G.enemies.length;
  for (let n = 0; n < 2; n++) new Drone(nearGate(at, true));
  new Walker(nearGate(at, false));
  if (k > 0.25) { if (Math.random() < 0.5) new Bulwark(nearGate(at + 1, false)); else new Walker(nearGate(at + 1, false)); }
  if (k > 0.45 && Math.random() < 0.55) new Gunship(nearGate(at + 1, true, 30, 50));
  if (k > 0.65) new Walker(nearGate(at, false));
  if (engs < 2 && run.bcnN % 2 === 0) new Engineer(nearGate(at, false, 20, 40));
  for (const e of G.enemies.slice(n0)) e.bcnBorn = run.t;
  run.bcnN++;
}
// ---- v51 decapitation director: four commanders (combat.js Marshal; one real, three holographic decoys) each with an escort
// walker and a dazzler; squads land beside the nearest unidentified commander (or the fleeing real one) every 20 s
function decapGarrison() {
  G.decap.ms.forEach((m, i) => { const w = new Walker(nearPt(m.pos.x, m.pos.z, false, 12, 24)); w.goalP = m.home; w.goalR = 18; if (i % 2 === 0) { const d = new Dazzler(nearPt(m.pos.x, m.pos.z, true, 18, 30)); d.home = m.home; } });
}
function dcFoes() { return G.enemies.filter((e) => e.alive && !e.dying && !e.hacked && e.kind !== 'marshal' && e.kind !== 'turret' && e.kind !== 'boss' && e.kind !== 'raider').length; }
function decapAnchor() {
  const S = G.decap, p = G.player;
  if (S.found && S.real && S.real.alive) return S.real.pos;
  let best = null, bd = 1e9; for (const m of S.ms) if (m.alive && !m.known) { const d = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z); if (d < bd) { bd = d; best = m.pos; } }
  return best || p.pos;
}
function decapSquad() {
  const a = decapAnchor(), cap = 7, f0 = dcFoes(); if (f0 >= cap) return;
  run.dcN++;
  new Walker(nearPt(a.x, a.z, false, 26, 44));
  if (f0 + 1 < cap) (run.dcN % 2 ? new Bulwark(nearPt(a.x, a.z, false, 28, 46)) : new Drone(nearPt(a.x, a.z, true, 30, 46)));
  if (run.dcN >= 2 && f0 + 2 < cap && G.enemies.filter((e) => e.kind === 'dazzler' && e.alive && !e.dying).length < 3) new Dazzler(nearPt(a.x, a.z, true, 30, 50));
}
function decapLogic(dt) {
  const S = G.decap; if (!S) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (S.real && !S.real.alive && !S.escaped) { run.won = true; banner('MISSION COMPLETE', T_`敌方指挥官被击毁 · 用时 ${Math.floor(run.t / 60)}:${String(Math.floor(run.t % 60)).padStart(2, '0')}`, false); sfx('wave'); run.deathT = 3.5; return; }
  if (!S.found) { const w = S.t > DECAP.alertAt - 15 ? 2 : S.t > DECAP.alertAt - 60 ? 1 : 0; if (w > run.dcWarn) { run.dcWarn = w; banner(T_('指挥官起疑'), w === 2 ? T_('15 秒后它会自行撤离') : T_('一分钟内找不出真身，它就会撤离'), true); sfx('alarm'); } }
  run.dcT -= dt;
  if (run.dcT <= 0) { run.dcT = S.found ? 18 : 24; decapSquad(); }
}
G.onVipFound = (m, why) => {
  const P = G.player, d = Math.round(Math.hypot(G.decap.pad.x - m.pos.x, G.decap.pad.z - m.pos.z));
  banner(T_('目标确认'), why === 'alert' ? T_`指挥官起疑了 · 正赶往 ${d} m 外的运输机` : T_`真正的指挥官 · 正赶往 ${d} m 外的运输机`, true); sfx('alarm');
  showHint(T_('干扰力场已失效 · 运输机 28 秒后在红色光柱处降落，登机要 7 秒 · 在那之前击毁它'), 4);
  new Walker(nearPt(m.pos.x, m.pos.z, false, 14, 24));
};
G.onDecoyFound = (m) => { const S = G.decap, k = S.ms.filter((x) => !x.real && x.known).length; banner(T_('全息诱饵'), T_`${k}/${S.ms.length - 1} · 它要炸了，离远点`, true); if (!G.dcSaid) { G.dcSaid = true; showHint(T_('诱饵被识破后会自爆并放出两架无人机 · 继续扫描下一台'), 3.5); } };
G.onDecoyPop = (at) => { new Drone(nearPt(at.x, at.z, true, 4, 10)); new Drone(nearPt(at.x, at.z, true, 4, 10)); };
G.onVipBoard = () => { banner(T_('目标正在登机'), T_('7 秒内击毁它'), true); sfx('alarm'); };
G.onVipGuard = (m) => { new Boss(nearPt(m.pos.x, m.pos.z, false, 16, 28), mctx, 'lancer', 0.7); showHint(T_('指挥官呼叫了护卫机甲「枪骑兵」'), 3); };
G.onDazzle = () => { sfx('hurt', 0); if (!G.dazSaid) { G.dazSaid = true; showHint(T_('被眩惑机强光致盲 · 它亮起蓄力时把视线移开或躲到掩体后'), 4); } };

// ---- v50 sabotage director: four pylons (combat.js updateSabot) each with a walker and a turret, a reviver from the start;
// squads land beside the pylon nearest to you every 18 s, a planted charge brings two walkers running; the Phantom comes
// once all four are down
function sabotGarrison() {
  G.sabot.gens.forEach((g, i) => { new Walker(nearPt(g.x, g.z, false, 14, 26)); new Turret(nearPt(g.x, g.z, false, 12, 22)); (i % 2 ? new Bulwark(nearPt(g.x, g.z, false, 16, 28)) : new Walker(nearPt(g.x, g.z, false, 14, 26))); });
  new Reviver(nearPt(0, -20, true, 0, 20));
}
function sabFoes() { return G.enemies.filter((e) => e.alive && !e.dying && !e.hacked && e.kind !== 'boss' && e.kind !== 'turret').length; }
function sabotSquad() {
  const S = G.sabot, p = G.player;
  let g = sabTarget(p.pos); if (!g) { let bd = 1e9; for (const k of S.gens) if (k.alive) { const d = Math.hypot(k.x - p.pos.x, k.z - p.pos.z); if (d < bd) { bd = d; g = k; } } }
  const ax = g ? g.x : 0, az = g ? g.z : 0, cap = 7, f0 = sabFoes();
  if (f0 >= cap) return;
  run.sbN++;
  new Walker(nearPt(ax, az, false, 26, 46));
  if (f0 + 1 < cap) (run.sbN % 2 ? new Bulwark(nearPt(ax, az, false, 30, 50)) : new Walker(nearPt(ax, az, false, 26, 46)));
  if (run.sbN >= 2 && f0 + 2 < cap) new Drone(nearPt(ax, az, true, 30, 48));
  const revs = G.enemies.filter((e) => e.kind === 'reviver' && e.alive && !e.dying).length;
  if (run.sbN >= 2 && revs < (S.done >= 2 ? 2 : 1) && f0 + 3 < cap) new Reviver(nearPt(ax, az, true, 40, 60));
}
function sabotLogic(dt) {
  const S = G.sabot; if (!S) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (S.done >= S.gens.length && run.sbBoss && !(G.boss && G.boss.alive)) { run.won = true; banner('MISSION COMPLETE', T_`四座能源塔全部摧毁 · 轨道炮剩余 ${Math.ceil(S.t)} 秒`, false); sfx('wave'); run.deathT = 3.5; return; }
  if (!run.sbBoss && S.done >= S.gens.length) {
    run.sbBoss = true; const M = MISSIONS[cfg.mission];
    G.boss = new Boss(nearPt(0, 0, false, 20, 40), mctx, 'phantom', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.phantom.name; $('bossBox').classList.remove('hidden');
    banner(T_('能源塔全部炸毁'), T_('「幻影」出击 · 击破它'), true); sfx('alarm');
  }
  if (S.done < S.gens.length) {
    const w = S.t < 30 ? 3 : S.t < 60 ? 2 : S.t < 120 ? 1 : 0;
    if (w > run.sbWarn) { run.sbWarn = w; banner(T_('轨道炮充能'), T_`剩余 ${Math.ceil(S.t)} 秒 · 还有 ${S.gens.length - S.done} 座能源塔`, true); sfx('alarm'); }
  }
  run.sbT -= dt;
  if (run.sbT <= 0) { run.sbT = 16; if (!(G.boss && G.boss.alive)) sabotSquad(); }
}
G.onSabPlant = (g, c) => {
  if (!G.sabSaid) { G.sabSaid = true; showHint(T_('炸药已安放 · 22 秒后引爆 · 敌方步行机会冲过去拆弹，守住它，引爆前离开 15 m'), 4); }
  const f0 = sabFoes();
  for (let k = 0; k < 2; k++) if (f0 + k < 9) new Walker(nearPt(g.x, g.z, false, 36, 52));
};
G.onSabDefuse = () => { banner(T_('炸药被拆除'), T_('回去重新安放'), true); };
G.onGenDown = (g) => { const S = G.sabot; if (S && S.done < S.gens.length) showHint(T_`能源塔被摧毁 · 还剩 ${S.gens.length - S.done} 座`, 2.5); };
G.onReviveStart = () => { if (!G.revSaid) { G.revSaid = true; showHint(T_('复苏者正在重建残骸 · 打断它（短时间内造成大量伤害）或打碎地上的残骸'), 4); } };
G.onCamo = (on) => { if (on && !G.camoSaid) { G.camoSaid = true; showHint(T_('光学迷彩：10 m 外的敌人看不见你 · 开火命中后 0.8 秒现形'), 3); } };

// ---- v49 evacuation director: civilians walk three roads to the pad (combat.js updateEvac); squads of weavers / walkers
// (later drones and gunships) land beside whoever is walking; the Tyrant comes at 26 saved
function rescueSquad() {
  const foes = G.enemies.filter((e) => e.alive && !e.dying && !e.hacked && e.kind !== 'boss').length;
  if (foes >= run.rsCap) return;
  const walk = evacWalking();
  let ax, az;
  if (walk.length) { const c = walk[Math.floor(Math.random() * walk.length)]; ax = c.pos.x; az = c.pos.z; }
  else { const r = EVAC.routes[Math.floor(Math.random() * 3)]; ax = r[1][0]; az = r[1][1]; }
  run.rsN++;
  new Weaver(nearPt(ax, az, false, 40, 60));
  if (foes + 1 < run.rsCap) new Walker(nearPt(ax, az, false, 40, 62));
  if (run.rsN >= 2 && foes + 2 < run.rsCap) new Drone(nearPt(ax, az, true, 34, 50));
  if (run.rsN >= 4 && foes + 3 < run.rsCap && Math.random() < 0.5) new Gunship(nearPt(ax, az, true, 50, 70));
  if (!G.rescueSaid) { G.rescueSaid = true; showHint(T_('敌军正在接近平民 · 织网者（蜘蛛）会喷蛛网把人粘住'), 3.5); }
}
function rescueLogic(dt) {
  const E = G.evac; if (!E) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (E.saved >= EVAC.goal && !(G.boss && G.boss.alive)) { run.won = true; banner('MISSION COMPLETE', T_`撤离 ${E.saved} 人 · 平民伤亡 ${E.lost}`, false); sfx('wave'); run.deathT = 3.5; return; }
  if (!run.rsBoss && E.saved >= 24) {
    run.rsBoss = true; const M = MISSIONS[cfg.mission];
    G.boss = new Boss(nearPt(EVAC.pad[0], EVAC.pad[1], false, 80, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('「暴君」来袭'), T_('击破它 · 撤离才能完成'), true); sfx('alarm');
  }
  run.rsT -= dt;
  if (run.rsT <= 0) { run.rsT = G.boss && G.boss.alive ? 24 : 15; rescueSquad(); }
}
G.onCivGroup = () => { if (!G.civSaid) { G.civSaid = true; showHint(T_('平民正从避难所出发 · 沿道路走向中央撤离点 · 掩护他们'), 4); } };
G.onWebbed = () => { if (!G.webSaid) { G.webSaid = true; showHint(T_('被蛛网粘住：移动变慢、无法悬停 · 急闪挣脱 · 爆炸和火焰能烧掉地上的蛛网'), 4); } };
G.onHacked = () => { if (!G.hackSaid) { G.hackSaid = true; showHint(T_('入侵成功 · 这台敌机倒戈 10 秒，会替你作战'), 2.5); } };
G.onCivLost = () => { const E = G.evac; if (E && (E.lost <= 3 || E.lost % 3 === 0 || E.lost >= EVAC.maxLost - 3)) showHint(T_`一名平民遇难 · 伤亡 ${E.lost}/${EVAC.maxLost}`, 1.6); };
G.onShuttle = (st) => { if (st === 'down' && (G.shuttleSaid || 0) < 2) { G.shuttleSaid = (G.shuttleSaid || 0) + 1; showHint(T_('救援穿梭机正在降落 · 撤离点的平民准备登机'), 2.5); } };

// ---- v48 skyshield director: three waves of missile trucks (2 / 3 / 2 + the Tyrant); escorts every 20 s
const SKY_WAVES = [2, 3, 2];
function skySite(minD) {
  const p = G.player, opts = SKY.sites.filter((q) => Math.hypot(q[0] - p.pos.x, q[1] - p.pos.z) > minD);
  const q = (opts.length ? opts : SKY.sites)[Math.floor(Math.random() * (opts.length || SKY.sites.length))];
  return new V3(q[0], 0, q[1]);
}
function skyWave() {
  run.skyW++; const n = SKY_WAVES[run.skyW - 1];
  for (let k = 0; k < n; k++) new Launcher(skySite(80));
  if (run.skyW === SKY_WAVES.length) {
    const M = MISSIONS[cfg.mission];
    G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_`第 ${run.skyW} 波 · 最后一波`, T_`${n} 辆导弹车 · 「暴君」压阵`, true); sfx('alarm');
  } else banner(T_`第 ${run.skyW} 波`, T_`${n} 辆导弹车正在进入阵地`, true);
}
function skySquad() {
  const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && e.kind !== 'launcher' && e.kind !== 'cruise').length;
  if (foes >= 3 || (G.boss && G.boss.alive)) return;   // the Tyrant is the last wave's escort
  const lns = G.enemies.filter((e) => e.kind === 'launcher' && e.alive), L = lns[Math.floor(Math.random() * lns.length)];
  const ax = L ? L.pos.x : G.player.pos.x + 60, az = L ? L.pos.z : G.player.pos.z;
  if (G.enemies.filter((e) => e.alive && e.kind === 'walker').length < 2) new Walker(nearPt(ax, az, false, 14, 30)); else new Drone(nearPt(ax, az, true, 16, 32));
  if (run.skyW >= 2 && foes <= 1 && Math.random() < 0.5) new Gunship(nearPt(ax, az, true, 30, 50));
}
function skyLogic(dt) {
  const S = G.sky, p = G.player; if (!S) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (run.skyBreak > 0) { run.skyBreak -= dt; if (run.skyBreak <= 0) skyWave(); return; }
  const lns = G.enemies.filter((e) => e.kind === 'launcher' && e.alive && !e.dying).length;
  if (!lns && !(G.boss && G.boss.alive)) {
    if (run.skyW >= SKY_WAVES.length) { run.won = true; banner('MISSION COMPLETE', T_`城市防空成功 · 避难所 ${S.shelters.filter((q) => q.alive).length}/3`, false); sfx('wave'); run.deathT = 3.5; }
    else { run.skyBreak = 8; banner(T_('本波导弹车已全部摧毁'), T_`第 ${run.skyW + 1} 波即将到来 · 装甲修复 30%`, false); sfx('wave'); if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3); }
    return;
  }
  run.skyT -= dt;
  if (run.skyT <= 0) { run.skyT = 20; skySquad(); }
  run.skyB -= dt;
  if (run.skyB <= 0) { run.skyB = 20; skyBarrage(run.skyW >= 3 ? 3 : 2); }
}
function skyBarrage(n) {   // bombers beyond the city edge: a salvo of cruise missiles from one side
  const live = G.sky.shelters.filter((q) => q.alive); if (!live.length) return;
  const a = Math.random() * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const b = a + (k - (n - 1) / 2) * 0.12, pos = new V3(Math.cos(b) * (ARENA - 6), 30 + k * 2, Math.sin(b) * (ARENA - 6)), q = live[(k + Math.floor(Math.random() * 3)) % live.length];
    const dir = new V3(q.pos.x - pos.x, 0, q.pos.z - pos.z).normalize();
    G.queue.push({ label: 'barrage', t: k * 0.6, fn: () => { if (G.sky) new Cruise(pos, dir, q, null); } });
  }
  showHint(T_`巡航导弹从城外来袭 ×${n} · 雷达上的橙点`, 2.2);
}
G.onLaunchWarn = () => { if (!G.skySaid) { G.skySaid = true; showHint(T_('导弹车停车架起发射架（红圈）· 在它发射前摧毁它'), 3.5); } };
G.onCruise = () => { if (!G.cruiseSaid) { G.cruiseSaid = true; showHint(T_('巡航导弹飞得很慢 · 可以锁定并击落 · 近防炮会自动拦截'), 3.5); } };
G.onShelterHit = (q) => showHint(T_`避难所被导弹击中 · 还能承受 ${q.hits} 发`, 2);
G.onShelterLost = () => { fx.trauma = Math.min(1, fx.trauma + 0.6); const n = G.sky.shelters.filter((q) => q.alive).length; banner(T_('一座避难所被摧毁'), n ? T_`还剩 ${n} 座` : '', true); sfx('bigboom'); };

// ---- v47 pursuit director: squads block the road ahead of the courier; flame tanks from the second squad; the courier down = the Phantom comes for the data
function pursuitSquad() {
  const CP = G.courier, c = CP.c, path = COURIER.path, N = path.length;
  const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && e.kind !== 'courier').length;
  const room = 4 - foes; if (room <= 0) return;   // the cap counts single units, not squads
  const [ax, az] = path[(c.i + 1) % N], k = run.prsN;
  const list = ['walker', k % 2 ? 'torcher' : 'drone']; if (k >= 1) list.push(k % 2 ? 'walker' : 'torcher'); if (k >= 3 && Math.random() < 0.4) list.push('gunship');
  for (const kind of list.slice(0, room)) {
    const e = kind === 'walker' ? new Walker(nearPt(ax, az, false, 18, 36)) : kind === 'drone' ? new Drone(nearPt(ax, az, true, 16, 34))
      : kind === 'torcher' ? new Torcher(nearPt(ax, az, false, 8, 24)) : new Gunship(nearPt(ax, az, true, 30, 50));
    e.born = run.t;
  }
  run.prsN++;
}
function pursuitLogic(dt) {
  const CP = G.courier, p = G.player; if (!CP) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (!CP.c.alive) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(60, 90), mctx, 'phantom', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.phantom.name; $('bossBox').classList.remove('hidden');
      banner(T_('数据信使已击毁'), T_`上传被截断在 ${Math.floor(CP.up)}% · 「幻影」赶来回收数据 · 击破它`, true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_('情报已截获'), false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.prsT -= dt;
  if (run.prsT <= 0) { run.prsT = 22; pursuitSquad(); }
  run.prsW = (run.prsW || 0) - dt;
  if (run.prsW <= 0) {   // the chase leaves road blocks behind: escorts more than 90 m back for a while pull out
    run.prsW = 1;
    for (const e of G.enemies) if (e.alive && !e.dying && e.born !== undefined && run.t - e.born > 15 && e.c.distanceTo(p.pos) > 90) { e.alive = false; e.remove(); }
  }
}
G.onUpload = () => { if (!G.pursuitSaid) { G.pursuitSaid = true; showHint(T_('信使在上传站停车上传 · 贴近 24 m 内能干扰它（上传变慢）· 打它的车尾'), 4); } else showHint(T_('信使开始上传！'), 1.4); };
G.onCourierPanic = () => { const c = G.courier.c, foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && e.kind !== 'courier').length; for (let n = 0; n < Math.min(2, 7 - foes); n++) new Drone(nearPt(c.pos.x, c.pos.z, true, 14, 26)).born = run.t; showHint(T_('信使放出烟幕并加速 · 呼叫了无人机护航'), 2.4); };
G.onCourierNet = () => showHint(T_('信使被捕获网缠住 · 车速大减'), 1.6);

// ---- v46 sunlance director: squads guard the uplink dishes; grav-locks walk in from 40 s; all three dishes down = the beam is yours
function nearPt(x0, z0, air, r0 = 16, r1 = 34) {
  for (let k = 0; k < 40; k++) {
    const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0), x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
    if (Math.abs(x) > ARENA - 10 || Math.abs(z) > ARENA - 10) continue;
    if (!air && pointInSolid(new V3(x, 1, z), 3)) continue;
    return new V3(x, air ? groundAt(x, z, 99) + 9 + Math.random() * 7 : 0, z);
  }
  return new V3(x0 + 20, air ? 14 : 0, z0);
}
function lanceSquad() {
  const L = G.lance, live = L.dishes.filter((d) => d.alive);
  const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length;
  if (foes >= 7) return;
  const p = G.player, near = live.length ? live.reduce((a, b) => (Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) ? a : b)) : null;
  const ax = near ? near.pos.x : p.pos.x, az = near ? near.pos.z : p.pos.z, k = run.lcnN;
  let room = 7 - foes; const ok = () => room-- > 0;
  if (k >= 1 && G.enemies.filter((e) => e.kind === 'anchor' && e.alive).length < 2 && ok()) new Anchor(nearPt(p.pos.x, p.pos.z, false, 55, 80));
  if (ok()) new Walker(nearPt(ax, az, false, 18, 36));
  for (let n = 0; n < 2; n++) if (ok()) new Drone(nearPt(ax, az, true, 20, 40));
  if (k >= 2 && ok()) { if (Math.random() < 0.5) new Bulwark(nearPt(ax, az, false, 24, 44)); else new Walker(nearPt(ax, az, false, 24, 44)); }
  if (k >= 3 && Math.random() < 0.5 && ok()) new Gunship(nearPt(ax, az, true, 30, 50));
  run.lcnN++;
}
function lanceLogic(dt) {
  const L = G.lance, p = G.player; if (!L) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (L.hijack) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      new Anchor(nearPt(G.boss.pos.x, G.boss.pos.z, false, 16, 30)); new Bulwark(nearPt(G.boss.pos.x, G.boss.pos.z, false, 16, 30));
      for (let n = 0; n < 2; n++) new Drone(nearPt(G.boss.pos.x, G.boss.pos.z, true, 14, 30));
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('轨道炮已夺取'), T_('光柱变成青色，正在追烧敌机 · 「暴君」亲自来夺 · 击破它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4);
    } else if (G.boss && !G.boss.alive && !G.enemies.some((e) => e.alive && !e.dying && e.kind === 'anchor')) { run.won = true; banner('MISSION COMPLETE', T_('轨道炮阵地已攻陷'), false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.lcnT -= dt;
  if (run.lcnT <= 0) { run.lcnT = run.lcnN === 0 ? 14 : 20; lanceSquad(); }
}
// ---- v53 assembly line director: each fabricator has a turret guard; fabricators build the waves; drones / gunships top up the air
// ---- v61 capture-the-flag director: a garrison at the enemy base, raptors from the enemy base every ~12 s (2 alive,
// one more per capture; 1 raider, 2 after the first capture), squads every ~24 s while fewer than 9 are up; two
// captures bring the Tyrant to guard the red flag; three captures win
const CTF_SQ = [{ drone: 2, crawler: 3 }, { walker: 1, crawler: 4 }, { bulwark: 1, drone: 2 }, { walker: 1, drone: 1, crawler: 3 }];
// ---- v62 singularity director: a walker at each injector, turrets at two of them, two gyros at the start; squads every 20 s while
// fewer than 8 are up (turrets / objectives not counted); with all four injectors down the black hole collapses and the
// Tyrant comes (no more squads); kill it to win
// ---- v63 aerie director: a turret rides every deck (spawned by startAerie); two walkers, a drone and a swatter
// start on the ground; squads every 22 s while fewer than 7 are up (turrets / objectives not counted); with all
// four engines down the Phantom drops in (no more squads); kill it to win
// ---- v67 behemoth director: the behemoth sets out on its trail with two interceptors on the deck, a walker pair and an
// interceptor on the ground beside it; squads every 22 s while fewer than 6 ordinary enemies are up. Its core dies -> win
const BEH_SQ = [{ icpt: 1, crawler: 2 }, { crawler: 3, icpt: 1 }, { walker: 1, drone: 1 }, { bulwark: 1, crawler: 2 }];
function behMake(kind, at) { return kind === 'icpt' ? new Interceptor(at) : aerMake(kind, at); }
function behLogic(dt) {
  const p = G.player;
  if (!run.bhOn) {
    run.bhOn = true; const M = MISSIONS[cfg.mission];
    G.boss = new Behemoth(BEH_PATH, M.bossHp || 1); G.bosses = [G.boss]; const B = G.boss;
    for (const [lx, lz] of BEAST.seats) { const e = new Interceptor(B.pos.clone(), B, lx, lz); B.seat(e); B.riders.push(e); }
    new Walker(nearPt(B.pos.x, B.pos.z, false, 30, 50));
    new Interceptor(nearPt(B.pos.x, B.pos.z, false, 30, 50));
    $('bossName').textContent = B.B.name; $('bossBox').classList.remove('hidden'); sfx('alarm');
    return;
  }
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  const B = G.beast;
  if (!B || !B.alive) { if (B) { run.won = true; banner('MISSION COMPLETE', T_`巨龟倒下了 · 被甩下 ${B.bucked} 次 · 在龟背上 ${Math.round(B.rideT)} 秒`, false); sfx('wave'); run.deathT = 3.5; } return; }
  if (!G.bhSaid && run.t > 4) { G.bhSaid = true; showHint(T_('巨龟的外壳挡住远程火力 · 飞上龟背，近距离打四个排气口'), 4); }
  run.bhT -= dt;
  if (run.bhT <= 0 && B.alive) {
    run.bhT = 22;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.ride).length;
    if (foes < 6) { const Q = BEH_SQ[run.bhSq++ % BEH_SQ.length], at = spot(55, 85); for (const k in Q) for (let j = 0; j < Q[k]; j++) behMake(k, nearPt(at.x, at.z, k === 'drone', 4, 14)); }
  }
}
// ---- v66 time loop director: a walker guards each chrono core and a reverter starts near the middle; squads every
// 24 s while fewer than 5 ordinary enemies are up; all three cores down -> 30 % repair and the Echo (your own loadout) lands
const TL_SQ = [{ revert: 1, crawler: 3 }, { walker: 1, drone: 2 }, { revert: 2, crawler: 1 }, { bulwark: 1, walker: 1 }];
function tlMake(kind, at) { return kind === 'revert' ? new Reverter(at) : aerMake(kind, at); }
function tlGarrison() {
  TLOOP.cores.forEach(([x, z], i) => { new Walker(nearPt(x, z, false, 12, 24)); if (i === 2) new Reverter(nearPt(x, z, true, 14, 26)); });
  new Reverter(nearPt(0, 0, true, 45, 65));
}
function tlLogic(dt) {
  const T = G.tl, p = G.player; if (!T) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (!T.cores.some((c) => c.alive)) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(60, 90), mctx, 'echo', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.echo.name; $('bossBox').classList.remove('hidden');
      banner(T_('时间线稳定了'), T_('三座时序锚已摧毁 · 另一条时间线的你来了'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
    } else if (G.boss && !G.boss.alive && !G.bosses.some((b) => b.alive)) { run.won = true; banner('MISSION COMPLETE', T_`时间循环已打破 · 回声 ${T.ghosts.length} · 悖论 ${T.para}`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.tlT -= dt;
  if (run.tlT <= 0) {
    run.tlT = 18;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length;
    if (foes < 7) { const Q = TL_SQ[run.tlSq++ % TL_SQ.length], at = spot(55, 85); for (const k in Q) for (let j = 0; j < Q[k]; j++) tlMake(k, nearPt(at.x, at.z, k === 'drone' || k === 'revert', 4, 14)); }
  }
}
// ---- v71 mech ball director: two dribblers at kick-off (three while you lead), each replaced 9 s after it dies;
// a walker keeps the west goal; squads come in from behind the enemy goal every 22 s, by how many goals have been scored.
// At your second goal the Tyrant comes on to mark you (squads stop while it is up). First to three.
const BL_SQ = [
  [{ drone: 2 }, { crawler: 3 }],
  [{ walker: 1, crawler: 2 }, { drone: 2 }, { bulwark: 1, crawler: 1 }],
  [{ walker: 1, drone: 1 }, { bulwark: 1, crawler: 2 }, { gunship: 1 }],
  [{ walker: 1, crawler: 2 }, { bulwark: 1, drone: 1 }, { gunship: 1, crawler: 2 }],
];
function blMake(kind, at) {
  if (kind === 'gunship') return new Gunship(at);
  if (kind === 'dribbler') return new Dribbler(at);
  return aerMake(kind, at);
}
function blSpot(air) {   // the west end, behind the enemy goal
  for (let k = 0; k < 40; k++) {
    const x = -114 - Math.random() * 22, z = (Math.random() - 0.5) * 110;
    if (!air && pointInSolid(new V3(x, 1, z), 4)) continue;
    return new V3(x, air ? groundAt(x, z, 99) + 12 + Math.random() * 6 : 0, z);
  }
  return new V3(-118, air ? 14 : 0, 0);
}
function ballGarrison() {
  for (const z of [-16, 16]) new Dribbler(new V3(-36, 0, z));
  const k = new Walker(new V3(-84, 0, 0)); k.goalP = new V3(-86, 0, 0); k.goalR = 8;   // the keeper
  new Drone(blSpot(true)); new Drone(blSpot(true));
}
function ballLogic(dt) {
  const B = G.ball, p = G.player; if (!B) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  const [a, b] = B.score;
  if (a >= BALL.need) { run.won = true; banner('MISSION COMPLETE', T_`终场 你 ${a} : ${b} 敌`, false); sfx('wave'); run.deathT = 3.5; return; }
  if (!run.blBoss && a >= 2) {
    run.blBoss = true; const M = MISSIONS[cfg.mission];
    for (const e of G.enemies) if (e.alive && !e.dying && e.kind !== 'dribbler' && !e.goalP && e.c) { fx.warpOut(e.obj || (e.mech && e.mech.root), e.c, 0xff6a3a); e.alive = false; e.remove(); }   // the rest pull back
    G.boss = new Boss(blSpot(false), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('「暴君」上场'), T_('它会贴身盯防你 · 其余敌机后撤，它在场时不再有增援 · 击破它修复 25% 装甲'), true); sfx('alarm');
  }
  if (run.blBoss && G.boss && !G.boss.alive && !run.blBossDown) { run.blBossDown = true; showHint(T_('击破「暴君」'), 2.5); if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25); }
  const nDr = G.enemies.filter((e) => e.kind === 'dribbler' && e.alive && !e.dying).length, want = a > b && !(G.boss && G.boss.alive) ? 3 : 2;
  if (nDr < want) { run.blDrT -= dt; if (run.blDrT <= 0) { run.blDrT = 9; new Dribbler(blSpot(false)); } }
  else run.blDrT = Math.max(run.blDrT, 4);
  run.bsT -= dt;
  if (run.bsT <= 0) {
    run.bsT = 26;
    const bossUp = !!(G.boss && G.boss.alive), foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'dribbler' && e.kind !== 'boss').length;
    const ph = Math.min(BL_SQ.length - 1, a + b), cap = bossUp ? 0 : 2 + ph;
    if (foes < cap) { const L = BL_SQ[ph], Q = L[run.blSq++ % L.length]; for (const k in Q) for (let j = 0; j < Q[k]; j++) blMake(k, blSpot(k === 'drone' || k === 'gunship')); }
  }
}
// ---- v70 most wanted director: pursuit squads by star level, spawned 65-95 m from you and out of sight where possible;
// the interval shrinks (17 s -> 8 s) and the cap grows (3 + 2 per star) with the stars, at most two designators at once.
// Five stars the first time: the Tyrant comes for you (squads thin out while it is up; killing it pays 25 bounty and
// 20 % repair). Bounty at 140: the shuttle is called to a pad about 100 m away; stand on it 3 s once it lands to win
const WD_SQ = [
  [{ drone: 1, crawler: 2 }, { drone: 2 }],
  [{ walker: 1, drone: 1 }, { crawler: 3 }, { designator: 1, drone: 1 }],
  [{ walker: 1, designator: 1, crawler: 2 }, { walker: 2 }, { bulwark: 1, drone: 2 }],
  [{ walker: 1, gunship: 1, designator: 1 }, { bulwark: 1, walker: 1, crawler: 2 }, { raider: 1, drone: 1 }],
  [{ walker: 2, gunship: 1, designator: 1 }, { raider: 1, designator: 1, crawler: 2 }, { bulwark: 1, gunship: 1, walker: 1 }],
  [{ raider: 1, walker: 2, designator: 1 }, { gunship: 1, walker: 2, designator: 1 }, { lancer: 1, bulwark: 1, drone: 2 }],
];
function wdMake(kind, at) {
  if (kind === 'designator') return new Designator(at);
  if (kind === 'gunship') return new Gunship(at);
  if (kind === 'raider' || kind === 'lancer') return new Boss(at, mctx, kind, 1);
  return aerMake(kind, at);
}
function wdSpot(air) {   // 65-95 m from you, preferably somewhere that cannot see you yet
  const pc = G.player.center(new V3()); let best = null;
  for (let k = 0; k < 12; k++) { const q = spot(65, 95, air); if (!best) best = q; if (!clearLine(new V3(q.x, air ? q.y : 2.5, q.z), pc)) return q; }
  return best;
}
function wantedGarrison() {
  for (let j = 0; j < 2; j++) addSiren(wdMake('drone', wdSpot(true)));
  for (let j = 0; j < 2; j++) addSiren(wdMake('crawler', wdSpot(false)));
}
const starStr = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
function wantedLogic(dt) {
  const W = G.wanted, p = G.player; if (!W) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (W.done) { run.won = true; banner('MISSION COMPLETE', T_`带着赏金登上了穿梭机 · 最高 ${W.maxStars} 星通缉`, false); sfx('wave'); run.deathT = 3.5; return; }
  if (!W.ext && W.bounty >= WANTED.need) { wantedExtract(); banner(T_('赏金到手'), T_('撤离穿梭机正飞往停机坪 · 跟着天上的蓝色光柱走'), false); sfx('wave'); }
  if (!run.wdBoss && W.stars >= 5) {
    run.wdBoss = true; const M = MISSIONS[cfg.mission];
    for (const e of G.enemies) if (e.alive && !e.dying && e.kind !== 'designator' && !e.isObjective && e.c) { fx.warpOut(e.obj || (e.mech && e.mech.root), e.c, 0x6fa8ff); e.alive = false; e.remove(); }   // the rest pull back
    G.boss = new Boss(wdSpot(false), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss]; addSiren(G.boss);
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('五星通缉'), T_`「暴君」亲自来抓你了，其余追兵后撤 · 击破它赏金 +${WANTED.bossBonus}`, true); sfx('alarm');
  }
  if (run.wdBoss && G.boss && !G.boss.alive && !run.wdBossDown) { run.wdBossDown = true; wantedBonus(WANTED.bossBonus); showHint(T_`击破「暴君」 · 赏金 +${WANTED.bossBonus}`, 2.5); if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2); }
  run.wdT -= dt;
  if (run.wdT <= 0) {
    const st = W.stars, bossUp = !!(G.boss && G.boss.alive);
    run.wdT = Math.max(8, 17 - 2 * st) * (bossUp ? 1.6 : 1);
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length, cap = (bossUp ? 0 : 2 + st) + (W.ext ? 2 : 0);
    if (foes < cap) {
      const L = WD_SQ[st], Q = L[run.wdSq++ % L.length], n0 = G.enemies.length;
      let ds = G.enemies.filter((e) => e.kind === 'designator' && e.alive && !e.dying).length, gs = G.enemies.filter((e) => e.kind === 'gunship' && e.alive && !e.dying).length;
      for (const k in Q) for (let j = 0; j < Q[k]; j++) { if (k === 'designator') { if (ds >= 2) continue; ds++; } if (k === 'gunship') { if (gs >= 1) continue; gs++; } wdMake(k, wdSpot(k === 'drone' || k === 'gunship' || k === 'designator')); }
      for (const e of G.enemies.slice(n0)) addSiren(e);
      if (st >= 2 && !run.wdSqSaid) { run.wdSqSaid = true; showHint(T_('追兵从你看不见的地方包抄过来 · 星级越高来得越快越多'), 3); }
    }
  }
}
// ---- v69 king of the hill director: two walkers, a mason and a drone hold the first zone; squads every 15 s while
// fewer than 7 ordinary enemies are up (at most two masons; none once the boss has landed), spawned on the far side of the
// zone from you. When either side reaches 60 the Tyrant lands and heads for the zone (it counts double there); killing it
// is worth 10 points
const HL_SQ = [{ walker: 1, drone: 1, crawler: 2 }, { mason: 1, walker: 1, crawler: 2 }, { bulwark: 1, drone: 1 }, { walker: 1, mason: 1 }, { crawler: 3, drone: 1 }];
function hlMake(kind, at) { return kind === 'mason' ? new Mason(at) : aerMake(kind, at); }
function hillGarrison() {
  const H = G.hill;
  for (let k = 0; k < 2; k++) new Walker(nearPt(H.pos.x, H.pos.z, false, 6, 14));
  new Mason(nearPt(H.pos.x, H.pos.z, false, 14, 24)); new Drone(nearPt(H.pos.x, H.pos.z, true, 10, 20));
  for (const e of G.enemies) hillGoal(e);
}
function hillFar() {
  const H = G.hill, p = G.player.pos, ax = H.pos.x - p.x, az = H.pos.z - p.z, al = Math.hypot(ax, az) || 1;
  return { x: Math.max(-ARENA + 14, Math.min(ARENA - 14, H.pos.x + ax / al * 50)), z: Math.max(-ARENA + 14, Math.min(ARENA - 14, H.pos.z + az / al * 50)) };
}
function hillLogic(dt) {
  const H = G.hill, p = G.player; if (!H) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (H.ps >= HILL.win) { run.won = true; H.pause = true; banner('MISSION COMPLETE', T_`王座属于你 · ${HILL.win} : ${Math.floor(H.es)}`, false); sfx('wave'); run.deathT = 3.5; return; }
  if (!run.hlBoss && Math.max(H.ps, H.es) >= HILL.bossAt) {
    run.hlBoss = true; const M = MISSIONS[cfg.mission], f = hillFar();
    G.boss = new Boss(new V3(f.x, 0, f.z), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss]; hillGoal(G.boss);
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('「暴君」降临'), T_`它会去抢王座（在圈里算两个人）· 击破它 +${HILL.bossBonus} 分`, true); sfx('alarm');
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
  }
  if (run.hlBoss && G.boss && !G.boss.alive && !run.hlBossDown) { run.hlBossDown = true; H.ps = Math.min(HILL.win, H.ps + HILL.bossBonus); showHint(T_`击破「暴君」 · +${HILL.bossBonus} 分`, 2.5); if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2); }
  run.hlT -= dt;
  if (run.hlT <= 0) {
    run.hlT = 15;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length;
    let ms = G.enemies.filter((e) => e.kind === 'mason' && e.alive && !e.dying).length;
    if (foes < 7 && !run.hlBoss) {
      const Q = HL_SQ[run.hlSq++ % HL_SQ.length], f = hillFar(), n0 = G.enemies.length;
      for (const k in Q) for (let j = 0; j < Q[k]; j++) { if (k === 'mason') { if (ms >= 2) continue; ms++; } hlMake(k, nearPt(f.x, f.z, k === 'drone', 4, 14)); }
      for (const e of G.enemies.slice(n0)) hillGoal(e);
    }
  }
}
// autopilot: a mason wall across the straight line to the goal -> head for the nearer end of it instead
function mwallDetour(from, goal) {
  const dx = goal.x - from.x, dz = goal.z - from.z, L = Math.hypot(dx, dz); if (L < 2) return goal;
  const w = raySolids(new V3(from.x, from.y + 1.5, from.z), new V3(dx / L, 0, dz / L), Math.min(L, 30));
  if (!w.solid || w.solid.kind !== 'mwall') return goal;
  const m = w.solid.ref, half = MASON.wallW / 2 + 5;
  const ends = m.alongX ? [[m.x - half, m.z], [m.x + half, m.z]] : [[m.x, m.z - half], [m.x, m.z + half]];
  let best = goal, bs = 1e9;
  for (const [x, z] of ends) { const c = Math.hypot(x - from.x, z - from.z) + Math.hypot(goal.x - x, goal.z - z); if (c < bs) { bs = c; best = new V3(x, 0, z); } }
  return best;
}
// ---- v68 liberation director: a walker and a drone guard every cage (a bulwark at three of them) and a jailer
// starts near the middle; squads every 22 s while fewer than 5 + (cages open, up to 3) ordinary enemies are up, at most two jailers;
// all five cages open -> 25 % repair and the Tyrant lands with two jailers, squads stop; win when it falls
const LB_SQ = [{ walker: 2, jailer: 1 }, { bulwark: 1, walker: 1, drone: 1 }, { jailer: 1, walker: 1, crawler: 2 }, { walker: 1, drone: 2, crawler: 2 }, { jailer: 1, bulwark: 1 }];
function lbMake(kind, at) { return kind === 'jailer' ? new Jailer(at) : aerMake(kind, at); }
function libGarrison() {
  const J = G.jail;
  J.cages.forEach((c, i) => {
    const a = new Freed(scene, mctx, new V3(c.pos.x, c.pos.y + 0.56, c.pos.z), i); J.allies.push(a);
    new Walker(nearPt(c.pos.x, c.pos.z, false, 12, 22)); new Drone(nearPt(c.pos.x, c.pos.z, true, 8, 16)); if (i % 2 === 0) new Bulwark(nearPt(c.pos.x, c.pos.z, false, 14, 26));
  });
  new Jailer(nearPt(0, 0, true, 60, 80));
}
function libLogic(dt) {
  const J = G.jail, p = G.player; if (!J) return;
  for (const a of J.allies) a.update(dt);
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (J.opened >= JAIL.cages.length) {
    if (!run.lbBoss) {
      run.lbBoss = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(60, 90), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      for (let j = 0; j < 2; j++) new Jailer(nearPt(G.boss.pos.x, G.boss.pos.z, true, 8, 16));   // two jailers ride in with it to re-cage your squad
      banner(T_('牢笼全部打开'), T_('友军已全部解放 · 「暴君」带着典狱机赶来了'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_`战俘营已解放 · 友军存活 ${J.allies.filter((a) => a.mech && a.mech.alive).length}/${JAIL.cages.length}`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.lbT -= dt;
  if (run.lbT <= 0) {
    run.lbT = 15;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length;
    let jl = G.enemies.filter((e) => e.kind === 'jailer' && e.alive && !e.dying).length;
    if (foes < 7 + Math.min(3, J.opened)) { const Q = LB_SQ[run.lbSq++ % LB_SQ.length], at = spot(55, 85); for (const k in Q) for (let j = 0; j < Q[k]; j++) { if (k === 'jailer') { if (jl >= 3) continue; jl++; } lbMake(k, nearPt(at.x, at.z, k === 'drone' || k === 'jailer', 4, 14)); } }
  }
}
// ---- v92 blackout director: a walker and a crawler by the four substations farthest from your spawn, a Snuffer, a drone and two
// crawlers to start; squads come out of the dark (beside the farthest substation, preferably an unlit one) every 14 s
// while fewer than 8 ordinary enemies are up, at most 2 Snuffers. All five lit: the power holds, the dark lifts, every
// enemy but the Tyrant pulls back, 30 % repair, and the Tyrant comes; win when it falls.
const BK_SQ = [{ walker: 1, crawler: 2 }, { snuffer: 1, crawler: 2, drone: 1 }, { walker: 1, crawler: 1, drone: 1 }, { bulwark: 1, crawler: 2 }, { snuffer: 1, walker: 1, crawler: 1 }];
function bkMake(kind, at) { return kind === 'snuffer' ? new Snuffer(at) : aerMake(kind, at); }
function blackoutGarrison() {
  const P = G.player.pos, far = BLACK.sites.slice().sort((a, b) => Math.hypot(b[0] - P.x, b[1] - P.z) - Math.hypot(a[0] - P.x, a[1] - P.z));
  for (const [x, z] of far.slice(0, 4)) { new Walker(nearPt(x, z, false, 16, 28)); new Crawler(nearPt(x, z, false, 10, 20)); }
  new Snuffer(nearPt(0, -40, true, 10, 30)); new Drone(nearPt(0, 40, true, 20, 40));
  for (let k = 0; k < 2; k++) new Crawler(nearPt(0, 50, false, 10, 30));
}
function blackoutLogic(dt) {
  const B = G.blackout, p = G.player; if (!B) return;
  const bl = run.bkEnv; if (bl) { bl.t += dt; const k = Math.min(1, bl.t / bl.T), e = k * k * (3 - 2 * k); applyEnv(mixEnv(ENVS.blackout, ENVS.blackout_lit, e)); if (k >= 1) run.bkEnv = null; }
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (B.final && !run.finalOn) {
    run.finalOn = true; run.bkEnv = { t: 0, T: 4 };
    for (const e of G.enemies) if (e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective && e.c) { fx.warpOut(e.obj || (e.mech && e.mech.root), e.c, 0xffd070); e.alive = false; e.remove(); }
    G.boss = new Boss(spot(60, 90), mctx, 'tyrant', MISSIONS[cfg.mission].bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('全城恢复供电'), T_('黑暗散去，其余敌机后撤 · 「暴君」来了'), true); sfx('alarm');
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
  }
  if (run.finalOn) {
    if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_`全城复电 · 变电站被切断 ${B.cut} 次`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.bkT -= dt;
  if (run.bkT <= 0) {
    run.bkT = 14;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length, sn = G.enemies.filter((e) => e.kind === 'snuffer' && e.alive && !e.dying).length;
    if (foes < 8) {
      const dk = B.subs.filter((s) => !s.lit), pool = dk.length ? dk : B.subs;
      const s = pool.reduce((a, b) => (Math.hypot(a.x - p.pos.x, a.z - p.pos.z) >= Math.hypot(b.x - p.pos.x, b.z - p.pos.z) ? a : b));
      const Q = BK_SQ[run.bkSq++ % BK_SQ.length], at = nearPt(s.x, s.z, false, 20, 36);
      if (at.distanceTo(p.pos) > 40) for (const k in Q) for (let j = 0; j < Q[k]; j++) { if (k === 'snuffer' && sn >= 2) continue; bkMake(k, nearPt(at.x, at.z, k === 'snuffer' || k === 'drone', 4, 14)); }
    }
  }
}
// ---- v91 demolition director: a walker beside the two far spires and a Demolisher by the first one; squads come from beside the
// standing spire farthest from you every 16 s while fewer than 7 ordinary enemies are up (at most 3 Demolishers). With one spire left, 35 %
// repair, everything but the Demolishers pulls back and the Tyrant comes to guard it (no more squads); win when all four are down and the Tyrant is destroyed.
const TP_SQ = [{ wrecker: 1, crawler: 2, drone: 1 }, { walker: 1, crawler: 3, drone: 1 }, { bulwark: 1, crawler: 2 }, { wrecker: 1, crawler: 3 }];
function tpMake(kind, at) { return kind === 'wrecker' ? new Wrecker(at) : aerMake(kind, at); }
function toppleGarrison() {
  for (const [x, z] of TOPPLE.sites.slice(2)) new Walker(nearPt(x, z, false, 16, 28));
  new Wrecker(nearPt(70, 70, false, 18, 28));
  new Drone(nearPt(0, 60, true, 20, 40));
}
function toppleLogic(dt) {
  const T = G.topple, p = G.player; if (!T) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  const up = T.towers.filter((t) => t.st !== 'down');
  if (up.length <= 1 && !run.finalOn) {
    run.finalOn = true; const M = MISSIONS[cfg.mission], t = up[0];
    for (const e of G.enemies) if (e.alive && !e.dying && e.kind !== 'wrecker' && e.kind !== 'boss' && !e.isObjective && e.c) { fx.warpOut(e.obj || (e.mech && e.mech.root), e.c, 0xff6a3a); e.alive = false; e.remove(); }   // the rest pull back; the Demolishers stay
    G.boss = new Boss(t ? nearPt(t.x, t.z, false, 22, 32) : spot(60, 90), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('「暴君」来守最后一座塔'), T_('其余敌机后撤 · 把它引进倒塌范围，塔砸中它能打掉两成装甲'), true); sfx('alarm');
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35);
  }
  if (run.finalOn) {
    if (!up.length && G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_`四塔尽倒 · 压毁 ${T.crushed} 台敌机`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.tpT -= dt;
  if (run.tpT <= 0) {
    run.tpT = 16;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length, wk = G.enemies.filter((e) => e.kind === 'wrecker' && e.alive && !e.dying).length;
    if (foes < 7) {
      const t = up.reduce((a, b) => (Math.hypot(a.x - p.pos.x, a.z - p.pos.z) >= Math.hypot(b.x - p.pos.x, b.z - p.pos.z) ? a : b)), Q = TP_SQ[run.tpSq++ % TP_SQ.length], at = nearPt(t.x, t.z, false, 20, 36);
      if (at.distanceTo(p.pos) > 30) for (const k in Q) for (let j = 0; j < Q[k]; j++) { if (k === 'wrecker' && wk >= 3) continue; tpMake(k, nearPt(at.x, at.z, k === 'drone', 4, 14)); }
    }
  }
}
// ---- v90 mirror array director: a walker guards each generator and a Tuner starts mid-map; squads every 16 s while
// fewer than 8 ordinary enemies are up (at most 3 Tuners); all three generators down -> 20 % repair and the Tyrant lands
const LN_SQ = [{ tuner: 1, walker: 2, drone: 1 }, { drone: 3, crawler: 4 }, { tuner: 1, walker: 2, crawler: 2 }, { bulwark: 1, walker: 1, drone: 2 }];
function lnMake(kind, at) { return kind === 'tuner' ? new Tuner(at) : aerMake(kind, at); }
function lensGarrison() {
  LENS.gens.forEach(([x, z]) => new Walker(nearPt(x * 0.8, z * 0.8, false, 10, 22)));
  new Tuner(nearPt(-40, -40, true, 10, 30)); new Tuner(nearPt(40, -60, true, 10, 30));
  for (const k of ['walker', 'drone', 'drone']) aerMake(k, nearPt(20, 20, k === 'drone', 20, 40));
}
function lensLogic(dt) {
  const L = G.lens, p = G.player; if (!L) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (!L.gens.some((g) => g.alive)) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(60, 90), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('护盾发生器全部摧毁'), T_('「暴君」赶来了 · 光束照样能烧它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_`镜阵告破 · 光束击毁 ${L.kills} 台敌机`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.lnT -= dt;
  if (run.lnT <= 0) {
    run.lnT = 16;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length, tn = G.enemies.filter((e) => e.kind === 'tuner' && e.alive && !e.dying).length;
    if (foes < 8) { const Q = LN_SQ[run.lnSq++ % LN_SQ.length], at = spot(45, 75); for (const k in Q) for (let j = 0; j < Q[k]; j++) { if (k === 'tuner' && tn >= 3) continue; lnMake(k, nearPt(at.x, at.z, k === 'drone' || k === 'tuner', 4, 14)); } }
  }
}
// ---- v65 heatwave director: walkers guard two furnaces and a scorcher starts near the middle; squads every 26 s while
// fewer than 5 ordinary enemies are up; all three furnaces down -> the sun calms, 30 % repair and the Tyrant lands
const HW_SQ = [{ scorch: 1, crawler: 2 }, { walker: 1, crawler: 3 }, { scorch: 1, drone: 1 }, { bulwark: 1, crawler: 2 }];
function hwMake(kind, at) { return kind === 'scorch' ? new Scorcher(at) : aerMake(kind, at); }
function heatGarrison() {
  HEATW.furn.forEach(([x, z], i) => { if (i < 2) new Walker(nearPt(x, z, false, 12, 24)); });
  new Scorcher(nearPt(0, 0, true, 50, 70));
}
function heatLogic(dt) {
  const H = G.heat, p = G.player; if (!H) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (!H.furn.some((f) => f.alive)) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(60, 90), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('烈日减弱了'), T_('三座太阳能熔炉已摧毁 · 「暴君」赶来了'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_`热浪已平息 · 过热 ${H.overs} 次`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.hwT -= dt;
  if (run.hwT <= 0) {
    run.hwT = 26;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length;
    if (foes < 5) { const Q = HW_SQ[run.hwSq++ % HW_SQ.length], at = spot(55, 85); for (const k in Q) for (let j = 0; j < Q[k]; j++) hwMake(k, nearPt(at.x, at.z, k === 'drone' || k === 'scorch', 4, 14)); }
  }
}
// ---- v64 hunted director: two walkers and two drones guard the cells, the Nemesis arrives after 10 s; squads every 26 s
// while fewer than 5 ordinary enemies are up; win when the Nemesis is destroyed
const HN_SQ = [{ walker: 1, crawler: 3 }, { drone: 2, crawler: 2 }, { walker: 1, drone: 1 }, { bulwark: 1, crawler: 2 }];
function hunGarrison() {
  NEM.cells.forEach(([x, z], i) => { if (i % 2 === 0) new Walker(nearPt(x, z, false, 10, 22)); else new Drone(nearPt(x, z, true, 8, 18)); });
}
function hunLogic(dt) {
  const S = G.nem; if (!S) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (!S.ent) {
    run.nemT -= dt;
    if (run.nemT <= 0) {
      const M = MISSIONS[cfg.mission]; S.ent = new Nemesis(spot(100, 130), M.bossHp || 1); G.boss = S.ent; G.bosses = [S.ent];
      $('bossName').textContent = S.ent.B.name; $('bossBox').classList.remove('hidden');
      banner(T_('追猎者出现了'), T_('护盾挡下 97% 伤害 · 收集电池点亮陷阱 · 集火能让它踉跄'), true); sfx('alarm');
    }
  } else if (!S.ent.alive) { run.won = true; banner('MISSION COMPLETE', T_`追猎者已击毁 · 被它抓中 ${S.claws} 次`, false); sfx('wave'); run.deathT = 3.5; return; }
  run.hnT -= dt;
  if (run.hnT <= 0) {
    run.hnT = 26;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'nemesis' && e.kind !== 'turret').length;
    if (foes < 5) { const Q = HN_SQ[run.hnSq++ % HN_SQ.length], at = spot(55, 90); for (const k in Q) for (let j = 0; j < Q[k]; j++) aerMake(k, nearPt(at.x, at.z, k === 'drone', 4, 14)); }
  }
}
const AE_SQ = [{ swatter: 1, walker: 1, drone: 1 }, { walker: 1, crawler: 4 }, { swatter: 1, crawler: 4 }, { bulwark: 1, walker: 1, drone: 1 }];
function aerMake(kind, at) {
  if (kind === 'walker') return new Walker(at); if (kind === 'drone') return new Drone(at); if (kind === 'crawler') return new Crawler(at);
  if (kind === 'swatter') return new Swatter(at); if (kind === 'bulwark') return new Bulwark(at);
}
function aerGarrison() {
  new Drone(nearPt(0, 0, true, 40, 70));
  for (let k = 0; k < 2; k++) new Walker(nearPt(0, 0, false, 40, 70));
  new Swatter(nearPt(0, 0, true, 50, 80));
}
function aerLogic(dt) {
  const S = G.aer, p = G.player; if (!S) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  const left = S.decks.filter((D) => !D.dead).length;
  if (!left) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(60, 90), mctx, 'phantom', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.phantom.name; $('bossBox').classList.remove('hidden');
      banner(T_('空中要塞已坠毁'), T_('「幻影」赶来了 · 击破它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_`空中要塞已攻陷 · 坠落平台砸毁 ${S.crushed} 台敌机`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.aeSqT -= dt;
  if (run.aeSqT <= 0) {
    run.aeSqT = 25;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && e.kind !== 'turret' && !e.isObjective).length;
    if (foes < 7) { const Q = AE_SQ[run.aeSq++ % AE_SQ.length], at = spot(55, 85); for (const k in Q) for (let j = 0; j < Q[k]; j++) aerMake(k, nearPt(at.x, at.z, k === 'drone' || k === 'swatter', 4, 14)); }
  }
}
const BH_SQ = [{ gyro: 1, walker: 1, drone: 2 }, { crawler: 5, drone: 2 }, { gyro: 2, crawler: 3 }, { walker: 2, drone: 2 }];
function bhMake(kind, at) {
  if (kind === 'walker') return new Walker(at); if (kind === 'drone') return new Drone(at); if (kind === 'crawler') return new Crawler(at);
  if (kind === 'gyro') return new Gyro(at); if (kind === 'bulwark') return new Bulwark(at);
}
function bhGarrison() {
  BH.sites.forEach(([x, z], i) => { if (i === 1 || i === 2) new Turret(new V3(x - Math.sign(x) * 12, 0, z)); new Walker(nearPt(x, z, false, 12, 22)); });
  for (let k = 0; k < 2; k++) new Gyro(nearPt(0, 0, false, 40, 60));
}
function bhLogic(dt) {
  const B = G.bh, p = G.player; if (!B) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (B.st === 'gone') {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('黑洞已坍缩'), T_('「暴君」赶来了 · 击破它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_`奇点已消除 · 黑洞吞掉了 ${B.eaten} 台敌机`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  if (B.st !== 'live') return;
  run.bhSqT -= dt;
  if (run.bhSqT <= 0) {
    run.bhSqT = 20;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && e.kind !== 'turret' && !e.isObjective).length;
    if (foes < 8) { const Q = BH_SQ[run.bhSq++ % BH_SQ.length], at = spot(55, 85); for (const k in Q) for (let j = 0; j < Q[k]; j++) bhMake(k, nearPt(at.x, at.z, k === 'drone', 4, 14)); }
  }
}
function ctfMake(kind, at) {
  if (kind === 'walker') return new Walker(at); if (kind === 'drone') return new Drone(at); if (kind === 'crawler') return new Crawler(at);
  if (kind === 'bulwark') return new Bulwark(at); if (kind === 'raptor') return new Raptor(at, false);
}
function ctfReinforce() {   // every capture: the enemy base digs in a bit more
  const [x, z] = CTF.bases.E, n = G.ctf ? G.ctf.caps : 1;
  new Turret(new V3(x + (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10), 0, z + 8 + Math.random() * 6));
  new Walker(nearPt(x, z + 14, false, 6, 18));
  if (n >= 1) new Bulwark(nearPt(x, z + 20, false, 4, 12));
}
function ctfGarrison() {
  const [x, z] = CTF.bases.E;
  for (const dx of [-14, 14]) new Turret(new V3(x + dx, 0, z + 6));
  for (let k = 0; k < 2; k++) new Walker(nearPt(x, z + 12, false, 6, 16));
  new Walker(nearPt(0, 0, false, 10, 30)); new Drone(nearPt(0, -40, true, 20, 40));
  new Raptor(nearPt(x, z, false, 6, 14), false);
}
function ctfLogic(dt) {
  const S = G.ctf; if (!S) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (S.caps >= CTF.need) { S.done = true; run.won = true; banner('MISSION COMPLETE', T_`夺旗 ${S.caps} : ${S.lost}`, false); sfx('wave'); run.deathT = 3.5; return; }
  const raps = G.enemies.filter((e) => e.kind === 'raptor' && e.alive && !e.dying), raiders = raps.filter((e) => e.raid).length;
  const wantN = run.finalOn ? 2 : 2 + Math.min(1, S.caps), wantRaid = S.caps >= 1 ? 2 : 1;
  run.rpT -= dt;
  if (run.rpT <= 0) {
    if (raps.length < wantN || raiders < wantRaid) {
      run.rpT = 10; const [x, z] = CTF.bases.E;
      if (raps.length >= wantN) { const h = raps.find((e) => !e.raid); if (h) h.raid = true; }
      else new Raptor(nearPt(x, z, false, 6, 16), raiders < wantRaid);
      if (!run.raidSaid && raiders < wantRaid) { run.raidSaid = true; showHint(T_('迅猛机出发去偷你的旗 · 它们沿三条大道跑 · 盯住雷达上的蓝旗'), 3.5); }
    } else run.rpT = 3;
  }
  run.sqT -= dt;
  if (run.sqT <= 0 && !run.finalOn) {
    run.sqT = 28;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && e.kind !== 'turret').length;
    if (foes < 8) { const Q = CTF_SQ[run.ctfSq++ % CTF_SQ.length], at = spot(55, 85); for (const k in Q) for (let j = 0; j < Q[k]; j++) ctfMake(k, nearPt(at.x, at.z, k === 'drone', 4, 14)); }
  }
  if (S.caps >= 2 && !run.finalOn) {
    run.finalOn = true; const M = MISSIONS[cfg.mission], [x, z] = CTF.bases.E;
    G.boss = new Boss(nearPt(x, z, false, 10, 20), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('「暴君」守住了敌旗'), T_('再夺一次就赢 · 头目就在敌方基地'), true); sfx('alarm');
    if (!G.noRepair) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.25);
  }
}
function factoryGarrison() {
  for (const f of G.factory.fabs) { new Turret(new V3(f.pos.x + f.dir * 4, 6.3, f.pos.z + 3.2)); new Walker(nearPt(f.pos.x + f.dir * 20, f.pos.z, false, 6, 16)); }
  for (let n = 0; n < 2; n++) new Drone(nearPt(0, -30, true, 30, 50));
}
function factoryLogic(dt) {
  const F = G.factory, p = G.player; if (!F) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (!F.fabs.some((f) => f.alive)) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      new Forklift(nearPt(G.boss.pos.x, G.boss.pos.z, false, 16, 30));
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('生产线已停摆'), T_('三座制造厂全部摧毁 · 「暴君」亲自出击 · 击破它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_('工厂已瘫痪'), false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.fcT -= dt;
  if (run.fcT <= 0) {
    run.fcT = 24; F.seq++;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length;
    if (foes < 7) { new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); if (F.seq >= 3 && Math.random() < 0.4 && !G.enemies.some((e) => e.kind === 'gunship' && e.alive)) new Gunship(nearPt(p.pos.x, p.pos.z, true, 50, 70)); }
  }
}
// ---- v54 tsunami director: each pump has a turret and a walker; squads (with swappers) come every ~22 s from the east
// ---- v55 hive creep director: each node starts with crawlers and a seeder; seeders keep coming from the nodes (up to
// three alive), squads every ~20 s while fewer than 7 enemies are up; all nodes down and the Phantom drops in
// ---- v57 coliseum director: five rounds; each round's fighters walk out of the four gates a few at a time and one more
// batch joins when about a third are left; 7 s breaks between rounds (the crowd calms down, 10 % repair); round five is
// the champion, the Tyrant, with an adaptor at its side; the round is won when the champion falls
const GLAD_ROUNDS = [
  { t: 'ROUND 1', sub: T_('热身 · 爬虫与无人机 · 换着武器击杀，观众更兴奋'), s: [['crawler', 8], ['drone', 3], ['walker', 2]], re: [['crawler', 4], ['walker', 1], ['drone', 2]] },
  { t: 'ROUND 2', sub: T_('适应者登场 · 它的装甲会适应你最常用的伤害类型 · 换一种武器打它'), s: [['adaptor', 1], ['walker', 3], ['drone', 3], ['crawler', 4]], re: [['crawler', 4], ['walker', 1]] },
  { t: 'ROUND 3', sub: T_('重装 · 护盾坦克与破城锤 · 把它们引进火焰喷口'), s: [['bulwark', 2], ['rammer', 1], ['walker', 2], ['crawler', 6]], re: [['drone', 3], ['crawler', 4]] },
  { t: 'ROUND 4', sub: T_('两台适应者 + 跃击者'), s: [['adaptor', 2], ['leaper', 2], ['walker', 1], ['drone', 3]], re: [['crawler', 5], ['walker', 2]] },
  { t: 'CHAMPION', sub: T_('冠军「暴君」入场 · 别让观众冷场'), s: [['boss', 1], ['walker', 1]], re: [['drone', 1], ['crawler', 4]] },
];
function gladMake(kind, gi) {
  const at = gladGate(gi, kind === 'drone');
  if (kind === 'crawler') return new Crawler(at); if (kind === 'drone') return new Drone(at); if (kind === 'walker') return new Walker(at);
  if (kind === 'scrambler') return new Scrambler(at); if (kind === 'sprayer') return new Sprayer(at); if (kind === 'adaptor') return new Adaptor(at); if (kind === 'bulwark') return new Bulwark(at); if (kind === 'rammer') return new Rammer(at); if (kind === 'leaper') return new Leaper(at);
  if (kind === 'boss') { const M = MISSIONS[cfg.mission]; G.boss = new Boss(at, mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss]; $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden'); return G.boss; }
}
function gladQueue(list) { let gi = Math.floor(Math.random() * 4), t = 0.6; for (const [k, n] of list) for (let j = 0; j < n; j++) { run.gq.push({ k, gi: gi++ % 4, t }); t += 0.55; } }
function gladLogic(dt) {
  const A = G.glad, p = G.player; if (!A) return;
  run.hypeMsgT -= dt;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  for (let i = run.gq.length - 1; i >= 0; i--) { const q = run.gq[i]; q.t -= dt; if (q.t <= 0) { gladMake(q.k, q.gi); run.gq.splice(i, 1); } }
  const last = GLAD_ROUNDS.length - 1;
  if (run.gRound < 0 || run.gBreak) {
    run.gT -= dt;
    if (run.gT <= 0) {
      run.gRound++; run.gBreak = false; A.calm = false; const R = GLAD_ROUNDS[run.gRound];
      banner(R.t, R.sub, run.gRound === last); sfx(run.gRound === last ? 'alarm' : 'wave');
      gladQueue(R.s); run.gRe = false; run.gN0 = R.s.reduce((a, b) => a + b[1], 0);
    }
    return;
  }
  const foes = G.enemies.filter((e) => e.alive && !e.dying && !e.hacked).length + run.gq.length;
  if (run.gRound === last) {
    if (G.boss && !G.boss.alive && !run.gq.some((q) => q.k === 'boss')) { run.won = true; banner('MISSION COMPLETE', T_('冠军倒下 · 全场起立'), false); sfx('wave'); run.deathT = 3.5; return; }
  }
  if (!run.gRe && foes <= Math.ceil(run.gN0 * 0.35)) { run.gRe = true; gladQueue(GLAD_ROUNDS[run.gRound].re); }
  if (run.gRound === last && run.gRe) { run.gT -= dt; if (run.gT <= 0) { run.gT = 25; if (foes < 5) gladQueue([['crawler', 4]]); } }   // the champion keeps getting company
  if (foes === 0 && run.gRe && run.gRound < last) {
    run.gBreak = true; run.gT = 7; A.calm = true;
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1);
    banner(T_`第 ${run.gRound + 1} 轮结束`, T_`观众人气 ${Math.round(A.h)}% · 下一轮 7 秒后开始`, false);
  }
}
const HYPE_WHY = { vary: T_('换武器'), air: T_('空中击杀'), multi: T_('连杀'), trap: T_('火焰陷阱') };
G.onHype = (v, why) => { if (!run.glad) return; run.hypeMsg = `+${Math.round(v)}` + (HYPE_WHY[why] ? ' ' + HYPE_WHY[why] : ''); run.hypeMsgT = 1.6; if (why === 'trap' && !G.trapSaid) { G.trapSaid = true; showHint(T_('观众最爱看敌人被火焰喷口烧死 · 人气 +8'), 3); } };
G.onFrenzy = () => { if (run.glad) { banner(T_('全场沸腾'), T_`人气 ${GLAD.frenzy}% 以上 · 伤害 ×${GLAD.fdmg} · 观众会扔修理包下来`, false); sfx('wave'); } };
G.onBooed = () => { if (run.glad) { banner(T_('观众在喝倒彩'), T_`人气跌到 ${GLAD.booed}% 以下 · 他们开始往场里扔东西 · 快去击杀`, true); if (!G.booSaid) { G.booSaid = true; showHint(T_`人气归零 ${GLAD.zeroT} 秒就会被轰下台 · 换着武器击杀、空中击杀、连杀涨得最快`, 5); } } };
G.onAdapt = (e) => { if (!G.adSaid) { G.adSaid = true; showHint(T_`适应者的装甲适应了「${ADAPT.cn[e.res]}」伤害（只吃 25%）· 换一种类型的武器打它：动能 / 爆炸 / 能量`, 5); } };
G.onCrowdDrop = () => { if (!G.cdSaid) { G.cdSaid = true; showHint(T_('观众扔下了修理包（绿色）'), 3); } };
// ---- v56 meltdown director: crawlers and a walker guard the pumps, a bloater is already drifting; squads every 22 s
// while fewer than 6 are up, bloaters every 15 s (up to 3); starting a pump calls a squad to it; all four pumps
// restarted and the Tyrant comes for the plant
function atomGarrison() {
  for (const [x, z] of ATOM.pumps) { for (let j = 0; j < 2; j++) new Crawler(nearPt(x, z, false, 10, 18)); new Walker(nearPt(x, z, false, 12, 22)); }
  new Bloater(nearPt(40, 30, true, 10, 30)); new Drone(nearPt(0, 40, true, 20, 40));
}
// ---- v58 turf war director: two sprayers, a walker and crawlers start across the arena; a squad every 14 s while fewer
// than 9 are up (sprayers / crawlers / walkers / drones / a shield tank in rotation); the Tyrant comes at 2:30; the last
// 30 s paint 1.5x wider; when the clock runs out the side with more floor wins
function turfGarrison() {
  for (let j = 0; j < 2; j++) new Sprayer(nearPt(0, 90, false, 0, 30));
  new Walker(nearPt(0, 80, false, 0, 24)); for (let j = 0; j < 3; j++) new Crawler(nearPt(0, 70, false, 0, 24));
}
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function turfLogic(dt) {
  const T = G.turf; if (!T) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  run.tfC += dt; const left = TURF.dur - run.tfC, M = MISSIONS[cfg.mission];
  if (!run.tfLast && left <= TURF.last) { run.tfLast = true; T.mul = TURF.lastK; banner(T_('最后 30 秒'), T_('你的涂装半径 ×1.5 · 全力抢地盘'), true); sfx('alarm'); }
  if (!run.tfBoss && run.tfC >= TURF.bossAt) {
    run.tfBoss = true; G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
    banner(T_('「暴君」入场'), T_('它走过的地方都会变洋红 · 击破它炸开 24 m 青色'), true); sfx('alarm');
  }
  if (left <= 0) {
    const [a, b] = turfShare();
    if (a > b) { run.won = true; banner('MISSION COMPLETE', T_`青色 ${Math.round(a * 100)}% · 洋红 ${Math.round(b * 100)}%`, false); sfx('wave'); run.deathT = 3.5; }
    else T.lost = true;
    return;
  }
  run.tfT -= dt;
  if (run.tfT <= 0) {
    run.tfT = 14;
    const live = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss'), spr = live.filter((e) => e.kind === 'sprayer').length;
    if (live.length < 8 && !(G.boss && G.boss.alive)) {
      const k = run.tfN++ % 4, at = () => spot(55, 95);
      if (k === 0) { if (spr < 2) new Sprayer(at()); for (let j = 0; j < 3; j++) new Crawler(at()); }
      else if (k === 1) { new Walker(at()); for (let j = 0; j < 2; j++) new Crawler(at()); new Drone(spot(50, 80, true)); }
      else if (k === 2) { if (spr < 2) new Sprayer(at()); new Bulwark(at()); }
      else { new Walker(at()); for (let j = 0; j < 3; j++) new Crawler(at()); }
    }
  }
}
// ---- v59 hot fuse hints
G.onFuse = (ev, h) => {
  if (!G.hf) return;
  if (ev === 'armP') showHint(T_('💣 炸弹挂在你身上 · 贴近敌机 7 m 内把它传出去'), 2.6);
  else if (ev === 'armE') showHint(T_('💣 炸弹挂在一台敌机身上 · 它会冲过来塞给你 · 拉开距离'), 2.6);
  else if (ev === 'back') showHint(T_('💣 炸弹又回到你身上了'), 1.6);
  else if (ev === 'safe') showHint(T_('💣 场上没有敌机可传 · 炸弹已解除'), 2);
  else if (ev === 'boomE' && G.hf.lastKn) showHint(T_`💥 炸弹炸毁 ${G.hf.lastKn} 台 · 共 ${G.hf.kills} 台`, 1.6);
};
// ---- v67 behemoth hints
G.onBeast = (ev, x) => {
  if (ev === 'warn') { if (x) { showHint(T_('巨龟要甩背了 · 跳起来！'), 1.3); if (!G.bhWarnSaid) { G.bhWarnSaid = true; banner(T_('甩背！'), T_('龟壳边缘变红就跳起来 · 落地时还站在甲板上会被甩飞'), true); } } }
  else if (ev === 'bucked') showHint(T_('被甩下龟背了 · 再飞上去'), 2);
  else if (ev === 'dodge') showHint(T_('躲过了甩背'), 1.2);
  else if (ev === 'vent') { banner(T_('排气口已摧毁'), x ? T_`还剩 ${x} 个` : T_('最后一个排气口倒下了'), false); sfx('repair'); }
  else if (ev === 'rider') showHint(T_('甲板上升起了新的拦截者'), 2);
};
// ---- v66 time loop hints
G.onTLoop = (ev, n, x) => {
  if (ev === 'warn') showHint(T_('时间即将回卷 · 3 秒'), 1.6);
  else if (ev === 'loop') { banner(T_('时间回卷'), (x > 1 ? T_`时序锚恢复了 ${Math.round(x)} 点损伤 · ` : '') + T_`回声 ${G.tl ? G.tl.ghosts.length : 0}/${TLOOP.max}`, false); if (!G.tlSaid) { G.tlSaid = true; showHint(T_('青色的回声会重演你上一轮的路线和射击 · 每轮集中打同一座时序锚，回声会一起打它'), 4); } }
  else if (ev === 'paradox') banner(T_('时间悖论！'), T_`一个回声被摧毁 · 你损失 ${Math.round(TLOOP.paradox * 100)}% 装甲`, true);
  else if (ev === 'core') showHint(n ? T_`时序锚已摧毁 · 还剩 ${n} 座` : T_('最后一座时序锚倒下了'), 2.4);
};
// ---- v71 mech ball / concussion hints
// ---- v89 pulse club: hints, and an autopilot that keeps time like a player would
G.onClub = (ev) => {
  const C = G.club; if (!C) return;
  if (ev === 'fever') banner(T_('律动全开'), T_('伤害 ×1.5 · 尽情开火'), false);
  else if (ev === 'feverEnd') showHint(T_('FEVER 结束 · 再跟着节拍把律动打满'), 2);
  else if (ev === 'warn') { if (!C.said.warn) { C.said.warn = true; showHint(T_('地板要放电了 · 闪红的格子会在下一拍通电，跟着节拍跳到别的格子，或者飞起来'), 4.5); } }
  else if (ev === 'drop') banner(T_('地板放电'), T_('8 拍隔格放电 · 每拍换一组'), true);
  else if (ev === 'zap' && !C.said.zap) { C.said.zap = true; showHint(T_('被地板电到了 · 离地 2.6 m 以上就安全'), 3); }
};
function autoBeat(A, p) {
  const C = G.club, off = C ? Math.abs(clubOff()) : 0;
  if (C) { const bar = Math.floor(C.b / 8); if (auto.tapB !== bar) { auto.tapB = bar; auto.tapBar = p.hp > p.maxHp * 0.5 && Math.random() < 0.6; } }   // like a player: tap with the beat when it is safe, hold the trigger when it is not
  for (const [slot, key] of [['R', 'b0'], ['L', 'b2']]) {
    const w = G.pw[slot]; if (!A[key]) continue;
    if (w.d.type === 'cadence') {   // tap when it comes ready (or on the beat); now and then it is late
      if (w.cd > 0) { A[key] = false; continue; }
      const kk = 'cad' + slot; if (auto[kk] === undefined) auto[kk] = Math.random() < 0.72 ? Math.random() * 0.09 : 0.14 + Math.random() * 0.12;
      const go = C ? (auto[kk] > 0.12 ? (w.readyT ?? 0) > 0.25 : off < 0.06) : (w.readyT ?? 0) >= auto[kk];
      A[key] = go; if (go) auto[kk] = undefined;
      continue;
    }
    if (C && !(C.feverB > 0) && auto.tapBar && (w.d.type === 'bullet' || w.d.type === 'ecan' || w.d.type === 'arc') && off > 0.11) A[key] = false;   // tap with the beat (some bars)
  }
  if (C) {   // a drop: most of the time it hops off a tile that goes live on the next beat (or just hovers through it)
    const nb = Math.floor(C.b) + 1, live = clubDrop(nb) === 2;
    if (live && auto.dropRoll === undefined) auto.dropRoll = Math.random() < 0.75;
    if (!live && clubDrop(nb - 1) !== 2) auto.dropRoll = undefined;
    if (live && auto.dropRoll && clubHot(p.pos.x, p.pos.z, nb) && p.pos.y - groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5) < CLUB.high + 0.5) { if (p.grounded) A.jump = true; A.hover = true; }
  }
}
// ---- v92 blackout hints
G.onBlack = (ev, s) => {
  const B = G.blackout; if (!B) return; const S = B.said || (B.said = {});
  if (ev === 'lit') { const n = B.subs.filter((q) => q.lit).length; banner(T_('变电站恢复供电'), T_`${n}/5 · 亮着的街区里敌机全部现形`, true); if (!S.lit) { S.lit = true; setTimeout(() => showHint(T_('熄灯者会飞去切断亮着的变电站 · 它切线时更容易受伤，打它 220 伤害就能打断'), 4.5), 2500); } }
  else if (ev === 'cut') { banner(T_('变电站被切断'), T_('熄灯者切断了供电 · 回去重新接通'), true); }
  else if (ev === 'cutting' && !S.cutting) { S.cutting = true; showHint(T_('熄灯者正在切断变电站 · 打它！'), 3); }
  else if (ev === 'cutbreak' && !S.cb) { S.cb = true; showHint(T_('打断了 · 熄灯者被震晕了'), 2.5); }
  else if (ev === 'pulse') showHint(T_('头灯被干扰，熄灭 3 秒'), 2.5);
  else if (ev === 'contest' && !S.contest) { S.contest = true; showHint(T_('16 m 内有地面敌机，供电暂停 · 先清掉它们'), 3.5); }
};
// ---- v91 demolition hints
G.onTopple = (ev, t, n) => {
  const T = G.topple; if (!T) return; const S = T.said || (T.said = {});
  if (ev === 'pillar' && !S.pillar) { S.pillar = true; showHint(T_('支柱断了 · 高塔会倒向你最后打断的那一根'), 4); }
  else if (ev === 'armed' && !S.armed) { S.armed = true; showHint(T_('只剩一根支柱 · 红色条带就是它倒下的位置 · 把敌人引进去再打断'), 4.5); }
  else if (ev === 'creak') showHint(T_('高塔要倒了 · 离开红色条带'), 2.5);
  else if (ev === 'fell') { const left = T.towers.filter((q) => q.st !== 'down').length; banner(T_('高塔倒下'), n ? T_`压毁 ${n} 台敌机 · 还剩 ${left} 座` : T_`还剩 ${left} 座`, true); if (!S.fell) { S.fell = true; setTimeout(() => showHint(T_('倒下的塔身挡子弹 · 可以当掩体'), 3.5), 2500); } }
  else if (ev === 'bigcrush' && !S.big) { S.big = true; showHint(T_('重型目标被砸中 · 掉了两成装甲'), 3); }
  else if (ev === 'ball' && !S.ball) { S.ball = true; showHint(T_('破拆机的铁球砸到了支柱 · 把它引到支柱旁边能帮你拆塔'), 4); }
  else if (ev === 'wind' && !S.wind) { S.wind = true; showHint(T_('破拆机要甩铁球了 · 离开红圈或者飞高'), 3.5); }
};
// ---- v90 mirror array hints
G.onLens = (ev, n) => {
  const L = G.lens; if (!L) return; const S = L.said || (L.said = {});
  if (ev === 'turn' && !S.turn) { S.turn = true; showHint(T_('镜面转动了 · 细线就是光束的路线 · 让它的尽头落在发生器上'), 4); }
  else if (ev === 'on' && n === 1) showHint(T_('光束开 6 秒、停 3 秒 · 停的时候细线照样显示路线'), 3.5);
  else if (ev === 'shield' && !S.shield) { S.shield = true; showHint(T_('发生器的护盾挡住了一切 · 只有透镜光束能烧穿它'), 4); }
  else if (ev === 'burn') showHint(T_('你站在光束里 · 跳起来或离开车道'), 2.5);
  else if (ev === 'tune' && !S.tune) { S.tune = true; showHint(T_('调谐机在拧镜子 · 它调谐时打它 200 伤害就能打断'), 4); }
  else if (ev === 'tuned') showHint(T_('调谐机拧动了一面镜子 · 光路变了'), 2.5);
  else if (ev === 'kill' && !S.kill) { S.kill = true; showHint(T_('光束烧毁了敌机 · 把光路折过敌人能顺手清场'), 3.5); }
  else if (ev === 'gen' && n > 0) banner(T_('发生器已摧毁'), T_`还剩 ${n} 座 · 重新折光`, true);
};
// ---- v88 crystal caverns hints
G.onCave = (ev, n) => {
  if (!G.caveSaid) G.caveSaid = {};
  if (ev === 'warn') showHint(T_('洞顶在晃 · 地震要来了'), 1.8);
  else if (ev === 'tremor') banner(T_('地震'), T_('晶簇在松动 · 离开地上的红圈'), true);
  else if (ev === 'kill' && !G.caveSaid.kill) { G.caveSaid.kill = true; showHint(T_('晶簇砸毁了敌机 · 射中钟乳石就能把它打下来'), 3.5); }
  else if (ev === 'scream' && !G.caveSaid.scream) { G.caveSaid.scream = true; showHint(T_('尖啸者的叫声会震落你身边的晶簇 · 它张开翅膀蓄力时打它 140 伤害就能把它打下来'), 4.5); }
};
// ---- v86 skyship hints
G.onBoard = (ev) => {
  if (ev === 'latch' && !run.boardSaid) { run.boardSaid = true; showHint(T_('登舰钩钩住了船体 · 它钻孔时受伤 +40%，9 秒内打掉它'), 4); }
  else if (ev === 'breach') { banner('HULL BREACH', T_('登舰钩爆破了船体'), true); sfx('alarm'); }
};
// ---- v73 inferno hints
G.onFire = (ev, b, by) => {
  if (!G.fireSaid) G.fireSaid = {};
  if (ev === 'lost') { banner('BUILDING LOST', T_`${G.fire.lost} / ${FIRE.maxLost} 座建筑烧毁`); sfx('alarm'); }
  else if (ev === 'calm' && !G.fireSaid.calm) { G.fireSaid.calm = true; showHint(T_('消防队赶到了 · 头目在场时火势减半、不再蔓延，先击破「暴君」'), 4); }
  else if (ev === 'out' && !G.fireSaid.out) { G.fireSaid.out = true; showHint(T_('火灭了 · 站在燃烧的楼房 8 m 内会自动喷冷却剂，WC-2 高压水炮灭得快得多'), 4); }
  else if (ev === 'ignite' && by && !G.fireSaid.bug) { G.fireSaid.bug = true; showHint(T_('纵火机在给楼房点火 · 它悬停在楼顶时打它 170 伤害就能打断，被水浇湿的纵火机点不着火'), 4.5); }
};
// ---- v72 collapse hints
G.onShatter = (ev, n) => {
  if (ev === 'quake' && !G.shQSaid) { G.shQSaid = true; showHint(T_('地震！发红光的石板马上会塌 · 离开红光，或者飞起来'), 4); }
  if (ev === 'fall') showHint(n === 1 ? T_('掉进深渊损失一成装甲 · 蓝色石板永不坠落，可以当落脚点') : T_`第 ${n} 次坠落`, 3);
};
G.onBall = (ev, e) => {
  const B = G.ball; if (!B) return;
  if (ev === 'goal') {
    const [a, b] = B.score; fx.trauma = Math.max(fx.trauma, 0.35);
    if (!G.noRepair && G.player) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.15);   // every goal: a breather
    if (e === 'P') { banner(T_('进球！'), a >= BALL.need ? T_`你 ${a} : ${b} 敌` : T_`你 ${a} : ${b} 敌 · 再进 ${BALL.need - a} 球获胜`, false); }
    else banner(T_('失球'), T_`你 ${a} : ${b} 敌` + (B.touch === 'P' ? T_(' · 乌龙球') : ''), true);
  } else if (ev === 'kickoff') showHint(T_`重新开球 · ${BALL.kickoff} 秒后球落在中圈`, 2.2);
  else if (ev === 'grab' && !run.blGrabSaid) { run.blGrabSaid = true; showHint(T_('带球机抢到了球 · 打它 240 伤害，或者冲过去撞球，就能把球断下来'), 4); }
  else if (ev === 'fumble' && !run.blFumSaid) { run.blFumSaid = true; showHint(T_('断球成功 · 球又是无主的了'), 2.4); }
};
G.onKnock = (ev) => { if (ev === 'slam' && !G.slamSaid) { G.slamSaid = true; showHint(T_('撞墙！被冲击炮击飞的敌机撞上建筑会再受重伤并眩晕'), 3); } };
// ---- v70 most wanted / designator / shrink ray hints
G.onWanted = (ev, W) => {
  if (ev === 'up') { sfx('siren'); if (W.stars < 5) banner(T_`通缉 ${starStr(W.stars)}`, T_`追兵升级 · 赏金倍率 ×${(1 + WANTED.starK * W.stars).toFixed(2)}`, W.stars >= 4); }
  else if (ev === 'down') showHint(T_`甩开了追兵 · 通缉降到 ${W.stars} 星`, 2.4);
  else if (ev === 'cool' && !run.wdCoolSaid) { run.wdCoolSaid = true; showHint(W.inHide ? T_('躲进了停车棚 · 通缉快速降温') : T_('脱离了视线 · 通缉开始降温'), 2.6); }
  else if (ev === 'land') { banner(T_('穿梭机已降落'), T_`站上停机坪 ${WANTED.board} 秒登机`, false); sfx('wave'); }
};
G.onDesig = (ev) => {
  if (ev === 'mark' && !G.desigSaid) { G.desigSaid = true; showHint(T_('被标定机的红色激光锁定 · 受到伤害 +25% · 躲到掩体后切断视线，或集火打断它'), 4); }
  else if (ev === 'break' && !G.desigBreakSaid) { G.desigBreakSaid = true; showHint(T_('标定被打断 · 它会换个位置重新瞄准'), 2.4); }
};
G.onShrink = (ev) => { if (ev === 'small' && !G.shrinkSaid) { G.shrinkSaid = true; showHint(T_('目标缩到一半以下了 · 走过去就能把它踩扁'), 3); } };
// ---- v69 king of the hill hints
G.onHill = (ev, H, was) => {
  if (ev === 'warn') showHint(T_`王座高地 ${HILL.warn} 秒后转移 · 地上闪烁的圈是下一个位置`, 2.6);
  else if (ev === 'move') { banner(T_('高地转移'), T_`你 ${Math.floor(H.ps)} : 敌 ${Math.floor(H.es)} · 去新的王座`, false); sfx('wave'); }
  else if (ev === 'state' && H.state === 'E' && G.time - (G.hillSaidE || 0) > 12) { G.hillSaidE = G.time; showHint(T_('敌人正在占领王座 · 冲进去打断他们'), 2); }
};
// ---- v68 liberation hints
G.onJail = (ev, x) => {
  const J = G.jail; if (!J) return;
  if (ev === 'open') { const a = J.allies[x.idx]; if (a && a.held) { a.held = false; G.friends.push(a); } banner(T_('友军已解放'), T_`牢笼 ${J.opened}/${JAIL.cages.length} · 放出来的友军会跟着你作战`, false); sfx('repair'); if (!G.libSaid) { G.libSaid = true; showHint(T_('典狱机会追着友军发射能量牢笼 · 先打掉它们'), 3.5); } }
  else if (ev === 'caught') { showHint(T_('友军被关进能量牢笼 · 7 秒内打碎它！'), 2.6); if (!G.cellSaid) { G.cellSaid = true; banner(T_('友军被关押'), T_('琥珀色的能量牢笼 360 耐久 · 7 秒内不打碎友军就会被押走 · 能量鞭抽它 ×3'), true); } }
  else if (ev === 'freed') showHint(T_('友军获救'), 1.5);
  else if (ev === 'taken') banner(T_('友军被押走了'), T_`已损失 ${J.lost} 名`, true);
  else if (ev === 'me') showHint(T_('你被关进能量牢笼 · 急闪挣脱！'), 1.6);
};
// ---- v65 heatwave hints
G.onHeatW = (ev, n) => {
  if (ev === 'hot' && !G.hwSaid) { G.hwSaid = true; showHint(T_('热量超过 70 · 受到的伤害 +15% · 停火一会儿，或站进蓝色冷却池'), 3.2); }
  else if (ev === 'over') banner(T_('机甲过热！'), T_`全部武器锁死 ${HEATW.lockT} 秒 · 第 ${n} 次`, true);
  else if (ev === 'vented') showHint(T_('散热完成 · 武器恢复'), 1.6);
  else if (ev === 'furn') showHint(n ? T_`太阳能熔炉已摧毁 · 还剩 ${n} 座 · 烈日减弱` : T_('最后一座熔炉倒下了'), 2.4);
};
// ---- v64 hunted hints
G.onNEM = (ev, n) => {
  const S = G.nem; if (!S) return;
  if (ev === 'cell') showHint(T_`能量电池 ${n}/5 · 陷阱灯柱点亮了一根`, 2.2);
  else if (ev === 'armed') { banner(T_('陷阱已充能'), T_('把追猎者引进中央的品红色圈'), false); sfx('wave'); }
  else if (ev === 'trap') { banner(T_('追猎者被困住了'), T_('护盾已碎 · 7 秒内它受伤 ×1.5 · 全力输出'), true); const p = G.player; if (!G.noRepair && p.alive) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2); }
  else if (ev === 'free') showHint(T_('追猎者挣脱了陷阱 · 护盾没了，它更快更狂 · 击毁它'), 2.6);
  else if (ev === 'stag' && !G.nemStagSaid) { G.nemStagSaid = true; showHint(T_('追猎者踉跄了 · 短时间内的大量伤害能打断它的追击'), 2.6); }
};
// ---- v63 aerie hints
G.onAER = (ev, D, n) => {
  const S = G.aer; if (!S) return;
  if (ev === 'pad' && !G.aerPadSaid) { G.aerPadSaid = true; showHint(T_('跳台把你弹上了平台 · 打掉中央的升力引擎，然后在它坠落前跳下去'), 3); }
  else if (ev === 'gen') { const k = S.decks.filter((x) => !x.dead).length; fx.trauma = Math.min(1, fx.trauma + 0.5); banner(T_('升力引擎已摧毁'), k ? T_`平台正在坠落 · 还剩 ${k} 座` : T_('最后一座平台坠落了'), false); sfx('repair'); }
  else if (ev === 'crash' && n > 0) showHint(T_`坠落的平台砸毁了 ${n} 台敌机`, 2.2);
};
// ---- v62 black-hole hints
G.onBH = (ev, B) => {
  if (ev === 'grow') showHint(T_`黑洞变大了 · 视界半径 ${B.R.toFixed(1)} m · 引力 ×${B.K.toFixed(2)}`, 2.2);
  else if (ev === 'inj') { const n = B.inj.filter((e) => e.alive).length; fx.trauma = Math.min(1, fx.trauma + 0.5); banner(T_('注入塔已摧毁'), n ? T_`还剩 ${n} 座 · 黑洞缩小了` : T_('黑洞失去供能'), false); sfx('repair'); }
  else if (ev === 'collapse') banner(T_('黑洞正在坍缩'), T_('远离中心 · 冲击波马上到'), true);
  else if (ev === 'eat') showHint(T_('敌机被黑洞吞掉了 · 把敌人引到视界边缘'), 2.6);
  else if (ev === 'in') showHint(T_('你掉进了事件视界 · 每秒 70 伤害 · 推进逃离'), 2.6);
};
// ---- v61 capture-the-flag hints
G.onCTF = (ev, f) => {
  const S = G.ctf; if (!S) return;
  if (ev === 'grab') { showHint(T_('🚩 拿到敌旗 · 带回你的蓝色基地（移速 ×0.85）'), 2.6); sfx('charge', 0); }
  else if (ev === 'return') { showHint(T_('你的旗已送回基地'), 1.8); sfx('charge', 0); }
  else if (ev === 'cap') { ctfReinforce(); banner(T_`夺旗 ${S.caps} / ${CTF.need}`, S.caps < CTF.need ? T_('敌旗回到了对方基地 · 再去夺') : T_('敌方基地失守'), false); sfx('wave'); if (!G.noRepair) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.15); }
  else if (ev === 'stolen') { banner(T_('你的旗被夺走了'), T_('迅猛机正带着它跑回敌方基地 · 击毁携旗者'), true); sfx('alarm'); }
  else if (ev === 'lost') { banner(T_`失守 ${S.lost} / ${CTF.foeNeed}`, T_('敌方把你的旗带回了基地 · 旗已归位'), true); sfx('alarm'); }
  else if (ev === 'drop') showHint(f.team === 'P' ? T_('携旗者被击毁 · 碰一下落地的旗就能送回') : T_('敌旗掉了 · 20 秒内捡回来'), 2.4);
  else if (ev === 'needHome') showHint(T_('先夺回你的旗，才能得分'), 2);
  else if (ev === 'reset') showHint(f.team === 'P' ? T_('你的旗自动归位') : T_('敌旗自动归位'), 1.6);
};
// ---- v60 polarity hints
G.onPolar = (ev, e) => {
  if (ev === 'warn') banner('POLARITY WAVE', T_('3 秒后敌机极性全部翻转'), true);
  else if (ev === 'flip') showHint(T_('⚡ 极性翻转 · 敌机全部换色'), 1.6);
  else if (ev === 'boss' && e) showHint(T_`「暴君」换成${e.pol === 'R' ? T_('红') : T_('蓝')}色`, 1.4);
};
G.onDyad = (ev) => {
  if (ev === 'sweep' && !G.dySaid) { G.dySaid = true; showHint(T_('双子机拉着光索扫过来 · 切成光索的颜色就能穿过去，或跳过 / 躲开'), 3); }
  else if (ev === 'rebuild') showHint(T_('双子机重建了同伴 · 两台要在 8 秒内一起击毁'), 2.4);
};
G.onScramble = () => { if (!G.scrSaid) { G.scrSaid = true; showHint(T_('⇄ 被扰频机干扰 · 方向暂时反转 · 躲到掩体后或在它蓄力时打断'), 3); } };
function meltdownLogic(dt) {
  const A = G.atom, p = G.player; if (!A) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  run.blT -= dt;
  if (run.blT <= 0) { run.blT = run.finalOn ? 20 : 15; if (G.enemies.filter((e) => e.kind === 'bloater' && e.alive && !e.dying).length < (run.finalOn ? 2 : 3)) new Bloater(spot(60, 95, true)); }
  if (A.fixed >= A.pumps.length) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('堆芯正在冷却'), T_('四台冷却泵全部重启 · 「暴君」来夺取核电站 · 击破它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_('核电站已冷停堆'), false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && e.kind !== 'bloater').length;
  run.mdT -= dt;
  if (run.mdT <= 0) {
    run.mdT = 18; const k = run.mdN++ % 4;
    if (foes < 8) {
      const open = A.pumps.filter((q) => !q.fixed), q = open[run.mdN % open.length], at = () => nearPt(q.x, q.z, false, 14, 26);
      if (k === 0) { for (let j = 0; j < 3; j++) new Crawler(at()); new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); }
      else if (k === 1) { new Walker(at()); new Crawler(at()); }
      else if (k === 2) { new Bulwark(at()); new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); }
      else { new Walker(at()); for (let j = 0; j < 2; j++) new Crawler(at()); }
    }
  }
}
G.onPumpStart = (q) => { if (run.meltdown && G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss').length < 9) { for (let j = 0; j < 2; j++) new Crawler(nearPt(q.x, q.z, false, 22, 32)); new Walker(nearPt(q.x, q.z, false, 26, 36)); } if (!G.pmSaid) { G.pmSaid = true; showHint(T_`站在冷却泵旁（离地 6 m 以内）${ATOM.fixT} 秒重启它 · ${ATOM.contR} m 内有地面敌机时进度暂停，离开会慢慢退回`, 4.5); } };
G.onPumpFixed = (q, A) => { const n = A.pumps.length - A.fixed; if (n) banner(T_('冷却泵已重启'), T_`堆芯升温变慢 · 还剩 ${n} 台`, false); };
G.onDose = () => { showHint(T_('你站在辐射区里 · 剂量越高受伤越重，超过 100 rad 还会掉装甲 · 飞高一点辐射就弱，去洗消台（蓝灯）洗掉'), 5); };
G.onSick = () => { banner(T_('辐射病'), T_('剂量超过 100 rad · 每秒掉装甲 · 去洗消台'), true); sfx('alarm'); };
G.onAtomHot = () => { banner(T_('堆芯温度 75%'), T_('熔毁在即 · 抓紧重启冷却泵'), true); sfx('alarm'); };
G.onBloatHunt = () => { if (!G.blSaid) { G.blSaid = true; showHint(T_('胀辐球吸饱了辐射，正冲向你 · 在它靠近前打爆它（会就地炸开并留下辐射坑）'), 4); } };
function creepGarrison() {
  for (const nd of G.bio.nodes) { for (let j = 0; j < 2; j++) new Crawler(nearPt(nd.pos.x, nd.pos.z, false, 10, 18)); }
  new Seeder(nearPt(G.bio.nodes[0].pos.x, G.bio.nodes[0].pos.z, false, 10, 16)); new Drone(nearPt(0, -40, true, 20, 40));
}
function creepLogic(dt) {
  const B = G.bio, p = G.player; if (!B) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  const live = B.nodes.filter((n) => n.alive);
  if (!live.length) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('菌毯正在退去'), T_('三座菌巢全部摧毁 · 「暴君」来回收虫巢样本 · 击破它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_('虫巢已清除'), false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective && e.kind !== 'tumor').length;
  run.seedT -= dt;
  if (run.seedT <= 0) {
    run.seedT = 20;
    const seeders = G.enemies.filter((e) => e.kind === 'seeder' && e.alive && !e.dying).length;
    if (seeders < 3) { const nd = live[Math.floor(Math.random() * live.length)]; new Seeder(nearPt(nd.pos.x, nd.pos.z, false, 9, 15)); }
  }
  run.crT -= dt;
  if (run.crT <= 0) {
    run.crT = 24; const k = run.crN++ % 4;
    if (foes < 6) {
      const nd = live[run.crN % live.length], at = () => nearPt(nd.pos.x, nd.pos.z, false, 10, 22);
      if (k === 0) { for (let j = 0; j < 3; j++) new Crawler(at()); new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); }
      else if (k === 1) { new Walker(at()); new Crawler(at()); }
      else if (k === 2) { new Bulwark(at()); new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); }
      else { for (let j = 0; j < 3; j++) new Crawler(at()); new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); }
    }
  }
}
G.onCreepCore = () => { banner(T_('菌毯碰到净化塔'), T_('净化塔正在被侵蚀 · 打掉前沿的菌瘤，或摧毁它所属的菌巢'), true); sfx('alarm'); };
G.onCreepP = () => { if (!G.cpSaid) { G.cpSaid = true; showHint(T_('站在菌毯上 · 减速 30%、每秒掉 8 装甲，敌机在上面会回血 · 跳起来或悬停就没事'), 4.5); } };
G.onNodeDown = (nd, B) => { G.fx.trauma = Math.min(1, G.fx.trauma + 0.7); const n = B.nodes.filter((x) => x.alive).length; if (n) banner(T_('菌巢已摧毁'), T_`它的菌毯正在退去 · 还剩 ${n} 座`, false); sfx('repair'); };
G.onSeedDig = () => { if (!G.sdSaid) { G.sdSaid = true; showHint(T_`播种者在菌毯前沿钻地（绿色波纹）· ${SEED.dig} 秒内打它 ${SEED.brk} 伤害就能打断`, 4); } };
G.onTumor = () => { if (!G.tmSaid) { G.tmSaid = true; showHint(T_('播种者种下了菌瘤 · 菌毯从这里继续往外长，菌瘤还会吐孢子 · 打掉它菌毯就退回去'), 4); } };
function tsunamiGarrison() {
  for (const pm of G.tsu.pumps) { new Turret(new V3(pm.pos.x + 3.2, 5.0, pm.pos.z + 3.2)); new Walker(nearPt(pm.pos.x + 22, pm.pos.z, false, 6, 16)); }
  new Swapper(nearPt(-40, 0, true, 10, 30)); new Drone(nearPt(0, 40, true, 20, 40));
}
function tsunamiLogic(dt) {
  const T = G.tsu, p = G.player; if (!T) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (!T.pumps.some((f) => f.alive)) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      G.boss = new Boss(spot(70, 100), mctx, 'tyrant', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.tyrant.name; $('bossBox').classList.remove('hidden');
      banner(T_('海面已平息'), T_('三台潮汐泵全部摧毁 · 「暴君」从海上登陆 · 击破它'), true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35);
    } else if (G.boss && !G.boss.alive) { run.won = true; banner('MISSION COMPLETE', T_('港口城保住了'), false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  run.tsT -= dt;
  if (run.tsT <= 0) {
    run.tsT = 22; const k = run.tsN++ % 4;
    const foes = G.enemies.filter((e) => e.alive && !e.dying && e.kind !== 'boss' && !e.isObjective).length;
    if (foes < 7) {
      const at = () => nearPt(p.pos.x + 40 + Math.random() * 30, p.pos.z + (Math.random() - 0.5) * 60, false, 0, 20);
      if (k === 0) { new Walker(at()); new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); }
      else if (k === 1) { new Swapper(nearPt(p.pos.x - 40, p.pos.z, true, 0, 20)); for (let j = 0; j < 3; j++) new Crawler(at()); }
      else if (k === 2) { new Bulwark(at()); new Drone(nearPt(p.pos.x, p.pos.z, true, 40, 60)); }
      else { new Swapper(nearPt(p.pos.x - 40, p.pos.z, true, 0, 20)); new Walker(at()); }
    }
  }
}
G.onTsuWarn = (T) => { if (!G.twSaid) { G.twSaid = true; showHint(T_`巨浪警报 · ${TSU.warn} 秒后从西边海上涌来，浪高 ${T.h} m · 飞到浪头之上，或躲上足够高的屋顶`, 5); } };
G.onTsuHit = () => { if (!G.thSaid) { G.thSaid = true; showHint(T_('被巨浪卷住了 · 浪里每秒掉装甲并被一路推着走 · 往上飞出浪头'), 4); } };
G.onPumpDown = (pm, T) => { G.fx.trauma = Math.min(1, G.fx.trauma + 0.7); const n = T.pumps.filter((x) => x.alive).length; if (n) banner(T_('潮汐泵已摧毁'), T_`浪高降到 ${T.h} m · 浪间隔 ${T.per} 秒 · 还剩 ${n} 台`, false); sfx('repair'); };
G.onSwapLock = () => { if (!G.slSaid) { G.slSaid = true; showHint(T_('交换机在锁定你（紫色连线）· 1.2 秒内打它 220 伤害或躲到掩体后就能断开'), 4); } };
G.onSwap = () => { if (!G.swSaid) { G.swSaid = true; showHint(T_('位置被交换了 · 交换机会把你丢到靠海的一侧，它自己会晕 1.5 秒、受伤 ×1.5'), 4); } };
function tbAuto(slot, d) { const B = G.tbeams.find((b) => b.owner === G.player && b.slot === slot && b.st === 'hold'); return B ? B.t < 0.9 : d < 40; }
G.onPressWarn = () => { if (!G.pwSaid) { G.pwSaid = true; showHint(T_('液压机 · 红色闪烁 1.6 秒后砸下 · 站在传送带上会被一路推着走，留意脚下'), 4.5); } };
G.onForkPop = () => { if (!G.fpSaid) { G.fpSaid = true; showHint(T_('油桶在叉子上被打爆了 · 装卸机举着油桶时受伤 ×1.5，累计 150 就会炸到自己'), 4); } };
G.onLanceOn = () => { if (!G.lanceSaid) { G.lanceSaid = true; banner(T_('轨道激光已锁定你'), T_('红色光柱会一路追着你烧 · 飞得再高也躲不开 · 摧毁卫星天线让它变慢'), true); } };
G.onLanceWarn = (drop) => showHint(drop ? T_('光柱在你前方落下 · 绕开红圈') : T_('光柱即将冲刺 · 横向躲开它的冲刺方向'), 1.6);
G.onLanceHijack = () => { fx.trauma = Math.min(1, fx.trauma + 0.8); sfx('repair'); };

function beaconLogic(dt) {
  const B = G.beacon, p = G.player; if (!B) return;
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); return; }
  if (B.t <= 0 && !run.timeUp) { run.timeUp = true; run.deathT = 3.2; fx.trauma = 0.6; banner(T_('时间耗尽'), 'TIME UP', true); sfx('alarm'); }
  if (run.timeUp) { run.deathT -= dt; if (run.deathT <= 0) finish(false); return; }
  run.bcnFar = (run.bcnFar || 0) - dt;
  if (run.bcnFar <= 0) {   // squads you have left far behind give up the chase (turrets and engineers stay put)
    run.bcnFar = 1;
    for (const e of G.enemies) if (e.alive && !e.dying && e.pos && e.kind !== 'boss' && e.kind !== 'turret' && e.kind !== 'engineer' && run.t - (e.bcnBorn ?? run.t) > 18 && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 110) { e.alive = false; e.remove(); G.withdrawn = (G.withdrawn || 0) + 1; }
  }
  if (B.done) {
    if (!run.finalOn) {
      run.finalOn = true; const M = MISSIONS[cfg.mission];
      const g = B.gates[3]; G.boss = new Boss(new V3(g.x, 0, g.z), mctx, 'phantom', M.bossHp || 1); G.bosses = [G.boss];
      $('bossName').textContent = BOSSES.phantom.name; $('bossBox').classList.remove('hidden');
      banner(T_('全部信标已通过'), T_`「幻影」追来了 · 在 ${Math.ceil(B.t)} 秒内击破它（击毁敌机仍然加时）`, true); sfx('alarm');
      if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
    } else if (G.boss && !G.boss.alive) { run.won = true; B.won = true; banner('MISSION COMPLETE', T_`信标冲刺完成 · 剩余 ${B.t.toFixed(1)} 秒`, false); sfx('wave'); run.deathT = 3.5; }
    return;
  }
  if (B.i === 0) return;   // the clock and the squads start at the first gate
  run.bcnT -= dt;
  if (run.bcnT <= 0) { run.bcnT = 11; beaconSquad(); }
}
G.onGate = (i, done) => {
  sfx('coin'); fx.trauma = Math.min(1, fx.trauma + 0.15);
  if (i === 1) { banner(T_('计时开始'), T_`下一道信标门在青色光柱下 · 每过一门 +${BEACON.add} 秒`, false); run.bcnT = 1; new Turret(nearGate(3, false, 10, 18)); new Engineer(nearGate(2, false, 24, 40)); }
  else if (!done) showHint(i === BEACON.n ? T_`第二圈 · 炮台还在原地 · +${BEACON.add} 秒` : T_`信标 ${i}/${BEACON.total} · +${BEACON.add} 秒`, i === BEACON.n ? 3 : 1.4);
};
G.onWeld = (e) => { if (!G.engSaid) { G.engSaid = true; showHint(T_('工程车（黄色履带车）正在门边焊接炮台 · 焊完前击毁它，或者冲过去别停'), 5); } };

function salvageLogic(dt) {
  const S = G.salv, p = G.player; if (!S) return;
  const q = run.quota, f = S.delivered / q;
  const nx = run.waves[run.wave + 1];
  if (!run.finalOn && nx && nx.at !== undefined && f >= nx.at && run.wave + 1 < run.waves.length - 1) { startWave(run.wave + 1); return; }
  if (!run.finalOn && S.delivered >= q) {
    run.finalOn = true; startWave(run.waves.length - 1);
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
    for (const k of ['R', 'L', 'S']) { const w = G.pw[k]; w.ammo = w.d.mag || 0; w.reloadT = 0; }
    return;
  }
  // trickle: fresh enemies keep coming so there is always salvage to win
  run.trickT -= dt;
  const alive = G.enemies.filter((e) => e.alive && !e.dying).length;
  if (!run.finalOn && !alive && !S.cores.length && run.trickT > 3) run.trickT = 3;
  if (!run.finalOn && run.trickT <= 0) {
    run.trickT = 16 + Math.random() * 6;
    if (alive < 5) spawnGroup(f > 0.45 && Math.random() < 0.5 ? { walker: 1, scav: 1, drone: 1 } : f > 0.2 && Math.random() < 0.4 ? { bulwark: 1, scav: 1 } : { walker: 1, drone: 2 });
  }
  if (run.finalOn && G.bosses.length && G.bosses.every((b) => !b.alive)) {
    if (!run.won) { run.won = true; banner('MISSION COMPLETE', T_('回收完成 · 头目已击破'), false); run.deathT = 3.5; }
    run.deathT -= dt; if (run.deathT <= 0) finish(true);
  }
}

function captureLogic(dt) {
  const p = G.player; let own = 0, eown = 0;
  for (const z of run.zones) {
    const inZ = (o) => Math.hypot(o.pos.x - z.x, o.pos.z - z.z) < ZONE_R;
    z.pin = (p.alive && inZ(p) && p.pos.y < 16) || !!(G.wing && G.wing.alive && inZ(G.wing));
    z.ein = 0; for (const e of G.enemies) if (e.alive && !e.dying && GROUND.has(e.kind) && inZ(e)) z.ein++;
    if (z.pin && !z.ein) z.k = Math.min(1, z.k + dt / CAP_T);
    else if (z.ein && !z.pin) z.k = Math.max(-1, z.k - dt / 9 * Math.min(2, z.ein));
    const prev = z.own;
    if (z.k >= 1) z.own = 'P'; else if (z.k <= -1) z.own = 'E'; else if ((z.own === 'P' && z.k < 0) || (z.own === 'E' && z.k > 0)) z.own = null;
    if (z.own !== prev) {
      if (z.own === 'P') { banner(T_`据点 ${z.name} 已占领`, T_`上行链路 +${Math.round(UP_RATE * 1000) / 10}%/秒`, false); sfx('repair'); }
      else if (prev === 'P') { banner(T_`据点 ${z.name} 失守`, T_('回去夺回它'), true); sfx('alarm'); }
      else if (z.own === 'E') showHint(T_`敌军占领了据点 ${z.name}`, 2.5);
    }
    if (z.own === 'P' && z.ein && !z.pin && run.t - (run.zoneWarnT[z.name] || -99) > 12) { run.zoneWarnT[z.name] = run.t; showHint(T_`据点 ${z.name} 遭到进攻`, 2.5); sfx('warn'); }
    if (z.own === 'P') own++; else if (z.own === 'E') eown++;
    paintZone(z, run.t);
  }
  if (!run.finalOn) run.up = Math.max(0, Math.min(1, run.up + dt * (UP_RATE * own - (eown >= 2 ? 0.003 : 0))));
  // escalation by uplink progress
  const nx = run.waves[run.wave + 1];
  if (!run.finalOn && nx && nx.at !== undefined && run.up >= nx.at) { startWave(run.wave + 1); return; }
  if (!run.finalOn && run.up >= 1) {
    run.finalOn = true; startWave(run.waves.length - 1);
    if (!G.noRepair) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
    for (const k of ['R', 'L', 'S']) { const w = G.pw[k]; w.ammo = w.d.mag || 0; w.reloadT = 0; }
    return;
  }
  // trickle: a small squad heads for a zone every ~30 s
  run.trickT -= dt;
  if (!run.finalOn && run.trickT <= 0) {
    run.trickT = 18 + Math.random() * 6;
    if (G.enemies.filter((e) => e.alive && GROUND.has(e.kind)).length < 8) {
      const z = attackZone(); run.spotC = z.pos; const n0 = G.enemies.length;
      spawnGroup(run.up > 0.45 && Math.random() < 0.5 ? { raider: 1, walker: 1, drone: 1 } : { walker: 2, drone: 2 });
      run.spotC = null;
      for (const e of G.enemies.slice(n0)) if (GROUND.has(e.kind)) { e.goalP = z.pos; e.goalR = 7; }
    }
  }
  if (run.finalOn && G.bosses.length && G.bosses.every((b) => !b.alive)) {
    if (!run.won) { run.won = true; banner('MISSION COMPLETE', T_('上行链路已建立 · 头目已击破'), false); run.deathT = 3.5; }
    run.deathT -= dt; if (run.deathT <= 0) finish(true);
  }
}

// ------------------------------------------------------------------ extraction mission: download 3 caches, then hold the evac zone
const DL_T = 12, EVAC_T = 30;
function extractLogic(dt) {
  const p = G.player, M = MISSIONS[cfg.mission];
  run.msslT -= dt;
  const inZ = (o, z) => Math.hypot(o.pos.x - z.x, o.pos.z - z.z) < z.R;
  for (const z of run.zones) {
    if (z.kind !== 'cache') continue;
    z.pin = p.alive && inZ(p, z) && p.pos.y < 14;
    if (z.k < 1 && z.pin && !run.won) {
      if (!z.started) {   // starting a download trips the alarm: the next ambush wave converges on this cache
        z.started = true; run.dlN++;
        if (run.dlN < run.waves.length - 1) { run.spotC = z.pos; startWave(run.dlN); run.spotC = null; }
        run.trickT = 24;
      }
      z.k = Math.min(1, z.k + dt / DL_T);
      if (z.k >= 1) {
        z.own = 'P'; run.got++;
        const n = run.zones.filter((q) => q.kind === 'cache').length;
        banner(T_`数据 ${run.got}/${n} 已取得`, run.got < n ? T_('前往下一个数据终端') : T_('前往撤离点'), false); sfx('repair');
        if (run.got >= n) {
          run.evac = makeZones([M.evac], { R: 14, kind: 'evac', append: true, names: ['EVAC'] })[0]; run.zones.push(run.evac);
          startWave(run.waves.length - 1); run.trickT = 12; run.lateBoss = { ...(run.waves[run.waves.length - 1].lateBoss || {}) }; if (!run.lateBoss.type) run.lateBoss = null;
          if (!G.noRepair) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4); showHint(T_('撤离点已开启 · 修复 40% 装甲 · 弹药补满'), 3); }
          for (const k of ['R', 'L', 'S']) { const w = G.pw[k]; w.ammo = w.d.mag || 0; w.reloadT = 0; }
        }
      }
    }
    paintZone(z, run.t);
  }
  run.trickT -= dt;
  if (run.lateBoss && (run.lateBoss.t -= dt) <= 0) {   // the pursuer arrives a few seconds after the evac opens
    const L = run.lateBoss; run.lateBoss = null;
    G.boss = new Boss(spot(100, 130), mctx, L.type, L.hp); G.bosses = [G.boss];
    $('bossName').textContent = BOSSES[L.type].name; $('bossBox').classList.remove('hidden');
    banner(T_('追击者出现'), BOSSES[L.type].name + T_(' · 守住撤离点'), true); sfx('alarm');
  }
  if (run.evac) {
    const z = run.evac;
    z.pin = p.alive && inZ(p, z) && p.pos.y < 16;
    z.ein = 0; for (const e of G.enemies) if (e.alive && !e.dying && GROUND.has(e.kind) && inZ(e, z)) z.ein++;
    if (z.pin && !run.won) z.k = Math.min(1, z.k + dt / EVAC_T * (z.ein ? 0.5 : 1));
    paintZone(z, run.t);
    if (z.k >= 1 && !run.won) { run.won = true; banner('MISSION COMPLETE', T_('回收完成 · 数据已安全撤离'), false); sfx('wave'); run.deathT = 3.5; }
    if (run.trickT <= 0 && !run.won) {   // pressure on the evac: a crawler pack every ~11 s
      run.trickT = 9 + Math.random() * 4;
      if (G.enemies.filter((e) => e.alive && e.kind === 'crawler').length < 14) { run.spotC = z.pos; spawnGroup({ crawler: 5 }); run.spotC = null; }
    }
  } else if (run.dlN > 0 && run.trickT <= 0) {   // once the alarm is up, crawler packs keep hunting you
    run.trickT = 20 + Math.random() * 6;
    if (G.enemies.filter((e) => e.alive).length < 16) spawnGroup({ crawler: 4, drone: 1 });
  }
  if (G.bosses && G.bosses.some((b) => b.phase === 2 && b.alive)) {
    run.droneT -= dt;
    if (run.droneT <= 0) { run.droneT = 22; if (G.enemies.filter((e) => e.kind === 'drone' && e.alive).length < 3) for (let k = 0; k < 2; k++) new Drone(spot(60, 100, true)); }
  }
  if (run.won) { run.deathT -= dt; if (run.deathT <= 0) finish(true); }
}

function finish(win) {
  if (run.range) { run.over = true; rangeExit(); clearWorld(); makePlayer(); setState('garage'); return; }   // never scored
  run.over = true; stinger(win ? 'win' : 'lose');
  const p = G.player, s = G.stats;
  const acc = s.shots ? Math.min(100, Math.round((s.hits / s.shots) * 100)) : 0;   // flame / disc / beam ticks count per hit
  const tm = run.t;
  const M = MISSIONS[cfg.mission], D = DIFFS[cfg.diff], bk = (M.bestKey || cfg.mission) + '.' + cfg.diff;
  let rank = 'C', bonus = 0, newBest = false;
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  if (run.endless) {
    const cleared = Math.max(0, run.wave);   // the wave you died on does not count
    rank = cleared >= 15 ? 'S' : cleared >= 10 ? 'A' : cleared >= 5 ? 'B' : 'C';
    if (cleared > (save.best[bk] || 0)) { save.best[bk] = cleared; newBest = true; }
  } else if (win) {
    const dmgK = s.dmgTaken / p.maxHp;
    rank = dmgK < 0.6 && tm < 420 ? 'S' : dmgK < 1.4 && tm < 600 ? 'A' : 'B';
    if (G.core) { const ck = G.core.hp / G.core.maxHp; rank = ck > 0.7 && dmgK < 1.2 ? 'S' : ck > 0.35 ? 'A' : 'B'; }
    bonus = Math.round(M.reward * D.cr * ({ S: 1.5, A: 1.2, B: 1 }[rank]) * (G.wing ? WING_CR : 1));
    if (!save.best[bk] || tm < save.best[bk]) { save.best[bk] = Math.floor(tm); newBest = true; }   // floored like the 用时 shown next to it (rounding showed 1:40 / best 1:41)
  }
  if (G.wing) run.cr = Math.round(run.cr * WING_CR);
  const mm = modMul(); if (mm > 1) { run.cr = Math.round(run.cr * mm); bonus = Math.round(bonus * mm); }
  const earned = run.cr + bonus;
  save.cr += earned; save.earned = (save.earned || 0) + earned;
  careerNote(win, tm); histNote(win, rank, tm, earned);
  const ctGot = ctFinish(win, rank, p.hp / p.maxHp), wkGot = wkFinish(win);
  const got = checkMedals({ win, rank, hpK: p.hp / p.maxHp, cleared: run.endless ? Math.max(0, run.wave) : 0, M });
  const xpL = G.xp && G.xp.node ? xpFinish(win, tm, earned, { rank, dmgK: s.dmgTaken / p.maxHp }) : '';
  writeSave();
  $('rRank').textContent = rank;
  $('rTitle').textContent = run.endless ? 'LINE BROKEN' : win ? 'MISSION COMPLETE' : 'MISSION FAILED';
  $('rSub').textContent = `${M.name} · ${D.name} · ` + (run.endless ? T_`坚守 ${Math.max(0, run.wave)} 波` : win ? (G.core ? T_`任务完成 · ${G.core.label}剩余 ${Math.ceil(G.core.hp / G.core.maxHp * 100)}%` : G.salv ? T_`任务完成 · 回收 ${G.salv.delivered} 个核心` : G.depot ? T_`任务完成 · 油罐剩余 ${G.depot.tanks.filter((t) => t.alive).length}/${G.depot.tanks.length}` : T_('任务完成')) : run.coreLost ? T_`${G.core ? G.core.label : T_('反应堆')}在第 ${run.wave + 1} 波被摧毁` : run.vipLost ? T_('敌方指挥官登上运输机撤离了') : run.orbLost ? T_('能源塔没能在轨道炮充能前全部炸毁') : run.civLost ? T_`平民伤亡 ${EVAC.maxLost} 人，撤离失败` : run.cityLost ? T_('三座避难所全部被摧毁') : run.dataLost ? T_('数据信使完成了上传') : run.turfLost ? T_`地盘被抢走 · 青色 ${Math.round(turfShare()[0] * 100)}% 对 洋红 ${Math.round(turfShare()[1] * 100)}%` : run.fireLost && G.fire ? T_`${G.fire.lost} 座建筑烧毁 · 火势失控` : run.ballLost && G.ball ? T_`比分 ${G.ball.score[0]} : ${G.ball.score[1]} · 对手先进了 ${BALL.need} 球` : run.wanted && G.wanted ? T_`被追兵击毁 · 赏金 ${Math.floor(G.wanted.bounty)}/${WANTED.need} · 最高 ${G.wanted.maxStars} 星通缉` : run.hillLost ? T_`敌方先占满王座 · ${Math.floor(G.hill ? G.hill.ps : 0)} : ${HILL.win}` : run.flagLost ? T_('敌方三次夺走了你的旗') : run.hypeLost ? T_('观众冷场太久，被轰下台') : run.meltLost ? T_('堆芯熔毁') : run.depotLost ? T_('三座油罐全部被炸毁') : run.trainLost ? T_('装甲列车逃脱') : run.timeUp ? (G.beacon && G.beacon.done ? T_('时间耗尽 · 没能及时击破「幻影」') : T_`时间耗尽 · 通过 ${G.beacon ? G.beacon.i : 0}/${BEACON.total} 道信标`) : T_`在第 ${run.wave + 1} 波被击毁`) + (G.wing ? T_(' · 僚机随行（报酬 ×0.85）') : '') + (mm > 1 ? T_` · 挑战 ×${mm.toFixed(2)}` : '');
  const bestTxt = run.endless ? (save.best[bk] ? T_`${save.best[bk]} 波` : '—') : (save.best[bk] ? fmt(save.best[bk]) : '—');
  $('rBuild').innerHTML = G.rl && G.rl.picks.length ? tx('本局构筑：', 'Build: ') + buildChips(G.rl) : '';
  $('rStats').innerHTML = T_`<span>用时</span><b>${fmt(tm)}</b><span>击毁</span><b>${s.kills}</b><span>命中率</span><b>${acc}%</b><span>造成伤害</span><b>${Math.round(s.dmgDealt)}</b><span>承受伤害</span><b>${Math.round(s.dmgTaken)}</b><span>${run.endless ? T_('最佳波数') : T_('最佳用时')}</span><b>${bestTxt}${newBest ? ' <em>NEW</em>' : ''}</b>`
    + T_`<span class="cr">击毁报酬</span><b class="cr">${run.cr} C</b>` + (bonus ? T_`<span class="cr">任务报酬 · 评级 ${rank}</span><b class="cr">${bonus} C</b>` : '') + T_`<span class="cr">持有资金</span><b class="cr">${save.cr} C</b>`
    + got.map((m) => T_`<span class="medal">新勋章 · ${m.name}</span><b class="medal">+${m.cr} C</b>`).join('')
    + ctGot.map((c) => `<span class="medal ct">${tx('委托完成', 'Contract')} · ${c.name}</span><b class="medal">+${c.cr} C</b>`).join('')
    + wkGot.map((c) => `<span class="medal wk">${tx('本周作战', 'Weekly op')} · ${c.name}</span><b class="medal">+${c.cr} C</b>`).join('');
  if (got.length || ctGot.length || wkGot.length) setTimeout(() => sfx('medal'), 400);
  xpResultUi(xpL);
  setState('result');
  lbAfterRun({ win, mk: cfg.mission, diff: cfg.diff, time: tm, kills: s.kills, shots: s.shots, hits: s.hits, dmgDealt: s.dmgDealt, dmgTaken: s.dmgTaken,   // online leaderboard (opt-in prototype)
    hpK: p.hp / p.maxHp, rank, mods: Object.keys(MODS).filter(modOn), endless: !!run.endless, frame: myFrame(), R: cfg.R, L: cfg.L, S: cfg.S });
  storyAfterWin(win);
}

function manualReload() {
  for (const k of ['R', 'L']) { const w = G.pw[k]; if (w.d.mag && w.ammo < w.d.mag && w.reloadT <= 0) { w.reloadT = w.d.reload; sfx('reload'); } }
}

// ------------------------------------------------------------------ states / overlays
const overlays = ['title', 'garage', 'pause', 'result', 'loading', 'medals', 'settings', 'help', 'draft', 'exped', 'photo', 'career', 'custom', 'contract', 'codex', 'story'];
let panelFrom = 'title';
function setState(s) {
  if (state === 'play' && s !== 'play') releaseTouch();
  // the hangar opens on a front three-quarter view: the title's slow orbit usually leaves the camera behind the mech
  // (kit front is -Z), where the twin-pod backpack reads as a second head, and the WeChat hangar has no drag-to-rotate
  if (s === 'garage' && state !== 'garage' && !gDrag) gYaw = Math.PI - 0.55;
  if (s !== 'codex' && G.cx) cxClear();
  if (s === 'codex' && state !== 'codex') G.cxFrom = state === 'career' ? 'career' : 'medals';
  state = s;
  for (const o of overlays) $(o).classList.toggle('hidden', o !== s);
  $('hud').classList.toggle('hidden', !(s === 'play' || s === 'pause' || (s === 'draft' && !xpMenu())));
  $('touch').classList.toggle('hidden', !(touch.active && s === 'play'));
  if (s !== 'play') { touch.b = {}; touch.mx = touch.my = 0; touch.stick = touch.look = null; for (const b of document.querySelectorAll('#tBtns button')) b.classList.remove('on'); }
  if (s !== 'play' && document.pointerLockElement) document.exitPointerLock();
  if (s !== 'play') { mouse.b0 = mouse.b2 = false; thrust(0); }
  if (s === 'garage' || s === 'title' || s === 'exped') { clearMinis(); G.wk = null; }   // no escort drone left hovering over the hangar
  if ((s === 'title' || s === 'garage' || s === 'exped') && (G.rangeBack || G.rangeMk)) rangeExit();   // any way out of the range gives your mission back
  if (s === 'garage') { buildGarage(); $('gRange').classList.toggle('hidden', !!G.xpStash); }
  if (s === 'title') { buildTitle(); xpTitleBtn(); ctBadge(); }
  if (s === 'exped') buildExp();
  if (s === 'pause') { const xl = !!(G.xp && G.xp.node); $('pRestart').classList.toggle('hidden', xl); $('pGarage').classList.toggle('hidden', xl); $('pAbandon').classList.toggle('hidden', !xl); }
  if (s === 'medals') buildMedals();
  if (s === 'career') buildCareer();
  if (s === 'contract') buildContracts();
  if (s === 'codex') buildCodex();
  if (s === 'custom') buildCustom();
  if (s === 'settings') buildSettings();
  if (s === 'help') buildHelp();
  if (s === 'pause') { const M = MISSIONS[cfg.mission]; $('pMis').textContent = M ? `${misName(cfg.mission)} · ${tx(DIFFS[cfg.diff].name, DIFF_EN[cfg.diff])}${wkOp() ? tx(' · 本周作战', ' · weekly op') : ''}` : ''; $('pBuild').innerHTML = G.rl ? buildChips(G.rl) : '';
    // what this mission asks, again, mid-fight: the title page's briefing plus the rules line (expedition / daily / custom have only the rules)
    { const pb = $('pBrief'), I = MINFO[cfg.mission], d = M ? misDesc(cfg.mission) : '', b = I && I.b ? tx(I.b, I.be) : ''; pb.textContent = b; if (d) { const f = document.createElement('small'); f.textContent = d; pb.appendChild(f); } } }
  applyLang();
  if (s === 'garage' || s === 'title' || s === 'codex') camera.setViewOffset(innerWidth, innerHeight, (s === 'garage' || s === 'codex') && innerWidth > 760 ? innerWidth * 0.2 : 0, 0, innerWidth, innerHeight);
  else camera.clearViewOffset();
}
// ------------------------------------------------------------------ story: chapter scenes, after-mission scenes, the ending, radio (story.js)
const IS_WX = typeof wx !== 'undefined';   // the WeChat build draws its own canvas UI and has no story overlay
storyInit({ $, en: EN, sfx });
const storyMode = () => cfg.story || 'all';
const scenesOn = () => !IS_WX && (storyMode() === 'all' || storyMode() === 'scene');
let stOrbit = false;   // scenes started from the menus keep the title camera turning; after a mission the battlefield stays frozen
function storyRun(ids, after) {
  if (!save.story) save.story = {};
  ids = ids.filter((id) => STORY_SCENES[id]);
  if (!ids.length) { after(); return false; }
  for (const id of ids) save.story[id] = 1;
  writeSave();
  stOrbit = state === 'title' || state === 'garage';
  if (stOrbit && !gDrag) gYaw = Math.PI - 0.55;
  initAudio(); setState('story'); storyPlay(storyLines(ids), after);
  return true;
}
// a chapter's opening plays the first time you sortie into it from the menus (WeChat, test hooks and expedition nodes call sortie() directly)
function storyBefore() {
  const c = chapOf(cfg.mission);
  if (!scenesOn() || !c || c.special || G.xpStash || (save.story && save.story[c.id])) return false;
  return storyRun([c.id], () => sortie());
}
// a few missions have a short scene after their first win; the last campaign fight plays the ending
function storyAfterWin(win) {
  const id = STORY_AFTER[cfg.mission];
  if (!win || !id || !scenesOn() || (G.xp && G.xp.node) || (save.story && save.story[id])) return;
  storyRun([id], () => setState('result'));
}
function commsStart() {
  const M = MISSIONS[cfg.mission] || {}, c = chapOf(cfg.mission), I = MINFO[cfg.mission];
  commsMission({ mk: cfg.mission, ch: c && !c.special ? CHAPTERS.indexOf(c) + 1 : 0, brief: I && I.b ? [I.b, I.be] : null,
    on: !IS_WX && (storyMode() === 'all' || storyMode() === 'radio') && !M.range && !(G.xp && G.xp.node) });
}
// replay: the chapter opening, then the after-mission scenes you have already seen, in chapter order
const storyReplay = (C) => [C.id, ...C.ms.map((k) => STORY_AFTER[k]).filter((id) => id && save.story && save.story[id])];
$('story').onclick = (e) => { if (e.target && e.target.id === 'stSkip') return; storyNext(); };
$('stSkip').onclick = (e) => { e.stopPropagation(); storySkip(); };
// menu sortie: refuses a locked mission (or a peeked-at locked card); the test hook and WeChat call sortie() directly
function uiSortie() { if (tPeek || !misOpen(cfg.mission)) { sfx('ui'); return; } if (cfg.mission === 'custom' && state !== 'result') { initAudio(); sfx('ui'); G.custFrom = state; setState('custom'); return; } if (storyBefore()) return; sortie(); }
function sortie() {
  initAudio(); if (cfg.mission === 'custom') MISSIONS.custom = customMission(); saveCfg();
  newGame();
  setState('play'); cineStart('intro'); commsStart();
  { const c = chapOf(cfg.mission); atmo.setLook((cfg.look ?? 0) ? (c && !c.special ? CHAPTERS.indexOf(c) + 1 : 0) : -1); atmo.resetMotion(); }   // optional chapter film look
  if (touch.active) { freeMouse = true; showHint(T_('左侧拖动移动 · 右侧拖动转视角 · 准星靠近敌人会自动锁定'), 4); }
  else if (!pad.active) requestLock(); else { freeMouse = true; showHint(T_('手柄：左摇杆移动 · 右摇杆视角 · RT/LT 双臂 · RB 肩部 · A 跳跃 · B 推进 · X 装填'), 4); }
}
function resume() { setState('play'); if (!freeMouse && !touch.active) requestLock(); }
$('btnSortie').onclick = uiSortie;
$('btnGarage').onclick = () => { initAudio(); sfx('ui'); setState('garage'); };
$('btnMedals').onclick = () => { initAudio(); sfx('ui'); setState('medals'); };
$('mCareer').onclick = () => { sfx('ui'); setState('career'); };
$('cBack').onclick = () => { sfx('ui'); setState('medals'); };
$('mCodex').onclick = () => { sfx('ui'); setState('codex'); };
$('cCodex').onclick = () => { sfx('ui'); setState('codex'); };
$('cxBack').onclick = cxBack; $('cxPrev').onclick = () => cxStep(-1); $('cxNext').onclick = () => cxStep(1);
addEventListener('keydown', (e) => { if (state !== 'codex') return; if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { cxStep(-1); e.preventDefault(); } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { cxStep(1); e.preventDefault(); } else if (e.code === 'Escape' || e.code === 'Backspace') cxBack(); });
$('btnCt').onclick = () => { initAudio(); sfx('ui'); setState('contract'); };
$('ctBack').onclick = () => { sfx('ui'); setState('title'); };
$('cuGo').onclick = () => { sfx('ui'); sortie(); };
$('cuBack').onclick = custBack;
$('cuRand').onclick = () => {
  const c = custCfg(), r = (a) => a[Math.floor(Math.random() * a.length)];
  c.env = r(CUST.envs)[0]; c.theme = r(Object.keys(CUST.themes)); c.waves = r(CUST.waves); c.dens = r(Object.keys(CUST.dens)); c.boss = r(Object.keys(CUST.bosses)); c.seed = 100 + Math.floor(Math.random() * 800);
  sfx('ui'); saveCfg(); buildCustom();
};
$('btnExp').onclick = () => { initAudio(); sfx('ui'); setState('exped'); };
$('pAbandon').onclick = () => { if (G.xp && G.xp.node && !run.over) { sfx('ui'); run.retreat = true; finish(false); } };
$('rExp').onclick = () => { sfx('ui'); xpToMap(); };
$('xGo').onclick = () => xpGo();
$('xQuit').onclick = () => xpQuit();
$('xWeek').onclick = () => xpWeekStart();
$('xBack').onclick = () => { sfx('ui'); setState('title'); };
$('mBack').onclick = () => { sfx('ui'); setState('title'); };
$('gGo').onclick = uiSortie;
$('gBack').onclick = () => { sfx('ui'); saveCfg(); setState('title'); };
$('gRange').onclick = rangeEnter;
$('pResume').onclick = resume;
$('pPhoto').onclick = photoEnter;
$('phSave').onclick = photoSave;
$('phBack').onclick = photoExit;
$('phHide').onclick = () => { PH.hide = !PH.hide; $('phHide').classList.toggle('on', PH.hide); sfx('ui'); };
$('phFov').oninput = () => { PH.fov = +$('phFov').value; };
$('phDof').oninput = () => { PH.dof = +$('phDof').value / 100; };
$('phPrev').onclick = () => $('phPrev').classList.add('hidden');
$('pRestart').onclick = sortie;
$('pGarage').onclick = () => { rangeExit(); clearWorld(); makePlayer(); setState('garage'); };
// an expedition node's result hides these two, but a script can still click them (the Android shell's back button clicks
// #rGarage): either one would replay the node or open the hangar with the run's borrowed loadout, so both go back to the map
const xpResult = () => !!G.xp && !$('rExp').classList.contains('hidden');
$('rAgain').onclick = () => { if (xpResult()) { sfx('ui'); xpToMap(); return; } uiSortie(); };
$('rGarage').onclick = () => { if (xpResult()) { sfx('ui'); xpToMap(); return; } clearWorld(); makePlayer(); setState('garage'); };
$('pSettings').onclick = () => openPanel('settings');
$('btnSettings').onclick = () => openPanel('settings');
$('btnHelp').onclick = () => openPanel('help');
$('sBack').onclick = () => closePanel();
$('hBack').onclick = () => closePanel();
function openPanel(s) { initAudio(); sfx('ui'); if (state !== 'settings' && state !== 'help') panelFrom = state; setState(s); }
function closePanel() { kbWait = null; sfx('ui'); setState(panelFrom === 'pause' ? 'pause' : panelFrom === 'garage' ? 'garage' : 'title'); }
$('sens').value = cfg.sens; $('vol').value = cfg.vol; $('invY').checked = cfg.invY;
$('shake').value = cfg.shake ?? 1; $('shake').oninput = (e) => { cfg.shake = +e.target.value; saveCfg(); };
$('cvd').checked = !!cfg.cvd; $('cvd').onchange = (e) => { cfg.cvd = e.target.checked; saveCfg(); applyCvd(); };
$('unlockAll').checked = !!cfg.unlockAll; $('unlockAll').onchange = (e) => { cfg.unlockAll = e.target.checked; saveCfg(); };
$('storySel').onchange = (e) => { cfg.story = e.target.value; saveCfg(); if (cfg.story === 'off' || cfg.story === 'scene') commsReset(); };
$('langSel').value = cfg.lang; $('langSel').onchange = (e) => {   // every text table is translated at load, so switching reloads the page
  cfg.lang = e.target.value === 'en' ? 'en' : 'zh'; saveCfg();
  try { const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.toString()); } catch (err) { location.reload(); }
};
$('sKeyReset').onclick = () => { sfx('ui'); cfg.keys = {}; saveCfg(); buildKeyBinds(); };
function buildKeyBinds() {
  const el = $('sKeys'); el.innerHTML = '';
  for (const a of Object.keys(KB_DEF)) {
    const t = document.createElement('span'); t.textContent = tx(KB_NAME[a][0], KB_NAME[a][1]); el.appendChild(t);
    const b = document.createElement('button'); b.type = 'button'; b.className = kbWait === a ? 'wait' : '';
    b.textContent = kbWait === a ? tx('按新键…', 'PRESS…') : kl(a);
    b.onclick = (e) => { e.stopPropagation(); sfx('ui'); kbWait = kbWait === a ? null : a; buildKeyBinds(); };
    el.appendChild(b);
  }
}
function buildSettings() {
  $('storySel').value = storyMode(); $('langSel').value = cfg.lang; $('shake').value = cfg.shake ?? 1; $('cvd').checked = !!cfg.cvd; $('unlockAll').checked = !!cfg.unlockAll;
  buildKeyBinds(); lbSettings(); applyLang();
}
function buildHelp() {
  const rows = [
    [`${kl('fwd')} ${kl('left')} ${kl('back')} ${kl('right')}`, T_('移动 · 鼠标转向瞄准'), 'Move · mouse to turn and aim'],
    [kl('boost'), T_('按下 = 瞬间推进（急闪），按住 = 地面高速滑行'), 'Tap = dash, hold = high-speed ground boost'],
    [kl('jump'), T_('跳跃，空中按住 = 喷射悬浮上升'), 'Jump; hold in the air to hover and climb'],
    [tx('左键 / 右键', 'LMB / RMB'), T_('右臂 / 左臂武器'), 'Right arm / left arm weapon'],
    [kl('sh'), T_('肩部武器（飞弹会锁定准星附近多个目标）'), 'Shoulder weapon (missiles lock several targets near the reticle)'],
    [tx('光束剑', 'BEAM SWORD'), T_('锁定敌人时按下 = 冲刺斩击，能斩开护盾坦克的护盾'), 'With a lock, lunge and slash; cuts through Bulwark shields'],
    [kl('od'), T_('超载：伤害积攒，满后发动 10 秒（伤害 ×1.4 · 受伤 −35% · 能量无限）'), 'Overdrive: charges as you deal damage; 10 s of x1.4 damage, -35% damage taken, unlimited energy'],
    [`${kl('reload')} · ESC`, T_('手动换弹 · 暂停'), 'Reload · pause'],
    [kl('pol'), T_('切换极性（极性任务）'), 'Switch polarity (Polarity mission)'],
    [tx('更多', 'MORE'), '暂停 → 拍照：冻结战斗自由取景，P / 回车保存高清截图 · 机库 → 试射场（手柄 X）：用当前配装打靶测每秒伤害 · 勋章 → 生涯数据 · 特别行动 → 自定义战斗：自己挑光照、敌军、波数和头目', 'Pause -> Photo: freeze the fight and frame a shot, P / Enter saves a high-res screenshot · Hangar -> Firing Range (pad X): check the DPS of your loadout on target dummies · Medals -> Career stats · Special Ops -> Custom Battle: pick the lighting, enemies, waves and boss'],
    [tx('手柄', 'GAMEPAD'), T_('左摇杆移动 · 右摇杆视角 · RT/LT 双臂 · RB 肩部 · A 跳跃 · B 推进 · X 装填 · Y 超载 · Start 暂停（标题页按 A 出击，Y 进机库，LB 每日委托）'), 'Left stick move · right stick look · RT/LT arms · RB shoulder · A jump · B boost · X reload · Y overdrive · Start pause (title: A sortie, Y hangar, LB contracts)'],
    [tx('触屏', 'TOUCH'), T_('左侧拖动移动 · 右侧拖动转视角 · 右下按钮射击 / 跳跃 / 推进 · 准星靠近敌人会自动吸附'), 'Drag left side to move · drag right side to look · buttons bottom right fire / jump / boost · the reticle snaps to nearby enemies'],
  ];
  $('hKeys').innerHTML = rows.map(([k, z, e]) => `<b>${k}</b><span>${tx(z, e)}</span>`).join('');
}
// ---- language: static text carries data-en; the Chinese original is kept in data-zh
function applyLang() {
  const en = EN();
  try { document.documentElement.lang = en ? 'en' : 'zh-CN'; } catch (e) { /* no DOM */ }
  // one pass per element: the language is fixed for the page's life (switching reloads), and some of these
  // elements (boss name, core name, result subtitle) are rewritten by the game afterwards, so never touch them twice
  if (!en) return;
  for (const n of document.querySelectorAll('[data-en]')) { if (n.dataset.lk) continue; n.dataset.lk = '1'; n.innerHTML = n.dataset.en; }
  for (const n of document.querySelectorAll('[data-en-ph]')) { if (n.dataset.lk) continue; n.dataset.lk = '1'; n.placeholder = n.dataset.enPh; }
}
// ---- colour-blind friendly palette: html.cvd swaps the CSS --red / --green, the radar remaps hues as it draws
const CVD_C = new Map();
function cvdCol(v) {
  if (typeof v !== 'string') return v;
  let r = CVD_C.get(v); if (r) return r;
  r = v;
  let m = /^#([0-9a-f]{6})$/i.exec(v), c = null, a = 1;
  if (m) c = [0, 2, 4].map((i) => parseInt(m[1].substr(i, 2), 16));
  else if ((m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(v))) { c = [+m[1], +m[2], +m[3]]; a = m[4] == null ? 1 : +m[4]; }
  if (c) {
    const [R, Gg, B] = c.map((x) => x / 255), mx = Math.max(R, Gg, B), mn = Math.min(R, Gg, B), l = (mx + mn) / 2, d = mx - mn;
    const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = d === 0 ? 0 : mx === R ? 60 * (((Gg - B) / d) % 6) : mx === Gg ? 60 * ((B - R) / d + 2) : 60 * ((R - Gg) / d + 4); if (h < 0) h += 360;
    let nh = null;
    if (sat > 0.35 && h >= 75 && h <= 170) nh = 203;   // greens (friends, pickups, repairs) -> sky blue
    else if (sat > 0.35 && (h >= 345 || h <= 14)) nh = 24;   // reds (enemies, danger) -> vermillion
    if (nh != null) {
      const C2 = (1 - Math.abs(2 * l - 1)) * sat, X = C2 * (1 - Math.abs((nh / 60) % 2 - 1)), m0 = l - C2 / 2;
      const [r1, g1, b1] = nh < 60 ? [C2, X, 0] : nh < 120 ? [X, C2, 0] : nh < 180 ? [0, C2, X] : nh < 240 ? [0, X, C2] : [X, 0, C2];
      r = `rgba(${Math.round((r1 + m0) * 255)}, ${Math.round((g1 + m0) * 255)}, ${Math.round((b1 + m0) * 255)}, ${a})`;
    }
  }
  if (CVD_C.size < 500) CVD_C.set(v, r);
  return r;
}
function applyCvd() { try { document.documentElement.classList.toggle('cvd', !!cfg.cvd); } catch (e) { /* no DOM */ } }
// ---- save backup: a self-checking text code (also offered as a file)
const SAVE_TAG = 'IVSAVE1';
const hash32 = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
function exportCode() {
  const { mission, ...c } = cfg;   // the selected mission is per-device convenience, everything else travels
  const b = btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, at: new Date().toISOString(), save, cfg: c }))));
  return `${SAVE_TAG}.${b}.${hash32(b)}`;
}
function parseCode(str) {
  const t = String(str || '').replace(/\s+/g, '');
  const m = /^IVSAVE1\.([A-Za-z0-9+/=]+)\.([0-9a-f]{8})$/.exec(t);
  if (!m) throw new Error(tx('不是有效的存档码', 'Not a valid save code'));
  if (hash32(m[1]) !== m[2]) throw new Error(tx('存档码不完整或被改动过（校验失败）', 'The code is incomplete or was changed (checksum failed)'));
  const o = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
  if (!o || typeof o.save !== 'object' || typeof o.save.cr !== 'number' || typeof o.save.best !== 'object') throw new Error(tx('存档内容不完整', 'The save data is incomplete'));
  return o;
}
const saveSummary = (sv) => tx(`资金 ${sv.cr} C · 勋章 ${Object.keys(sv.medals || {}).length} 枚 · 战绩 ${Object.keys(sv.best || {}).length} 条`, `${sv.cr} C · ${Object.keys(sv.medals || {}).length} medals · ${Object.keys(sv.best || {}).length} records`);
const sMsg = (t, ok) => { const m = $('sMsg'); m.textContent = t; m.className = ok ? 'ok' : ok === false ? 'err' : ''; };
let pendingSave = null;
$('sExport').onclick = async () => {
  sfx('ui'); const code = exportCode(), ta = $('sCode'); ta.value = code;
  let ok = false;
  try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { /* no clipboard permission */ }
  if (!ok) { try { ta.focus(); ta.select(); ok = document.execCommand('copy'); } catch (e) { /* ignore */ } }
  sMsg(ok ? tx(`已复制存档码（${saveSummary(save)}）。粘贴到别的设备的这个框里即可读取。`, `Save code copied (${saveSummary(save)}). Paste it into this box on the other device.`) : tx('存档码已放进下面的框里，请手动全选复制。', 'The save code is in the box below; select it and copy it.'), true);
};
$('sDownload').onclick = () => {
  sfx('ui');
  try {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([exportCode()], { type: 'text/plain' }));
    a.href = u; a.download = `iron-vanguard-save-${new Date().toISOString().slice(0, 10)}.txt`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    sMsg(tx('存档文件已下载。', 'Save file downloaded.'), true);
  } catch (e) { sMsg(tx('这个环境不能下载文件，请改用「复制存档码」。', 'Downloads are not available here; use Copy save code instead.'), false); }
};
$('sImport').onclick = () => { sfx('ui'); $('sFile').click(); };
$('sFile').onchange = (e) => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => { $('sCode').value = String(r.result || '').trim(); pendingSave = null; $('sApply').click(); }; r.readAsText(f); e.target.value = '';
};
$('sCode').oninput = () => { pendingSave = null; $('sApply').textContent = tx('读取这段存档码', 'Load this code'); };
$('sApply').onclick = () => {
  sfx('ui');
  if (pendingSave) {   // second press: overwrite and reload so every system starts from the imported data
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(pendingSave.save)); localStorage.setItem(CFG_KEY, JSON.stringify({ ...pendingSave.cfg, mission: cfg.mission })); } catch (e) { sMsg(tx('写入失败：浏览器不允许保存数据', 'Could not write: this browser blocks storage'), false); return; }
    sMsg(tx('存档已读取，正在重新载入…', 'Save loaded, reloading…'), true); setTimeout(() => location.reload(), 400); return;
  }
  try {
    const o = parseCode($('sCode').value);
    pendingSave = o; $('sApply').textContent = tx('确认覆盖当前进度', 'Confirm: overwrite progress');
    sMsg(tx(`存档码有效（${saveSummary(o.save)}，导出于 ${String(o.at || '').slice(0, 10)}）。再点一次将覆盖当前进度（${saveSummary(save)}）。`, `Valid code (${saveSummary(o.save)}, exported ${String(o.at || '').slice(0, 10)}). Press again to overwrite your current progress (${saveSummary(save)}).`));
  } catch (e) { pendingSave = null; sMsg(String(e.message || e), false); }
};
$('sens').oninput = (e) => { cfg.sens = +e.target.value; saveCfg(); };
$('vol').oninput = (e) => { cfg.vol = +e.target.value; setVolume(cfg.vol); saveCfg(); };
$('mus').value = cfg.mus; $('mus').oninput = (e) => { cfg.mus = +e.target.value; setMusicVolume(cfg.mus); saveCfg(); };
$('mblurSel').value = String(cfg.mblur ?? 1); $('mblurSel').onchange = (e) => { cfg.mblur = +e.target.value; atmo.mbOn = [0, 0.45, 0.9][cfg.mblur] ?? 0; saveCfg(); };
$('lookSel').value = String(cfg.look ?? 0); $('lookSel').onchange = (e) => { cfg.look = +e.target.value; saveCfg(); };
$('impactSel').value = String(cfg.impact ?? 2); $('impactSel').onchange = (e) => { cfg.impact = +e.target.value; impact.mode = cfg.impact; saveCfg(); };
$('invY').onchange = (e) => { cfg.invY = e.target.checked; saveCfg(); };
setVolume(cfg.vol); setMusicVolume(cfg.mus); applyCvd();

// ------------------------------------------------------------------ title: mission select
function bestLine(mk) {
  const parts = [];
  for (const dk of Object.keys(DIFFS)) {
    const v = save.best[(MISSIONS[mk].bestKey || mk) + '.' + dk]; if (!v) continue;
    parts.push(`${tx(DIFFS[dk].name, DIFF_EN[dk])} ${MISSIONS[mk].endless ? v + tx(' 波', ' waves') : `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`}`);
  }
  return parts.join(' · ');
}
const DIFF_EN = { easy: 'Rookie', normal: 'Regular', hard: 'Ace' };
const titleCase = (t) => String(t || '').toLowerCase().replace(/(^|[\s\-/])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const misName = (k) => { const M = MISSIONS[k]; return !M ? k : EN() ? titleCase(M.en) : M.name; };
const tagsOf = (k) => { const I = MINFO[k]; return I ? [I.t, I.t2].filter(Boolean) : ['hunt']; };
const tagName = (t) => (TAGS[t] ? tx(TAGS[t][0], TAGS[t][1]) : t);
const inChap = (k) => CHAPTERS.some((c) => c.ms.includes(k));
const groupMs = (c) => (c.special ? c.ms.concat(Object.keys(MISSIONS).filter((k) => !inChap(k) && !MISSIONS[k].range)) : c.ms).filter((k) => MISSIONS[k]);
const chapOf = (k) => CHAPTERS.find((c) => c.ms.includes(k)) || CHAPTERS.find((c) => c.special);
const wonM = (k) => { const M = MISSIONS[k]; return !!M && Object.keys(DIFFS).some((d) => save.best[(M.bestKey || k) + '.' + d]); };
const campWins = () => CHAPTERS.reduce((a, c) => a + (c.special ? 0 : c.ms.filter(wonM).length), 0);
const campTotal = () => CHAPTERS.reduce((a, c) => a + (c.special ? 0 : c.ms.filter((k) => MISSIONS[k]).length), 0);
const chapOpen = (c) => !!cfg.unlockAll || campWins() >= c.need;
const misNeed = (k) => Math.max(chapOf(k).need, MNEED[k] || 0);
const misOpen = (k) => !!cfg.unlockAll || !MISSIONS[k] || campWins() >= misNeed(k);
const nextMis = () => { for (const c of CHAPTERS) if (!c.special && chapOpen(c)) for (const k of c.ms) if (MISSIONS[k] && !wonM(k)) return k; return null; };
function misDesc(k) {
  const M = MISSIONS[k]; if (!M) return '';
  if (!EN()) return M.desc;
  if (k === 'daily') return M.desc;   // already built through T_ (date, lighting, modifier names, boss); MODS has no .en since the i18n pass, which showed raw keys
  return (MINFO[k] && MINFO[k].de) || M.desc;
}
const lockLine = (k) => { const n = misNeed(k) - campWins(); return tx(`🔒 再赢 ${n} 场战役任务解锁（当前 ${campWins()} 胜）`, `🔒 Win ${n} more campaign missions to unlock (${campWins()} won)`); };
let titleScrolled = false, tChap = null, tFilt = 'all', tPeek = null;
function buildTitle() {
  if (!misOpen(cfg.mission)) cfg.mission = nextMis() || 'drill';
  if (!tChap || !CHAPTERS.some((c) => c.id === tChap)) tChap = chapOf(cfg.mission).id;
  const wins = campWins(), nx = nextMis();
  // chapter tabs
  const ch = $('tChap'); ch.innerHTML = '';
  for (const c of CHAPTERS) {
    const ms = groupMs(c), n = ms.filter(wonM).length, open = chapOpen(c);
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'chap' + (c.id === tChap && tFilt === 'all' ? ' on' : '') + (open ? '' : ' locked') + (open && !c.special && n === ms.length ? ' done' : '');
    const st = !open ? tx(`🔒 再胜 ${c.need - wins} 场`, `🔒 ${c.need - wins} more wins`) : c.special ? tx(`${ms.length} 项行动`, `${ms.length} ops`) : `${n} / ${ms.length}${n === ms.length ? ' ★' : ''}`;
    b.innerHTML = `<b>${tx(c.name, c.en)}</b><small>${st}</small>`;
    b.title = tx(c.intro, c.introEn);
    b.onclick = () => { initAudio(); sfx('ui'); tChap = c.id; tFilt = 'all'; tPeek = null; buildTitle(); $('tMission').scrollTop = 0; };
    ch.appendChild(b);
  }
  // play-style filter
  const fl = $('tFilt'); fl.innerHTML = `<span class="lbl">${tx('玩法', 'TYPE')}</span>`;
  for (const t of ['all', ...Object.keys(TAGS)]) {
    const n = t === 'all' ? 0 : Object.keys(MISSIONS).filter((k) => tagsOf(k).includes(t)).length;
    if (t !== 'all' && !n) continue;
    const b = document.createElement('button'); b.type = 'button'; b.className = tFilt === t ? 'on' : '';
    b.innerHTML = t === 'all' ? tx('按章节', 'By chapter') : `${tagName(t)}<small>${n}</small>`;
    b.onclick = () => { initAudio(); sfx('ui'); tFilt = t; tPeek = null; buildTitle(); $('tMission').scrollTop = 0; };
    fl.appendChild(b);
  }
  const C = CHAPTERS.find((c) => c.id === tChap);
  $('tIntro').textContent = tFilt === 'all' ? tx(C.intro, C.introEn) : tx(`所有章节里的「${TAGS[tFilt][0]}」类任务`, `${TAGS[tFilt][1]} missions from every chapter`);
  if (tFilt === 'all' && !C.special && chapOpen(C) && STORY_SCENES[C.id] && !IS_WX) {   // replay this chapter's story
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tStory'; b.textContent = tx('▶ 剧情', '▶ STORY');
    b.onclick = (e) => { e.stopPropagation(); initAudio(); sfx('ui'); storyRun(storyReplay(C), () => setState('title')); };
    $('tIntro').prepend(b);
  }
  // mission cards
  const el = $('tMission'), sc = el.scrollTop; el.innerHTML = '';
  const list = tFilt === 'all' ? groupMs(C) : CHAPTERS.flatMap(groupMs).filter((k) => tagsOf(k).includes(tFilt));
  const sel = tPeek || cfg.mission;
  for (const k of list) {
    const M = MISSIONS[k], open = misOpen(k), dn = wonM(k);
    const d = document.createElement('button'); d.type = 'button'; d.className = 'mis' + (sel === k ? ' on' : '') + (open ? '' : ' locked');
    const pips = M.endless ? '' : Object.keys(DIFFS).map((dk) => (save.best[(M.bestKey || k) + '.' + dk] ? '●' : '○')).join('');
    d.innerHTML = `${k === nx ? `<span class="rec">${tx('推荐', 'NEXT')}</span>` : ''}<b>${misName(k)}</b>${dn ? '<em class="done">✓</em>' : ''}${EN() ? '' : `<span class="en">${M.en}</span>`}<span class="mt"><span>${tagName(tagsOf(k)[0])}</span><span class="dp" title="${tx('新兵 / 正规 / 王牌', 'Rookie / Regular / Ace')}">${pips}</span></span>${lbBadge(k)}`;
    d.title = misDesc(k);
    d.onclick = () => {
      initAudio(); sfx('ui');
      if (!open) { tPeek = k; buildTitle(); return; }
      tPeek = null; cfg.mission = k; saveCfg(); ensureArena(); buildTitle();
    };
    el.appendChild(d);
  }
  const c0 = el.firstElementChild, rh = c0 ? c0.offsetHeight : 0;
  if (rh) { el.style.maxHeight = (rh * 3 + 5 * 2 + 7 + 2) + 'px'; el.scrollTop = sc; if (!titleScrolled) { titleScrolled = true; const on = el.querySelector('.mis.on'); if (on && on.offsetTop + rh > el.clientHeight + el.scrollTop) el.scrollTop = on.offsetTop - 7; } }
  $('tMisN').textContent = tx(`战役 ${wins} / ${campTotal()} 胜 · 共 ${Object.keys(MISSIONS).length - 1} 个任务`, `${wins} / ${campTotal()} campaign wins · ${Object.keys(MISSIONS).length - 1} missions`);
  // briefing
  const I = MINFO[sel] || {}, SM = MISSIONS[sel];
  $('tBrief').innerHTML = `<div class="bn">${misName(sel)}${EN() ? '' : `<span class="en">${SM.en}</span>`}${tagsOf(sel).map((t) => `<span class="tg">${tagName(t)}</span>`).join('')}</div>`
    + (I.b ? `<div class="bt">${tx(I.b, I.be)}</div>` : '') + (tPeek ? `<div class="lk">${lockLine(sel)}</div>` : '');
  if (!tPeek) lbTitle(sel);
  const bs = bestLine(sel); $('tMisDesc').innerHTML = misDesc(sel) + (bs ? ` <span class="best">· ${tx('最佳', 'Best')} ${bs}</span>` : '');
  $('btnSortie').disabled = !!tPeek;
  const me = $('tMods'); me.innerHTML = `<span class="lbl">${tx('挑战', 'Modifiers')}</span>`;
  for (const [k, X] of Object.entries(MODS)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (modOn(k) ? ' on' : '') + (forcedMod(k) ? ' forced' : '');
    b.textContent = `${tx(X.name, X.en || X.name)} +${Math.round(X.cr * 100)}%`; b.title = tx(X.desc, X.descEn || X.desc) + tx(' · 报酬 +', ' · reward +') + Math.round(X.cr * 100) + '%' + (forcedMod(k) ? tx(' · 每日挑战强制', ' · forced by the daily challenge') : '');
    if (forcedMod(k)) b.disabled = true;
    b.onclick = () => { initAudio(); sfx('ui'); cfg.mods[k] = !modOn(k); saveCfg(); buildTitle(); };
    me.appendChild(b);
  }
  $('btnMedals').textContent = `${tx('勋章', 'MEDALS')} ${Object.keys(save.medals).length}/${MEDALS.length}`;
  $('bestTxt').textContent = tx(`资金 ${save.cr} C`, `Credits ${save.cr} C`) + (Object.values(save.up).some((v) => v) ? tx(' · 机库强化 ', ' · Upgrades ') + Object.entries(save.up).filter(([, v]) => v).map(([k, v]) => `${tx(UPGRADES[k].name, UPGRADES[k].en || UPGRADES[k].name)} ${v}`).join(' / ') : '');
}

// ------------------------------------------------------------------ medals: one-off achievements, each pays credits once
const STORY = ['drill', 'harbor', 'snow', 'defense', 'storm', 'convoy', 'ash', 'uplink', 'extract'];
const won = (k) => Object.keys(DIFFS).some((d) => save.best[k + '.' + d]);
const isMeleeKey = (k) => k === 'blade' || k === 'pile';
const MEDALS = [
  { id: 'first', name: T_('初次胜利'), desc: T_('赢得任意一场任务'), cr: 300, test: (r) => r.win },
  { id: 'allmis', name: T_('全域作战'), desc: T_('赢下第一章「初阵」全部 9 场任务'), cr: 3000, test: () => STORY.every(won), prog: () => [STORY.filter(won).length, STORY.length] },
  { id: 'ace', name: T_('王牌驾驶员'), desc: T_('以王牌难度赢得一场任务'), cr: 1500, test: (r) => r.win && cfg.diff === 'hard' },
  { id: 'srank', name: T_('完美作战'), desc: T_('获得 S 评级'), cr: 800, test: (r) => r.win && r.rank === 'S' },
  { id: 'iron', name: T_('铁壁'), desc: T_('赢得任务时装甲剩余 90% 以上'), cr: 800, test: (r) => r.win && r.hpK >= 0.9 },
  { id: 'glass', name: T_('玻璃大炮'), desc: T_('开启「玻璃机体」赢得一场任务'), cr: 1000, test: (r) => r.win && modOn('glass') },
  { id: 'triple', name: T_('三重挑战'), desc: T_('三个挑战词条全开并获胜'), cr: 2500, test: (r) => r.win && Object.keys(MODS).every(modOn) },
  { id: 'melee', name: T_('近身猎手'), desc: T_('双臂都装近战武器（光束剑 / 打桩机）并获胜'), cr: 1500, test: (r) => r.win && isMeleeKey(cfg.R) && isMeleeKey(cfg.L) },
  { id: 'solo', name: T_('孤胆守卫'), desc: T_('不带僚机赢得反应堆防卫或运输车护送'), cr: 1000, test: (r) => r.win && !wingOn() && (r.M.defense || r.M.convoy) },
  { id: 'od', name: T_('超载大师'), desc: T_('一局中发动 5 次超载'), cr: 600, test: () => ((G.od && G.od.uses) || 0) >= 5 },
  { id: 'daily', name: T_('每日一战'), desc: T_('完成一次每日挑战'), cr: 800, test: (r) => r.win && cfg.mission === 'daily' },
  { id: 'end10', name: T_('不灭防线'), desc: T_('无尽防线坚守 10 波'), cr: 1500, test: (r) => r.cleared >= 10 },
  { id: 'end20', name: T_('钢铁长城'), desc: T_('无尽防线坚守 20 波'), cr: 3000, test: (r) => r.cleared >= 20 },
  { id: 'giant', name: T_('屠巨者'), desc: T_('击毁巨像'), cr: 1000, tally: 'colossus', need: 1 },
  { id: 'boss10', name: T_('头目猎人'), desc: T_('累计击破 10 台头目（含巨像）'), cr: 1500, tally: 'boss', need: 10 },
  { id: 'bug', name: T_('灭虫'), desc: T_('累计击毁 100 只自爆蜘蛛'), cr: 800, tally: 'crawler', need: 100 },
  { id: 'k1000', name: T_('千机斩'), desc: T_('累计击毁 1000 台敌机'), cr: 2000, tally: 'all', need: 1000 },
  { id: 'gauntlet', name: T_('连战制霸'), desc: T_('赢下「头目连战」'), cr: 2500, test: (r) => r.win && cfg.mission === 'gauntlet' },
  { id: 'ecm', name: T_('电子战'), desc: T_('累计击落 10 台干扰机'), cr: 800, tally: 'jammer', need: 10 },
  { id: 'unhook', name: T_('断索'), desc: T_('累计击落 10 台钩锁机'), cr: 1000, tally: 'grappler', need: 10 },
  { id: 'eelslayer', name: T_('屠鳗'), desc: T_('累计击落 10 条雷鳗'), cr: 1000, tally: 'eel', need: 10 },
  { id: 'jetace', name: T_('制空'), desc: T_('累计击落 10 架攻击机'), cr: 1000, tally: 'jet', need: 10 },
  { id: 'sandking', name: T_('驯沙'), desc: T_('击败沙海巨虫'), cr: 1500, tally: 'leviathan', need: 1 },
  { id: 'mirrorbreak', name: T_('裂镜'), desc: T_('累计击毁 20 台棱镜'), cr: 1200, tally: 'prism', need: 20 },
  { id: 'unfence', name: T_('断网'), desc: T_('累计击毁 20 台栅栏机'), cr: 1200, tally: 'fencer', need: 20 },
  { id: 'duelist', name: T_('决斗者'), desc: T_('赢得「王牌 · 车轮战」且结束时装甲不低于一半'), cr: 1500, test: (r) => r.win && cfg.mission === 'duel' && G.player && G.player.hp >= G.player.maxHp * 0.5 },
  { id: 'capfull', name: T_('满载放电'), desc: T_('用 KC-1 动能电容放出一次至少 450 伤害的冲击波'), cr: 900, test: () => (G.kcapBest || 0) >= 450 },
  { id: 'skyguard', name: T_('天穹守望'), desc: T_('赢得「空护 · 飞艇护航」，飞艇装甲不低于 60% 且没有被爆破过'), cr: 1300, test: (r) => r.win && cfg.mission === 'skyship' && G.core && G.core.hp >= G.core.maxHp * 0.6 && !G.boardBreach },
  { id: 'gridkeeper', name: T_('万家灯火'), desc: T_('赢得「停电 · 黑夜」且熄灯者切断变电站不超过 1 次'), cr: 1300, test: (r) => r.win && cfg.mission === 'blackout' && G.blackout && G.blackout.cut <= 1 },
  { id: 'timber', name: T_('压顶'), desc: T_('赢得「爆破 · 倒塔」且倒下的高塔压毁至少 6 台敌机'), cr: 1300, test: (r) => r.win && cfg.mission === 'topple' && G.topple && G.topple.crushed >= 6 },
  { id: 'lensmaster', name: T_('光路工程师'), desc: T_('赢得「镜阵 · 折光」且光束烧毁至少 4 台敌机'), cr: 1300, test: (r) => r.win && cfg.mission === 'lens' && G.lens && G.lens.kills >= 4 },
  { id: 'groove', name: T_('律动大师'), desc: T_('赢得「霓虹 · 节拍舞池」且进入 FEVER 至少 3 次'), cr: 1300, test: (r) => r.win && cfg.mission === 'club' && G.club && G.club.fevers >= 3 },
  { id: 'rockfall', name: T_('落石如雨'), desc: T_('赢得「晶洞 · 共鸣」且坠落的晶簇砸中敌机至少 12 次'), cr: 1300, test: (r) => r.win && cfg.mission === 'cave' && G.cave && G.cave.eHits >= 12 },
  { id: 'stillwater', name: T_('静如止水'), desc: T_('赢得「凝滞 · 动则时行」且在时间流速低于 30% 时击毁至少 20 台敌机'), cr: 1300, test: (r) => r.win && cfg.mission === 'still' && G.still && G.still.slowKills >= 20 },
  { id: 'firechief', name: T_('消防队长'), desc: T_('赢得「火海 · 救火」且烧毁的建筑不超过 2 座'), cr: 1300, test: (r) => r.win && cfg.mission === 'inferno' && G.fire && G.fire.lost <= 2 },
  { id: 'hexfoot', name: T_('步步为营'), desc: T_('赢得「碎裂穹顶 · 坍塌」且坠落不超过 2 次'), cr: 1300, test: (r) => r.win && cfg.mission === 'collapse' && G.shat && G.shat.falls <= 2 },
  { id: 'ball', name: T_('零封'), desc: T_('赢得「球场 · 机甲足球」且一球未失'), cr: 1300, test: (r) => r.win && cfg.mission === 'ball' && G.ball && G.ball.score[1] === 0 },
  { id: 'wanted', name: T_('头号通缉'), desc: T_('赢得「通缉 · 悬赏」且通缉等级达到过五星'), cr: 1300, test: (r) => r.win && cfg.mission === 'wanted' && G.wanted && G.wanted.maxStars >= 5 },
  { id: 'hill', name: T_('山丘之王'), desc: T_('赢得「高地 · 王者之丘」且敌方得分不超过 40'), cr: 1300, test: (r) => r.win && cfg.mission === 'hill' && G.hill && G.hill.es <= 40 },
  { id: 'liberate', name: T_('解放者'), desc: T_('赢得「解放 · 战俘营」且被押走的友军不超过 1 名'), cr: 1300, test: (r) => r.win && cfg.mission === 'liberate' && G.jail && G.jail.lost <= 1 },
  { id: 'beh', name: T_('驯兽师'), desc: T_('赢得「荒原 · 巨龟」且在龟背上待满 60 秒'), cr: 1300, test: (r) => r.win && cfg.mission === 'beh' && G.beast && G.beast.rideT >= 60 },
  { id: 'tloop', name: T_('时之回响'), desc: T_('赢得「时环 · 循环」且回声造成至少 6000 伤害'), cr: 1300, test: (r) => r.win && cfg.mission === 'tloop' && G.tl && G.tl.gdmg >= 6000 },
  { id: 'heatwave', name: T_('冷静'), desc: T_('赢得「酷暑 · 过热」且过热不超过 2 次'), cr: 1300, test: (r) => r.win && cfg.mission === 'heatwave' && G.heat && G.heat.overs <= 2 },
  { id: 'hunted', name: T_('反猎者'), desc: T_('赢得「猎杀 · 追猎者」且被它的利爪抓中不超过 3 次'), cr: 1300, test: (r) => r.win && cfg.mission === 'hunted' && G.nem && G.nem.claws <= 3 },
  { id: 'aerie', name: T_('不坠之翼'), desc: T_('赢得「浮岛 · 空中要塞」且被拍击机拍下不超过 3 次'), cr: 1250, test: (r) => r.win && cfg.mission === 'aerie' && G.aer && G.aer.slams <= 3 },
  { id: 'horizon', name: T_('事件视界'), desc: T_('赢得「奇点 · 黑洞」且黑洞吞掉至少 6 台敌机'), cr: 1250, test: (r) => r.win && cfg.mission === 'singularity' && G.bh && G.bh.eaten >= 6 },
  { id: 'ctf', name: T_('夺旗大师'), desc: T_('赢得「夺旗 · 双基地」且敌方一次都没把你的旗带回去'), cr: 1250, test: (r) => r.win && cfg.mission === 'ctf' && G.ctf && G.ctf.lost === 0 },
  { id: 'polar', name: T_('阴阳'), desc: T_('赢得「极性 · 双色战场」且吸收至少 250 次敌方攻击'), cr: 1300, test: (r) => r.win && cfg.mission === 'polar' && G.polar && G.polar.abs >= 250 },
  { id: 'hotfuse', name: T_('传爆手'), desc: T_('赢得「引信 · 定时炸弹」且用炸弹炸毁至少 5 台敌机'), cr: 1300, test: (r) => r.win && cfg.mission === 'hotfuse' && G.hf && G.hf.kills >= 5 },
  { id: 'turf', name: T_('满城青'), desc: T_('赢得「涂装 · 领地争夺」且结束时青色覆盖 ≥ 50%'), cr: 1250, test: (r) => r.win && cfg.mission === 'turf' && G.turf && turfShare()[0] >= 0.5 },
  { id: 'glad', name: T_('人气王'), desc: T_('赢得「角斗场 · 人气」且观众一次都没有喝倒彩'), cr: 1200, test: (r) => r.win && cfg.mission === 'coliseum' && G.glad && !G.glad.booedEver },
  { id: 'meltdown', name: T_('冷停堆'), desc: T_('赢得「核电站 · 熔毁」且堆芯温度从未超过 60%'), cr: 1150, test: (r) => r.win && cfg.mission === 'meltdown' && G.atom && G.atom.peak < 60 },
  { id: 'creep', name: T_('焦土'), desc: T_('赢得「虫巢 · 菌毯」且菌毯从未碰到净化塔'), cr: 1150, test: (r) => r.win && cfg.mission === 'creep' && G.bio && !G.bio.coreSaid },
  { id: 'tsunami', name: T_('冲浪者'), desc: T_('赢得「海啸 · 巨浪」且被巨浪卷到不超过 1 次'), cr: 1150, test: (r) => r.win && cfg.mission === 'tsunami' && G.tsu && G.tsu.hitsP <= 1 },
  { id: 'factory', name: T_('流水线'), desc: T_('赢得「工厂 · 流水线」且让液压机砸中至少 3 台敌机'), cr: 1150, test: (r) => r.win && cfg.mission === 'factory' && (G.pressCrush || 0) >= 3 },
  { id: 'maze', name: T_('迷城'), desc: T_('赢得「迷城 · 升降壁垒」且让升起的墙掀飞至少 3 台敌机'), cr: 1100, test: (r) => r.win && cfg.mission === 'maze' && (G.mazeCrush || 0) >= 3 },
  { id: 'decap', name: T_('斩首'), desc: T_('赢得「斩首 · 指挥官」且目标没能登上运输机'), cr: 1100, test: (r) => r.win && cfg.mission === 'decap' && !G.vipBoarded },
  { id: 'sabot', name: T_('断电'), desc: T_('赢得「破袭 · 敌后爆破」且没有一枚炸药被拆除'), cr: 1100, test: (r) => r.win && cfg.mission === 'sabot' && !(G.sabDefused > 0) },
  { id: 'rescue', name: T_('方舟'), desc: T_('赢得「撤离 · 平民疏散」且平民伤亡不超过 3 人'), cr: 1100, test: (r) => r.win && cfg.mission === 'rescue' && G.evac && G.evac.lost <= 3 },
  { id: 'sky', name: T_('金穹'), desc: T_('赢得「防空 · 导弹拦截」且三座避难所全部保住'), cr: 1100, test: (r) => r.win && cfg.mission === 'sky' && G.sky && G.sky.shelters.every((q) => q.alive) },
  { id: 'pursuit', name: T_('截获'), desc: T_('赢得「追击 · 数据信使」且信使被击毁时上传不到 50%'), cr: 1100, test: (r) => r.win && cfg.mission === 'pursuit' && G.courierUp !== null && G.courierUp < 50 },
  { id: 'lance', name: T_('夺日'), desc: T_('赢得「轨道炮 · 灼光」且被光柱烧掉的装甲少于 300'), cr: 1100, test: (r) => r.win && cfg.mission === 'lance' && G.lance && G.lance.dmgP < 300 },
  { id: 'beacon', name: T_('极速'), desc: T_('赢得「信标冲刺」且剩余时间 30 秒以上'), cr: 1100, test: (r) => r.win && cfg.mission === 'beacon' && G.beacon && G.beacon.t >= 30 },
  { id: 'lane', name: T_('破城锤'), desc: T_('赢得「兵线推进」且基地装甲剩余 50% 以上'), cr: 1100, test: (r) => r.win && cfg.mission === 'lane' && G.core && G.core.hp > G.core.maxHp * 0.5 },
  { id: 'fortify', name: T_('筑垒大师'), desc: T_('累计建造或升级 12 座炮台'), cr: 1000, tally: 'build', need: 12 },
  { id: 'salvage', name: T_('拾荒王'), desc: T_('交付 40 个回收核心'), cr: 1100, tally: 'salvage', need: 40 },
  { id: 'defuse', name: T_('拆弹专家'), desc: T_('拆除 15 枚炸药'), cr: 1100, tally: 'defuse', need: 15 },
  { id: 'lamp', name: T_('守灯人'), desc: T_('点亮 20 盏雾灯'), cr: 1000, tally: 'lamp', need: 20 },
  { id: 'crate', name: T_('空投猎手'), desc: T_('抢到 25 个补给箱'), cr: 1100, tally: 'crate', need: 25 },
  { id: 'rift', name: T_('穿越者'), desc: T_('穿过传送门 30 次'), cr: 1000, tally: 'rift', need: 30 },
  { id: 'roadkill', name: T_('车祸现场'), desc: T_('让卡车撞毁 20 架敌机'), cr: 1300, tally: 'roadkill', need: 20 },
  { id: 'bolt', name: T_('引雷'), desc: T_('让闪电劈中 20 架敌机'), cr: 1300, tally: 'boltE', need: 20 },
  { id: 'unleap', name: T_('截跃'), desc: T_('在空中把跃击者打下来 15 次'), cr: 1200, tally: 'leapDown', need: 15 },
  { id: 'unram', name: T_('拆城'), desc: T_('累计击毁 12 台破城锤'), cr: 1300, tally: 'rammer', need: 12 },
  { id: 'undefl', name: T_('消磁'), desc: T_('累计击落 12 架偏导机'), cr: 1300, tally: 'deflector', need: 12 },
  { id: 'unmirage', name: T_('破妄'), desc: T_('累计击落 12 架幻象机'), cr: 1300, tally: 'mirage', need: 12 },
  { id: 'unblimp', name: T_('坠艇'), desc: T_('累计击落 10 艘飞艇'), cr: 1500, tally: 'blimp', need: 10 },
  { id: 'unfrost', name: T_('破冰'), desc: T_('累计击毁 15 台寒霜炮'), cr: 1200, tally: 'frost', need: 15 },
  { id: 'unwatch', name: T_('熄灯'), desc: T_('累计击毁 15 座瞭望塔'), cr: 1200, tally: 'watch', need: 15 },
  { id: 'unblink', name: T_('破影'), desc: T_('累计击毁 15 架闪影'), cr: 1200, tally: 'blinker', need: 15 },
  { id: 'unhive', name: T_('灭巢'), desc: T_('累计击毁 10 座蜂巢'), cr: 1200, tally: 'hive', need: 10 },
  { id: 'skipper', name: T_('截浪'), desc: T_('累计击沉 15 艘气垫炮艇'), cr: 1000, tally: 'skimmer', need: 15 },
  { id: 'shatter', name: T_('碎星'), desc: T_('累计击碎 40 个分裂球（大中小都算）'), cr: 1000, tally: 'splitter', need: 40 },
  { id: 'mirror', name: T_('破镜'), desc: T_('击败复制你武装的「镜像」'), cr: 1200, tally: 'echo', need: 1 },
  { id: 'derail', name: T_('脱轨'), desc: T_('击毁装甲列车'), cr: 1200, tally: 'train', need: 1 },
  { id: 'digger', name: T_('地心猎人'), desc: T_('累计击毁 10 只钻地虫'), cr: 1000, tally: 'burrower', need: 10 },
  { id: 'breaker', name: T_('破穹者'), desc: T_('累计摧毁 8 台穹盾发生器'), cr: 1000, tally: 'warden', need: 8 },
  { id: 'counter', name: T_('反炮兵'), desc: T_('累计摧毁 12 门自走炮'), cr: 1000, tally: 'howitzer', need: 12 },
  { id: 'intercept', name: T_('防空专家'), desc: T_('累计在投放前击落 10 架运输机'), cr: 1000, tally: 'dropFull', need: 10 },
  { id: 'codex', name: T_('博物学家'), desc: T_('击毁 50 种不同的敌机（敌机图鉴）'), cr: 2500, test: () => CODEX.filter((c) => (save.tally[c[0]] || 0) > 0).length >= 50, prog: () => [Math.min(50, CODEX.filter((c) => (save.tally[c[0]] || 0) > 0).length), 50] },
  { id: 'weekly', name: T_('周常老兵'), desc: T_('在同一周内赢下三场本周作战'), cr: 2000, test: () => !!(save.wk && save.wk.total) },
  { id: 'maxed', name: T_('满改机体'), desc: T_('四项机库强化全部升满'), cr: 1000, test: () => Object.values(save.up).every((v) => v >= 5), prog: () => [Object.values(save.up).reduce((a, v) => a + v, 0), 20] },
  // expedition: checkMedals runs before xpFinish, so "the run is won" is "this node is the last column and it was won"
  { id: 'xpdone', name: T_('远征归来'), desc: T_('完成一次远征（任意难度）'), cr: 3000, test: (r) => r.win && xpLastNode() },
  { id: 'xpace', name: T_('王牌远征'), desc: T_('以王牌难度完成一次远征'), cr: 6000, test: (r) => r.win && xpLastNode() && G.xp.diff === 'hard' },
  { id: 'xpclean', name: T_('一路凯歌'), desc: T_('完成一次远征且没有一站失败'), cr: 4000, test: (r) => r.win && xpLastNode() && !G.xp.fails },
  { id: 'xpmax', name: T_('巅峰远征'), desc: T_('以远征等级 Lv 5 完成一次远征'), cr: 6000, test: (r) => r.win && xpLastNode() && (G.xp.asc || 0) >= XASC_MAX },
  { id: 'xpweek', name: T_('每周领航'), desc: T_('完成一次本周航线远征'), cr: 2500, test: (r) => r.win && xpLastNode() && !!G.xp.week },
];
{ const ids = MEDALS.map((m) => m.id), dup = ids.filter((k, i) => ids.indexOf(k) !== i); if (dup.length) console.error('duplicate medal ids (they share one save slot):', dup.join(', ')); }
function xpLastNode() { const x = G.xp; return !!(x && x.node && x.node.c === x.cols.length - 1); }
function checkMedals(r) {
  const got = [];
  for (const m of MEDALS) {
    if (save.medals[m.id]) continue;
    const ok = m.tally ? (save.tally[m.tally] || 0) >= m.need : r ? !!m.test(r) : false;
    if (ok) { save.medals[m.id] = Date.now(); save.cr += m.cr; got.push(m); }
  }
  return got;
}
// ------------------------------------------------------------------ daily contracts (v79): three tasks per local day, paid in credits
// progress is counted per run in G.ctRun and booked in finish(), so a run you quit from the pause menu counts for nothing
const CT_BONUS = 1000;
const CT_KILL = [['drone', 18, 700], ['turret', 10, 600], ['walker', 8, 800], ['bulwark', 4, 800], ['gunship', 3, 900]];
const CT_TYPES = ['kill', 'kill', 'all', 'win', 'hard', 'rank', 'clean', 'tag', 'wpn', 'dmg', 'endless', 'boss'];
const ctDay = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
function ctHash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
function ctMake(ty, rnd) {
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  if (ty === 'kill') { const [k, n, cr] = pick(CT_KILL); return { ty, a: k, n, cr }; }
  if (ty === 'all') { const n = pick([60, 90, 120]); return { ty, n, cr: 500 + n * 5 }; }
  if (ty === 'win') return { ty, n: 2, cr: 800 };
  if (ty === 'hard') return { ty, n: 1, cr: 1200 };
  if (ty === 'rank') return { ty, n: 1, cr: 1000 };
  if (ty === 'clean') return { ty, n: 1, cr: 900 };
  if (ty === 'tag') {
    const tags = Object.keys(TAGS).filter((t) => t !== 'hunt' && Object.keys(MISSIONS).some((k) => !MISSIONS[k].range && !MISSIONS[k].custom && k !== 'daily' && misOpen(k) && tagsOf(k).includes(t)));
    return tags.length ? { ty, a: pick(tags), n: 1, cr: 900 } : null;
  }
  if (ty === 'wpn') { const ks = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === 'arm'); return { ty, a: pick(ks), n: 1, cr: 800 }; }
  if (ty === 'dmg') { const n = pick([20000, 30000, 40000]); return { ty, n, cr: 400 + n / 50 }; }
  if (ty === 'endless') return misOpen('endless') ? { ty, n: 6, cr: 1000 } : null;
  if (ty === 'boss') return { ty, n: 1, cr: 900 };
  return null;
}
function ctRoll(rnd, have) {   // one new contract whose type (and kill kind) is not already on the board
  for (let i = 0; i < 40; i++) {
    const c = ctMake(CT_TYPES[Math.floor(rnd() * CT_TYPES.length)], rnd);
    if (!c || have.some((h) => h.ty === c.ty)) continue;
    return { ...c, p: 0, done: 0 };
  }
  return { ty: 'all', n: 60, cr: 800, p: 0, done: 0 };
}
function ctToday() {   // the board for today, made on first look from a hash of the date (mission-type contracts only pick types you have unlocked)
  const d = ctDay();
  if (!save.ct || save.ct.d !== d || !Array.isArray(save.ct.L)) {
    const rnd = mulberry32(ctHash('iv-ct-' + d)), L = [];
    while (L.length < 3) L.push(ctRoll(rnd, L));
    save.ct = { d, L, rr: 0, bonus: 0, total: (save.ct && save.ct.total) || 0 };
    writeSave();
  }
  return save.ct;
}
function ctDesc(c) {
  const n = c.n.toLocaleString();
  switch (c.ty) {
    case 'kill': return tx(`击毁 ${n} 个${kindName(c.a)}`, `Destroy ${kindName(c.a)} × ${n}`);
    case 'all': return tx(`击毁 ${n} 个敌人`, `Destroy ${n} enemies`);
    case 'win': return tx(`赢下 ${n} 场任务`, `Win ${n} missions`);
    case 'hard': return tx('在王牌难度下赢下一场任务', 'Win a mission on Ace difficulty');
    case 'rank': return tx('以 S 评级完成一场任务', 'Finish a mission with an S rank');
    case 'clean': return tx('赢下一场任务且装甲剩余 60% 以上', 'Win a mission with at least 60% armour left');
    case 'tag': return tx(`赢下一场「${tagName(c.a)}」类任务`, `Win a ${tagName(c.a)} mission`);
    case 'wpn': return tx(`手臂装备 ${WEAPONS[c.a] ? WEAPONS[c.a].name : c.a} 赢下一场任务`, `Win a mission with the ${WEAPONS[c.a] ? WEAPONS[c.a].en || WEAPONS[c.a].name : c.a} on an arm`);
    case 'dmg': return tx(`累计造成 ${n} 伤害`, `Deal ${n} damage in total`);
    case 'endless': return tx(`在无尽防线中一局坚守 ${n} 波`, `Hold ${n} waves in one Endless Defense run`);
    case 'boss': return tx('击破一名头目', 'Destroy a boss');
  }
  return c.ty;
}
const ctBig = (e) => e.kind === 'boss' || e.isColossus || e.isLev || e.isTrain || e.isBeast;
function ctFinish(win, rank, hpK) {   // book this run's progress; returns the contracts finished by it
  const C = ctToday(), R = G.ctRun || { k: {}, all: 0, boss: 0 }, s = G.stats, got = [];
  G.ctRun = null;
  for (const c of C.L) {
    if (c.done) continue;
    switch (c.ty) {
      case 'kill': c.p += R.k[c.a] || 0; break;
      case 'all': c.p += R.all; break;
      case 'win': if (win) c.p++; break;
      case 'hard': if (win && cfg.diff === 'hard') c.p++; break;
      case 'rank': if (win && rank === 'S' && !run.endless) c.p++; break;
      case 'clean': if (win && hpK >= 0.6) c.p++; break;
      case 'tag': if (win && tagsOf(cfg.mission).includes(c.a)) c.p++; break;
      case 'wpn': if (win && (cfg.R === c.a || cfg.L === c.a)) c.p++; break;
      case 'dmg': c.p += Math.round(s.dmgDealt || 0); break;
      case 'endless': if (run.endless) c.p = Math.max(c.p, Math.max(0, run.wave)); break;
      case 'boss': c.p += R.boss; break;
    }
    c.p = Math.min(c.n, c.p);
    if (c.p >= c.n) { c.done = 1; save.cr += c.cr; save.earned = (save.earned || 0) + c.cr; C.total = (C.total || 0) + 1; got.push({ name: ctDesc(c), cr: c.cr }); }
  }
  if (!C.bonus && C.L.every((c) => c.done)) { C.bonus = 1; save.cr += CT_BONUS; save.earned = (save.earned || 0) + CT_BONUS; got.push({ name: tx('今日委托全部完成', 'All of today’s contracts'), cr: CT_BONUS }); }
  return got;
}
function ctReroll(i) {
  const C = ctToday(), c = C.L[i];
  if (!c || c.done || C.rr) return;
  const rnd = mulberry32(ctHash('iv-ct-rr-' + C.d + '-' + i));
  C.L[i] = ctRoll(rnd, C.L.filter((x, j) => j !== i).concat([c]));
  C.rr = 1; writeSave();
}
function ctBadge() {
  const C = ctToday(), n = C.L.filter((c) => c.done).length;
  $('btnCt').textContent = tx(`每日委托 ${n}/3`, `CONTRACTS ${n}/3`);
  $('btnCt').classList.toggle('ctnew', n < 3);
}
// ------------------------------------------------------------------ weekly ops (v82): three of your open missions per ISO week, each with forced modifiers
const WK_CR = 1500, WK_BONUS = 2500, WK_SKIP = new Set(['gorge', 'antares', 'range', 'custom', 'daily', 'endless', 'wx_intro']);
function wkMake(id) {
  const rnd = mulberry32(xWeekSeed('ops-' + id));
  const pool = Object.keys(MISSIONS).filter((k) => !WK_SKIP.has(k) && !MISSIONS[k].range && !MISSIONS[k].custom && (G.wkOpen || misOpen)(k));   // G.wkOpen: a host with its own unlock order (WeChat)
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const mk = Object.keys(MODS), L = [];
  pool.slice(0, 3).forEach((k, i) => {
    const a = mk[Math.floor(rnd() * mk.length)], mods = [a];
    if (i === 2) mods.push(mk.filter((x) => x !== a)[Math.floor(rnd() * (mk.length - 1))]);
    L.push({ k, mods, done: false });
  });
  return { id, L, bonus: false };
}
function wkNow() {
  const id = xWeekId(), W = save.wk;
  if (!W || W.id !== id || !Array.isArray(W.L) || W.L.some((o) => !MISSIONS[o.k])) save.wk = { ...wkMake(id), total: (W && W.total) || 0 };
  else if (W.L.length < 3) {   // a new player's first week: top it up as missions open
    const more = wkMake(id).L.filter((o) => !W.L.some((x) => x.k === o.k));
    while (W.L.length < 3 && more.length) W.L.push(more.shift());
  }
  return save.wk;
}
const wkOp = () => { if (G.wk == null || !save.wk || save.wk.id !== xWeekId()) return null; const o = save.wk.L[G.wk]; return o && o.k === cfg.mission ? o : null; };
function wkGo(i) {
  const W = wkNow(), o = W.L[i]; if (!o || !MISSIONS[o.k]) return;
  initAudio(); sfx('ui'); cfg.mission = o.k; G.wk = i;
  sortie();
  showHint(tx('本周作战 · 强制词条：', 'Weekly op · forced modifiers: ') + o.mods.map((m) => MODS[m].name).join(' / '), 4);
}
function wkFinish(win) {   // returns result rows for an op won for the first time this week (and the all-three bonus)
  const o = wkOp(), got = []; if (!o || !win || o.done) return got;
  const W = save.wk, D = DIFFS[cfg.diff], cr = Math.round(WK_CR * D.cr / 100) * 100;
  o.done = true; save.cr += cr; save.earned = (save.earned || 0) + cr; got.push({ name: misName(o.k), cr });
  if (!W.bonus && W.L.length >= 3 && W.L.every((x) => x.done)) { W.bonus = true; W.total = (W.total || 0) + 1; save.cr += WK_BONUS; save.earned = (save.earned || 0) + WK_BONUS; got.push({ name: tx('三场全部完成', 'all three done'), cr: WK_BONUS }); }
  return got;
}
function wkDaysLeft() { const d = new Date(), wd = d.getDay() || 7; return 8 - wd; }
function buildWeekly() {
  const W = wkNow(), el = $('wkList'); if (!el) return; el.innerHTML = '';
  W.L.forEach((o, i) => {
    const d = document.createElement('div'); d.className = 'ctc' + (o.done ? ' on' : '');
    const D = DIFFS[cfg.diff], cr = Math.round(WK_CR * D.cr / 100) * 100;
    d.innerHTML = `<i>${o.done ? '✓' : i + 1}</i><div class="ctm"><b></b><small></small></div><em>${o.done ? tx('已完成', 'Done') : '+' + cr + ' C'}</em>`;
    d.querySelector('b').textContent = misName(o.k);
    d.querySelector('small').textContent = tx('强制词条：', 'Forced: ') + o.mods.map((m) => `${MODS[m].name} (${MODS[m].desc})`).join(' · ');
    if (!o.done) { const b = document.createElement('button'); b.type = 'button'; b.className = 'primary'; b.textContent = tx('出击', 'Sortie'); b.onclick = () => wkGo(i); d.appendChild(b); }
    el.appendChild(d);
  });
  if (!W.L.length) el.innerHTML = `<div class="ctc"><div class="ctm"><small>${tx('先赢下几场战役任务，本周作战就会出现', 'Win a few campaign missions and weekly ops will appear')}</small></div></div>`;
  const left = wkDaysLeft();
  $('wkSub').textContent = tx(`${W.id} · 还剩 ${left} 天 · 每场首胜 +${WK_CR} C（按难度倍率）· 三场全胜再得 +${WK_BONUS} C · 已全胜 ${W.total || 0} 周${W.bonus ? ' · 本周已全胜' : ''}`,
    `${W.id} · ${left} day${left > 1 ? 's' : ''} left · first win of each +${WK_CR} C (times the difficulty rate) · all three +${WK_BONUS} C · ${W.total || 0} full week${(W.total || 0) === 1 ? '' : 's'}${W.bonus ? ' · done this week' : ''}`);
}
function buildContracts() {
  const C = ctToday(), el = $('ctList'); el.innerHTML = '';
  C.L.forEach((c, i) => {
    const d = document.createElement('div'); d.className = 'ctc' + (c.done ? ' on' : '');
    const pct = Math.min(100, c.p / c.n * 100).toFixed(0);
    d.innerHTML = `<i>${c.done ? '✓' : i + 1}</i><div class="ctm"><b></b><span class="mp"><span style="width:${pct}%"></span></span><small>${c.p.toLocaleString()} / ${c.n.toLocaleString()}</small></div><em>${c.done ? tx('已完成', 'Done') : '+' + c.cr + ' C'}</em>`;
    d.querySelector('b').textContent = ctDesc(c);
    if (!c.done && !C.rr) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = tx('换一个', 'Swap');
      b.title = tx('每天可以换掉一个未完成的委托', 'You can swap one unfinished contract per day');
      b.onclick = () => { sfx('ui'); ctReroll(i); buildContracts(); };
      d.appendChild(b);
    }
    el.appendChild(d);
  });
  const all = C.L.every((c) => c.done);
  $('ctBonus').textContent = C.bonus ? tx(`全部完成奖励 +${CT_BONUS} C 已领取`, `All-done bonus +${CT_BONUS} C collected`) : tx(`三个委托全部完成再得 +${CT_BONUS} C`, `Finish all three for another +${CT_BONUS} C`);
  $('ctBonus').classList.toggle('on', !!C.bonus || all);
  $('ctSub').textContent = tx(`${C.d} · 本地时间零点刷新 · ${C.rr ? '今天已经换过一个' : '每天可以换掉一个'} · 累计完成 ${C.total || 0} 个`, `${C.d} · resets at local midnight · ${C.rr ? 'swap used today' : 'one swap per day'} · ${C.total || 0} completed so far`);
  ctBadge(); buildWeekly();
}
// ------------------------------------------------------------------ career (v77): lifetime numbers from save.car (runs since v77) and save.tally (kills, older)
const KIND_NAME = { antares: ['赤蝎', 'Antares'], mantis: ['螳螂机', 'Mantis'], hornet: ['黄蜂机', 'Hornet'], reaper: ['收割者', 'Reaper'], walker: ['步行机', 'Walker'], drone: ['无人机', 'Drone'], turret: ['炮台', 'Turret'], bulwark: ['护盾坦克', 'Bulwark'], gunship: ['武装直升机', 'Gunship'], raider: ['敌方机甲', 'Enemy mech'], lancer: ['枪骑兵', 'Lancer'], boss: ['头目', 'Boss'], relay: ['中继塔', 'Relay tower'], stalker: ['潜猎者', 'Stalker'], mender: ['维修无人机', 'Mender'], crawler: ['自爆蜘蛛', 'Crawler'], sapper: ['布雷机', 'Sapper'], jammer: ['干扰机', 'Jammer'], dropship: ['运输机', 'Dropship'], howitzer: ['自走炮', 'Howitzer'], warden: ['穹盾发生器', 'Warden'], burrower: ['钻地虫', 'Burrower'], train: ['装甲列车', 'Ironclad'], grappler: ['钩锁机', 'Grappler'], eel: ['雷鳗', 'Eel'], jet: ['攻击机', 'Striker'], splitter: ['分裂球', 'Splitter'], skimmer: ['气垫炮艇', 'Skimmer'], prism: ['棱镜', 'Prism'], fencer: ['栅栏机', 'Fencer'], swarm: ['自爆蜂', 'Swarm drone'], hive: ['蜂巢', 'Hive'], blinker: ['闪影', 'Blinker'], watch: ['瞭望塔', 'Watchtower'], frost: ['寒霜炮', 'Frostcaster'], blimp: ['飞艇', 'Airship'], mirage: ['幻象机', 'Mirage'], deflector: ['偏导机', 'Deflector'], rammer: ['破城锤', 'Rammer'], leaper: ['跃击者', 'Leaper'], herald: ['号令机', 'Herald'], leech: ['寄生体', 'Leech'], disarmer: ['缴械机', 'Disarmer'], snatcher: ['抢夺机', 'Snatcher'], lurker: ['伏击者', 'Lurker'], planter: ['爆破机', 'Planter'], scav: ['拾荒者', 'Scavenger'], hijack: ['劫控机', 'Hijacker'], shade: ['幽影', 'Shade'], citadel: ['要塞', 'Citadel'], tower: ['防御塔', 'Defence tower'], engineer: ['工程车', 'Engineer'], anchor: ['重力锁', 'Grav-Lock'], dish: ['卫星天线', 'Satellite dish'], torcher: ['喷火坦克', 'Torcher'], courier: ['数据信使', 'Courier'], cruise: ['巡航导弹', 'Cruise missile'], launcher: ['导弹车', 'Launcher'], weaver: ['织网者', 'Weaver'], reviver: ['复苏者', 'Reviver'], dazzler: ['眩惑机', 'Dazzler'], marshal: ['指挥官', 'Marshal'], pulsar: ['脉冲塔', 'Pulsar'], fab: ['制造厂', 'Fabricator'], forklift: ['装卸机', 'Forklift'], pump: ['潮汐泵', 'Tide pump'], swapper: ['交换机', 'Swapper'], bionode: ['菌巢', 'Hive node'], tumor: ['菌瘤', 'Tumor'], seeder: ['播种者', 'Seeder'], bloater: ['胀辐球', 'Bloater'], adaptor: ['适应者', 'Adaptor'], sprayer: ['喷涂车', 'Sprayer'], scrambler: ['扰频机', 'Scrambler'], dyad: ['双子机', 'Dyad'], raptor: ['迅猛机', 'Raptor'], injector: ['注入塔', 'Injector'], gyro: ['陀螺机', 'Gyro'], aerogen: ['升力引擎', 'Lift engine'], swatter: ['拍击机', 'Swatter'], nemesis: ['追猎者', 'Nemesis'], furnace: ['太阳能熔炉', 'Solar furnace'], scorch: ['焚风机', 'Scorcher'], chrono: ['时序锚', 'Chrono anchor'], revert: ['回溯者', 'Reverter'], icpt: ['拦截者', 'Interceptor'], jaillock: ['牢笼锁', 'Cage lock'], jailer: ['典狱机', 'Jailer'], designator: ['标定机', 'Designator'], mason: ['筑墙机', 'Mason'], dribbler: ['带球机', 'Dribbler'], shatterer: ['碎裂机', 'Shatterer'], firebug: ['纵火机', 'Firebug'], metronome: ['守时者', 'Metronome'], boarder: ['登舰钩', 'Boarder'], snuffer: ['熄灯者', 'Snuffer'], wrecker: ['破拆机', 'Demolisher'], tuner: ['调谐机', 'Tuner'], lensgen: ['棱镜发生器', 'Lens generator'], screecher: ['尖啸者', 'Screecher'], dancer: ['舞者', 'Dancer'], colossus: ['巨像', 'Colossus'], leviathan: ['沙海巨虫', 'Leviathan'], beast: ['巨龟', 'Behemoth'], echo: ['镜像', 'Echo'], dropFull: ['满载运输机', 'Loaded dropship'] };
const kindName = (k) => { const n = KIND_NAME[k]; return n ? tx(n[0], n[1]) : k; };
function careerNote(win, tm) {
  const s = G.stats, C = save.car || (save.car = { runs: 0, wins: 0, t: 0, kills: 0, dmg: 0, taken: 0, shots: 0, hits: 0, best: 0, w: {}, f: {}, m: {}, since: Date.now() });
  C.runs++; if (win) C.wins++; C.t += tm; C.kills += s.kills || 0; C.dmg += Math.round(s.dmgDealt || 0); C.taken += Math.round(s.dmgTaken || 0);
  C.shots += s.shots || 0; C.hits += Math.min(s.hits || 0, s.shots || 0); C.best = Math.max(C.best || 0, s.kills || 0);
  for (const k of new Set([cfg.R, cfg.L, cfg.S])) { if (!WEAPONS[k]) continue; const w = C.w[k] || (C.w[k] = [0, 0]); w[0]++; if (win) w[1]++; }
  const fk = myFrame(), f = C.f[fk] || (C.f[fk] = [0, 0]); f[0]++; if (win) f[1]++;
  const mk = cfg.mission, m = C.m[mk] || (C.m[mk] = [0, 0]); m[0]++; if (win) m[1]++;
}
function careerView() {
  const C = save.car || { runs: 0, wins: 0, t: 0, kills: 0, dmg: 0, taken: 0, shots: 0, hits: 0, best: 0, w: {}, f: {}, m: {} }, T = save.tally || {};
  const hm = (t) => { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60); return h ? tx(`${h} 小时 ${m} 分`, `${h} h ${m} min`) : tx(`${m} 分钟`, `${m} min`); }, pct = (a, b) => (b ? Math.round(a / b * 100) : 0) + '%';
  const big = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n)));
  const top = [
    [tx('出击', 'Sorties'), String(C.runs)], [tx('胜利', 'Wins'), `${C.wins} · ${pct(C.wins, C.runs)}`], [tx('作战时间', 'Time in battle'), hm(C.t)],
    [tx('击毁（全部）', 'Kills (all time)'), String(T.all || 0)], [tx('单局最多击毁', 'Most kills in a run'), String(C.best || 0)],
    [tx('造成伤害', 'Damage dealt'), big(C.dmg)], [tx('承受伤害', 'Damage taken'), big(C.taken)], [tx('命中率', 'Accuracy'), pct(C.hits, C.shots)],
    [tx('累计资金', 'Credits earned'), big(save.earned || 0)], [tx('战役', 'Campaign'), `${campWins()} / ${campTotal()}`],
    [tx('勋章', 'Medals'), `${MEDALS.filter((m) => save.medals[m.id]).length} / ${MEDALS.length}`], [tx('王牌', 'Aces beaten'), `${Object.keys(ACES).filter(aceWon).length} / ${Object.keys(ACES).length}`],
  ];
  const rows = (o, name, n) => Object.entries(o).filter(([k]) => name(k)).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).slice(0, n).map(([k, v]) => [name(k), v[0], v[1]]);
  const mis = rows(C.m, (k) => (MISSIONS[k] && !MISSIONS[k].range ? misName(k) : ''), 8);
  const wpn = rows(C.w, (k) => (WEAPONS[k] ? WEAPONS[k].name : ''), 8);
  const frm = rows(C.f, (k) => (FRAMES[k] ? (EN() ? FRAMES[k].e : FRAMES[k].name) : ''), 3);
  const kills = Object.entries(T).filter(([k]) => k !== 'all' && k !== 'dropFull').sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [kindName(k), v]);
  return { top, mis, wpn, frm, kills, since: C.since || 0 };
}
// ------------------------------------------------------------------ custom battle panel (v78)
function custBack() { sfx('ui'); setState(G.custFrom === 'garage' ? 'garage' : 'title'); }
function buildCustom() {
  const c = custCfg(), box = $('cuRows'); box.innerHTML = '';
  const row = (label, opts, cur, set) => {
    const r = document.createElement('div'); r.className = 'curow';
    const l = document.createElement('span'); l.textContent = label; r.appendChild(l);
    const ch = document.createElement('div'); ch.className = 'cuchips'; r.appendChild(ch);
    for (const [v, nm] of opts) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = nm; if (v === cur) b.className = 'on';
      b.onclick = () => { sfx('ui'); set(v); saveCfg(); buildCustom(); };
      ch.appendChild(b);
    }
    box.appendChild(r); return ch;
  };
  row(tx('光照', 'Lighting'), CUST.envs.map(([k, z, e]) => [k, tx(z, e)]), c.env, (v) => { c.env = v; });
  row(tx('敌军', 'Enemies'), Object.entries(CUST.themes).map(([k, t]) => [k, tx(t[0], t[1])]), c.theme, (v) => { c.theme = v; });
  row(tx('波数', 'Waves'), CUST.waves.map((n) => [n, tx(`${n} 波`, `${n} waves`)]), c.waves, (v) => { c.waves = v; });
  row(tx('强度', 'Density'), Object.entries(CUST.dens).map(([k, d]) => [k, tx(d[0], d[1])]), c.dens, (v) => { c.dens = v; });
  row(tx('头目', 'Boss'), Object.entries(CUST.bosses).map(([k, b]) => [k, tx(b[0], b[1])]), c.boss, (v) => { c.boss = v; });
  const mr = row(tx('地图', 'Map'), [], null, () => {});
  const sd = document.createElement('b'); sd.className = 'cuseed'; sd.textContent = '#' + c.seed; mr.appendChild(sd);
  const rb = document.createElement('button'); rb.type = 'button'; rb.textContent = tx('换一张', 'New map');
  rb.onclick = () => { sfx('ui'); c.seed = 100 + Math.floor(Math.random() * 800); saveCfg(); buildCustom(); }; mr.appendChild(rb);
  const M = MISSIONS.custom = customMission(), D = DIFFS[cfg.diff];
  const foes = {}; for (const w of M.waves) for (const k in w.spawn) if (w.spawn[k] > 0) foes[k] = (foes[k] || 0) + w.spawn[k];
  $('cuDesc').textContent = `${M.desc} · ${tx('难度', 'Difficulty')} ${D.name} · ${tx('报酬', 'Reward')} ${Math.round(M.reward * D.cr * modMul())} C`;
  $('cuFoes').textContent = tx('敌军构成：', 'Enemy force: ') + Object.entries(foes).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${kindName(k)} ×${n}`).join(tx('、', ', '));
}
// ------------------------------------------------------------------ enemy codex (v80): every kind, its model, your kill count and where it shows up
const CX = { sel: 'turret', cat: 'all', where: null };
const cxSeen = (k) => (save.tally[k] || 0) > 0 || !!cfg.unlockAll;
function cxWhere() {   // kind -> mission keys: wave spawns, plus the hand-listed ones for kinds a mission spawns in code
  if (CX.where) return CX.where;
  const W = CX.where = {}, add = (k, m) => { (W[k] = W[k] || []).includes(m) || W[k].push(m); };
  for (const [mk, M] of Object.entries(MISSIONS)) {
    if (!M || M.range || mk === 'custom' || !M.waves) continue;
    for (const w of M.waves) for (const k in (w.spawn || {})) {
      const n = w.spawn[k]; if (!n) continue;
      const kk = k === 'lancer' ? 'raider' : k === 'boss' && n === 'echo' ? 'echo' : k;
      if (CODEX.some((c) => c[0] === kk)) add(kk, mk);
    }
  }
  for (const c of CODEX) for (const m of (c[5] || '').split(',')) if (m && MISSIONS[m]) add(c[0], m);
  return W;
}
function cxList() { return CODEX.filter((c) => CX.cat === 'all' || c[2] === CX.cat); }
function cxClear() {
  if (G.cx) { if (G.cx.mech) G.cx.mech.dispose(); else if (G.cx.obj.parent) G.cx.obj.parent.remove(G.cx.obj); G.cx = null; }
  if (G.player) G.player.root.visible = true;
}
const CX_SIL = new THREE.MeshBasicMaterial({ color: 0x05080b });
function cxShow(kind, size = 6.5) {
  cxClear();
  const c = CODEX.find((x) => x[0] === kind), p = G.player; if (!c || !p) return;
  let obj, mech = null;
  try {
    if (c[1] === 'Mech') {
      const B = kind === 'raider' ? RAIDERS.raider : kind === 'echo' ? (BOSSES.echo || BOSSES.phantom) : BOSSES.tyrant;
      mech = new Mech(G.scene, mctx, { palette: B.palette, pattern: B.pattern, frame: B.frame, parts: B.parts, cosmetic: true, scale: 1, isBoss: true, loadout: B.phases[0], yaw: Math.PI });
      obj = mech.root;
    } else { obj = c[1] === '@mantis' || c[1] === '@hornet' || c[1] === '@reaper' ? gorgeModel(c[1].slice(1)) : c[1] === '@antares' ? scorpModel() : c[1] === '@firebug' ? makeFirebug() : c[1] === '@metronome' ? makeMetronome() : c[1] === '@boarder' ? makeBoarder() : c[1] === '@screecher' ? makeScreecher() : c[1] === '@dancer' ? makeDancer() : c[1] === '@snuffer' ? makeSnuffer() : c[1] === '@wrecker' ? makeWrecker() : c[1] === '@tuner' ? makeTuner() : c[1] === '@lensgen' ? makeLensGen() : cloneKit(c[1]); G.scene.add(obj); }
  } catch (e) { return; }
  if (!cxSeen(kind)) obj.traverse((o) => { if (o.isMesh) { o.material = CX_SIL; o.castShadow = false; } });
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new V3());
  const k = size / Math.max(0.5, sz.y, sz.x * 0.72, sz.z * 0.72);
  if (!mech) obj.scale.multiplyScalar(k); else { mech.root.scale.multiplyScalar(k); }
  obj.updateMatrixWorld(true);
  box.setFromObject(obj);
  const lift = c[2] === 'a' ? 1.6 : 0, gy = p.pos.y;
  obj.position.x += p.pos.x - (box.min.x + box.max.x) / 2;
  obj.position.z += p.pos.z - (box.min.z + box.max.z) / 2;
  obj.position.y += gy + lift - box.min.y;
  obj.updateMatrixWorld(true); box.setFromObject(obj);
  G.cx = { kind, obj, mech, c: box.getCenter(new V3()), r: box.getSize(new V3()).length() * 0.5 };
  p.root.visible = false;
}
function codexCamera(dt) {
  const X = G.cx; if (!X) { garageCamera(dt, true); return; }
  if (!gDrag) gYaw += dt * 0.25;
  const r = 2.5 + X.r * 1.75;
  camera.position.set(X.c.x + Math.sin(gYaw) * r, X.c.y + X.r * 0.55 + 1.2, X.c.z + Math.cos(gYaw) * r);
  camera.lookAt(X.c);
  if (camera.fov !== 50) { camera.fov = 50; cam.fov = 68; camera.updateProjectionMatrix(); }
  if (X.mech) X.mech.update(dt, { mx: 0, mz: 0, aimYaw: X.mech.aimYaw, aimPitch: 0 });
}
function cxPick(kind) { CX.sel = kind; sfx('ui'); buildCodex(); }
function cxStep(d) { const L = cxList(); if (!L.length) return; let i = L.findIndex((c) => c[0] === CX.sel); i = (i + d + L.length) % L.length; cxPick(L[i][0]); }
function buildCodex() {
  const esc = (x) => String(x).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  const W = cxWhere(), seen = CODEX.filter((c) => cxSeen(c[0])).length;
  $('cxCount').textContent = tx(`已击毁 ${seen} / ${CODEX.length} 种`, `${seen} / ${CODEX.length} types destroyed`);
  const tabs = $('cxTabs'); tabs.innerHTML = '';
  for (const [k, nm] of [['all', [tx('全部', 'All')]], ...Object.entries(CODEX_CAT).map(([k, v]) => [k, [tx(v[0], v[1])]])]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = nm[0]; if (CX.cat === k) b.className = 'on';
    b.onclick = () => { sfx('ui'); CX.cat = k; const L = cxList(); if (L.length && !L.some((c) => c[0] === CX.sel)) CX.sel = L[0][0]; buildCodex(); };
    tabs.appendChild(b);
  }
  const L = cxList(); if (!L.some((c) => c[0] === CX.sel) && L.length) CX.sel = L[0][0];
  const grid = $('cxGrid'); grid.innerHTML = '';
  for (const c of L) {
    const on = cxSeen(c[0]), b = document.createElement('button'); b.type = 'button';
    b.className = (on ? '' : 'unk') + (c[0] === CX.sel ? ' on' : '');
    b.innerHTML = `<span>${on ? esc(kindName(c[0])) : '???'}</span><small>${on ? '×' + (save.tally[c[0]] || 0) : ''}</small>`;
    b.onclick = () => cxPick(c[0]);
    grid.appendChild(b);
    if (c[0] === CX.sel) requestAnimationFrame(() => b.scrollIntoView({ block: 'nearest' }));
  }
  const c = CODEX.find((x) => x[0] === CX.sel); if (!c) return;
  const on = cxSeen(c[0]), ms = W[c[0]] || [];
  $('cxName').textContent = on ? kindName(c[0]) : tx('未知敌机', 'Unknown contact');
  $('cxMeta').innerHTML = `<b>${esc(tx(CODEX_CAT[c[2]][0], CODEX_CAT[c[2]][1]))}</b> · ${on ? tx(`已击毁 ${save.tally[c[0]] || 0}`, `Destroyed ${save.tally[c[0]] || 0}`) : tx('尚未击毁', 'Not destroyed yet')}`;
  $('cxDesc').textContent = on ? tx(c[3], c[4]) : tx('击毁一次后解锁资料。', 'Destroy one to unlock its file.');
  const names = ms.map((m) => misName(m)), more = names.length > 5 ? tx(` 等 ${names.length} 处`, ` and ${names.length - 5} more`) : '';
  $('cxWhere').textContent = ms.length ? tx('出现于：', 'Appears in: ') + names.slice(0, 5).join(tx('、', ', ')) + more : tx('出现于：随机出现（无尽防线 / 每日挑战）', 'Appears in: random pools (Endless / Daily)');
  if (!G.cx || G.cx.kind !== c[0] || G.cx.seen !== on) { cxShow(c[0]); if (G.cx) G.cx.seen = on; }
}
function cxBack() { sfx('ui'); setState(G.cxFrom || 'medals'); }
// ------------------------------------------------------------------ run history (v83): the last 30 scored runs in save.hist, newest first
const HIST_N = 30;
function histNote(win, rank, tm, earned) {
  if (!Array.isArray(save.hist)) save.hist = [];
  const s = G.stats;
  save.hist.unshift({ at: Date.now(), m: cfg.mission, d: cfg.diff, win: !!win, rank: win || run.endless ? rank : '', t: Math.floor(tm), k: s.kills, dmg: Math.round(s.dmgDealt),
    cr: earned, w: run.endless ? Math.max(0, run.wave) : undefined, f: myFrame(), R: cfg.R, L: cfg.L, S: cfg.S, wk: wkOp() ? 1 : undefined, xp: G.xp && G.xp.node ? 1 : undefined });
  if (save.hist.length > HIST_N) save.hist.length = HIST_N;
}
function histRows(n = HIST_N) {
  const L = Array.isArray(save.hist) ? save.hist.slice(0, n) : [];
  const fmt = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, w = (k) => (WEAPONS[k] ? WEAPONS[k].name.split(' ')[0] : '—');
  return L.map((h) => {
    const d = new Date(h.at), when = `${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const M = MISSIONS[h.m], name = M ? (h.m === 'daily' ? tx('每日挑战', 'Daily') : misName(h.m)) : h.m;
    const res = h.w !== undefined ? tx(`坚守 ${h.w} 波`, `${h.w} waves`) : h.win ? tx('胜', 'Won') + (h.rank ? ' ' + h.rank : '') : tx('败', 'Lost');
    const tag = (h.wk ? tx(' · 本周作战', ' · weekly') : '') + (h.xp ? tx(' · 远征', ' · expedition') : '');
    const F = FRAMES[h.f] || FRAMES.std;
    return { when, name: name + tag, diff: DIFFS[h.d] ? tx(DIFFS[h.d].name, DIFF_EN[h.d] || h.d) : '', res, win: h.win, time: fmt(h.t || 0), kills: h.k || 0, cr: h.cr || 0,
      build: `${EN() ? F.e : F.name} · ${w(h.R)} / ${w(h.L)} / ${w(h.S)}` };
  });
}
function buildCareer() {
  const V = careerView(), esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  $('cTop').innerHTML = V.top.map(([a, b]) => `<div><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('');
  const list = (rs, wl) => rs.length ? rs.map((r) => `<div class="crow"><span>${esc(r[0])}</span><b>${wl ? `${r[1]}<small> · ${tx('胜', 'won')} ${r[2]}</small>` : r[1]}</b></div>`).join('') : `<div class="crow dim">${tx('还没有记录', 'Nothing yet')}</div>`;
  $('cMis').innerHTML = list(V.mis, true);
  $('cWpn').innerHTML = list(V.wpn, true) + `<h4>${tx('机体', 'Frames')}</h4>` + list(V.frm, true);
  $('cKill').innerHTML = list(V.kills, false);
  const H = histRows();
  $('cHist').innerHTML = H.length ? H.map((h) => `<div class="hrow${h.win ? ' win' : ''}"><small>${esc(h.when)}</small><span>${esc(h.name)}<small> · ${esc(h.diff)}</small></span><b>${esc(h.res)}</b><small>${esc(h.time)} · ${tx('击毁', 'kills')} ${h.kills}</small><small class="hb">${esc(h.build)}</small><b class="hcr">+${h.cr} C</b></div>`).join('')
    : `<div class="crow dim">${tx('打完一局后开始记录', 'Recording starts after your next run')}</div>`;
  const d = V.since ? new Date(V.since) : null;
  $('cSince').textContent = d ? tx(`出击记录自 ${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} 起 · 击毁统计包含更早的存档`, `Sorties recorded since ${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} · kill counts include older saves`) : tx('打完一局后开始记录', 'Recording starts after your next run');
}
function buildMedals() {
  const el = $('mList'); el.innerHTML = '';
  let n = 0;
  for (const m of MEDALS) {
    const on = !!save.medals[m.id]; if (on) n++;
    const pr = m.tally ? [Math.min(m.need, save.tally[m.tally] || 0), m.need] : m.prog ? m.prog() : null;
    const d = document.createElement('div'); d.className = 'medal' + (on ? ' on' : '');
    d.innerHTML = `<i>${on ? '★' : '☆'}</i><div><b>${m.name}</b><small>${m.desc}</small>${pr && !on ? `<span class="mp"><span style="width:${(pr[0] / pr[1] * 100).toFixed(0)}%"></span></span><small>${pr[0]} / ${pr[1]}</small>` : ''}</div><em>${on ? T_('已获得') : '+' + m.cr + ' C'}</em>`;
    el.appendChild(d);
  }
  $('mCount').textContent = `${n} / ${MEDALS.length}`;
}

// ------------------------------------------------------------------ hangar
function buildUpgrades() {
  $('gCr').textContent = `${save.cr} C`;
  const el = $('gUp'); el.innerHTML = '';
  for (const [k, U] of Object.entries(UPGRADES)) {
    const lv = save.up[k], cost = UP_COST[lv];
    const row = document.createElement('div'); row.className = 'uprow';
    row.innerHTML = T_`<div class="un"><b>${U.name}</b><small>${U.desc} / 级</small></div><div class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>`;
    const btn = document.createElement('button'); btn.type = 'button';
    if (lv >= 5) { btn.textContent = 'MAX'; btn.disabled = true; }
    else { btn.textContent = `${cost} C`; btn.disabled = save.cr < cost; }
    btn.onclick = () => {
      if (lv >= 5 || save.cr < cost) return;
      save.cr -= cost; save.up[k]++; const got = checkMedals(null); writeSave(); sfx(got.length ? 'medal' : 'coin'); makePlayer(); buildGarage();
    };
    row.appendChild(btn); el.appendChild(row);
  }
}
function buildGarage() {
  buildUpgrades(); buildSlots();
  const opt = (html, on, fn, cls = '') => { const d = document.createElement('div'); d.className = 'opt ' + cls + (on ? ' on' : ''); d.innerHTML = html; d.onclick = () => { sfx('ui'); fn(); saveCfg(); buildGarage(); }; return d; };
  const fill = (id, items) => { const el = $(id); el.innerHTML = ''; items.forEach((i) => el.appendChild(i)); };
  fill('gPaint', Object.entries(PALETTES).filter(([k, p]) => k !== 'tyrant' && !p.enemy && (!p.milestone || (save.wxPaint && save.wxPaint[k])) && (!p.ace || aceWon(p.ace))).map(([k, p]) =>
    opt(`<i style="background:linear-gradient(135deg, ${p.Armor} 0 55%, ${p.Accent} 55% 75%, ${p.Armor2} 75%)"></i>`, cfg.palette === k, () => { cfg.palette = k; G.player.setPalette(k); }, 'sw')));
  if ($('gCamo')) {   // camouflage: bought once with credits, then free to switch
    if (!save.pats) save.pats = {};
    const curP = myPattern();
    fill('gCamo', Object.entries(PATTERNS).map(([k, P]) => {
      const own = patOwned(k);
      return opt(`${P.name}<small>${own ? P.e : `${P.cost} C`}</small>`, curP === k, () => {
        if (!own) { if (save.cr < P.cost) { sfx('empty'); return; } save.cr -= P.cost; save.pats[k] = true; writeSave(); sfx('coin'); }
        cfg.pattern = k; G.player.setPalette(cfg.palette, k);
      }, !own && save.cr < P.cost ? 'nocr' : '');
    }));
  }
  buildAces();
  if (!save.frames) save.frames = {};   // frames with a cost are bought once
  fill('gFrame', Object.entries(FRAMES).map(([k, f]) => { const own = frameOwned(k);
    return opt(`${f.name}<small>${own ? (f.d || f.e) : `${f.cost} C · ${f.d}`}</small>`, myFrame() === k, () => {
      if (!own) { if (save.cr < f.cost) { sfx('empty'); return; } save.cr -= f.cost; save.frames[k] = true; writeSave(); sfx('coin'); }
      cfg.frame = k; rebuildPreview();
    }, own ? '' : (save.cr < f.cost ? 'nocr' : 'buy')); }));
  buildParts(opt, fill);
  const F = G.player.frame, xs = (k, lab) => (F[k] !== 1 ? ` · ${lab} <b>×${F[k].toFixed(2)}</b>` : '');
  $('gStats').innerHTML = T_`AP <b>${Math.round(F.hp)}</b> · 速度 <b>×${F.speed.toFixed(2)}</b> · EN <b>${Math.round(F.en)}</b> · 推进 <b>×${F.boost.toFixed(2)}</b> · 受伤 <b>×${+F.armor.toFixed(2)}</b>` + (save.up.fcs ? T_` · 伤害 <b>×${dmgMul().toFixed(2)}</b>` : '')
    + xs('lock', T_('锁定')) + xs('reload', T_('装填')) + (F.jump !== 1 ? T_` · 跳跃高度 <b>×${(F.jump * F.jump).toFixed(2)}</b>` : '') + xs('qb', T_('急闪耗能')) + xs('hover', T_('悬停耗能')) + xs('lift', T_('悬停爬升')) + xs('radar', T_('雷达')) + xs('od', T_('超载充能')) + xs('spread', T_('散布')) + xs('pspd', T_('弹速')) + xs('scd', T_('肩武器冷却')) + xs('melee', T_('近战伤害')) + (F.grip ? T_(' · <b>防滑</b>') : '') + (F.float ? T_(' · <b>涉水</b>') : '')
    + (F.dodge ? T_(' · <b>急闪无敌</b>') : '') + (F.bulk ? T_` · <b>重击减半 (>${F.bulk})</b>` : '') + (F.ew ? T_(' · <b>抗干扰</b>') : '') + (F.nanite ? T_` · 纳米修复 <b>${Math.round(F.nanite * 100)}%</b>` : '') + (F.aegis ? T_` · 护盾 <b>${F.aegis}</b>` : '')
    + (F.aerial ? T_` · <b>空中伤害 +${Math.round(F.aerial * 100)}%</b>` : '') + (F.stance ? T_(' · <b>架设姿态</b>') : '') + (F.hunt > 1 ? T_` · <b>斩杀 +${Math.round((F.hunt - 1) * 100)}%</b>` : '') + (F.reclaim ? T_` · 击毁回收 <b>${(F.reclaim * 100).toFixed(1)}%</b>` : '') + xs('rate', T_('射击间隔')) + (F.djump ? T_(' · <b>二段跳</b>') : '') + (F.drone ? T_(' · <b>护卫无人机</b>') : '')
    + (F.rage ? T_` · <b>狂战 +${Math.round(F.rage * 100)}%</b>` : '') + (F.cmd ? T_(' · <b>指挥:友军 +30% / 受伤 −30% · 护卫无人机</b>') : '') + (F.thermal ? T_` · <b>热成像 ${F.thermal} m</b>` : '') + (F.reactive ? T_(' · <b>反应装甲</b>') : '') + xs('adm', T_('臂武器伤害')) + (F.anchor < 1 ? T_` · <b>击退 −${Math.round((1 - F.anchor) * 100)}%</b>` : '') + (F.swarm ? T_(' · <b>蜂群导弹</b>') : '');
  const wopt = (slot, k) => opt(`${WEAPONS[k].name}<small>${WEAPONS[k].desc}</small>`, cfg[slot] === k, () => { cfg[slot] = k; G.player.mount({ R: cfg.R, L: cfg.L, S: cfg.S }); G.pw = freshPW(); buildWeaponPanel(); });
  fill('gR', ARM_KEYS.map((k) => wopt('R', k)));
  fill('gL', ARM_KEYS.map((k) => wopt('L', k)));
  fill('gS', SHOULDER_KEYS.map((k) => wopt('S', k)));
  const slots = chipSlots(), mine = cfg.chips.slice(0, slots);
  fill('gChip', Object.entries(CHIPS).map(([k, c]) => opt(`${c.name}<small>${c.desc}</small>`, mine.includes(k), () => {
    const cur = cfg.chips.slice(0, slots);
    cfg.chips = cur.includes(k) ? cur.filter((x) => x !== k) : cur.concat([k]).slice(-slots);
    rebuildPreview();
  })));
  $('gChipN').textContent = `${mine.length} / ${slots}`;
  const gc2 = $('gChip2'); gc2.innerHTML = '';
  if (!save.chip2) {
    const row = document.createElement('div'); row.className = 'uprow';
    row.innerHTML = T_`<div class="un"><b>第二芯片槽</b><small>同时装两枚芯片</small></div><div></div>`;
    const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = `${CHIP2_COST} C`; btn.disabled = save.cr < CHIP2_COST;
    btn.onclick = () => { if (save.cr < CHIP2_COST) return; save.cr -= CHIP2_COST; save.chip2 = true; writeSave(); sfx('coin'); buildGarage(); };
    row.appendChild(btn); gc2.appendChild(row);
  }
  const gw = $('gWing'); gw.innerHTML = '';
  if (!save.wing) {
    const row = document.createElement('div'); row.className = 'uprow';
    row.innerHTML = T_`<div class="un"><b>雇佣僚机</b><small>AI 僚机随行：突击步枪 + 闪电线圈 + 飞弹，伤害为你的一半，击毁后 ${WING.respawn} 秒重新空投 · 随行时报酬 ×0.85</small></div><div></div>`;
    const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = `${WING_COST} C`; btn.disabled = save.cr < WING_COST;
    btn.onclick = () => { if (save.cr < WING_COST) return; save.cr -= WING_COST; save.wing = true; cfg.wing = true; writeSave(); saveCfg(); sfx('coin'); buildGarage(); };
    row.appendChild(btn); gw.appendChild(row);
  } else {
    const o = document.createElement('div'); o.className = 'opts';
    o.appendChild(opt(T_('随行<small>AI 僚机 · 报酬 ×0.85</small>'), cfg.wing, () => { cfg.wing = true; }));
    o.appendChild(opt(T_('单机出击<small>报酬 ×1</small>'), !cfg.wing, () => { cfg.wing = false; }));
    gw.appendChild(o);
  }
  fill('gDiff', Object.entries(DIFFS).map(([k, d]) => opt(`${d.name}<small>${d.desc}</small>`, cfg.diff === k, () => { cfg.diff = k; })));
}
function rebuildPreview() { makePlayer(); }
// ------------------------------------------------------------------ loadout slots (v81): three saved set-ups (frame, parts, weapons, chips, paint) in save.slots
const SLOT_N = 3, SLOT_KEYS = ['frame', 'R', 'L', 'S', 'palette', 'pattern'];
function slotGet(i) { const L = save.slots; return Array.isArray(L) && L[i] && typeof L[i] === 'object' ? L[i] : null; }
function slotSave(i) {
  if (!Array.isArray(save.slots)) save.slots = [];
  const o = {}; for (const k of SLOT_KEYS) o[k] = cfg[k];
  o.frame = myFrame(); o.pattern = myPattern(); o.parts = { ...myParts() }; o.chips = cfg.chips.slice(0, chipSlots());
  save.slots[i] = o; writeSave(); sfx('coin');
}
function slotLoad(i) {   // only what you still own goes on; anything else falls back the same way the hangar does
  const o = slotGet(i); if (!o) return false;
  if (o.frame && FRAMES[o.frame]) cfg.frame = o.frame;
  for (const k of ['R', 'L']) if (WEAPONS[o[k]] && ARM_KEYS.includes(o[k])) cfg[k] = o[k];
  if (WEAPONS[o.S] && SHOULDER_KEYS.includes(o.S)) cfg.S = o.S;
  if (o.palette && PALETTES[o.palette]) cfg.palette = o.palette;
  if (o.pattern && PATTERNS[o.pattern]) cfg.pattern = o.pattern;
  cfg.parts = { ...(o.parts || {}) };
  if (Array.isArray(o.chips)) cfg.chips = o.chips.filter((k) => CHIPS[k]);
  saveCfg(); rebuildPreview(); return true;
}
function slotSummary(o) {
  const F = FRAMES[o.frame] || FRAMES.std, w = (k) => (WEAPONS[k] ? WEAPONS[k].name.split(' ')[0] : '—');
  const np = Object.values(o.parts || {}).filter((v) => v && v !== 'std').length;
  return `${EN() ? F.e : F.name} · ${w(o.R)} / ${w(o.L)} / ${w(o.S)}${np ? tx(` · 部件 ${np}`, ` · ${np} parts`) : ''}`;
}
function slotMatch(o) { return !!o && o.frame === myFrame() && o.R === cfg.R && o.L === cfg.L && o.S === cfg.S && JSON.stringify(o.parts || {}) === JSON.stringify(myParts()); }
function buildSlots() {
  const el = $('gSlots'); if (!el) return; el.innerHTML = '';
  for (let i = 0; i < SLOT_N; i++) {
    const o = slotGet(i), d = document.createElement('div');
    d.className = 'opt slot' + (slotMatch(o) ? ' on' : '');
    d.innerHTML = `<b>${tx('方案', 'Set')} ${i + 1}</b><small>${o ? slotSummary(o) : tx('空', 'empty')}</small>`;
    if (o) d.onclick = () => { sfx('ui'); slotLoad(i); buildGarage(); };
    const b = document.createElement('button'); b.type = 'button'; b.className = 'slotsave'; b.textContent = o ? tx('覆盖', 'Overwrite') : tx('保存当前', 'Save current');
    b.onclick = (e) => { e.stopPropagation(); slotSave(i); buildGarage(); };
    d.appendChild(b); el.appendChild(d);
  }
}
// parts: four named builds (buy whatever is missing in one go, then equip) and one row per slot; an unowned part
// shows its price and is bought + equipped on click
function buildParts(opt, fill) {
  const sec = $('gPartsSec'); if (!sec) return;
  sec.style.display = partsReady() ? '' : 'none';
  if (!partsReady()) return;
  if (!save.parts) save.parts = {};
  const cur = myParts();
  const buy = (list) => { const cost = list.reduce((a, [s, id]) => a + PARTS[s][id].cost, 0); if (save.cr < cost) { sfx('empty'); return false; }
    save.cr -= cost; for (const [s, id] of list) save.parts[s + '.' + id] = true; writeSave(); sfx('coin'); return true; };
  fill('gBuild', Object.entries(BUILDS).filter(([k, B]) => PART_SLOTS.every((s) => partAvail(s, B.parts[s] || 'std'))).map(([k, B]) => {
    const want = PART_SLOTS.map((s) => [s, B.parts[s] || 'std']);
    const miss = want.filter(([s, id]) => !partOwned(s, id)), cost = miss.reduce((a, [s, id]) => a + PARTS[s][id].cost, 0);
    const on = want.every(([s, id]) => (cur[s] || 'std') === id);
    return opt(`${B.name}<small>${on ? T_('已装备') : miss.length ? T_`缺 ${miss.length} 件 · ${cost} C` : B.en}</small>`, on, () => {
      if (miss.length && !buy(miss)) return;
      cfg.parts = { ...B.parts }; if (B.palette) cfg.palette = B.palette; rebuildPreview();   // the classic sets come with their paint
    }, miss.length && save.cr < cost ? 'nocr' : '');
  }));
  const el = $('gParts'); el.innerHTML = '';
  for (const s of PART_SLOTS) {
    const row = document.createElement('div'); row.className = 'prow';
    row.innerHTML = `<span class="pl">${SLOT_NAMES[s][0]}</span>`;
    const o = document.createElement('div'); o.className = 'opts';
    for (const [id, P] of Object.entries(PARTS[s])) {
      if (!partAvail(s, id)) continue;
      const own = partOwned(s, id);
      o.appendChild(opt(`${P.name}<small>${own ? (P.d || T_('基准')) : `${P.cost} C · ${P.d}`}</small>`, (cur[s] || 'std') === id, () => {
        if (!own && !buy([[s, id]])) return;
        cfg.parts = { ...cur, [s]: id }; rebuildPreview();
      }, own ? '' : (save.cr < P.cost ? 'nocr' : 'buy')));
    }
    row.appendChild(o); el.appendChild(row);
  }
}

// ------------------------------------------------------------------ HUD
const wrows = {};
function buildWeaponPanel() {
  const el = $('weapons'); el.innerHTML = '';
  for (const [slot, key] of pad.active ? [['R', 'RT'], ['L', 'LT'], ['S', 'RB']] : [['R', 'LMB'], ['L', 'RMB'], ['S', 'E']]) {
    const w = G.pw[slot];
    const d = document.createElement('div'); d.className = 'wrow';
    d.innerHTML = `<div class="top"><span class="key">${key}</span><span class="nm">${w.d.name}</span><span class="am"></span></div><div class="wb"><i></i></div>`;
    el.appendChild(d);
    wrows[slot] = { d, am: d.querySelector('.am'), bar: d.querySelector('.wb i') };
  }
}
const lockPool = [], markPool = [], objPool = [];
// kill confirmations (a cross that bursts where the target died) and damage-direction arcs round the screen centre
const killMarks = [], hurtArcs = [], kmPool = [], hdPool = []; let hurtSeen = 0;
function hudMarks() {
  const now = performance.now(), KM = $('kmarks'), HD = $('hdirs'); let i = 0;
  for (let j = killMarks.length - 1; j >= 0; j--) {
    const m = killMarks[j], k = (now - m.t) / 650;
    if (k >= 1) { killMarks.splice(j, 1); continue; }
    _sp.copy(m.p).project(camera); if (_sp.z > 1 || Math.abs(_sp.x) > 1.1 || Math.abs(_sp.y) > 1.1) continue;
    const d = kmPool[i] || poolEl(kmPool, KM, 'kmark'); i++;
    d.style.display = ''; d.className = 'kmark' + (m.big ? ' big' : '');
    d.style.left = ((_sp.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _sp.y) / 2 * innerHeight) + 'px';
    d.style.transform = `rotate(45deg) scale(${(0.6 + 1.1 * Math.sqrt(k)).toFixed(3)})`; d.style.opacity = (k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85).toFixed(2);
  }
  for (; i < kmPool.length; i++) kmPool[i].style.display = 'none';
  if ((G.hud.hurtN || 0) !== hurtSeen) {
    hurtSeen = G.hud.hurtN || 0;
    if (G.hud.hurtDir !== undefined && G.player) hurtArcs.push({ a: G.hud.hurtDir, t: now, k: Math.min(1, 0.35 + (G.hud.hurtK || 0) / 40) });
    while (hurtArcs.length > 4) hurtArcs.shift();
  }
  i = 0; const fy = cam.yaw;
  for (let j = hurtArcs.length - 1; j >= 0; j--) {
    const h = hurtArcs[j], k = (now - h.t) / 1100;
    if (k >= 1) { hurtArcs.splice(j, 1); continue; }
    const dx = Math.sin(h.a), dz = Math.cos(h.a), f = -dx * Math.sin(fy) - dz * Math.cos(fy), r = dx * Math.cos(fy) - dz * Math.sin(fy);
    const d = hdPool[i] || poolEl(hdPool, HD, 'hdir'); i++;
    d.style.display = ''; d.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(r, f).toFixed(3)}rad)`; d.style.opacity = (h.k * (1 - k * k)).toFixed(2);
  }
  for (; i < hdPool.length; i++) hdPool[i].style.display = 'none';
}
function poolEl(pool, parent, cls) { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); pool.push(d); return d; }
let bannerT = 0, hintT = 0;
function banner(t, sub, warn) { const b = $('banner'); b.innerHTML = `${t}<small>${sub || ''}</small>`; b.classList.toggle('warn', !!warn); b.classList.add('show'); bannerT = 2.8; }
function showHint(t, dur = 3) { const h = $('hint'); h.textContent = t; h.classList.remove('hidden'); hintT = dur; }

const radar = $('radar'), rctx = radar.getContext('2d');
try {   // colour-blind setting: every colour the radar sets goes through cvdCol
  const RP = Object.getPrototypeOf(rctx);
  for (const k of ['fillStyle', 'strokeStyle']) {
    const d = Object.getOwnPropertyDescriptor(RP, k);
    if (d && d.set) Object.defineProperty(rctx, k, { get() { return d.get.call(this); }, set(v) { d.set.call(this, cfg.cvd ? cvdCol(v) : v); }, configurable: true });
  }
} catch (e) { /* non-standard canvas */ }
function drawHUD(dt) {
  const p = G.player;
  // bars
  const hpK = p.hp / p.maxHp;
  $('hpBar').firstElementChild.style.width = (hpK * 100).toFixed(1) + '%';
  $('hpBar').classList.toggle('low', hpK < 0.3);
  $('hpTxt').textContent = Math.ceil(p.hp);
  { const ag = $('agFill'); if (ag) { const on = p.frame.aegis > 0; ag.style.width = on ? (p.aegis / p.frame.aegis * 100).toFixed(1) + '%' : '0%'; if (on && p.aegis >= 1) $('hpTxt').textContent = `${Math.ceil(p.hp)} +${Math.floor(p.aegis)}`; } }
  $('enBar').firstElementChild.style.width = (p.en / p.maxEn * 100).toFixed(1) + '%';
  $('enBar').classList.toggle('heat', p.overheat > 0);
  if (G.od) {
    const on = G.od.t > 0, ready = !on && G.od.k >= 1;
    $('odBar').firstElementChild.style.width = ((on ? G.od.t / G.od.dur : G.od.k) * 100).toFixed(1) + '%';
    $('odBar').classList.toggle('ready', ready); $('odBar').classList.toggle('on', on);
    $('odTxt').textContent = on ? `${G.od.t.toFixed(1)} s` : ready ? (touch.active ? T_('按「超载」') : pad.active ? T_('Y 发动') : T_('V 发动')) : Math.floor(G.od.k * 100) + '%';
    $('odFx').classList.toggle('on', on);
    const ob = document.querySelector('#tBtns .od'); if (ob) ob.classList.toggle('ready', ready);
  }
  $('enTxt').textContent = p.overheat > 0 ? 'OVERHEAT' : '';
  $('spd').textContent = Math.round(Math.hypot(p.vel.x, p.vel.z) * 3.6);
  $('alt').textContent = p.pos.y.toFixed(1);
  // weapons
  for (const slot of ['R', 'L', 'S']) {
    const w = G.pw[slot], r = wrows[slot]; if (!r) continue;
    let txt = '', k = 0, cls = '';
    if (w.d.type === 'ecan') { txt = 'EN ' + Math.round(p.en); k = p.maxEn ? p.en / p.maxEn : 1; cls = p.en < w.d.cost ? 'reloading' : ''; }
    else if (w.d.type === 'cadence') { const cb = w.combo ? '×' + (1 + w.d.step * w.combo).toFixed(2) : ''; txt = w.cd > 0 ? cb || '·' : ('READY ' + cb).trim(); k = w.cd > 0 ? 1 - w.cd / w.d.rate : 1; cls = w.cd > 0 ? 'reloading' : 'ready'; }
    else if (w.d.mag) {
      if (w.reloadT > 0) { txt = 'RELOAD'; k = 1 - w.reloadT / w.d.reload; cls = 'reloading'; }
      else { txt = w.ammo; k = w.d.type === 'charge' ? w.chargeT / w.d.charge : w.ammo / w.d.mag; }
    } else {
      if (w.beamT > 0) { txt = w.d.type === 'shield' ? 'ACTIVE' : 'FIRE'; k = w.beamT / w.d.dur; }
      else if (w.cd > 0) { txt = w.cd.toFixed(1); k = 1 - w.cd / w.d.cd; cls = 'reloading'; }
      else { txt = 'READY'; k = 1; cls = 'ready'; }
      if (slot === 'S' && w.d.type === 'missile' && w.cd <= 0) txt = `READY ×${Math.max(1, G.locks.length)}`;
      if (w.d.type === 'drones') { const m = G.minis.find((x) => x.owner === G.player); if (m) { txt = 'ACTIVE ' + Math.ceil(m.t); k = m.t / w.d.dur; cls = ''; } }
      if (w.d.type === 'hook' && G.hooks.some((h) => h.owner === G.player && h.slot === slot)) { txt = 'HOOKED'; k = 1; cls = ''; }
      if (w.d.type === 'stasis' && G.stasis.length) { txt = 'STASIS ' + Math.ceil(G.stasis[G.stasis.length - 1].t); k = 1; cls = ''; }
      if (w.d.type === 'smoke' && G.smokes.length) { txt = 'SMOKE ' + Math.ceil(G.smokes[G.smokes.length - 1].t); k = 1; cls = ''; }
      if (w.d.type === 'repair' && G.rbeam && G.rbeam.t > 0) { txt = (G.rbeam.tgt && G.rbeam.tgt.isEnt ? 'DRAIN ' : 'REPAIR ') + G.rbeam.t.toFixed(1); k = G.rbeam.t / w.d.dur; cls = ''; }
      if (w.d.type === 'burner' && G.burn && G.burn.t > 0) { txt = 'BURN ' + G.burn.t.toFixed(1); k = G.burn.t / w.d.dur; cls = ''; }
      if (w.d.type === 'kcap' && G.kcap) { txt = 'CHARGE ' + Math.round(G.kcap.stored) + ' · ' + G.kcap.t.toFixed(1); k = G.kcap.t / w.d.dur; cls = ''; }
      if (w.d.type === 'reflect' && G.refl && G.refl.t > 0) { txt = 'REFLECT ' + G.refl.t.toFixed(1); k = G.refl.t / w.d.dur; cls = ''; }
      if (w.d.type === 'sentry') { const m = G.friends.find((x) => x.isSentry); if (m) { txt = 'SENTRY ' + Math.ceil(m.t); k = m.hp / m.maxHp; cls = ''; } }
      if (w.d.type === 'decoy') { const m = G.friends.find((x) => x.isDecoyObj); if (m) { txt = 'DECOY ' + Math.ceil(m.t); k = m.hp / m.maxHp; cls = ''; } }
    }
    if (G.jam[slot] > 0) { txt = 'LOCKED ' + G.jam[slot].toFixed(1); k = G.jam[slot] / DISARM.jam; cls = 'reloading'; }
    r.am.textContent = txt; r.bar.style.width = (k * 100).toFixed(0) + '%';
    r.d.className = 'wrow ' + cls;
  }
  // rail charge ring
  let ch = 0; for (const s of ['R', 'L']) if (G.pw[s].d.type === 'charge') ch = Math.max(ch, G.pw[s].chargeT / G.pw[s].d.charge);
  $('chargeArc').setAttribute('stroke-dasharray', `${(ch * 188.5).toFixed(1)} 999`);
  // reticle
  const rp = reticlePx(), ret = $('reticle'), cr = $('chargeRing');
  ret.style.left = cr.style.left = rp.x + 'px'; ret.style.top = cr.style.top = rp.y + 'px';
  G.hud.hit = Math.max(0, G.hud.hit - dt); G.hud.kill = Math.max(0, G.hud.kill - dt);
  ret.classList.toggle('hit', G.hud.hit > 0 || G.hud.kill > 0); ret.classList.toggle('kill', G.hud.kill > 0);
  if (G.club) { const ph = G.club.b - Math.floor(G.club.b); ret.style.transform = `scale(${(1 + 0.24 * Math.exp(-Math.max(0, ph) * 7)).toFixed(3)})`; ret.style.filter = G.club.flash > 0 ? 'drop-shadow(0 0 6px #ff4fd8)' : G.club.feverB > 0 ? 'drop-shadow(0 0 5px #60f0ff)' : ''; }   // pulse club: the reticle keeps the beat
  else if (ret.style.transform) { ret.style.transform = ''; ret.style.filter = ''; }
  // lock boxes
  const L = $('locks'); let li = 0;
  for (const e of G.locks) {
    const d = lockPool[li] || poolEl(lockPool, L, 'lock'); li++;
    d.style.display = ''; d.className = 'lock' + (e === G.lockTarget ? ' primary' : '');
    d.style.left = e.sx + 'px'; d.style.top = e.sy + 'px';
    { const now = performance.now(); if (d._tg !== e) { d._tg = e; d._t0 = now; }   // a new lock spins in and snaps tight; the primary breathes
      const k = Math.min(1, (now - d._t0) / 260), q = 1 - k;
      d.style.transform = `rotate(${(45 + 135 * q * q).toFixed(1)}deg) scale(${(k < 1 ? 1 + 1.6 * q * q : e === G.lockTarget ? 1 + 0.06 * Math.sin(now / 130) : 1).toFixed(3)})`;
      d.style.opacity = (0.35 + 0.65 * k).toFixed(2); }
  }
  for (; li < lockPool.length; li++) { lockPool[li].style.display = 'none'; lockPool[li]._tg = null; }
  hudMarks();
  // off-screen markers
  const M = $('marks'); let mi = 0;
  const cx = innerWidth / 2, cy = innerHeight / 2;
  for (const e of G.enemies) {
    if (!e.alive || e.dying) continue;
    _sp.copy(e.c).project(camera);
    const behind = _sp.z > 1;
    let x = _sp.x, y = _sp.y; if (behind) { x = -x; y = -y; }
    if (!behind && Math.abs(x) < 0.95 && Math.abs(y) < 0.92) continue;
    const ang = Math.atan2(-y, x);
    const k = Math.min((innerWidth / 2 - 30) / Math.abs(Math.cos(ang) || 1e-6), (innerHeight / 2 - 30) / Math.abs(Math.sin(ang) || 1e-6));
    const d = markPool[mi] || poolEl(markPool, M, 'mark'); mi++;
    d.style.display = ''; d.className = 'mark' + (e.kind === 'boss' ? ' boss' : e.kind === 'relay' || e.kind === 'aerogen' || e.kind === 'injector' || e.kind === 'dish' || e.kind === 'fab' || e.kind === 'pump' || e.kind === 'bionode' || e.kind === 'courier' || e.kind === 'launcher' || e.kind === 'tower' || e.kind === 'citadel' ? ' obj' : '');
    d.style.left = (cx + Math.cos(ang) * k) + 'px'; d.style.top = (cy + Math.sin(ang) * k) + 'px';
    d.style.transform = `rotate(${ang + Math.PI / 2}rad)`;
  }
  if (G.core && G.core.alive) {   // the core always has an arrow when off-screen
    _sp.copy(G.core.c).project(camera);
    const behind = _sp.z > 1; let x = _sp.x, y = _sp.y; if (behind) { x = -x; y = -y; }
    if (behind || Math.abs(x) > 0.95 || Math.abs(y) > 0.92) {
      const ang = Math.atan2(-y, x), k = Math.min((innerWidth / 2 - 30) / Math.abs(Math.cos(ang) || 1e-6), (innerHeight / 2 - 30) / Math.abs(Math.sin(ang) || 1e-6));
      const d = markPool[mi] || poolEl(markPool, M, 'mark'); mi++;
      d.style.display = ''; d.className = 'mark core'; d.style.left = (cx + Math.cos(ang) * k) + 'px'; d.style.top = (cy + Math.sin(ang) * k) + 'px'; d.style.transform = `rotate(${ang + Math.PI / 2}rad)`;
    }
  }
  for (; mi < markPool.length; mi++) markPool[mi].style.display = 'none';
  let oi = 0;
  { const g = beaconNext(); if (g) { _sp.set(g.x, g.y + 7.5, g.z).project(camera); if (_sp.z < 1 && Math.abs(_sp.x) < 1 && Math.abs(_sp.y) < 1) { const d = objPool[oi] || poolEl(objPool, M, 'objm'); oi++;
    d.style.display = ''; d.className = 'objm'; d.style.left = ((_sp.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _sp.y) / 2 * innerHeight) + 'px'; d.textContent = T_`◇ 信标 ${G.beacon.i + 1} ${Math.round(Math.hypot(g.x - p.pos.x, g.z - p.pos.z))}m`; } } }
  for (const e of G.enemies) {
    if ((e.kind !== 'relay' && e.kind !== 'aerogen' && e.kind !== 'injector' && e.kind !== 'dish' && e.kind !== 'fab' && e.kind !== 'pump' && e.kind !== 'bionode' && e.kind !== 'courier' && e.kind !== 'launcher' && e.kind !== 'tower' && e.kind !== 'citadel') || !e.alive) continue;
    _sp.set(e.pos.x, e.pos.y + (e.kind === 'citadel' ? 22 : e.kind === 'tower' ? 13 : e.kind === 'dish' ? 13 : e.kind === 'injector' ? 14 : e.kind === 'aerogen' ? 8 : e.kind === 'fab' ? 11 : e.kind === 'pump' ? 10 : e.kind === 'bionode' ? 10 : e.kind === 'courier' ? 6 : e.kind === 'launcher' ? 8 : 15.5), e.pos.z).project(camera);
    if (_sp.z > 1 || Math.abs(_sp.x) > 1 || Math.abs(_sp.y) > 1) continue;
    const d = objPool[oi] || poolEl(objPool, M, 'objm'); oi++;
    d.style.display = ''; d.className = 'objm'; d.style.left = ((_sp.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _sp.y) / 2 * innerHeight) + 'px';
    d.textContent = `◆ ${e.kind === 'tower' ? T_('防御塔') : e.kind === 'citadel' ? (e.shielded ? T_('要塞（护盾）') : T_('要塞')) : e.kind === 'dish' ? T_('卫星天线') : e.kind === 'injector' ? T_('注入塔') : e.kind === 'aerogen' ? T_('升力引擎') : e.kind === 'fab' ? T_('制造厂') : e.kind === 'pump' ? T_('潮汐泵') : e.kind === 'bionode' ? T_('菌巢') : e.kind === 'courier' ? T_`数据信使 ${Math.floor(G.courier ? G.courier.up : 0)}%` : e.kind === 'launcher' ? (e.st === 'setup' || e.st === 'fire' ? T_('导弹车（发射中）') : T_('导弹车')) : T_('中继塔')} ${Math.round(e.pos.distanceTo(p.pos))}m`;
  }
  for (const e of G.enemies) {
    if (e.kind !== 'dropship' || !e.alive || !e.cargo) continue;
    _sp.set(e.pos.x, e.pos.y + 4, e.pos.z).project(camera);
    if (_sp.z > 1 || Math.abs(_sp.x) > 1 || Math.abs(_sp.y) > 1) continue;
    const d = objPool[oi] || poolEl(objPool, M, 'objm'); oi++;
    d.style.display = ''; d.className = 'objm foe'; d.style.left = ((_sp.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _sp.y) / 2 * innerHeight) + 'px';
    d.textContent = `▼ ${e.heavy ? T_('重型运输机') : T_('运输机')} ` + (e.st === 'drop' ? T_`投放 ${e.stT.toFixed(1)}s` : e.st === 'down' ? T_('降落中') : `${Math.round(e.pos.distanceTo(p.pos))}m`) + ` · ${Math.ceil(e.hp / e.maxHp * 100)}%`;
  }
  if (G.core && G.core.alive) {
    _sp.set(G.core.pos.x, 17.5, G.core.pos.z).project(camera);
    const dd = G.core.pos.distanceTo(p.pos);
    if (_sp.z < 1 && Math.abs(_sp.x) < 1 && Math.abs(_sp.y) < 1 && dd > 18) {
      const d = objPool[oi] || poolEl(objPool, M, 'objm'); oi++;
      d.style.display = ''; d.className = 'objm core'; d.style.left = ((_sp.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _sp.y) / 2 * innerHeight) + 'px';
      d.textContent = `◆ ${G.core.label} ${Math.round(dd)}m`;
    }
  }
  if (run.capture || run.extract) for (const z of run.zones) {
    const dd = Math.hypot(z.x - p.pos.x, z.z - p.pos.z);
    _sp.set(z.x, 9, z.z).project(camera);
    if (_sp.z > 1 || Math.abs(_sp.x) > 1 || Math.abs(_sp.y) > 1) continue;
    const d = objPool[oi] || poolEl(objPool, M, 'objm'); oi++;
    d.style.display = ''; d.className = 'objm' + (z.own === 'P' || z.kind === 'evac' ? ' core' : z.own === 'E' ? ' foe' : ''); d.style.left = ((_sp.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _sp.y) / 2 * innerHeight) + 'px';
    const pct = Math.floor(z.k * 100);
    d.textContent = z.kind === 'cache' ? T_`◆ 终端 ${z.name} ` + (z.k >= 1 ? T_('已取得') : z.pin ? T_`下载 ${pct}%` : z.k > 0 ? `${pct}%` : '') + (dd > z.R ? ` ${Math.round(dd)}m` : '')
      : z.kind === 'evac' ? T_('◆ 撤离点 ') + (z.pin ? T_`回收 ${pct}%` + (z.ein ? T_(' · 敌机干扰') : '') : `${pct}%`) + (dd > z.R ? ` ${Math.round(dd)}m` : '')
      : `◆ ${z.name} ` + (z.pin && z.ein ? T_('争夺中') : z.pin && z.k < 1 ? T_`占领中 ${Math.round((z.k + 1) * 50)}%` : z.own === 'P' ? T_('己方') : z.own === 'E' ? T_('敌方') : T_('中立')) + (dd > z.R ? ` ${Math.round(dd)}m` : '');
  }
  for (; oi < objPool.length; oi++) objPool[oi].style.display = 'none';
  // hurt vignette
  G.hud.hurt = Math.max(0, G.hud.hurt - dt * 1.2);
  { const F = G.flare, ft = $('flareTag');
    if (F) { const k = F.k; renderer.toneMappingExposure = envBase.exp * (1 + 0.5 * k); sun.intensity = envBase.sun * (1 + 1.1 * k); sky.material.uniforms.top.value.copy(envBase.top).lerp(FLARE_TOP, k * 0.75); }
    const on = F && F.st !== 'calm' && state === 'play' && G.player.alive; ft.style.display = on ? 'block' : 'none';
    if (on) { ft.classList.toggle('safe', !F.exposed); ft.textContent = F.st === 'warn' ? (F.exposed ? T_('☀ 耀斑来袭 · 快进阴影 · SOLAR FLARE') : T_('☀ 耀斑来袭 · 你在阴影里')) : (F.exposed ? T_('☀ 暴露在日光下 · 正在灼烧') : T_('阴影中 · 安全')); } }
  if (G.fog) { scene.fog.near = FOG.near; scene.fog.far += (fogFar() - scene.fog.far) * Math.min(1, dt * 1.5); }
  if (G.lane && state === 'play' && G.player.alive) { const ft = $('flareTag'), L = G.lane;
    const tw = L.towers.filter((t) => t.alive).length;
    let t = T_('友军坦克 ') + L.troops.length + T_(' · 防御塔 ') + tw + '/' + L.towers.length + ' · ' + (tw ? T_('要塞护盾开启') : T_('要塞护盾已瓦解'));
    const o = laneObjective(); if (o && o.kind === 'tower' && !laneEscorted(o) && o.pos.distanceTo(G.player.pos) < 120) t += T_(' · 没有友军坦克在旁，防御塔只受 30% 伤害');
    if (G.veilN) t += ' · ' + G.veilN + T_(' 台敌机隐身中');
    ft.style.display = 'block'; ft.classList.toggle('safe', !tw); ft.textContent = t; }
  if (G.decap && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.decap, R = S.real, P = G.player;
    let t;
    if (!S.found) { const sc = S.ms.filter((m) => m.alive && !m.known && m.scanK > 0).sort((a, b) => b.scanK - a.scanK)[0]; t = T_`🎯 指挥官 ? · 已识破诱饵 ${S.ms.filter((m) => !m.real && m.known).length}/${S.ms.length - 1}` + (sc ? T_` · 扫描 ${Math.round(Math.min(1, sc.scanK) * 100)}%` : ''); }
    else if (R && R.alive) t = R.st === 'board' ? T_`🎯 目标登机中 · ${Math.max(0, R.boardT).toFixed(1)} 秒` : T_`🎯 目标撤离中 · 距运输机 ${Math.round(Math.hypot(S.pad.x - R.pos.x, S.pad.z - R.pos.z))} m` + (S.shipT > 0 ? T_` · 运输机 ${Math.ceil(S.shipT)} 秒后降落` : T_(' · 运输机已降落')) + T_` · 装甲 ${Math.round(R.hp / R.maxHp * 100)}%`;
    else t = T_('🎯 目标已击毁');
    if (G.dazzleT > 0) t = T_('✸ 致盲 · ') + t;
    ft.style.display = 'block'; ft.classList.toggle('safe', !S.found); ft.textContent = t; }
  else if (G.dazzleT > 0 && state === 'play' && G.player.alive) { const ft = $('flareTag'); ft.style.display = 'block'; ft.classList.remove('safe'); ft.textContent = T_`✸ 眩光致盲 · ${G.dazzleT.toFixed(1)} 秒`; }
  if (G.sabot && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.sabot, c = S.charges.slice().sort((a, b) => a.t - b.t)[0];
    let t = T_`⚡ 能源塔 ${S.gens.length - S.done}/${S.gens.length} · 轨道炮 ${Math.ceil(S.t)} 秒`;
    if (c) t += c.k > 0 ? T_` · 炸药被拆 ${Math.round(c.k * 100)}%` : T_` · 炸药 ${Math.ceil(c.t)} 秒后引爆`;
    if (G.camo && G.camo.t > 0) t = T_('👁 隐身中 · ') + t;
    ft.style.display = 'block'; ft.classList.toggle('safe', !(c && c.k > 0) && S.t > 60); ft.textContent = t; }
  else if (G.camo && G.camo.t > 0 && state === 'play' && G.player.alive) { const ft = $('flareTag'); ft.style.display = 'block'; ft.classList.add('safe'); ft.textContent = T_`👁 光学迷彩 · 隐身 ${Math.ceil(G.camo.t)} 秒`; }
  if (G.evac && state === 'play' && G.player.alive) { const ft = $('flareTag'), E = G.evac, S = E.sh;
    let t = T_`🚁 已撤离 ${E.saved}/${EVAC.goal} · 伤亡 ${E.lost}/${EVAC.maxLost} · ` + (S.st === 'load' ? T_('穿梭机登机中') : S.st === 'down' ? T_('穿梭机降落中') : S.st === 'up' ? T_('穿梭机起飞') : T_`穿梭机 ${Math.ceil(S.t)} 秒后到达`);
    if (G.webT > 0) t = T_('🕸 被蛛网粘住 · 急闪挣脱 · ') + t;
    ft.style.display = 'block'; ft.classList.toggle('safe', !(G.webT > 0) && E.lost < EVAC.maxLost - 4); ft.textContent = t; }
  else if (G.webT > 0 && state === 'play' && G.player.alive) { const ft = $('flareTag'); ft.style.display = 'block'; ft.classList.remove('safe'); ft.textContent = T_('🕸 被蛛网粘住 · 移动变慢、无法悬停 · 急闪挣脱'); }
  if (G.ball && state === 'play' && G.player.alive) { const ft = $('flareTag'), B = G.ball, c = B.carrier;
    if (c && c.alive) { ft.style.display = 'block'; ft.classList.remove('safe'); ft.textContent = T_`⚽ 敌方带球 · 再打 ${Math.max(0, Math.ceil(DRIB.fumble * G.diff.hp - c.fum))} 伤害断球 · 或者冲过去撞球`; }
    else if (B.freeze > 0) { ft.style.display = 'block'; ft.classList.add('safe'); ft.textContent = T_`⚽ 你 ${B.score[0]} : ${B.score[1]} 敌 · ${Math.ceil(B.freeze)} 秒后开球`; }
    else ft.style.display = 'none'; }
  if (G.wanted && state === 'play' && G.player.alive) { const ft = $('flareTag'), W = G.wanted;
    const t = T_`🚨 通缉 ${starStr(W.stars)} · ` + (W.ext ? (W.ext.st === 'down' ? T_('穿梭机在等你') : T_('穿梭机正在降落')) : G.desigT > 0 ? T_('◎ 被标定 · 受伤 +25%') : W.inHide ? (W.cooling ? T_('藏身处 · 快速降温') : T_('藏身处 · 仍被看见')) : W.cooling ? T_('脱离视线 · 降温中') : W.seen ? T_('已被发现') : T_`脱离视线 · ${Math.max(0, WANTED.unseen - W.unseenT).toFixed(1)} 秒后降温`);
    ft.style.display = 'block'; ft.classList.toggle('safe', W.cooling || (!!W.ext && W.ext.st === 'down')); ft.textContent = t; }
  else if (G.desigT > 0 && state === 'play' && G.player.alive) { const ft = $('flareTag'); ft.style.display = 'block'; ft.classList.remove('safe'); ft.textContent = T_('◎ 被标定机锁定 · 受到伤害 +25% · 切断视线或打断它'); }
  if (G.sky && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.sky, live = S.shelters.filter((q) => q.alive).length, hp = S.shelters.reduce((a, q) => a + Math.max(0, q.hits), 0);
    const inc = G.enemies.filter((e) => e.kind === 'cruise' && e.alive).length, set = G.enemies.some((e) => e.kind === 'launcher' && e.alive && (e.st === 'setup' || e.st === 'fire'));
    let t = T_`🛡 避难所 ${live}/3 · 完整度 ${hp}/${SKY.hits * 3}`; if (inc) t = T_`🚀 巡航导弹来袭 ×${inc} · ` + t; else if (set) t = T_('⚠ 导弹车正在架设发射架 · ') + t;
    if (G.ciwsL.some((c) => c.me)) t = T_('◎ 近防炮开火中 · ') + t;
    ft.style.display = 'block'; ft.classList.toggle('safe', !inc && !set); ft.textContent = t; }
  if (G.courier && state === 'play' && G.player.alive) { const ft = $('flareTag'), CP = G.courier, c = CP.c, up = Math.floor(CP.up);
    let t = !c.alive ? T_`◎ 情报截获 · 上传停在 ${up}% · 击破「幻影」` : c.st === 'upload' ? (CP.jam ? T_`📡 干扰中！上传 ${up}%（变慢）` : T_`⚠ 信使正在上传 ${up}% · 贴近 24m 干扰`) : T_`📡 数据信使 · 上传 ${up}% · 距你 ${Math.round(Math.hypot(c.pos.x - G.player.pos.x, c.pos.z - G.player.pos.z))}m`;
    if (G.pBurnT > 0) t = T_('🔥 着火！ ') + t;
    ft.style.display = 'block'; ft.classList.toggle('safe', !c.alive || CP.jam || (c.st !== 'upload' && !(G.pBurnT > 0))); ft.textContent = t;
    if (CP.jam && !G.jamSaid) { G.jamSaid = true; showHint(T_('干扰生效 · 上传速度降到 35%'), 2); } }
  if (G.lance && state === 'play' && G.player.alive) { const ft = $('flareTag'), L = G.lance, n = L.dishes.filter((d) => d.alive).length;
    let t = L.hijack ? T_('◎ 轨道炮已夺取 · 光柱在追烧敌机') : L.st === 'idle' ? T_`☀ 轨道激光充能中 · ${Math.ceil(L.t)} 秒` : L.st === 'warn' ? T_('⚠ 光柱即将冲刺！') : L.st === 'drop' ? T_('⚠ 光柱正在你前方落下！') : T_`☀ 轨道激光 · 卫星天线 ${n}/3 · 距你 ${Math.round(Math.hypot(L.x - G.player.pos.x, L.z - G.player.pos.z))}m`;
    if (G.gravOn > 0) t += T_(' · 重力锁定：无法悬停'); if (G.lanceOnYou > 0) t = T_('🔥 被光柱灼烧！ ') + t;
    ft.style.display = 'block'; ft.classList.toggle('safe', L.hijack || (L.st !== 'warn' && !(G.lanceOnYou > 0) && !(G.gravOn > 0))); ft.textContent = t; G.lanceOnYou = Math.max(0, (G.lanceOnYou || 0) - 0.05);
    if (G.gravOn > 0 && !G.gravSaid) { G.gravSaid = true; showHint(T_('重力锁（紫色力场）里推进器无法悬停、冲刺变慢 · 击毁它或离开力场'), 4); } }
  if (G.beacon && state === 'play' && G.player.alive) { const ft = $('flareTag'), B = G.beacon;
    let t = B.done ? T_`⏱ ${B.t.toFixed(1)} 秒 · 击破「幻影」` : B.i === 0 ? T_`⏱ 飞过第一道信标门开始计时 · 起始 ${BEACON.t0} 秒` : T_`⏱ ${B.t.toFixed(1)} 秒 · 信标 ${B.i}/${BEACON.total}`;
    const tur = G.enemies.filter((e) => e.built && e.alive).length; if (tur) t += T_` · 焊接炮台 ${tur}`;
    ft.style.display = 'block'; ft.classList.toggle('safe', B.flash > 0 || B.t > 20); ft.textContent = t; }
  if (G.fort && state === 'play' && G.player.alive) { const ft = $('flareTag'), F = G.fort, h = F.here, P = G.player;
    const n = F.pads.filter((q) => q.tur).length, hk = F.pads.filter((q) => q.tur && q.tur.hackT > 0).length;
    let t = T_('工事点 ') + F.pts + T_(' · 炮台 ') + n + '/' + F.pads.length;
    if (h) { const a = padAction(h), nm = a ? (a.kind === 'build' ? T_('建造') : a.kind === 'up' ? T_('升级') : T_('维修')) : ''; t += a ? (a.cost <= F.pts ? ' · ' + nm + T_('中 ') + Math.round(h.k * 100) + '%' : ' · ' + nm + T_('需要 ') + a.cost + T_(' 点')) : h.tur && h.tur.hackT > 0 ? T_(' · 炮台被劫持') : T_(' · 炮台已满级'); }
    else if (fortGoal(P.pos.x, P.pos.z)) t += T_(' · 可施工（雷达上的蓝框）');
    if (hk) t += ' · ' + hk + T_(' 座被劫持');
    ft.style.display = 'block'; ft.classList.toggle('safe', !hk); ft.textContent = t; }
  if (G.salv && state === 'play' && G.player.alive) { const ft = $('flareTag'), P = G.player, S = G.salv, pd = S.pad;
    const a = Math.atan2(-(pd.x - P.pos.x), -(pd.z - P.pos.z)) - cam.yaw, rel = ((a % 6.2832) + 9.4248) % 6.2832 - 3.1416, arr = Math.abs(rel) < 0.4 ? '↑' : Math.abs(rel) > 2.7 ? '↓' : rel > 0 ? '←' : '→';
    let t = T_('携带 ') + S.carried + '/' + SALV.carry + T_(' · 回收台 ') + arr + ' ' + Math.round(Math.hypot(pd.x - P.pos.x, pd.z - P.pos.z)) + T_(' m · 已交 ') + S.delivered + '/' + run.quota;
    if (S.cores.length) t += T_(' · 地上 ') + S.cores.length + T_(' 个'); if (S.lost) t += T_(' · 被抢走 ') + S.lost;
    ft.style.display = 'block'; ft.classList.toggle('safe', S.carried < 3); ft.textContent = t; }
  if (G.depot && state === 'play' && G.player.alive) { const ft = $('flareTag'), P = G.player, D = G.depot, c = nearestCharge(P.pos.x, P.pos.z);
    let t = T_('油罐 ') + D.tanks.filter((k) => k.alive).length + '/' + D.tanks.length + ' · ' + D.tanks.map((k) => k.alive ? Math.ceil(k.hp / k.maxHp * 100) + '%' : '×').join(' ');
    if (c) { const a = Math.atan2(-(c.x - P.pos.x), -(c.z - P.pos.z)) - cam.yaw, rel = ((a % 6.2832) + 9.4248) % 6.2832 - 3.1416, arr = Math.abs(rel) < 0.4 ? '↑' : Math.abs(rel) > 2.7 ? '↓' : rel > 0 ? '←' : '→'; t += T_(' · 炸药 ') + arr + ' ' + Math.round(Math.hypot(c.x - P.pos.x, c.z - P.pos.z)) + ' m · ' + Math.ceil(c.t) + T_(' 秒') + (D.charges.length > 1 ? T_('（共 ') + D.charges.length + T_(' 枚）') : '') + (c.k > 0 ? T_(' · 拆除中 ') + Math.round(c.k * 100) + '%' : ''); }
    ft.style.display = 'block'; ft.classList.toggle('safe', !c); ft.textContent = t; }
  if (G.fog && state === 'play' && G.player.alive) { const ft = $('flareTag'), P = G.player; let L = null, bd = 1e9; for (const l of G.fog.lamps) if (!l.lit) { const dd = Math.hypot(l.x - P.pos.x, l.z - P.pos.z); if (dd < bd) { bd = dd; L = l; } }
    let t = T_('雾灯 ') + G.fog.lit + '/' + G.fog.lamps.length;
    if (L) { const a = Math.atan2(-(L.x - P.pos.x), -(L.z - P.pos.z)) - cam.yaw, rel = ((a % 6.2832) + 9.4248) % 6.2832 - 3.1416, arr = Math.abs(rel) < 0.4 ? '↑' : Math.abs(rel) > 2.7 ? '↓' : rel > 0 ? '←' : '→'; t += T_(' · 最近未点亮 ') + arr + ' ' + Math.round(bd) + ' m' + (L.k > 0 ? T_(' · 点亮中 ') + Math.round(L.k * 100) + '%' : ''); }
    ft.style.display = 'block'; ft.classList.toggle('safe', !L); ft.textContent = t;
    if (!G.fogSaid && run.t > 2) { G.fogSaid = true; showHint(T_('浓雾 · 雷达只能看到 40 m 内和刚开过火的敌机 · 去雾灯旁站 3 秒点亮它'), 5); } }
  if (G.supply && state === 'play' && G.player.alive) { const ft = $('flareTag'), P = G.player, c = nearestCrate(P.pos.x, P.pos.z, 400); let t = '';
    if (G.pBoostT > 0) t = T_('伤害强化 ') + G.pBoostT.toFixed(0) + T_(' 秒');
    if (c) { const dx = c.x - P.pos.x, dz = c.z - P.pos.z, a = Math.atan2(-dx, -dz) - cam.yaw, rel = ((a % 6.2832) + 9.4248) % 6.2832 - 3.1416, arr = Math.abs(rel) < 0.4 ? '↑' : Math.abs(rel) > 2.7 ? '↓' : rel > 0 ? '←' : '→'; t = (t ? t + ' · ' : '') + T_('补给箱 ') + arr + ' ' + Math.round(Math.hypot(dx, dz)) + ' m' + (c.st === 'fall' ? T_(' · 降落中') : ''); }
    else if (G.supply.crates.some((k) => k.st === 'carried')) t = (t ? t + ' · ' : '') + T_('补给箱被抢夺机抓走了');
    ft.style.display = t ? 'block' : 'none'; ft.classList.toggle('safe', G.pBoostT > 0); if (t) ft.textContent = t; }
  if (G.traffic && state === 'play' && G.player.alive) { const ft = $('flareTag'), n = G.leechOn || 0; ft.style.display = n ? 'block' : 'none'; ft.classList.remove('safe'); if (n) ft.textContent = T_('寄生体 ×') + n + T_(' · 正在吸能 · 急闪（Shift）甩掉'); }
  { const T = G.thunder, ft = $('flareTag');
    if (T && state === 'play' && G.player.alive) { const P = G.player, L = T.lock, cov = rodCover(P.pos.x, P.pos.z), high = P.pos.y - groundAt(P.pos.x, P.pos.z, P.pos.y + 1) > THUNDER.hov;
      let txt = '', safe = false;
      if (L && L.isP) txt = T_('⚡ 雷击锁定 ') + Math.max(0, L.t).toFixed(1) + T_(' s · 落地或进入避雷塔圈'); else if (high && cov) { txt = T_('⚡ 避雷塔保护中'); safe = true; } else if (high) txt = T_('⚡ 高空暴露 · 会被雷击锁定');
      ft.style.display = txt ? 'block' : 'none'; ft.classList.toggle('safe', safe); ft.textContent = txt; } }
  if (G.maze && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.maze, P = G.player;
    let t = S.t <= MAZE.warn ? T_`▦ 墙体换位 ${Math.max(0, S.t).toFixed(1)} 秒 · 避开黄色条纹` : T_`▦ 升降墙 · ${Math.ceil(S.t)} 秒后换位`, safe = S.t > MAZE.warn;
    if (G.canopyOn > 0) { t = T_('⚠ 激光天幕灼烧中 · 降到 11 m 以下'); safe = false; } else if (P.pos.y > MAZE.burnAt - 2.5) { t = T_('⚠ 接近激光天幕 · ') + t; safe = false; }
    ft.style.display = 'block'; ft.classList.toggle('safe', safe); ft.textContent = t; }
  if (G.glad && state === 'play' && G.player.alive) { const ft = $('flareTag'), A = G.glad, h = Math.round(A.h), nb = Math.round(A.h / 10);
    ft.style.display = 'block';
    const bar = '▮'.repeat(nb) + '▯'.repeat(10 - nb), msg = run.hypeMsgT > 0 ? ` · ${run.hypeMsg}` : '';
    if (A.zeroAcc > 0.4) { ft.classList.remove('safe'); ft.textContent = T_`👎 冷场 · ${Math.max(0, GLAD.zeroT - A.zeroAcc).toFixed(1)} 秒后被轰下台 · 快去击杀`; }
    else if (A.h >= GLAD.frenzy) { ft.classList.add('safe'); ft.textContent = T_`🔥 全场沸腾 ${h}% ${bar} · 伤害 ×${GLAD.fdmg}${msg}`; }
    else if (A.h <= GLAD.booed) { ft.classList.remove('safe'); ft.textContent = T_`👎 喝倒彩 ${h}% ${bar}${msg}`; }
    else { ft.classList.add('safe'); ft.textContent = T_`👏 人气 ${h}% ${bar}${msg}`; } }
  if (G.turf && state === 'play' && G.player.alive) { const ft = $('flareTag'), [a, b] = turfShare(), A = Math.round(a * 100), B = Math.round(b * 100), on = G.player.grounded ? turfAt(G.player.pos.x, G.player.pos.z) : 0;
    const nb = Math.round(a / Math.max(0.001, a + b) * 10), bar = '▮'.repeat(nb) + '▯'.repeat(10 - nb), tl = mmss(Math.max(0, TURF.dur - run.tfC)) + (G.turf.mul > 1 ? T_(' · 涂装 ×1.5') : '');
    ft.style.display = 'block';
    if (on === 2) { ft.classList.remove('safe'); ft.textContent = T_`⚠ 踩在洋红上 · 减速掉装甲 · 青 ${A}% ${bar} 洋 ${B}% · ${tl}`; }
    else { ft.classList.add('safe'); ft.textContent = T_`🎨 青 ${A}% ${bar} 洋 ${B}% · ${tl}${on === 1 ? T_(' · 青色加速中') : ''}`; } }
  if (G.atom && state === 'play' && G.player.alive) { const ft = $('flareTag'), A = G.atom, vk = Math.min(A.dose, ATOM.vulnCap) / ATOM.vulnK;
    ft.style.display = 'block';
    const dz = T_`辐射 ${Math.round(A.dose)} rad` + (vk > 0.01 ? T_` · 受伤 ×${(1 + vk).toFixed(2)}` : '');
    if (A.dose > ATOM.sick) { ft.classList.remove('safe'); ft.textContent = T_`☢ 辐射病 ${Math.round(A.dose)} rad · 去洗消台`; }
    else if (A.at && A.at.cont) { ft.classList.remove('safe'); ft.textContent = T_`⚠ 冷却泵附近有敌机 · 清掉它们才能继续重启 · ${dz}`; }
    else if (A.at) { ft.classList.add('safe'); ft.textContent = T_`🔧 重启冷却泵 ${Math.floor(A.at.k * 100)}% · ${dz}`; }
    else if (A.pads.some((d) => d.on)) { ft.classList.add('safe'); ft.textContent = T_`🚿 洗消中 · ${dz}`; }
    else if (A.rate > 0) { ft.classList.remove('safe'); ft.textContent = T_`☢ 辐射区 +${A.rate.toFixed(1)}/秒 · ${dz}`; }
    else { ft.classList.add('safe'); ft.textContent = T_`☢ 堆芯 ${Math.floor(A.heat)}% · ${dz}`; } }
  if (G.bio && state === 'play' && G.player.alive) { const ft = $('flareTag'), B = G.bio, P = G.player;
    ft.style.display = 'block';
    if (P.creepMul < 1) { ft.classList.remove('safe'); ft.textContent = T_('⚠ 站在菌毯上 · 减速并掉装甲 · 跳起来'); }
    else if (B.touch) { ft.classList.remove('safe'); ft.textContent = T_`⚠ 菌毯正在侵蚀净化塔 ×${B.touch}`; }
    else if (B.down >= B.nodes.length) { ft.classList.add('safe'); ft.textContent = T_('🧬 菌毯正在退去'); }
    else { const sd = G.enemies.filter((e) => e.kind === 'seeder' && e.alive && !e.dying).length, tm = G.enemies.filter((e) => e.kind === 'tumor' && e.alive && !e.dying).length; ft.classList.add('safe'); ft.textContent = T_`🧬 播种者 ${sd} · 菌瘤 ${tm}`; } }
  if (G.tsu && state === 'play' && G.player.alive) { const ft = $('flareTag'), T = G.tsu, P = G.player, eta = tsuEta();
    ft.style.display = 'block';
    if (inWave(P.pos)) { ft.classList.remove('safe'); ft.textContent = T_('⚠ 被巨浪卷走 · 往上飞出浪头'); }
    else if (eta === null) { ft.classList.add('safe'); ft.textContent = T.down >= 3 ? T_('🌊 海面已平息') : T_('🌊 巨浪已经过去'); }
    else if (eta < 12) { ft.classList.remove('safe'); ft.textContent = T_`⚠ 巨浪 ${eta.toFixed(1)} 秒后到达 · 升到 ${T.h} m 以上或上屋顶`; }
    else { ft.classList.add('safe'); ft.textContent = T_`🌊 下一道巨浪 ${Math.ceil(eta)} 秒 · 浪高 ${T.h} m`; } }
  if (G.factory && state === 'play' && G.player.alive) { const ft = $('flareTag'), P = G.player;
    const pr = G.presses.find((q) => (q.st === 'warn' || q.st === 'drop') && Math.abs(P.pos.x - q.x) < FACT.plate + 2 && Math.abs(P.pos.z - q.z) < FACT.plate + 2);
    const bt = G.belts.find((b) => Math.abs(P.pos.z - b.z) < FACT.half && Math.abs(P.pos.x) < FACT.len / 2);
    if (pr) { ft.style.display = 'block'; ft.classList.remove('safe'); ft.textContent = T_('⚠ 液压机即将砸下 · 离开红色区域'); }
    else if (bt && P.grounded) { ft.style.display = 'block'; ft.classList.add('safe'); ft.textContent = bt.dir > 0 ? T_('▶ 传送带 · 向东推送') : T_('◀ 传送带 · 向西推送'); }
    else ft.style.display = 'none'; }
  $('spotTag').style.display = G.spotT > 0 && G.player.alive && state === 'play' ? 'block' : 'none';
  if (G.hf && state === 'play' && G.player.alive) { const ft = $('flareTag'), F = G.hf; let t;
    if (!F.h) t = run.breakT > 0 ? T_`💣 整备中 · 炸弹已炸毁 ${F.kills} 台` : T_`💣 下一枚炸弹 ${Math.max(0, F.next).toFixed(1)} 秒 · 已炸毁 ${F.kills} 台`;
    else if (F.h === 'P') t = T_`💣 炸弹在你身上 · ${F.t.toFixed(1)} 秒 · 贴近敌机 7 m 传出去${F.cool > 0 ? T_(' · 刚接手') : F.passK > 0 ? T_(' · 传递中…') : ''}`;
    else t = T_`💣 炸弹在${F.h.kind === 'boss' || F.h.kind === 'raider' ? T_('头目') : T_('敌机')}身上 · ${F.t.toFixed(1)} 秒 · 离你 ${Math.round(F.h.c.distanceTo(G.player.pos))} m${F.h.bubbled ? T_(' · 被泡住了') : T_(' · 别让它靠近')}${F.h.kind === 'boss' || F.h.kind === 'raider' ? '' : T_(' · 炸弹护体：只吃 25% 伤害')}`;
    ft.style.display = 'block'; ft.classList.toggle('safe', F.h !== 'P'); ft.textContent = t; }
  if (G.beast && G.beast.alive && state === 'play' && G.player.alive) { const ft = $('flareTag'), B = G.beast, nv = B.vents.filter((v) => v.alive).length, on = behAboard(G.player);
    ft.style.display = 'block'; ft.classList.toggle('safe', !(B.warnT > 0)); ft.textContent = (B.warnT > 0 ? T_('⚠ 甩背！跳起来 · ') : '') + (B.phase === 1 ? T_`🐢 排气口 ${nv}/4` : T_('🐢 核心暴露')) + (on ? T_(' · 在龟背上') : T_(' · 飞上龟背')) + T_` · 被甩 ${B.bucked}` + (B.rideT >= 1 ? T_` · 骑乘 ${Math.floor(B.rideT)} 秒` : ''); }
  if (G.tl && state === 'play' && G.player.alive) { const ft = $('flareTag'), T = G.tl, left = Math.max(0, TLOOP.len - T.t), live = T.cores.filter((c) => c.alive), low = live.length ? Math.min(...live.map((c) => c.hp / c.maxHp)) : 0;
    ft.style.display = 'block'; ft.classList.toggle('safe', left > TLOOP.warn); ft.textContent = T_`⏳ 回卷 ${left.toFixed(1)} 秒 · 回声 ${T.ghosts.length}/${TLOOP.max} · 时序锚 ${live.length}/3` + (live.length ? T_` · 最低 ${Math.round(low * 100)}%` : '') + (T.para ? T_` · 悖论 ${T.para}` : '') + (G.lagT > 0 ? T_(' · ⌛ 迟滞') : ''); }
  if (G.heat && state === 'play' && G.player.alive) { const ft = $('flareTag'), H = G.heat, h = Math.round(H.h), k = Math.round(H.h / 10), live = H.furn.filter((f) => f.alive).length;
    ft.style.display = 'block'; ft.classList.toggle('safe', H.h < HEATW.hot && !(H.lockT > 0)); ft.textContent = (H.lockT > 0 ? T_`🔥 过热！武器锁死 ${H.lockT.toFixed(1)} 秒` : T_`🌡 热量 ${'▮'.repeat(k)}${'▯'.repeat(10 - k)} ${h}` + (H.h > HEATW.hot ? T_(' · 受伤 +15%') : '')) + (H.inPool ? T_(' · ❄ 冷却中') : H.shade && !H.calm ? T_(' · 阴影') : '') + T_` · 熔炉 ${live}/3 · 过热 ${H.overs}`; }
  if (G.nem && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.nem, N = S.ent, nd = N && N.alive ? Math.round(N.pos.distanceTo(G.player.pos)) : 0;
    ft.style.display = 'block'; ft.classList.toggle('safe', !N || !N.alive || nd > 40 || !N.shield); ft.textContent = (S.ext ? T_`⚡ 抽取电池 ${Math.min(100, Math.floor(S.ext.k / NEM.cellT * 100))}% · ` : '') + T_`🔋 电池 ${S.got}/5 · 陷阱 ${S.fired ? T_('已触发') : S.armed ? T_('已充能 → 引它进圈') : T_('未充能')} · ` + (N && N.alive ? T_`追猎者 ${N.shield ? T_('护盾') : N.st === 'trap' ? T_('被困 ×1.5') : T_('易伤')} ${nd} m · 被抓 ${S.claws}` : N ? T_('追猎者已击毁') : T_`追猎者 ${Math.ceil(Math.max(0, run.nemT))} 秒后出现`); }
  if (G.aer && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.aer, k = S.decks.filter((D) => !D.dead).length, sl = G.player.slamT > 0;
    ft.style.display = 'block'; ft.classList.toggle('safe', !sl); ft.textContent = (sl ? T_('⬇ 被拍下！无法推进 · ') : '') + T_`🛸 升力引擎 ${k}/4 · 平台坠落 ${S.dropped} · 砸毁 ${S.crushed} · 被拍下 ${S.slams}`; }
  if (G.bh && state === 'play' && G.player.alive) { const ft = $('flareTag'), B = G.bh, d = Math.hypot(G.player.pos.x - BH.x, G.player.pos.z - BH.z);
    ft.style.display = 'block'; ft.classList.toggle('safe', B.st !== 'live' || d > 60); ft.textContent = B.st === 'live' ? T_`⚫ 黑洞 视界 ${B.R.toFixed(1)} m · 引力 ×${B.K.toFixed(2)} · 注入塔 ${B.inj.filter((e) => e.alive).length}/4 · 吞噬 ${B.eaten}` : T_`⚫ 黑洞已坍缩 · 吞噬 ${B.eaten}`; }
  if (G.ctf && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.ctf, st = (f) => f.st === 'home' ? T_('在家') : f.st === 'carried' ? (f.carrier === G.player ? T_('在你手上') : T_('被夺走')) : T_`落地 ${Math.ceil(f.dropT)} 秒`;
    ft.style.display = 'block'; ft.classList.toggle('safe', S.flags.P.st === 'home'); ft.textContent = S.grabK > 0.02 ? T_`🚩 拔旗中 ${Math.round(S.grabK * 100)}% · 留在旗旁` : T_`🚩 夺旗 ${S.caps}/${CTF.need} · 失守 ${S.lost}/${CTF.foeNeed} · 我方旗${st(S.flags.P)} · 敌旗${st(S.flags.E)}`; }
  if (G.polar && state === 'play' && G.player.alive) { const ft = $('flareTag'), S = G.polar;
    const w = S.pause ? '' : S.warned ? T_` · ⚡ 极性波 ${Math.max(0, S.waveT).toFixed(1)} 秒` : T_` · 翻转 ${Math.ceil(S.waveT)} 秒`;
    ft.style.display = 'block'; ft.classList.toggle('safe', S.p === 'B'); ft.textContent = T_`${S.p === 'R' ? T_('🔴 红') : T_('🔵 蓝')}极性 · X 切换 · 已吸收 ${S.abs}${w}`; }
  if (G.blackout && state === 'play' && G.player.alive) { const ft = $('flareTag'), B = G.blackout, on = B.subs.find((s) => s.stand && !s.lit);
    ft.style.display = 'block'; ft.classList.toggle('safe', B.final || (!!on && !on.contested));
    ft.textContent = B.final ? T_('◢ 全城复电 · 击破「暴君」') : on ? (on.contested ? T_('◢ 附近有地面敌机 · 供电暂停') : T_`◢ 恢复供电 ${Math.round(on.k * 100)}%`) : B.lampOffT > 0 ? T_('◢ 头灯被干扰') : T_`◢ 供电 ${B.litN || 0}/5`; }
  if (G.topple && state === 'play' && G.player.alive) { const ft = $('flareTag'), T = G.topple, up = T.towers.filter((t) => t.st !== 'down'), p0 = G.player.pos;
    let n = null, nd = 1e9; for (const t of up) { const d = Math.hypot(t.x - p0.x, t.z - p0.z); if (d < nd) { nd = d; n = t; } }
    ft.style.display = 'block'; ft.classList.toggle('safe', !n || n.left > 1); ft.textContent = n ? (n.st === 'up' ? T_`◢ 高塔 ${up.length}/4 · 最近的塔支柱 ${n.left}/4` : T_('◢ 高塔正在倒塌')) : T_('◢ 四塔尽倒 · 击破「暴君」'); }
  if (G.lens && state === 'play' && G.player.alive) { const ft = $('flareTag'), L = G.lens, live = L.gens.filter((g) => g.alive).length, g = L.gen >= 0 ? L.gens[L.gen] : null;
    ft.style.display = 'block'; ft.classList.toggle('safe', !!g); ft.textContent = (L.ph === 'on' ? T_`◈ 光束 ${Math.ceil(L.t)} 秒` : T_`◇ 冷却 ${Math.ceil(L.t)} 秒`) + ' · ' + (live ? (g ? T_`正在灼烧发生器 ${Math.max(0, Math.round(g.hp / g.maxHp * 100))}%` : T_('光路没接到发生器')) + T_` · 发生器 ${live}/3` : T_('光束照样能烧「暴君」')); }
  { const ft = $('flareTag'), on = G.scramT > 0 && state === 'play' && G.player.alive, cur = ft.textContent.startsWith('⇄') ? ft.textContent.replace(/^⇄[^·]*·\s?/, '') : ft.textContent;
    if (on) { ft.style.display = 'block'; ft.classList.remove('safe'); ft.textContent = T_`⇄ 方向反转 ${G.scramT.toFixed(1)} 秒 · ${cur}`; }
    else if (ft.textContent.startsWith('⇄')) { if (cur) ft.textContent = cur; else ft.style.display = 'none'; } }
  { const sc = $('scram'); if (sc) sc.style.opacity = G.scramT > 0 && state === 'play' ? (0.3 + 0.45 * Math.min(1, G.scramT)).toFixed(3) : '0'; }
  { const dz = $('dazzle'); if (dz) { const k = G.dazzleT > 0 && state === 'play' ? Math.min(1, G.dazzleT / DAZZ.blind) : 0; dz.style.opacity = k > 0 ? (0.25 + 0.72 * Math.pow(k, 0.6)).toFixed(3) : '0'; } }
  { const gl = $('glare'), on = MISSIONS[cfg.mission].glare && state === 'play';
    if (!on) gl.style.opacity = 0; else { camera.getWorldDirection(_glv); const k = Math.max(0, (_glv.dot(SUN_DIR) - 0.72) / 0.28); _glp.copy(camera.position).addScaledVector(SUN_DIR, 600).project(camera);
      gl.style.opacity = (k * k * 0.9).toFixed(3); gl.style.background = `radial-gradient(circle at ${(_glp.x * 50 + 50).toFixed(1)}% ${(50 - _glp.y * 50).toFixed(1)}%, rgba(255,252,240,0.98) 0%, rgba(255,246,222,0.6) 16%, rgba(255,240,210,0.12) 45%, rgba(255,240,210,0) 70%)`; } }
  { const wt = $('windTag'); const on = WIND.on && state === 'play'; wt.style.display = on ? 'block' : 'none';
    if (on) { if (G.windShiftT > 0) G.windShiftT -= 1 / 60; const sh = G.windShiftT > 0, a = sh ? WIND.next : WIND.a; wt.classList.toggle('shift', sh);
      const wx = Math.cos(a), wz = Math.sin(a), fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
      const sx = wx * rx + wz * rz, sy = -(wx * fx + wz * fz); wt.lastChild.style.transform = 'rotate(' + Math.atan2(sx, -sy).toFixed(2) + 'rad)'; } }
  $('frostVig').style.opacity = G.player.alive && state === 'play' ? (G.frozenT > 0 ? 0.95 : Math.min(0.8, G.pChill * 0.8)).toFixed(2) : '0';
  $('acidVig').style.opacity = G.inAcid && G.player.alive ? (0.55 + Math.sin(performance.now() / 160) * 0.08).toFixed(2) : '0';
  if (G.inAcid && !G.acidSaid) { G.acidSaid = true; showHint(T_('酸雾 · 雾里每秒腐蚀装甲 · 离开绿色雾区（敌机进去也会被腐蚀）'), 4); }
  $('stormVig').style.opacity = run.ring && run.ring.out > 0 && G.player.alive ? Math.min(0.9, 0.4 + run.ring.out / 40 + Math.sin(performance.now() / 140) * 0.06).toFixed(2) : '0';
  $('hurt').style.opacity = Math.min(0.9, G.hud.hurt + (hpK < 0.25 ? 0.25 + Math.sin(performance.now() / 180) * 0.1 : 0)).toFixed(2);
  // waves / boss
  if (run.range && G.range) { $('waveTitle').textContent = 'FIRING RANGE'; $('waveSub').textContent = rangeSub(); }
  else if (run.wave >= 0) {
    $('waveTitle').textContent = curWave().title;
    const left = G.enemies.filter((e) => e.alive).length;
    const rl = G.enemies.filter((e) => e.kind === 'relay' && e.alive).length;
    $('waveSub').textContent = G.gorge ? gorgeStatus() : G.scorp && scorpStatus() ? scorpStatus() : run.breakT > 0 ? T_('整备中…') : run.blackout && G.blackout ? (G.blackout.final ? T_('击破「暴君」') : T_`恢复供电 · ${G.blackout.litN || 0}/5 · 敌机 ${left}`) : run.topple && G.topple ? (G.topple.towers.some((t) => t.st !== 'down') ? T_`推倒高塔 · ${G.topple.towers.filter((t) => t.st !== 'down').length}/4 · 敌机 ${left}` : T_('击破「暴君」')) : run.lens && G.lens ? (G.lens.gens.some((g) => g.alive) ? T_`折光摧毁发生器 · ${G.lens.gens.filter((g) => g.alive).length}/3 · 敌机 ${left}` : T_('击破「暴君」')) : run.beh && G.beast ? (G.beast.alive ? (G.beast.phase === 1 ? T_`摧毁排气口 · ${G.beast.vents.filter((v) => v.alive).length}/4 · 敌机 ${left}` : T_('打爆巨龟核心')) : T_('巨龟倒下了')) : run.tloop && G.tl ? (G.tl.cores.some((c) => c.alive) ? T_`摧毁时序锚 · ${G.tl.cores.filter((c) => c.alive).length}/3 · 敌机 ${left}` : T_('击破「镜像」')) : run.ball && G.ball ? T_`比分 你 ${G.ball.score[0]} : ${G.ball.score[1]} 敌 · 先进 ${BALL.need} 球` + (G.ball.freeze > 0 ? T_` · ${Math.ceil(G.ball.freeze)} 秒后开球` : G.ball.carrier ? T_(' · 敌方带球！') : '') : run.wanted && G.wanted ? (G.wanted.ext ? (G.wanted.ext.st === 'in' ? T_`穿梭机 ${Math.ceil(G.wanted.ext.t)} 秒后降落` : T_`站上停机坪登机 ${Math.round(G.wanted.ext.boardT / WANTED.board * 100)}%`) : T_`赏金 ${Math.floor(G.wanted.bounty)}/${WANTED.need} · 通缉 ${starStr(G.wanted.stars)}`) + T_` · 敌机 ${left}` : run.hill && G.hill ? T_`王座 你 ${Math.floor(G.hill.ps)} : 敌 ${Math.floor(G.hill.es)} · ${G.hill.state === 'P' ? T_('占领中') : G.hill.state === 'E' ? T_('敌方占领') : G.hill.state === 'C' ? T_('争夺中') : T_('无人')} · ${Math.ceil(G.hill.t)} 秒后转移` : run.liberate && G.jail ? (G.jail.opened < JAIL.cages.length ? T_`解放牢笼 ${G.jail.opened}/${JAIL.cages.length} · 友军 ${G.jail.allies.filter((a) => !a.held && a.mech && a.mech.alive).length} · 敌机 ${left}` : T_('击破「暴君」')) : run.heatwave && G.heat ? (G.heat.furn.some((f) => f.alive) ? T_`摧毁太阳能熔炉 · ${G.heat.furn.filter((f) => f.alive).length}/3 · 敌机 ${left}` : T_('击破「暴君」')) : run.hunted && G.nem ? (G.nem.got < 5 ? T_`收集能量电池 · ${G.nem.got}/5` : !G.nem.fired ? T_('把追猎者引进中央陷阱') : T_('击毁追猎者')) : run.aerie && G.aer ? (G.aer.decks.some((D) => !D.dead) ? T_`摧毁升力引擎 · ${G.aer.decks.filter((D) => !D.dead).length}/4 · 敌机 ${left}` : T_('击破「幻影」')) : run.singularity && G.bh ? (G.bh.st === 'live' ? T_`摧毁注入塔 · ${G.bh.inj.filter((e) => e.alive).length}/4 · 敌机 ${left}` : T_('击破「暴君」')) : run.ctf && G.ctf ? (G.ctf.flags.P.st === 'carried' ? T_('你的旗被夺走 · 击毁携旗的迅猛机') : G.ctf.flags.P.st === 'dropped' ? T_('把落地的旗送回基地') : G.ctf.flags.E.carrier === G.player ? T_('把敌旗带回你的基地') : T_`去敌方基地夺旗 · ${G.ctf.caps} / ${CTF.need}`) : run.hf && G.hf && G.hf.h === 'P' ? T_('把炸弹传给敌机') : run.hf && G.hf && G.hf.h ? T_('别让带炸弹的敌机靠近') : run.turf && G.turf ? (run.tfBoss && G.boss && G.boss.alive ? T_('击败「暴君」· 守住地盘') : T_('涂得比敌人多 · 先打喷涂车')) : run.glad && G.glad ? (run.gRound < 0 || run.gBreak ? T_`下一轮 ${Math.max(0, Math.ceil(run.gT))} 秒后开始` : run.gRound >= 4 ? T_('击败冠军「暴君」') : T_`第 ${run.gRound + 1}/5 轮 · 剩余 ${G.enemies.filter((e) => e.alive && !e.dying).length + run.gq.length}`) : run.meltdown && G.atom ? (G.atom.fixed < G.atom.pumps.length ? T_`冷却泵 ${G.atom.fixed}/${G.atom.pumps.length} · 堆芯 ${Math.floor(G.atom.heat)}%` : T_('击破「暴君」')) : run.creep && G.bio ? (G.bio.nodes.some((f) => f.alive) ? T_`菌巢 ${G.bio.nodes.filter((f) => f.alive).length}/3` + (G.bio.touch ? T_` · 菌毯侵蚀净化塔 ×${G.bio.touch}` : '') : T_('击破「暴君」')) : run.tsunami && G.tsu ? (G.tsu.pumps.some((f) => f.alive) ? T_`潮汐泵 ${G.tsu.pumps.filter((f) => f.alive).length}/3 · 浪高 ${G.tsu.h} m` : T_('击破「暴君」')) : run.factory && G.factory ? (G.factory.fabs.some((f) => f.alive) ? T_`制造厂 ${G.factory.fabs.filter((f) => f.alive).length}/3` : T_('击破「暴君」')) : run.decap && G.decap ? (!G.decap.found ? T_`扫描指挥官 · 诱饵 ${G.decap.ms.filter((m) => !m.real && m.known).length}/3` : T_('在登机前击毁指挥官')) : run.sabot && G.sabot ? (G.boss && G.boss.alive ? T_('击破「幻影」') : T_`能源塔 ${G.sabot.gens.length - G.sabot.done}/${G.sabot.gens.length} · 轨道炮 ${Math.ceil(G.sabot.t)} 秒`) : run.rescue && G.evac ? (G.boss && G.boss.alive ? T_`撤离 ${G.evac.saved}/${EVAC.goal} · 击破「暴君」` : T_`撤离 ${G.evac.saved}/${EVAC.goal} · 伤亡 ${G.evac.lost}/${EVAC.maxLost}`) : run.sky && G.sky ? (run.skyBreak > 0 ? T_('下一波即将到来…') : T_`第 ${run.skyW}/3 波 · 导弹车 ${G.enemies.filter((e) => e.kind === 'launcher' && e.alive).length}`) : run.pursuit && G.courier ? (G.courier.c.alive ? T_`情报上传 ${Math.floor(G.courier.up)}%` : T_('击破「幻影」')) : run.lance && G.lance ? (G.lance.hijack ? T_('击破「暴君」') : T_`卫星天线 ${G.lance.dishes.filter((d) => d.alive).length}/3`) : run.beacon && G.beacon ? (G.beacon.done ? T_`剩余 ${G.beacon.t.toFixed(0)} 秒 · 击破「幻影」` : T_`信标 ${G.beacon.i}/${BEACON.total} · 剩余 ${G.beacon.t.toFixed(0)} 秒`) : run.lane && G.lane ? (G.lane.towers.some((t) => t.alive) ? T_`防御塔 ${G.lane.towers.filter((t) => t.alive).length}/2 · 敌机 ${left}` : T_`要塞 ${Math.ceil(G.lane.cit.hp / G.lane.cit.maxHp * 100)}% · 敌机 ${left}`) : run.extract ? (run.evac ? T_`撤离 ${Math.floor(run.evac.k * 100)}%` : T_`数据 ${run.got}/3`) + T_` · 敌机 ${left}` : run.salvage && G.salv ? T_`回收 ${G.salv.delivered}/${run.quota} · 敌机 ${left}` : run.capture ? run.zones.map((z) => `${z.name}${z.own === 'P' ? '◆' : z.own === 'E' ? '✕' : '○'}`).join(' ') + T_` · 敌机 ${left}` : (G.train && G.train.alive ? T_`逃脱 ${Math.floor(G.train.timeLeft() / 60)}:${String(Math.floor(G.train.timeLeft() % 60)).padStart(2, '0')} · 车厢 ${G.train.parts.filter((q) => q.alive && q.key !== 'loco').length}/3 · 敌机 ${left - 1}` : rl ? T_`中继塔 ${rl} · 敌机 ${left - rl}` : run.collapse && G.shat ? T_`剩余敌机 ${left} · 坠落 ${G.shat.falls}` : run.skyship && G.core ? T_`剩余敌机 ${left} · 钩住船体 ${boardersOn()}` : run.still && G.still ? T_`剩余敌机 ${left} · 时间流速 ${Math.round(G.still.k * 100)}%` + (G.still.sync ? T_(' · 守时者同步中') : '') : run.club && G.club ? (G.club.feverB > 0 ? T_`剩余敌机 ${left} · FEVER ${G.club.feverB}` : T_`剩余敌机 ${left} · 律动 ${Math.floor(G.club.groove)}%`) + (G.club.drop === 2 ? T_(' · 地板放电中') : G.club.drop === 1 ? T_(' · 地板即将放电') : '') : run.cave && G.cave ? T_`剩余敌机 ${left} · 落石砸中 ${G.cave.eHits}` : run.inferno && G.fire ? T_`剩余敌机 ${left} · 起火 ${fireStatus().burning} · 烧毁 ${G.fire.lost}/${FIRE.maxLost}` : T_`剩余敌机 ${left}`);
  } else { $('waveTitle').textContent = 'STANDBY'; $('waveSub').textContent = ''; }
  const cb = $('coreBox'); cb.classList.toggle('hidden', !G.core && !run.capture && !run.extract && !run.salvage && !run.hill && !run.wanted);
  if (run.wanted && G.wanted && !G.core) { const W = G.wanted; $('coreName').textContent = T_`赏金 BOUNTY ${starStr(W.stars)}`; $('coreBar').firstElementChild.style.width = (W.bounty / WANTED.need * 100).toFixed(1) + '%'; $('coreBar').classList.toggle('low', false); $('corePct').textContent = Math.floor(W.bounty) + ''; cb.classList.toggle('hit', G.desigT > 0); }
  if (run.hill && G.hill && !G.core) { const H = G.hill; $('coreName').textContent = T_`王座 KING · 敌 ${Math.floor(H.es)}`; $('coreBar').firstElementChild.style.width = (H.ps / HILL.win * 100).toFixed(1) + '%'; $('coreBar').classList.toggle('low', H.es > H.ps + 15); $('corePct').textContent = Math.floor(H.ps) + ''; cb.classList.toggle('hit', H.state === 'E'); }
  if (run.extract && !G.core) {
    const act = run.zones.find((z) => z.kind === 'cache' && z.k > 0 && z.k < 1), v = run.evac ? run.evac.k : (run.got + (act ? act.k : 0)) / 3;
    $('coreName').textContent = run.evac ? T_('撤离回收 EVAC') : T_`数据 DATA ${run.got}/3` + (act ? T_` · 下载 ${act.name}` : '');
    $('coreBar').firstElementChild.style.width = (v * 100).toFixed(1) + '%'; $('coreBar').classList.remove('low'); $('corePct').textContent = Math.floor(v * 100) + '%'; cb.classList.remove('hit');
  }
  if (run.salvage && G.salv && !G.core) { const f = Math.min(1, G.salv.delivered / run.quota); $('coreName').textContent = T_('回收核心 SALVAGE'); $('coreBar').firstElementChild.style.width = (f * 100).toFixed(1) + '%'; $('coreBar').classList.remove('low'); $('corePct').textContent = G.salv.delivered + '/' + run.quota; cb.classList.remove('hit'); }
  if (run.capture && !G.core) { $('coreName').textContent = T_('上行链路 UPLINK'); $('coreBar').firstElementChild.style.width = (run.up * 100).toFixed(1) + '%'; $('coreBar').classList.remove('low'); $('corePct').textContent = Math.floor(run.up * 100) + '%'; cb.classList.remove('hit'); }
  if (G.core) { const ck = G.core.hp / G.core.maxHp; $('coreBar').firstElementChild.style.width = (ck * 100).toFixed(1) + '%'; $('coreBar').classList.toggle('low', ck < 0.3); $('corePct').textContent = Math.ceil(ck * 100) + '%'; cb.classList.toggle('hit', G.core.flash > 0); }
  const wt = $('wingTxt'); wt.classList.toggle('hidden', !G.wing);
  if (G.wing) wt.innerHTML = G.wing.alive ? T_`僚机 <b>${Math.ceil(G.wing.hp / G.wing.maxHp * 100)}%</b>` : T_`僚机 <em>重新空投 ${Math.ceil(G.wing.downT)}s</em>`;
  const bl = (G.bosses || []).filter((b) => !b.gone);
  if (bl.length) $('bossBar').firstElementChild.style.width = (bl.reduce((a, b) => a + b.hp, 0) / G.bosses.reduce((a, b) => a + b.maxHp, 0) * 100).toFixed(1) + '%';
  else $('bossBox').classList.add('hidden');
  // incoming enemy missiles + credits ticker
  let inc = 0;
  for (const sh of G.shots) if (sh.team === 'E' && sh.kind === 'missile' && sh.target && sh.target.isPlayer && Math.hypot(sh.x - p.pos.x, sh.z - p.pos.z) < 90) inc++;
  const ma = $('mAlert'); ma.classList.toggle('hidden', !inc); if (inc) ma.textContent = T_`MISSILE ×${inc} · SHIFT 急闪`;
  G.hud.cr = Math.max(0, (G.hud.cr || 0) - dt);
  $('crTxt').innerHTML = `${run.cr} C` + (G.hud.cr > 0 ? ` <em>+${G.hud.crLast}</em>` : '');
  bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('show');
  hintT -= dt; if (hintT <= 0) $('hint').classList.add('hidden');
  // radar
  const W = radar.width, R = W / 2, K = R / (140 * (p.frame.radar || 1));   // radar head: wider radar
  rctx.clearRect(0, 0, W, W);
  rctx.save(); rctx.beginPath(); rctx.arc(R, R, R - 2, 0, Math.PI * 2); rctx.clip();
  rctx.translate(R, R); rctx.rotate(cam.yaw);
  rctx.fillStyle = 'rgba(140, 170, 190, 0.28)';
  for (const s of solids) {
    if (s.kind === 'wall') continue;
    const x0 = (s.min.x - p.pos.x) * K, z0 = (s.min.z - p.pos.z) * K;
    if (Math.abs(x0) > R * 1.6 || Math.abs(z0) > R * 1.6) continue;
    rctx.fillRect(x0, z0, (s.max.x - s.min.x) * K, (s.max.z - s.min.z) * K);
  }
  rctx.strokeStyle = 'rgba(255, 200, 60, 0.6)'; rctx.lineWidth = 3;
  if (PLAT.R) { rctx.beginPath(); rctx.arc(-p.pos.x * K, -p.pos.z * K, PLAT.R * K, 0, Math.PI * 2); rctx.stroke(); }
  else if (!G.gorge) rctx.strokeRect((-ARENA - p.pos.x) * K, (-ARENA - p.pos.z) * K, ARENA * 2 * K, ARENA * 2 * K);
  if (G.fire) for (const b of G.fire.B) {   // inferno: burning buildings pulse orange, lost ones are dark
    if (b.st === 'ok') continue;
    rctx.fillStyle = b.st === 'lost' ? 'rgba(30, 22, 18, 0.9)' : `rgba(255, ${Math.round(170 - 130 * b.f)}, 40, ${(0.55 + 0.35 * Math.sin(G.time * 7)).toFixed(2)})`;
    rctx.fillRect((b.x - b.w / 2 - p.pos.x) * K, (b.z - b.d / 2 - p.pos.z) * K, b.w * K, b.d * K);
  }
  if (run.ring) {
    const Rg = run.ring; rctx.strokeStyle = 'rgba(190, 120, 255, 0.9)'; rctx.lineWidth = 3; rctx.beginPath(); rctx.arc((Rg.x - p.pos.x) * K, (Rg.z - p.pos.z) * K, Rg.r * K, 0, Math.PI * 2); rctx.stroke();
    if (stormNext.visible) { rctx.strokeStyle = 'rgba(235, 245, 255, 0.75)'; rctx.lineWidth = 1.5; rctx.setLineDash([5, 5]); rctx.beginPath(); rctx.arc((Rg.x1 - p.pos.x) * K, (Rg.z1 - p.pos.z) * K, Rg.r1 * K, 0, Math.PI * 2); rctx.stroke(); rctx.setLineDash([]); }
  }
  if (G.glad) for (const V of G.glad.vents) { rctx.fillStyle = V.st === 'fire' ? '#ff6020' : V.st === 'warn' ? '#ffb040' : 'rgba(255,170,90,0.3)'; rctx.beginPath(); rctx.arc((V.x - p.pos.x) * K, (V.z - p.pos.z) * K, Math.max(2.5, GLAD.ventR * K), 0, Math.PI * 2); rctx.fill(); }
  if (G.beast && G.beast.alive) { const B = G.beast; rctx.strokeStyle = B.warnT > 0 ? '#ff4030' : '#ffb060'; rctx.lineWidth = 2; rctx.beginPath(); rctx.arc((B.pos.x - p.pos.x) * K, (B.pos.z - p.pos.z) * K, Math.max(4, 15 * K), 0, Math.PI * 2); rctx.stroke(); rctx.lineWidth = 1; }   // behemoth footprint
  if (G.tl) { rctx.fillStyle = '#5ae8ff'; for (const g of G.tl.ghosts) if (g.alive) { rctx.beginPath(); rctx.arc((g.pos.x - p.pos.x) * K, (g.pos.z - p.pos.z) * K, 3, 0, Math.PI * 2); rctx.fill(); } }   // time loop: your ghosts
  if (G.ball) { const B = G.ball; rctx.strokeStyle = 'rgba(255,255,255,0.3)'; rctx.strokeRect((-BALL.FX - p.pos.x) * K, (-BALL.FZ - p.pos.z) * K, 2 * BALL.FX * K, 2 * BALL.FZ * K); rctx.lineWidth = 3; for (const [gx, col] of [[-BALL.FX, '#ff5a4a'], [BALL.FX, '#3ae0ff']]) { rctx.strokeStyle = col; rctx.beginPath(); rctx.moveTo((gx - p.pos.x) * K, (-BALL.mouth / 2 - p.pos.z) * K); rctx.lineTo((gx - p.pos.x) * K, (BALL.mouth / 2 - p.pos.z) * K); rctx.stroke(); } rctx.lineWidth = 1; rctx.fillStyle = B.carrier ? '#ff7a40' : '#ffffff'; rctx.beginPath(); rctx.arc((B.p.x - p.pos.x) * K, (B.p.z - p.pos.z) * K, 4, 0, Math.PI * 2); rctx.fill(); }   // mech ball: pitch, goals, ball
  if (G.wanted) { const W = G.wanted; rctx.strokeStyle = '#3aa8ff'; rctx.lineWidth = 2; for (const h of W.hides) rctx.strokeRect((h.x - p.pos.x) * K - Math.max(3, 10 * K), (h.z - p.pos.z) * K - Math.max(2, 7 * K), Math.max(6, 20 * K), Math.max(4, 14 * K)); if (W.ext) { rctx.strokeStyle = (G.time * 3) % 1 < 0.5 ? '#6fe8ff' : '#ffffff'; rctx.beginPath(); rctx.arc((W.ext.x - p.pos.x) * K, (W.ext.z - p.pos.z) * K, Math.max(5, WANTED.padR * K), 0, Math.PI * 2); rctx.stroke(); } rctx.lineWidth = 1; }   // most wanted: hideouts, extraction pad
  if (G.hill) { const H = G.hill, col = H.state === 'P' ? '#5fe3ff' : H.state === 'E' ? '#ff4a3a' : H.state === 'C' ? '#ffb020' : '#ffd870'; rctx.strokeStyle = col; rctx.lineWidth = 2; rctx.beginPath(); rctx.arc((H.pos.x - p.pos.x) * K, (H.pos.z - p.pos.z) * K, Math.max(5, HILL.R * K), 0, Math.PI * 2); rctx.stroke(); if (H.next >= 0 && H.npos) { rctx.setLineDash([4, 4]); rctx.strokeStyle = '#ffd870'; rctx.beginPath(); rctx.arc((H.npos.x - p.pos.x) * K, (H.npos.z - p.pos.z) * K, Math.max(5, HILL.R * K), 0, Math.PI * 2); rctx.stroke(); rctx.setLineDash([]); } rctx.lineWidth = 1; }   // king of the hill
  if (G.jail) { const J = G.jail; for (const c of J.cages) if (!c.open) { rctx.fillStyle = '#ffb020'; rctx.fillRect((c.pos.x - p.pos.x) * K - 4, (c.pos.z - p.pos.z) * K - 4, 8, 8); } for (const a of J.allies) if (!a.held && a.mech && a.mech.alive) { rctx.fillStyle = a.cell ? (Math.floor(G.time * 6) % 2 ? '#ffb020' : '#ff4030') : '#7affb0'; rctx.beginPath(); rctx.arc((a.pos.x - p.pos.x) * K, (a.pos.z - p.pos.z) * K, a.cell ? 4 : 3, 0, Math.PI * 2); rctx.fill(); } }   // liberation
  if (G.blackout) { for (const s of G.blackout.subs) { const x = (s.x - p.pos.x) * K, z = (s.z - p.pos.z) * K, on = s.lit || G.blackout.final;
    if (on) { rctx.strokeStyle = 'rgba(255,210,120,0.35)'; rctx.lineWidth = 1; rctx.beginPath(); rctx.arc(x, z, BLACK.litR * K, 0, Math.PI * 2); rctx.stroke(); }
    rctx.fillStyle = on ? '#ffd27a' : s.k > 0 ? '#ffa040' : '#8a8f98'; rctx.beginPath(); rctx.arc(x, z, 4, 0, Math.PI * 2); rctx.fill(); } }   // blackout: substations and lit districts
  if (G.topple) { for (const t of G.topple.towers) { const x = (t.x - p.pos.x) * K, z = (t.z - p.pos.z) * K;
    if (t.st === 'down') { const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][t.dir]; rctx.strokeStyle = 'rgba(170,160,150,0.7)'; rctx.lineWidth = 3; rctx.beginPath(); rctx.moveTo(x + d[0] * 6 * K, z + d[1] * 6 * K); rctx.lineTo(x + d[0] * 60 * K, z + d[1] * 60 * K); rctx.stroke(); }
    else { rctx.fillStyle = '#ff5a30'; rctx.fillRect(x - 3.5, z - 3.5, 7, 7); if (t.dir >= 0) { const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][t.dir]; rctx.strokeStyle = 'rgba(255,60,30,0.6)'; rctx.lineWidth = 2; rctx.beginPath(); rctx.moveTo(x + d[0] * 6 * K, z + d[1] * 6 * K); rctx.lineTo(x + d[0] * 60 * K, z + d[1] * 60 * K); rctx.stroke(); } } } }   // demolition: spires, fall strips and fallen bodies
  if (G.lens) { const L = G.lens, s = L.segs; rctx.strokeStyle = L.ph === 'on' ? '#ffc040' : 'rgba(255,216,144,0.5)'; rctx.lineWidth = L.ph === 'on' ? 2.5 : 1.2; rctx.beginPath(); for (let i = 0; i < s.length; i += 4) { rctx.moveTo((s[i] - p.pos.x) * K, (s[i + 1] - p.pos.z) * K); rctx.lineTo((s[i + 2] - p.pos.x) * K, (s[i + 3] - p.pos.z) * K); } rctx.stroke();
    for (const m of L.mirrors) { rctx.fillStyle = ['#7a96b8', '#5fe8ff', '#ffb84a'][L.st[m.i]]; rctx.fillRect((m.x - p.pos.x) * K - 2.5, (m.z - p.pos.z) * K - 2.5, 5, 5); } }   // mirror array: the beam route and the pylons
  if (G.heat) { rctx.strokeStyle = '#40d8ff'; rctx.lineWidth = 2; for (const q of G.heat.pools) { rctx.beginPath(); rctx.arc((q.x - p.pos.x) * K, (q.z - p.pos.z) * K, Math.max(3, HEATW.poolR * K), 0, Math.PI * 2); rctx.stroke(); } }   // heatwave: coolant pools
  if (G.nem) { const S = G.nem;   // hunted: cells as lime dots, the trap ring in magenta
    rctx.fillStyle = '#c8ff30'; for (const c of S.cells) { if (c.got) continue; rctx.beginPath(); rctx.arc((c.x - p.pos.x) * K, (c.z - p.pos.z) * K, 3.5, 0, Math.PI * 2); rctx.fill(); }
    rctx.strokeStyle = S.armed && !S.fired ? '#ff40c8' : 'rgba(255,64,200,0.45)'; rctx.lineWidth = 1.5; rctx.beginPath(); rctx.arc(-p.pos.x * K, -p.pos.z * K, NEM.trapR * K, 0, Math.PI * 2); rctx.stroke();
  }
  if (G.aer) for (const D of G.aer.decks) { if (D.dead) continue;   // aerie: decks as squares, pads as rings
    const x = (D.x - p.pos.x) * K, z = (D.z - p.pos.z) * K, w = AER.W * K; rctx.strokeStyle = '#8ad8ff'; rctx.lineWidth = 1.5; rctx.strokeRect(x - w / 2, z - w / 2, w, w);
    const q = G.aer.pads[D.i]; rctx.strokeStyle = '#58ffc8'; rctx.beginPath(); rctx.arc((q.x - p.pos.x) * K, (q.z - p.pos.z) * K, 3, 0, Math.PI * 2); rctx.stroke();
  }
  if (G.bh && G.bh.st === 'live') { const x = (BH.x - p.pos.x) * K, z = (BH.z - p.pos.z) * K;   // black hole: its horizon and pull reach
    rctx.fillStyle = '#000'; rctx.strokeStyle = '#ffa860'; rctx.lineWidth = 1.5; rctx.beginPath(); rctx.arc(x, z, Math.max(3, G.bh.R * K), 0, Math.PI * 2); rctx.fill(); rctx.stroke();
    rctx.strokeStyle = 'rgba(200,150,255,0.35)'; rctx.lineWidth = 1; rctx.beginPath(); rctx.arc(x, z, BH.reach * 0.5 * K, 0, Math.PI * 2); rctx.stroke();
  }
  if (G.ctf) for (const t of ['P', 'E']) {   // flags: a little pennant on the radar, a ring at each base
    const f = G.ctf.flags[t], x = (f.pos.x - p.pos.x) * K, z = (f.pos.z - p.pos.z) * K, hx = (f.home.x - p.pos.x) * K, hz = (f.home.z - p.pos.z) * K, col = t === 'P' ? '#40e0ff' : '#ff4848';
    rctx.strokeStyle = col; rctx.lineWidth = 1.5; rctx.beginPath(); rctx.arc(hx, hz, 5, 0, Math.PI * 2); rctx.stroke();
    if (f.st !== 'home' && Math.sin(G.time * 8) < -0.3) continue;
    rctx.fillStyle = col; rctx.fillRect(x - 1, z - 7, 2, 10); rctx.beginPath(); rctx.moveTo(x + 1, z - 7); rctx.lineTo(x + 8, z - 4.5); rctx.lineTo(x + 1, z - 2); rctx.fill();
  }
  if (G.atom) {
    rctx.lineWidth = 1;
    for (const Z of G.atom.zones) { if (Z.w < 0.05) continue; rctx.fillStyle = `rgba(150, 255, 60, ${0.14 * Z.w})`; rctx.strokeStyle = `rgba(170, 255, 80, ${0.5 * Z.w})`; rctx.beginPath(); rctx.arc((Z.x - p.pos.x) * K, (Z.z - p.pos.z) * K, Z.r * K, 0, Math.PI * 2); rctx.fill(); rctx.stroke(); }
    for (const q of G.atom.pumps) { rctx.fillStyle = q.fixed ? '#60ff80' : '#ffd040'; rctx.fillRect((q.x - p.pos.x) * K - 3.5, (q.z - p.pos.z) * K - 3.5, 7, 7); }
    rctx.fillStyle = '#80d8ff'; for (const d of G.atom.pads) { rctx.beginPath(); rctx.arc((d.x - p.pos.x) * K, (d.z - p.pos.z) * K, 3.5, 0, Math.PI * 2); rctx.fill(); }
  }
  if (G.bio) {
    rctx.fillStyle = 'rgba(150, 255, 60, 0.16)'; rctx.strokeStyle = 'rgba(170, 255, 90, 0.55)'; rctx.lineWidth = 1;
    for (const c of G.bio.circles) { if (c.r < 1) continue; rctx.beginPath(); rctx.arc((c.x - p.pos.x) * K, (c.z - p.pos.z) * K, c.r * K, 0, Math.PI * 2); rctx.fill(); rctx.stroke(); }
  }
  if (G.tsu) {
    const T = G.tsu;
    if (T.st === 'wave') { rctx.fillStyle = 'rgba(80, 190, 255, 0.35)'; rctx.fillRect((T.X - TSU.thick - p.pos.x) * K, (-ARENA - p.pos.z) * K, TSU.thick * K, ARENA * 2 * K); rctx.fillStyle = '#e8fbff'; rctx.fillRect((T.X - p.pos.x) * K - 1, (-ARENA - p.pos.z) * K, 2, ARENA * 2 * K); }
    else if (T.st === 'warn') { rctx.fillStyle = G.time % 0.5 < 0.25 ? '#ff4020' : 'rgba(255, 64, 32, 0.4)'; rctx.fillRect((-ARENA - p.pos.x) * K, (-ARENA - p.pos.z) * K, 3, ARENA * 2 * K); }
  }
  if (G.factory) {
    for (const b of G.belts) { rctx.fillStyle = 'rgba(216, 168, 40, 0.3)'; rctx.fillRect((-FACT.len / 2 - p.pos.x) * K, (b.z - FACT.half - p.pos.z) * K, FACT.len * K, FACT.half * 2 * K); }
    for (const pr of G.presses) { rctx.fillStyle = pr.st === 'warn' || pr.st === 'drop' ? '#ff4020' : 'rgba(150, 150, 160, 0.6)'; rctx.fillRect((pr.x - 3 - p.pos.x) * K, (pr.z - 3 - p.pos.z) * K, 6 * K, 6 * K); }
  }
  if (G.maze) for (const w of G.maze.walls) { if (w.k < 0.15 && !(w.warnT > 0)) continue; rctx.fillStyle = w.warnT > 0 && w.k < 0.5 ? '#ffc030' : 'rgba(205, 215, 228, 0.7)'; rctx.fillRect((w.x - w.hw - p.pos.x) * K, (w.z - w.hd - p.pos.z) * K, Math.max(1.5, w.hw * 2 * K), Math.max(1.5, w.hd * 2 * K)); }
  for (const r of G.rings) { rctx.strokeStyle = r.type === 'low' ? 'rgba(255, 150, 60, 0.8)' : 'rgba(80, 220, 255, 0.8)'; rctx.lineWidth = 1.5; rctx.beginPath(); rctx.arc((r.x - p.pos.x) * K, (r.z - p.pos.z) * K, r.R * K, 0, Math.PI * 2); rctx.stroke(); }
  for (const e of G.enemies) {
    if (e.kind === 'burrower' && e.cloaked && e.alive && !G.jammed) { rctx.fillStyle = 'rgba(190, 140, 90, 0.55)'; rctx.beginPath(); rctx.arc((e.pos.x - p.pos.x) * K, (e.pos.z - p.pos.z) * K, 3.5, 0, Math.PI * 2); rctx.fill(); continue; }
    if (!e.alive || e.cloaked || (G.jammed && e.kind !== 'boss') || !fogSeen(e)) continue;
    const x = (e.c.x - p.pos.x) * K, z = (e.c.z - p.pos.z) * K;
    if (G.hf && G.hf.h === e) { rctx.strokeStyle = '#ff4020'; rctx.lineWidth = 2.5; rctx.beginPath(); rctx.arc(x, z, 8 + 2.5 * Math.sin(G.time * 10), 0, Math.PI * 2); rctx.stroke(); }
    if (G.polar && e.pol) { rctx.fillStyle = e.pol === 'R' ? '#ff5050' : '#50b0ff'; const rr = e.kind === 'boss' ? 7 : e.kind === 'dyad' ? 5 : 3.5; rctx.beginPath(); rctx.arc(x, z, rr, 0, Math.PI * 2); rctx.fill(); continue; }
    if (e.kind === 'scrambler') { rctx.fillStyle = e.st === 'charge' ? '#d8ff80' : '#7cff2a'; rctx.beginPath(); rctx.arc(x, z, e.st === 'charge' ? 6 : 4.5, 0, Math.PI * 2); rctx.fill(); continue; }
    if (e.kind === 'dropship') { rctx.fillStyle = e.cargo ? '#ffcc40' : '#8a7a50'; rctx.save(); rctx.translate(x, z); rctx.rotate(-e.yaw); rctx.beginPath(); rctx.moveTo(0, -9); rctx.lineTo(-7, 7); rctx.lineTo(7, 7); rctx.fill(); rctx.restore(); continue; }
    if (e.kind === 'warden') { if (e.domeOn()) { rctx.strokeStyle = 'rgba(255, 176, 80, 0.55)'; rctx.lineWidth = 1.5; rctx.beginPath(); rctx.arc(x, z, e.R * K, 0, Math.PI * 2); rctx.stroke(); } rctx.fillStyle = '#ffb050'; rctx.beginPath(); rctx.moveTo(x, z - 6); rctx.lineTo(x + 6, z); rctx.lineTo(x, z + 6); rctx.lineTo(x - 6, z); rctx.fill(); continue; }
    if (e.kind === 'howitzer') { rctx.fillStyle = '#ff9a40'; rctx.fillRect(x - 5, z - 5, 10, 10); rctx.strokeStyle = '#2a1a10'; rctx.lineWidth = 1.5; rctx.strokeRect(x - 5, z - 5, 10, 10); continue; }
    if (e.kind === 'engineer') { rctx.fillStyle = '#ffc830'; rctx.fillRect(x - 4, z - 4, 8, 8); continue; }
    if (e.kind === 'jammer') { rctx.fillStyle = '#c070ff'; rctx.beginPath(); rctx.arc(x, z, 5, 0, Math.PI * 2); rctx.fill(); continue; }
    if (e.kind === 'anchor') { rctx.strokeStyle = 'rgba(176, 96, 255, 0.7)'; rctx.lineWidth = 1.5; rctx.beginPath(); rctx.arc(x, z, ANCHOR.R * K, 0, Math.PI * 2); rctx.stroke(); }
    if (e.kind === 'marshal') { if (e.known) { rctx.fillStyle = '#ff3020'; rctx.beginPath(); rctx.moveTo(x, z - 7); rctx.lineTo(x + 6, z); rctx.lineTo(x, z + 7); rctx.lineTo(x - 6, z); rctx.fill(); } else { rctx.fillStyle = '#ffd040'; rctx.fillRect(x - 5, z - 5, 10, 10); rctx.fillStyle = '#201a10'; rctx.font = 'bold 9px sans-serif'; rctx.textAlign = 'center'; rctx.fillText('?', x, z + 3); } continue; }
    if (e.kind === 'pulsar') { rctx.fillStyle = e.next === 'low' ? '#ff9a40' : '#50dcff'; rctx.beginPath(); rctx.arc(x, z, e.st === 'charge' ? 6 : 4.5, 0, Math.PI * 2); rctx.fill(); continue; }
    if (e.kind === 'dazzler' && e.st === 'charge') { rctx.strokeStyle = '#ffffff'; rctx.lineWidth = 2; rctx.beginPath(); rctx.arc(x, z, 5, 0, Math.PI * 2); rctx.stroke(); }
    if (e.kind === 'reviver') { rctx.strokeStyle = '#50ff90'; rctx.lineWidth = 2; rctx.beginPath(); rctx.arc(x, z, 4.5, 0, Math.PI * 2); rctx.stroke(); continue; }
    if (e.hacked) { rctx.fillStyle = '#70ffb8'; rctx.beginPath(); rctx.arc(x, z, 4, 0, Math.PI * 2); rctx.fill(); continue; }
    if (e.kind === 'cruise') { rctx.fillStyle = '#ff9a40'; rctx.beginPath(); rctx.arc(x, z, 3, 0, Math.PI * 2); rctx.fill(); continue; }
    if (e.kind === 'relay' || e.kind === 'aerogen' || e.kind === 'injector' || e.kind === 'dish' || e.kind === 'fab' || e.kind === 'pump' || e.kind === 'bionode' || e.kind === 'courier' || e.kind === 'launcher' || e.kind === 'tower' || e.kind === 'citadel') { rctx.fillStyle = e.kind === 'citadel' && e.shielded ? '#ff6040' : '#ffd23a'; rctx.save(); rctx.translate(x, z); rctx.rotate(Math.PI / 4); rctx.fillRect(-6, -6, 12, 12); rctx.restore(); continue; }
    rctx.fillStyle = e.kind === 'boss' ? '#ff8a1a' : '#ff4a3a';
    if (e.kind === 'raider') rctx.fillStyle = '#ff9a5a';
    if (e.isAce) rctx.fillStyle = '#ffd040';
    const s = e.kind === 'boss' ? 9 : e.kind === 'gunship' || e.kind === 'raider' ? 8 : e.kind === 'walker' || e.kind === 'bulwark' ? 7 : 5;
    rctx.fillRect(x - s / 2, z - s / 2, s, s);
  }
  if (run.capture || run.extract) for (const z of run.zones) { const x = (z.x - p.pos.x) * K, y = (z.z - p.pos.z) * K; rctx.strokeStyle = z.kind === 'evac' ? '#6dff9a' : z.own === 'P' ? '#5fe3ff' : z.own === 'E' ? '#ff4a3a' : z.kind === 'cache' ? '#ffd23a' : '#e8e8e8'; rctx.lineWidth = 3; rctx.beginPath(); rctx.arc(x, y, Math.max(6, z.R * K), 0, Math.PI * 2); rctx.stroke(); rctx.fillStyle = rctx.strokeStyle; rctx.font = 'bold 13px system-ui'; rctx.textAlign = 'center'; rctx.textBaseline = 'middle'; rctx.fillText(z.name, x, y); }
  rctx.fillStyle = '#ffb040'; if (!G.jammed) for (const m of G.mines) if (m.alive) rctx.fillRect((m.pos.x - p.pos.x) * K - 2, (m.pos.z - p.pos.z) * K - 2, 4, 4);
  if (G.decap) { const S = G.decap; if (S.pad && S.real && S.real.alive) { rctx.strokeStyle = '#ff4030'; rctx.lineWidth = 2; rctx.beginPath(); rctx.arc((S.pad.x - p.pos.x) * K, (S.pad.z - p.pos.z) * K, 6, 0, Math.PI * 2); rctx.stroke(); } }
  if (G.sabot) for (const g of G.sabot.gens) { if (!g.alive) continue; rctx.fillStyle = g.charge ? (g.charge.k > 0 ? '#ffd040' : '#ff4030') : '#ffa040'; rctx.fillRect((g.x - p.pos.x) * K - 5, (g.z - p.pos.z) * K - 5, 10, 10); }
  for (const w of G.wrecks) { rctx.fillStyle = '#8a8a86'; rctx.fillRect((w.x - p.pos.x) * K - 2, (w.z - p.pos.z) * K - 2, 4, 4); }
  if (G.evac) { const E = G.evac; rctx.fillStyle = 'rgba(110, 255, 150, 0.9)'; rctx.fillRect((EVAC.pad[0] - p.pos.x) * K - 5, (EVAC.pad[1] - p.pos.z) * K - 5, 10, 10);
    for (const c of E.civs) if (c.alive) { rctx.fillStyle = c.webbed ? '#c8d8ff' : c.scared ? '#ffe070' : '#f4f4f0'; rctx.fillRect((c.pos.x - p.pos.x) * K - 1.5, (c.pos.z - p.pos.z) * K - 1.5, 3, 3); } }
  if (G.sky) for (const q of G.sky.shelters) { rctx.fillStyle = q.alive ? 'rgba(120, 230, 140, 0.9)' : 'rgba(120, 120, 120, 0.6)'; rctx.fillRect((q.pos.x - p.pos.x) * K - 4, (q.pos.z - p.pos.z) * K - 4, 8, 8); }
  if (G.courier) for (const st of G.courier.stations) { const on = G.courier.c.alive && G.courier.c.station === st; rctx.fillStyle = on ? 'rgba(80, 232, 255, 0.95)' : 'rgba(80, 232, 255, 0.4)'; rctx.fillRect((st.pos.x - p.pos.x) * K - 3, (st.pos.z - p.pos.z) * K - 3, 6, 6); if (on) { rctx.strokeStyle = 'rgba(80, 232, 255, 0.6)'; rctx.lineWidth = 1; rctx.beginPath(); rctx.arc((st.pos.x - p.pos.x) * K, (st.pos.z - p.pos.z) * K, COURIER.jamR * K, 0, Math.PI * 2); rctx.stroke(); } }
  if (G.lance && G.lance.st !== 'idle') { const L = G.lance; rctx.fillStyle = L.hijack ? 'rgba(64, 216, 255, 0.55)' : 'rgba(255, 60, 30, 0.6)'; rctx.beginPath(); rctx.arc((L.x - p.pos.x) * K, (L.z - p.pos.z) * K, Math.max(4, L.R * K), 0, Math.PI * 2); rctx.fill(); }
  if (G.beacon) { const B = G.beacon; for (const g of B.gates) { if (g.passed) continue; const x = (g.x - p.pos.x) * K, z = (g.z - p.pos.z) * K, nx = g === beaconNext(); rctx.strokeStyle = nx ? '#40e8ff' : 'rgba(64, 160, 200, 0.55)'; rctx.lineWidth = nx ? 3 : 1.5; rctx.beginPath(); rctx.arc(x, z, nx ? 7 : 4, 0, Math.PI * 2); rctx.stroke(); } }
  if (G.lane) { rctx.fillStyle = '#60b0ff'; for (const t of G.lane.troops) { const x = (t.pos.x - p.pos.x) * K, z = (t.pos.z - p.pos.z) * K; rctx.fillRect(x - 2.5, z - 2.5, 5, 5); } }
  if (G.fort) { for (const q of G.fort.pads) { const a = padAction(q); rctx.fillStyle = q.tur && q.tur.hackT > 0 ? '#ff40d0' : q.tur ? '#60ff90' : '#46586a'; rctx.strokeStyle = a && a.cost <= G.fort.pts ? '#40c8ff' : 'rgba(0,0,0,0)'; rctx.lineWidth = 2;
    const x = (q.x - p.pos.x) * K, z = (q.z - p.pos.z) * K; rctx.fillRect(x - 3.5, z - 3.5, 7, 7); rctx.strokeRect(x - 5.5, z - 5.5, 11, 11); } }
  if (G.salv) { const S = G.salv; rctx.strokeStyle = '#40ffb0'; rctx.lineWidth = 3; rctx.beginPath(); rctx.arc((S.pad.x - p.pos.x) * K, (S.pad.z - p.pos.z) * K, Math.max(7, SALV.padR * K), 0, Math.PI * 2); rctx.stroke(); rctx.fillStyle = '#40ffb0'; for (const c of S.cores) { rctx.beginPath(); rctx.arc((c.x - p.pos.x) * K, (c.z - p.pos.z) * K, 3.5, 0, Math.PI * 2); rctx.fill(); } }
  if (G.depot) { for (const t of G.depot.tanks) { rctx.fillStyle = t.alive ? '#5fe3ff' : '#555'; rctx.beginPath(); rctx.arc((t.x - p.pos.x) * K, (t.z - p.pos.z) * K, 8, 0, Math.PI * 2); rctx.fill(); } for (const c of G.depot.charges) { if (Math.sin(G.time * (6 + 20 * (1 - c.t / DEPOT.fuse))) > -0.3) { rctx.fillStyle = '#ff3020'; rctx.fillRect((c.x - p.pos.x) * K - 5, (c.z - p.pos.z) * K - 5, 10, 10); } } }
  if (G.core && G.core.alive) { rctx.fillStyle = '#5fe3ff'; const x = (G.core.pos.x - p.pos.x) * K, z = (G.core.pos.z - p.pos.z) * K; rctx.beginPath(); rctx.arc(x, z, 9, 0, Math.PI * 2); rctx.fill(); rctx.strokeStyle = '#e8fbff'; rctx.lineWidth = 2; rctx.stroke(); }
  if (G.wing && G.wing.alive) { rctx.fillStyle = '#9fffd0'; const x = (G.wing.pos.x - p.pos.x) * K, z = (G.wing.pos.z - p.pos.z) * K; rctx.beginPath(); rctx.moveTo(x, z - 8); rctx.lineTo(x - 6, z + 6); rctx.lineTo(x + 6, z + 6); rctx.fill(); }
  rctx.fillStyle = '#5dff9a';
  for (const k of G.pickups) rctx.fillRect((k.o.position.x - p.pos.x) * K - 3, (k.o.position.z - p.pos.z) * K - 3, 6, 6);
  rctx.restore();
  if (G.jammed) {   // ECM static: speckle + band
    for (let i = 0; i < 260; i++) { rctx.fillStyle = `rgba(${190 + Math.random() * 60 | 0}, ${150 + Math.random() * 60 | 0}, 255, ${Math.random() * 0.5})`; rctx.fillRect(Math.random() * W, Math.random() * W, 3, 3); }
    const by = (performance.now() * 0.12) % W; rctx.fillStyle = 'rgba(176, 96, 255, 0.18)'; rctx.fillRect(0, by, W, 18);
    rctx.fillStyle = '#d8a8ff'; rctx.font = 'bold 22px system-ui'; rctx.textAlign = 'center'; rctx.textBaseline = 'middle'; rctx.fillText('ECM', R, R * 0.45);
  }
  $('ecm').classList.toggle('hidden', !G.jammed || !p.alive);
  rctx.strokeStyle = 'rgba(95, 227, 255, 0.25)'; rctx.lineWidth = 2;
  for (const rr of [R * 0.33, R * 0.66]) { rctx.beginPath(); rctx.arc(R, R, rr, 0, Math.PI * 2); rctx.stroke(); }
  rctx.fillStyle = '#e8f8ff'; rctx.beginPath(); rctx.moveTo(R, R - 10); rctx.lineTo(R - 7, R + 8); rctx.lineTo(R + 7, R + 8); rctx.fill();
  rctx.strokeStyle = 'rgba(95,227,255,0.35)'; rctx.beginPath(); rctx.moveTo(R, R); rctx.lineTo(R - R * 0.6, R - R * 0.8); rctx.moveTo(R, R); rctx.lineTo(R + R * 0.6, R - R * 0.8); rctx.stroke();
}

// ------------------------------------------------------------------ autopilot (test hook)
const auto = { on: false, st: 1, stT: 0, jT: 3, hover: 0, sT: 0 };
const incomingAny = () => G.shots.some((sh) => sh.team === 'E' && (sh.kind === 'missile' || sh.kind === 'plasma') && Math.hypot(sh.x - G.player.pos.x, sh.y - G.player.pos.y - 3, sh.z - G.player.pos.z) < 30);
function autoIntent(dt) {
  const p = G.player; let tgt = null, bd = 1e9;
  if (G.bio) G.bioUrgent = G.bio.touch > 0 || G.enemies.some((e) => e.kind === 'tumor' && e.alive && Math.hypot(e.pos.x, e.pos.z) < 60);
  for (const e of G.enemies) { if (!e.alive || e.dying || e.cloaked || e.hacked || e.tbHeld || !fogSeen(e) || (G.dazzleT > 0 && e.c.distanceTo(p.pos) > 16)) continue; let d = e.c.distanceTo(p.pos) + (G.hf && G.hf.h === e ? 45 : 0) - (G.ctf && G.ctf.flags.P.carrier === e ? 80 : 0) + (G.polar && e.pol === G.polar.p ? 18 : 0) - (G.hill && hillInside(e.pos || e.c) ? 25 : 0) + (e.kind === 'lensgen' ? 400 : e.kind === 'snuffer' && e.st === 'cut' ? -60 : e.kind === 'tuner' && e.st === 'tune' ? -50 : e.kind === 'boss' ? -30 : e.kind === 'sprayer' ? -40 : e.kind === 'cruise' ? (e.c.distanceTo(p.pos) < 120 ? -110 : 60) : e.kind === 'launcher' ? (e.st === 'setup' || e.st === 'fire' ? -45 : -20) : e.kind === 'courier' ? (e.st === 'upload' ? -40 : -10) : e.kind === 'injector' ? -60 : e.kind === 'aerogen' ? (G.enemies.some((t) => t.onDeck === e.deck && t.alive && !t.dying) ? 10 : -60) : e.onDeck ? -40 : e.kind === 'nemesis' ? (e.shield ? 150 : -80) : e.kind === 'icpt' ? (e.ride ? -45 : -5) : e.isBeast ? (behAboard(p) ? -55 : 40) : e.kind === 'chrono' ? -50 - 60 * (1 - e.hp / e.maxHp) : e.kind === 'revert' ? -15 : e.kind === 'mason' ? (e.st === 'charge' ? -25 : -5) : e.kind === 'boarder' ? (e.st === 'drill' ? -95 : -40) : e.kind === 'metronome' ? (G.still && G.still.sync === e ? -60 : -30) : e.kind === 'firebug' ? (e.st === 'drop' ? -70 : -30) : e.kind === 'dribbler' ? (e.st === 'carry' || e.st === 'wind' ? -95 : -5) : e.kind === 'designator' ? (e.st === 'mark' ? -45 : e.st === 'lock' ? -30 : -10) : e.kind === 'jailcell' ? -90 : e.kind === 'jaillock' ? -55 : e.kind === 'jailer' ? (e.st === 'charge' ? -40 : -20) : e.kind === 'furnace' ? -55 : e.kind === 'scorch' ? (e.st === 'beam' || e.st === 'charge' ? -40 : -10) : e.kind === 'dish' ? -50 : e.kind === 'fab' ? -60 : e.kind === 'pump' ? -60 : e.kind === 'bionode' ? (G.bioUrgent ? -60 : -210) : e.kind === 'bloater' ? (e.st === 'hunt' ? -70 : e.charge > 0.4 ? -15 : 10) : e.kind === 'seeder' && e.st === 'dig' ? -70 : e.kind === 'tumor' ? (Math.hypot(e.pos.x, e.pos.z) < 60 ? -120 : 0) : e.kind === 'swapper' && e.st === 'lock' ? -45 : e.kind === 'forklift' && e.loaded ? -8 : e.kind === 'relay' ? -25 : e.kind === 'tower' ? -30 : e.kind === 'citadel' ? (e.shielded ? 90 : -45) : e.kind === 'shade' ? -45 : e.kind === 'mender' ? -35 : e.kind === 'herald' ? -40 : e.kind === 'hijack' ? (e.st === 'chan' || e.st === 'hold' ? -70 : e.st === 'go' ? -40 : -15) : e.kind === 'scav' ? (e.load > 0 ? -50 : -10) : e.kind === 'planter' ? (e.st === 'plant' ? -60 : 0) : e.kind === 'snatcher' && e.carry ? -45 : e.emp ? -15 : e.kind === 'hive' ? -20 : e.kind === 'watch' ? (G.spotT > 0 && e.lock > 0 ? -45 : -10) : e.kind === 'blinker' ? (e.st === 'exposed' || e.st === 'strike' ? -40 : 0) : e.kind === 'swarm' ? (e.c.distanceTo(p.pos) < 12 ? -20 : 60) : e.kind === 'jammer' ? (G.jammed === e ? -45 : -15) : e.kind === 'dropship' ? (e.cargo && e.st !== 'in' ? -60 : e.cargo ? -20 : 400) : e.kind === 'howitzer' ? -25 : e.kind === 'warden' ? (domeAt(p.pos) === e ? -90 : -30) : e.kind === 'crawler' && e.c.distanceTo(p.pos) < 35 ? -30 : e.kind === 'prism' && !(e.vent > 0) && e.fwd.x * (p.pos.x - e.pos.x) + e.fwd.z * (p.pos.z - e.pos.z) > 0 ? 25 : 0); if (G.core) d = d * 0.5 + e.c.distanceTo(G.core.pos) * 0.7; if (G.evac && e.foe && e.foe.isCiv) d -= 35; if (e.kind === 'reviver') d -= e.st === 'chan' ? 50 : 20; if (e.kind === 'marshal') d += e.shroud ? 30 : e.real ? -60 : 0; if (e.kind === 'dazzler') d -= e.st === 'charge' ? 15 : 5; if (e.sabC) d -= 35; if (d < bd) { bd = d; tgt = e; } }
  // pick up repairs when hurt
  let goal = null;
  if (p.hp < p.maxHp * 0.6) for (const k of G.pickups) { const d = k.o.position.distanceTo(p.pos); if (d < 70) { goal = k.o.position; break; } }
  auto.ballMode = null; auto.kickNow = false;
  if (G.ball && !run.won && !goal) {   // mech ball: hunt a carrier; otherwise get behind the ball (as seen from the enemy goal) and shoot it there
    const B = G.ball, carrier = B.carrier && B.carrier.alive && !B.carrier.dying ? B.carrier : null;
    const near = !!tgt && tgt !== carrier && tgt.kind !== 'drone' && tgt.c.distanceTo(p.pos) < 16;
    if (carrier) { tgt = carrier; auto.ballMode = 'carrier'; const dd = Math.hypot(carrier.pos.x - p.pos.x, carrier.pos.z - p.pos.z); if (dd > 16 && p.hp > p.maxHp * 0.35) goal = new V3(Math.min(BALL.FX - 3, carrier.pos.x + 12), 0, carrier.pos.z); }
    else if (!goal && (Math.abs(p.pos.z) > BALL.FZ + 1 || Math.abs(p.pos.x) > BALL.FX + 8)) goal = new V3(Math.max(-BALL.FX + 8, Math.min(BALL.FX - 8, p.pos.x)), 0, 0);   // wandered into the stands: come back
    else if (!(B.freeze > 0) && !B.inNet && !(B.scoredT > 0) && !near && !(G.boss && G.boss.alive && G.boss.c.distanceTo(p.pos) < (p.hp < p.maxHp * 0.6 ? 60 : 24))) {
      const ux0 = -BALL.FX - 2 - B.p.x, uz0 = -B.p.z, ul = Math.hypot(ux0, uz0) || 1, ux = ux0 / ul, uz = uz0 / ul;
      const rx = p.pos.x - B.p.x, rz = p.pos.z - B.p.z, along = rx * ux + rz * uz;
      let gx, gz;
      if (along > -8) { const sg = rx * -uz + rz * ux >= 0 ? 1 : -1; gx = B.p.x - uz * sg * 18 - ux * 10; gz = B.p.z + ux * sg * 18 - uz * 10; }   // wrong side of it: swing round
      else if (Math.abs(rx * -uz + rz * ux) < 3.5 && Math.hypot(rx, rz) < 28 && B.p.x < 45 && B.p.y < B.y0 + BALL.r + 2) {   // lined up: run through it and dash-kick
        gx = B.p.x + ux * 8; gz = B.p.z + uz * 8; auto.kickNow = Math.hypot(rx, rz) < 10 && p.en >= 20;
      } else { gx = B.p.x - ux * 24; gz = B.p.z - uz * 24; }
      gx = Math.max(-BALL.FX + 5, Math.min(BALL.FX - 3, gx)); gz = Math.max(-BALL.FZ + 4, Math.min(BALL.FZ - 4, gz));   // stay on the pitch
      if (Math.hypot(gx - p.pos.x, gz - p.pos.z) > 4) goal = new V3(gx, 0, gz);
      const bt = auto.ballT || (auto.ballT = { kind: 'ball', alive: true, r: BALL.r, c: new V3(), pos: new V3() });
      bt.c.copy(B.p); bt.pos.set(B.p.x, B.p.y - BALL.r, B.p.z); tgt = bt; auto.ballMode = 'ball';
    }
  }
  if (G.topple && !goal && !run.won) {   // demolition: get out of a strip about to be crushed; otherwise break the supports, keeping for last the one whose strip holds the most enemies
    const dz = toppleDanger(p.pos.x, p.pos.z);
    if (dz) goal = new V3(p.pos.x + dz.nx * 14, 0, p.pos.z + dz.nz * 14);
    else {
      const q = topplePlan(p.pos.x, p.pos.z), bz = G.boss && G.boss.alive && !G.boss.dying, close = (bz && !(q && q.t.left === 1)) || (!!tgt && (tgt.c.distanceTo(p.pos) < 18 || (tgt.c.distanceTo(p.pos) < 30 && p.hp < p.maxHp * 0.6)));
      if (q && !close) {
        const lt = auto.tpT || (auto.tpT = { kind: 'pillar', alive: true, r: TOPPLE.pR, c: new V3(), pos: new V3() });
        lt.c.copy(q.ent.c); lt.pos.copy(q.ent.c); tgt = lt;
        const t0 = q.t, sd = ((p.pos.x - t0.x) * q.dz - (p.pos.z - t0.z) * q.dx) >= 0 ? 1 : -1;   // on the cross lane, beside the face and clear of its strip
        let gx = t0.x + q.dx * 9 + q.dz * sd * 22, gz = t0.z + q.dz * 9 - q.dx * sd * 22;
        const oz = Math.abs(p.pos.z - t0.z), ox = Math.abs(p.pos.x - t0.x);   // far off: get onto one of this spire's lanes first, the city blocks are in the way
        if (Math.min(oz, ox) > 9 && Math.hypot(gx - p.pos.x, gz - p.pos.z) > 30) { if (oz < ox) { gx = p.pos.x; gz = t0.z; } else { gx = t0.x; gz = p.pos.z; } }
        if (Math.hypot(gx - p.pos.x, gz - p.pos.z) > 5) goal = new V3(gx, 0, gz);
      }
    }
  }
  if (G.lens && !goal && !run.won) {   // mirror array: step out of the beam; otherwise turn the mirror the route needs (unless hurt with something close)
    const dz = lensDanger(p.pos.x, p.pos.z, p.pos.y, p.height);
    if (dz) goal = new V3(p.pos.x + dz.nx * 12, 0, p.pos.z + dz.nz * 12);
    else if (G.lens.gens.some((g) => g.alive)) {
      const m = lensPlan(p.pos.x, p.pos.z), close = !!tgt && tgt.kind !== 'lensgen' && tgt.c.distanceTo(p.pos) < 22 && p.hp < p.maxHp * 0.75;
      if (m && !close) {
        const lt = auto.lensT || (auto.lensT = { kind: 'mirror', alive: true, r: LENS.coreR, c: new V3(), pos: new V3() });
        lt.c.copy(m.ent.c); lt.pos.set(m.x, m.ent.c.y - 1, m.z); tgt = lt;
        const dd = Math.hypot(m.x - p.pos.x, m.z - p.pos.z); if (dd > 55) goal = new V3(m.x + (p.pos.x - m.x) / dd * 32, 0, m.z + (p.pos.z - m.z) / dd * 32);
      }
    }
  }
  if (!goal) for (const e of G.enemies) {
    if (e.kind !== 'jet' || !e.alive || !e.av || (e.st !== 'tele' && e.st !== 'strafe')) continue;
    const ax = e.A.x, az = e.A.z, dx = e.B.x - ax, dz = e.B.z - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p.pos.x - ax) * dx + (p.pos.z - az) * dz) / L2)), cx = ax + dx * t, cz = az + dz * t, dd = Math.hypot(p.pos.x - cx, p.pos.z - cz);
    if (dd < 7) { let nx = p.pos.x - cx, nz = p.pos.z - cz; if (dd < 0.5) { nx = -dz; nz = dx; } const nl = Math.hypot(nx, nz) || 1; goal = new V3(p.pos.x + nx / nl * 14, 0, p.pos.z + nz / nl * 14); break; }
  }
  auto.shade = false;
  if (!goal && G.flare && G.flare.st !== 'calm' && (G.flare.st === 'flare' || G.flare.t < 2.2)) {
    if (!auto.shadeP || G.time - (auto.shadeAt || 0) > 1 || !inShade(auto.shadeP.x, 2.5, auto.shadeP.z)) {   // nearest spot on the dark side of a tall building
      auto.shadeAt = G.time; auto.shadeP = null; let bd = 1e9; const sx = G.sunDir.x, sz = G.sunDir.z, sl = Math.hypot(sx, sz) || 1;
      for (const so of solids) {
        if (so.max.y < 7) continue;
        const cx = (so.min.x + so.max.x) / 2, cz = (so.min.z + so.max.z) / 2, hx = (so.max.x - so.min.x) / 2, hz = (so.max.z - so.min.z) / 2;
        if (Math.hypot(cx - p.pos.x, cz - p.pos.z) > 90) continue;
        const ext = Math.abs(sx / sl) * hx + Math.abs(sz / sl) * hz;
        for (const off of [3.5, 7]) { const qx = cx - sx / sl * (ext + off), qz = cz - sz / sl * (ext + off); if (!inShade(qx, 2.5, qz)) continue; const dd = Math.hypot(qx - p.pos.x, qz - p.pos.z); if (dd < bd) { bd = dd; auto.shadeP = new V3(qx, 0, qz); } }
      }
    }
    if (auto.shadeP && G.flare.exposed) { goal = auto.shadeP.clone(); auto.shade = true; }
    else if (auto.shadeP && Math.hypot(auto.shadeP.x - p.pos.x, auto.shadeP.z - p.pos.z) < 6) auto.shade = true;   // hold the spot
  }
  if (G.thunder && G.thunder.lock && G.thunder.lock.isP && G.thunder.lock.react) auto.shade = true;   // drop out of the sky before the bolt
  if (!goal) for (const e of G.enemies) {
    if (e.kind !== 'leaper' || !e.alive || e.st !== 'air' || !e.autoD || e.ft < 0.35) continue;
    const dx = p.pos.x - e.B.x, dz = p.pos.z - e.B.z, dd = Math.hypot(dx, dz);
    if (dd < LEAP.R + 3) { const nl = dd || 1; goal = new V3(e.B.x + dx / nl * (LEAP.R + 8), 0, e.B.z + dz / nl * (LEAP.R + 8)); break; }
  }
  if (!goal) for (const e of G.enemies) {
    if (e.kind !== 'rammer' || !e.alive || e.st !== 'aim' || !e.autoD || e.stT > 0.75) continue;
    const px = p.pos.x - e.pos.x, pz = p.pos.z - e.pos.z, along = px * e.dir.x + pz * e.dir.z, side = px * -e.dir.z + pz * e.dir.x;
    if (along > -4 && along < RAM.len + 4 && Math.abs(side) < RAM.hitW + 4) { const sg = side >= 0 ? 1 : -1; goal = new V3(p.pos.x - e.dir.z * sg * 14, 0, p.pos.z + e.dir.x * sg * 14); break; }
  }
  if (!goal && G.quake) for (const f of G.quake.fis) {
    if (!f.autoD || (f.st === 'warn' && f.t > 0.9)) continue;
    const px = p.pos.x - f.ax, pz = p.pos.z - f.az, side = px * -f.uz + pz * f.ux;
    if (fissureDist(f, p.pos.x, p.pos.z) < QUAKE.fW + 3) { const sg = side >= 0 ? 1 : -1; goal = new V3(p.pos.x - f.uz * sg * 10, 0, p.pos.z + f.ux * sg * 10); break; }
  }
  if (!goal && G.cranes) for (const c of G.cranes) {
    if (!(c.st === 'on' || (c.st === 'fall' && c.t > 0.2)) || !c.autoD) continue;
    const dx = p.pos.x - c.x, dz = p.pos.z - c.z, dd = Math.hypot(dx, dz);
    if (dd < (c.st === 'fall' ? MAGNET.dropR + 3 : 24)) { const nl = dd || 1; goal = new V3(c.x + dx / nl * 45, 0, c.z + dz / nl * 45); break; }
  }
  if (!goal && run.ring) {
    const Rg = run.ring, nx = Rg.t < Rg.T, cx = nx ? Rg.x1 : Rg.x, cz = nx ? Rg.z1 : Rg.z, cr = nx ? Rg.r1 : Rg.r;
    const dc = Math.hypot(p.pos.x - cx, p.pos.z - cz), dn = Math.hypot(p.pos.x - Rg.x, p.pos.z - Rg.z);
    if (dn > Rg.r - 8 || (nx && dc > cr - 10 + (Rg.wait > 0 ? 20 : 0))) goal = new V3(cx, 0, cz);
  }
  if (!goal && G.wanted && !run.won) {   // most wanted: board the shuttle; hide when hot and hurt; stomp shrunk enemies
    const W = G.wanted;
    if (W.ext) { const dd = Math.hypot(W.ext.x - p.pos.x, W.ext.z - p.pos.z); if (dd > 3 || W.ext.st !== 'down') goal = new V3(W.ext.x, 0, W.ext.z); }
    else {
      if (!run.apHide && run.t > (run.apHideCd || 0) && W.stars >= 3 && p.hp < p.maxHp * 0.55) { run.apHide = run.t + 25; run.apHideSt = W.stars; }
      if (run.apHide && (run.t > run.apHide || W.stars <= Math.max(1, run.apHideSt - 2))) { run.apHide = 0; run.apHideCd = run.t + 20; }
      if (run.apHide) { let hb = null, hd = 1e9; for (const h of W.hides) { const dd = Math.hypot(h.x - p.pos.x, h.z - p.pos.z); if (dd < hd) { hd = dd; hb = h; } } if (hb) goal = new V3(hb.x, 0, hb.z); auto.hideAt = hb; } else auto.hideAt = null;
    }
    if (!goal && G.shrunk && p.hp > p.maxHp * 0.4) for (const h of G.shrunk) if (h.alive && h.shrinkK <= WEAPONS.shrink.crushK && h.pos && h.pos.y - groundAt(h.pos.x, h.pos.z, h.pos.y + 1) < 1.5 && Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z) < 30) { goal = h.pos.clone(); break; }
  }
  if (!goal && G.shrunk && G.shrunk.size && !G.wanted && p.hp > p.maxHp * 0.4) for (const h of G.shrunk) if (h.alive && h.shrinkK <= WEAPONS.shrink.crushK && h.pos && h.pos.y - groundAt(h.pos.x, h.pos.z, h.pos.y + 1) < 1.5 && Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z) < 25) { goal = h.pos.clone(); break; }
  if (!goal && G.hill && !run.won) {   // king of the hill: stand in the zone (head for the next one when it is about to move)
    const H = G.hill, nx = H.next >= 0 && H.t < 3 ? H.npos : H.pos, dz = Math.hypot(nx.x - p.pos.x, nx.z - p.pos.z);
    const bossUp = !!(G.boss && G.boss.alive);   // the Tyrant in the zone: fight it near the zone rather than standing still in it
    if (dz > HILL.R * (bossUp ? 2.5 : 0.5) && !(p.hp < p.maxHp * 0.25 && dz < 60 && H.state !== 'E')) goal = nx;
    if (goal && G.mwalls.length) goal = mwallDetour(p.pos, goal);
    if (dz < HILL.R * 0.8 && p.hp > p.maxHp * 0.5 && !bossUp) auto.lamp = true;
  }
  if (!goal && run.capture && !run.finalOn) {
    let zb = null, zs = 1e9;
    for (const z of run.zones) { const d = Math.hypot(z.x - p.pos.x, z.z - p.pos.z); const sc = z.own === 'P' ? (z.ein ? d * 0.6 : 1e9) : d; if (sc < zs) { zs = sc; zb = z; } }
    if (zb && Math.hypot(zb.x - p.pos.x, zb.z - p.pos.z) > ZONE_R * 0.55) goal = zb.pos;
  }
  if (!goal && run.extract && !run.won) {
    let zb = run.evac, zs = 1e9;
    if (!zb) for (const z of run.zones) { if (z.kind !== 'cache' || z.k >= 1) continue; const d = Math.hypot(z.x - p.pos.x, z.z - p.pos.z) - (z.k > 0 ? 200 : 0); if (d < zs) { zs = d; zb = z; } }
    const busy = !run.evac && !(zb && zb.k > 0) && G.enemies.filter((e) => e.alive && !e.cloaked && e.kind !== 'crawler' && e.c.distanceTo(p.pos) < (e.kind === 'turret' ? 60 : 90)).length >= 2;   // clear the area before the next cache
    if (zb && !busy && Math.hypot(zb.x - p.pos.x, zb.z - p.pos.z) > zb.R * 0.5) goal = zb.pos;
  }
  // prism facing us: circle round to its side instead of shooting into the mirror
  const mirror = !!tgt && tgt.kind === 'prism' && !(tgt.stunT > 0) && !(tgt.vent > 0) && tgt.fwd.x * (p.pos.x - tgt.pos.x) + tgt.fwd.z * (p.pos.z - tgt.pos.z) > PRISM.arc * Math.hypot(p.pos.x - tgt.pos.x, p.pos.z - tgt.pos.z);
  const refl = (w) => w.d.type === 'missile' || (w.d.type === 'bullet' && !w.d.grenade);
  if (!goal && mirror) { const rx = -tgt.fwd.z, rz = tgt.fwd.x, sg = rx * (p.pos.x - tgt.pos.x) + rz * (p.pos.z - tgt.pos.z) >= 0 ? 1 : -1; goal = new V3(tgt.pos.x + rx * sg * 24 - tgt.fwd.x * 8, 0, tgt.pos.z + rz * sg * 24 - tgt.fwd.z * 8); }
  auto.lamp = false;
  if (!goal && G.blackout && !G.blackout.final && !run.won) {   // blackout: relight the nearest dark substation (land on its pad), unless something is close or cutting one
    const B = G.blackout; let Q = null, bd = 1e9; for (const s of B.subs) if (!s.lit) { const dd = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); if (dd < bd) { bd = dd; Q = s; } }
    const td = tgt ? tgt.c.distanceTo(p.pos) : 1e9, close = (!!tgt && tgt.kind === 'snuffer' && tgt.st === 'cut' && td < 50) || (td < 14 && !tgt.flying) || (!!Q && Q.contested && bd < 14) || (td < 28 && p.hp < p.maxHp * 0.5);   // drones cannot stall a relight: do not leave the pad for them
    if (Q && Q.contested && bd < 14) {   // something on the ground is stalling the relight: that is the target
      let cb = null, cd = 1e9; for (const e of G.enemies) { if (!e.alive || e.dying || e.flying || !e.pos || e.kind === 'boss' || e.isObjective || e.holo) continue; const dd = Math.hypot(e.pos.x - Q.x, e.pos.z - Q.z); if (dd < BLACK.contest && dd < cd) { cd = dd; cb = e; } }
      if (cb) tgt = cb;
    }
    if (Q && !close) {
      let gx = Q.x + 4.6, gz = Q.z;
      const oz = Math.abs(p.pos.z - Q.z), ox = Math.abs(p.pos.x - Q.x);   // far off: get onto one of its lanes first, the blocks are in the way
      if (Math.min(oz, ox) > 9 && bd > 30) { if (oz < ox) { gx = p.pos.x; gz = Q.z; } else { gx = Q.x; gz = p.pos.z; } }
      goal = new V3(gx, 0, gz); if (bd < 14) auto.lamp = true;
    }
  }
  if (!goal && G.fort) { const busy = tgt && tgt.c.distanceTo(p.pos) < 32 && run.breakT <= 0; const pd = busy ? null : fortGoal(p.pos.x, p.pos.z);
    if (pd) { goal = new V3(pd.x, 0, pd.z); if (Math.hypot(pd.x - p.pos.x, pd.z - p.pos.z) < 14) auto.lamp = true; } }
  if (!goal && G.salv && !run.finalOn) { const S = G.salv, pd = S.pad; const c = S.carried < SALV.carry ? nearestCore(p.pos.x, p.pos.z, S.carried >= 2 ? 30 : 75) : null;
    if (c) { goal = new V3(c.x, 0, c.z); if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) < 14) auto.lamp = true; }
    else if (S.carried > 0 && (S.carried >= 2 || !nearestCore(p.pos.x, p.pos.z, 90))) { goal = new V3(pd.x, 0, pd.z); if (Math.hypot(pd.x - p.pos.x, pd.z - p.pos.z) < 14) auto.lamp = true; } }
  if (!goal && G.depot) { const c = nearestCharge(p.pos.x, p.pos.z); auto.far = false; if (c) { goal = new V3(c.x, 0, c.z); const cd = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); auto.far = cd > 30; if (cd < 16) auto.lamp = true; auto.defGo = (auto.defGo || 0) + dt; } }   // defuse charges before anything else
  if (!goal && G.fog) { let L = null, bd = 1e9; for (const l of G.fog.lamps) if (!l.lit) { const dd = Math.hypot(l.x - p.pos.x, l.z - p.pos.z); if (dd < bd) { bd = dd; L = l; } } const busy = tgt && tgt.c.distanceTo(p.pos) < 40; if (L && !busy) { goal = new V3(L.x, 0, L.z); if (bd < 16) auto.lamp = true; auto.lampGo = (auto.lampGo || 0) + dt; } }   // light the fog lamps between fights
  if (G.cave) { const F = caveFalling().find((q) => q.roll && q.t < 1.0 && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < CAVEX.R + 1.5); if (F) { const dx = p.pos.x - F.x, dz = p.pos.z - F.z, L = Math.hypot(dx, dz) || 1; goal = new V3(F.x + dx / L * (CAVEX.R + 9), 0, F.z + dz / L * (CAVEX.R + 9)); } }   // crystal caverns: step out of a red ring (not always)
  if (G.glad) { const V = gladVentAt(p.pos.x, p.pos.z, 3.5); if (V && V.dodge) { const dx = p.pos.x - V.x, dz = p.pos.z - V.z, L = Math.hypot(dx, dz) || 1; goal = new V3(V.x + dx / L * (GLAD.ventR + 10), 0, V.z + dz / L * (GLAD.ventR + 10)); } }
  if (!goal && G.saws.some((S) => S.owner === p)) { let be = null, bd = 32; for (const e of G.enemies) { if (!e.alive || e.dying || !e.c || e.kind === 'boss' || e.kind === 'drone') continue; const dd = e.c.distanceTo(p.pos); if (dd < bd) { bd = dd; be = e; } } if (be) goal = new V3(be.pos.x, 0, be.pos.z); }   // orbit saws up: wade in
  if (!goal && G.ctf && !run.won) { const S = G.ctf, FP = S.flags.P, FE = S.flags.E; let g = null, land = true;   // ctf: chase your flag's carrier, return a dropped flag, else go for theirs / bring it home
    if (FP.st === 'carried' && FP.carrier && FP.carrier !== p) { if (Math.hypot(FP.carrier.pos.x - p.pos.x, FP.carrier.pos.z - p.pos.z) > 18) g = FP.carrier.pos; land = false; }
    else if (FP.st === 'dropped') g = FP.pos;
    else if (FE.carrier === p) g = FP.home;
    else if (FE.st !== 'carried' && !(G.boss && G.boss.alive && G.boss.pos.distanceTo(FE.pos) < 55 && p.hp < p.maxHp * 0.8)) g = FE.pos;   // the Tyrant on the flag: fight it first unless healthy
    if (g) { goal = new V3(g.x, 0, g.z); if (land && Math.hypot(g.x - p.pos.x, g.z - p.pos.z) < 16) auto.lamp = true; } }
  if (G.heat && !(G.heat.lockT > 0)) { const H = G.heat;   // heatwave: run hot -> go cool off in the nearest pool, stay until cold
    if (H.h > 74) auto.hwCool = true; else if (H.h < 22) auto.hwCool = false;
    if (auto.hwCool) { let q = null, bq = 1e9; for (const c of H.pools) { const dd = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (dd < bq) { bq = dd; q = c; } } if (q && bq < 110) goal = bq > 3 ? new V3(q.x, 0, q.z) : null; } }
  if (G.nem && !G.nem.fired) { const S = G.nem, N = S.ent, nd = N && N.alive && N.shield ? Math.hypot(N.pos.x - p.pos.x, N.pos.z - p.pos.z) : 1e9;   // hunted: grab the nearest cell, then wait in the trap; run from the Nemesis
    if (!S.armed) { let c = null, bc = 1e9; for (const q of S.cells) { if (q.got) continue; const dd = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (dd < bc) { bc = dd; c = q; } } if (c) goal = new V3(c.x, 0, c.z); }
    else goal = Math.hypot(p.pos.x, p.pos.z) > 4 ? new V3(0, 0, 0) : null;
    if (nd < 11 && !(S.armed && Math.hypot(p.pos.x, p.pos.z) < NEM.trapR) && !(goal && Math.hypot(goal.x - p.pos.x, goal.z - p.pos.z) < 7)) { const ax = p.pos.x - N.pos.x, az = p.pos.z - N.pos.z, al = Math.hypot(ax, az) || 1; let gx = ax / al, gz = az / al; if (goal) { const bx = goal.x - p.pos.x, bz = goal.z - p.pos.z, bl = Math.hypot(bx, bz) || 1; gx += bx / bl * 0.6; gz += bz / bl * 0.6; } goal = new V3(p.pos.x + gx * 20, 0, p.pos.z + gz * 20); } }
  if (G.aer && !run.finalOn && !G.aer.ride) { const S = G.aer, on = S.decks.find((D) => !D.dead && Math.abs(p.pos.x - D.x) < 13 && Math.abs(p.pos.z - D.z) < 13 && p.pos.y > D.h - 1.5);   // aerie: ride a pad to the nearest live deck, stay on it
    if (on) goal = new V3(on.x + (p.pos.x - on.x) * 0.3, 0, on.z + (p.pos.z - on.z) * 0.3);
    else if (!goal && p.hp > p.maxHp * 0.35) { let q = null, bq = 1e9; for (const c of S.pads) { if (c.D.dead) continue; const dd = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (dd < bq) { bq = dd; q = c; } } if (q) { goal = new V3(q.x, 0, q.z); if (bq < 18) auto.lamp = true; } } }
  auto.hoseB = null;
  if (G.fire && !goal) { const F = G.fire, near = G.enemies.some((e) => e.alive && !e.dying && e.c && e.c.distanceTo(p.pos) < 30 && !e.flying) || G.enemies.filter((e) => e.alive && !e.dying && e.c && e.c.distanceTo(p.pos) < 60).length >= 3 || G.bosses.some((b) => b.alive);   // inferno: fight fires between fights
    let B = null, bs = -1e9; for (const b of F.B) { if (b.st !== 'burn') continue; const dd = Math.hypot(b.x - p.pos.x, b.z - p.pos.z), sc = b.f * 120 + b.fullT * 40 - dd * 0.5; if (sc > bs) { bs = sc; B = b; } }
    if (B && (!near || (B.f > 0.85 && p.hp > p.maxHp * 0.6)) && p.hp > p.maxHp * 0.35) {
      const hose = G.pw.R.d.type === 'hose' || G.pw.L.d.type === 'hose', ex = Math.max(0, Math.abs(p.pos.x - B.x) - B.w / 2), ez = Math.max(0, Math.abs(p.pos.z - B.z) - B.d / 2), ed = Math.hypot(ex, ez);
      const want = hose ? 16 : 5;
      if (ed > want + 3) { const ox = Math.max(B.x - B.w / 2, Math.min(B.x + B.w / 2, p.pos.x)), oz = Math.max(B.z - B.d / 2, Math.min(B.z + B.d / 2, p.pos.z)), dx = p.pos.x - ox, dz = p.pos.z - oz, dl = Math.hypot(dx, dz) || 1; goal = new V3(ox + dx / dl * want, 0, oz + dz / dl * want); }
      if (hose && ed < 30) auto.hoseB = B;
    } }
  if (HEX.on && p.pos.y < 5) { const hi = hexIdx(p.pos.x, p.pos.z);   // collapse: step off a cracking tile (not always), dodge a shatterer slam
    if (hi >= 0 && HEX.st[hi] === 1) { if (auto.hxR === undefined) auto.hxR = Math.random() < 0.7; if (auto.hxR) { let bi = -1, bd = 1e9; for (let i = 0; i < HEX.n; i++) { if (HEX.st[i] !== 0) continue; const dd = Math.hypot(HEX.x[i] - p.pos.x, HEX.z[i] - p.pos.z); if (dd > 13 && dd < bd) { bd = dd; bi = i; } } if (bi >= 0) goal = new V3(HEX.x[bi], 0, HEX.z[bi]); } } else auto.hxR = undefined; }
  { const sh = G.enemies.find((e) => e.kind === 'shatterer' && e.alive && e.st === 'wind' && Math.hypot(e.spot.x - p.pos.x, e.spot.z - p.pos.z) < SHAT.R + 2);
    if (sh && sh.dodge < 0.6) { const dx = p.pos.x - sh.spot.x, dz = p.pos.z - sh.spot.z, dd = Math.hypot(dx, dz) || 1; goal = new V3(p.pos.x + dx / dd * 14, 0, p.pos.z + dz / dd * 14); } }
  { const sw = G.enemies.find((e) => e.kind === 'swatter' && e.alive && e.st === 'wind' && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < SWAT.coneR + 3);   // swatter charging overhead: slip out of the cone (not always)
    if (sw && sw.dodge < 0.55) { const dx = p.pos.x - sw.pos.x, dz = p.pos.z - sw.pos.z, dd = Math.hypot(dx, dz) || 1; goal = new V3(p.pos.x + dx / dd * 16, 0, p.pos.z + dz / dd * 16); } }
  if (G.bh && G.bh.st === 'live') { const dx = p.pos.x - BH.x, dz = p.pos.z - BH.z, d = Math.hypot(dx, dz) || 1;   // singularity: get out of the inner pull
    if (d < G.bh.R + 24) goal = new V3(BH.x + dx / d * 75, 0, BH.z + dz / d * 75); }
  if (G.atom && !run.finalOn) { const A = G.atom;   // meltdown: restart the nearest pump; wash off a heavy dose first
    let Q = null, bd = 1e9; for (const q of A.pumps) if (!q.fixed) { const dd = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (dd < bd) { bd = dd; Q = q; } }
    if (A.dose > 95 && !(Q && Q.k > 0.5 && bd < 10)) auto.decon = true; else if (A.dose < 20) auto.decon = false;
    if (auto.decon) { let D = null, dd = 1e9; for (const d of A.pads) { const x = Math.hypot(d.x - p.pos.x, d.z - p.pos.z); if (x < dd) { dd = x; D = d; } } if (D) { goal = new V3(D.x, 0, D.z); if (dd < 14) auto.lamp = true; } }
    else if (Q && !goal) { const busy = tgt && tgt.kind === 'bloater' && tgt.st === 'hunt'; if (!busy) { goal = new V3(Q.x, 0, Q.z); if (bd < 16) auto.lamp = true; } } }
  if (!goal && G.supply) { const c = nearestCrate(p.pos.x, p.pos.z, 80); if (c && (c.st === 'ground' || c.obj.position.y < 20)) { goal = new V3(c.x, 0, c.z); auto.crateGo = (auto.crateGo || 0) + dt; } }   // race the enemies to supply crates
  if (!goal && G.rift && tgt && !(p.riftCd > 0)) { const dT = Math.hypot(tgt.pos.x - p.pos.x, tgt.pos.z - p.pos.z); if (dT > 60) for (const g of G.rift.gates) { const dg = Math.hypot(g.x - p.pos.x, g.z - p.pos.z), dt2 = Math.hypot(g.twin.x - tgt.pos.x, g.twin.z - tgt.pos.z); if (dg < 45 && dg + dt2 < dT - 30) { goal = new V3(g.x, 0, g.z); auto.riftGo = (auto.riftGo || 0) + dt; break; } } }   // take a rift gate as a shortcut
  if (!goal && tgt) { const wd = domeAt(tgt.c); if (wd && p.pos.distanceTo(wd.pos) > wd.R * 0.55 && wd.dp > wd.maxDp * 0.35) goal = wd.pos; }
  auto.bh = null;
  if (G.beast && G.beast.alive && !run.won) { const B = G.beast, hd = Math.hypot(B.pos.x - p.pos.x, B.pos.z - p.pos.z);   // behemoth: fly onto the deck and stay there
    if (behAboard(p)) { goal = new V3(B.pos.x + (p.pos.x - B.pos.x) * 0.25, 0, B.pos.z + (p.pos.z - B.pos.z) * 0.25); auto.bh = 'on'; }
    else if (p.hp > p.maxHp * 0.3 || !goal) { const low = p.pos.y < BEAST.deckY + 1, k = low && hd > 1 ? 19 / hd : 0;   // climbing: keep outside the shell rim until above the deck
      goal = new V3(B.pos.x + (p.pos.x - B.pos.x) * k, 0, B.pos.z + (p.pos.z - B.pos.z) * k); auto.bh = hd < 26 ? 'climb' : 'go';
      if (hd < 40 && p.pos.y < 2 && p.en < 80) { const k2 = 30 / (hd || 1); goal = new V3(B.pos.x + (p.pos.x - B.pos.x) * k2, 0, B.pos.z + (p.pos.z - B.pos.z) * k2); auto.bh = 'wait'; } } }   // charge up before the 16 m climb
  if (G.train && G.train.alive) {
    const T = G.train;
    for (const C of T.cars) {
      const dx = p.pos.x - C.pos.x, dz = p.pos.z - C.pos.z, al = dx * C.tan.x + dz * C.tan.z, sd = dx * -C.tan.z + dz * C.tan.x;
      const inWay = C === T.cars[0] ? al > -8 && al < 40 : Math.abs(al) < C.len / 2 + 4;
      if (inWay && Math.abs(sd) < 6.5 && p.pos.y < 6) { const sg = sd >= 0 ? 1 : -1; auto.trackGoal = new V3(p.pos.x - C.tan.z * sg * 16, 0, p.pos.z + C.tan.x * sg * 16); auto.trackT = 1.0; break; }
    }
  }
  if (auto.trackT > 0) { auto.trackT -= dt; goal = auto.trackGoal; }
  if (GRID.on) for (const z of G.zones) {   // charged floor sector: walk off it during the warning, ride out the discharge in the air
    const dx = p.pos.x - z.x, dz = p.pos.z - z.z; if (Math.max(Math.abs(dx), Math.abs(dz)) > 21) continue;
    if (z.autoR === undefined) z.autoR = Math.random() < 0.7;
    if (!z.autoR) continue;
    if (z.st === 'warn' && !goal) { goal = Math.abs(dx) > Math.abs(dz) ? new V3(z.x + Math.sign(dx || 1) * 28, 0, p.pos.z) : new V3(p.pos.x, 0, z.z + Math.sign(dz || 1) * 28); }
  }
  if (G.maze && !goal) for (const w of G.maze.walls) {   // a wall about to rise under you: step off its footprint
    if (!(w.warnT > 0) || !w.autoR || Math.abs(p.pos.x - w.x) > w.hw + 3 || Math.abs(p.pos.z - w.z) > w.hd + 3) continue;
    goal = w.rot ? new V3(w.x + (Math.sign(p.pos.x - w.x) || 1) * (w.hw + 8), 0, p.pos.z) : new V3(p.pos.x, 0, w.z + (Math.sign(p.pos.z - w.z) || 1) * (w.hd + 8)); break;
  }
  if (G.factory && !goal) for (const pr of G.presses) {   // a press about to slam: step off the plate along the belt (a human misses some)
    if (pr.st === 'idle' || pr.st === 'rise') { pr.autoR = undefined; continue; }
    if (pr.autoR === undefined) pr.autoR = Math.random() < 0.7;
    if (!pr.autoR || Math.abs(p.pos.x - pr.x) > FACT.plate + 3 || Math.abs(p.pos.z - pr.z) > FACT.plate + 3 || p.pos.y > 7) continue;
    goal = new V3(pr.x + (Math.sign(p.pos.x - pr.x) || 1) * (FACT.plate + 7), 0, p.pos.z); break;
  }
  if (!goal) for (const t of G.twisters) {   // tornado: get out of the funnel's reach, sideways to its path
    const dx = p.pos.x - t.x, dz = p.pos.z - t.z, dl = Math.hypot(dx, dz) || 1;
    if (t.autoR === undefined || (t.autoRT = (t.autoRT || 0) - dt) <= 0) { t.autoR = Math.random() < 0.6; t.autoRT = 6; }
    if (t.autoR && dl < TWIST.pull + 6) { goal = new V3(t.x + dx / dl * (TWIST.pull + 14), 0, t.z + dz / dl * (TWIST.pull + 14)); break; }
  }
  if (!goal && G.inAcid) for (const c of G.acid) { const dx = p.pos.x - c.x, dz = p.pos.z - c.z, dl = Math.hypot(dx, dz) || 1; if (dl < c.R) { goal = new V3(c.x + dx / dl * (c.R + 8), 0, c.z + dz / dl * (c.R + 8)); break; } }
  if (G.lance && !G.lance.hijack && G.lance.st !== 'idle') { const L = G.lance, dx = p.pos.x - L.x, dz = p.pos.z - L.z, dl = Math.hypot(dx, dz) || 1;
    if (L.autoT === undefined || (L.autoT -= dt) <= 0) { L.autoT = 3; L.autoR = Math.random() < 0.7; }   // a human doesn't always watch the beam
    if (L.autoR && L.st === 'drop' && dl < L.R + 12) goal = new V3(p.pos.x + (dx / dl) * 16, 0, p.pos.z + (dz / dl) * 16);
    else if (L.autoR && dl < L.R + 9) { const sx = L.st === 'sprint' || L.st === 'warn' ? -L.dir.z : 0, sz = L.st === 'sprint' || L.st === 'warn' ? L.dir.x : 0, sg = Math.sign(dx * sx + dz * sz) || 1; goal = new V3(p.pos.x + (dx / dl) * 14 + sx * sg * 14, 0, p.pos.z + (dz / dl) * 14 + sz * sg * 14); } }
  if (!goal && G.fires.length) for (const f of G.fires) { const dx = p.pos.x - f.x, dz = p.pos.z - f.z, dl = Math.hypot(dx, dz) || 1; if (dl < f.R + 1 && p.pos.y - f.y < 3) { goal = new V3(f.x + dx / dl * (f.R + 6), 0, f.z + dz / dl * (f.R + 6)); break; } }
  if (!goal && G.decap && !run.won) {
    const S = G.decap;
    if (S.found && S.real && S.real.alive) { if (Math.hypot(S.real.pos.x - p.pos.x, S.real.pos.z - p.pos.z) > 30) goal = S.real.pos; }
    else { let m0 = null, bd = 1e9; for (const m of S.ms) if (m.alive && !m.known) { const dd = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z); if (dd < bd) { bd = dd; m0 = m; } } if (m0 && (bd > 18 || !clearLine(p.center(new V3()), m0.c))) goal = m0.pos; }
  }
  auto.plant = false;
  if (!goal && G.sabot && !run.won) {
    const S = G.sabot; let away = null, C = null;
    for (const c of S.charges) { const cd = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (c.t < 5 && cd < SABOT.blast + 5) { const dl = cd || 1; away = new V3(c.x + (p.pos.x - c.x) / dl * 32, 0, c.z + (p.pos.z - c.z) / dl * 32); } if (c.k > 0 || G.enemies.some((e) => e.sabC === c && e.alive && !e.dying)) C = C || c; }
    if (away) goal = away;
    else if (C) { if (Math.hypot(C.x - p.pos.x, C.z - p.pos.z) > 20) goal = new V3(C.x, 0, C.z); }
    else { const g = sabTarget(p.pos); if (g) { const gd = Math.hypot(g.x - p.pos.x, g.z - p.pos.z); if (gd > 3) goal = new V3(g.x, 0, g.z); if (gd < 16) auto.plant = true; } }
  }
  if (!goal && G.evac) {   // go to the civilians under fire, else stay with the walking columns
    let C = null, bd = 1e9; for (const e of G.enemies) if (e.alive && !e.dying && !e.hacked && e.foe && e.foe.isCiv && e.foe.alive) { const dd = Math.hypot(e.foe.pos.x - p.pos.x, e.foe.pos.z - p.pos.z); if (dd < bd) { bd = dd; C = e.foe; } }
    if (C && bd > 26) goal = new V3(C.pos.x, 0, C.pos.z);
    else if (!C && !tgt) { const w = evacWalking(); if (w.length) { let mx = 0, mz = 0; for (const c of w) { mx += c.pos.x; mz += c.pos.z; } mx /= w.length; mz /= w.length; if (Math.hypot(mx - p.pos.x, mz - p.pos.z) > 40) goal = new V3(mx, 0, mz); } }
  }
  if (!goal && G.sky) { let L = null, bd = 1e9; for (const e of G.enemies) if (e.kind === 'launcher' && e.alive) { const dd = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - (e.st === 'setup' || e.st === 'fire' ? 40 : 0); if (dd < bd) { bd = dd; L = e; } } if (L && Math.hypot(L.pos.x - p.pos.x, L.pos.z - p.pos.z) > 34) goal = new V3(L.pos.x, 0, L.pos.z); }
  if (!goal && G.courier && G.courier.c.alive) { const c = G.courier.c, dl = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z); if (dl > (c.st === 'upload' ? 16 : 24)) goal = new V3(c.pos.x, 0, c.pos.z); }
  auto.gate = null;
  if (!goal && run.beacon && G.beacon && !G.beacon.done) { const g = beaconNext(); if (g) { goal = new V3(g.x, 0, g.z); auto.gate = g; } }
  if (!goal && run.lane && G.lane) {   // push: stand off short of the next objective, fall back if the base is in trouble
    const o = laneObjective(), home = G.core && G.core.alive ? G.core : null;
    const threat = home && home.hp < home.maxHp * 0.8 && G.enemies.some((e) => e.alive && !e.dying && e.pos && !e.isObjective && Math.hypot(e.pos.x - home.pos.x, e.pos.z - home.pos.z) < 40);
    if (threat && Math.hypot(p.pos.x - home.pos.x, p.pos.z - home.pos.z) > 30) goal = home.pos;
    else if (o && !threat) { let fx0 = home ? home.pos.x - 20 : 100; for (const t of G.lane.troops) if (t.alive) fx0 = Math.min(fx0, t.pos.x); const gx = o.kind === 'citadel' ? o.pos.x + 36 : Math.max(o.pos.x + 36, fx0 - 4); if (Math.abs(p.pos.x - gx) > 12 || Math.abs(p.pos.z) > 20) goal = new V3(gx, 0, 0); }
  }
  if (!goal && !run.lane && !run.creep && G.core && G.core.alive && Math.hypot(p.pos.x - G.core.pos.x, p.pos.z - G.core.pos.z) > (run.escort ? (run.driving ? 22 : G.enemies.filter((e) => e.alive).length <= 2 ? 999 : 45) : 70)) goal = G.core.pos;
  if (tgt) {
    const pc = p.center(new V3());
    const dx = tgt.c.x - pc.x, dz = tgt.c.z - pc.z, h = Math.hypot(dx, dz);
    const camRight = 3.1 * p.scale;
    cam.yaw = Math.atan2(-dx, -dz) + Math.atan2(camRight, h) * 0.9;
    cam.pitch = Math.max(-0.6, Math.min(0.8, Math.atan2(tgt.c.y - pc.y - 1.0, h)));
  }
  if (auto.hoseB) { const B = auto.hoseB, pc = p.center(new V3());   // water cannon: aim at the nearest face of the burning building, a little high
    const ox = Math.max(B.x - B.w / 2 + 1, Math.min(B.x + B.w / 2 - 1, pc.x)), oz = Math.max(B.z - B.d / 2 + 1, Math.min(B.z + B.d / 2 - 1, pc.z)), dx = ox - pc.x, dz = oz - pc.z, h = Math.hypot(dx, dz) || 1;
    cam.yaw = Math.atan2(-dx, -dz) + Math.atan2(3.1 * p.scale, h) * 0.9; cam.pitch = Math.max(-0.5, Math.min(0.8, Math.atan2(Math.min(B.h - 1, pc.y + 5) - pc.y + h * 0.06, h))); }
  for (const e of G.enemies) {   // a dazzler about to strobe: look away (a human doesn't catch every one)
    if (e.kind !== 'dazzler' || e.st !== 'charge' || !e.alive || !e.autoR || e.c.distanceTo(p.pos) > DAZZ.range) continue;
    cam.yaw = Math.atan2(-(e.c.x - p.pos.x), -(e.c.z - p.pos.z)) + Math.PI; auto.away = (auto.away || 0) + dt; break;
  }
  auto.stT -= dt; if (auto.stT <= 0) { auto.stT = 2 + Math.random() * 2.5; auto.st = Math.random() < 0.5 ? 1 : -1; }
  auto.jT -= dt; let jump = false; if (auto.jT <= 0 && p.grounded) { auto.jT = 4 + Math.random() * 4; jump = true; auto.hover = 0.8 + Math.random(); }
  auto.hover -= dt;
  if (tgt && tgt.c.y - p.pos.y > 7 && tgt.c.distanceTo(p.pos) < 70 && p.en > 25) { if (p.grounded) jump = true; auto.hover = 0.3; }
  for (const e of G.enemies) {   // a fence about to sweep through us: jump it
    if (e.kind !== 'fencer' || !e.lead || !e.plan || !e.alive || (e.plan.st !== 'arm' && e.plan.st !== 'sweep')) continue;
    const P = e.plan, sx = (p.pos.x - P.C.x) * P.D.x + (p.pos.z - P.C.z) * P.D.z, nx = (p.pos.x - P.C.x) * P.N.x + (p.pos.z - P.C.z) * P.N.z;
    if (P.autoJ === undefined) P.autoJ = Math.random() < 0.65;   // a human doesn't read every sweep in time
    if (P.autoJ && P.st === 'sweep' && Math.abs(nx) < FENCE.len / 2 + 2 && sx > -1 && sx < 7) { if (p.grounded) { if (p.en > 10) { jump = true; auto.hover = 0.7; } } else if (!(auto.hover > 0.3)) auto.hover = -0.5; }   // on the ground: jump it; in the air: drop under it
  }
  if (GRID.on) for (const z of G.zones) { if (!z.autoR || Math.max(Math.abs(p.pos.x - z.x), Math.abs(p.pos.z - z.z)) > 21) continue; if ((z.st === 'live' || z.t < 0.4) && p.en > 8) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.4); } }
  if (G.traffic) { const ta = truckAhead(p.pos.x, p.pos.z, p.pos.y, 1.3); if (ta) { if (ta.k.autoR === undefined) ta.k.autoR = Math.random() < 0.75; if (ta.k.autoR && p.en > 8) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.9); } } }   // hop over a truck about to hit
  if (G.leechOn > 0) { auto.leechT = (auto.leechT || 0) + dt; } else auto.leechT = 0;
  if (auto.far && G.depot && p.en > 20) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.6); }   // hop over the refinery on the way to a charge
  if (auto.gate) { const gy = auto.gate.y - p.center(new V3()).y, gd = Math.hypot(auto.gate.x - p.pos.x, auto.gate.z - p.pos.z); if ((gy > 2.5 && gd < 60) || (gd > 30 && p.en > 40)) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.3); } else if (gy < -3 && gd < 40) auto.hover = -1; }
  if (auto.shade || auto.lamp || auto.plant) { jump = false; auto.hover = -1; }
  if (auto.bh && G.beast) { const B = G.beast, hd = Math.hypot(B.pos.x - p.pos.x, B.pos.z - p.pos.z);
    if (auto.bh === 'on') { jump = false; auto.hover = -1; if (B.warnT > 0 && B.warnT < 0.55 && B.autoR && p.en > 8) { if (p.grounded) jump = true; auto.hover = 0.6; } }   // hop the buck (not always)
    else if (auto.bh === 'climb') { if (p.pos.y < BEAST.deckY + 1.5) { if (p.grounded) jump = true; auto.hover = 0.4; } else if (hd < 11) auto.hover = -1; else auto.hover = 0.25; }
    else if (auto.bh === 'wait') { jump = false; auto.hover = -1; } }
  for (const r of G.rings) {   // pulsar rings: hop the low one, drop under the high one (a human misses some)
    if (!r.autoR || r.hit.has(p)) continue;
    const gap = Math.hypot(p.pos.x - r.x, p.pos.z - r.z) - r.R;
    if (r.type === 'low' && gap > 0 && gap < 7 && p.en > 8) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.6); }
    else if (r.type === 'high' && gap > 0 && gap < 22) { jump = false; auto.hover = -1; }
  }
  if (G.maze && p.pos.y > MAZE.burnAt - 2.5) { jump = false; auto.hover = -1; }
  if (G.wanted && run.apHide && auto.hideAt && Math.hypot(auto.hideAt.x - p.pos.x, auto.hideAt.z - p.pos.z) < 30) { jump = false; auto.hover = -1; }
  if (G.turf) {   // turf war: fight on foot so your feet paint; with nothing close, go paint the nearest magenta or bare floor
    if (!(tgt && tgt.c.y - p.pos.y > 8) && p.hp > p.maxHp * 0.5 && !(G.boss && G.boss.alive)) auto.hover = -1;
    if (!goal && (!tgt || tgt.c.distanceTo(p.pos) > 45)) {
      auto.tfT = (auto.tfT || 0) - dt;
      if (!auto.tfG || auto.tfT <= 0 || Math.hypot(auto.tfG.x - p.pos.x, auto.tfG.z - p.pos.z) < 6) {
        let bs = -1e9; const q = new V3(); auto.tfT = 5;
        for (let k = 0; k < 14; k++) { const a = Math.random() * 6.283, r = 20 + Math.random() * 70, x = Math.max(-150, Math.min(150, p.pos.x + Math.cos(a) * r)), z = Math.max(-150, Math.min(150, p.pos.z + Math.sin(a) * r));
          q.set(x, 0.6, z); if (pointInSolid(q, 2)) continue; const o = turfAt(x, z), sc = (o === 0 ? 3 : o === 2 ? 1 : 0) - r / 90 + Math.random() * 0.4; if (sc > bs) { bs = sc; auto.tfG = new V3(x, 0, z); } }
      }
      goal = auto.tfG;
    }
  }   // stay under the laser canopy
  if (G.polar && p.alive) {   // polarity: wear the charge that is shooting at you (absorb it), shoot the other one
    auto.polT = (auto.polT || 0) - dt;
    if (auto.polT <= 0) { auto.polT = 0.35; const w = polThreat(p.center(new V3())), want = w.R > w.B * 1.15 ? 'R' : w.B > w.R * 1.15 ? 'B' : null; if (want && want !== G.polar.p && Math.random() < 0.8) setPol(want); }
  }
  if (G.hf && G.hf.h && !run.won) {   // hot fuse: carrying the bomb, run it into the nearest enemy; an enemy carrying it, keep clear
    const F = G.hf;
    if (F.h === 'P') {
      const e = fuseNear(p.center(new V3()), 140);
      if (e && F.t < FUSE.tP - 1) { goal = e.c; const dy = e.c.y - (p.pos.y + 2.6); if (dy > 3 && p.en > 15) { if (p.grounded) jump = true; auto.hover = 0.5; } else if (dy < -2.5) { jump = false; auto.hover = -1; } }
    } else if (F.h.c) {
      const h = F.h, dx = p.pos.x - h.c.x, dz = p.pos.z - h.c.z, dl = Math.hypot(dx, dz) || 1;
      if (dl < 28 && !h.bubbled) goal = new V3(p.pos.x + dx / dl * 18 - dz / dl * 7 * (auto.side || 1), 0, p.pos.z + dz / dl * 18 + dx / dl * 7 * (auto.side || 1));
    }
  }
  if (G.bio && inCreep(p.pos) && p.en > 25) { if (!(auto.crT > 0)) { auto.crT = 4; auto.crR = Math.random() < 0.7; } if (auto.crR) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.3); } }
  if (auto.crT > 0) auto.crT -= 1 / 60;
  if (G.tsu) { const T = G.tsu, eta = tsuEta(); if (T.st !== 'wave' || T.n !== auto.tsN) { if (T.st === 'wave') auto.tsN = T.n; auto.tsR = Math.random() < 0.7; }
    if (auto.tsR && eta !== null && eta < 1.6 && p.pos.y < T.h + 2 && p.en > 6) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.5); } }
  if (LAVA.on && lavaAt(p.pos.x + p.vel.x * 0.4, p.pos.z + p.vel.z * 0.4) && p.en > 12) { if (p.grounded) jump = true; auto.hover = Math.max(auto.hover, 0.25); }
  const d = tgt ? tgt.c.distanceTo(p.pos) : 0;
  const isMelee = (t) => t === 'blade' || t === 'pile' || (t === 'whip' && p.hp > p.maxHp * 0.55);   // whip: close in only while healthy
  const hasFlame = G.pw.R.d.type === 'flame' || G.pw.L.d.type === 'flame', hasArc = G.pw.R.d.type === 'arc' || G.pw.L.d.type === 'arc', hasDM = !!(G.pw.R.d.reach || G.pw.L.d.reach);
  const bigT = !!tgt && (tgt.kind === 'boss' || tgt.kind === 'raider');
  const flamer = hasFlame && !!tgt && (bigT || Math.abs(tgt.c.y - p.pos.y) < 7);   // rush ground targets; chase bosses with the boost
  const melee = isMelee(G.pw.R.d.type) || isMelee(G.pw.L.d.type) || flamer;
  let f = tgt ? (melee ? (d > (flamer ? 13 : 24) ? 1 : 0) : (d > (hasArc ? 36 : hasDM ? 85 : 45) ? 1 : d < (hasArc ? 16 : hasDM ? 42 : 22) ? -1 : 0)) : 0, s = tgt ? auto.st : 0;
  if (goal) { const gx = goal.x - p.pos.x, gz = goal.z - p.pos.z; const yaw = cam.yaw; const fw = [-Math.sin(yaw), -Math.cos(yaw)], rt = [Math.cos(yaw), -Math.sin(yaw)]; f = Math.sign(gx * fw[0] + gz * fw[1]); s = Math.sign(gx * rt[0] + gz * rt[1]); }
  const los = tgt && clearLine(p.center(new V3()), tgt.c);
  const swK = G.pw.S.d.type === 'saws', swNear = swK && (G.enemies.filter((e) => e.alive && !e.dying && e.c && e.c.distanceTo(p.pos) < 26).length >= 2 || G.enemies.some((e) => e.alive && !e.dying && e.c && e.kind !== 'drone' && e.kind !== 'boss' && e.c.distanceTo(p.pos) < 40) || G.shots.filter((sh) => sh.team === 'E' && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 25).length >= 5);
  const ncK = G.pw.S.d.type === 'nanocloud', ncNear = ncK && (G.enemies.filter((e) => e.alive && !e.dying && e.c && e.c.distanceTo(p.pos) < 12).length >= 2 || G.enemies.some((e) => e.alive && !e.dying && e.c && e.c.distanceTo(p.pos) < 9) || G.shots.filter((sh) => sh.team === 'E' && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 30).length >= 6);
  const bwK = G.pw.S.d.type === 'bwall', bwNear = bwK && ((!!tgt && !!los && d < 40 && !bigT && tgt.c.y - p.pos.y < 6) || G.shots.filter((sh) => sh.team === 'E' && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 40).length >= 5);
  const lkK = G.pw.S.d.type === 'chainb', lkNear = lkK && !!tgt && !!los && tgt.c.distanceTo(p.pos) < 90 && G.enemies.filter((e) => e !== tgt && e.alive && !e.dying && e.c && e.c.distanceTo(tgt.c) < WEAPONS.chainb.R).length >= 1;
  const cmK = G.pw.S.d.type === 'camo', cmNear = cmK && !(G.camo && G.camo.t > 0) && ((G.sabot && !!sabTarget(p.pos) && Math.hypot(sabTarget(p.pos).x - p.pos.x, sabTarget(p.pos).z - p.pos.z) < 40) || (G.hud.hurt > 0.3 && p.hp < p.maxHp * 0.6) || incomingAny());
  const hkK = G.pw.S.d.type === 'hack', hkNear = hkK && !!tgt && hackable(tgt) && tgt.c.distanceTo(p.pos) < 80 && !!los;
  const cwK = G.pw.S.d.type === 'ciws', cwNear = cwK && (G.enemies.some((e) => e.kind === 'cruise' && e.alive && e.c.distanceTo(p.pos) < 50) || G.shots.filter((sh) => sh.team === 'E' && sh.speed < 90 && sh.kind !== 'bullet' && sh.kind !== 'ebullet' && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 40).length >= 2 || G.enemies.filter((e) => e.alive && (e.kind === 'drone' || e.kind === 'swarm') && e.c.distanceTo(p.pos) < 32).length >= 2);
  const empK = G.pw.S.d.type === 'emp', empNear = empK && (G.enemies.some((e) => e.alive && !e.dying && e.c.distanceTo(p.pos) < 22) || G.shots.some((sh) => sh.team === 'E' && sh.kind !== 'bullet' && sh.kind !== 'ebullet' && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 20));
  const sonK = G.pw.S.d.type === 'sonar', sonNear = sonK && (!!G.jammed || G.enemies.some((e) => e.kind === 'stalker' && e.alive && !(e.markT > 0) && e.c.distanceTo(p.pos) < 75) || G.enemies.filter((e) => e.alive && !e.dying && !(e.markT > 0) && e.c.distanceTo(p.pos) < 70).length >= 3);
  const smkK = G.pw.S.d.type === 'smoke', pmK = G.pw.S.d.type === 'pmines', pmNear = pmK && G.enemies.some((e) => e.alive && !e.dying && !e.holo && e.c && e.c.distanceTo(p.pos) < 30);
  const iwK = G.pw.S.d.type === 'icewall', iwNear = iwK && (G.hud.hurt > 0.2 || incomingAny() || G.pChill > 0.4 || G.enemies.filter((e) => e.alive && !e.dying && e.c.distanceTo(p.pos) < 70).length >= 4);
  const chfK = G.pw.S.d.type === 'chaff', chfNear = chfK && (G.spotT > 0 || G.shots.some((sh) => sh.team === 'E' && sh.kind === 'missile' && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 45));
  const stsK = G.pw.S.d.type === 'stasis', stsNear = stsK && !!tgt && d < 58 && (bigT || incomingAny() || G.enemies.filter((e) => e.alive && !e.dying && e.c.distanceTo(tgt.c) < 14).length >= 3);
  const rwK = G.pw.S.d.type === 'rewind', rwNear = rwK && G.hud.hurt > 0.3 && p.hp < p.maxHp * 0.85;
  const pndK = G.pw.S.d.type === 'pound', pndNear = pndK && !G.pound && G.enemies.filter((e) => e.alive && !e.dying && !e.holo && e.c && e.pos && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 11 && e.pos.y - groundAt(e.pos.x, e.pos.z, e.pos.y + 1) < 3).length >= 1;
  const rodK = G.pw.S.d.type === 'rod', rodNear = rodK && (!!(G.thunder && G.thunder.lock && G.thunder.lock.isP) || G.enemies.some((e) => e.alive && !e.dying && !e.holo && e.c && e.c.distanceTo(p.pos) < 22));
  const jpK = G.pw.S.d.type === 'jpad', jpNear = jpK && !!tgt && !tgt.flying && !tgt.isObjective && tgt.kind !== 'turret' && tgt.kind !== 'boss' && d < 26 && d > 5;
  const tripK = G.pw.S.d.type === 'trip', tripNear = tripK && !!tgt && !tgt.flying && !tgt.isObjective && tgt.kind !== 'drone' && tgt.kind !== 'turret' && d < 30 && d > 6;
  const xsK = G.pw.S.d.type === 'xswap', nemNear = !!(G.nem && G.nem.ent && G.nem.ent.alive && G.nem.ent.shield && G.nem.ent.c.distanceTo(p.pos) < 12), xsNear = xsK && !!tgt && !!los && tgt.kind !== 'nemesis' && !tgt.isObjective && d > 18 && d < 75 && (nemNear || (!bigT && melee && p.hp > p.maxHp * 0.5));
  const blK = G.pw.S.d.type === 'bolas', blNear = blK && !!tgt && !!los && d < 60 && !tgt.isObjective && tgt.kind !== 'cpart' && (!!tgt.flying || G.enemies.some((e) => e !== tgt && e.alive && !e.dying && e.c && tgt.c && e.c.distanceTo(tgt.c) < 20));
  const kcK = G.pw.S.d.type === 'kcap', kcNear = kcK && !G.kcap && (G.hud.hurt > 0.2 || incomingAny() || G.enemies.filter((e) => e.alive && !e.dying && !e.holo && e.c && e.c.distanceTo(p.pos) < 30).length >= 2 || G.bosses.some((b) => b.alive && b.c.distanceTo(p.pos) < 40));
  const ssK = G.pw.S.d.type === 'starshell', ssNear = ssK && ((!!tgt && d < 105 && !G.stars.some((s) => Math.hypot(s.b.x - tgt.c.x, s.b.z - tgt.c.z) < STARS.R * 0.7)) || (!!G.blackout && !G.blackout.final && !G.stars.length && G.hud.hurt > 0.2));
  auto.sT -= dt; const sPress = auto.sT <= 0 && (ssK ? ssNear : blK ? blNear : kcK ? kcNear : jpK ? jpNear : tripK ? tripNear : xsK ? xsNear : swK ? swNear : ncK ? ncNear : bwK ? bwNear : lkK ? lkNear : cmK ? cmNear : hkK ? hkNear : cwK ? cwNear : rwK ? rwNear : pndK ? pndNear : rodK ? rodNear : empK ? empNear : pmK ? pmNear : sonK ? sonNear : iwK ? iwNear : chfK ? chfNear : stsK ? stsNear : smkK ? G.hud.hurt > 0.25 : los && !(mirror && refl(G.pw.S))) && (G.pw.S.d.type !== 'orbital' || (!!G.lockTarget && d < 150)); if (sPress) auto.sT = 0.6;
  const sniped = G.enemies.some((e) => e.kind === 'stalker' && e.st === 'aim' && e.lockOn === p && e.stT < 0.5);
  const incoming = G.shots.some((sh) => sh.team === 'E' && sh.kind === 'missile' && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 22);
  const shellAt = G.barrage.some((b) => b.t < 0.55 && Math.hypot(b.p.x - p.pos.x, b.p.z - p.pos.z) < WATCH.R + 1 && b.vol && b.vol.autoD);
  const holeAt = p.pos.y < 1.5 && G.holes.some((h) => (h.st === 'open' || h.t < 0.6) && Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < h.R + 1 && (h.autoD ?? (h.autoD = Math.random() < 0.6)));
  const blinkAt = G.enemies.some((e) => e.kind === 'blinker' && e.st === 'mark' && e.lockOn === p && e.stT < 0.35 && (e.autoD ?? (e.autoD = Math.random() < 0.55)));
  const leapNear = G.enemies.some((e) => (e.kind === 'crawler' && e.st === 'leap' && e.c.distanceTo(p.pos) < 12) || (e.kind === 'burrower' && e.st === 'warn' && Math.hypot(e.spot.x - p.pos.x, e.spot.z - p.pos.z) < 7) || (e.isLev && e.st === 'warn' && Math.hypot(e.spot.x - p.pos.x, e.spot.z - p.pos.z) < 12));
  const wallBlk = !los && !!tgt && G.mwalls.length > 0 && (() => { const o = p.center(new V3()), dir = new V3().subVectors(tgt.c, o), L = dir.length(); dir.normalize(); const w = raySolids(o, dir, L); return !!w.solid && w.solid.kind === 'mwall' && w.t < 50; })();   // a mason wall in the way: shoot it down
  const fire = (slot) => (!!los || wallBlk || (!!tgt && !!G.pw[slot].d.drill && d < 90)) && !(mirror && refl(G.pw[slot])) && (G.pw[slot].d.type !== 'blade' || d < 36) && (G.pw[slot].d.type !== 'pile' || d < 24) && (G.pw[slot].d.type !== 'flame' || d < 20) && (G.pw[slot].d.type !== 'hose' || d < 34) && (G.pw[slot].d.type !== 'arc' || d < 42) && (G.pw[slot].d.type !== 'ecan' || (d < 90 && (p.en > p.maxEn * 0.3 || G.od.t > 0))) && (!G.pw[slot].d.chill || d < 66) && (G.pw[slot].d.type !== 'disc' || d < 52) && (G.pw[slot].d.type !== 'plorb' || d < 58) && (!G.pw[slot].d.bub || d < 60) && (G.pw[slot].d.type !== 'sonic' || d < 30) && (G.pw[slot].d.type !== 'whip' || d < 26) && (G.pw[slot].d.type !== 'shrink' || d < 55) && (G.pw[slot].d.type !== 'hook' || (d < 66 && !bigT)) && (G.pw[slot].d.type !== 'charge' || Math.random() < 0.985) && (!G.pw[slot].d.flak || d < 100) && (G.pw[slot].d.type !== 'tractor' || tbAuto(slot, d));
  const odNow = G.od.k >= 1 && (G.bosses.some((b) => b.alive && b.c.distanceTo(p.pos) < 80) || G.enemies.filter((e) => e.alive && e.c.distanceTo(p.pos) < 60).length >= 3);
  const blinkK = G.pw.S.d.type === 'blink';
  const blinkP = blinkK && G.pw.S.ammo > 0 && (G.tether ? Math.random() < 0.08 : (leapNear || sniped) ? Math.random() < 0.2 : incoming ? Math.random() < 0.1 : G.hud.hurt > 0.35 ? Math.random() < 0.05 : run.ring && run.ring.out > -3 ? Math.random() < 0.05 : false);
  const jorbAt = (G.jorbs || []).some((o) => { if (o.tgt !== p) return false; const dd = Math.hypot(o.p.x - p.pos.x, o.p.y - p.pos.y - 3, o.p.z - p.pos.z); if (dd < 14 && o.roll === undefined) o.roll = Math.random() < 0.6; return dd < 14 && o.roll; });   // jailer orb: dodge it (not always)
  return { od: odNow, f, s, boost: !(auto.bh === 'climb' || auto.bh === 'on' || auto.bh === 'wait') && (d > 70 || !!goal || (flamer && bigT && d > 18)), qboost: (G.jailT > 0 && p.en >= 10 && Math.random() < 0.12) || (auto.kickNow && Math.random() < 0.3) || (jorbAt && p.en >= 18 && Math.random() < 0.35) || (G.shots.some((sh) => sh.jamOrb && sh.react && Math.hypot(sh.x - p.pos.x, sh.y - p.pos.y - 3, sh.z - p.pos.z) < 14) && p.en >= 18 && Math.random() < 0.4) || (auto.leechT > 0.7 && p.en >= 18 && Math.random() < 0.08) || (!!G.tether && !blinkK && Math.random() < 0.06) || (G.hud.hurt > 0.35 && Math.random() < 0.05) || (incoming && Math.random() < 0.25) || (sniped && Math.random() < 0.035) || (leapNear && Math.random() < 0.3) || (blinkAt && Math.random() < 0.35) || (shellAt && Math.random() < 0.3) || (holeAt && Math.random() < 0.3) || (G.webT > 0.4 && p.en >= 18 && Math.random() < 0.05), jump: jump || holeAt, hover: auto.hover > 0, b0: (fire('R') || (!!auto.hoseB && G.pw.R.d.type === 'hose')) && !(G.heat && G.heat.h > 80), b2: (fire('L') || (!!auto.hoseB && G.pw.L.d.type === 'hose')) && !(G.heat && G.heat.h > 80), e: blinkK ? blinkP : sPress };
}

// ------------------------------------------------------------------ simulation step
let lastShift = false, lastSpace = false, simTime = 0;
function step(dt) {
  const p = G.player;
  if (state === 'photo') { photoCamera(dt); return; }   // the battle stays frozen; only the camera moves
  if (state === 'codex') { fx.update(dt, camera); codexCamera(dt); return; }
  if (state === 'garage' || state === 'title' || (state === 'story' && stOrbit)) {
    p.update(dt, { mx: 0, mz: 0, aimYaw: p.aimYaw, aimPitch: 0 });
    fx.update(dt, camera);
    garageCamera(dt, state !== 'garage');
    return;
  }
  if (state !== 'play') return;
  if (timeScaleT > 0) { timeScaleT -= dt; dt *= 0.35; }
  if (G.hitStop > 0) { G.hitStop -= dt; dt *= 0.12; }
  if (G.gorge) dt = gorgeTime(dt);
  G.time += dt; simTime += dt;
  commsTick(dt, { hpK: p.alive ? p.hp / p.maxHp : 0, won: !!run.won, dead: !p.alive });
  // look
  if (pointerLocked) {
    cam.yaw -= mouse.dx * 0.0022 * cfg.sens; cam.pitch -= mouse.dy * 0.0022 * cfg.sens * (cfg.invY ? -1 : 1);
  } else if (freeMouse && !pad.active && !touch.active && innerWidth > 0 && innerHeight > 0) {
    const ex = (mouse.x / innerWidth - 0.5) * 2, ey = (mouse.y / innerHeight - 0.5) * 2;
    const band = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.55) / 0.45;
    cam.yaw -= band(ex) * 2.4 * cfg.sens * dt; cam.pitch -= band(ey) * 1.4 * cfg.sens * dt * (cfg.invY ? -1 : 1);
  }
  mouse.dx = mouse.dy = 0;
  if (touch.active) {
    cam.yaw -= touch.dx * 0.0062 * cfg.sens; cam.pitch -= touch.dy * 0.0048 * cfg.sens * (cfg.invY ? -1 : 1);
    touch.dx = touch.dy = 0;
  }
  if (pad.active || touch.active) {
    if (pad.active) { cam.yaw -= pad.rx * 2.7 * cfg.sens * dt; cam.pitch -= pad.ry * 1.7 * cfg.sens * dt * (cfg.invY ? -1 : 1); }
    // light aim assist: drift toward the primary lock while the right stick is gentle
    const lt = G.lockTarget;
    if (lt && lt.sx !== undefined && Math.abs(pad.rx) + Math.abs(pad.ry) < 0.6) {
      const ox = (lt.sx - innerWidth / 2) / innerHeight, oy = (lt.sy - innerHeight / 2) / innerHeight;
      const k = touch.active ? 1.4 : 1;   // a finger is less precise than a stick
      cam.yaw -= ox * 2.2 * k * dt; cam.pitch -= oy * 1.6 * k * dt;
    }
  }
  let A;
  G.tbWide = !!auto.on;
  if (auto.on) {
    A = G.gorge ? gorgeAuto(dt, cam, auto) : G.scorp ? scorpAuto(autoIntent(dt), cam) : autoIntent(dt);
    if (G.still && p.grounded) {   // still time autopilot: plant and shoot for a while, then move on (a player would do the same)
      auto.stT = (auto.stT ?? 2) - dt; if (auto.stT <= 0) { auto.stP = !auto.stP; auto.stT = auto.stP ? 1.6 + Math.random() * 1.8 : 1.0 + Math.random() * 1.4; }
      if (auto.stP && !G.still.sync && !A.qboost && G.hud.hurt < 0.3) { A.f = 0; A.s = 0; A.boost = false; A.jump = false; A.hover = false; }
    }
    if (p.frame.stance && G.time - G.hurtAt > 0.8) {   // bedrock autopilot: plant for a few seconds now and then
      auto.plT = (auto.plT ?? 3) - dt; if (auto.plT <= 0) { auto.pl = !auto.pl; auto.plT = auto.pl ? 2 + Math.random() * 1.5 : 3 + Math.random() * 3; }
      if (auto.pl) { A.f = 0; A.s = 0; A.boost = false; A.qboost = false; A.jump = false; A.hover = false; }
    }
    if (p.frame.djump && !p.grounded && !p.djUsed && p.vel.y < -1 && A.hover && p.en < 70) A.jump = true;
    if (G.club || G.pw.R.d.type === 'cadence' || G.pw.L.d.type === 'cadence') autoBeat(A, p);   // spring legs: save energy with the second jump
  }
  else {
    const B = pad.b, T = touch.b;
    const kH = (a) => { const c = kb(a); return keys.has(c) || (SHIFTS.includes(c) && SHIFTS.some((x) => keys.has(x))); };
    const shift = kH('boost') || !!B[1] || !!B[4] || !!B[10] || !!T.boost, space = kH('jump') || !!B[0] || !!T.jump;
    const cl = (v) => Math.max(-1, Math.min(1, v));
    A = { f: cl((kH('fwd') ? 1 : 0) - (kH('back') ? 1 : 0) - pad.ly - touch.my), s: cl((kH('right') ? 1 : 0) - (kH('left') ? 1 : 0) + pad.lx + touch.mx),
      boost: shift || !!T.run, qboost: shift && !lastShift, jump: space && !lastSpace, hover: space, b0: mouse.b0 || !!B[7] || !!T.b0 || !!T.auto, b2: mouse.b2 || !!B[6] || !!T.b2, e: ePressed || !!B[5] || !!T.e, od: odPressed || !!B[3] || !!T.od };
    odPressed = false;
    lastShift = shift; lastSpace = space;
  }
  if (G.scramT > 0 && !(auto.on && G.scramT < SCRAM.t - 1.2)) { A.f = -A.f; A.s = -A.s; }
  cam.pitch = Math.max(-0.75, Math.min(0.95, cam.pitch));
  const fw = [-Math.sin(cam.yaw), -Math.cos(cam.yaw)], rt = [Math.cos(cam.yaw), -Math.sin(cam.yaw)];
  const mx = fw[0] * A.f + rt[0] * A.s, mz = fw[1] * A.f + rt[1] * A.s;
  // aim pitch from the chest to the aim point
  const chest = p.center(new V3());
  const ad = G.aimPoint.clone().sub(chest);
  const aimPitch = Math.atan2(ad.y, Math.hypot(ad.x, ad.z) || 1);
  const aimYaw = Math.hypot(ad.x, ad.z) > 6 ? Math.atan2(-ad.x, -ad.z) : cam.yaw;
  if (G.gorge) FLY.pitch = cam.pitch + 0.05;
  const frz = G.frozenT > 0;   // frozen solid: no input, no fire
  if (G.jailT > 0 && A.qboost) jailBreak();
  const jailed = G.jailT > 0;   // caged by a jailer: no movement, guns still work
  p.update(dt, frz ? { mx: 0, mz: 0, aimYaw: p.aimYaw, aimPitch } : jailed ? { mx: 0, mz: 0, aimYaw, aimPitch } : { mx, mz, boost: A.boost, qboost: A.qboost, jump: A.jump, hover: A.hover, aimYaw, aimPitch });
  if (G.gorge && p.alive) gorgePose(p, dt);
  updateCamera(dt);
  camera.updateMatrixWorld();
  updateAim();
  if (A.od) activateOD();
  updateOD(dt);
  if (chipOn('nano') && G.player.alive && state === 'play' && G.time - G.hurtAt > 5) G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.maxHp * 0.006 * dt);
  { const p = G.player; if (p.alive && state === 'play') {   // nanite core pays back banked damage; the aegis shield recharges after 6 s unhurt
    { const want = (+p.frame.drone || 0) + (p.frame.cmd ? 1 : 0), have = G.minis.filter((m) => m.pack && m.owner === p);   // escort drone pack / commander frame
      if (have.length < want) { G.droneT = (G.droneT || 0) + dt; if (G.droneT > 1.5) { G.droneT = 0; spawnPackDrone(p, [0, Math.PI, Math.PI / 2, Math.PI * 1.5].find((o) => !have.some((m) => Math.abs((m.off || 0) - o) < 0.01)) ?? 0); } } }
    thermalScan(p);   // thermal head
    if (p.frame.swarm && p.alive) { G.swarmT -= dt; if (G.swarmT <= 0) { const n = swarmSalvo(p, dmgMul() * (G.od && G.od.t > 0 ? OD.dmg : 1)); G.swarmT = n ? MECHX.swarm.cd * (G.rl ? G.rl.swarmCd : 1) : 0.5; if (n) G.stats.swarm = (G.stats.swarm || 0) + 1; } }   // swarm pack
    if (p.frame.rage && p.alive && p.hp < p.maxHp * MECHX.rageFrom) { G.rageFxT -= dt; if (G.rageFxT <= 0) { G.rageFxT = 0.3 - 0.18 * Math.min(1, (MECHX.rageFrom - p.hp / p.maxHp) / (MECHX.rageFrom - MECHX.rageFull)); const q = p.center(new V3()); fx.sparks(q, new V3(0, 1, 0), 3, 0xff3a20, 6, 0.5, 0.3, 0.25); } }   // berserker frame: it burns hotter as it breaks
    if (G.rl && G.rl.booms.length) {   // draft: sympathetic blasts go off a beat after the kill, so chains ripple outwards
      for (const b of G.rl.booms) b.t -= dt;
      const due = G.rl.booms.filter((b) => b.t <= 0), lb = G.curLabel; G.rl.booms = G.rl.booms.filter((b) => b.t > 0); G.curLabel = 'p-boom';
      for (const b of due) explodeAt(b.p, 5 + 1.5 * G.rl.boom, (30 + 15 * G.rl.boom) * dmgMul(), 'P', 0.9);
      G.curLabel = lb;
    }
    if (G.nanBank > 0 && G.time - G.hurtAt > 0.8) { const h = Math.min(G.nanBank, p.maxHp * 0.04 * dt); p.hp = Math.min(p.maxHp, p.hp + h); G.nanBank -= h; G.stats.nanite = (G.stats.nanite || 0) + h; }
    if (p.frame.aegis && p.aegis < p.frame.aegis && G.time - G.hurtAt > 6) p.aegis = Math.min(p.frame.aegis, p.aegis + 30 * dt);
  } }
  if (p.alive && !run.won && !frz) {
    const dm = dmgMul() * (G.od.t > 0 ? OD.dmg * (G.rl ? G.rl.odx : 1) : 1);
    const hs0 = G.stats.shots;
    G.curLabel = 'p-' + G.pw.R.key; weaponTick(dt, p, 'R', G.pw.R, A.b0 && !(G.jam.R > 0), G.aimPoint, G.lockTarget, 'P', G.locks, dm);
    const hs1 = G.stats.shots;
    G.curLabel = 'p-' + G.pw.L.key; weaponTick(dt, p, 'L', G.pw.L, A.b2 && !(G.jam.L > 0), G.aimPoint, G.lockTarget, 'P', G.locks, dm);
    const hs2 = G.stats.shots;
    G.curLabel = 'p-' + G.pw.S.key; weaponTick(dt, p, 'S', G.pw.S, A.e && !(G.jam.S > 0), G.aimPoint, G.lockTarget, 'P', G.locks, dm);
    if (G.heat) {   // heatwave: ~10 heat a second per arm while it fires (by its fire rate), 12 per shoulder use
      if (hs1 > hs0) heatAdd(HEATW.fire * Math.max(G.pw.R.d.rate || dt, dt)); if (hs2 > hs1) heatAdd(HEATW.fire * Math.max(G.pw.L.d.rate || dt, dt));
      if (G.stats.shots > hs2) heatAdd(HEATW.shoulder);
    }
    if (G.tl) { G.tl.hR = A.b0 && !(G.jam.R > 0); G.tl.hL = A.b2 && !(G.jam.L > 0); }   // time loop: the triggers your ghost will replay
    G.curLabel = null;
    if (G.pw.S.d.type !== 'beam' && G.pw.S.cd > 0 && A.e && G.pw.S.cd < G.pw.S.d.cd - 0.3 && !auto.on && Math.random() < 0.02) sfx('empty');
  }
  if (G.core) G.core.update(dt);
  if (G.wing && !run.won) G.wing.update(dt);
  updateCombat(dt);
  if (G.still && G.still.sync && !run.stillSaid) { run.stillSaid = true; showHint(T_('守时者让它周围 22 m 的时间照常流动 · 离开它地上的光圈，或者先把它打下来'), 4.5); }
  // boost dust trail
  if (p.alive && p.grounded && p.thrustLv > 0.5 && Math.random() < 0.6) fx.dust(p.pos, 1, 1.8, 3);
  if (p.alive && !p.grounded && p.hoverLv > 0.3 && p.pos.y - groundAt(p.pos.x, p.pos.z, p.pos.y) < 6 && Math.random() < 0.5) fx.dust(new V3(p.pos.x, groundAt(p.pos.x, p.pos.z, p.pos.y), p.pos.z), 1, 2.2, 6);
  fx.update(dt, camera);
  updateSnow(dt); updateRain(dt); ascentLogic(dt); tideLogic(dt); scorpTick(dt);
  waveLogic(dt);
  thrust(p.alive ? Math.max(p.thrustLv, p.hoverLv * 0.7) : 0);
  const inten = run.wave < 0 ? 0 : (G.bosses && G.bosses.some((b) => b.alive)) ? 1 : Math.min(0.9, 0.45 + run.wave * 0.15);
  run.musI = run.over ? 0 : inten;
  // shadow camera follows the player
  // snapped to whole shadow texels in light space, so static shadows don't crawl as the player moves
  _shX.crossVectors(_shUp, SUN_DIR); if (_shX.lengthSq() < 1e-6) _shX.set(1, 0, 0); _shX.normalize(); _shY.crossVectors(SUN_DIR, _shX);
  const tx = (SC.right - SC.left) / sun.shadow.mapSize.x, sa = Math.round(p.pos.dot(_shX) / tx) * tx, sb = Math.round(p.pos.dot(_shY) / tx) * tx;
  _shP.copy(_shX).multiplyScalar(sa).addScaledVector(_shY, sb).addScaledVector(SUN_DIR, p.pos.dot(SUN_DIR));
  sun.position.copy(_shP).addScaledVector(SUN_DIR, 200); sun.target.position.copy(_shP); sun.target.updateMatrixWorld();
}

// ------------------------------------------------------------------ loop
let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state === 'loading') return;
  pollPad();
  if (state === 'story') storyTick(dt);
  acc += dt;
  const STEP = 1 / 60;
  let n = 0;
  while (acc >= STEP && n < 6) { step(STEP); acc -= STEP; n++; }
  if (n === 6) acc = 0;
  audioFrame(dt);
  render(dt);
}
// music theme by state / environment, ambience, wheel-tread-hover loops, boss arrival cue, listener for panning
let ambK = null, ambL = -1, bossN = 0;
function audioFrame(dt) {
  const M = MISSIONS[cfg.mission] || {}, p = G.player, paused = state === 'pause' || (state === 'draft' && !xpMenu()) || (state === 'settings' && panelFrom === 'pause'), inRun = state === 'play' || paused;
  listen(camera.position.x, camera.position.z, cam.yaw);
  if (inRun) music(themeFor(M.env), run.over ? 0 : G.club && G.club.feverB > 0 ? 1 : (run.musI ?? 0.45), false, G.club && state === 'play' && !run.over ? G.club.b * 4 : undefined);
  else if (state === 'result') music('result', 0.2, true);
  else if (state === 'garage') music('garage', 0.6, true);
  else music('title', 0.3, true);
  musicMuffle(paused || (state === 'play' && !!G.still && G.still.k < 0.35));
  const k = state === 'garage' ? 'hangar' : M.env, l = state === 'play' ? 1 : paused ? 0.45 : 0.3;
  if (k !== ambK || l !== ambL) { ambK = k; ambL = l; ambience(k, l); }
  AMBS.crowd = G.glad ? Math.min(1, (G.glad.h || 0) / 100) : G.ball ? Math.min(1, 0.4 + (G.ball.scoredT > 0 ? 0.6 : 0) + (G.ball.carrier ? 0.15 : 0)) : 0;
  ambTick(dt);
  const lk = p && p.legKind, mk = state === 'play' && p && p.alive && (lk === 'tread' || lk === 'wheel' || lk === 'hover') ? lk : null;
  moveLoop(mk, p ? Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 22) : 0, !!(p && p.grounded), dt);
  const nb = state === 'play' && G.bosses ? G.bosses.filter((b) => b.alive).length : 0;
  if (nb > bossN && !run.over) { sfx('bossin'); const b = G.bosses.filter((x) => x.alive).pop(); if (b && run.t > 3 && !G.cine) cineStart('boss', { b }); if (b) commsBoss({ type: b.type, cls: b.constructor && b.constructor.name, isAce: !!b.isAce }); }
  bossN = nb;
}
function render(dt) {
  if (state === 'play' || state === 'pause' || (state === 'draft' && !xpMenu())) drawHUD(dt);
  gorgeScene(dt, camera.position.z); gorgeHud(dt, state === 'play'); scorpScene(dt, camera, { hor: HORIZON });
  sky.material.uniforms.cT.value += dt * 0.012; feedPost(); if (G.gorge && G.gorge.cutCam) { G.gorge.cutCam = false; atmo.resetMotion(); } atmo.update(camera, SUN_DIR);
  impact.tick(dt);
  composer.render();
  if (G.afterRender) G.afterRender(dt);   // WeChat build draws its canvas HUD here
}

// ------------------------------------------------------------------ test hooks
window.__iv = {
  G, cam, cfg, auto, run, fx,
  kindNames: KIND_NAME,   // [zh, en] per enemy kind (the WeChat death recap names damage sources with it)
  ace: (id) => aceSpawn(id),
  state: () => state,
  start: (o = {}) => { if (o.mission === 'range' && cfg.mission !== 'range' && !G.rangeBack) G.rangeBack = cfg.mission; Object.assign(cfg, o); sortie(); if (!pointerLocked) freeMouse = true; mouse.x = innerWidth / 2; mouse.y = innerHeight / 2; },
  step: (n = 1) => { for (let i = 0; i < n; i++) step(1 / 60); render(1 / 60); },
  sim: (sec) => { auto.on = true; const n = Math.round(sec * 60); for (let i = 0; i < n && !run.over; i++) step(1 / 60); render(1 / 60); return { t: run.t.toFixed(1), wave: run.wave, hp: Math.round(G.player.hp), kills: G.stats.kills, alive: G.enemies.filter((e) => e.alive).length, over: run.over, state }; },
  capture: (name = 'shot.jpg', w = 1280, h = 720) => {
    renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    feedPost(); atmo.update(camera, SUN_DIR); composer.render();
    const data = canvas.toDataURL('image/jpeg', 0.88);
    resize();
    return fetch('http://127.0.0.1:8212/', { method: 'POST', body: JSON.stringify({ name, data }) }).then((r) => r.text()).catch((e) => 'ERR ' + e);
  },
  setState,
  wave: (i) => { clearWorld(); run.breakT = 0; startWave(i); },
  xp: { log: () => (save.xpLog || []).map(xpLogLine), start: (seed) => xpStart(seed), week: () => xpWeekStart(), weekInfo: () => ({ id: xWeekId(), best: xpWeekBest() }), state: () => G.xp, load: () => { G.xp = loadXp(); return G.xp; }, sel: (c, l) => { xpSel = { c, l }; buildExp(); }, go: () => xpGo(), map: () => xpToMap(),
    take: (i) => xpTake(i), win: () => { if (G.xp && G.xp.node && !run.over) { run.won = true; finish(true); } }, lose: () => { if (G.xp && G.xp.node && !run.over) finish(false); }, quit: () => { xpQuitArm = Date.now(); xpQuit(); }, end: () => xpEnd(), relics: () => (G.xp ? [...(G.xp.relics || [])] : []), affix: (c, l) => { const n = G.xp && (G.xp.cols[c] || []).find((q) => q.l === l); return n ? xpAffix(n) : null; }, reach: () => (G.xp ? xReach(G.xp).map((n) => ({ c: n.c, l: n.l, type: n.type, m: n.m, ax: xpAffix(n), axLine: xpAffix(n) ? xpAffixLine(xpAffix(n)) : '', bq: xpBounty(n), bqLine: xpBounty(n) ? xpBountyLine(xpBounty(n)) : '' })) : []),
    selected: () => xpSel, opts: () => xpOptions().map((o) => ({ t: o.t, d: o.d, col: o.col || null, off: !!o.off })), scale: (n) => xNodeScale(n, G.xp), asc: (k) => xpAscStep(k), ascInfo: () => ({ sel: xpAscSel(), max: xpAscMax(), rules: xpAscRules(xpAscSel()) }),
    retreat: () => { if (G.xp && G.xp.node && !run.over) { run.retreat = true; finish(false); } }, inRun: () => !!(G.xp && G.xp.node), result: () => !$('rExp').classList.contains('hidden') },
  career: () => careerView(),
  story: { play: (ids) => storyRun(ids, () => setState('title')), next: () => storyNext(), skip: () => storySkip(), tick: (dt) => storyTick(dt), on: () => storyOn(), comms: () => commsView(), seen: () => ({ ...(save.story || {}) }), ids: () => Object.keys(STORY_SCENES) },
  history: (n) => histRows(n),
  weekly: { view: () => { const W = wkNow(); return { id: W.id, bonus: W.bonus, total: W.total || 0, left: wkDaysLeft(), cr: WK_CR, need: WK_BONUS, L: W.L.map((o) => ({ k: o.k, name: misName(o.k), mods: o.mods.map((m) => MODS[m].name), done: o.done })) }; }, arm: (i) => { const o = wkNow().L[i]; if (!o) return null; cfg.mission = o.k; G.wk = i; return o.k; }, cur: () => wkOp() },
  slots: { get: (i) => slotGet(i), save: (i) => slotSave(i), load: (i) => slotLoad(i), summary: (i) => (slotGet(i) ? slotSummary(slotGet(i)) : '') },
  codex: { list: () => CODEX.map((c) => ({ kind: c[0], cat: c[2], seen: cxSeen(c[0]), kills: save.tally[c[0]] || 0, name: kindName(c[0]), desc: tx(c[3], c[4]), where: (cxWhere()[c[0]] || []).map((m) => misName(m)) })), show: (k) => { CX.sel = k; setState('codex'); }, cur: () => G.cx && { kind: G.cx.kind, r: G.cx.r },
    preview: (k) => { if (!k) { cxClear(); return; } cxShow(k, 3.6 * (G.player ? G.player.scale : 1)); if (G.cx) G.cx.seen = cxSeen(k); } },   // WeChat hangar: model in place of your mech, state unchanged

  contracts: { view: () => { const C = ctToday(); return { d: C.d, rr: C.rr, bonus: C.bonus, total: C.total || 0, need: CT_BONUS, L: C.L.map((c) => ({ desc: ctDesc(c), p: c.p, n: c.n, cr: c.cr, done: !!c.done })) }; }, swap: (i) => ctReroll(i) },
  draft: { open: () => openDraft(), pick: (i) => pickDraft(i), reroll: () => rerollDraft(), sel: (d) => draftSel(d), view: () => draftView(), give: (k) => { if (G.rl) applyCard(k, draftCtx()); } },
  save, MISSIONS, ensureArena, applyEnv, writeSave, saveCfg, finish: (w) => finish(w),
  mouse, pad, setPadActive, pollPad, touch, setTouch,
};

lbInit({ MISSIONS, sfx, diff: () => cfg.diff, diffName: (k) => tx(DIFFS[k].name, DIFF_EN[k]), misName, loadout: () => ({ frame: myFrame(), R: cfg.R, L: cfg.L, S: cfg.S }) });

// ------------------------------------------------------------------ boot
const loadHero = () => loadGorge('./assets/hero.glb?v=4', '__MA_HERO');
(async () => {
  try {
    await loadKit('./assets/kit.glb?v=81');
    const [, kit] = await Promise.all([loadGorge('./assets/gorge.glb?v=1').then(() => window.__MA_HERO_LOAD ? KIT : loadHero()).then(() => loadGorge('./assets/scorp.glb?v=1', '__MA_SCORP')), loadParts('./assets/parts.glb?v=8')]);
    if (!SCORP_OK()) { delete MISSIONS.antares; if (cfg.mission === 'antares') cfg.mission = 'drill'; }
    if (!KIT.G_BayPipes) { delete MISSIONS.gorge; if (cfg.mission === 'gorge') cfg.mission = 'drill'; }   // models missing (WeChat build): no gorge
    for (const k in kit) if (kit[k] && kit[k].traverse) kit[k].traverse((o) => { if (o.geometry) kitGeo.add(o.geometry); });
    ensureArena();
    makePlayer();
    setState('title');
    camera.position.set(10, 6, 140);
    requestAnimationFrame(frame);
    if (window.__MA_HERO_LOAD) loadHero();   // Pages: 5 MB more, fetched behind the title; a gorge sortie started before it arrives uses the standard mech
  } catch (e) {
    $('loading').innerHTML = T_`<div style="color:#ff8a7a; max-width: 600px">载入失败：${e && e.message ? e.message : e}</div>`;
    console.error(e);
  }
})();
