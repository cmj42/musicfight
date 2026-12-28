// Full story playthrough with the in-page bot. Usage: node test/playthrough.mjs [maxMinutes] [mode] [song]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, boot } from './smoke.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const maxMin = parseFloat(process.argv[2]||'25');
const mode = process.argv[3]||'story';
const song = parseInt(process.argv[4]||'0');
const srv = await serve();
const { browser, page, logs } = await launch();
const t0=Date.now();
await boot(page);
console.log('booted', Date.now()-t0, 'ms');
await page.evaluate(({mode,song})=>{ window.__botMode=mode; window.__botSong=song; window.__mf.disablePose(); Object.defineProperty(CanvasRenderingContext2D.prototype,'shadowBlur',{set(v){},get(){return 0}}); }, {mode,song});   // pose detection is pointless on a fake camera and drops headless FPS to ~1
await page.addScriptTag({ path: path.join(ROOT,'test','bot.js') });
let printed=0, lastShot=0;
const shots=[];
while(Date.now()-t0 < maxMin*60000){
  await page.waitForTimeout(1000);
  const st = await page.evaluate(()=>({ log:window.__botLog, done:window.__botState.done, phase:window.__mf.phase, level:window.__mf.currentLevel, hp:window.__mf.playerHP, ehp:window.__mf.enemyHP }));
  for(;printed<st.log.length;printed++) console.log(st.log[printed]);
  if(st.phase==='game' && Date.now()-lastShot>20000){ lastShot=Date.now(); const f=path.join(ROOT,'test',`shot_${String(shots.length).padStart(2,'0')}_${st.level}.png`); await page.screenshot({path:f}); shots.push(f); }
  if(st.done) break;
}
const final = await page.evaluate(()=>({ state:window.__botState, save:window.__mf.saveData, total:window.__mf.LEVELS.length }));
console.log('\n=== per-level results ===');
for(const [k,v] of Object.entries(final.state.perLevel)) console.log(k.padEnd(10), JSON.stringify(v));
console.log('cleared:', final.save.clearedLevels.length, '/', final.total, '; losses:', final.state.losses);
console.log('\n=== console errors/warnings (deduped) ===');
const seen=new Set(); for(const l of logs){ const k=l.replace(/\d+/g,'#'); if(seen.has(k)) continue; seen.add(k); if(!/GL Driver|gl_context/.test(l)) console.log(' ', l.slice(0,300)); }
fs.writeFileSync(path.join(ROOT,'test','last_run.json'), JSON.stringify({final, logs}, null, 1));
await browser.close(); srv.close();
