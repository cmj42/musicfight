# 原声的源文件 / Soundtrack source

`music/` 里每首曲子的乐谱、音色和混音都写在这里(Python)。游戏本身用不到这个文件夹,只有要改曲子时才需要。
Scores, sounds and mixes of everything in `music/`, as Python. The game does not need this folder; it is only for changing the music.

- `songs/<名字>.py` — 一首一个文件:`build()` 返回一个 `Song`(段落、和弦、旋律、鼓、效果、收尾)。`amb.py` = 六段过场环境声,`title.py` = 标题曲,`c4_2a/b.py` = 校准的 A / B 段。
- `eng/` — 乐谱小语言(`score.py`、`mel.py`、`arr.py`)、人物动机(`motifs.py`)、音色(`bank.py`、`kit.py`、`guitar.py`、`voice.py`、`fx.py`)、混音和母带(`mix.py`)、撞音检查(`check.py`)。
- 渲染一首(把 `eng/` 和 `songs/` 加进 `sys.path`):`S = build(); y = S.mix(); S.finish(y); S.midi()` → `out/<名字>.ogg/.mid/.json`;`remidi.py` 只重出谱面文件;`combine42.py` 把校准的两段合成一张谱;`build_tracks.py` 把 `out/*.json` 写进游戏的 `music.js`(高潮段 / 车轮战段落的小节号在它开头的 `CLIMAX` / `WAVES`)并把文件拷进 `music/`;`qasong.py` 查循环接缝、对拍和响度。

## 第六轮的重新配器 / Round 6 re-orchestration

- `eng/war.py` — 在一首写好的曲子上再加一层更重的配器,不改旋律和和声:读贝斯和和声乐器,每半小节判一个和弦;按第五轮成品的能量曲线(`war_energy.json`)把每小节分成 0–3 四档(3 档只留给高潮段);换掉或静音指定的轻音色;按档位加硬底鼓 / 大军鼓、太鼓、闷音吉他和强力和弦、弦乐固定音型、圆号和合唱的五度、十六分琶音、高潮段圆号叠主题、进高潮的冲击;贝斯加驱动,母线略压暗。加进去的东西都跟着曲子自己的根音走。
  `eng/war.py` adds a heavier layer on top of a finished song without touching melody or harmony: one chord per half bar from the bass and chord instruments, an intensity level 0–3 per bar from the round-5 energy curves (`war_energy.json`, level 3 kept for the climax), swaps or mutes of the light timbres, then hard kick / big snare, taiko, palm-muted guitars and power chords, a string ostinato, horns and choir in fifths, a 16th arp, horns on the theme in the climax and impacts into it; driven bass and a slightly darker master.
- `songs/_war.py` — 每首的设置:换哪些音色(`swap`)、静音哪些(`mute`)、哪些层不加(`on`)、高潮从第几小节起(`CAP`)、`c4_2a` 的移调和大调改小调(`xf`)。
  `songs/_war.py` holds the per-song settings (`swap`, `mute`, `on`, `CAP`, and the transposition / minor conversion of `c4_2a`).
- 渲染和出谱面时在 `build()` 之后套一层:`S = war.apply(build())`(`remidi.py` 里已经这样写)。想听回第五轮的版本,去掉这一层重新渲染即可。
  Rendering and chart export wrap the song: `S = war.apply(build())` (as in `remidi.py`). Drop the wrapper to get the round-5 versions back.

## 重新渲染需要 / To render again

- Linux + `xvfb-run`,Python 3.13:`numpy scipy soundfile mido pedalboard pyworld`,`ffmpeg`。
- 插件(VST3,放 `vst/`):Surge XT、vitalium(Vital 的开源版)、sfizz、Dragonfly Reverb(Hall / Plate / Room)。
- 采样库(放 `lib/`):Sonatina Symphonic Orchestra → `sso/`,Salamander Grand Piano → `salamander/`,VSCO 2 CE → `vsco2/`,VCSL → `vcsl/`,Virtuosity Drums → `virtuosity/`,Karoryfer 的 Big Rusty Drums / Frankensnare / Meatbass / Black And Blue Basses / Big Little Bass(`k_*`)、Shinyguitar(`shinyguitar/`,另把这里 `sfz/` 的两个文件放进它的 `Programs/`),VocalSet → `vocalset/`。
- 脚本里的工作目录写死成 `/home/claude/studio`(游戏目录由 `build_tracks.py` 开头的 `MF` 环境变量给,默认 `/home/claude/mf6/`),换机器时整体替换掉。

谱面文件(`.mid`)里的特殊轨:`ACCENT` 每拍一个音,力度 = 这一拍有多重;`ENERGY` 每小节一个音,力度 = 这一小节有多热闹;`VOTE_1_…` 的首音 = 那个声部加入的时刻;`LOOP` 标记 = 循环起点。
