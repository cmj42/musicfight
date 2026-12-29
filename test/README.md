# MusicFight · 自动化测试 / automated tests

无头 Chromium + 假摄像头,直接驱动游戏内部函数(`index.test.html` 里注入的测试接口 `window.__mf`)。
Headless Chromium with a fake camera, driving the game through a test seam (`window.__mf`) injected into `index.test.html`.

```bash
npm i playwright                      # 一次性;需要能下载 Chromium / once; downloads Chromium
node test/make_test_page.mjs          # index.html → index.test.html(加测试接口,不动正式文件)
node test/smoke.mjs                   # 启动 → 主菜单,收集控制台错误 / boot to the menu, collect console errors
node test/playthrough.mjs [minutes]   # 机器人完美通关全部关卡,输出每关统计 / bot clears every level, prints per-level stats
node test/playthrough.mjs 5 training 2   # 训练模式打第 2 首 / training mode, song #2
node test/ownmusic.mjs                # 合成 130 BPM 鼓点 WAV → 验证曲速/鼓点分析与谱面对齐 / own-music analysis check
BPM=96 OFF=311 node test/ownmusic.mjs # 换曲速/相位 / other tempo & phase
node test/visual.mjs index.test.html test/visual.png   # 战斗中截一帧(完整光效) / one mid-battle frame with full glow
node test/px_tour.mjs [outDir] [p1,c1_self,...]       # 像素画面巡览:菜单/过场/各章战斗/两种穿梭逐张截图 / pixel-art tour screenshots
node test/px_shots.mjs '[["name","s=battle&bg=slum",1500]]'   # 单独渲染 test/px_gallery.html 里的某个像素场景 / render one pixel scene in isolation
node test/px_scenes.mjs [outDir] "after_first1:4:1800,..."   # 过场演出截图:跳到 某段:某行,等 N 毫秒再截(查离场/倒地/全息)/ cutscene staging snapshots
node test/gesture_test.mjs            # 对话手势:宽松下击 / 去重 / 「上」延后半拍 / 交叉后放手不误翻 / dialogue gesture checks
node test/save_test.mjs               # 存档按关卡 id 换算(纯 Node,不用浏览器)/ save re-mapping by level id (plain Node)
node test/scenarios.mjs               # 读档/继续/暂停/Esc 菜单/跳过过场/判定参数升级/重置存档 / load, continue, pause, Esc menu, skip, settings upgrade, reset
node test/judge_test.mjs              # 出拳判定:合成手腕轨迹(带关键点抖动)走真实检测器,挥拳 21 项 + 位置判定 5 项 / punch judgment through the real detector
node test/pose_bot.mjs c1_1 motion    # 用合成的手腕动作打完一整关(motion 挥拳 / position 位置 / hold 提前摆好),含开技能 / play a level via synthetic wrist motion
node test/duel_test.mjs [--real] [--shots]   # 双人拔河全流程:LocalMusic 目录扫描、两个合成玩家走真实检测器、两种判定、暂停 / 再来一局 / 退出;--real 再测一首自己的 mp3 / 2-player tug-of-war end to end
node test/music_test.mjs              # 成品音乐:载入 / 对拍 / 循环 / 赢输收尾 / 校准换段 / 只放一遍的关 / 铺底 / 试听 / 拔河 / recorded soundtrack integration
node test/chart_stats.mjs [p0,c2_boss]   # 每关谱面:平均间隔、最长空档、隔一拍连击占比、每小节击数 / per-level chart statistics
node test/modes_test.mjs [p2_win c1_3]  # 战斗模式:强攻赢 / 超时算输 / 关掉模式 / 限时防守 / 攻防交替,机器人各打一场 / battle modes, one bot fight each
node test/mode_stats.mjs [c2_1 c4_3]   # 每关谱面落在进攻段 / 防守段各多少击,按 100% 和 70% 命中估战斗时长;强攻战要多少命中率才赶得上时限 / balance sheet per level
PORT=8125 node test/smoke.mjs         # 换端口(和正在跑的 playthrough 并行时) / another port, to run beside a playthrough
```

