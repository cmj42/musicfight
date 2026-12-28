// Visual tour of the pixel layer: menus, cutscenes, a battle per chapter, both runner themes.
// Usage: node test/px_tour.mjs [outDir] [levels comma list]   (needs index.test.html: node test/make_test_page.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, boot } from './smoke.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = process.argv[2] || path.join(ROOT,'test','tour');
const LEVEL_IDS = (process.argv[3]||'p1,c1_1,c1_boss,c1_self,c2_1,c2_self,c3_1,c3_escape,c4_3,c4_boss').split(',');
fs.mkdirSync(OUT,{recursive:true});
const srv = await serve();
const { browser, page, logs } = await launch();
await boot(page);
await page.evaluate(()=>{ window.__mf.disablePose(); });
const snap = async (name)=>{ await page.screenshot({path:path.join(OUT,name+'.png')}); console.log('shot',name); };
const ev = (fn,arg)=>page.evaluate(fn,arg);
const wait = (ms)=>page.waitForTimeout(ms);
// in-page driver: perfect punches + escape lanes (same logic as bot.js), no menu automation
await ev(()=>{
  const M=window.__mf; let last=0;
  const punch=(h,l,t)=>{ const n=M.gameNow(); M.registerPunch(h,l,n,t==null?n:t); last=performance.now(); };
  const both=(l)=>{ const n=M.gameNow(); M.registerPunch('left',l,n,n); M.registerPunch('right',l,n,n); last=performance.now(); };
  window.__drive=true;
  setInterval(()=>{
    if(!window.__drive || M.phase!=='game' || M.pauseMenuOpen) return;
    const now=M.gameNow();
    if(M.escapeMode){ if(performance.now()-last<120) return;
      let next=null; for(const o of M.escObs){ if(o.resolved||o.smashed) continue; const d=o.tHit-now; if(d>-100&&d<900){ next=o; break; } }
      if(!next) return; const pl=M.playerLane, L=['high','mid','low'];
      if(next.type==='solid'){ if(next.tHit-now<1200) both('mid'); return; }
      const want=(next.type==='gap'||next.type==='mote')?next.lane:(pl===next.lane?(pl==='mid'?'high':'mid'):pl);
      if(want!==pl){ const di=L.indexOf(want)-L.indexOf(pl); both(di<0?'high':'low'); } return; }
    if(M.specials && M.specials.length){ for(const sp of M.specials){ if(sp.judged) continue;
      if(sp.type==='beam' && now>=sp.t0+80 && now<sp.tHit && !sp._d){ sp._d=true; M.simLean(sp.safe,900); }
      if(sp.type==='scan' && now>=sp.t0-60 && now<sp.t1+20) return; } }
    const ss=M.skillState;
    if(ss.active){ if(performance.now()-last<160) return; const ex=ss.active.skill.sequence[ss.active.index]; if(ex) punch(ex.hand,ex.lane); return; }
    if(!M.noSkills){ for(const s of ['A','B']){ const av=ss.available[s]; if(av&&av.def){ if(performance.now()-last<200) return; both(av.def.triggerLane); return; } } }
    const cal=M.cfg.calibration;
    for(const b of M.balls){ if(b.hit||b.missed) continue; const t=b.tHit-cal; if(now>=t-8){ if(Math.random()<0.08) { b._skip=true; continue; } if(b._skip) continue; punch(b.hand,b.lane,t); break; } }
  },16);
});
// ---- menus ----
await wait(800); await snap('00_menu');
await ev(()=>{ window.__mf.phase='settings'; }); await wait(400); await snap('01_settings');
await ev(()=>{ window.__mf.phase='loadmenu'; }); await wait(400); await snap('02_load');
await page.mouse.click(640, 130+58+26+36+30); await wait(400); await snap('03_levelselect');
await ev(()=>{ window.__mf.phase='menu'; window.__mf.doNewGame(); }); await wait(500); await snap('04_getset');
await ev(()=>window.__mf.confirmReady()); await wait(900); await snap('05_open_l0');
for(let i=0;i<2;i++){ await ev(()=>window.__mf.advanceScene()); } await wait(1200); await snap('06_open_l2');
await ev(()=>window.__mf.advanceScene()); await wait(1500); await snap('07_open_l3');
for(let i=0;i<7;i++){ await ev(()=>window.__mf.advanceScene()); } await wait(1500); await snap('08_open_alarm');
for(let i=0;i<3;i++){ await ev(()=>window.__mf.advanceScene()); } await wait(800);
console.log('phase after opening:', await ev(()=>window.__mf.phase));
await snap('09_tutorial');
await ev(()=>{ const M=window.__mf, g=M.TUTORIAL[M.tutStep]; const n=M.gameNow(); M.registerPunch(g.hand,g.lane,n,n); }); await wait(300); await snap('10_tutorial_hit');
await ev(()=>window.__mf.openStateMenu(()=>{ window.__mf.phase='menu'; })); await wait(400); await snap('11_state');
await ev(()=>window.__mf.closeStateMenu());
// ---- levels ----
for(const id of LEVEL_IDS){
  const idx = await ev((id)=>window.__mf.LEVELS.findIndex(l=>l.id===id), id);
  if(idx<0){ console.log('no level',id); continue; }
  await ev((idx)=>{ const M=window.__mf; M.saveData.unlockedMax=Math.max(M.saveData.unlockedMax|0,idx); M.startLevel(idx); }, idx);
  let tookPre=false, t0=Date.now(), gameAt=0, shots=0, sawReady=false;
  while(Date.now()-t0<90000){
    const st = await ev(()=>({ph:window.__mf.phase, idx:window.__mf.sceneIdx, n:window.__mf.scene?window.__mf.scene.data.lines.length:0}));
    if(st.ph==='cutscene'){ if(!tookPre && st.idx>=Math.min(2,st.n-1)){ await wait(900); await snap(id+'_a_pre'); tookPre=true; } await ev(()=>window.__mf.advanceScene()); await wait(120); continue; }
    if(st.ph==='menu_state'){ await ev(()=>window.__mf.closeStateMenu()); continue; }
    if(st.ph==='getset'){ await ev(()=>window.__mf.confirmReady()); continue; }
    if(st.ph==='getready'){ if(!sawReady){ sawReady=true; await wait(2600); await snap(id+'_b_ready'); } await wait(200); continue; }
    if(st.ph==='game'){ if(!gameAt) gameAt=Date.now(); const el=Date.now()-gameAt;
      const spx = await ev(()=>{ const M=window.__mf, n=M.gameNow(); for(const sp of (M.specials||[])){ if(sp.type==='beam' && n>=sp.tHit-450 && n<sp.tHit-50) return 'beam'; if(sp.type==='scan' && n>=sp.t0+600 && n<sp.t1-300) return 'scan'; if(sp.type==='beam' && n>=sp.tHit+20 && n<sp.tHit+250) return 'fire'; } return null; });
      if(spx && !globalThis['_sp_'+id+spx]){ globalThis['_sp_'+id+spx]=1; await snap(id+'_s_'+spx); }
      if(shots===0 && el>5000){ await snap(id+'_c_game1'); shots++; }
      else if(shots===1 && el>14000){ await snap(id+'_d_game2'); shots++; }
      else if(shots===2 && el>(process.env.LONG?46000:16000)){ await ev(()=>{ const M=window.__mf; if(M.escapeMode){ M.endGame(true); } else { M.endGame(true); } }); }
      await wait(250); continue; }
    if(st.ph==='gameover'){ await wait(500); await snap(id+'_e_over'); break; }
    await wait(200);
  }
}
console.log('\n=== console errors/warnings (deduped) ===');
const seen=new Set(); for(const l of logs){ const k=l.replace(/\d+/g,'#'); if(seen.has(k)) continue; seen.add(k); if(!/GL Driver|gl_context|GPU stall/.test(l)) console.log(' ', l.slice(0,300)); }
await browser.close(); srv.close();
