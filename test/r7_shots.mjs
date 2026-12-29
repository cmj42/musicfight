// Round-7 visual checks: tutorial demo figure, block tutorial, lane cues, phase-switch banner, large dialogue text.
import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve, launch, boot } from './smoke.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), OUT=process.env.OUT||path.join(ROOT,'test');
const want=process.argv.slice(2); const on=n=>!want.length||want.includes(n);
const srv=await serve(); const errs=[];
async function open(){ const o=await launch(); await boot(o.page); await o.page.evaluate(()=>{ const M=window.__mf; M.disablePose(); Object.defineProperty(CanvasRenderingContext2D.prototype,'shadowBlur',{set(v){},get(){return 0}}); }); return o; }
const shot=(page,n)=>page.screenshot({path:path.join(OUT,'r7_'+n+'.png')});
const lvl=(page,id,extra)=>page.evaluate(({id,extra})=>{ const M=window.__mf; Object.assign(M.cfg,extra||{}); const i=M.LEVELS.findIndex(l=>l.id===id); M.saveData.unlockedMax=Math.max(M.saveData.unlockedMax|0,i); M.startLevel(i); },{id,extra});
const waitGame=(page,ms)=>page.waitForFunction((ms)=>window.__mf.phase==='game' && window.__mf.gameNow()>=ms, ms, {timeout:120000, polling:30});
if(on('tut')){ const {browser,page,logs}=await open();
  await page.evaluate(()=>{ const M=window.__mf; M.tutReset(); M.phase='tutorial'; }); await page.waitForTimeout(900); await shot(page,'tut_punch_a');
  await page.waitForTimeout(350); await shot(page,'tut_punch_b');
  await page.evaluate(()=>{ const M=window.__mf; M.saveData.guardTaught=false; M.tutReset(M.TUT_BLOCK); M.phase='tutorial'; M.hands.left.zone='high'; }); await page.waitForTimeout(300); await shot(page,'tut_block');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
if(on('def')){ const {browser,page,logs}=await open();
  await page.evaluate(()=>{ window.__mf.saveData.guardTaught=false; }); await lvl(page,'c1_3'); await page.waitForTimeout(400);
  const ph=await page.evaluate(()=>window.__mf.phase); console.log('c1_3 first phase:',ph);
  await page.addScriptTag({ path: path.join(ROOT,'test','bot.js') });
  await waitGame(page,9000); await shot(page,'def_lane'); const g=await page.evaluate(()=>window.__mf.saveData.guardTaught); console.log('guardTaught after tutorial:',g);
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
if(on('classic')){ for(const cue of ['lane','arc']){ const {browser,page,logs}=await open();
  await lvl(page,'p1',{cuePath:cue}); await page.waitForTimeout(300); console.log('p1 alt?', await page.evaluate(()=>window.__mf.balls.length));
  await waitGame(page,7600); await shot(page,'classic_'+cue); await page.waitForTimeout(260); await shot(page,'classic_'+cue+'_b');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); } }
if(on('alt')){ const {browser,page,logs}=await open();
  await page.evaluate(()=>{ window.__mf.saveData.guardTaught=true; }); await lvl(page,'c2_2'); await page.addScriptTag({ path: path.join(ROOT,'test','bot.js') });
  const bt=60000/150; await waitGame(page,bt*21.4); await shot(page,'alt_soon'); await waitGame(page,bt*24+350); await shot(page,'alt_banner_def');
  await waitGame(page,bt*32+350); await shot(page,'alt_banner_atk');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
if(on('talk')){ const {browser,page,logs}=await open();
  await page.evaluate(()=>{ const M=window.__mf; M.playScene('c1_boss_pre'); }); await page.waitForTimeout(2600); await shot(page,'talk');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
if(on('skill')){ const {browser,page,logs}=await open();
  await page.evaluate(()=>{ window.__mf.saveData.guardTaught=true; }); await lvl(page,'c2_1'); await page.waitForTimeout(300);
  for(let i=0;i<40;i++){ const ph=await page.evaluate(()=>{ const M=window.__mf; if(M.phase==='cutscene') M.advanceScene(); if(M.phase==='getset') M.confirmReady(); return M.phase; }); if(ph==='getready'||ph==='game') break; await page.waitForTimeout(250); }
  await waitGame(page,3000);
  await page.evaluate(()=>{ const M=window.__mf; M.skillState.available.A={def:M.SKILLS.tether, expires:M.gameNow()+20000}; }); await page.waitForTimeout(500); await shot(page,'skill_ready');
  const before=await page.evaluate(()=>{ const M=window.__mf; M.playerHP=40; return M.playerHP; });
  await page.evaluate(()=>{ const M=window.__mf; M.registerPunch('left','low',M.gameNow()); M.registerPunch('right','low',M.gameNow()); }); await page.waitForTimeout(400);
  console.log('skill one-step: hp', before, '->', await page.evaluate(()=>Math.round(window.__mf.playerHP)), 'active', await page.evaluate(()=>!!window.__mf.skillState.active)); await shot(page,'skill_fired');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
if(on('menus')){ const {browser,page,logs}=await open(); const ph=async(p,n,pre)=>{ await page.evaluate(({p,pre})=>{ const M=window.__mf; if(pre) eval(pre); if(p) M.phase=p; },{p,pre}); await page.waitForTimeout(350); await shot(page,n); };
  await page.evaluate(()=>{ const M=window.__mf; M.saveData.unlockedMax=24; M.saveData.clearedLevels=[0,1,2,3,4,5,6,7,8,9,10]; M.saveData.guardTaught=true; });
  await ph('menu','m_menu'); await ph('loadmenu','m_load'); await ph('levelselect','m_levels','M.selectedChapter=2'); await ph('settings','m_settings');
  await ph(null,'m_state','M.openStateMenu()'); await ph(null,'m_duel','M.r7OpenDuel()'); await ph('getset','m_getset');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
if(on('end')){ const {browser,page,logs}=await open();
  await page.evaluate(()=>{ window.__mf.saveData.guardTaught=true; }); await lvl(page,'c1_1'); await page.addScriptTag({ path: path.join(ROOT,'test','bot.js') });
  await waitGame(page,9000); await page.evaluate(()=>{ window.__botOff=true; window.__mf.openPauseMenu(); }); await page.waitForTimeout(400); await shot(page,'m_pause');
  await page.evaluate(()=>{ const M=window.__mf; M.r7ClosePause(); M.endGame(false); }); await page.waitForTimeout(900); await shot(page,'m_end');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
if(on('run')){ const {browser,page,logs}=await open();
  await lvl(page,'p4'); await page.addScriptTag({ path: path.join(ROOT,'test','bot.js') }); await waitGame(page,1500); await shot(page,'m_run_a'); await waitGame(page,4500); await shot(page,'m_run_b');
  errs.push(...logs.filter(l=>!/GL Driver|ReadPixels|OpenGL error/.test(l))); await browser.close(); }
console.log(errs.length?('ERRORS:\n'+errs.slice(0,12).join('\n')):'no console errors'); srv.close(); process.exit(0);
