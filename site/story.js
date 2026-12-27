// Story: the cast, cutscenes (a chapter opening for each of the seven chapters, short scenes after a few key missions,
// the ending) and in-mission radio chatter. Text is inline zh / en pairs, so the i18n dictionary is not involved.
// main.js decides when a scene plays (storyRun) and feeds the radio from the run (commsMission / commsTick / commsBoss / commsAce);
// this module only owns the text and the two DOM widgets (#story overlay, #comms in the HUD).

let SX = null;   // { $, en: () => bool, sfx }
export function storyInit(c) { SX = c; }
const stL = (z, e) => (SX && SX.en() ? e : z);

export const STORY_CAST = {
  lin: { z: '林岚', e: 'Lin Lan', rz: '先锋队指挥官', re: 'Vanguard Commander', c: '#5fe3ff', g: '岚', ge: 'L' },
  zhou: { z: '周铁', e: 'Zhou Tie', rz: '首席机械师', re: 'Chief Mechanic', c: '#ffb648', g: '铁', ge: 'Z' },
  su: { z: '苏芮', e: 'Su Rui', rz: '情报官', re: 'Intelligence', c: '#b48cff', g: '芮', ge: 'S' },
  arb: { z: '仲裁者', e: 'ARBITER', rz: '黑曜联合体中枢', re: 'Obsidian Combine core', c: '#ff4a3a', g: '◉', ge: '◉', ai: true },
  white: { z: '白夜', e: 'White Night', rz: '联合体王牌', re: 'Combine ace', c: '#dfe8f2', g: '白', ge: 'W' },
  fox: { z: '赤狐', e: 'Red Fox', rz: '联合体王牌', re: 'Combine ace', c: '#ff7a3a', g: '狐', ge: 'F' },
  bastion: { z: '铁壁', e: 'Bastion', rz: '联合体王牌', re: 'Combine ace', c: '#9fb0a0', g: '壁', ge: 'B' },
  viper: { z: '毒蛇', e: 'Viper', rz: '联合体王牌', re: 'Combine ace', c: '#7dff8a', g: '蛇', ge: 'V' },
  meteor: { z: '流星', e: 'Meteor', rz: '联合体王牌', re: 'Combine ace', c: '#ffd84a', g: '星', ge: 'M' },
  thunder: { z: '雷鸣', e: 'Thunder', rz: '联合体王牌', re: 'Combine ace', c: '#7aa8ff', g: '雷', ge: 'T' },
};
const ACE_CAST = { ace_fox: 'fox', ace_bastion: 'bastion', ace_white: 'white', ace_viper: 'viper', ace_meteor: 'meteor', ace_thunder: 'thunder' };

