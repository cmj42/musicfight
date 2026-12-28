// ============================================================
// music.js — 原声:曲目表 + 成品音频的播放(第五轮)
//
// 每首曲子两个文件,都在 music/ 里:
//   <名字>.ogg  成品录音。结构 = [前奏][循环段][循环段开头再放一小节:把接缝埋在里面] … [收尾]
//   <名字>.mid  同一份乐谱。谱面用它:曲速、LOOP 循环点、ACCENT(每一拍的重音强弱)、ENERGY(每一小节的能量)、VOTE_*(表决加轨的时刻);
//               录音载入失败时,也拿它实时合成兜底。
// 声音走向:录音 → 低通(降噪 / 扫描时关小)→ 闪避(技能窗打开时略压低)→ 音乐音量 → 输出;不经过音效那条削波母线。
// ============================================================
export const TRACKS = {
  title: {title:'未完成的问句', title_en:'Unfinished Question', key:{root:2, mode:'min'}, bpm:116, bpb:4, introBeats:16, loopBeats:128, loopStart:10.34483, loopEnd:76.55172, sting:77.3217, stingDur:6.638, cue:24.8276},
  p0: {title:'噪声之中', title_en:'Inside the Noise', key:{root:2, mode:'min'}, bpm:132, bpb:4, introBeats:32, loopBeats:192, loopStart:16.36365, loopEnd:103.63637, sting:104.40635, stingDur:9.773, cue:58.1818, climax:32},
  p1: {title:'三百周期', title_en:'Three Hundred Cycles', key:{root:6, mode:'min'}, bpm:128, bpb:4, introBeats:32, loopBeats:192, loopStart:16.87501, loopEnd:106.87501, sting:107.64499, stingDur:10, cue:60, climax:32},
  p2: {title:'ROOT 权限', title_en:'Root Access', key:{root:7, mode:'min'}, bpm:138, bpb:4, introBeats:32, loopBeats:192, loopStart:15.65218, loopEnd:99.13045, sting:99.90043, stingDur:9.457, cue:55.6522, climax:32},
  p3: {title:'追兵', title_en:'Pursuit', key:{root:0, mode:'min'}, bpm:150, bpb:4, introBeats:32, loopBeats:224, loopStart:14.4, loopEnd:104, sting:104.76998, stingDur:8.9, cue:76.8, climax:48},
  p4: {title:'四十五秒', title_en:'Forty-Five Seconds', key:{root:5, mode:'min'}, bpm:172, bpb:4, introBeats:0, loopBeats:128, loopStart:1.39535, loopEnd:46.04651, sting:46.81649, stingDur:9.477, cue:33.4884},
  c1_1: {title:'先遣', title_en:'Vanguard', key:{root:7, mode:'min'}, bpm:132, bpb:4, introBeats:32, loopBeats:192, loopStart:16.36365, loopEnd:103.63637, sting:104.40635, stingDur:9.773, cue:58.1818, climax:32},
  c1_2: {title:'边墙', title_en:'Border Wall', key:{root:9, mode:'min'}, bpm:146, bpb:4, introBeats:32, loopBeats:224, loopStart:14.79451, loopEnd:106.84932, sting:107.6193, stingDur:9.075, cue:52.6027, climax:32},
  c1_3: {title:'围捕', title_en:'Encirclement', key:{root:5, mode:'min'}, bpm:158, bpb:4, introBeats:32, loopBeats:240, loopStart:13.67088, loopEnd:104.81011, sting:105.58009, stingDur:8.576, cue:54.6835, climax:36},
  c1_boss: {title:'红线', title_en:'Redline', key:{root:4, mode:'min'}, bpm:156, bpb:4, introBeats:32, loopBeats:240, loopStart:13.84615, loopEnd:106.15383, sting:106.92381, stingDur:10.192, cue:80, climax:52},
  c1_self: {title:'挽留', title_en:'Tether', key:{root:10, mode:'min'}, bpm:152, bpb:4, introBeats:32, loopBeats:224, loopStart:14.21054, loopEnd:102.63159, sting:103.40156, stingDur:10.395, cue:50.5263, climax:32},
  c2_1: {title:'自由地', title_en:'Freeland', key:{root:9, mode:'min'}, bpm:138, bpb:4, introBeats:32, loopBeats:192, loopStart:15.65218, loopEnd:99.13045, sting:99.90043, stingDur:9.457, cue:55.6522, climax:32},
  c2_2: {title:'模拟墙', title_en:'Sim Wall', key:{root:11, mode:'min'}, bpm:150, bpb:4, introBeats:32, loopBeats:224, loopStart:14.4, loopEnd:104, sting:104.76998, stingDur:8.9, cue:51.2, climax:32},
  c2_3: {title:'价码', title_en:'The Price', key:{root:0, mode:'min'}, bpm:152, bpb:4, introBeats:32, loopBeats:224, loopStart:14.21054, loopEnd:102.63159, sting:103.40156, stingDur:8.816, cue:50.5263, climax:32},
  c2_boss: {title:'摆渡', title_en:'Ferry', key:{root:1, mode:'min'}, bpm:174, bpb:3, introBeats:24, loopBeats:264, loopStart:10.34483, loopEnd:101.3793, sting:102.14927, stingDur:10.776, cue:70.3448, climax:68},
  c2_self: {title:'燔', title_en:'Burnt Offering', key:{root:2, mode:'min'}, bpm:176, bpb:4, introBeats:32, loopBeats:288, loopStart:12.27272, loopEnd:110.45454, sting:111.22451, stingDur:9.318, cue:49.0909, climax:36},
  c3_1: {title:'三波', title_en:'Three Waves', key:{root:3, mode:'min'}, bpm:140, bpb:4, introBeats:32, loopBeats:192, loopStart:15.42857, loopEnd:97.71429, sting:98.48426, stingDur:9.357, cue:68.5714, waves:[8, 24, 40]},
  c3_2: {title:'回收', title_en:'Asset Recovery', key:{root:7, mode:'min'}, bpm:150, bpb:4, introBeats:32, loopBeats:224, loopStart:14.4, loopEnd:104, sting:104.76998, stingDur:8.9, cue:51.2, climax:32},
  c3_3: {title:'解药', title_en:'Antidote', key:{root:4, mode:'min'}, bpm:158, bpb:4, introBeats:32, loopBeats:240, loopStart:13.67088, loopEnd:104.81011, sting:105.58009, stingDur:10.095, cue:54.6835, climax:36},
  c3_self: {title:'延音', title_en:'Sustain', key:{root:2, mode:'min'}, bpm:160, bpb:4, introBeats:32, loopBeats:256, loopStart:13.5, loopEnd:109.5, sting:110.26998, stingDur:10, cue:54, climax:36},
  c3_escape: {title:'坍塌', title_en:'Collapse', key:{root:7, mode:'min'}, bpm:168, bpb:4, introBeats:0, loopBeats:192, loopStart:1.42857, loopEnd:70, sting:70.76998, stingDur:11.071, cue:62.8571, keys:[[128, {root:10, mode:'min'}]]},
  c4_1: {title:'外差', title_en:'Heterodyne', key:{root:5, mode:'min'}, bpm:138, bpb:4, introBeats:32, loopBeats:192, loopStart:15.65218, loopEnd:99.13045, sting:99.90043, stingDur:9.457, cue:55.6522, climax:32},
  c4_2: {title:'校准', title_en:'Calibration', key:{root:9, mode:'min'}, bpm:148, bpb:4, introBeats:12, loopBeats:96, loopStart:6.48651, loopEnd:45.40542, sting:46.1754, stingDur:4.122, cue:0, parts:['c4_2a', 'c4_2b'], partMeta:[{bpm:148, bpb:4, introBeats:12, loopBeats:96, loopStart:6.48651, loopEnd:45.40542, sting:46.1754, stingDur:4.122}, {bpm:148, bpb:4, introBeats:4, loopBeats:128, loopStart:3.24327, loopEnd:55.13515, sting:55.90512, stingDur:8.986}], partBar:27, partLoopBar:28},
  c4_3: {title:'九十秒', title_en:'Ninety Seconds', key:{root:6, mode:'min'}, bpm:152, bpb:4, introBeats:0, loopBeats:228, loopStart:1.57896, loopEnd:91.57896, sting:92.34893, stingDur:13.553, cue:75.7895},
  c4_self: {title:'观众席', title_en:'The Audience', key:{root:0, mode:'min'}, bpm:160, bpb:4, introBeats:32, loopBeats:256, loopStart:13.5, loopEnd:109.5, sting:110.26998, stingDur:11.5, cue:72, climax:48},
  c4_boss: {title:'规矩', title_en:'The Rule', key:{root:0, mode:'min'}, bpm:144, bpb:4, introBeats:32, loopBeats:240, loopStart:15, loopEnd:115, sting:115.76998, stingDur:12.5, cue:73.3333, climax:44},
};
export const AMBIENCE = {
  intranet: {title:'内网', file:'amb_intranet', bpm:80, bpb:4, introBeats:4, loopBeats:64, loopStart:6, loopEnd:54, sting:54.76998, stingDur:5.5},
  city: {title:'霓虹', file:'amb_city', bpm:84, bpb:4, introBeats:4, loopBeats:64, loopStart:5.71429, loopEnd:51.42857, sting:52.19855, stingDur:5.357},
  wild: {title:'荒野', file:'amb_wild', bpm:72, bpb:4, introBeats:4, loopBeats:56, loopStart:6.66667, loopEnd:53.33333, sting:54.10331, stingDur:5.833},
  camp: {title:'营火', file:'amb_camp', bpm:76, bpb:4, introBeats:4, loopBeats:64, loopStart:6.31578, loopEnd:56.84211, sting:57.61209, stingDur:5.658},
  rain: {title:'雨', file:'amb_rain', bpm:66, bpb:4, introBeats:4, loopBeats:64, loopStart:7.27274, loopEnd:65.45456, sting:66.22454, stingDur:6.136},
  mind: {title:'内部空间', file:'amb_mind', bpm:60, bpb:4, introBeats:4, loopBeats:56, loopStart:8, loopEnd:64, sting:64.76998, stingDur:6.5},
};
// 曲目表里的顺序 = 故事顺序(训练 / 双人拔河的选歌列表直接用)
export const BATTLE_TRACKS = Object.keys(TRACKS).filter(k=>k!=='title');
export function trackTitle(name, lang){ const m=TRACKS[name]; return m ? (lang==='en' ? m.title_en : m.title) : ''; }
export function trackOfUrl(url){ const n=String(url||'').replace(/^.*\//,'').replace(/\.mid$/i,''); return TRACKS[n] ? n : null; }

const DIR='music/';
const GAIN=0.62;                       // 录音已经是成品响度(约 -10 LUFS);乘上它,音效才压得住
let ac=null, inp=null, lpf=null, dk=null, vol=null;
export function init(ctx, volume){
  ac=ctx;
  inp=ac.createGain(); lpf=ac.createBiquadFilter(); dk=ac.createGain(); vol=ac.createGain();
  lpf.type='lowpass'; lpf.frequency.value=20000; lpf.Q.value=0.5;
  inp.connect(lpf).connect(dk).connect(vol).connect(ac.destination);
  setVolume(volume); loadRise();
}
export function input(){ return inp; }                      // 自己的音乐也从这里进
export function setVolume(v){ if(vol) vol.gain.setTargetAtTime(Math.max(0,v)*GAIN, ac.currentTime, 0.03); }

// ---------- 载入 + 解码(同名只解一次;解码后一首有几十 MB,所以只留最近几首) ----------
const bufs=new Map(); let stamp=0, pinned=[];                // pinned = 当前关卡要用的曲子,重打时必须还在
const KEEP=3;
export function load(name){
  let e=bufs.get(name);
  if(!e){
    e={ buf:null, used:0, p:null };
    e.p=(async()=>{
      try{
        const r=await fetch(DIR+name+'.ogg',{cache:'no-cache'}); if(!r.ok) throw new Error(r.status+' '+r.statusText);
        e.buf=await ac.decodeAudioData(await r.arrayBuffer()); return e.buf;
      }catch(err){ console.warn('music: 载入失败',name,err&&err.message||err); bufs.delete(name); return null; }
    })();
    bufs.set(name,e);
  }
  e.used=++stamp; trim();
  return e.p;
}
function trim(){
  const busy=new Set([cur&&cur.file, bedH&&bedH.file, stingH&&stingH.file, ...pinned]);
  const old=[...bufs.entries()].filter(([n,e])=>e.buf&&!busy.has(n)).sort((a,b)=>a[1].used-b[1].used);
  while(bufs.size>KEEP && old.length) bufs.delete(old.shift()[0]);
}
const ready=name=>{ const e=bufs.get(name); return e&&e.buf ? e.buf : null; };
export function loadTrack(name){ const m=TRACKS[name]; pinned=m&&m.parts||[name]; return Promise.all((m&&m.parts||[name]).map(load)).then(b=>b.every(Boolean)); }
export function prefetch(name){ const m=TRACKS[name]; if(m) for(const f of (m.parts||[name])) if(!bufs.has(f)) fetch(DIR+f+'.ogg').then(r=>r.ok&&r.blob()).catch(()=>{}); }   // 只下载进浏览器缓存,不解码
export function trackReady(name){ const m=TRACKS[name]; return !!m && (m.parts||[name]).every(ready); }

// ---------- 战斗曲 ----------
let cur=null, stingH=null;             // 正在放的战斗曲 / 正在响的收尾
const spb=m=>60/m.bpm;
// 句柄:from = 这一轨开始出声的时刻,zero = 曲子第 0 拍对应的时刻(跳段之后也按它算拍点)
function voice(file, m, at, {offset=0, loop=true, fadeIn=0}={}){
  const b=ready(file); if(!b) return null;
  const src=ac.createBufferSource(), hp=ac.createBiquadFilter(), g=ac.createGain(), now=ac.currentTime+0.005, late=Math.max(0, now-at);
  hp.type='highpass'; hp.frequency.value=10; hp.Q.value=0.6;
  src.buffer=b; src.connect(hp).connect(g).connect(inp);
  if(loop){ src.loop=true; src.loopStart=m.loopStart; src.loopEnd=m.loopEnd; }
  const t=Math.max(at,now);
  if(fadeIn){ g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(1,t+fadeIn); }
  src.start(t, offset+late);
  return { file, m, src, hp, g, from:at, zero:at-offset, sting:null };
}
// at = 第 0 拍该出声的时刻(AudioContext 秒)
// once = 只放一遍,放完那一拍直接接收尾(穿梭关 / 守闸 90 秒);hold = 两段式的曲子先只循环 A 段,等 cutTo
export function play(name, at, {once=false, hold=false}={}){
  const m=TRACKS[name], file=m&&m.parts?m.parts[0]:name, chain=!!(m&&m.parts&&!hold);
  fx({now:true});
  cutSting(200); if(cur) stop(cur,80);
  const h=voice(file,m,at,{loop:!once&&!chain}); if(!h) return null;
  h.name=name; h.once=once; cur=h;
  if(chain) return cutTo(h,1,at+m.partBar*m.bpb*spb(m))||h;       // 训练 / 拔河:A 段放完直接接 B 段,之后只循环 B 段
  if(once){ const E=at+(m.introBeats+m.loopBeats)*spb(m); cutAt(h,E); h.sting=ringOut(m,file,E); }
  return h;
}
function cutAt(h,t){ h.g.gain.setValueAtTime(1,t); h.g.gain.linearRampToValueAtTime(0.0001,t+0.07); try{ h.src.stop(t+0.1); }catch(e){} }
function ringOut(m,file,t){
  const b=ready(file); if(!b||!m.sting) return null;
  const src=ac.createBufferSource(), g=ac.createGain(); src.buffer=b; src.connect(g).connect(inp);
  src.start(t, m.sting, m.stingDur); stingH={file,src,g,until:t+m.stingDur}; const me=stingH; src.onended=()=>{ if(stingH===me) stingH=null; };
  return stingH;
}
// 换段已经排好、但还没到那一刻:真正在响的是前一段
function sounding(h){ const p=h.prev, t=ac.currentTime; if(!p || t>=h.from) return h; try{ h.src.stop(); }catch(e){} h.prev=null; p.g.gain.cancelScheduledValues(t); p.hp.frequency.cancelScheduledValues(t); p.hp.frequency.setTargetAtTime(10,t,0.02); return p; }
// 打赢了:在下一个拍点上把循环切到收尾(收尾会一直响到过场里)
export function win(h){
  if(!h) return; if(cur===h) cur=null; fx({}); killRise(); h=sounding(h);
  if(h.sting) return;                                    // 只放一遍的曲子:收尾早就排好了
  const s=spb(h.m), t=h.zero+Math.ceil((ac.currentTime+0.05-h.zero)/s)*s;
  cutAt(h,t); ringOut(h.m,h.file,t);
}
// 输了 / 被爆破打断:像断电一样慢下来、闷下去
export function die(h, sec=1.3){
  if(!h) return; if(cur===h) cur=null; killRise(); h=sounding(h); const t=ac.currentTime, p=h.src.playbackRate, g=h.g.gain;
  if(h.sting){ killSting(h.sting,60); h.sting=null; g.cancelScheduledValues(t); }
  p.setValueAtTime(1,t); p.linearRampToValueAtTime(0.32,t+sec);
  g.setValueAtTime(1,t); g.setValueAtTime(1,t+sec*0.45); g.linearRampToValueAtTime(0.0001,t+sec);
  try{ h.src.stop(t+sec+0.05); }catch(e){}
}
export function stop(h, ms=90){                          // 直接退出:短淡出
  if(!h) return; if(cur===h) cur=null; killRise(); const t=ac.currentTime, g=h.g.gain;
  if(h.prev){ const q=h.prev; h.prev=null; if(t<h.from+0.2) stop(q,ms); }
  if(h.sting){ killSting(h.sting,ms); h.sting=null; }
  try{ g.cancelScheduledValues(t); g.setValueAtTime(g.value,t); g.linearRampToValueAtTime(0.0001,t+ms/1000); h.src.stop(t+ms/1000+0.03); }catch(e){}
}
export function release(h){ if(cur===h) cur=null; }      // 交给它自己放完
function killSting(s,ms){ if(!s) return; const t=ac.currentTime; try{ s.g.gain.setValueAtTime(s.g.gain.value,t); s.g.gain.linearRampToValueAtTime(0.0001,t+ms/1000); s.src.stop(t+ms/1000+0.03); }catch(e){} if(stingH===s) stingH=null; }
export function cutSting(ms=250){ if(stingH) killSting(stingH,ms); }
export function stingLeft(){ return stingH ? Math.max(0,stingH.until-ac.currentTime) : 0; }
// 分两段的曲子(校准):在 at 这一刻从 A 段切到 B 段
export function cutTo(h, part, at){
  if(!h||!h.m.parts||!h.m.parts[part]) return h;
  const file=h.m.parts[part], m=TRACKS[h.name].partMeta[part], n=voice(file,m,at); if(!n) return h;
  cutAt(h,at); n.name=h.name; n.prev=h; cur=n; return n;
}
// 同一首曲子里跳段:at 这一刻从第 toSec 秒接着放。build > 0(= 一拍的秒数)时做一个「起落」:
// 低频慢慢抽掉 + 上扬的噪声,最后半拍全静,然后新段落砸下来。
export function jump(h, toSec, at, build=0){
  if(!h) return h; const n=voice(h.file,h.m,at,{offset:toSec}); if(!n) return h;
  const t=ac.currentTime; if(t>=h.from) h.prev=null;
  if(build>0 && at-t>build*0.6){
    const q=at-build*0.5; h.g.gain.setValueAtTime(1,q-0.03); h.g.gain.linearRampToValueAtTime(0.0001,q); try{ h.src.stop(at+0.05); }catch(e){}
    const f=h.hp.frequency; f.setValueAtTime(20,t); f.exponentialRampToValueAtTime(Math.min(900, 60*Math.pow(2,(at-t)/build)), Math.max(t+0.05,q));
    rise(at);
  } else cutAt(h,at);
  n.name=h.name; n.prev=h; cur=n; return n;
}
let riseBuf=null, riseH=null;
function rise(at){                                       // 上扬音效(music/fx_rise.ogg):结尾对准落点
  if(!riseBuf) return; const t=ac.currentTime+0.01, d=riseBuf.duration, off=Math.max(0, d-(at-t)); const src=ac.createBufferSource(), g=ac.createGain();
  src.buffer=riseBuf; g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(0.75,t+0.12); src.connect(g).connect(inp); src.start(Math.max(t,at-d), off); riseH={src,g};
}
function killRise(){ if(!riseH) return; const t=ac.currentTime, r=riseH; riseH=null; try{ r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0,t,0.03); r.src.stop(t+0.2); }catch(e){} }
async function loadRise(){ try{ const r=await fetch(DIR+'fx_rise.ogg'); if(r.ok) riseBuf=await ac.decodeAudioData(await r.arrayBuffer()); }catch(e){} }

// ---------- 铺底:标题曲 / 过场环境声 / 选歌试听(同一时间只有一层,换层交叉淡化) ----------
let bedKey=null, bedH=null, bedSeq=0;
export function bed(key, {file=null, meta=null, from=0, fadeIn=1.2, fadeOut=900, delay=0}={}){
  if(key===bedKey) return; bedKey=key; const seq=++bedSeq;
  if(bedH){ const o=bedH; bedH=null; stop(o,fadeOut); }
  if(!key||!file||!ac) return;
  const t0=ac.currentTime;
  load(file).then(b=>{
    if(!b||seq!==bedSeq) return;
    const wait=Math.max(delay-(ac.currentTime-t0), stingLeft()>0?stingLeft()-2.2:0, 0.03);      // 收尾还在响:等它快落下再进来
    bedH=voice(file, meta, ac.currentTime+wait, {offset:from, fadeIn}); if(bedH) trim();
  });
}
export function bedNow(){ return bedKey; }

// ---------- 听感反馈:降噪 / 验明正身时低通,技能窗打开时略让一让 ----------
let fxLp=20000, fxDk=1;
export function fx({lp=20000, duck=1, now=false}={}){
  if(!ac||!lpf) return; const t=ac.currentTime, k=now?0.01:0.09;
  if(lp!==fxLp||now){ fxLp=lp; lpf.frequency.cancelScheduledValues(t); lpf.frequency.setTargetAtTime(lp,t,k); }
  if(duck!==fxDk||now){ fxDk=duck; dk.gain.cancelScheduledValues(t); dk.gain.setTargetAtTime(duck,t,k); }
}

// ---------- 音效跟着曲子的调走:把任何频率吸附到当前调的五声音阶上 ----------
const PENTA={ min:[0,3,5,7,10], maj:[0,2,4,7,9] };
export function keyAt(name, beat=0){ const m=TRACKS[name]; if(!m) return {root:9,mode:'min'}; let k=m.key; for(const [b,q] of (m.keys||[])) if(beat>=b) k=q; return k; }
export function inKey(freq, key){
  const n=69+12*Math.log2(freq/440), sc=PENTA[key.mode]||PENTA.min; let best=n, d=99;
  for(let o=-1;o<=1;o++) for(const s of sc){ const c=Math.floor((n-key.root)/12)*12+key.root+s+12*o; if(Math.abs(c-n)<d){ d=Math.abs(c-n); best=c; } }
  return 440*Math.pow(2,(best-69)/12);
}
export function penta(i, key, base=60){                  // 当前调五声音阶的第 i 个音(base 附近往上数)
  const sc=PENTA[key.mode]||PENTA.min, r=key.root+12*Math.floor((base-key.root)/12+0.5), o=Math.floor(i/5);
  return 440*Math.pow(2,(r+12*o+sc[((i%5)+5)%5]-69)/12);
}
