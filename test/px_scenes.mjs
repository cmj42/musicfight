// Cutscene staging snapshots: jump to (scene, line) and capture after a delay — checks entrances/exits/down/remote.
// Usage: node test/px_scenes.mjs [outDir] "scene:line:ms,scene:line:ms,..."
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, boot } from './smoke.mjs';
const OUT = process.argv[2] || 'test/tour';
const LIST = (process.argv[3] || 'after_first1:0:900,after_first1:4:1800,after_first1:4:2600,after_first1:6:900,after_p1:10:1300,after_p2:6:2200,c1_after1:0:2400,c1_boss_post:1:900,c1_boss_post:22:1600,c2_after3:0:900,c2_after3:2:900,c3_after2:13:1400,c3_after3:3:900,c3_end:1:900,c4_rally:6:1700,p4_go:1:1200').split(',');
fs.mkdirSync(OUT,{recursive:true});
const srv = await serve();
const { browser, page, logs } = await launch();
await boot(page);
await page.evaluate(()=>{ window.__mf.disablePose(); });
for(const item of LIST){
  const [id,line,ms]=item.split(':');
  await page.evaluate(([id,line])=>{ const M=window.__mf; M.playScene(id); M.sceneIdx=+line; }, [id,line]);
  await page.waitForTimeout(+ms||1000);
  const f=path.join(OUT,`scene_${id}_${line}_${ms}.png`); await page.screenshot({path:f}); console.log('shot',f);
}
const seen=new Set(); for(const l of logs){ const k=l.replace(/\d+/g,'#'); if(seen.has(k)) continue; seen.add(k); if(!/GL Driver|gl_context|GPU stall/.test(l)) console.log(' ', l.slice(0,300)); }
await browser.close(); srv.close();
