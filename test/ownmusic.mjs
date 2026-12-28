// Tests "load my music": beat analysis accuracy + chart alignment + a short training battle on the custom track.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { serve, launch, boot } from './smoke.mjs';
import { makeWav } from './make_wav.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const wav = path.join(ROOT,'test','loop130.wav');
const BPM=parseFloat(process.env.BPM||"130"), OFF=parseFloat(process.env.OFF||"137");
const hits = makeWav(wav, {bpm:BPM, offsetMs:OFF});
const srv = await serve(8125);
const { browser, page, logs } = await launch();
await boot(page, 'http://localhost:8125/');
await page.evaluate(()=>{ window.__mf.disablePose(); Object.defineProperty(CanvasRenderingContext2D.prototype,'shadowBlur',{set(v){},get(){return 0}}); });
const t0=Date.now();
await page.setInputFiles('#musicFile', wav);
await page.waitForFunction(()=>window.__mf.cfg && document.getElementById('musicName').textContent.includes('BPM'), null, {timeout:30000});
console.log('analysed in', Date.now()-t0, 'ms →', await page.textContent('#musicName'));
const an = await page.evaluate(()=>{ const M=window.__mf; return { usingSong:true, name:document.getElementById('musicName').textContent }; });
// start a training battle on it
await page.evaluate(()=>{ window.__mf.openTrainingMenu(); window.__mf.startTraining(1); });
await page.waitForTimeout(300);
await page.evaluate(()=>window.__mf.confirmReady());
await page.waitForFunction(()=>window.__mf.phase==='game', null, {timeout:20000});
const chart = await page.evaluate(()=>({ bpm:window.__mf.cfg.bpm, atk:window.__mf.atkChart.map(a=>a.tMs), approach:window.__mf.cfg.approach, gap:window.__mf.cfg.attackGap }));
console.log('cfg.bpm', chart.bpm.toFixed(2), '(true', BPM+')', 'approach', chart.approach, 'attackGap', chart.gap.toFixed(0), 'attacks', chart.atk.length);
// alignment: every attack should sit on a real kick/snare/hat hit (±30 ms)
const hitTimes = hits.map(h=>h.t*1000);
let maxErr=0, bad=0; for(const t of chart.atk){ let e=Infinity; for(const h of hitTimes) e=Math.min(e,Math.abs(h-t)); maxErr=Math.max(maxErr,e); if(e>30) bad++; }
console.log('alignment: max error', maxErr.toFixed(1), 'ms; attacks >30ms off a real hit:', bad, '/', chart.atk.length);
const strong = chart.atk.filter(t=>hits.some(h=>(h.kind==='kick'||h.kind==='snare') && Math.abs(h.t*1000-t)<30)).length;
console.log('attacks on kick/snare:', strong, '/', chart.atk.length);
// let the bot play 15 s
await page.evaluate(()=>{ window.__botMode='training'; });
await page.addScriptTag({ path: path.join(ROOT,'test','bot.js') });
await page.waitForTimeout(15000);
const st = await page.evaluate(()=>({ phase:window.__mf.phase, stats:window.__mf.stats, score:window.__mf.score, combo:window.__mf.combo, hp:window.__mf.playerHP, ehp:window.__mf.enemyHP, fps:window.__mf.fps }));
console.log('after 15 s:', JSON.stringify(st));
console.log('console:', logs.filter(l=>!/GL Driver|gl_context/.test(l)));
await page.screenshot({path: path.join(ROOT,'test','shot_ownmusic.png')});
await browser.close(); srv.close();
