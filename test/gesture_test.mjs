// Dialogue gesture checks: lenient both-hands-down swipe, dedupe, deferred "back", cross-then-relax guard.
import { serve, launch, boot } from './smoke.mjs';
const srv = await serve();
const { browser, page, logs } = await launch();
await boot(page);
await page.evaluate(()=>{ window.__mf.disablePose(); });
await page.waitForTimeout(2500);   // let the menu settle (title music is decoded right after boot; a stalled first frame made the first swipe look slow)
const res = await page.evaluate(async ()=>{
  const M=window.__mf, out=[], sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const body={cx:0.5, shoY:0.30, hipY:0.60, torso:0.30, shoW:0.2};
  const yAt=vy=>body.shoY+vy*body.torso;
  async function move(fromL,toL,fromR,toR,ms,opt={}){ const n=Math.max(2,Math.round(ms/33));
    for(let i=0;i<=n;i++){ const u=i/n; const L=M.hands.left, R=M.hands.right;
      L.fy=yAt(fromL+(toL-fromL)*u); R.fy=yAt(fromR+(toR-fromR)*u); L.vis=opt.visL??1; R.vis=opt.visR??1; M.updateSwipe(body); await sleep(33); } }
  function reset(scene){ M.playScene(scene||'after_tutorial'); M.sceneIdx=0; M.gest.act=null; M.gest.t=0; M.gest.lockDownT=0; M.gest.backAt=0; M.swipe.h.length=0; }
  async function settle(){ await move(0.9,0.9,0.9,0.9,250); }
  // 1) chest → waist, fast, both hands → next line
  reset(); await move(0.25,0.95,0.25,0.95,200); out.push(['fast both down advances', M.sceneIdx===1, M.sceneIdx]);
  // 2) the same motion again right away → deduped (one gesture = one line)
  await move(0.95,0.25,0.95,0.25,300); await move(0.25,0.95,0.25,0.95,200); out.push(['second swipe <750ms is ignored', M.sceneIdx===1, M.sceneIdx]);
  // 3) after a pause it works again
  await sleep(800); await move(0.95,0.25,0.95,0.25,300); await move(0.25,0.95,0.25,0.95,200); out.push(['swipe after pause advances', M.sceneIdx===2, M.sceneIdx]);
  // 4) hammer from above the head (start above the high line) counts
  reset(); await sleep(50); await move(-0.6,0.9,-0.6,0.9,220); out.push(['hammer from overhead advances', M.sceneIdx===1, M.sceneIdx]);
  // 5) wrists leaving the frame (low visibility) at the bottom still count
  reset(); await move(0.3,1.2,0.3,1.2,200,{visL:0.2,visR:0.2}); out.push(['low-visibility wrists still count', M.sceneIdx===1, M.sceneIdx]);
  // 6) slowly lowering the arms does not advance
  reset(); await move(0.25,1.0,0.25,1.0,1100); out.push(['slow lowering ignored', M.sceneIdx===0, M.sceneIdx]);
  // 7) only one hand → no advance, but its feedback dot lights
  reset(); await move(0.25,0.95,0.3,0.32,200); out.push(['one hand only ignored', M.sceneIdx===0 && !!M.gestFb.left, M.sceneIdx]);
  // 8) "up" (back) is deferred; a down within 0.45s cancels it (wind-up for a hammer)
  reset(); M.sceneIdx=2; M.menuGesture('up'); await sleep(150); await move(0.25,0.95,0.25,0.95,200); await sleep(600);
  out.push(['up then quick down = just next', M.sceneIdx===3, M.sceneIdx]);
  // 9) a lone "up" goes back after the delay
  reset(); M.sceneIdx=2; M.gest.act=null; M.menuGesture('up'); const mid=M.sceneIdx; await sleep(700); out.push(['lone up goes back (deferred)', mid===2 && M.sceneIdx===1, mid+'→'+M.sceneIdx]);
  // 10) cross (mid) then dropping the arms quickly → only the cross counts
  reset(); M.menuGesture('mid'); const afterMid=M.sceneIdx; await move(0.3,1.1,0.3,1.1,220); out.push(['cross then arm-drop = one step', afterMid===1 && M.sceneIdx===1, afterMid+'→'+M.sceneIdx]);
  // 11) relaxed punch path: a low punch that starts above the high line is accepted in cutscenes
  reset(); M.gest.lockDownT=0; const n=M.gameNow(); M.registerPunch('left','low',n,n); M.registerPunch('right','low',n,n); out.push(['double low punch advances', M.sceneIdx===1, M.sceneIdx]);
  return out;
});
let fail=0; for(const [name,ok,info] of res){ console.log((ok?'PASS':'FAIL')+'  '+name+'  ('+info+')'); if(!ok) fail++; }
for(const l of logs) if(!/GL Driver|gl_context|GPU stall/.test(l)) console.log(l);
console.log(fail?`${fail} FAILED`:'all gesture checks passed');
await browser.close(); srv.close(); process.exit(fail?1:0);