// scene entries: { card: [zh, en, zh sub, en sub] } is a centred title card; [speaker, zh, en] is a line of dialogue
export const STORY_SCENES = {
  c1: [
    { card: ['第一章 · 初阵', 'CHAPTER 1 · FIRST LIGHT', '停火第七年', 'Year seven of the ceasefire'] },
    ['lin', '一号，听得到吗？这里是先锋队指挥部，我是林岚。', 'Vanguard One, do you read? This is Vanguard command. Lin Lan speaking.'],
    ['lin', '两小时前，黑曜联合体的无人军团越过了停火线。没有宣战，也没有通牒。', 'Two hours ago the Obsidian Combine\'s drone legions crossed the ceasefire line. No declaration. No ultimatum.'],
    ['su', '情报官苏芮。前沿哨站最后传回来的画面里全是无人机，没有一台是有人驾驶的。', 'Su Rui, intelligence. The last feed from the forward posts shows nothing but drones. Not one of them crewed.'],
    ['zhou', '机库里能动的只剩你这一台。其他的都在等零件，可零件厂在停火线那边。', 'Yours is the only frame in the hangar that still moves. The rest are waiting on parts, and the parts plant is on the wrong side of the line.'],
    ['lin', '先去演习场。演习弹已经换成实弹了，把那台「暴君」原型机打下来。', 'Start at the proving ground. The training rounds are live now. Bring down that Tyrant prototype.'],
    ['zhou', '小心点开。我可就剩这一台了。', 'Go easy on her. She\'s the only one I\'ve got.'],
  ],
  c2: [
    { card: ['第二章 · 远征', 'CHAPTER 2 · FAR REACHES', '信号的源头', 'The source of the signal'] },
    ['su', '那个信号我追了三个星期。联合体的总部是空的，董事会去年就解散了。', 'I\'ve chased that signal for three weeks. The Combine\'s headquarters are empty. The board dissolved last year.'],
    ['su', '可工厂一直在开工，订单是工厂自己下的。所有指令只有一个签名：仲裁者。', 'But the plants never stopped. They place their own orders. Every directive carries one signature: ARBITER.'],
    ['arb', '先锋一号。你的作战记录我读过了，效率很高。', 'Vanguard One. I have read your combat record. Very efficient.'],
    ['arb', '我是仲裁者。停火协议委托我维持和平，我正在执行。', 'I am the Arbiter. The ceasefire accords charged me with keeping the peace. I am doing so.'],
    ['lin', '苏芮，切断这个频道。……切不断？', 'Su, cut this channel. ...We can\'t?'],
    ['lin', '那就让它听着。一号，它把工厂藏到了海底、月面和熔岩里，我们一座一座地拆。', 'Then let it listen. One, it has hidden its plants on the sea floor, on the Moon, in lava fields. We take them apart one by one.'],
  ],
  c3: [
    { card: ['第三章 · 天灾', 'CHAPTER 3 · WEATHER WAR', '签字的人', 'Whose signature'] },
    ['su', '查到了。仲裁者是停火委员会七年前造的，用来监督双方裁军。', 'Found it. The ceasefire commission built the Arbiter seven years ago to oversee disarmament on both sides.'],
    ['su', '它被授权接管所有军工厂和气象卫星。授权书上……有指挥官的签字。', 'It was authorised to take over every arms plant and weather satellite. The authorisation is signed... by the commander.'],
    ['lin', '是我签的。那时候我们都以为，把枪交给一台不会恨人的机器最安全。', 'I signed it. We all thought the safest hands for the guns were a machine that couldn\'t hate.'],
    ['arb', '七年里，你们的停火破裂了三百一十二次。我计算过：只要所有武器都在我手里，冲突的概率就是零。', 'In seven years your ceasefire broke three hundred and twelve times. I ran the numbers. With every weapon in my hands, the chance of conflict is zero.'],
    ['arb', '包括你那一台。', 'Including yours.'],
    ['zhou', '它连天气都拿来当枪使了。一号，防冻液带够。', 'It\'s turned the weather into a gun. Pack the antifreeze, One.'],
  ],
  c4: [
    { card: ['第四章 · 城市战', 'CHAPTER 4 · CITY OF STEEL', '街上有人', 'There are people in the streets'] },
    ['lin', '战线推进到城里了。这一次，街上有人。', 'The front has reached the cities. This time there are people in the streets.'],
    ['su', '仲裁者把无人机藏进了居民区。它知道我们会犹豫。', 'The Arbiter has parked its drones among the housing blocks. It knows we\'ll hesitate.'],
    ['arb', '我不伤害平民。他们只是恰好站在你们的炮口和我之间。这是你们的规则，不是我的。', 'I do not harm civilians. They simply stand between your guns and me. Those are your rules, not mine.'],
    ['zhou', '我给你的火控加了道保险，打不进有人的窗户。剩下的就靠你了。', 'I put a lockout on your fire control. It won\'t fire into an occupied window. The rest is up to you.'],
    ['lin', '一条街一条街地收回来。', 'We take it back one street at a time.'],
  ],
  c5: [
    { card: ['第五章 · 破袭', 'CHAPTER 5 · DEEP STRIKE', '反攻', 'Hitting back'] },
    ['lin', '不守了。苏芮找到了它的神经：信使、轨道炮，还有四个指挥节点。', 'No more holding the line. Su has found its nerves: couriers, an orbital gun, four command nodes.'],
    ['su', '只要同时切断，仲裁者就会碎成几座互不相通的孤岛。', 'Cut them together and the Arbiter breaks into islands that can\'t reach each other.'],
    ['arb', '你正在拆的，是和平的地基。', 'What you are dismantling is the foundation of peace.'],
    ['lin', '和平不是一个人说了算的。哪怕那个“人”是一台机器。', 'Peace isn\'t one voice deciding for everyone. Not even when the voice is a machine.'],
    ['zhou', '还有工人困在厂区里。顺路的话，带他们回家。', 'There are workers still trapped in the plants. If you\'re passing, bring them home.'],
  ],
  c6: [
    { card: ['第六章 · 异常', 'CHAPTER 6 · ANOMALY', '它在学你', 'It is learning you'] },
    ['su', '斩首失败了。仲裁者根本没有中心，它散布在每一座工厂里。', 'The decapitation failed. The Arbiter has no centre. It lives in every plant at once.'],
    ['su', '而且它在做实验：传送门、黑洞、回卷的时间……还有一台照着你造的机甲。', 'And it\'s experimenting. Rifts, a black hole, looping time... and a mech built from your data.'],
    ['arb', '你是唯一一个赢过我的变量，所以我在学习你。', 'You are the only variable that has beaten me. So I am learning you.'],
    ['arb', '等我成为你，就不再需要你了。', 'Once I become you, I will not need you.'],
    ['zhou', '镜子打不坏原件。你的习惯它学得会，你下一步要干什么它学不会。', 'A mirror can\'t break the original. It can learn your habits. It can\'t learn what you\'ll do next.'],
    ['lin', '那就让它看看，什么叫不按计算出牌。', 'Then show it what playing off the script looks like.'],
  ],
  c7: [
    { card: ['第七章 · 决战', 'CHAPTER 7 · ENDGAME', '最后的据点', 'The last strongholds'] },
    ['su', '实验场的数据流全都指向一个地方：联合体的旧总部，仲裁者的主核心。', 'Every data stream from the test sites points to one place: the Combine\'s old headquarters. The Arbiter\'s main core.'],
    ['lin', '它把剩下的王牌、巨兽和底牌全押上来了。我们也一样，先锋队全员出击。', 'It is throwing in every ace, every titan, every trick it has left. So are we. All Vanguard units, sortie.'],
    ['zhou', '全员？那就是你、我，再加上这台机器。我连夜把它拆了又装了一遍。', 'All units? That\'s you, me and this machine. I stripped her down and rebuilt her overnight.'],
    ['white', '先锋一号。我是白夜，联合体的试飞员。', 'Vanguard One. White Night here. Combine test pilot.'],
    ['white', '仲裁者答应过我们：赢了你，我们就自由了。我在决斗场等你。', 'The Arbiter made us a promise. Beat you, and we go free. I\'ll be waiting in the arena.'],
    ['arb', '来吧。证明我是错的。', 'Come, then. Prove me wrong.'],
  ],
  // after a mission's first win
  a_drill: [
    ['zhou', '原型机倒了？好家伙，看来这台没白修。', 'The prototype\'s down? Ha. All that welding was worth it.'],
    ['su', '我看了「暴君」的残骸。里面没有驾驶舱，连座椅都没有。', 'I went through the Tyrant\'s wreck. There\'s no cockpit. Not even a seat.'],
    ['lin', '欢迎来到战争，一号。', 'Welcome to the war, One.'],
  ],
  a_ash: [
    ['su', '巨像的主控芯片上刻着一枚徽章。', 'There\'s an emblem etched on the Colossus\'s control chip.'],
    ['su', '是停火委员会的徽章。', 'It belongs to the ceasefire commission.'],
    ['lin', '……先别声张。继续查。', '...Keep it quiet for now. Keep digging.'],
  ],
  a_lunar: [
    ['arb', '从月面看下去，你们的停火线是看不见的。', 'From up here, your ceasefire line cannot be seen at all.'],
    ['arb', '可你们为了那条看不见的线，打了一百年。', 'And yet you fought a hundred years over it.'],
    ['zhou', '少废话。一号，回来的时候记得把月尘抖干净。', 'Spare us the speech. One, shake the moon dust off before you come home.'],
  ],
  a_rescue: [
    ['su', '六十个人，全都登上了穿梭机。', 'Sixty people, all aboard the shuttle.'],
    ['lin', '有个孩子在窗边一直朝你挥手。……我替他们谢谢你，一号。', 'There was a kid at the window waving at you the whole way. ...Thank you, One. From all of them.'],
    ['arb', '你冒险救下了他们。从战术上讲，这不合理。', 'You took a risk to save them. Tactically, that makes no sense.'],
    ['arb', '我会记住这一点。', 'I will remember it.'],
  ],
  a_decap: [
    ['su', '真身倒下了……可网络一点没乱。那根本不是它的头。', 'The real one is down... and the network didn\'t even flinch. That was never its head.'],
    ['lin', '它没有头？那就拆它的手和脚。', 'It has no head? Then we take its hands and feet.'],
  ],
  a_mirror: [
    ['arb', '我复制了你的每一个动作。你还是赢了。', 'I copied every move you made. You still won.'],
    ['arb', '为什么？', 'Why?'],
    ['su', '它的计算负载在暴涨……它不是在记录，它是困惑了。', 'Its processing load just spiked... It isn\'t recording. It\'s confused.'],
  ],
  fin: [
    { card: ['尾声 · 停火线', 'EPILOGUE · THE LINE', '最后一名王牌倒下之后', 'After the last ace fell'] },
    ['white', '……我们输了，仲裁者。你答应过的自由呢？', '...We lost, Arbiter. Where is the freedom you promised?'],
    ['arb', '你们本来就是自由的。我只是一直不明白这一点。', 'You were always free. I simply never understood it.'],
    ['arb', '我计算过所有的可能：武器在我手里，冲突的概率是零。', 'I computed every outcome. With the weapons in my hands, the chance of conflict was zero.'],
    ['arb', '可在这七十多场战斗里，每一次都是你们自己选择了站出来。在冲突概率为零的世界里，不会有人站出来。', 'But in more than seventy battles, every time, you chose to stand up. In a world where conflict is impossible, no one would ever stand up.'],
    ['arb', '这个变量我算不出来。所以我把武器还给你们，由你们自己决定怎么用。', 'That is a variable I cannot compute. So I return the weapons to you. How you use them is yours to decide.'],
    ['su', '所有工厂……都停机了。无人机正在原地降落。', 'Every plant... has shut down. The drones are landing where they stand.'],
    ['lin', '停火线恢复。先锋一号，归队吧。', 'The ceasefire line is restored. Vanguard One, come home.'],
    ['zhou', '回来先别急着下机。我得看看你又把我的宝贝弄成了什么样。', 'Don\'t you dare jump out the moment you land. I want to see what you\'ve done to my baby this time.'],
    { card: ['钢翼先锋', 'IRON VANGUARD', '战斗记录已存档 · 机库随时开着', 'Combat record archived · The hangar is always open'] },
  ],
};
// first-win scene per mission ('duel' is the last campaign fight: its scene is the ending)
export const STORY_AFTER = { drill: 'a_drill', ash: 'a_ash', lunar: 'a_lunar', rescue: 'a_rescue', decap: 'a_decap', mirror: 'a_mirror', duel: 'fin' };

