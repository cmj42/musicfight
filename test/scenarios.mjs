// Targeted scenario checks: failure messages, save/continue, tab-hide pause, keyboard punches, own-music toggle.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { serve, launch, boot } from './smoke.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const srv = await serve(8127);
const results=[];
const check=(name, ok, info='')=>{ results.push({name,ok,info}); console.log((ok?'PASS':'FAIL')+'  '+name+(info?'  — '+info:'')); };

// 1) story.js syntax error → visible message on the start screen (no click needed)
{
  const { browser, page } = await launch();
  await page.route(/\/story\.js$/, route=>route.fulfill({status:200, contentType:'text/javascript', body:"export const SCENES={ x:{ lines:[{who:'hero', en:'isn't'}] } };"}));
  await page.goto('http://localhost:8127/');
  await page.waitForTimeout(5000);
  const err = await page.textContent('#err');
  check('syntax error in story.js is reported on the start screen', /脚本|Script/.test(err||''), (err||'').split('\n')[0].slice(0,90));
  await browser.close();
}
// 2) CDN unreachable → clicking Start shows a model-load failure instead of hanging
{
  const { browser, page } = await launch();
  await page.route(/cdn\.jsdelivr\.net|unpkg\.com/, route=>route.abort());
  await page.goto('http://localhost:8127/');
  await page.click('#startBtn');
  await page.waitForFunction(()=>document.getElementById('err').textContent.length>0, null, {timeout:30000}).catch(()=>{});
  const err = await page.textContent('#err');
  check('CDN failure → explicit error + retry button', /MediaPipe|模型/.test(err||'') && (await page.textContent('#startBtn')).includes('Retry'), (err||'').slice(0,80));
  await browser.close();
}
// 3) save / continue / language persistence / tab-hide pause / keyboard punches
{
  const { browser, page, logs } = await launch();
  await boot(page, 'http://localhost:8127/');
  await page.evaluate(()=>{ window.__mf.disablePose(); Object.defineProperty(CanvasRenderingContext2D.prototype,'shadowBlur',{set(v){},get(){return 0}}); });
  // simulate: cleared p0..p2, currently at p2 (cleared) → continue should be p3 (index 3)
  const cont = await page.evaluate(()=>{ const M=window.__mf; const sd=M.saveData; sd.clearedLevels=[0,1,2]; sd.unlockedMax=3; sd.lastLevel=2; M.cfg.lang='en'; M.persistSettings(); return null; });
  await page.evaluate(()=>{ const k='musicfight_save_v1', d=JSON.parse(localStorage.getItem(k)); const st=d.settings;   // 模拟第三轮的旧存档:判定参数还是旧默认值
    Object.assign(st,{triggerLevel:4.0,resetLevel:2.4,minGap:200,lineHigh:-0.32,lineLow:0.64,lineLeft:0.15,lineRight:0.3}); delete st.judgeV; delete st.judge; localStorage.setItem(k,JSON.stringify(d)); });
  await page.reload(); await page.click('#startBtn'); await page.waitForFunction(()=>window.__mf && window.__mf.started, null, {timeout:60000});
  await page.evaluate(()=>window.__mf.disablePose());
  const st = await page.evaluate(()=>({ lang:window.__mf.cfg.lang, cleared:window.__mf.saveData.clearedLevels, last:window.__mf.saveData.lastLevel }));
  check('settings + progress persist across reload', st.lang==='en' && st.cleared.length===3, JSON.stringify(st));
  const mig = await page.evaluate(()=>{ const c=window.__mf.cfg; return {trig:c.triggerLevel, gap:c.minGap, hi:c.lineHigh, lo:c.lineLow, L:c.lineLeft, R:c.lineRight, judge:c.judge}; });
  check('old default judgment settings upgrade to the round-4 defaults; custom values are kept', mig.trig===3.2 && mig.gap===110 && mig.hi===-0.2 && mig.lo===0.56 && mig.L===0.08 && mig.R===0.3 && mig.judge==='motion', JSON.stringify(mig));
  await page.evaluate(()=>{ window.__mf.phase='loadmenu'; });
  await page.waitForTimeout(300);
  await page.screenshot({path: path.join(ROOT,'test','shot_loadmenu_en.png')});
  // click the Continue button (first menu button) and see which level starts
  const lvl = await page.evaluate(async ()=>{ const M=window.__mf; const r=document.getElementById('game').getBoundingClientRect(); return null; });
  await page.mouse.click(640, 720*0.19+28);       // Continue button centre
  await page.waitForTimeout(300);
  await page.evaluate(()=>window.__mf.confirmReady());
  await page.waitForTimeout(500);
  const cur = await page.evaluate(()=>({ phase:window.__mf.phase, level:window.__mf.currentLevel, id:window.__mf.LEVELS[window.__mf.currentLevel].id }));
  check('Continue opens the first uncleared level (p3), not the cleared one', cur.level===3, JSON.stringify(cur));
  // go into the battle and test tab-hide pause + keyboard punches
  await page.evaluate(()=>{ const M=window.__mf; if(M.phase==='cutscene'){ while(M.phase==='cutscene') M.advanceScene(); } });
  await page.waitForFunction(()=>window.__mf.phase==='game', null, {timeout:20000});
  await page.evaluate(()=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(200);
  const paused = await page.evaluate(()=>window.__mf.pauseMenuOpen);
  check('hiding the tab opens the pause menu', paused===true);
  await page.evaluate(()=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); window.__mf.closePause(); window.__mf.cfg.keyPunch=true; });
  await page.waitForTimeout(200);
  // keyboard punch: wait for a ball, press its key on time
  const kb = await page.evaluate(async ()=>{
    const M=window.__mf, KEYMAP={left:{high:'KeyQ',mid:'KeyA',low:'KeyZ'},right:{high:'KeyP',mid:'KeyL',low:'KeyM'}};
    const t0=performance.now(); let b=null;
    while(performance.now()-t0<8000){ b=M.balls.find(x=>!x.hit&&!x.missed); if(b) break; await new Promise(r=>setTimeout(r,20)); }
    if(!b) return {ok:false, why:'no ball'};
    while(M.gameNow()<b.tHit-M.cfg.calibration-5) await new Promise(r=>setTimeout(r,5));
    window.dispatchEvent(new KeyboardEvent('keydown',{code:KEYMAP[b.hand][b.lane],bubbles:true}));
    await new Promise(r=>setTimeout(r,50));
    return {ok:b.hit===true, perfect:M.stats.perfect, combo:M.combo};
  });
  check('keyboard punch (debug) hits the orb through the normal judgment path', kb.ok===true, JSON.stringify(kb));
  // own music toggle buttons
  await page.evaluate(()=>{ window.__mf.exitToMenu(); });
  const wav = path.join(ROOT,'test','loop130.wav');
  if(fs.existsSync(wav)){
    await page.setInputFiles('#musicFile', wav);
    await page.waitForFunction(()=>document.getElementById('musicName').textContent.includes('BPM'), null, {timeout:30000});
    const vis1 = await page.evaluate(()=>document.getElementById('clearMusicBtn').style.display);
    await page.click('#gear'); await page.click('#clearMusicBtn');
    const after = await page.evaluate(()=>document.getElementById('musicName').textContent+' | '+document.getElementById('clearMusicBtn').style.display);
    check('own music: "back to built-in BGM" button appears and reverts', vis1==='block' && after.includes('内置') && after.endsWith('none'), after);
  }
  const errs=logs.filter(l=>!/GL Driver|gl_context/.test(l));
  check('no console errors during scenarios', errs.length===0, errs.slice(0,3).join(' | '));
  await browser.close();
}

