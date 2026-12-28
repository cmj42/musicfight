// 每一关的谱面统计:密度、最密/最疏的八小节、隔一拍的连击、最长空档 / chart statistics for every level
import { serve, launch, boot } from './smoke.mjs';
const only=(process.argv[2]||'').split(',').filter(Boolean);
const srv=await serve(); const { browser, page, logs }=await launch();
await boot(page); await page.evaluate(()=>window.__mf.disablePose());
const ids=await page.evaluate(()=>window.__mf.LEVELS.map(l=>l.id));
for(const [i,id] of ids.entries()){
  if(only.length && !only.includes(id)) continue;
  const r=await page.evaluate(async i=>{
    const m=window.__mf, lv=m.LEVELS[i]; m.exitToMenu(); await m.loadLevelBgm(lv.bgm); const pre=lv.pre; lv.pre=null; m.startLevel(i); lv.pre=pre;
    for(let k=0;k<400 && m.bgmReady===false;k++) await new Promise(r=>setTimeout(r,50)); await new Promise(r=>setTimeout(r,m.bgmReady===undefined?400:50));
    m.enterGame(); const beat=60000/m.cfg.bpm, c=m.escapeMode?m.escObs.map(o=>({tMs:o.tHit,lane:o.lane,hand:o.type})):m.atkChart, out={ bpm:m.cfg.bpm, bpb:m.cfg.bpb||4, n:c.length, dur:m.midiSong.durationSec, esc:m.escapeMode, spec:m.specials.length };
    const t=c.map(a=>a.tMs), g=t.slice(1).map((x,k)=>x-t[k]); out.off=Math.max(...t.map(x=>Math.abs(x/beat-Math.round(x/beat)))); out.gap=(t[t.length-1]-t[0])/(t.length-1); out.max=Math.max(...g)/beat; out.min=Math.min(...g)/beat;
    out.pairs=g.filter(x=>x<beat*1.5).length; let run=1,mr=1; for(const x of g){ run=x<beat*1.5?run+1:1; mr=Math.max(mr,run); } out.run=mr;
    const bar=beat*out.bpb, nb=Math.round(out.dur*1000/bar); out.bars=Array.from({length:nb},(_,b)=>t.filter(x=>x>=b*bar-1&&x<(b+1)*bar-1).length).join('');
    m.exitToMenu(); return out; }, i);
  console.log(`${id.padEnd(10)} ${String(r.bpm).padStart(6)} bpm ${r.bpb}/4 ${r.dur.toFixed(0).padStart(4)}s  n=${String(r.n).padStart(3)}  avg ${r.gap.toFixed(0)}ms  gap ${r.min.toFixed(2)}–${r.max.toFixed(1)} beats  1-beat pairs ${r.pairs} (${(100*r.pairs/r.n).toFixed(0)}%) longest run ${r.run}  off-grid ${r.off.toFixed(3)}${r.esc?' ESC':''}${r.spec?' sp'+r.spec:''}\n     ${r.bars}`);
}
const bad=logs.filter(l=>!/GL Driver|gl_context/.test(l)); console.log('console problems:',bad.length); bad.slice(0,12).forEach(l=>console.log(' ',l));
await browser.close(); srv.close();