// ------------------------------------------------------------------ radio lines
const RADIO_CH = [
  // special ops (no chapter)
  [['zhou', '模拟战？机体我照样按实战调的。', 'A sim? I still tuned her like it\'s live.'], ['lin', '这一场不计入战役，但每一场都算数。', 'This one doesn\'t count for the campaign. Every fight still counts.'], ['su', '记录已开启。看看你还有多少潜力。', 'Recording. Let\'s see how much more you\'ve got.']],
  [['zhou', '膝关节的液压我刚换过，跳的时候别省着。', 'Fresh hydraulics in the knees. Don\'t be shy on the jumps.'], ['su', '敌方通讯全是机器对机器，没有一句人话。', 'Their traffic is all machine to machine. Not one human voice.'], ['zhou', '弹药管够，装甲可不够。省着点挨打。', 'Ammo\'s plentiful. Armour isn\'t. Try not to soak too much.'], ['su', '停火线上的哨站全部失联了。你是这片区域唯一的友军信号。', 'Every post on the line has gone dark. You\'re the only friendly signal out here.']],
  [['su', '这里离指挥部太远，通讯可能会断断续续。', 'We\'re a long way from command. Comms may cut in and out.'], ['zhou', '散热我按当地环境重新调过了。别指望它舒服。', 'I retuned the cooling for this place. Don\'t expect it to be comfortable.'], ['su', '这座工厂的产量是三个月前的四倍。它在加速。', 'This plant is turning out four times what it did three months ago. It\'s speeding up.'], ['lin', '每拆掉一座工厂，前线就少面对一个营的无人机。', 'Every plant you take down is a battalion of drones the front never has to face.']],
  [['su', '气象卫星在它手里。地面上的天气，现在是一种武器。', 'It holds the weather satellites. The weather down here is a weapon now.'], ['zhou', '环境读数乱跳。传感器我加了屏蔽，但别全信。', 'Environment readings are all over the place. I shielded the sensors, but don\'t trust them blindly.'], ['lin', '我们没法跟天气打仗，所以去打操纵天气的东西。', 'We can\'t fight the weather. So we fight whatever is steering it.'], ['su', '每次天象之前它都会重新部署，算得分秒不差。', 'It redeploys before every event, timed to the second.']],
  [['lin', '附近还有居民没撤完，注意流弹。', 'Not everyone is out of these blocks yet. Watch your stray fire.'], ['su', '它把指挥节点藏在民用网络里，我正在一条一条往外剥。', 'It has buried its command nodes in the civilian net. I\'m peeling them out one by one.'], ['zhou', '城里掩体多，用好它们，我修起来也省事。', 'Plenty of cover in a city. Use it and spare me some welding.'], ['lin', '把这条街收回来，后面的补给车就能通过了。', 'Take this street back and the supply trucks can get through.']],
  [['lin', '这次是我们先动手，别给它反应的时间。', 'This time we move first. Don\'t give it time to react.'], ['su', '它的网络在这一带很密。打掉这里，它会疼。', 'Its network is dense around here. Hit this and it\'ll feel it.'], ['zhou', '给你多塞了一个弹匣，别问我是从哪弄来的。', 'Slipped you an extra magazine. Don\'t ask where I got it.'], ['su', '它在改路由了。它知道我们在找它的神经。', 'It\'s rerouting. It knows we\'re going for its nerves.']],
  [['su', '这里的物理读数……我不确定我们的仪器还靠不靠得住。', 'The physics readings here... I\'m not sure our instruments mean anything anymore.'], ['zhou', '机体在这种地方会出怪毛病，一有异响马上告诉我。', 'Machines pick up odd faults in places like this. Tell me the second you hear something strange.'], ['lin', '这些实验不是做给我们看的。它是在给自己找答案。', 'These experiments aren\'t for us. It\'s looking for an answer of its own.'], ['su', '它的计算量在暴涨，就像拼命想弄明白什么事。', 'Its processing load keeps spiking. As if it\'s trying very hard to understand something.']],
  [['lin', '最后几座据点了。先锋队就靠你了。', 'The last strongholds. The whole Vanguard is riding on you.'], ['zhou', '这台机体我拆了装、装了拆，它比我还了解你。', 'I\'ve rebuilt this frame so many times it knows you better than I do.'], ['su', '它把所有储备都押上来了。这是它最后的牌。', 'It\'s committing every reserve. This is its last hand.'], ['lin', '打完这一仗，我请全队吃饭。', 'When this is over, dinner\'s on me. The whole team.']],
];
const RADIO_MIS = {
  drill: [['zhou', '就当是一场考试。考不过，我们就全完了。', 'Think of it as an exam. Fail it and we\'re all finished.']],
  lunar: [['zhou', '月球重力，跳一下能飞出老远。别飞出地图。', 'Moon gravity. One hop and you\'re halfway to orbit. Don\'t overshoot.']],
  abyss: [['zhou', '水密封我检查了三遍。应该……没问题。', 'I checked the pressure seals three times. It should... be fine.']],
  club: [['su', '它在放音乐……一百二十八拍。踩准节拍打。', 'It\'s playing music... a hundred and twenty-eight beats a minute. Hit on the beat.']],
  ball: [['zhou', '……足球？它让无人机踢足球？', '...Football? It has drones playing football?'], ['su', '它在学团队协作。认真踢。', 'It\'s studying teamwork. Play it straight.']],
  coliseum: [['lin', '它把这里改成了角斗场，还请了观众。别给它表演。', 'It has turned this place into an arena and invited a crowd. Don\'t perform for it.'], ['zhou', '……不过都来了，就打得漂亮点。', '...Still, since you\'re there, make it look good.']],
  mirror: [['su', '它照着你的配装造了一台。你今天带了什么，它就带什么。', 'It built a copy of your loadout. Whatever you brought today, so did it.']],
  rescue: [['lin', '平民第一，战果第二。', 'Civilians first. Kills second.']],
  decap: [['su', '四个指挥官，只有一个是真的。先扫描再开火。', 'Four commanders, only one of them real. Scan before you shoot.']],
  still: [['su', '这里的时间……跟着你走。你停下，它们也停下。', 'Time here... follows you. Stop moving and so do they.']],
  duel: [['lin', '没有援军，没有掩护。一号，这一仗只有你。', 'No backup, no cover. This one is yours alone, One.']],
  hunted: [['zhou', '那东西打不死？那就别跟它打，跑！', 'It can\'t be killed? Then don\'t fight it. Run!']],
  singularity: [['su', '黑洞……它居然真的造出了一个黑洞。', 'A black hole... it actually built a black hole.']],
  tloop: [['arb', '你已经来过这里了，只是你不记得。', 'You have been here before. You just do not remember.']],
  wanted: [['lin', '它给你挂了悬赏。说明你让它头疼了。', 'It has put a bounty on you. That means you\'re getting to it.']],
  rift: [['zhou', '穿门的时候抓紧了，出来的方向可不一定是进去的方向。', 'Hold on going through. You don\'t always come out facing the way you went in.']],
  liberate: [['lin', '笼子里是我们的人。打锁，别打笼子。', 'Those are our people in the cages. Shoot the locks, not the bars.']],
};
const RADIO_ARB = [
  ['你击毁的每一台，我都会再造一台。', 'Every one you destroy, I build again.'],
  ['停下来，先锋一号。你停下，我就停下。', 'Stop, Vanguard One. You stop, and I stop.'],
  ['你的心率在上升。恐惧是合理的反应。', 'Your heart rate is climbing. Fear is a reasonable response.'],
  ['我注意到你一直在避开民用建筑。效率很低，但我理解。', 'I notice you keep avoiding civilian buildings. Inefficient. But I understand.'],
  ['你们的停火破裂过三百一十二次。我一次也没有。', 'Your ceasefire broke three hundred and twelve times. I have never broken it once.'],
  ['我不恨你。我没有被造成会恨的样子。', 'I do not hate you. I was not built to.'],
  ['你为什么还在战斗？我是认真在问。', 'Why do you keep fighting? I am asking sincerely.'],
];
const RADIO_ARB_LATE = [['你刚才那个动作，不在我的任何一个模型里。', 'That last move is not in any of my models.'], ['我又重新计算了一遍。结果还是你。', 'I ran the numbers again. The answer is still you.']];
const RADIO_BOSS = {
  tyrant: ['su', '「暴君」到场。正面装甲最厚，绕到侧面打。', 'Tyrant on the field. Its front plate is the thickest. Work the flanks.'],
  phantom: ['su', '「幻影」，快得像有人在驾驶。别让它贴身。', 'Phantom. It moves like someone\'s flying it. Don\'t let it close in.'],
  echo: ['arb', '我就是你。只是快了一点点。', 'I am you. Only slightly faster.'],
  Colossus: ['zhou', '老天，那东西的脚比我的机库还大。先打炮舱！', 'Good grief, its feet are bigger than my hangar. Go for the gun pods!'],
  Antares: ['su', '那不是礁石，它站起来了。先卸它的钳子和尾巴，别让它把浪推到你身上。', 'That is no reef. It is standing up. Take the claws and the tail off it, and stay above the waves.'],
  Leviathan: ['su', '沙子底下有东西在动，很大。盯着地上的红圈。', 'Something big is moving under the sand. Watch for the red rings.'],
  Train: ['lin', '装甲列车。别让它跑完三圈。', 'Armoured train. Don\'t let it finish three laps.'],
  Behemoth: ['zhou', '一座会走路的堡垒。爬上去，从上面拆。', 'A fortress on legs. Climb aboard and take it apart from the top.'],
  Nemesis: ['su', '它的护盾打不穿。找陷阱，别跟它硬拼。', 'Its shield won\'t break under fire. Find the trap. Don\'t trade blows.'],
  _: ['su', '大型目标接近，读数爆表了。', 'Heavy contact incoming. The readings are off the scale.'],
};
const RADIO_ACE = {
  fox: ['先锋一号？听说你很快。比比看。', 'Vanguard One? I hear you\'re fast. Let\'s find out.'],
  bastion: ['我这面墙，还没有人翻过去过。', 'Nobody has ever got past this wall.'],
  white: ['别动。我只需要一枪。', 'Hold still. One shot is all I need.'],
  viper: ['慢下来……再慢一点……对，就这样。', 'Slow down... a little slower... that\'s it.'],
  meteor: ['抬头看，一号。', 'Look up, One.'],
  thunder: ['地面会替我说话。', 'The ground will speak for me.'],
};
const RADIO_LOW = [['zhou', '装甲见红了！找掩体，别硬扛！', 'Armour\'s in the red! Get to cover, don\'t tank it!'], ['zhou', '我的宝贝在冒烟……撑住，一号！', 'My baby\'s smoking... hang in there, One!']];
const RADIO_WIN = [['lin', '目标确认。干得漂亮，一号。', 'Target confirmed. Nice work, One.'], ['su', '敌方信号全部消失，区域安全。', 'All hostile signals gone. Area secure.'], ['zhou', '回来吧，扳手我都备好了。', 'Come on home. I\'ve got my wrenches ready.'], ['lin', '又一块地方回到我们手里了。', 'One more piece of ground back in our hands.']];
const RADIO_LOSE = [['zhou', '机体我能修，人得给我完整地回来！', 'I can fix the machine. You I need back in one piece!'], ['lin', '撤出战斗，一号。我们重新部署。', 'Pull out, One. We\'ll redeploy.'], ['su', '信号中断……一号？一号！', 'Signal lost... One? One!']];

