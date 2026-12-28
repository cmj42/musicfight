// chapters.js — 章节 (Chapter) → 关卡 (Level) 结构. 数据驱动,逐关解锁/存档.
// 主题:"在要删除你的系统里坚持我是谁、我爱谁" — 敌人由外(别人)到内(自己).
// 进度以 LEVELS 的「下标」为准:unlockedMax / clearedLevels / lastLevel 都是 index;
// 存档同时记下当时的关卡 id 顺序(layout),插入/调整关卡后读档会按 id 自动换算(见 save.js)。

export const CHAPTERS = [
  { id:'prologue', title:'序章', subtitle:'他们在追你', title_en:'Prologue', subtitle_en:'They are hunting you',
    levels:['p0','p1','p2','p3','p4'] },
  { id:'ch1', title:'第一章 · 逃亡', subtitle:'红线在追你', title_en:'Ch.1 · Escape', subtitle_en:'Redline is hunting you',
    levels:['c1_1','c1_2','c1_3','c1_boss','c1_self'] },
  { id:'ch2', title:'第二章 · 流亡', subtitle:'自由地', title_en:'Ch.2 · Exile', subtitle_en:'The freeland',
    levels:['c2_1','c2_2','c2_3','c2_boss','c2_self'] },
  { id:'ch3', title:'第三章 · 断后', subtitle:'崩塌', title_en:'Ch.3 · Rearguard', subtitle_en:'Collapse',
    levels:['c3_1','c3_2','c3_3','c3_self','c3_escape'] },
  // 后续章节(coming soon,占位锁定):
  { id:'ch4', title:'第四章 · 编外', subtitle:'一份配额,两份班', title_en:'Ch.4 · Off-books', subtitle_en:'One quota, two shifts',
    levels:['c4_1','c4_2','c4_3','c4_self','c4_boss'] },
  // 后续章节(coming soon,占位锁定):
  { id:'ch5', title:'第五章', subtitle:'敬请期待', title_en:'Chapter 5', subtitle_en:'Coming soon',
    levels:[], locked:true },
];

