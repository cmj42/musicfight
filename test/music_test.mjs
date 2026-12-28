// 第五轮:成品音乐的接入测试 —— 载入、循环、赢/输的收尾、分段切换、只放一遍的关、铺底换层、暂停、拔河与训练
// Recorded-soundtrack integration checks: loading, looping, win/lose endings, part switch, one-shot levels, beds, pause, duel, training
import { serve, launch, boot } from './smoke.mjs';
const srv=await serve(); const { browser, page, logs }=await launch();
let ok=0, bad=0; const t=(name,c,extra='')=>{ c?ok++:bad++; console.log((c?'  ok  ':'  FAIL ')+name+(extra?'  '+extra:'')); };
await boot(page); const E=(f,a)=>page.evaluate(f,a), wait=ms=>page.waitForTimeout(ms);
await E(()=>{ const m=window.__mf; m.disablePose(); const a=m.actx.createAnalyser(); a.fftSize=2048; m.Music.input().connect(a); const b=new Float32Array(2048); window.rms=()=>{ a.getFloatTimeDomainData(b); let s=0; for(const v of b) s+=v*v; return Math.sqrt(s/2048); };
  window.maxRms=async ms=>{ let q=0; const e=performance.now()+ms; while(performance.now()<e){ q=Math.max(q,window.rms()); await new Promise(r=>setTimeout(r,20)); } return q; };
  window.go=async id=>{ const i=m.LEVELS.findIndex(l=>l.id===id), lv=m.LEVELS[i], pre=lv.pre; lv.pre=null; m.startLevel(i); lv.pre=pre; for(let k=0;k<600&&!m.bgmReady;k++) await new Promise(r=>setTimeout(r,50)); m.enterGame(); return m.bgmReady; }; });
