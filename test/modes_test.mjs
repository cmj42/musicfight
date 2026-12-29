// Battle modes, one fight each, played by the bot:  node test/modes_test.mjs [case ...]
//   assault + time limit (win / time up), timed defence, attack-defence alternation, and the same level with modes switched off.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve, launch, boot } from './smoke.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CASES = {
  p1:        { id:'p1',   acc:1,    expect:'win',  max:110 },                 // round 7: the prologue is classic counter-punching again
  c2_3_win:  { id:'c2_3', acc:1,    expect:'win',  max:75 },                  // assault with a time limit
  c2_3_slow: { id:'c2_3', acc:0.15, expect:'loss', max:90, min:65 },          // too few hits: the timer must end it at 70 s
  c2_3_off:  { id:'c2_3', acc:1,    expect:'win',  max:110, modes:false },    // modes off = classic counter-punching
  c1_3:      { id:'c1_3', acc:1,    expect:'scene',max:85, min:55, tut:true },// block tutorial first (fresh save), then timed defence: 60 s, then the story goes on
  c1_3_bad:  { id:'c1_3', acc:0.3,  expect:'loss', max:80 },                  // not blocking gets you killed
  c2_2:      { id:'c2_2', acc:1,    expect:'win',  max:110 },                 // atk first, 24 / 8
  c2_self:   { id:'c2_self', acc:1, expect:'win',  max:130 },                 // def 16 / atk 8
  c4_3:      { id:'c4_3', acc:1,    expect:'scene',max:115, min:85 },
};
const pick = process.argv.slice(2); const names = pick.length ? pick : Object.keys(CASES);
const srv = await serve(); let fail=0;
for (const name of names){
  const c = CASES[name]; const { browser, page, logs } = await launch(); await boot(page);
  await page.evaluate(({c})=>{ const M=window.__mf; M.disablePose(); window.__botAcc=c.acc; M.cfg.modes=c.modes!==false; M.saveData.guardTaught=!c.tut;
    Object.defineProperty(CanvasRenderingContext2D.prototype,'shadowBlur',{set(v){},get(){return 0}});
    const i=M.LEVELS.findIndex(l=>l.id===c.id); M.saveData.unlockedMax=Math.max(M.saveData.unlockedMax|0,i); M.startLevel(i); }, {c});
  await page.addScriptTag({ path: path.join(ROOT,'test','bot.js') });
  const t0=Date.now(); let res=null, tGame=0, seen={def:0,atk:0,cls:0}, shot=false;
  while(Date.now()-t0 < (c.max+60)*1000){
    await page.waitForTimeout(500);
    const st = await page.evaluate(()=>{ const M=window.__mf; return { phase:M.phase, win:M.win, hp:Math.round(M.playerHP), ehp:Math.round(M.enemyHP), stats:M.stats, modes:M.balls.map(b=>b.mode||'cls'), scene:M.scene&&M.scene.id, lvl:M.LEVELS[M.currentLevel].id }; });
    if(st.phase==='game'){ if(!tGame) tGame=Date.now(); for(const m of st.modes) seen[m]++; if(!shot && Date.now()-tGame>12000){ shot=true; await page.screenshot({path:path.join(ROOT,'test','shot_mode_'+name+'.png')}); } }
    else if(tGame){ res={ how: st.phase==='gameover' ? (st.win?'win':'loss') : (st.phase==='cutscene'?'scene':st.phase), sec:(Date.now()-tGame)/1000, hp:st.hp, ehp:st.ehp, stats:st.stats, scene:st.scene }; break; }
  }
  const ok = res && res.how===c.expect && res.sec<=c.max && (!c.min || res.sec>=c.min);
  if(!ok) fail++;
  const errs=logs.filter(l=>/pageerror|\[error\]/.test(l) && !/GL Driver|gl_context|favicon/.test(l));
  if(errs.length) fail++;
  console.log((ok?'ok  ':'FAIL'), name.padEnd(9), JSON.stringify(res), 'cues seen', JSON.stringify(seen), errs.length?('ERRORS '+errs.slice(0,3).join(' | ')):'');
  await browser.close();
}
srv.close(); console.log(fail?('FAILED '+fail):'all mode cases passed'); process.exit(fail?1:0);