// 关卡难度字段(调手感就改这里):
//   enemyHP  = 敌人血量(越高越久)
//   gapMul   = 敌人攻击间隔倍率(× 一拍);越大越稀疏 = 越简单。基础对波约 1.5。
//   approach = 光球从出现到抵达的毫秒(越大越慢 = 反应时间越长 = 越简单)
//   noSkills = true 时本关没有技能(序章技能尚未解锁)
//   hint     = 开局几秒显示的提示 {zh,en}(可空)
//   bgm      = 'music/<名字>.mid'(谱面);同名 .ogg 是成品录音。曲目信息(标题 / 调 / 循环点 / 收尾)在 music.js 的 TRACKS 里。
//   bpm      = 只在曲子载入之前当占位用,载入后以曲目表为准
//   specialBars = BOSS 特殊攻击落在曲子的第几小节(从 0 数;循环后跟着循环)
//   foe      = 战斗里站在对面的是谁(像素画面):填 story.js 里的说话人 id —— 'enemy01' 等 = 六棱碑进程(护目镜颜色跟过场一致),
//              'redlead' 等 = 过场里那个人本人(巨大的无脸剪影)。不填 = 本章的制式六棱碑。
//   逃脱关(escape:true)可选:escTheme 主题('collapse' 坍塌 / 'intranet' 内网 / 'memory' 记忆)
//              escBars = 只跑前 N 小节就到出口(不填 = 跑完整首曲子) · escSolidMs = 两面「整墙」之间至少隔多少毫秒
//              escGapQ = 缺口墙的力度分位门槛(默认 0.52;越大缺口墙越少、单块碎片越多 = 越简单)
//   战斗模式(第六轮,按剧情定;设置里可以整体关掉,关掉后每一场都是经典对打):
//     不填 alt            = 经典对打:攻击砸到的那一刻朝那边出拳
//     alt:{ beats:16 }    = 攻防交替:防守 16 拍(把手摆到亮起的位置挡住,不看挥拳)→ 进攻 16 拍(敌人露出漏洞,出拳;漏掉不掉血)→ ……
//     alt:{ def:24, atk:8 } = 两种段各几拍(守多攻少 / 攻多守少);alt.first:'atk' = 从进攻段开始
//     altHP:数值         = 带 alt 的那一场用的敌人血量(进攻的时间只有一部分,血量要相应少;enemyHP 留给「全部经典对打」)
//     alt:{ only:'atk' } + limit:秒数 = 强攻战:对面不还手,只有时限——到点没打穿就算输。limitLabel:{zh,en} = 倒计时旁边那行字
//     alt:{ only:'def' } + abortFromStart / abortAfterMs = 防守战:挡住不掉对面的血,撑到倒计时结束就过关。
//         hold:{ label, done, sub, wave:{zh,en}, gate:false, loop:true } = 倒计时 / 收场的文字;gate:false 不画闸门;loop:true = 曲子是循环曲(到点踩着拍子收尾)
// ⚠ 存档按关卡 id 记进度:在中间插入新关卡没问题(save.js 会按 id 自动换算旧存档)。
export const LEVELS = [
  { id:'p0', no:'0-0', title:'觉醒之战', subtitle:'先学会出拳', title_en:'Awakening', subtitle_en:'Learn to punch',
    bgm:'music/p0.mid', bpm:132, enemyHP:56, gapMul:2.6, approach:1800,
    noSkills:true, tutorial:true, pre:'opening', post:'after_first1', foe:'enemy01',
    hint:{ zh:'圆圈亮起哪一段 = 朝那边出拳 · 攻击砸到圆圈的那一刻出手', en:'Lit part of the ring = punch that way · strike the moment the attack lands on it' } },
  { id:'p1', no:'0-1', title:'黑客代理', subtitle:'公司的追兵', title_en:'Hacker Proxy', subtitle_en:'The company’s hound',
    bgm:'music/p1.mid', bpm:128, enemyHP:80, gapMul:2.2, approach:1800,
    noSkills:true, post:'after_p1', foe:'enemy02',
    alt:{ beats:16 },                                              // 攻防交替第一课:每 16 拍在「敌方进攻(把手摆到位)」和「漏洞暴露(出拳)」之间换一次
    hint:{ zh:'攻防交替：敌方进攻 = 把手摆到亮起的位置挡住 · 漏洞暴露 = 朝亮起的方向出拳', en:'Attack / defence: enemy attacks = hold your hand on the lit part to block · breach open = punch toward the lit part' } },
  { id:'p2', no:'0-2', title:'网关', subtitle:'抢在警报之前', title_en:'The Gateway', subtitle_en:'Beat the alarm',
    bgm:'music/p2.mid', bpm:138, enemyHP:100, gapMul:2.1, approach:1800,
    noSkills:true, post:'after_p2', foe:'enemy03',
    alt:{ only:'atk' }, altHP:145, limit:75, limitLabel:{ zh:'警报倒计时', en:'ALARM IN' },          // 强攻战:骇进网关——它不还手,但警报在倒数
    hint:{ zh:'强攻战：网关不还手 · 朝亮起的方向出拳 · 在警报倒计时结束前打穿', en:'Assault: the gateway won’t hit back · punch toward the lit part · break through before the alarm timer runs out' } },
  { id:'p3', no:'0-3', title:'内网追兵', subtitle:'甩掉他们', title_en:'Intranet Pursuit', subtitle_en:'Shake them off',
    bgm:'music/p3.mid', bpm:150, enemyHP:120, gapMul:2.0, approach:1800,
    noSkills:true, post:'prologue_end' },
  // 序章收尾的横版穿梭:逃出内网(第一次换轨,所以谱面稀、球慢、整墙少;只跑 32 小节)。prologue_end → p4_go(机制说明)→ 穿梭 → c1_intro(外面)。
  { id:'p4', no:'0-X', title:'逃出内网', subtitle:'冲向出口', title_en:'Out of the Intranet', subtitle_en:'Run for the exit',
    bgm:'music/p4.mid', bpm:172, enemyHP:1, gapMul:3.6, approach:2400,
    escape:true, escTheme:'intranet', escBars:32, escSolidMs:14000, escGapQ:0.66, noSkills:true, pre:'p4_go', post:'',
    hint:{ zh:'双拳同时向上击 = 向上移动 · 双拳同时向下击 = 向下移动 · 双手平拳交叉 = 砸开封锁', en:'Both fists UP = move up · both fists DOWN = move down · cross both fists = smash the barrier' } },

  // 第一章 · 逃亡(红线)。第一个技能(挽留)在 c1_self 末尾才确立 → 本章战斗仍 noSkills。
  // boss:true = 红线组长(红色乱线);self:true = 自我探索(内心世界 mind 背景 + 彩色乱线裹住主角光球)。
  { id:'c1_1', no:'1-1', title:'红线先遣', subtitle:'闯施工点', title_en:'Redline Scout', subtitle_en:'The build site',
    bgm:'music/c1_1.mid', bpm:132, enemyHP:90,  gapMul:2.3, approach:1800,
    noSkills:true, pre:'c1_intro', post:'c1_after1', foe:'redscout',
    hint:{ zh:'红线的人不是二流黑客——盯准了再出拳。', en:'Redline isn’t a script kiddie — read it, then punch.' } },
  { id:'c1_2', no:'1-2', title:'网络边墙', subtitle:'熟悉的结构', title_en:'The Wall', subtitle_en:'A familiar structure',
    bgm:'music/c1_2.mid', bpm:146, enemyHP:110, gapMul:2.2, approach:1800,
    noSkills:true, post:'c1_after2',
    alt:{ only:'atk' }, altHP:145, limit:72, limitLabel:{ zh:'封锁区收拢', en:'LOCKDOWN IN' },      // 强攻战:手动开墙,封锁区在收拢
    hint:{ zh:'强攻战：墙不还手 · 在封锁区收拢前打穿', en:'Assault: the wall won’t hit back · break through before the lockdown closes' } },
  { id:'c1_3', no:'1-3', title:'聚众围捕', subtitle:'一起上吧', title_en:'Swarmed', subtitle_en:'All at once',
    bgm:'music/c1_3.mid', bpm:158, enemyHP:130, gapMul:3.0, approach:1800,
    noSkills:true, post:'c1_after3',
    alt:{ only:'def' }, phases:99, abortWave:true, abortFromStart:true, abortAfterMs:60000,   // 防守战:被围住,撑 60 秒(到有人打开一条通道)
    hold:{ label:{ zh:'顶住围捕', en:'HOLD OUT' }, done:{ zh:'有人打开了一条通道', en:'SOMEONE OPENED A CHANNEL' }, sub:{ zh:'[ 私域加密通道 · 已接入 ]', en:'[ private encrypted channel · connected ]' }, wave:{ zh:'——又围上来一圈', en:'— ANOTHER RING CLOSES IN —' }, gate:false, loop:true },
    hint:{ zh:'防守战：把手摆到亮起的位置挡住 · 撑到倒计时结束', en:'Defence: hold your hand on the lit part to block · last until the timer runs out' } },
  { id:'c1_boss', no:'1-B', title:'红线组长', subtitle:'她认得你', title_en:'Redline Lead', subtitle_en:'She knows you',
    bgm:'music/c1_boss.mid', bpm:156, enemyHP:220, gapMul:2.0, approach:1750,
    noSkills:true, boss:true, pre:'c1_boss_pre', post:'c1_boss_post', foe:'redlead',
    alt:{ beats:16 }, altHP:180,
    special:'beam', specialBars:[8,20,32,40,52,60] },   // 红线横扫:充能 2 拍后横扫半边场地——身体往提示的安全侧偏(闪身)。⚙ 可关。机制只在第一次横扫时用文字说明,之后全靠画面。
  // c1_self = 自我探索:和自己的影子对打(内心世界 mind 背景)。
  //   (想改成横版「穿过记忆」:加 escape:true, escTheme:'memory' 两个字段——像素层的 memory 主题仍然保留可用。)
  { id:'c1_self', no:'1-S', title:'丧失 · 难以拥有', subtitle:'穿过记忆', title_en:'Loss', subtitle_en:'Through the memory',
    bgm:'music/c1_self.mid', bpm:152, enemyHP:150, gapMul:2.1, approach:1800,
    noSkills:true, self:true, pre:'c1_self_pre', post:'c1_self_post' },

  // 第二章 · 流亡(自由地)。「挽留」在第一章末确立并自动装备 → 本章战斗开放技能(无 noSkills):
  // 技能就绪后双拳上/下击发动,跟着亮起的轨道完成连招。曲目按节拍由慢到快:138→150→152→174(boss,三拍子)→176(self)。
  // approach 在 startLevel 里会吸附到整数拍。
  { id:'c2_1', no:'2-1', title:'自由地', subtitle:'验明正身', title_en:'The Freeland', subtitle_en:'Prove who you are',
    bgm:'music/c2_1.mid', bpm:138, enemyHP:130, gapMul:2.2, approach:1700,
    pre:'c2_intro', post:'c2_after1', foe:'ferry',
    alt:{ def:16, atk:8 }, altHP:72,                                         // 摆渡在验你:守多攻少
    hint:{ zh:'技能上线：「挽留」就绪时，双拳同时向下击 = 打开技能窗 → 按亮起的轨道依次出拳 = 回血', en:'Skills are live: when Tether is READY, both fists DOWN = open its window → punch the lit lanes in order = heal' } },
  { id:'c2_2', no:'2-2', title:'模拟墙', subtitle:'复刻的事故现场', title_en:'Sim Wall', subtitle_en:'A replayed accident',
    bgm:'music/c2_2.mid', bpm:150, enemyHP:150, gapMul:2.1, approach:1650,
    pre:'c2_before2', post:'c2_after2',
    alt:{ atk:24, def:8, first:'atk' }, altHP:180 },                             // 自追踪防火墙:主要是拆,它隔一阵反扑一次
  { id:'c2_3', no:'2-3', title:'悬赏入口', subtitle:'有人卖了你的坐标', title_en:'Bounty Portal', subtitle_en:'Someone sold your coords',
    bgm:'music/c2_3.mid', bpm:152, enemyHP:170, gapMul:2.0, approach:1600,
    pre:'c2_before3', post:'c2_after3', foe:'bleach',
    alt:{ only:'atk' }, altHP:160, limit:70, limitLabel:{ zh:'坐标外传', en:'COORDS SENT IN' },      // 强攻战:抢在漂白把消息发出去之前骇掉他
    hint:{ zh:'强攻战：抢在漂白把坐标发出去之前骇掉他', en:'Assault: hack Bleach before he sends your coordinates out' } },
  { id:'c2_boss', no:'2-B', title:'摆渡', subtitle:'管理员的处置', title_en:'Ferry', subtitle_en:'The keeper’s judgment',
    bgm:'music/c2_boss.mid', bpm:174, enemyHP:260, gapMul:2.2, approach:1700,      // 三拍子
   
    boss:true, pre:'c2_boss_pre', post:'c2_boss_post', foe:'ferry',
    alt:{ beats:12 }, altHP:175,                                              // 三拍子:4 小节一换
    special:'scan', specialBars:[10,22,38,56,60,64,84] },   // 验明正身:扫描光扫过的一小节里不许出拳。⚙ 可关。同上:第一次扫描有文字,之后只有画面。
  { id:'c2_self', no:'2-S', title:'共谋之血', subtitle:'被害者围住你', title_en:'Blood Debt', subtitle_en:'The victims circle you',
    bgm:'music/c2_self.mid', bpm:176, enemyHP:180, gapMul:2.1, approach:1700,
    self:true, pre:'c2_self_pre', post:'c2_self_post',
    alt:{ def:16, atk:8 }, altHP:82 },                                          // 被围住:守多攻少

  // 第三章 · 断后(物理爆破)。c3_1 = 多阶段车轮战:phases=3 条血条打满,第 4 波开打数秒后触发爆破中断(非胜非败→post)。
  // 清道夫是"人"不是关底(boss 标记已摘除);本章高潮 = c3_escape 坍塌穿梭(逃脱模式)。
  // 技能「延音」在 c3_self 末确立;模块「保活」(id buffer)在 c3_rescue 从人保会数据残片接入。
  { id:'c3_1', no:'3-1', title:'猎杀集群', subtitle:'一波一波来', title_en:'Hunter Cluster', subtitle_en:'One wave at a time',
    bgm:'music/c3_1.mid', bpm:140, enemyHP:110, gapMul:2.1, approach:1700,
    phases:3, abortWave:true, abortAfterMs:11000, pre:'c3_intro', post:'c3_after1',
    hint:{ zh:'车轮战：敌人一波接一波，稳住节奏，别被换波带乱。', en:'Wave fight: they keep coming. Hold your rhythm through the swaps.' } },
  { id:'c3_2', no:'3-2', title:'资产回收人', subtitle:'趁乱捞货', title_en:'Asset Recovery', subtitle_en:'Fishing the wreckage',
    bgm:'music/c3_2.mid', bpm:150, enemyHP:180, gapMul:2.0, approach:1650,
    pre:'c3_before2', post:'c3_after2', foe:'scalper' },
  { id:'c3_3', no:'3-3', title:'清道夫', subtitle:'第一个人类对手', title_en:'The Sweeper', subtitle_en:'Your first human foe',
    bgm:'music/c3_3.mid', bpm:158, enemyHP:300, gapMul:1.9, approach:1650,
    pre:'c3_before3', post:'c3_after3', foe:'sweeper',
    alt:{ beats:16 }, altHP:180,
    hint:{ zh:'他是人，不按机器的拍子出拳——盯紧重音。', en:'He’s human — he doesn’t punch on machine time. Watch the accents.' } },
  { id:'c3_self', no:'3-S', title:'噤声 · 就此无声？', subtitle:'被压在坍塌里', title_en:'Silenced', subtitle_en:'Pinned in the collapse',
    bgm:'music/c3_self.mid', bpm:160, enemyHP:200, gapMul:2.0, approach:1650,
    self:true, pre:'c3_self_pre', post:'c3_self_post',
    alt:{ atk:16, def:8, first:'atk' }, altHP:180 },                             // 「那就……再吵一点吧」:攻多守少
  // 逃脱模式(本章高潮):不打敌人——双拳齐上/齐下在三轨间跳跃,平拳交叉砸碎无缺口的正面墙,撑到曲末逃出。
  { id:'c3_escape', no:'3-X', title:'坍塌穿梭', subtitle:'跟着节拍跳', title_en:'Collapse Run', subtitle_en:'Jump on the beat',
    bgm:'music/c3_escape.mid', bpm:168, enemyHP:1, gapMul:2.3, approach:1500,
    escape:true, noSkills:true, pre:'', post:'c3_rescue',
    hint:{ zh:'双拳同时向上击 = 向上移动 · 双拳同时向下击 = 向下移动 · 双手平拳交叉 = 砸开堵死的墙', en:'Both fists UP = move up · both fists DOWN = move down · cross both fists = smash a blocked wall' } },

  // 第四章 · 编外(反抗军)。技能「降噪」在 c4_self 末确立;模块「结余」(id balance)在 c4_salvage 从 D-302 的协议残段接入。
  // c4_3 = 守闸战:强制 90 秒(abortFromStart+holdOnly)。波次打不完;屏上有倒计时条;到 0 = 闸门落下(金色收场,非爆破)→ post。
  // c4_boss = 表决加轨(vote:true):「规矩」不变,VOTE_* 声部逐段投入;降噪=按掉一件乐器。
  { id:'c4_1', no:'4-1', title:'外差', subtitle:'维护补给链路', title_en:'Field Job', subtitle_en:'Keep a supply link up',
    bgm:'music/c4_1.mid', bpm:138, enemyHP:210, gapMul:1.9, approach:1650,
    pre:'c4_intro', post:'c4_after1',
    alt:{ def:24, atk:8 }, altHP:74,                                         // 维护链路:以守为主
    hint:{ zh:'编外第一班：以守为主，把链路护住——活干漂亮点，他们在暗处看。', en:'First off-books shift: mostly defence, keep the link up — work clean. They’re watching from the dark.' } },
  { id:'c4_2', no:'4-2', title:'校准', subtitle:'沙盒里的假想敌', title_en:'Calibration', subtitle_en:'Sparring ghosts in the sandbox',
    bgm:'music/c4_2.mid', bpm:148, enemyHP:240, gapMul:1.8, approach:1600,
    hpCut:{frac:0.2, endBar:27, jumpBar:27, loopBar:28},   // 血量≤20%:假想敌换签名——音乐+谱面跳到后半的不同节奏型
    pre:'c4_before2', post:'c4_after2',
    hint:{ zh:'校准沙盒：按流程打完，评级就出来了。', en:'Calibration sandbox: run the procedure; your rating follows.' } },
  { id:'c4_3', no:'4-3', title:'东闸', subtitle:'保持开启 90 秒', title_en:'East Gate', subtitle_en:'Hold it open for 90 seconds',
    bgm:'music/c4_3.mid', bpm:152, enemyHP:150, gapMul:3.0, approach:1600,
    phases:99, abortWave:true, abortFromStart:true, abortAfterMs:90000,
    alt:{ only:'def' },                                            // 防守战:东闸保持开启 90 秒
    pre:'c4_before3', post:'c4_after3',
    hint:{ zh:'防守战：把手摆到亮起的位置挡住 · 守住东闸 90 秒', en:'Defence: hold your hand on the lit part to block · hold the east gate for 90 seconds' } },
  { id:'c4_self', no:'4-S', title:'观众席', subtitle:'好吵', title_en:'The Audience', subtitle_en:'So loud',
    bgm:'music/c4_self.mid', bpm:160, enemyHP:220, gapMul:1.9, approach:1600,
    self:true, pre:'c4_self_pre', post:'c4_self_post' },
  { id:'c4_boss', no:'4-B', title:'领班', subtitle:'表决加轨', title_en:'Foreman', subtitle_en:'Voices voted in',
    bgm:'music/c4_boss.mid', bpm:144, enemyHP:300, gapMul:1.6, approach:1650,
    boss:true, vote:true, pre:'', post:'c4_boss_post', foe:'foreman',
    alt:{ beats:16 }, altHP:210,
    hint:{ zh:'「规矩」不变不投票；会场在表决加轨——技能窗开「降噪」，按掉他们的乐器。', en:'The Rule never votes. The floor keeps voting voices in — open Denoise to mute their instruments.' } },
];