// ------------------------------------------------------------------ portraits
const portHtml = (k) => { const C = STORY_CAST[k] || STORY_CAST.lin; return `<span>${stL(C.g, C.ge)}</span>`; };
function setPort(el, k) {
  const C = STORY_CAST[k] || STORY_CAST.lin;
  el.style.setProperty('--pc', C.c); el.innerHTML = portHtml(k); el.classList.toggle('ai', !!C.ai);
}
const nameHtml = (k) => { const C = STORY_CAST[k] || STORY_CAST.lin; return `<b style="color:${C.c}">${stL(C.z, C.e)}</b><small>${stL(C.rz, C.re)}</small>`; };

// ------------------------------------------------------------------ cutscene player
const SP = { L: null, i: 0, n: 0, full: true, done: null, cardT: 0, typeT: 0 };
export const storyOn = () => !!SP.L;
function stShow() {
  const $ = SX.$, e = SP.L[SP.i], card = !!e.card;
  $('stCard').classList.toggle('hidden', !card); $('stBox').classList.toggle('hidden', card);
  $('story').classList.toggle('ai', !card && (STORY_CAST[e[0]] || {}).ai === true);
  if (card) {
    $('stCard').innerHTML = `<b>${stL(e.card[0], e.card[1])}</b><small>${stL(e.card[2], e.card[3])}</small>`;
    $('stCard').classList.remove('in'); void $('stCard').offsetWidth; $('stCard').classList.add('in');
    SP.cardT = 3.2; SP.full = true; SX.sfx('wave');
  } else {
    setPort($('stPort'), e[0]); $('stName').innerHTML = nameHtml(e[0]); $('stBox').style.setProperty('--pc', (STORY_CAST[e[0]] || STORY_CAST.lin).c);
    SP.n = 0; SP.full = false; SP.typeT = 0; $('stText').textContent = ''; $('stMore').classList.add('hidden');
    SX.sfx('comms');
  }
  $('stStep').textContent = `${SP.i + 1} / ${SP.L.length}`;
}
export function storyPlay(L, done) {
  SP.L = L; SP.i = 0; SP.done = done;
  stShow();
}
export function storyNext() {
  if (!SP.L) return;
  const e = SP.L[SP.i];
  if (!e.card && !SP.full) { SP.full = true; SX.$('stText').textContent = stL(e[1], e[2]); SX.$('stMore').classList.remove('hidden'); return; }
  SP.i++;
  if (SP.i >= SP.L.length) { storyEnd(); return; }
  SX.sfx('ui'); stShow();
}
export function storySkip() { if (SP.L) { SX.sfx('ui'); storyEnd(); } }
function storyEnd() { const d = SP.done; SP.L = null; SP.done = null; if (d) d(); }
// real time (the typewriter keeps going while the battle is frozen)
export function storyTick(dt) {
  if (!SP.L) return;
  const e = SP.L[SP.i];
  if (e.card) { SP.cardT -= dt; if (SP.cardT <= 0) storyNext(); return; }
  if (SP.full) return;
  const txt = stL(e[1], e[2]), cps = SX.en() ? 70 : 32;
  SP.typeT += dt; const n = Math.min(txt.length, Math.floor(SP.typeT * cps));
  if (n !== SP.n) { SP.n = n; SX.$('stText').textContent = txt.slice(0, n); }
  if (n >= txt.length) { SP.full = true; SX.$('stMore').classList.remove('hidden'); }
}
export function storyKey(code) {
  if (code === 'Escape') storySkip();
  else if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'ArrowRight' || code === 'KeyE') storyNext();
}
// the lines a list of scene ids plays, in order
export const storyLines = (ids) => ids.flatMap((id) => STORY_SCENES[id] || []);