const has=await E(()=>Object.keys(window.__mf.Music.TRACKS));
// ---- 主菜单标题曲
if(has.includes('title')){ await wait(2500); t('主菜单放标题曲', (await E(()=>window.maxRms(1200)))>0.004, await E(()=>window.__mf.Music.bedNow())); }
// ---- 战斗:载入 → 出声 → 和游戏时钟对齐
t('载入 p0', await E(()=>window.go('p0'))); await wait(700);
let r=await E(()=>{ const m=window.__mf, h=m.trackH; return h&&{ file:h.file, lead:(h.zero*1000-m.t0), al:m.audioLeadMs(), loop:h.src.loop, bpm:m.cfg.bpm }; });
t('p0 放的是成品录音', !!r&&r.file==='p0'&&r.loop); t('第 0 拍对齐游戏时钟', !!r&&Math.abs(r.lead+r.al)<2, r&&`偏差 ${(r.lead+r.al).toFixed(2)} ms`);
await wait(2500); t('有声音', (await E(()=>window.maxRms(1500)))>0.01); t('没有同时跑实时合成', await E(()=>!!window.__mf.trackH));
// ---- 暂停 / 继续
await E(()=>window.__mf.openPauseMenu()); await wait(300); const g0=await E(()=>window.__mf.gameNow()); await wait(500); const g1=await E(()=>window.__mf.gameNow()); t('暂停时时钟和音乐一起停', Math.abs(g1-g0)<30, `${(g1-g0).toFixed(0)} ms`);
await E(()=>window.__mf.closePause()); await wait(300); t('继续后还在放', await E(()=>!!window.__mf.trackH&&window.__mf.phase==='game'));
// ---- 赢:踩拍切到收尾,过场开始后收尾还在响
r=await E(async()=>{ const m=window.__mf, h=m.trackH, spb=60/m.cfg.bpm; m.endGame(true); await new Promise(r=>setTimeout(r,60)); const left=m.Music.stingLeft(), end=m.actx.currentTime+left, st=end-h.m.stingDur; return { left, offBeat:Math.abs((st-h.zero)/spb-Math.round((st-h.zero)/spb)), wait:st-m.actx.currentTime, spb, gone:m.trackH===null }; });
t('赢:收尾落在拍点上', r.gone&&r.offBeat<0.02&&r.wait<r.spb+0.05, `离拍 ${(r.offBeat*r.spb*1000).toFixed(1)} ms,等了 ${(r.wait*1000).toFixed(0)} ms`);
await wait(2600); r=await E(()=>({phase:window.__mf.phase, left:window.__mf.Music.stingLeft()})); t('进过场后收尾还在响', r.phase==='cutscene'&&r.left>1, `${r.phase} 还剩 ${r.left.toFixed(1)}s`);
// ---- 输:慢下来,停住
await E(()=>window.go('p0')); await wait(1500); t('再打一关时上一首的收尾已经切掉', await E(()=>window.__mf.Music.stingLeft()===0));
r=await E(async()=>{ const m=window.__mf, h=m.trackH; m.endGame(false); await new Promise(r=>setTimeout(r,700)); const slow=h.src.playbackRate.value; await new Promise(r=>setTimeout(r,1000)); return { slow, rms:window.rms() }; }); t('输:音乐慢下来然后停', r.slow<0.8&&r.rms<0.003, `0.7 秒时速度 ${r.slow.toFixed(2)},最后 ${r.rms.toFixed(4)}`);
await E(()=>window.__mf.restart()); await wait(900); t('重打:立刻重新开始', await E(()=>!!window.__mf.trackH&&window.__mf.phase==='game'));
await E(()=>window.__mf.exitToMenu()); await wait(300); t('退出到菜单:战斗曲停', await E(()=>window.__mf.trackH===null));
// ---- 循环点:把时钟推到循环尾附近看有没有断
if(has.includes('p0')){ r=await E(async()=>{ const m=window.__mf, T=m.Music.TRACKS.p0; await m.Music.loadTrack('p0'); const h=m.Music.play('p0', m.actx.currentTime+0.05-(T.loopEnd-1.2)); let mn=9; const e=performance.now()+2600; await new Promise(r=>setTimeout(r,250)); while(performance.now()<e){ mn=Math.min(mn,window.rms()); await new Promise(r=>setTimeout(r,15)); } m.Music.stop(h); return mn; }); t('跨过循环点不断声', r>0.004, `最低 ${r.toFixed(4)}`); }
// ---- 三拍子
if(has.includes('c2_boss')){ await E(()=>window.go('c2_boss')); r=await E(()=>({bpb:window.__mf.cfg.bpb,bpm:window.__mf.cfg.bpm,sp:window.__mf.specials.slice(0,4).map(s=>[s.type,s.t0,s.t1])})); t('摆渡是三拍子,扫描落在小节线上', r.bpb===3&&r.sp.every(s=>Math.abs(s[1]/(180000/r.bpm)-Math.round(s[1]/(180000/r.bpm)))<0.01), JSON.stringify(r.sp.map(s=>Math.round(s[1]/(180000/r.bpm))))); }
if(has.includes('c1_boss')){ await E(()=>window.go('c1_boss')); r=await E(()=>({bpm:window.__mf.cfg.bpm,sp:window.__mf.specials.slice(0,8).map(s=>s.tHit)})); t('红线横扫落在小节线上', r.sp.length>5&&r.sp.every(x=>Math.abs(x/(240000/r.bpm)-Math.round(x/(240000/r.bpm)))<0.01), JSON.stringify(r.sp.map(x=>Math.round(x/(240000/r.bpm))))); }
// ---- 只放一遍的关:收尾已经排在曲末
for(const id of ['p4','c4_3','c3_escape']) if(has.includes(id)){ await E(id=>window.go(id),id); r=await E(id=>{ const m=window.__mf, h=m.trackH, T=m.Music.TRACKS[id], end=(T.introBeats+T.loopBeats)*60/T.bpm; return { once:h.once, st:!!h.sting, at:h.sting?h.sting.until-T.stingDur-h.zero-end:9, end, dead:m.escapeMode?m.escDur/1000:90 }; },id);
  t(`${id} 只放一遍,收尾正好接在曲末`, r.once&&r.st&&Math.abs(r.at)<0.01&&Math.abs(r.end-r.dead)<0.05, `曲长 ${r.end.toFixed(2)}s 关卡 ${r.dead.toFixed(2)}s`); }