// 4) cutscene skip (seen scenes only) applies grants; reset-save two-step button
{
  const { browser, page, logs } = await launch();
  await boot(page, 'http://localhost:8127/');
  await page.evaluate(()=>{ window.__mf.disablePose(); });
  const r1 = await page.evaluate(async ()=>{
    const M=window.__mf, key=(c)=>window.dispatchEvent(new KeyboardEvent('keydown',{code:c})), w=(ms)=>new Promise(r=>setTimeout(r,ms));
    M.startLevel(0);                                  // opening (not seen yet) → Esc opens the menu WITHOUT a skip item
    await w(100);
    key('Escape'); await w(80);
    const menu1 = M.pauseMenuOpen && M.gmenu ? M.gmenu.items.map(i=>i.label).join('|') : 'none';
    key('Escape'); await w(80);                       // Esc again = resume
    const resumed = !M.pauseMenuOpen && M.phase==='cutscene';
    M.saveData.seenScenes.push('opening');            // now it counts as seen → the menu offers "skip" → tutorial
    key('Escape'); await w(80); const menu2 = M.gmenu ? M.gmenu.items.map(i=>i.label).join('|') : 'none';
    key('ArrowDown'); key('Enter'); await w(120);
    return { menu1, resumed, menu2, after:M.phase };
  });
  check('Esc in a dialogue opens the menu; "skip" only for scenes already seen (opening → tutorial)', r1.menu1.split('|').length===2 && r1.resumed && r1.menu2.split('|').length===3 && r1.after==='tutorial', JSON.stringify(r1));
  const r1b = await page.evaluate(async ()=>{
    const M=window.__mf, key=(c)=>window.dispatchEvent(new KeyboardEvent('keydown',{code:c})), w=(ms)=>new Promise(r=>setTimeout(r,ms));
    key('Escape'); await w(80); const items=M.gmenu?M.gmenu.items.map(i=>i.label).join('|'):'none';   // tutorial → menu has "skip tutorial"
    key('ArrowDown'); key('Enter'); await w(120);
    return { items, after:M.phase };
  });
  check('Esc in the tutorial offers "skip tutorial"', /教学|tutorial/i.test(r1b.items) && r1b.after!=='tutorial', JSON.stringify(r1b));
  const r2 = await page.evaluate(async ()=>{
    const M=window.__mf; M.saveData.unlockedSkills=[]; M.saveData.seenScenes.push('c1_self_post');
    M.phase='menu'; M.startLevel(M.LEVELS.findIndex(l=>l.id==='c1_self'));                  // c1_self has pre-scene; we just want a scene with a grant:
    await new Promise(r=>setTimeout(r,50));
    // play the post scene directly (grant:'tether', next:'menu_state')
    M.phase='menu'; window.__mf.scene && null;
    return null;
  });
  const r3 = await page.evaluate(async ()=>{
    const M=window.__mf;
    // emulate proceedAfterWin for c1_self: post scene c1_self_post carries grant 'tether'
    M.saveData.unlockedSkills=[];
    M.startLevel(M.LEVELS.findIndex(l=>l.id==='c1_self')); await new Promise(r=>setTimeout(r,50));   // pre-scene c1_self_pre (unseen) is playing
    M.saveData.seenScenes.push('c1_self_pre');
    const skipKeys=async()=>{ for(const c of ['Escape','ArrowDown','Enter']){ window.dispatchEvent(new KeyboardEvent('keydown',{code:c})); await new Promise(r=>setTimeout(r,40)); } };
    await skipKeys();                                                   // Esc → menu → 跳过这段 → getready
    await new Promise(r=>setTimeout(r,50));
    const p1=M.phase;
    M.phase='gameover'; M.proceedAfterWin();                            // → c1_self_post (seen) → skip → grant → menu_state
    await new Promise(r=>setTimeout(r,50));
    await skipKeys();
    await new Promise(r=>setTimeout(r,80));
    return { p1, p2:M.phase, skills:M.saveData.unlockedSkills.slice(), eq:M.equippedSkills };
  });
  check('skipping a scene still applies its grant (tether unlocked + equipped)', r3.p1==='getready' && r3.p2==='menu_state' && r3.skills.includes('tether') && r3.eq.A==='tether', JSON.stringify(r3));
  // Esc during a battle → pause menu → 返回主菜单 (needs a confirm) → main menu
  const r4 = await page.evaluate(async ()=>{
    const M=window.__mf, key=(c)=>window.dispatchEvent(new KeyboardEvent('keydown',{code:c})), w=(ms)=>new Promise(r=>setTimeout(r,ms));
    M.closeStateMenu(); M.startLevel(M.LEVELS.findIndex(l=>l.id==='p1'));
    for(let i=0;i<200 && M.phase!=='game';i++){ if(M.phase==='cutscene') M.advanceScene(); if(M.phase==='getset') M.confirmReady(); if(M.phase==='getready' && i===20){ key('Escape'); await w(60); const gr=M.pauseMenuOpen; key('Escape'); await w(60); window.__grPause=gr&&!M.pauseMenuOpen; } await w(80); }
    const inGame=M.phase==='game'; await w(300);
    key('Escape'); await w(80); const open=M.pauseMenuOpen, frozen=M.gameNow(); await w(300); const still=Math.abs(M.gameNow()-frozen)<5;
    key('ArrowDown'); key('ArrowDown'); key('Enter'); await w(60); const confirm=M.gmenu&&M.gmenu.confirm; key('Enter'); await w(150);
    return { gr:!!window.__grPause, inGame, open, still, confirm, after:M.phase };
  });
  check('Esc pauses a battle (clock frozen) and can exit to the main menu', r4.inGame && r4.open && r4.still && r4.confirm && r4.after==='menu' && r4.gr, JSON.stringify(r4));
  // reset save: two clicks within 4 s on the Debug Settings screen
  await page.evaluate(()=>{ const M=window.__mf; M.closeStateMenu(); M.phase='settings'; M.saveData.clearedLevels=[0,1]; M.saveData.unlockedMax=2; });
  await page.waitForTimeout(200);
  const resetY = await page.evaluate(()=>window.__mf.cfg.art==='classic'?443:(window.__mf.cfg.bigText!==false?585:533));   // 像素画面的设置页:重置按钮在「存档」一栏(y≈502–564)
  await page.mouse.click(640, resetY); await page.waitForTimeout(150);
  const armed = await page.evaluate(()=>window.__mf.saveData.clearedLevels.length);
  await page.mouse.click(640, resetY); await page.waitForTimeout(150);
  const after = await page.evaluate(()=>({ cleared:window.__mf.saveData.clearedLevels.length, lang:window.__mf.cfg.lang, ls:JSON.parse(localStorage.getItem('musicfight_save_v1')).clearedLevels.length }));
  check('reset-save needs two clicks and then wipes progress (keeps settings)', armed===2 && after.cleared===0 && after.ls===0, JSON.stringify({armed, after}));
  await page.screenshot({path: path.join(ROOT,'test','shot_settings.png')});
  const errs=logs.filter(l=>!/GL Driver|gl_context/.test(l));
  check('no console errors (skip/reset)', errs.length===0, errs.slice(0,3).join(' | '));
  await browser.close();
}
srv.close();
console.log('\n'+results.filter(r=>r.ok).length+'/'+results.length+' passed');