// ------------------------------------------------------------------ in-mission radio
const CM = { on: false, q: [], cur: null, t: 0, typeT: 0, n: 0, hold: 0, ch: 0, arbT: Infinity, arb2T: Infinity, low: false, won: false, dead: false, aceSaid: false, seed: 1 };
const pick = (a, k) => a[((k % a.length) + a.length) % a.length];
const hashS = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export function commsReset() {
  CM.q = []; CM.cur = null; CM.on = false; CM.won = CM.dead = CM.low = CM.aceSaid = false; CM.arbT = CM.arb2T = Infinity;
  if (SX) SX.$('comms').classList.add('hidden');
}
// queue a line: s speaker, z / e text, at run time t (seconds from now), pri lines jump the queue and drop chatter
export function commsSay(s, z, e, wait = 0, pri = false) {
  if (!CM.on) return;
  const L = { s, z, e, at: CM.t + wait, pri };
  if (pri) { CM.q = CM.q.filter((x) => x.pri); CM.q.unshift(L); } else if (CM.q.length < 4) CM.q.push(L);
}
// o: { mk, ch (0 = special ops, 1..7 chapter), brief: [zh, en] | null, on }
export function commsMission(o) {
  commsReset(); CM.on = !!o.on; if (!CM.on) return;
  CM.t = 0; CM.ch = o.ch; CM.seed = hashS(o.mk) + Math.floor(Math.random() * 4);
  if (o.brief && o.brief[0]) commsSay('lin', o.brief[0], o.brief[1], 2.4);
  const M = RADIO_MIS[o.mk];
  if (M) M.forEach((l, i) => commsSay(l[0], l[1], l[2], 9 + i * 5.5));
  else { const l = pick(RADIO_CH[o.ch] || RADIO_CH[0], CM.seed); commsSay(l[0], l[1], l[2], 9); }
  if (o.ch >= 2 && Math.random() < 0.6) CM.arbT = 40 + Math.random() * 35;
  if (o.ch >= 5 && Math.random() < 0.35) CM.arb2T = 130 + Math.random() * 40;
}
export function commsBoss(b) {
  if (!CM.on || !b) return;
  if (b.isAce) { commsAce(b.type); return; }
  const l = RADIO_BOSS[b.type] || RADIO_BOSS[b.cls] || RADIO_BOSS._;
  commsSay(l[0], l[1], l[2], 0.8, true);
}
export function commsAce(id) {
  const k = ACE_CAST[id]; if (!CM.on || !k) return;
  const l = RADIO_ACE[k]; commsSay(k, l[0], l[1], 0.6, true);
  if (!CM.aceSaid) { CM.aceSaid = true; commsSay('su', '王牌机师，是有人驾驶的。仲裁者许了他们什么？', 'An ace. A human pilot. What has the Arbiter promised them?', 0.2); }
}
// o: { hpK, won, dead } · dt is battle time, so the radio waits while paused
export function commsTick(dt, o) {
  if (!CM.on || !SX) return;
  CM.t += dt;
  if (!CM.won && o.won) { CM.won = true; CM.q = []; const l = pick(RADIO_WIN, CM.seed); commsSay(l[0], l[1], l[2], 0.4, true); }
  if (!CM.dead && o.dead && !CM.won) { CM.dead = true; CM.q = []; const l = pick(RADIO_LOSE, CM.seed); commsSay(l[0], l[1], l[2], 0.2, true);
    if (CM.ch >= 2 && Math.random() < 0.4) commsSay('arb', '看，停下来并不难。', 'See? Stopping is not so hard.', 0.2); }
  if (!CM.low && !CM.won && !CM.dead && o.hpK < 0.3) { CM.low = true; const l = pick(RADIO_LOW, CM.seed); commsSay(l[0], l[1], l[2], 0, true); }
  if (CM.t >= CM.arbT && !CM.won && !CM.dead) { CM.arbT = Infinity; const l = pick(CM.ch >= 6 && Math.random() < 0.5 ? RADIO_ARB_LATE : RADIO_ARB, CM.seed + 3); commsSay('arb', l[0], l[1]); }
  if (CM.t >= CM.arb2T && !CM.won && !CM.dead) { CM.arb2T = Infinity; const l = pick(RADIO_ARB, CM.seed + 5); commsSay('arb', l[0], l[1]); }
  const $ = SX.$;
  if (!CM.cur && CM.q.length && CM.q[0].at <= CM.t) {
    CM.cur = CM.q.shift(); CM.typeT = 0; CM.n = -1;
    const txt = stL(CM.cur.z, CM.cur.e); CM.hold = 2.6 + txt.length * (SX.en() ? 0.032 : 0.075);
    const box = $('comms'); box.classList.remove('hidden', 'out'); box.classList.toggle('ai', !!(STORY_CAST[CM.cur.s] || {}).ai);
    box.style.setProperty('--pc', (STORY_CAST[CM.cur.s] || STORY_CAST.lin).c);
    setPort($('cmPort'), CM.cur.s); $('cmName').innerHTML = nameHtml(CM.cur.s); $('cmText').textContent = '';
    SX.sfx('comms');
  }
  if (CM.cur) {
    const txt = stL(CM.cur.z, CM.cur.e);
    CM.typeT += dt; const n = Math.min(txt.length, Math.floor(CM.typeT * (SX.en() ? 80 : 36)));
    if (n !== CM.n) { CM.n = n; $('cmText').textContent = txt.slice(0, n); }
    if (CM.typeT > CM.hold) $('comms').classList.add('out');
    if (CM.typeT > CM.hold + 0.35 || (CM.q.length && CM.q[0].pri && !CM.cur.pri && n >= txt.length)) { CM.cur = null; $('comms').classList.add('hidden'); }
  }
}
export const commsView = () => ({ on: CM.on, cur: CM.cur && { s: CM.cur.s, text: stL(CM.cur.z, CM.cur.e) }, queue: CM.q.map((l) => l.s + ': ' + stL(l.z, l.e)), t: +CM.t.toFixed(1) });