await E(()=>window.__mf.exitToMenu()); await wait(200); t('穿梭中途退出:排好的收尾也取消', await E(()=>window.__mf.Music.stingLeft()===0));
// ---- 校准:A 段循环,血线到了在拍点上换 B 段
if(has.includes('c4_2')){ await E(()=>window.go('c4_2')); await wait(1200); r=await E(async()=>{ const m=window.__mf, a=m.trackH; const seg=m.segEndMs; const f0=a.file; const e0=m.levelMaxHP; m.setHP(0.19*e0); await new Promise(r=>setTimeout(r,900)); const b=m.trackH, beat=60/m.cfg.bpm; return { f0, f1:b.file, seg, off:Math.abs((b.zero-a.zero)/beat-Math.round((b.zero-a.zero)/beat))*beat*1000, chart:Math.abs((m.atkPassStartMs+27*4*beat*1000)-(b.zero*1000-m.t0+m.audioLeadMs())), seg2:m.segEndMs }; });
  t('校准:血线到了换成 B 段,落在拍点上', r.f0==='c4_2a'&&r.f1==='c4_2b'&&r.off<2&&r.seg2===null, `离拍 ${r.off.toFixed(1)} ms`); t('校准:谱面和 B 段同一刻起跳', r.chart<3, `差 ${r.chart.toFixed(1)} ms`); }
// ---- 敌人快倒下时跳进高潮段:落在乐句线上,谱面和音乐一起过去,不丢拍
if(has.includes('p1')){ await E(()=>window.go('p1')); await wait(1500);
  r=await E(async()=>{ const m=window.__mf, T=m.Music.TRACKS.p1, bar=240000/T.bpm; m.setHP(m.levelMaxHP*0.39); await new Promise(r=>setTimeout(r,120)); const h=m.trackH, cut=m.jumpAt, g=m.gameNow(), pre=h.prev; const wait=cut-g; let quiet=9, loud=0;
    while(m.gameNow()<cut+400){ const n=m.gameNow(); if(n>cut-140&&n<cut-60) quiet=Math.min(quiet,window.rms()); if(n>cut+60) loud=Math.max(loud,window.rms()); await new Promise(r=>setTimeout(r,8)); }
    const pos=m.songPosMs(cut+1)-1, zero=(h.zero*1000-m.t0+m.audioLeadMs()); await new Promise(r=>setTimeout(r,2600)); const beats=m.balls.filter(b=>b.tHit>cut).map(b=>(b.tHit-cut)/(bar/4)), chart=new Set(m.atkChart.map(a=>Math.round(a.tMs/(bar/4))));
    return { wait, unit:Math.abs(cut/(2*bar)-Math.round(cut/(2*bar))), pos:pos/bar, sync:Math.abs(zero-(cut-T.climax*bar)), quiet, loud, off:Math.max(0,...beats.map(x=>Math.abs(x-Math.round(x)))), inChart:beats.every(x=>chart.has(Math.round(x)+T.climax*4)), n:beats.length, first:Math.min(...beats) }; });
  t('跳进高潮段:落在两小节的乐句线上', r.unit<0.002&&Math.abs(r.pos-32)<0.01&&r.wait>0&&r.wait<4200, `等了 ${r.wait.toFixed(0)} ms,落在第 ${r.pos.toFixed(2)} 小节`); t('跳段前半拍收静,落点砸下来', r.quiet<r.loud*0.35, `${r.quiet.toFixed(3)} → ${r.loud.toFixed(3)}`); t('跳段后音乐和谱面对得上', r.sync<3&&r.off<0.01&&r.inChart&&r.n>0, `差 ${r.sync.toFixed(1)} ms,${r.n} 颗球`); }
if(has.includes('c2_boss')){ await E(()=>window.go('c2_boss')); await wait(800); r=await E(async()=>{ const m=window.__mf; m.setHP(m.levelMaxHP*0.3); await new Promise(r=>setTimeout(r,150)); const bar=180000/m.cfg.bpm; return { c:m.jumpAt/(4*bar), sp:m.specials.filter(s=>s.t0>m.jumpAt).map(s=>(s.t0-m.songRef.g+m.songRef.s)/bar).slice(0,3) }; }); t('摆渡跳段:四小节乐句线,扫描跟着重排', Math.abs(r.c-Math.round(r.c))<0.002&&r.sp.length>0&&r.sp.every(x=>Math.abs(x-Math.round(x))<0.01), JSON.stringify(r.sp.map(x=>+x.toFixed(2)))); }
// ---- 车轮战:第几波放第几段
if(has.includes('c3_1')){ await E(()=>window.go('c3_1')); await wait(900); r=await E(async()=>{ const m=window.__mf, bar=240000/m.cfg.bpm; m.onEnemyDown(m.gameNow()); await new Promise(r=>setTimeout(r,120)); const c=m.jumpAt, p=m.songRef.s/bar; while(m.gameNow()<c+200) await new Promise(r=>setTimeout(r,20)); m.onEnemyDown(m.gameNow()); await new Promise(r=>setTimeout(r,500)); return { wave:m.battleWave, p, q:m.songRef.s/bar, wait:c }; }); t('车轮战:换波 = 换到对应的段落', r.wave===3&&Math.abs(r.p-24)<0.01&&Math.abs(r.q-40)<0.01, `${r.p.toFixed(1)} → ${r.q.toFixed(1)} 小节`);
  r=await E(async()=>{ const m=window.__mf, bar=240000/m.cfg.bpm, ref=m.songRef; while(m.gameNow()<m.jumpAt+320) await new Promise(r=>setTimeout(r,20)); ref.s+= (55.0-m.songPosMs(m.gameNow())/bar)*bar; await new Promise(r=>setTimeout(r,400)); return { s:m.songRef.s/bar, a:m.jumpAt-m.gameNow() }; }); t('这一波没打完:段尾回到段首', Math.abs(r.s-40)<0.01, `回到第 ${r.s.toFixed(1)} 小节`); }
