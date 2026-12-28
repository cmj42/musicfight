// Screenshot a mid-battle frame with full glow rendering for visual comparison. Usage: node test/visual.mjs <page> <out.png>
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, boot } from './smoke.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pageName=process.argv[2]||'index.test.html', out=process.argv[3]||'test/visual.png';
const srv = await serve(8126);
const { browser, page } = await launch();
await boot(page, 'http://localhost:8126/'+pageName);
await page.evaluate(()=>{ window.__mf.disablePose(); window.__mf.cfg.fxMode='high'; window.__mf.openTrainingMenu(); window.__mf.startTraining(1); });
await page.waitForTimeout(300); await page.evaluate(()=>window.__mf.confirmReady());
await page.waitForFunction(()=>window.__mf.phase==='game', null, {timeout:20000});
// fire a few punches for beams/particles, then freeze on a frame with balls in flight
await page.waitForTimeout(6000);
await page.evaluate(()=>{ const M=window.__mf, now=M.gameNow(); M.registerPunch('left','high',now,now); M.registerPunch('right','low',now,now); });
await page.waitForTimeout(120);
await page.screenshot({path: path.join(ROOT,out)});
console.log('fps', await page.evaluate(()=>window.__mf.fps.toFixed(1)), '→', out);
await browser.close(); srv.close();
