# MusicFight

**用摄像头体感操作的「音游 × RPG」——像素风第一人称:敌人的每一拳都带着箭头飞向你的左手或右手,跟着音乐往箭头的方向挥拳。**
**A webcam motion-controlled rhythm-RPG in first-person pixel art — every enemy attack flies at your left or right hand carrying an arrow; swing that way, on the beat.**

▶️ **在线试玩 / Play now:** <https://cmj42.github.io/musicfight/>
桌面版 Chrome / Edge + 摄像头即可,免安装。/ Desktop Chrome / Edge + a webcam, no install.

> 🚧 开发中的可玩版本 (v0.7 · 像素画面) · 序章 + 第一~四章完整可玩(自动化通关测试全程无错误),第五章(终局)编写中。旧的霓虹画面仍可在 ⚙ → 画面风格 切回。
> Playable work-in-progress (v0.7 · pixel art) · Prologue + Chapters 1–4 fully playable (verified end-to-end by the automated playthrough); Chapter 5 (finale) in writing. The old neon look is one click away in ⚙ → Art.

**语言 / Language:** [中文](#中文) · [English](#english)

---

## 中文

### 这是什么

MusicFight 是一款**体感音乐游戏**:摄像头(MediaPipe Pose)捕捉你的上半身动作。画面是**第一人称**:屏幕下方两团光核就是你的双手,敌人的攻击是带箭头的记号,沿光轨从它的拳头飞向你的某一只手——**箭头 = 这一拳往哪边挥**,踩在节拍上挥出去就能破解。

- **青色 = 左手,品红 = 右手**;↑ 上击 / → ← 平拳(左手向右、右手向左横挥)/ ↓ 下压,对应上 / 中 / 下三路(手腕相对肩、胯的高度)。
- 部分剧情段落是**横版穿梭**:双拳齐上 / 齐下换轨,平拳交叉击碎正面墙(序章末「逃出内网」、第三章「坍塌穿梭」)。
- 判定基于**反应**(球逼近 → 出拳),而不是死抠固定节拍点——这是为了容忍摄像头输入天然的延迟。
- 外面套着一层 **RPG**:血条、主角技能、伙伴模块、逐章解锁的剧情战斗。
- 主线主题:**「在一个要删除你的系统里,坚持我是谁、我爱谁。」** 敌人由外(追捕你的人)一路打到内(你自己)。
- 全程**中英双语**。

### 怎么玩

**方法 A(最简单):** 打开在线链接 → 点「点击开始」→ 允许摄像头。首次会联网下载 MediaPipe 模型(几秒)。

**方法 B(本地运行):** 双击 `index.html` 用 Chrome 打开;若被 `file://` 限制,就在本文件夹开个本地服务器,再访问 `http://localhost:8000`:

```bash
py server.py            # 本仓库自带,禁用缓存,改完刷新即生效(推荐)
# 或
python -m http.server 8000
# 或
npx serve .
```

**需要:** 摄像头 + 桌面版 Chrome / Edge + 联网(首次下模型)。

**上手建议:** 上半身入画、站到能看清两条手臂的距离;推荐**平拳**(左手向右挥、右手向左挥)——横向动作摄像头看得最清。

### 现在有哪些内容

**主菜单:** 新游戏 · 读取存档 · 训练模式 · **双人 · 节奏拔河** · 调试设置。

**剧情战役(逐关解锁 + 自动存档):**

| 章节 | 关卡 |
|---|---|
| **序章** · 他们在追你 | 觉醒之战(教学)→ 黑客代理(攻防交替)→ 网关(强攻 · 限时)→ 内网追兵 → **逃出内网(横版穿梭 · 冲向出口)** |
| **第一章 · 逃亡** · 红线在追你 | 红线先遣 → 网络边墙(强攻 · 限时)→ 聚众围捕(防守 · 撑 60 秒)→ BOSS 红线组长(攻防交替 + **红线横扫 · 闪身**)→ 内心战「丧失 · 难以拥有」 |
| **第二章 · 流亡** · 自由地 | 自由地(守多攻少)→ 模拟墙(攻多守少)→ 悬赏入口(强攻 · 限时)→ BOSS 摆渡(攻防交替 + **验明正身 · 保持静止**)→ 内心战「共谋之血」(守多攻少) |
| **第三章 · 断后** · 崩塌 | 猎杀集群(车轮战)→ 资产回收人 → 清道夫(第一个人类对手 · 攻防交替)→ 内心战「噤声」(攻多守少)→ **坍塌穿梭(逃脱模式)** |
| **第四章 · 编外** · 一份配额,两份班 | 外差(维护链路 · 以守为主)→ 校准(沙盒 · 血量过阈换节奏型)→ **东闸(防守 · 守闸 90 秒)** → 内心战「观众席」→ BOSS 领班(攻防交替 + **表决加轨**) |
| **第五章 · 终局** | 敬请期待(编写中) |

**战斗模式(按剧情定,2026-12 第六轮):** 经典对打(攻击砸到的那一刻朝那边出拳)之外,还有三种——**攻防交替**(敌方进攻时将手撑向圆圈亮起的方向格挡,不用挥拳;敌人露出漏洞时出拳,这一段漏掉不掉血)、**强攻**(对面不还手,但有倒计时:漂白要外传的坐标)、**防守**(挡住不掉对面的血,撑到倒计时结束:聚众围捕、东闸)。选关页的每一关后面标着它是哪一种;⚙ → 「战斗模式」可以整体换回「全部经典对打」。

**第七轮(2026-12-29,按第一次真人试玩的反馈):** 序章全部是经典对打,新打法一关只加一样——1-3 纯防守(之前自动上一段格挡教学)、2-2 攻防交替、2-3 限时强攻。攻击提示改成在要砸的那一侧出现、直线逼近、由小变大(⚙ → 「攻击提示」可切回旧的弧线);双手图标上移。教学里有人形示范;所有界面默认用大字、按站远了看来排(⚙ → 「文字大小」:最小 36 像素,战斗状态 48,大字 84;小字附注不显示);教学示范是火柴人;战斗里换段只出「格挡」/「出拳」两个大字,换段前一小节按拍给声音预告。姿势提醒(「幅度不够」)只在教学和训练里出现。技能改成一步发动:技能条蓄满后双拳上击 / 下击直接生效(⚙ → 「技能操作」可切回旧的连招)。

每章包含普通关 + BOSS + 一场「内心战」(敌人是你自己的影子),配有过场对话、无脸像素角色、各章专属的像素场景(内网柱廊 / 黄昏城 / 自由地棚屋 / 心象黎明 / 坍塌夜城 / 编外地下拱廊 / 雨夜监控)与专属原创 BGM。

**技能系统:**

- **主角手势技能**(随剧情解锁,可在自检界面装配):挽留(回血)/ 燔(伤害)/ 延音(锁血)。
- **伙伴自动模块**(按条件自动触发):余震 / 回写 / 保活 / 超频…

**训练模式:** 选内置曲目自由练习,也可**加载你自己的音乐**(mp3 / ogg / wav)——游戏会自动分析曲速与鼓点,把攻击谱面贴到你这首歌的重音上(⚙ → 音乐)。

**双人 · 节奏拔河(新):** 两个人站在同一个摄像头前(1P 左、2P 右),打同一首歌的同一张谱——谁打得准,中间的能量核就往谁那边拉;拉过自己那条线提前获胜。歌可以直接用**你自己的音乐**:放进游戏文件夹的 `LocalMusic/` 就会出现在选歌列表里(见下面「双人 · 节奏拔河」)。

### 像素画面(2026-10 重做)

- **美术方向:** 像素 + 复古 + 几何(纪念碑谷 / 动物井的气质)配赛博朋克夜色。全部由代码生成:平面着色的 3D 几何、等距积木建筑;整帧量化到 50 色调色板 + 有序抖动 + 泛光 + CRT 扫描线,世界层 320×180,整数 4× 放大。
- **角色 = 「浮游菱核」:** 没有腿脚,一块多边形身体 + 浮在上面的大头(A+ 比例:头比身子略小)+ 两颗浮空的光核手——主角的手和战斗里你的两只拳头一样是左青右品红。每个角色一种多边形当身份(主角 = 平顶小宝石、红线组长 = 倒梯形的刃、摆渡 = 六边形提灯、清道夫 = 方块……),都没有脸,头上只有一道缝(主角的是金色;说话时缝里是声波)。比例在 `pixel.js` 的 `HERO_FORM` 里一处可调。
- **对战 = 第一人称:** 敌人是悬浮的六棱碑(血量 = 身后光环的格数,掉血会缺面);BOSS 是红色加冠的版本;内心战的敌人是你自己的巨大影子。攻击记号沿光轨飞向你的手,接收环的缺口会提前亮出下一拳的方向,收缩的圆环提示踩点时刻。
- **「调色板即自我」:** 主角每确立一个技能音色(挽留 / 燔 / 延音 / 降噪),身上多一枚对应颜色的印记;四个齐了身体变成薰衣草色。
- **对面站的就是剧情里那个人:** 关卡的 `foe` 字段决定战斗里的对手——六棱碑进程(护目镜颜色和过场一致),或者过场里那个角色本人放大成的巨大几何剪影(掉血 = 身形被撕成错位的横条,打倒 = 碎成像素);内心战是你自己的暗色影子。
- **过场:** 每段对话的背景 = 当前章节的世界;对话框有像素头像和打字机效果。演出跟着剧情走:刚打完的对手开场就在(`cast`)、被打败的跪着 / 六棱碑歪斜冒火花(`down`);下线 = 被一条扫描线从上往下擦掉,逃走 = 跑出画面,远程消息 = 半透明全息(`exit` + `how` / `remote`)。字段见 `story.js` 文件头。
- **对话里的手势:** 双拳下击 = 下一句(从胸口往下压、从头顶砸下来都算,手腕快出画也认),双拳上击 = 上一句(会等半拍:举拳准备往下砸时不会误退),平拳交叉 = 自检。对话框右下两个小菱形 = 左右手各自有没有被认到。
- **设置:** ⚙ → 画面 → 画面风格(像素 / 经典)、扫描线开关;「省电」光效档会关掉泛光和水面波纹。字体为 [Fusion Pixel 12px](https://github.com/TakWolf/fusion-pixel-font)(OFL-1.1,已打包在 `assets/fonts/`,许可证见 `assets/fonts/OFL.txt`)。
- **两个 BOSS 新机制(⚙ → 检测 → BOSS 特殊攻击,可关):** 红线组长的「红线横扫」——充能 2 拍,半边场地亮起斜纹,把**整个身体往提示的安全侧偏**(闪身:肩膀中点偏离站位中心超过 0.45 个肩宽;站位中心会慢慢跟随你);摆渡的「验明正身」——扫描光扫过的那一小节里**一拳都别出**。失败只扣一点血(8 / 6),成功加分、红线闪过还算一次连击。关卡字段 `special:'beam'|'scan'`,键盘出拳模式下 ←/→ = 闪身。
- **横版穿梭:** 和对战 / 过场同一套画法——侧面的 3D 镜头沿着跑道平移(随你所在的轨道上下微跟、随节拍轻轻起伏),用本章的天空和地面,远近几层平面着色的几何景物(内网的远景门框、柱廊、光柱、全息屏和系统之眼 / 坍塌的断楼、窗灯、火光和烟)自然产生视差。**三条轨道 = 三层实体平台**(内网:悬浮的光桥;坍塌:断钢梁 + 街面),平台的接缝和灯点和障碍一起往后流。**红 = 危险**(红色哨兵 / 落石 / 封锁门,头上有红色「!」),**青色框 = 安全的缺口**。主角跑起来前倾、上下浮动、身后拖两条光带。主题:`collapse` 坍塌 / `intranet` 内网(身后金色清理扫描、出口门里是黄昏城)/ `memory` 记忆(旧的平面画法,目前没有关卡使用)。
- **BOSS 特殊攻击只在第一次用文字说明**,之后全靠画面:红线横扫 = 安全的一侧出现你的金色身影往那边一偏;验明正身 = 两只手被金色锁框框住、压着暂停符号。

### 判定与节奏系统(2026-07 重做)

- **判定时刻**:像素画面里 = 箭头记号落进你那只手的接收环(收缩的圆环合拢、记号变亮);经典画面里 = 球心进中央金圈。Perfect 窗 ±150ms、Good 窗 ±340ms(2026-10 放宽;⚙ 里可调)。攻击只落在四分音符的拍点上(大多两拍一击,重音偶尔连击;**隔一拍的连击一定左右手交替**),BGM 会按声卡的输出延迟提前排程,听到的拍子和画面对齐。
- **纯时间窗判定**(对称、可校准):窗内才有节奏分和连击;窗外任何还没砸到你的球都能**「拦截」清场**(+40 保底分,不涨也不断连击),所以漏一个不会挡住后面踩拍。**多挥的一拳(落空)不会断连击**,断连只来自漏球。
- **攻击点取自正在放的这首曲子的乐谱**:每首曲子随录音附一份谱面文件(`music/<名字>.mid`),里面写着每一拍有多重(鼓 + 旋律起音 + 和弦)、每一小节有多热闹;安静的段落疏、副歌密,整曲平均仍是关卡设定的密度。序章不出隔一拍的连击。「加载我的音乐」时改用现场测出来的鼓点。
- **主角技能 = 蓄力循环 + 手势触发**:每个技能槽按节拍充能(HUD 顶部两条蓄力条),充满即**就绪**(提前 2 拍预警 + 常驻提示),**双拳同时下击**(燔相反,上击;两拳相隔 0.7 秒内都算,顺手打中了球也照样算手势;位置判定下两只手一起在那个区里待 0.25 秒也算)打开技能窗 → 按亮起的轨道依次出拳完成连招即发动。就绪保持 20 秒;**过期作废,从零重充——错过就要重新等**;开窗即开始下一轮蓄力,打得再慢技能也不断供。
- **伙伴模块**按条件(连击 / 低血 / 完美数…)自动触发,青色提示。
- **逃脱模式**(第三章高潮):不打敌人——**双拳齐上 / 齐下**跳轨、**平拳交叉**砸碎正面墙;障碍贴着音乐重音生成,撑到曲末逃出。
- **音乐会跟着战局走**:敌人血量压到四成(BOSS 三成五)时,在下一条乐句线上抽掉低频、收静半拍,跳进这首曲子的高潮段;车轮战第几波就放第几段,没打完就在那一段里循环;打赢 = 在下一个拍点上接这首曲子自己的收尾,一直响进过场;打输 = 像断电一样慢下来停住;「降噪」生效 / BOSS 扫描时音乐变闷;技能音效的音高跟着当前曲子的调走、节奏踩在十六分格子上。穿梭和守闸的曲子正好和关卡一样长,到点那一下就是曲子的终止。
- **主菜单有标题曲,过场按场景有六种环境声**,选歌时光标停住会放试听。
- **循环点**:曲子从热段接续、不回放前奏,接缝在小节线上。

### 动作怎么判(两种判定方式 · 四条判定线)

设置 → 操作调节里可以选 **挥拳判定**(默认)或 **位置判定**(⚙ 面板里也有「判定方式」)。按 **`D`** 打开调试叠加,就能在右下角摄像头画面里看到四条线(都可调):

- **高线 ↑ / 低线 ↓**(金色横线,默认在下巴高度和腰线):高过上面 = 高拳,低过下面 = 低拳。
- **左手线 →**(蓝,在中线偏右)/ **右手线 ←**(红,在中线偏左):对应手横着越过它 = 平拳。
- **挥拳判定**:一拳的**终点越过线、而且是朝那个方向挥的**就算(起点不限:从腰间往上勾、从头顶往下砸都行);收拳(从线外回到胸前)不算也不提示;同一只手出拳-收拳-再出拳连着做也能一拳一拳认出来。判定时刻 = 手过线的那一刻。速度用几乎不滤波的位置算(滤波会把挥拳的速度峰值削掉一半多)。
- **位置判定**:手**进入**上 / 下 / 交叉区 = 一拳(不看速度);战斗里如果手早就摆在对的区,在那颗球的判定窗里待够三成时间也算接住。区边界带一点回差,手停在线附近抖不会连发。两颗光核会跟着你的手挪到所在的区。

### 双人 · 节奏拔河(2026-10 新增)

- **入口:** 主菜单 → 双人 · 节奏拔河。进来后识别模型切成同时认两个人(按画面左右分 1P / 2P),退出后自动切回一个人。
- **站位:** 1P 站左边、2P 站右边,中间隔一步,两人的上半身(含双手)都要入画——一般离摄像头 2.5–3 米。准备页有双人小窗(金色骨架 = 1P、青色 = 2P)和每人的状态;**各自双手平拳交叉 = 准备好**,两人都准备好就倒数 3 秒开打(也可以按空格 / 回车 / 点「开始」)。
- **玩法:** 两人打同一张谱(同样的箭头、同样的时刻),每人一对接收器在自己那半边。打中 = 把中间的能量核往自己这边拉一下:完美拉得比「好」多,连击越长拉得越狠(最多 ×1.5);漏球只断连击,不会倒拉。拉过自己那条线 = 提前获胜;否则一局结束时看能量核在谁那边(正中间 = 平局)。挥拳判定 / 位置判定都能用(选歌页右边切换)。
- **曲库:** 游戏文件夹里的 `LocalMusic/`(往下找两层子文件夹;mp3 / wav / ogg / m4a / flac 都行)。要用本地服务器打开游戏(`start.bat` / `py server.py` 会列出这个文件夹);直接双击 `index.html` 时请点「选择本地音乐文件…」挑文件。选中后现场解码、测曲速、找鼓点,按这首歌的重音排谱(同一首歌谱面固定);内置的 25 首战斗曲也在列表里(光标停住会试听)。**`LocalMusic/` 已写进 `.gitignore`,你的音乐不会被提交。**
- **一局时长:** 60 秒 / 90 秒(默认)/ 整首(最长 4 分钟),歌比一局长时最后两秒淡出;谱面只排这一局的时长。密度跟曲速走(快歌不连拍,平均 0.65–0.9 秒一颗)。
- **操作:** 选歌页 ↑↓ / 回车 / 点击 / 滚轮,或任意一人双拳上击 / 下击选歌、平拳交叉开始;对局中 Esc / 空格 = 菜单(继续 / 重新开始这一局 / 换一首 / 主菜单);结算页双拳上击 = 再来一局,双拳下击 = 换一首(回车 / Esc 也行)。键盘出拳(调试)打开时:1P = `Q/A/Z`(左手 上/平/下)+ `W/S/X`(右手),2P = `O/L/.`(左手)+ `P/;//`(右手)。
- **性能:** 同时认两个人比一个人吃性能;准备页会显示识别耗时,偏慢时到 ⚙ 把识别模型换成「轻量」。

### 调准手感(右上角 ⚙)

- **灵敏度(阈值)**:看中央的实时强度柱,静止时到哪就把阈值设在其上一点。触发不了 → 调低;乱触发 → 调高。
- **平滑(防抖)**:自适应滤波,静止时狠狠平滑、出拳时几乎不平滑;嫌抖调小,嫌钝调大。
- **出拳信号**:挥动速度(xy,默认,平拳/钩拳最准)/ 向前深度(z,较抖,留作对比)/ 自动。
- **节拍校准**:推荐用 ⚙ 里的 **🥁 节拍校准向导**——跟节拍器打 10 拳,自动测中位延迟写入校准。总判「晚了」→ 校准调小;「早了」→ 调大。
- **球速倍率 / 判定窗**:想要休闲手感,就把判定窗放宽、球速放慢。

**快捷键:** `Esc` 随时呼出菜单(继续 / 跳过这段剧情或教学 / 返回主菜单)· `D` 调试叠加 · `Space` 暂停 · `R` 重开 · 切走标签页自动暂停。
**开发者:** ⚙ → 开发 → 「键盘出拳」= 用 `Q/A/Z`(左上/中/下)`P/L/M`(右上/中/下)模拟出拳测剧情和战斗,默认关闭,正式玩法永远是体感。

### 提高识别准确度(环境最关键)

1. **打好光**:脸 / 身体正面要亮,别背光(身后别有窗户或强光)——这条比调任何参数都管用。
2. **站够远**:上半身 + 两条挥动的手臂都在画面里。
3. **背景干净**、衣服和背景有对比;别穿太宽松的袖子(手腕要看得见)。
4. **摄像头大致与肩同高、放平**。
5. 关掉后台占资源的程序,**帧率越稳越准**(右下角有 FPS / 检测耗时)。姿态模型可在 ⚙ 切 full / lite。

### 技术栈

纯 **JavaScript + HTML Canvas 2D + Web Audio + MediaPipe Pose**(tasks-vision,CDN 加载),无构建步骤,静态托管在 **GitHub Pages**。像素画面在 `pixel.js`(只负责画,不碰判定;游戏状态每帧以只读 view 传入)。音乐是 2026-12 为这个游戏重新写的原创编曲,`music/` 里每首一份成品录音(ogg)加一份谱面(mid),由 `music.js` 播放;录音载入失败时用谱面实时合成兜底。后续计划用 **Electron** 打包成 Win / Mac 桌面试玩包。

### 路线图 / 已知边界

- 第五章(终局)剧情**编写中**。
- 谱面由歌曲鼓点**自动生成**(非逐音手工谱),但同一首歌的谱面**固定**(按曲子播种),可以背、可以练。
- Electron 桌面打包等手感和内容稳定后再做。
- 向前直拳用的 z 深度信号较抖,默认用挥动速度更可靠。

---

## English

### What it is

MusicFight is a **motion-controlled rhythm game**: your webcam (MediaPipe Pose) tracks your upper body. The view is **first-person** — the two light cores at the bottom are your hands, and each enemy attack is a token carrying an arrow that flies along a rail from its fist to one of your hands. **The arrow is the swing** — on the beat.

- **Cyan = left hand, magenta = right hand**; ↑ up / → ← flat (left hand swings right, right hand swings left) / ↓ down = the high / mid / low lanes (wrist height vs. shoulder / hip).
- Some story beats are **side-scrolling runs**: both fists up / down to change lanes, cross-fists to smash a wall (end of the prologue "Out of the Intranet", Ch.3 "Collapse Run").
- Judgment is **reaction-based** (orb approaches → you punch), not strict note-timing — deliberately, to tolerate the camera's input latency.
- Wrapped in an **RPG**: HP bars, hero skills, companion modules, a story campaign that unlocks chapter by chapter.
- Story theme: **"In a system that wants to delete you, insist on who you are and who you love."** Enemies move from the outside (your hunters) inward — to yourself.
- Fully **bilingual (中文 / English)**.

### How to play

**A (easiest):** open the live link → click Start → allow the camera. First load pulls the MediaPipe model over the network (a few seconds).

**B (local):** open `index.html` in Chrome; if `file://` blocks the camera/MIDI, run a local server in this folder and visit `http://localhost:8000`:

```bash
py server.py            # bundled, no-cache — a refresh shows your edits (recommended)
# or
python -m http.server 8000
# or
npx serve .
```

**Needs:** a webcam + desktop Chrome / Edge + internet (first-load model).

**Tip:** get your upper body in frame and stand back far enough to see both arms; **horizontal "flat" punches** (left hand swings right, right hand swings left) read most reliably.

### What's in it now

**Main menu:** New Game · Load · Training · **2 Players · Rhythm Tug-of-War** · Debug Settings.

**Story campaign** (unlocks level by level, autosaves):

| Chapter | Levels |
|---|---|
| **Prologue** — They are hunting you | Awakening (tutorial) → Hacker Proxy (attack / defence) → The Gateway (assault against a timer) → Intranet Pursuit → **Out of the Intranet (side-scrolling run to the exit)** |
| **Ch.1 · Escape** — Redline is hunting you | Redline Scout → The Wall (assault against a timer) → Swarmed (defence, last 60 s) → Boss: Redline Lead (attack / defence + **red-line sweep · lean to dodge**) → inner battle "Loss" |
| **Ch.2 · Exile** — The freeland | The Freeland (mostly defence) → Sim Wall (mostly attack) → Bounty Portal (assault against a timer) → Boss: Ferry (attack / defence + **identity scan · freeze**) → inner battle "Blood Debt" (mostly defence) |
| **Ch.3 · Rearguard** — Collapse | Hunter Cluster (wave fight) → Asset Recovery → The Sweeper (first human foe; attack / defence) → inner battle "Silenced" (mostly attack) → **Collapse Run (escape mode)** |
| **Ch.4 · Off-books** — One quota, two shifts | Field Job (keep a link up; mostly defence) → Calibration (sandbox; the chart switches signature at low HP) → **East Gate (defence, hold for 90 s)** → inner battle "The Audience" → Boss: Foreman (attack / defence + **voices voted in**) |
| **Chapter 5 · Finale** | Coming soon (in writing) |

**Battle modes (set by the story, round 6, 2026-12):** besides the classic exchange (punch toward an attack the moment it lands) there are three more — **attack / defence** (when the enemy attacks, brace your hand toward the lit side of the ring, no punching; when a breach opens, punch — misses in that phase cost nothing), **assault** (the target does not hit back, but a timer runs: the gateway's alarm, the wall's lockdown, Bleach sending your coordinates out) and **defence** (blocks do no damage; last until the timer ends: Swarmed, East Gate). The level list shows each level's mode; ⚙ → "Battle modes" switches everything back to classic.

**Round 7 (2026-12-29, after the first human playtest):** the prologue is classic fights only, and each later level adds at most one new thing — 1-3 pure defence (preceded by a short block tutorial), 2-2 attack / defence, 2-3 timed assault. Attack cues now appear on the side they will hit and grow as they close in (⚙ → "Attack cues" switches back to the old arcs); the hand markers sit higher. The tutorial has a demonstration figure; every screen uses large text by default, laid out to be read from across the room (⚙ → "Text size": 36 px minimum, 48 px for battle status, 84 px for banners; small footnotes are not drawn); the tutorial demo is a stick figure; a phase change shows only BLOCK / PUNCH, with a one-bar audio count-in before it. Form reminders ("too short") appear only in the tutorial and in training. Skills fire in one step: when the bar is full, both fists up / down triggers the skill directly (⚙ → "Skills" switches back to the old gesture + combo).

Every chapter has normal levels + a boss + an "inner battle" (against your own shadow), with cutscene dialogue, faceless pixel characters, a pixel world per chapter (intranet colonnade / dusk city / freeland stilt-town / mind-dawn / collapsing night city / off-books arcade / rainy CCTV) and original per-track BGM.

**Skills:**

- **Hero gesture skills** (unlocked through the story, equipped in the self-check screen): Tether (heal) / Pyre (damage) / Sustain (HP-lock).
- **Companion auto-modules** (fire automatically on conditions): Aftershock / Writeback / Keepalive / Overclock…

**Training mode:** free-play the built-in tracks, or **load your own music** (mp3 / ogg / wav) — the game beat-analyses it (tempo + drum onsets) and lays the attack chart on your track's accents (⚙ → Music).

**2-player Rhythm Tug-of-War (new):** two players in front of one camera (1P left, 2P right) play the same chart of the same song — whoever hits cleaner pulls the core in the middle their way; drag it past your line to win early. Use **your own music**: anything in the game folder's `LocalMusic/` shows up in the song list (see "Rhythm Tug-of-War" below).

### Pixel art (reworked 2026-10)

- **Direction:** pixel + retro + geometric (Monument Valley / Animal Well) under a cyberpunk night palette. Everything is code-generated: flat-shaded 3D geometry, iso-block architecture; each frame is quantized to a 50-colour palette with ordered dithering, bloom and CRT scanlines (320×180 world, integer 4× upscale).
- **Characters are "floating cores":** no legs — a polygon body, a big floating head ("A+": head a bit smaller than the body) and two floating light-core hands; the hero's hands are cyan/magenta exactly like your fists in battle. Each character's polygon is its identity (hero = flat-topped gem, Redline Lead = inverted blade, Ferry = hexagon with a lantern, Sweeper = block…). Faceless — just a slit (gold for the hero) that shows a waveform when they speak. Proportions live in `HERO_FORM` in `pixel.js`.
- **Battles are first-person:** the enemy is a floating hex obelisk (HP = the lit segments of its halo; faces go missing as it weakens); bosses are the red, crowned version; inner battles pit you against your own giant shadow. Tokens fly along rails to your hands; the receptor notch lights the next swing early and a shrinking ring marks the beat.
- **"The palette is the self":** each skill timbre you establish (Tether / Pyre / Sustain / Denoise) adds a mark of that colour to the hero's body; with all four it turns lavender.
- **You fight the person from the story:** a level's `foe` sets who stands across from you — a hex-obelisk process (visor colour matching its cutscene) or that character as a giant geometric silhouette (losing HP tears it into offset scanlines; defeat shatters it into pixels); inner battles show your own dark shadow.
- **Cutscenes** play in each chapter's world with pixel portraits and a typewriter. Staging follows the script: the opponent you just fought is already there (`cast`), defeated foes kneel / obelisks tilt and spark (`down`); logging off = wiped top-to-bottom by a scanline, fleeing = running off, remote messages = translucent holograms (`exit` + `how` / `remote`). Fields are documented at the top of `story.js`.
- **Dialogue gestures:** both fists DOWN = next line (pushing down from the chest or hammering from overhead both count, even if your wrists leave the frame), both UP = previous line (waits half a beat so a wind-up for a hammer doesn't step back), cross-fists = self-check. The two little diamonds at the bottom right of the dialogue box show whether each hand was recognised.
- **Settings:** ⚙ → Display → Art (pixel / classic) and CRT on/off; the "Low" glow tier also drops bloom and water ripples. Font: [Fusion Pixel 12px](https://github.com/TakWolf/fusion-pixel-font) (OFL-1.1, bundled in `assets/fonts/`, license in `assets/fonts/OFL.txt`).
- **Two new boss mechanics (⚙ → Detection → Boss specials, can be turned off):** Redline Lead's red-line sweep — it charges for 2 beats while half the arena lights up; **lean your whole body to the cued safe side** (your shoulder midpoint moves > 0.45 shoulder-widths from your standing centre, which slowly follows you). Ferry's identity scan — **no punches** during the bar the scan passes. Failing costs a little HP (8 / 6); success scores, and a dodged sweep counts toward the combo. Level field `special:'beam'|'scan'`; in keyboard-punch mode ←/→ = lean.
- **Runs** use the same look as battles and cutscenes: a side-on 3D camera tracking along the course (following your lane a little and bobbing with the beat), the chapter's own sky and floor, layers of flat-shaded geometry at different depths for natural parallax (far gates, colonnade, light shafts, holo panels and the system eye / collapsing towers, window lights, fires and smoke). **The three lanes are solid platforms** (floating light bridges / broken girders and the street) whose joints and lights scroll with the obstacles. **Red = danger** (red sentries, falling blocks, lockdown doors, each with a red "!"), **a teal frame = the safe gap**. The hero leans into the run, floats and trails two light ribbons. Themes: `collapse` / `intranet` (a gold purge scan behind you, the dusk city through the exit gate) / `memory` (the old flat style, unused for now).
- **Boss specials explain themselves in text only the first time**; after that it's all visual — the red-line sweep shows your golden silhouette leaning to the safe side, the identity scan locks both hands in gold brackets with a pause mark.

### Judgment & rhythm (reworked 2026-07)

- **The judgment moment**: in pixel art, when the arrow token lands in your hand's receptor (the shrinking ring closes, the token lights up); in the classic view, when the orb's centre enters the central gold ring. Perfect ±150 ms, Good ±340 ms (widened 2026-10; adjustable in ⚙). Attacks land only on quarter-note beats (mostly every two beats, the loudest accents sometimes doubled), and the BGM is scheduled ahead by the audio output latency so the beat you hear matches the visuals.
- **Pure time-window judgment** (symmetric, calibratable): only in-window hits score rhythm points and combo; any orb outside the window that hasn't hit you yet can be **cleared / intercepted** (+40, no combo change) — so a missed orb never blocks the next on-beat hit.
- **Attack timing comes from the score of the song that is playing**: every recording ships with a chart file (`music/<name>.mid`) that says how hard each beat hits (drums + melody onsets + chords) and how busy each bar is; quiet passages are sparse, choruses dense, and the average stays at the level's setting. The prologue never asks for one-beat doubles. "Load my music" uses onsets measured on the spot instead.
- **Hero skills are gesture-triggered**: when a skill is READY (2-beat warning), punch **both fists down** (Pyre: up; the two punches may be up to 0.7 s apart and still count even if one hits a ball; in Position mode, hold both hands in that zone for 0.25 s) to open its window, then punch the lit lanes in order to fire. Ready lasts 20 s.
- **Companion modules** fire on conditions (combo / low HP / perfect count…).
- **Escape mode** (Ch.3 climax): no enemy — **both fists up / down** to jump lanes, **cross fists** to smash walls; obstacles spawn on the music's accents, survive to the end.
- **The music follows the fight**: when the enemy is down to 40 % (35 % for bosses) the bass drains out, half a beat goes silent and the song lands in its climax on the next phrase line; in the wave fight each wave has its own section, looped until you clear it; win and the song's own ending comes in on the next beat and rings on into the cutscene; lose and it winds down like a power cut; Denoise and the boss scan muffle it; skill sounds take their pitches from the current key and their rhythm from its sixteenth grid. The run and hold-the-gate songs are exactly as long as their levels, so the last moment is the song's final cadence.
- **Title theme in the menu, six ambient beds for the cutscenes**, and a preview when the cursor rests on a song.
- **Loop points**: songs resume from the hot section (not the intro), with the seam on a bar line.

### How a punch is judged (two modes, four lines)

Settings → Controls (or ⚙ → Judge) switches between **Swing** (default) and **Position**. Press **`D`** for the debug overlay to see the four adjustable lines on the camera feed: the high / low lines (gold, by default at chin height and the waist) decide up vs. down; the blue (left-hand) and red (right-hand) lines decide the cross punch.
- **Swing:** a swing whose **end is past a line, moving that way**, counts — it can start anywhere (uppercut from the waist, hammer from overhead); returning to the guard is ignored; out-back-out with the same hand is recognised punch by punch; the hit time is the moment the wrist crosses the line.
- **Position:** moving a hand **into** the high / low / cross zone is a punch (no speed needed); in battle, a hand already held in the right zone for 30 % of an orb's window also catches it. Zone borders have a little hysteresis, and the two hand cores move to the zone your hands are in.

### 2-player Rhythm Tug-of-War (new, 2026-10)

- **Where:** main menu → 2 Players · Rhythm Tug-of-War. The pose model switches to tracking two people (1P / 2P by left / right in the picture) and back to one when you leave.
- **Standing:** 1P on the left, 2P on the right, a step apart, both upper bodies (hands included) in frame — usually 2.5–3 m from the camera. The ready screen shows a two-person camera inset (gold skeleton = 1P, teal = 2P) and each player's status; **each player crosses both fists = ready**, and a 3-second countdown starts when both are (or press Space / Enter / click Start).
- **Play:** both players get the same chart (same arrows, same moments), each with a pair of receptors on their half. Every hit tugs the core toward you: Perfect pulls more than Good, long combos pull harder (up to ×1.5); a miss only breaks your combo. Drag the core past your own line = instant win; otherwise whoever holds it when the round ends (dead centre = draw). Swing and Position judgment both work (toggle on the song screen).
- **Library:** the game folder's `LocalMusic/` (two sub-folder levels; mp3 / wav / ogg / m4a / flac …). Open the game through a local server (`start.bat` / `py server.py` list the folder); when opening `index.html` directly, use "Pick music files…". A picked track is decoded, tempo-tracked and charted on its own accents (fixed per song); the five built-in battle tracks are in the list too. **`LocalMusic/` is in `.gitignore` — your music never gets committed.**
- **Round length:** 60 s / 90 s (default) / Full (max 4 min); a longer song fades out over the last two seconds and the chart only covers the round. Density follows the tempo (no one-beat doubles on fast songs; one note every 0.65–0.9 s on average).
- **Controls:** song list ↑↓ / Enter / click / wheel, or either player: both fists up / down to choose, cross to start; in a round Esc / Space = menu (resume / restart this round / another song / main menu); on the result screen both fists UP = rematch, DOWN = another song (or Enter / Esc). With keyboard punches (debug) on: 1P = `Q/A/Z` (left high/mid/low) + `W/S/X` (right), 2P = `O/L/.` (left) + `P/;//` (right).
- **Performance:** tracking two people costs more than one; the ready screen shows the pose time — if it's slow, switch the pose model to Lite in ⚙.

### Tuning (⚙ top-right)

- **Sensitivity / threshold** — set it just above where the live strength bars sit at rest. Won't trigger → lower it; false triggers → raise it.
- **Smoothing** — adaptive; smaller = snappier, larger = steadier.
- **Punch signal** — swing speed (xy, default, best for flat/hook punches) / forward depth (z, jittery, for comparison) / auto.
- **Beat calibration** — use the **🥁 calibration wizard**: punch 10 times with the metronome and it writes the median offset. Judged "late" too often → lower it; "early" → raise it.
- **Ball-speed multiplier / judgment window** — widen the window and slow the balls for a casual feel.

**Keys:** `Esc` menu anytime (resume / skip the scene or tutorial / main menu) · `D` debug · `Space` pause · `R` restart · switching tabs auto-pauses.
**Developers:** ⚙ → Dev → "Keyboard punches" lets you simulate punches with `Q/A/Z` (left high/mid/low) and `P/L/M` (right) to test story and battles without standing up. Off by default — the real game is camera-only.

### Accuracy tips (environment matters most)

Light your face / front well and **don't backlight**; stand far enough that both arms are in frame; keep the background clean with contrast against your clothes (wrists visible); place the camera level, roughly shoulder height; close background apps for a **stable frame rate**. The pose model is switchable full / lite in ⚙.

### Tech

Plain **JavaScript + HTML Canvas 2D + Web Audio + MediaPipe Pose** (tasks-vision via CDN), no build step, hosted statically on **GitHub Pages**. The pixel layer lives in `pixel.js` (drawing only — it never touches judgment; game state is passed in as a read-only view each frame). The music was newly written for the game in 2026-12: `music/` holds a finished recording (ogg) and a chart (mid) per song, played by `music.js`; if a recording fails to load, the chart is synthesised live as a fallback. **Electron** desktop packaging (Win / Mac) is the later path.

### Roadmap / known limits

Chapter 5 (the finale) is **in writing**. Beatmaps are **auto-derived from each song's drums** (not hand-charted note by note), but a song's chart is now **fixed** (seeded per track) so it can be learned and practised. Electron packaging comes after content and feel settle. The forward-punch z-depth signal is jittery; swing speed is the reliable default.

---

## 开发与测试 / Dev & tests

- `node tools_check.mjs` — 数据一致性检查:关卡 ↔ 过场 ↔ 技能 id ↔ BGM 文件、双语缺漏、孤儿场景。改完 `story.js` / `chapters.js` 先跑这个。
  Data consistency check (levels ↔ scenes ↔ skill ids ↔ BGM files, missing translations, orphan scenes). Run it after editing `story.js` / `chapters.js`.
- `test/` — 无头浏览器自动化(需要 `npm i playwright`,浏览器沙盒里会用假摄像头):`node test/smoke.mjs` 启动到主菜单并收集控制台错误;`node test/playthrough.mjs` 让机器人**完美通关全部关卡**(含车轮战、爆破、逃脱、守闸、表决),输出每关统计;`node test/ownmusic.mjs` 用合成的鼓点 WAV 验证「自己的音乐」的曲速/鼓点分析。详见 `test/README.md`。
  Headless browser automation (`npm i playwright`; runs with a fake camera): `test/smoke.mjs` boots to the menu and collects console errors; `test/playthrough.mjs` has a bot **clear every level perfectly** (waves, detonation, escape, hold-the-gate, vote) and prints per-level stats; `test/ownmusic.mjs` checks the own-music tempo/onset analysis on a synthetic drum loop. See `test/README.md`.

### 2026-12 第六轮:剧情改到第四章 / 战斗模式 / 更重的配器 · Round 6: script through ch.4, battle modes, a heavier orchestration

- **台词按剧情文档更新**(序章到第四章;第五章还在写,没有进游戏):106 句改写或新增、23 句删去,英文跟着重写;「摆渡」的人称改成 ta / they;异常数据分成 A / B / C 三个说话人。
  **Dialogue follows the edited script** (prologue to chapter 4; chapter 5 is still being written and is not in the game): 106 lines rewritten or added, 23 removed, English redone to match; Ferry is "they"; the anomalous-data voices are three speakers.
- **提示统一成一个格式**:系统行一律 `[ 段 · 段 · 标签：值 ]`,操作提示一律「动作 = 效果」,中文全角标点,中英文和数字之间留一个空格;开局提示、界面文字照此改过。
  **One format for notices and hints:** system lines are `[ part · part · label: value ]`, mechanic hints are "action = effect"; Chinese punctuation is full-width throughout.
- **战斗模式按剧情定**(`chapters.js` 的 `alt` / `altHP` / `limit` / `hold` 字段,写法见文件头的注释):攻防交替可以两段不等长、可以从进攻开始;强攻战有时限;防守战撑到倒计时结束。⚙ 里可以整体关掉。
  **Battle modes per level** (`alt` / `altHP` / `limit` / `hold` in `chapters.js`, documented at the top of the file): attack / defence with uneven phases or attack first, assault fights against a time limit, timed defence fights. One setting turns them all off.
- **关卡和曲目改名**:0-1 黑客代理、0-2 网关、0-3 内网追兵;曲目「ROOT 权限」「追兵」「九十秒」。
  **Renamed levels and tracks:** 0-1 Hacker Proxy, 0-2 The Gateway, 0-3 Intranet Pursuit; tracks "Root Access", "Pursuit", "Ninety Seconds".
- **25 首战斗曲重新配器**(旋律、和声、速度、小节数不变,所以循环点、高潮小节、BOSS 特殊攻击的位置都没动):硬底鼓和大军鼓叠在原来的鼓点上,太鼓重音和滚奏,闷音吉他和强力和弦,弦乐顿弓固定音型,圆号和合唱的五度,高潮段圆号叠主题,失真贝斯;手风琴、卡林巴、木琴、拍弦贝斯、大号这些轻的音色换成合成器、管风琴和失真贝斯;「校准」的前半从 C 大调改成 A 小调。做法在 `scripts/soundtrack/eng/war.py`,每首的设置在 `songs/_war.py`。
  **All 25 battle tracks re-orchestrated** (melody, harmony, tempo and bar counts unchanged, so loop points, climax bars and boss specials stay where they were): a hard kick and big snare on the existing drum hits, taiko accents and rolls, palm-muted guitars and power chords, a string ostinato, horns and choir in fifths, horns on the theme in the climax, driven bass; the light timbres (accordion, kalimba, xylophone, pizzicato bass, tuba) became synths, organ and driven bass; the first half of "Calibration" moved from C major to A minor. See `scripts/soundtrack/eng/war.py` and `songs/_war.py`.
- 测试:`test/modes_test.mjs`(强攻赢 / 超时、限时防守、攻防交替、关掉模式)、`test/mode_stats.mjs`(每关两种段各有多少击、按命中率估的战斗时长)。
  Tests: `test/modes_test.mjs` and `test/mode_stats.mjs`.

### 2026-12 第五轮:原声重写 · Round 5: a new soundtrack

- **全部音乐重写**:25 首战斗曲 + 标题曲 + 6 段过场环境声,都是按每一关的剧情新写的纯音乐编曲(旧的 MIDI 一首都没沿用)。人物和主题各有动机,在不同的曲子里变形出现:主角的「未完成的问句」(标题曲 / 噪声之中 / 内核 / 四十五秒 / 坍塌 / 规矩……)、公司的机器音型(内核 / 三波)、D-302 的那支工歌(三百周期 / 东闸 / 观众席 / 过场的雨)、红线、摆渡、领班的「规矩」低音。`c2_boss` 是三拍子;`c4_boss` 是一首四小节低音反复到底的帕萨卡利亚,每通过一次表决就多一组乐器;`p4` 45 秒、`c4_3` 90 秒、`c3_escape` 68.6 秒,和关卡一样长。
  **All music rewritten:** 25 battle tracks, a title theme and 6 ambient beds, instrumental pieces written for each level's story (none of the old MIDI is reused). Characters and ideas have motifs that return transformed across tracks. `c2_boss` is in 3/4; `c4_boss` is a passacaglia over a four-bar bass that gains a group of players with every vote; `p4`, `c4_3` and `c3_escape` are exactly as long as their levels.
- **从实时合成改成成品录音**(`music.js` + `music/`):录音走一条干净的母线,不再和音效一起过削波;循环点在录音里做好了交叉淡化;赢 / 输 / 爆破 / 分段切换都踩在拍点上;血线触发的「跳进高潮」和车轮战换段由 `directMusic` / `jumpSong` 管,音乐和谱面在同一条小节线上一起跳(`TRACKS` 里的 `climax` / `waves` 是小节号)。浏览器每帧少排几百个振荡器,低配机器更顺。
  **Finished recordings instead of a live synth** (`music.js` + `music/`): a clean music bus separate from the clipped effects bus, loop seams cross-faded in the file, and wins, losses, detonations and part switches quantised to the beat. `directMusic` / `jumpSong` handle the jump into the climax and the wave sections, moving music and chart together on a bar line (`climax` / `waves` in `TRACKS` are bar numbers).
- **谱面跟着编曲起伏**(`pickByEnergy`):每小节先按段落的能量分配击数,再挑最重的拍子;BOSS 的红线横扫 / 扫描落在乐句的接口上(`chapters.js` 的 `specialBars`)。平均密度和第四轮一致。
  **Charts follow the arrangement** (`pickByEnergy`): hits per bar come from the energy of the passage, then the heaviest beats are picked; boss specials land where phrases meet (`specialBars`). Average density matches round 4.
- **设置里音乐 / 音效可以分开调**;训练和拔河的选歌列表换成全部曲目,带试听;开场在血条下面报曲名。**修复:双人拔河选内置曲时没有声音**(第四轮留下的 bug)。
  **Separate music / SFX volume**, the full track list with previews in Training and Tug-of-War, and the song title under the HP bar. **Fixed:** built-in tracks were silent in Tug-of-War (a round-4 bug).
- 测试:`test/music_test.mjs`(载入 / 对拍 / 循环 / 收尾 / 分段 / 铺底 / 拔河)、`test/chart_stats.mjs`(每关谱面的密度和连击统计)。
  Tests: `test/music_test.mjs` and `test/chart_stats.mjs`.

#### 音乐素材与许可 · Sample credits

编曲、合成器音色和混音都是为本游戏新做的;真实乐器来自下面这些免费采样库。The arrangements, synth sounds and mixes were made for this game; the acoustic instruments come from these free libraries:

| 素材 Library | 作者 Author | 许可 Licence |
|---|---|---|
| Sonatina Symphonic Orchestra | Mattias Westlund / Peter Eastman | CC Sampling Plus 1.0(可以用在新作品里,包括商业作品,但**不能用于广告** / fine in new works, **not in advertising**) |
| Salamander Grand Piano | Alexander Holm | CC BY 3.0 |
| VocalSet(人声 / voices) | Julia Wilkins, Prem Seetharaman, Alison Wahl, Bryan Pardo | CC BY 4.0(zenodo.org/record/1442513) |
| VSCO 2 Community Edition · Versilian Community Sample Library · Virtuosity Drums | Versilian Studios | CC0 |
| Big Rusty Drums · Frankensnare · Meatbass · Black And Blue Basses · Big Little Bass · Shinyguitar | Karoryfer(D. Smolken) | CC0 |
| Surge XT 出厂音色(部分主音)/ some leads | Surge Synth Team | GPL-3.0 的合成器,做出来的音乐不受限制 / output is unrestricted |

### 2026-10 第四轮:判定放松 + 位置判定 / Esc 菜单 / 穿梭精修 · Round 4: looser judgment + position mode, Esc menu, polished runs

- **挥拳判定放松**(`classifyPts` / `processHand` / `finishSwing`):不再要求起点在中带(以前从腰间上勾、从头顶下砸都会提示「起点不在高低之间」),改成「终点过线 + 朝那个方向在动」;速度改用几乎不滤波的位置算;出拳-收拳-再出拳连着做也能逐拳识别;判定时刻 = 手过线的那一刻;判定线默认放宽(高线 -0.32 → -0.2、低线 0.64 → 0.56、手线 0.15 → 0.08、灵敏度 4.0 → 3.2;存档里还是旧默认值的自动升级,手动调过的不动)。落空不再断连击;隔一拍的连击必定左右手交替;技能手势两拳相隔 0.7 秒内都算、顺手打中球也算,就绪保持 20 秒,连招时间 ×1.25。
  **Swing judgment loosened:** no start-band rule (uppercuts from the waist and overhead hammers count), end-past-a-line + moving-that-way instead; raw-position speed; back-to-back punches separate cleanly; the hit time is the line crossing; wider default lines (old saved defaults auto-upgrade). Whiffs no longer break the combo; one-beat doubles always alternate hands; skill gesture within 0.7 s even if a ball is hit, ready for 20 s, combo window ×1.25.
- **新的「位置判定」**(设置 → 操作调节,或 ⚙ → 判定方式):手进入上 / 下 / 交叉区 = 一拳;手早就摆好、在判定窗里待够三成也算命中;两只手一起在开启方向的区里待 0.25 秒 = 开技能。光核跟着手挪到所在的区。
  **New Position mode:** moving a hand into the high / low / cross zone is a punch; a hand already held in the right zone for 30 % of the window also counts; both hands held in the trigger zone for 0.25 s open a skill.
- **Esc 随时呼出菜单**:战斗 / 穿梭 / 对话 / 教学 / 倒数 / 结算都能用,继续 / 跳过这段剧情(看过的)或教学 / 返回主菜单。
  **Esc anywhere** opens a menu: resume / skip this scene (if seen) or the tutorial / main menu.
- **穿梭精修**:三条轨道变成三层实体平台,整个世界一起往后流;红 = 危险(巡检哨兵改成红色,头上有红色「!」),青色框 = 安全的缺口;远景门框 / 光柱 / 全息屏 / 楼顶的烟;镜头随轨道微跟;主角更大、更前倾、上下浮动、身后两条光带。主角眼缝缩短。顺手修了每场战斗开场一瞬间误显示「延音 · 血线锁定」/ 穿梭开场主角闪烁的问题。
  **Runs polished:** solid platform lanes moving with the world; red = danger (the sentry drone is red now, with a "!"), teal frame = the safe gap; richer layers; camera follows the lane; bigger, leaning, floating hero with light ribbons. Shorter eye slit. Fixed a stray "Sustain / HP locked" flash at battle start.
- **双人 · 节奏拔河(新模式)**:同一个摄像头认两个人(MediaPipe `numPoses: 2`,按画面左右分 1P / 2P,每人一套和单人完全相同的检测),同一首歌、同一张谱比准度,能量核被拉过线提前获胜。曲库 = 游戏文件夹的 `LocalMusic/`(读本地服务器的目录页;子文件夹、中文名、`[MP3]` 这类方括号都没问题)+ 手动选文件 + 内置曲,自己的歌现场解码测节拍。像素画面专属场景:两人拉一根光绳,能量核在中间被拽来拽去。
  **2-player Rhythm Tug-of-War (new mode):** one camera tracks two people (`numPoses: 2`, 1P / 2P by position, each with the same detector as single-player); same song, same chart, the cleaner player drags the core past their line. Library = `LocalMusic/` (read from the local server's directory listing; sub-folders, CJK names and brackets are fine) + picked files + built-in tracks; your own songs are decoded and beat-tracked on the spot.
- **检测器修复(单人也受益)**:一记很快的拳在减速段会被重新触发、劈成两半,两半都没过线 → 漏判;平拳紧跟在同一只手的上 / 下拳后面时最明显(旧版这种情况漏 70–95 %)。现在复位线不超过触发线、手还在往外走时也不另起一拳。
  **Detector fix (single-player too):** a fast swing could re-trigger while decelerating and get split into two halves that both missed the line — worst for a cross punch right after a high / low with the same hand (missed 70–95 % before). The re-arm level is now capped below the trigger, and a re-trigger while the hand is still moving outward continues the same swing.
- 测试:`test/judge_test.mjs`(合成手腕轨迹 + 抖动走真实检测器:挥拳 21 项 + 位置判定 5 项,含上面这个劈拳 bug 的 16 种时序)、`test/pose_bot.mjs <关卡> <motion|position|hold>`(用合成的手腕动作打完一整关,含开技能)、`test/duel_test.mjs [--real] [--shots]`(拔河全流程:按 python 目录页格式列 `LocalMusic/`、两个合成玩家走真实检测器、准备 / 倒数 / 两种判定 / 暂停 / 再来一局 / 退出恢复;`--real` 再解码一首你自己的 mp3 测节拍,什么都不复制)。
  Tests: `test/judge_test.mjs` (synthetic wrist tracks through the real detector, now incl. 16 timings of the split-swing bug), `test/pose_bot.mjs` (plays a whole level through synthetic wrist motion, skills included) and `test/duel_test.mjs` (the tug-of-war end to end with two synthetic players; `--real` also beat-tracks one of your own mp3s without copying anything).

### 2026-10 第三轮:踩拍 / 放宽判定 / 穿梭重画 · Round 3: on-beat charts, wider windows, runs redrawn

- **攻击踩在拍上**(`buildAttackChart`):鼓点并到最近的四分音符拍点(落在两拍正中间的反拍丢掉),按小节位置加权(第 1 拍 > 第 3 拍 > 2、4 拍),大多两拍一击、最响的重音偶尔连击;穿梭的障碍也只落在正拍。**BGM 按声卡输出延迟提前排程**(`audioLeadMs`,蓝牙耳机差得最多)。**判定放宽**:Good ±280 → ±340ms,Perfect ±120 → ±150ms(存档里还是旧默认 280 的自动升级,手动调过的不动)。
  **On-beat attacks:** drum hits snap to the nearest quarter-note beat (off-beat eighths are dropped), weighted by bar position; mostly every two beats with the loudest accents sometimes doubled; run obstacles land on beats too. **BGM is scheduled ahead by the audio output latency** (`audioLeadMs`). **Wider windows:** Good ±340 ms, Perfect ±150 ms (old saved default 280 auto-upgrades; custom values are kept).
- **横版穿梭重画**成侧面 3D(和主线同一套天空 / 地面 / 平面着色几何);**BOSS 特殊攻击**只在第一次出文字、之后全用画面;碎片的战前提示缩成一句「小心她的红线。」/「小心她的「验明正身」。」,两场 BOSS 关去掉了开场的机制文字。
  **Runs redrawn** side-on in 3D with the main-line look; **boss specials** use text only the first time, then visuals; the fragment's pre-fight hints are one line each, and the two boss levels no longer open with mechanic text.
- **角色比例改为 A+**(头比身子略小,全体角色同比例调整),**主角的眼缝改成金色**。
  **Cast proportions switched to A+**; the **hero's eye slit is gold**.
- 测试:机器人完美通关 25/25、场景 11/11、手势 11/11、存档换算全过。
  Tests: bot playthrough 25/25 (all perfect), scenarios 11/11, gestures 11/11, save re-mapping all pass.

### 2026-10 第二轮:角色几何化 / 演出衔接 / 逃出内网 · Round 2: geometric cast, staging continuity, intranet escape

- **角色重做为「浮游菱核」**(`pixel.js`:`POSE` / `SHAPES` / `HERO_FORM` / `CHARS` / `drawFigure`):去掉兜帽披风和腿脚,改成多边形身体 + 大头 + 两颗光核手;头像、过场、穿梭、标题、战斗里的巨大对手 / 自己的影子全部换成同一套。关卡新增 `foe` 字段,战斗里站在对面的就是过场里那个人。
  **Cast redesigned as "floating cores"** (no hoods, capes or legs) everywhere — portraits, cutscenes, runs, title, giant battle foes and your shadow. New level field `foe`: the opponent in battle is the character from the cutscene.
- **演出衔接:** `story.js` 新增 `cast` / `down` / `up` / `remote` / `how`,并给全剧本补了离场与倒地(首战后黑客「退出登录」时六棱碑被擦掉、债工逃走、网关断线、红线先遣下线、组长转身离开、处决 = 下线……)。
  **Staging continuity:** new `cast` / `down` / `up` / `remote` / `how` cues, applied across the whole script (the hacker's obelisk is wiped when he logs out, the debt agent runs, Redline's scout disconnects, executions log the victim off…).
- **新关卡 p4「逃出内网」**(序章末的横版穿梭,`escTheme:'intranet'`,只跑 32 小节;前置机制说明 `p4_go`),穿出去就是第一章的黄昏城。**存档按关卡 id 换算**:旧存档读进来自动对齐(`save.js` v3 的 `layout`),插关不再错位。
  **New level p4 "Out of the Intranet"** (a 32-bar run closing the prologue, briefing scene `p4_go`) leading straight into Ch.1's dusk city. **Saves re-map by level id** (`save.js` v3 `layout`), so inserting a level never shifts progress.
- **c1_self 改回和自己的影子对打**;对话里的**双拳下击**更宽松(见上),原有出拳判定不变。
  **c1_self is a battle against your shadow again**; the dialogue **both-fists-down** gesture is more forgiving (see above) — battle judgment unchanged.
- 测试:`test/gesture_test.mjs`(对话手势)、`test/save_test.mjs`(存档换算,Node 直接跑)、`test/px_scenes.mjs`(过场演出截图)。
  Tests: `test/gesture_test.mjs` (dialogue gestures), `test/save_test.mjs` (save re-mapping, plain Node), `test/px_scenes.mjs` (cutscene staging snapshots).

### 2026-10 像素画面 / Pixel-art pass

- `pixel.js` 新增(像素渲染层);`index.html` 加了 `renderPixel()` 和一组像素版界面,判定 / 谱面 / 存档逻辑未改,只在关键处加了纯视觉的 `pxEv()` 事件;新增 BOSS 特殊攻击(`scheduleSpecials` / `updateSpecials` / 闪身检测 `updateLean`);`chapters.js` 的 `c1_self` 改为横版「穿过记忆」(弱拍 = 可拾起的音,不扣血),`c1_boss` / `c2_boss` 加了 `special`;`story.js` 开场与「穿过记忆」前后加了几处 `act` / `alarm` / `exit`,两场 BOSS 战前碎片各多一句提示。旧文件备份在 `_backup_pre_pixel/`。
  New `pixel.js` (render layer); `index.html` gains `renderPixel()` and pixel versions of every screen — judgment / charts / saves untouched, only visual `pxEv()` hooks added; new boss specials (`scheduleSpecials` / `updateSpecials`, lean detection `updateLean`); `c1_self` in `chapters.js` is now the side-scrolling "Through the Memory" run (weak beats = notes to catch, no damage) and `c1_boss` / `c2_boss` get a `special`; a few `act` / `alarm` / `exit` cues in `story.js`, plus one hint line from the fragment before each of those two bosses. Originals are in `_backup_pre_pixel/`.
- 测试:`node test/px_tour.mjs` 依次截图菜单 / 过场 / 各章战斗 / 两种穿梭;`test/px_gallery.html?s=battle&bg=slum` 单独预览某个像素场景。机器人通关 24/24(第二轮加了 p4 后为 25 关)。
  Tests: `node test/px_tour.mjs` screenshots menus, cutscenes, a battle per chapter and both runs; `test/px_gallery.html?s=battle&bg=slum` previews a single pixel scene. Bot playthrough clears 24/24.

### 2026-09 引擎整理 / Engine pass

- **可靠性:** MediaPipe 改为点「开始」后动态加载并带备用 CDN;模块加载失败(如 `story.js` 语法错误、`file://` 打开)会在首屏直接显示原因,不再"点开始没反应";关卡 BGM 未载入完不开打(以前慢网下会用上一关的曲子生成谱面);切走标签页自动暂停(以前回来时所有球一起砸到);校准向导改用固定 110 BPM 节拍器;重开关卡时恢复曲子原始循环点(沙盒关重试后音乐循环错乱)。
  **Reliability:** MediaPipe now loads on Start with a fallback CDN; module-load failures (a `story.js` syntax error, `file://`) are shown on the start screen; a battle never starts before its BGM is loaded; switching tabs auto-pauses; the calibration wizard uses a fixed 110 BPM click; replaying a level restores the song's original loop point.
- **判定 / 手感:** 开技能窗的双拳手势不再吞掉可得分的球、也不再打断连击(以前每次开窗必掉连击);谱面按曲子播种,同一首歌每次一样;「燔」按设定实现为自损 12 HP 换敌方总血 22%(以前固定 84 点,后期两发就秒)。
  **Judgment / feel:** the two-fist skill gesture never steals a scoring hit or breaks the combo (opening a window used to reset it); charts are seeded per track; Pyre now works as designed (12 HP for 22 % of enemy max HP, instead of a flat 84).
- **性能:** 光晕改为预渲染贴图、光柱改为渐变(以前每颗球/粒子/光柱各做一次 shadowBlur,是核显上掉帧的主因);帧率持续偏低时自动降光效(⚙ 画面可手动)。
  **Performance:** glow via cached sprites and gradient beams instead of per-object `shadowBlur` (the main frame-rate killer on integrated GPUs); glow FX auto-degrade when FPS stays low (manual in ⚙).
- **内容 / UI:** 「加载我的音乐」真正可用(曲速 + 鼓点分析生成谱面,可一键切回内置 BGM);战斗结算显示命中率和 S/A/B/C/D 评级、记录每关最高分并显示在选关卡上;「继续」不再重播刚通关的那一关;战斗内提示 / 技能连招提示 / 首屏 / ⚙ 面板补齐英文。
  **Content / UI:** "Load my music" actually works (tempo + onset analysis → chart, one-click back to built-in BGM); results show accuracy and an S–D rank, per-level best scores on the level cards; Continue no longer replays a level you just cleared; in-battle prompts, skill-combo cues, the start screen and the ⚙ panel are now fully bilingual.

---

<sub>体感音游 × 剧情 RPG · 用 MediaPipe Pose + Web Audio 纯前端实现 · Made with Claude (Cowork)</sub>