// ---- 训练与拔河
await E(()=>window.__mf.exitToMenu()); await E(()=>window.__mf.openTrainingMenu()); await wait(2600); t('训练选歌:光标停住放试听', (await E(()=>window.maxRms(900)))>0.004, await E(()=>window.__mf.Music.bedNow()));
r=await E(()=>window.__mf.gmenu.items.length); t('训练列表是全部曲目', r===has.filter(k=>k!=='title').length+1, `${r-1} 首`);
await E(()=>window.__mf.startTraining(1)); for(let k=0;k<100&&!(await E(()=>window.__mf.bgmReady));k++) await wait(100); await E(()=>window.__mf.enterGame()); await wait(900); t('训练里放成品录音', await E(()=>window.__mf.trackH&&window.__mf.trackH.file==='p1'));
if(has.includes('c4_2')){ await E(()=>window.__mf.exitToMenu()); const i=await E(()=>Object.keys(window.__mf.Music.TRACKS).filter(k=>k!=='title').indexOf('c4_2')); await E(i=>window.__mf.startTraining(i),i); for(let k=0;k<150&&!(await E(()=>window.__mf.bgmReady));k++) await wait(100); await E(()=>window.__mf.enterGame()); await wait(500);
  r=await E(()=>{ const m=window.__mf, h=m.trackH, p=h&&h.prev, bar=240/m.cfg.bpm; return { f:h&&h.file, p:p&&p.file, gap:p?(h.from-p.from)/bar:0, loop:m.midiSong.loopStartSec/bar }; }); t('训练里的校准:A 段放完接 B 段,之后只循环 B 段', r.f==='c4_2b'&&r.p==='c4_2a'&&Math.abs(r.gap-27)<0.001&&Math.abs(r.loop-28)<0.001, JSON.stringify(r)); }
await E(()=>window.__mf.exitToMenu()); await E(()=>window.__mf.duel.openDuelMenu()); await wait(300);
r=await E(async()=>{ const m=window.__mf, i=m.DUEL.list.findIndex(x=>x.kind==='midi'); await m.duel.duelPick(i); const ph=m.phase; m.duel.enterDuel(); await new Promise(r=>setTimeout(r,3500)); return { ph, phase:m.phase, h:!!m.trackH, rms:await window.maxRms(1500) }; }); t('拔河放内置曲有声音', r.phase==='duel'&&r.h&&r.rms>0.01, `rms ${r.rms.toFixed(3)}`);
r=await E(async()=>{ const m=window.__mf; m.duel.duelEnd(0,'time'); await new Promise(r=>setTimeout(r,300)); return m.Music.stingLeft(); }); t('拔河结束也有收尾', r>1);
await E(()=>window.__mf.exitToMenu()); await wait(300); t('音量设置', await E(()=>{ const m=window.__mf; m.cfg.musicVol=0.5; document.getElementById('cfgMusicVol').value=0.5; document.getElementById('cfgMusicVol').dispatchEvent(new Event('input')); return document.getElementById('vMusicVol').textContent==='50%'; }));
const errs=logs.filter(l=>!/GL Driver|gl_context|Permissions|LocalMusic|404/.test(l)); t('没有控制台错误', errs.length===0, errs.slice(0,4).join(' | '));
console.log(`\n${ok} ok, ${bad} failed`); await browser.close(); srv.close(); process.exit(bad?1:0);