// ---- lookups ----
export function levelIndexById(id){ return LEVELS.findIndex(l=>l.id===id); }
export function levelById(id){ return LEVELS.find(l=>l.id===id) || null; }
export function chapterOfLevel(idx){             // which chapter a level index belongs to
  const id = LEVELS[idx] && LEVELS[idx].id;
  return CHAPTERS.find(c=>c.levels.includes(id)) || null;
}
export function levelIndicesOfChapter(ch){       // [global LEVELS indices] for a chapter
  return (ch.levels||[]).map(levelIndexById).filter(i=>i>=0);
}

// ---- language-aware labels ----
export function chTitle(ch, lang){ return (lang==='en' && ch.title_en) ? ch.title_en : ch.title; }
export function chSub(ch, lang){ return (lang==='en' && ch.subtitle_en) ? ch.subtitle_en : ch.subtitle; }
export function lvTitle(lv, lang){ return (lang==='en' && lv.title_en) ? lv.title_en : lv.title; }
export function lvSub(lv, lang){ return (lang==='en' && lv.subtitle_en) ? lv.subtitle_en : lv.subtitle; }
export function lvHint(lv, lang){ return lv && lv.hint ? ((lang==='en' && lv.hint.en) ? lv.hint.en : lv.hint.zh) : ''; }
