// Headless smoke test: load the game, press Start, reach the main menu, collect console errors.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.mid':'audio/midi','.json':'application/json'};
export function serve(port=+(process.env.PORT||8123)){
  const srv = http.createServer((req,res)=>{
    const u = decodeURIComponent(req.url.split('?')[0]);
    let p = path.join(ROOT, u==='/'?'/index.test.html':u);
    if(!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()){ res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, {'content-type': MIME[path.extname(p)]||'application/octet-stream', 'cache-control':'no-store'});
    fs.createReadStream(p).pipe(res);
  });
  return new Promise(r=>srv.listen(port, ()=>r(srv)));
}
export async function launch(){
  const browser = await chromium.launch({ headless:true, args:[
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required',
    '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport:{width:1280,height:720}, permissions:['camera'], ignoreHTTPSErrors:true });
  const page = await ctx.newPage();
  // Serve the MediaPipe bundle/wasm/models from the local vendor cache (the sandbox browser has no direct internet).
  const VENDOR = path.join(ROOT,'test','vendor');
  const fulfil = (route, file, type)=>{ if(!fs.existsSync(file)) return route.continue(); return route.fulfill({status:200, contentType:type, body:fs.readFileSync(file), headers:{'access-control-allow-origin':'*'}}); };
  await page.route(/cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@[^/]+\/(.*)$/, route=>{
    const rel = route.request().url().match(/tasks-vision@[^/]+\/([^?]*)/)[1];
    const f = path.join(VENDOR, rel);
    fulfil(route, f, rel.endsWith('.wasm')?'application/wasm':'text/javascript');
  });
  await page.route(/storage\.googleapis\.com\/mediapipe-models\/.*pose_landmarker_(lite|full).*\.task$/, route=>{
    const m = route.request().url().match(/pose_landmarker_(lite|full)/)[1];
    fulfil(route, path.join(VENDOR,'models',`pose_landmarker_${m}.task`), 'application/octet-stream');
  });
  const logs=[];
  page.on('console', m=>{ const t=m.type(); if(t==='error'||t==='warning') logs.push(`[${t}] ${m.text()}`); });
  page.on('pageerror', e=>logs.push('[pageerror] '+e.message));
  return { browser, page, logs };
}
export async function boot(page, url='http://localhost:'+(process.env.PORT||8123)+'/'){
  await page.goto(url);
  await page.click('#startBtn');
  await page.waitForFunction(()=>window.__mf && window.__mf.started, null, {timeout:120000});
}

if(import.meta.url===`file://${process.argv[1]}`){
  const srv = await serve();
  const { browser, page, logs } = await launch();
  const t0=Date.now();
  try{
    await boot(page);
    console.log('booted in', Date.now()-t0, 'ms; phase =', await page.evaluate(()=>window.__mf.phase));
    console.log('pose model:', await page.evaluate(()=>window.__mf.cfg.poseModel));
    await page.screenshot({path: path.join(ROOT,'test','shot_menu.png')});
  }catch(e){ console.log('BOOT FAILED:', e.message); await page.screenshot({path: path.join(ROOT,'test','shot_fail.png')}); console.log('err box:', await page.textContent('#err')); }
  console.log('console problems:', logs.length); for(const l of logs.slice(0,40)) console.log(' ', l);
  await browser.close(); srv.close();
}
