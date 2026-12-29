// Balance sheet for the battle modes: for every level, how many cues fall into attack / defence phases and what that means
// for fight length (HP fights), for the time limit (assault fights) and for the timed defence fights.
// Usage: node test/mode_stats.mjs [levelId ...]
import { serve, launch, boot } from './smoke.mjs';
const only = process.argv.slice(2);
const srv = await serve(); const { browser, page } = await launch(); await boot(page);
await page.evaluate(()=>{ window.__mf.disablePose(); });
const ids = await page.evaluate(()=>window.__mf.LEVELS.map(l=>l.id));
console.log('level      mode            cues/min  atk-share  full-kill(s)@100%  @70%   note');
for (const id of ids){
  if (only.length && !only.includes(id)) continue;
  const r = await page.evaluate(async (id)=>{
    const M=window.__mf, i=M.LEVELS.findIndex(l=>l.id===id), lv=M.LEVELS[i];
    if(lv.escape) return {skip:'runner'};
    M.saveData.unlockedMax=Math.max(M.saveData.unlockedMax|0,i); M.saveData.guardTaught=true; M.startLevel(i);     // go all the way into the fight: the chart is built once this level's music is in
    for(let k=0;k<900 && M.phase!=='game';k++){ if(M.phase==='cutscene') M.advanceScene(); if(M.phase==='getset') M.confirmReady(); await new Promise(r=>setTimeout(r,50)); }
    if(M.phase!=='game') return {skip:'did not reach the fight ('+M.phase+')'};
    const ch=M.atkChart.map(a=>a.tMs), ms=M.midiSong, beat=60000/M.cfg.bpm, lead=beat*4;
    const loopMs=(ms.loopStartSec||0)*1000, dur=(ms.durationSec||ms.duration||0)*1000 || (ch[ch.length-1]+beat*4);
    const A=lv.alt||null, only=A&&A.only, seq=(A&&A.first==='atk')?['atk','def']:['def','atk'], dB=(A&&(A.def||A.beats))||16, aB=(A&&(A.atk||A.beats))||16, len=seq.map(m=>m==='def'?dB:aB);
    const phase=t=>{ if(!A) return {mode:'cls',pos:9}; const k=Math.max(0,t-lead); if(only) return {mode:only,pos:k/beat}; const cyc=(len[0]+len[1])*beat, c=Math.floor(k/cyc), sec=(k-c*cyc)>=len[0]*beat; return {mode:seq[sec?1:0], pos:(k-c*cyc-(sec?len[0]*beat:0))/beat}; };
    // unroll the chart over 4 minutes: first pass, then loop passes
    const hits=[]; let base=0, pass=0;
    while(base<240000 && pass<12){ for(const t of ch){ if(pass>0 && t<loopMs) continue; const th=base+t-(pass>0?loopMs:0); if(th>=lead && th<240000) hits.push(th); } base+= (pass===0?dur:dur-loopMs); pass++; }
    const ev=hits.map(t=>({t, ...phase(t)})).filter(e=>!(A && e.pos<2));
    const atk=ev.filter(e=>e.mode!=='def'), def=ev.filter(e=>e.mode==='def');
    const kill=(acc)=>{ let hp=((A&&lv.altHP)||lv.enemyHP)*(lv.phases&&!lv.abortFromStart?lv.phases:1), dmg=0; const per=(A?1:0)+(acc>=1?3:2.45); for(const e of atk){ dmg+=per*acc; if(dmg>=hp) return e.t/1000; } return null; };
    const out={ mode: !A?'classic':only?('only-'+only):('alt '+seq[0]+' '+len[0]+'/'+len[1]), cpm: Math.round(ev.filter(e=>e.t<120000).length/2), share: atk.length/Math.max(1,ev.length), k100:kill(1), k70:kill(0.7), k50:kill(0.5), note:'' };
    if(lv.limit){ const n=atk.filter(e=>e.t<=lv.limit*1000).length; out.note='limit '+lv.limit+'s: '+n+' cues, max dmg '+(n*4)+' vs HP '+(lv.altHP||lv.enemyHP)+' → need '+Math.round(100*(lv.altHP||lv.enemyHP)/(n*3.45))+'% hits'; }
    if(lv.abortFromStart){ const n=def.filter(e=>e.t<=lv.abortAfterMs).length, a2=atk.filter(e=>e.t<=lv.abortAfterMs).length; out.note='hold '+lv.abortAfterMs/1000+'s: '+n+' blocks'+(a2?(', '+a2+' punches'):'')+'; player HP 100, miss dmg ?'; }
    M.exitToMenu && M.exitToMenu();
    await new Promise(r=>setTimeout(r,500));
    return out; }, id);
  if(r.skip){ console.log(id.padEnd(10), r.skip); continue; }
  const f=v=>v==null?'  —  ':String(Math.round(v)).padStart(4)+' ';
  console.log(id.padEnd(10), r.mode.padEnd(15), String(r.cpm).padStart(5), '   ', (100*r.share).toFixed(0).padStart(4)+'%', '     ', f(r.k100), '           ', f(r.k70), ' ', r.note);
}
await browser.close(); srv.close();