- 机器人遇到防守段的提示会提前把手「摆」到那个位置(直接写 `hands[x].zone`),不挥拳;`window.__botAcc`(0–1)让它只应对一部分提示,用来看不那么准的人打下来是什么结果。
  For defence cues the bot places the hand in the zone ahead of time instead of punching; `window.__botAcc` (0–1) makes it answer only part of the cues, to see how a less accurate player fares.
- `bot.js` 是页内机器人:过场自动翻页、教学自动出拳、战斗按每颗球的 `tHit` 精确出拳(所以全 PERFECT)、技能就绪就打手势、逃脱模式按障碍跳轨/砸墙。它只调用游戏自己的 `registerPunch`,判定路径和真人体感完全一样。
  `bot.js` is the in-page player: advances cutscenes, does the tutorial, punches every orb exactly on its `tHit` (hence all-PERFECT), fires ready skills, and jumps/smashes in escape mode. It only calls the game's own `registerPunch`, so judgment is identical to real camera input.
- 沙盒里姿态检测在纯 CPU 上只有 ~1 FPS,机器人跑之前会 `disablePose()`,并把 `shadowBlur` 置空以保证帧率——这两点只影响画面,不影响判定逻辑。
  In the sandbox pose detection runs at ~1 FPS on CPU, so the bot disables it and neuters `shadowBlur` for frame rate; neither affects judgment logic.
- `test/vendor/` 可选:放 MediaPipe 的 `vision_bundle.mjs`、`wasm/*`、`models/pose_landmarker_{lite,full}.task` 后可离线跑;没有就走网络。
  `test/vendor/` is optional: drop MediaPipe's `vision_bundle.mjs`, `wasm/*` and `models/pose_landmarker_{lite,full}.task` there to run offline; otherwise the CDN is used.
- 生成物(`index.test.html`、截图、日志、`vendor/`)都在 `.gitignore` 里。
  Generated files (`index.test.html`, screenshots, logs, `vendor/`) are git-ignored.
- 像素画面(`pixel.js`)默认开启;`px_gallery.html` 用假数据直接驱动 `pixel.js` 的各个场景(battle / runner / stage / title,参数见文件),适合改美术时快速看效果。
  The pixel layer (`pixel.js`) is on by default; `px_gallery.html` drives its scenes (battle / runner / stage / title) with fake data — handy for iterating on art.
- `duel_test.mjs` 自带一个和 `server.py`(python `http.server`)同格式的目录页服务器:真实的 `LocalMusic/` 只读列出(有的话),另加一个虚拟的 `LocalMusic/_test/`,里面是生成的 128 BPM 鼓点 `test/duel_beat128.wav`(已 gitignore)。你自己的音乐**不会被复制或改动**;`--real` 只是在浏览器里解码第一首测曲速。
  `duel_test.mjs` serves python-`http.server`-style directory listings: your real `LocalMusic/` read-only (if present) plus a virtual `LocalMusic/_test/` with a generated 128 BPM loop (`test/duel_beat128.wav`, git-ignored). Your music is never copied or modified; `--real` just decodes the first track in the browser to check the tempo.
- `test/tour/`、`test/shot_*.png` 都是生成物。
  `test/tour/` and `test/shot_*.png` are generated output.



## Round 7 (2026-12-29)

- `modes_test.mjs` cases changed with the new mode pacing: `p1` (classic again), `c2_3_win` / `c2_3_slow` / `c2_3_off` (timed assault moved from p2), `c1_3` (fresh save: the block tutorial runs first, then the 60 s defence), `c1_3_bad`, `c2_2`, `c2_self`, `c4_3`.
- `bot.js` plays the block tutorial (holds the hand in the lit zone, releases, repeats) and fires skills with the single two-fist gesture.
- `r7_shots.mjs [tut|def|classic|alt|talk|skill]` takes screenshots of the round-7 screens (`OUT=dir` to choose where).
- `gesture_test.mjs` and `duel_test.mjs` feed real-time wrist motion through the detector: run them on their own, not next to other browser tests, or they fail from CPU starvation.
