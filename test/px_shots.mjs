// Renders pixel-layer scenes in isolation (test/px_gallery.html) and saves screenshots.
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url));
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript','.woff2':'font/woff2','.mid':'audio/midi'};
const srv=http.createServer((req,res)=>{ const u=decodeURIComponent(req.url.split('?')[0]); const p=path.join(ROOT,u); if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end();return;} res.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'}); fs.createReadStream(p).pipe(res); });
await new Promise(r=>srv.listen(8124,r));
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader']}); const pg=await b.newPage({viewport:{width:1280,height:720}});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{ if(m.type()==='error') errs.push(m.text()); });
const OUT=process.env.OUT||'/tmp/pxshots'; fs.mkdirSync(OUT,{recursive:true});
const list=JSON.parse(process.argv[2]||'[]');
for(const [name,qs,wait] of list){
  await pg.goto('http://localhost:8124/test/px_gallery.html?'+qs);
  await pg.waitForTimeout(wait||1500);
  await pg.screenshot({path:path.join(OUT,name+'.png')});
}
console.log('errors:',errs.slice(0,10));
await b.close(); srv.close();
