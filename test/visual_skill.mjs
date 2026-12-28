import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, boot } from './smoke.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const srv = await serve(8128);
const { browser, page } = await launch();
await boot(page, 'http://localhost:8128/');
await page.evaluate(()=>{ const M=window.__mf; M.disablePose(); M.cfg.lang='en'; M.cfg.fxMode='high'; M.openTrainingMenu(); M.startTraining(1); });
await page.waitForTimeout(300); await page.evaluate(()=>window.__mf.confirmReady());
await page.waitForFunction(()=>window.__mf.phase==='game', null, {timeout:20000});
// make a skill ready immediately and open its window
await page.evaluate(()=>{ const M=window.__mf; M.skillState.available.B={def:M.SKILLS.tether, expires:M.gameNow()+14000}; const now=M.gameNow(); M.registerPunch('left','low',now,now); M.registerPunch('right','low',now,now); });
await page.waitForTimeout(400);
await page.screenshot({path: path.join(ROOT,'test','shot_skillwindow_en.png')});
await page.click('#gear'); await page.waitForTimeout(200);
await page.screenshot({path: path.join(ROOT,'test','shot_panel.png')});
console.log('phase', await page.evaluate(()=>window.__mf.phase), 'active', await page.evaluate(()=>!!window.__mf.skillState.active));
await browser.close(); srv.close();
