/* =====================================================================
   pixel.js — MusicFight 像素画面层 / pixel-art render layer
   ---------------------------------------------------------------------
   · 世界层 320×180:先用普通 canvas 画(渐变/光晕/3D 平面着色/骨骼小人),
     再整帧量化到 50 色调色板(Oklab 最近色 + 4×4 有序抖动)、加泛光,
     整数 4× 放大到游戏画布 1280×720,最后叠 CRT 扫描线与暗角。
   · UI 层直接画在 1280×720 画布上:像素字体 Fusion Pixel 12px(OFL),
     只用 12 的整数倍字号 → 每个字形像素都落在整像素上,永远清晰。
   · 这里只负责「画」。游戏状态全部在 index.html,每帧把只读的 view 对象传进来;
     本模块只保存纯视觉状态(粒子、披风物理、缓存的背景)。
   · 不引用任何游戏变量;删掉本文件 + index.html 里 renderPixel 一段即回到经典画面。
   ===================================================================== */
export const W = 320, H = 180, K = 4, CW = W*K, CH = H*K;
const RM = !!(typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
export const clamp = (v,a,b) => v<a?a:v>b?b:v;
export const lerp = (a,b,t) => a+(b-a)*t;
export const easeOut = t => 1-(1-t)*(1-t);
export const easeIn = t => t*t;
export const easeIO = t => t<0.5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2;
export function mulberry(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export function hash2(x,y,s){ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul((s||0)|0,982451653))|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; }
function hexRgb(h){ const n=parseInt(h.slice(1),16); return [n>>16&255, n>>8&255, n&255]; }
export const rgba = (h,a) => { const c=hexRgb(h); return 'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')'; };
function mk(wd,ht){ const c=document.createElement('canvas'); c.width=Math.max(1,wd|0); c.height=Math.max(1,ht|0); return c; }
// 世界层的所有离屏画布都放在 CPU 上(willReadFrequently):它们之间互相 drawImage、最后整帧读像素量化,
// 留在 CPU 就不会有 GPU⇄CPU 来回回读(那是集显上掉帧的元凶)。只有最终结果上传一次到主画布。
function mkc(wd,ht){ const c=mk(wd,ht); c.getContext('2d',{willReadFrequently:true}); return c; }

/* ---------------- 调色板 palette: 50 colours in 8 ramps ---------------- */
export const PH = {
  n:['#05040c','#0b0a1a','#121029','#1a1638','#231d4a','#2e255e','#3b2e73'],   // night indigo
  v:['#4a3a8c','#5f48a6','#7a58bf','#9a6bd4','#bd84e3','#dca6f0'],             // violet / orchid
  m:['#5a1a4e','#9a2468','#d8327e','#ff5c9d','#ff9ec4','#ffd3e4'],             // magenta  (right hand)
  c:['#0c2a48','#114c78','#157fb0','#1fb8e0','#5fe0ff','#c4f6ff'],             // cyan     (left hand)
  g:['#3a2018','#6e3a1e','#b0602a','#e8913a','#ffc15e','#ffe4a0','#fff6de'],   // gold / amber / cream
  p:['#4e2448','#86385a','#c2566a','#f08a7a','#ffb59a','#ffd9c2'],             // dusk peach
  t:['#113636','#1d625c','#2f9c86','#5fd6a8','#b4ffd8'],                       // mint
  y:['#23212f','#3e3b52','#5f5c78','#87849f','#b2afc8','#dddbeb','#ffffff']    // cool greys
};
const PAL_HEX = [].concat(PH.n,PH.v,PH.m,PH.c,PH.g,PH.p,PH.t,PH.y);
const PAL = PAL_HEX.map(hexRgb);
export const SIG = {
  L:{ c:PH.c[3], l:PH.c[4], w:PH.c[5], d:PH.c[1], dd:PH.c[0], ramp:[PH.c[0],PH.c[1],PH.c[2],PH.c[3],PH.c[4],PH.c[5]] },
  R:{ c:PH.m[3], l:PH.m[4], w:PH.m[5], d:PH.m[1], dd:PH.m[0], ramp:[PH.m[0],PH.m[1],PH.m[2],PH.m[3],PH.m[4],PH.m[5]] }
};
// 技能音色 = 颜色(主角披风上的印记、技能胶囊、技能窗都用它)
const SKC = { tether:PH.t[3], pyre:PH.g[3], ember:PH.g[5], denoise:PH.v[4], severance:PH.m[4], effigy:PH.c[4] };
export function skillColor(id){ return SKC[id] || PH.g[5]; }
// UI 语义色(代替旧 CSS 变量)
export const UC = { txt:PH.y[6], dim:PH.y[4], mute:PH.y[3], gold:PH.g[5], goldD:PH.g[3], red:PH.m[3], redL:PH.m[4], green:PH.t[3], cyan:PH.c[4], mag:PH.m[4], frag:PH.c[4], violet:PH.v[4], ink:PH.n[0], panel:PH.n[1], edge:PH.v[3] };
export function uiCol(v){
  switch(v){ case '--gold': return UC.gold; case '--green': return UC.green; case '--red': return UC.red; case '--blue': return UC.cyan;
    case '--dim': return UC.dim; case '#7fe0ff': return UC.frag; default: return (v && v[0]==='#') ? v : UC.txt; }
}

function lin(c){ c/=255; return c<=0.04045 ? c/12.92 : Math.pow((c+0.055)/1.055,2.4); }
function oklab(r,g,b){
  const R=lin(r), G=lin(g), B=lin(b);
  const l=Math.cbrt(0.4122214708*R+0.5363325363*G+0.0514459929*B);
  const m=Math.cbrt(0.2119034982*R+0.6806995451*G+0.1073969566*B);
  const s=Math.cbrt(0.0883024619*R+0.2817188376*G+0.6299787005*B);
  return [0.2104542553*l+0.7936177850*m-0.0040720468*s, 1.9779984951*l-2.4285922050*m+0.4505937099*s, 0.0259040371*l+0.7827717662*m-0.8086757660*s];
}
const PLAB = PAL.map(c => oklab(c[0],c[1],c[2]));
const LUT = new Uint8Array(32768);
(function buildLUT(){
  for(let r=0;r<32;r++) for(let g=0;g<32;g++) for(let b=0;b<32;b++){
    const L=oklab(r*8+4,g*8+4,b*8+4); let bi=0, bd=1e9;
    for(let k=0;k<PLAB.length;k++){ const q=PLAB[k], dl=(L[0]-q[0])*1.35, da=L[1]-q[1], db=L[2]-q[2], d=dl*dl+da*da+db*db; if(d<bd){ bd=d; bi=k; } }
    LUT[(r<<10)|(g<<5)|b]=bi;
  }
})();
const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v => (v+0.5)/16-0.5);
const GREY = PH.y.map(hexRgb);
// 画面参数(每个场景自己设):dither 强度 / 遗忘灰化前沿 / 泛光阈值与强度 / CRT
export const Q = { spread:24, greyX:-1, bloomT:190, bloom:0.55, crt:true, lowFx:false };

/* ---------------- 世界缓冲 + 显示 world buffer & display ---------------- */
const wb = mkc(W,H), WX = wb.getContext('2d');
const bb = mkc(W,H), BX = bb.getContext('2d');
const brightImg = BX.createImageData(W,H);
const bs1 = mkc(80,45), B1 = bs1.getContext('2d');
const bs2 = mkc(40,23), B2 = bs2.getContext('2d');
let MC = null, crtC = null, inited = false;
const bloomC = mkc(80,45), BLC = bloomC.getContext('2d');
export function init(mainCtx){
  MC = mainCtx;
  if(inited) return; inited=true;
  // CRT:扫描线 + 暗角一次性烤进一张叠加图(每帧只画一次)
  crtC = mk(CW,CH); const vx=crtC.getContext('2d');
  const sp = mk(1,K), sx = sp.getContext('2d');
  sx.fillStyle='rgba(0,0,0,0.22)'; sx.fillRect(0,K-1,1,1);
  sx.fillStyle='rgba(0,0,0,0.08)'; sx.fillRect(0,K-2,1,1);
  vx.fillStyle=vx.createPattern(sp,'repeat'); vx.fillRect(0,0,CW,CH);
  const gr = vx.createRadialGradient(CW/2,CH/2,CH*0.42,CW/2,CH/2,CW*0.62);
  gr.addColorStop(0,'rgba(0,0,0,0)'); gr.addColorStop(1,'rgba(0,0,0,0.5)');
  vx.fillStyle=gr; vx.fillRect(0,0,CW,CH);
  loadFont();
  // 背景天空预热(避免进关第一帧卡一下)
  const keys=['city','intranet','slum','ruins','rebelnet','raincam','mind']; let i=0;
  const step=()=>{ if(i<keys.length){ try{ skyCanvas(keys[i++]); }catch(e){} setTimeout(step,120); } };
  setTimeout(step,300);
}
function quantize(){
  const img=WX.getImageData(0,0,W,H), d=img.data, bd=brightImg.data;
  const sp=Q.spread, gx=Q.greyX, bt=Q.bloomT, doBloom=Q.bloom>0 && !Q.lowFx;
  for(let y=0,i=0;y<H;y++){
    const by=(y&3)<<2;
    for(let x=0;x<W;x++,i+=4){
      let r=d[i], g=d[i+1], b=d[i+2];
      const t=BAYER[by|(x&3)];
      if(gx>0 && x<gx+t*14){
        let l=(r*0.3+g*0.59+b*0.11)/255*6+t*0.9; l=l<0?0:l>6?6:l; const c=GREY[Math.round(l)]; r=c[0]; g=c[1]; b=c[2];
      } else {
        const e=PAL[LUT[((r>>3)<<10)|((g>>3)<<5)|(b>>3)]];
        if(e[0]!==r || e[1]!==g || e[2]!==b){
          const o=t*sp; let rr=r+o, gg=g+o, b2=b+o;
          rr=rr<0?0:rr>255?255:rr; gg=gg<0?0:gg>255?255:gg; b2=b2<0?0:b2>255?255:b2;
          const c=PAL[LUT[((rr>>3)<<10)|((gg>>3)<<5)|(b2>>3)]]; r=c[0]; g=c[1]; b=c[2];
        }
      }
      d[i]=r; d[i+1]=g; d[i+2]=b; d[i+3]=255;
      if(doBloom){ const mx=r>g?(r>b?r:b):(g>b?g:b);
        if(mx>=bt){ bd[i]=r; bd[i+1]=g; bd[i+2]=b; } else { bd[i]=0; bd[i+1]=0; bd[i+2]=0; } bd[i+3]=255; }
    }
  }
  WX.putImageData(img,0,0); if(doBloom) BX.putImageData(brightImg,0,0);
}
export const FX = { shT:0, shP:0, glT:0, flT:0, flD:1, flC:'#fff',
  shake(px,ms){ if(RM) return; const t=performance.now(); if(t+ms>this.shT || px>this.shP){ this.shP=Math.max(px, this.shT>t?this.shP:0); this.shT=Math.max(this.shT,t+ms); } },
  glitch(ms){ if(RM) return; this.glT=Math.max(this.glT,performance.now()+ms); },
  flash(ms,c){ this.flT=performance.now()+ms; this.flD=ms; this.flC=c||'#ffffff'; },
  reset(){ this.shT=0; this.glT=0; this.flT=0; } };
// 量化 → 放大到主画布 → 泛光 → 闪白 → CRT。UI 之后再画在它上面(保持清晰)。
export function present(){
  quantize();
  const doBloom=Q.bloom>0 && !Q.lowFx;
  if(doBloom){   // 两级降采样的泛光先在 80×45 里合成好,主画布只叠一次
    B1.clearRect(0,0,80,45); B1.imageSmoothingEnabled=true; B1.drawImage(bb,0,0,80,45);
    B2.clearRect(0,0,40,23); B2.imageSmoothingEnabled=true; B2.drawImage(bs1,0,0,40,23);
    BLC.globalCompositeOperation='source-over'; BLC.globalAlpha=0.5/0.95; BLC.clearRect(0,0,80,45); BLC.imageSmoothingEnabled=true; BLC.drawImage(bs1,0,0);
    BLC.globalCompositeOperation='lighter'; BLC.globalAlpha=0.45/0.95; BLC.drawImage(bs2,0,0,80,45); BLC.globalAlpha=1; BLC.globalCompositeOperation='source-over'; }
  const t=performance.now();
  MC.save(); MC.setTransform(1,0,0,1,0,0);
  MC.globalCompositeOperation='source-over'; MC.globalAlpha=1; MC.imageSmoothingEnabled=false;
  let sx=0, sy=0; if(FX.shT>t){ const k=Math.min(1,(FX.shT-t)/250); sx=Math.round((Math.random()*2-1)*FX.shP*k); sy=Math.round((Math.random()*2-1)*FX.shP*k); }
  const glitch=FX.glT>t;
  if(sx||sy||glitch){ MC.fillStyle='#000'; MC.fillRect(0,0,CW,CH); }
  if(glitch){
    for(let y=0;y<H;){ const h=2+((Math.random()*9)|0), hh=Math.min(h,H-y); const off=Math.random()<0.45?Math.round((Math.random()*2-1)*8):0;
      MC.drawImage(wb,0,y,W,hh,(sx+off)*K,(sy+y)*K,W*K,hh*K); y+=h; }
  } else MC.drawImage(wb,sx*K,sy*K,CW,CH);
  if(doBloom){
    MC.globalCompositeOperation='lighter'; MC.imageSmoothingEnabled=true;
    MC.globalAlpha=Q.bloom*0.95; MC.drawImage(bloomC,0,0,CW,CH);
    MC.globalAlpha=1; MC.globalCompositeOperation='source-over'; MC.imageSmoothingEnabled=false;
  }
  if(FX.flT>t){ MC.globalAlpha=0.5*(FX.flT-t)/FX.flD; MC.fillStyle=FX.flC; MC.fillRect(0,0,CW,CH); MC.globalAlpha=1; }
  if(Q.crt && crtC) MC.drawImage(crtC,0,0);
  MC.restore();
}

/* ---------------- 2D 像素图元 (画到当前目标 T) ---------------- */
let T = WX;
export function tgt(c){ T=c; }
export function R(x,y,wd,ht,c){ T.fillStyle=c; T.fillRect(Math.round(x),Math.round(y),Math.round(wd),Math.round(ht)); }
export function P(x,y,c){ T.fillStyle=c; T.fillRect(Math.round(x),Math.round(y),1,1); }
export function poly(pts,c){
  T.fillStyle=c; let y0=Infinity, y1=-Infinity;
  for(const p of pts){ if(p[1]<y0) y0=p[1]; if(p[1]>y1) y1=p[1]; }
  if(y1-y0>400) return;
  for(let y=Math.floor(y0); y<=Math.ceil(y1); y++){
    const yc=y+0.5, xs=[];
    for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length];
      if((a[1]<=yc && b[1]>yc) || (b[1]<=yc && a[1]>yc)) xs.push(a[0]+(yc-a[1])*(b[0]-a[0])/(b[1]-a[1])); }
    xs.sort((a,b)=>a-b);
    for(let k=0;k+1<xs.length;k+=2){ const xa=Math.round(xs[k]), xb=Math.round(xs[k+1]); if(xb>xa) T.fillRect(xa,y,xb-xa,1); }
  }
}
export function line(x0,y0,x1,y1,c,dot){
  if(!isFinite(x0)||!isFinite(y0)||!isFinite(x1)||!isFinite(y1)) return;
  x0=Math.round(x0); y0=Math.round(y0); x1=Math.round(x1); y1=Math.round(y1);
  T.fillStyle=c; const dx=Math.abs(x1-x0), dy=-Math.abs(y1-y0), sx=x0<x1?1:-1, sy=y0<y1?1:-1; let err=dx+dy, k=0;
  if(dot){ for(let guard=0; guard<2000; guard++){ if(k++%2===0) T.fillRect(x0,y0,1,1); if(x0===x1&&y0===y1) break; const e2=2*err; if(e2>=dy){ err+=dy; x0+=sx; } if(e2<=dx){ err+=dx; y0+=sy; } } return; }
  // 实线:把同一行(或同一列)的连续像素合并成一次 fillRect
  const xm=dx>=-dy; let rx=x0, ry=y0, n=0;
  const flush=()=>{ if(!n) return; if(xm) T.fillRect(sx>0?rx:rx-n+1,ry,n,1); else T.fillRect(rx,sy>0?ry:ry-n+1,1,n); };
  for(let guard=0; guard<2000; guard++){
    if(xm ? (y0===ry) : (x0===rx)) n++; else { flush(); rx=x0; ry=y0; n=1; }
    if(x0===x1&&y0===y1) break; const e2=2*err; if(e2>=dy){ err+=dy; x0+=sx; } if(e2<=dx){ err+=dx; y0+=sy; } }
  flush();
}
export function polyLine(pts,c,dot){ for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length]; line(a[0],a[1],b[0],b[1],c,dot); } }
export function thick(x0,y0,x1,y1,wd,c){
  if(!isFinite(x0)||!isFinite(y0)||!isFinite(x1)||!isFinite(y1)) return;
  if(wd<=1){ line(x0,y0,x1,y1,c); return; }
  T.fillStyle=c; const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0))); const o=Math.floor(wd/2);
  if(n>800) return;
  // 沿主轴把落在同一行/列的方块合并成一个矩形
  const xm=Math.abs(x1-x0)>=Math.abs(y1-y0); let a=null, b=null, key=null;
  const flush=()=>{ if(!a) return; if(xm) T.fillRect(Math.min(a,b)-o,key-o,Math.abs(b-a)+wd,wd); else T.fillRect(key-o,Math.min(a,b)-o,wd,Math.abs(b-a)+wd); a=null; };
  for(let i=0;i<=n;i++){ const x=Math.round(x0+(x1-x0)*i/n), y=Math.round(y0+(y1-y0)*i/n), k2=xm?y:x, v=xm?x:y;
    if(a!==null && k2===key) b=v; else { flush(); a=v; b=v; key=k2; } }
  flush();
}
export function ell(cx,cy,rx,ry,c){
  T.fillStyle=c; const X=Math.round(cx), Y=Math.round(cy), n=Math.ceil(ry);
  for(let dy=-n; dy<=n; dy++){ const t=1-(dy*dy)/((ry+0.5)*(ry+0.5)); if(t<=0) continue; const hw=Math.floor((rx+0.5)*Math.sqrt(t)); T.fillRect(X-hw,Y+dy,hw*2+1,1); }
}
export function ring(cx,cy,r,c,dot){
  T.fillStyle=c; const X=Math.round(cx), Y=Math.round(cy); let x=Math.round(r), y=0, err=1-x, k=0;
  while(x>=y){
    if(!dot || (k++%2===0)){
      T.fillRect(X+x,Y+y,1,1); T.fillRect(X+y,Y+x,1,1); T.fillRect(X-y,Y+x,1,1); T.fillRect(X-x,Y+y,1,1);
      T.fillRect(X-x,Y-y,1,1); T.fillRect(X-y,Y-x,1,1); T.fillRect(X+y,Y-x,1,1); T.fillRect(X+x,Y-y,1,1);
    }
    y++; if(err<0) err+=2*y+1; else { x--; err+=2*(y-x)+1; }
  }
}
export function glow(x,y,r,c,a){
  if(r<=0||a<=0||!isFinite(x)||!isFinite(y)) return; const g=T.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,rgba(c,a)); g.addColorStop(0.45,rgba(c,a*0.45)); g.addColorStop(1,rgba(c,0));
  const op=T.globalCompositeOperation; T.globalCompositeOperation='lighter'; T.fillStyle=g; T.fillRect(x-r,y-r,r*2,r*2); T.globalCompositeOperation=op;
}
export function gradV(x,y,wd,ht,stops){ const g=T.createLinearGradient(0,y,0,y+ht); for(const [o,c] of stops) g.addColorStop(o,c); T.fillStyle=g; T.fillRect(x,y,wd,ht); }
export function gradH(x,y,wd,ht,stops){ const g=T.createLinearGradient(x,0,x+wd,0); for(const [o,c] of stops) g.addColorStop(o,c); T.fillStyle=g; T.fillRect(x,y,wd,ht); }
export function withAlpha(a,fn){ const p=T.globalAlpha; T.globalAlpha=p*a; fn(); T.globalAlpha=p; }
export function lighter(fn){ const op=T.globalCompositeOperation; T.globalCompositeOperation='lighter'; fn(); T.globalCompositeOperation=op; }
export function diamond(x,y,r,c){ poly([[x,y-r],[x+r+0.01,y],[x,y+r+0.01],[x-r,y]],c); }

/* ---------------- 平面着色 3D flat-shaded 3D ---------------- */
const V3 = {
  sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  norm:a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; }
};
function rotX(p,a){ const c=Math.cos(a), s=Math.sin(a); return [p[0], p[1]*c-p[2]*s, p[1]*s+p[2]*c]; }
function rotY(p,a){ const c=Math.cos(a), s=Math.sin(a); return [p[0]*c+p[2]*s, p[1], -p[0]*s+p[2]*c]; }
function rotZ(p,a){ const c=Math.cos(a), s=Math.sin(a); return [p[0]*c-p[1]*s, p[0]*s+p[1]*c, p[2]]; }
function meshBox(){ return { v:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]], f:[[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]] }; }
function meshPrism(n,off){ const v=[], f=[]; for(let i=0;i<n;i++){ const a=off+i*2*Math.PI/n; v.push([Math.cos(a),-1,Math.sin(a)]); } for(let i=0;i<n;i++){ const a=off+i*2*Math.PI/n; v.push([Math.cos(a),1,Math.sin(a)]); }
  for(let i=0;i<n;i++){ const j=(i+1)%n; f.push([i,j,n+j,n+i]); } f.push([...Array(n).keys()].map(i=>n+i)); f.push([...Array(n).keys()]); return {v,f}; }
function meshPyr(n,off,down){ const v=[]; for(let i=0;i<n;i++){ const a=off+i*2*Math.PI/n; v.push([Math.cos(a),0,Math.sin(a)]); } v.push([0,down?-1:1,0]); const f=[]; for(let i=0;i<n;i++) f.push([i,(i+1)%n,n]); f.push([...Array(n).keys()]); return {v,f}; }
function meshOcta(){ return { v:[[0,1,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,-1,0]], f:[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]] }; }
function meshMerge(parts){
  const v=[], f=[], tags=[];
  for(const p of parts){ const base=v.length, t=p.tf;
    for(const q of p.mesh.v) v.push([q[0]*t.sx+t.x, q[1]*t.sy+t.y, q[2]*t.sz+t.z]);
    for(const fc of p.mesh.f){ f.push(fc.map(i=>i+base)); tags.push(p.tag); } }
  return {v,f,tags};
}
export const MESH = { box:meshBox(), hex:meshPrism(6,-2*Math.PI/3), cap:meshPyr(6,-2*Math.PI/3,false), tip:meshPyr(6,-2*Math.PI/3,true), oct:meshOcta(), tet:meshPyr(3,-Math.PI/2,false) };
const LIGHT0 = V3.norm([-0.45,0.75,-0.5]);
export function proj(cam,p){
  if(cam.ortho) return [cam.cx+p[0]*cam.s, cam.cy-p[1]*cam.s, p[2]];
  const dz=p[2]-cam.z; if(dz<0.25) return null;
  return [cam.cx+(p[0]-cam.x)*cam.f/dz, cam.cy-(p[1]-cam.y)*cam.f/dz, dz];
}
function xform(o,v){
  let p=[v[0]*(o.sx!=null?o.sx:(o.s||1)), v[1]*(o.sy!=null?o.sy:(o.s||1)), v[2]*(o.sz!=null?o.sz:(o.s||1))];
  if(o.ry) p=rotY(p,o.ry); if(o.rx) p=rotX(p,o.rx); if(o.rz) p=rotZ(p,o.rz);
  return [p[0]+o.x, p[1]+o.y, p[2]+o.z];
}
function collect3D(o,cam,out){
  const M=o.mesh; const my=cam.mirror!=null;
  const tv=M.v.map(v=>{ const q=xform(o,v); if(my) q[1]=2*cam.mirror-q[1]; return q; });
  const ctr=[o.x, my?2*cam.mirror-o.y:o.y, o.z];
  const camPos=cam.ortho?null:[cam.x,cam.y,cam.z];
  for(let fi=0; fi<M.f.length; fi++){
    const f=M.f[fi]; if(o.skip && o.skip(fi)) continue;
    const a=tv[f[0]], b=tv[f[1]], c=tv[f[2]];
    let n=V3.cross(V3.sub(b,a),V3.sub(c,a));
    const fc=[0,0,0]; for(const i of f){ fc[0]+=tv[i][0]; fc[1]+=tv[i][1]; fc[2]+=tv[i][2]; } fc[0]/=f.length; fc[1]/=f.length; fc[2]/=f.length;
    if(V3.dot(n,V3.sub(fc,ctr))<0) n=[-n[0],-n[1],-n[2]]; n=V3.norm(n);
    const view=cam.ortho?[0,0,1]:V3.sub(fc,camPos);
    const back=V3.dot(n,view)>=0;
    if(back && !o.twoSided) continue;
    const pts=[]; let ok=true; for(const i of f){ const q=proj(cam,tv[i]); if(!q){ ok=false; break; } pts.push([q[0],q[1]]); } if(!ok) continue;
    const d=cam.ortho?fc[2]:Math.hypot(fc[0]-camPos[0],fc[1]-camPos[1],fc[2]-camPos[2]);
    let col; const tag=M.tags?M.tags[fi]:null;
    const missing=!back && o.missing && o.missing.has(fi);
    if(back) col=o.inner||o.ramp[0];
    else if(o.emitTag && tag && o.emitTag[tag]) col=o.emitTag[tag];
    else if(o.emit) col=o.emit;
    else {
      const L=o.light||LIGHT0; const it=Math.max(0,V3.dot(n,L)); const rp=o.ramp;
      const amb=o.amb!=null?o.amb:0.22; let k=Math.floor((amb+(1-amb)*it)*rp.length)+(o.bias||0); k=clamp(k,0,rp.length-1); col=rp[k];
      if(o.rim && V3.dot(n,o.rim.dir)>o.rim.th) col=o.rim.c;
    }
    const tb=(o.tagBias&&tag&&o.tagBias[tag])||0;
    out.push({pts,d:d+(back?0.01:0)+tb,col,missing,edge:back?null:o.edge,mc:o.missColor||PH.p[3],alpha:o.alpha,fi,tag,back,obj:o});
  }
}
export function draw3D(objs,cam){
  const faces=[]; for(const o of objs){ if(o && !o.hide) collect3D(o,cam,faces); }
  faces.sort((a,b)=>b.d-a.d);
  for(const F of faces){
    const pa=T.globalAlpha; if(F.alpha!=null) T.globalAlpha=pa*F.alpha;
    if(F.missing) polyLine(F.pts,F.mc,true);
    else { poly(F.pts,F.col); if(F.edge) polyLine(F.pts,F.edge); }
    T.globalAlpha=pa;
  }
  return faces;
}
function ring3D(cam,cx,cy,cz,r,rx,ry,segs,colFn,wd){
  const n=segs||96, pts=[];
  for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2; let p=[Math.cos(a)*r, Math.sin(a)*r, 0]; if(rx) p=rotX(p,rx); if(ry) p=rotY(p,ry); pts.push({p:[p[0]+cx,p[1]+cy,p[2]+cz],a,z:p[2]}); }
  for(let i=0;i<n;i++){ const A=pts[i], B=pts[i+1]; const pa=proj(cam,A.p), pb=proj(cam,B.p); if(!pa||!pb) continue; const c=colFn(i,A.a,A.z); if(!c) continue; thick(pa[0],pa[1],pb[0],pb[1],wd||1,c); }
}

/* ---------------- 等距积木 iso blocks (纪念碑谷式建筑) ---------------- */
function isoB(ox,oy){ return (i,j,k)=>[ox+(i-j), oy+(i+j)*0.5-k]; }
function isoBox(ox,oy,wd,dp,ht,cT,cL,cR,edge){
  const B=isoB(ox,oy);
  poly([B(0,dp,0),B(wd,dp,0),B(wd,dp,ht),B(0,dp,ht)],cL);
  poly([B(wd,0,0),B(wd,dp,0),B(wd,dp,ht),B(wd,0,ht)],cR);
  poly([B(0,0,ht),B(wd,0,ht),B(wd,dp,ht),B(0,dp,ht)],cT);
  if(edge){ line(...B(0,dp,ht),...B(wd,dp,ht),edge); line(...B(wd,dp,ht),...B(wd,0,ht),edge); line(...B(wd,dp,ht),...B(wd,dp,0),edge); }
  return B;
}
function isoRoof(ox,oy,wd,dp,ht,rh,cL,cR){ const B=isoB(ox,oy), ap=B(wd/2,dp/2,ht+rh); poly([B(0,dp,ht),B(wd,dp,ht),ap],cL); poly([B(wd,0,ht),B(wd,dp,ht),ap],cR); }
function isoArchL(B,dp,u0,u1,v1,c){
  const mid=(u0+u1)/2, r=(u1-u0)/2, pts=[B(u0,dp,0),B(u1,dp,0),B(u1,dp,v1)];
  for(let a=0;a<=Math.PI;a+=Math.PI/8) pts.push(B(mid+Math.cos(a)*r,dp,v1+Math.sin(a)*r));
  pts.push(B(u0,dp,v1)); poly(pts,c);
}
function isoSlitR(B,wd,u,v0,v1,c){ line(...B(wd,u,v0),...B(wd,u,v1),c); }

/* ---------------- 浮游菱核 geometric figures (没有腿脚) ----------------
   每个角色 = 一块多边形身体(主角 = 平顶小宝石)+ 浮在上面的大头 + 两颗浮空的光核手。
   主角的手和战斗画面里你的两只拳头一致:左青右品红。比例偏 Q:头≈身子。
   姿势只是几个数(都以尺寸单位 s 计,lerpPose 逐项插值):
     hv 悬浮高度 · tl 身体倾斜(+ = 朝面向前倾) · sq 身体压扁 · st 身体拉长 · hx/hy 头的偏移 · gz 视线(头上那道缝的上下)
     ff/fb 前手/后手相对身体中心的位置(x 朝面向) · fx>0.5 = 两只手都在身体前面 · cr 核的亮度 */
export const POSE = {
  stand: {hv:4.5, tl:0,    sq:1,    st:1,    hx:0,   hy:0,   gz:0,     ff:[5.6,-0.8], fb:[-5.4,0.2],  fx:0, cr:1},
  curl:  {hv:0.4, tl:0.5,  sq:0.72, st:1,    hx:1.6, hy:2.2, gz:0.3,   ff:[2.6,-0.4], fb:[-1.8,0.4],  fx:1, cr:0.45},
  kneel: {hv:0,   tl:0.26, sq:0.82, st:1,    hx:1.4, hy:2.0, gz:0.36,  ff:[5.4,5.2],  fb:[-4.8,5.4],  fx:0, cr:0.45},
  guard: {hv:3.6, tl:0.1,  sq:0.96, st:1,    hx:0.4, hy:0.4, gz:0,     ff:[4.8,-3.6], fb:[2.8,-2.4],  fx:1, cr:1},
  lookup:{hv:4.8, tl:-0.08,sq:1,    st:1.02, hx:-0.4,hy:-0.8,gz:-0.38, ff:[5.4,-0.6], fb:[-5.4,0.3],  fx:0, cr:1},
  jump:  {hv:6,   tl:0.2,  sq:1,    st:1.14, hx:0.4, hy:-0.4,gz:-0.1,  ff:[4.6,-6.2], fb:[-4.2,-4.6], fx:0, cr:1},
  glide: {hv:5,   tl:0.42, sq:1,    st:1,    hx:0.8, hy:0,   gz:0,     ff:[-1.6,-1],  fb:[-7,0.4],    fx:0, cr:1},
  reach: {hv:4.5, tl:0.12, sq:1,    st:1,    hx:0.6, hy:-0.3,gz:-0.15, ff:[9.5,-5],   fb:[-5,-0.4],   fx:0, cr:1},
  slump: {hv:2.2, tl:0.16, sq:0.95, st:1,    hx:0.8, hy:1.2, gz:0.32,  ff:[4.6,3.2],  fb:[-4.6,3.2],  fx:0, cr:0.7},
  arms:  {hv:4.5, tl:0,    sq:1,    st:1,    hx:0,   hy:0,   gz:0,     ff:[1.2,-1.6], fb:[-0.6,-0.8], fx:1, cr:1}
};
export function runPose(ph,amp){ amp=amp==null?1:amp; const sn=Math.sin(ph);
  return {hv:4+Math.abs(Math.cos(ph))*1.2*amp, tl:0.34*amp, sq:1, st:1-0.04*Math.abs(sn)*amp, hx:0.8*amp, hy:0.2, gz:0, ff:[2.8-2.4*sn*amp,-2.4], fb:[-6.6+2.4*sn*amp,-0.4], fx:0, cr:1}; }
// 冲刺(横版穿梭):比 runPose 更前倾、上下浮动,两只手往后甩(第四轮)
export function dashPose(ph){ const sn=Math.sin(ph), cs=Math.cos(ph);
  return {hv:2.4+Math.sin(ph*2)*0.9, tl:0.46+0.05*sn, sq:1, st:1-0.03*Math.abs(sn), hx:1.0, hy:0.35, gz:0.06, ff:[1.2-1.8*sn,-1.0+0.8*cs], fb:[-7.2+1.4*sn,0.6], fx:0, cr:1}; }
export function walkPose(ph){ const sn=Math.sin(ph);
  return {hv:4.5+Math.abs(Math.cos(ph))*0.7, tl:0.14, sq:1, st:1, hx:0.3, hy:0, gz:0, ff:[5.4+1*sn,-0.8], fb:[-5.6-1*sn,0.2], fx:0, cr:1}; }
const LEAN_POSE={hv:4, tl:0.48, sq:1, st:1, hx:1.4, hy:0.2, gz:0, ff:[1.6,-2.2], fb:[-6.4,0.4], fx:0, cr:1};   // 闪身示意:整个人往面向那边倒
export function punchPose(dir){ const b=clonePose(POSE.guard); b.tl=0.18; b.fx=0; b.ff = dir==='u'?[6.6,-9.6]:dir==='d'?[8,3.6]:[11,-2.6]; return b; }
export function lerpPose(a,b,t){ const o={}; for(const k in a){ o[k]=Array.isArray(a[k])?[lerp(a[k][0],b[k][0],t),lerp(a[k][1],b[k][1],t)]:lerp(a[k],b[k]!=null?b[k]:a[k],t); } return o; }
export const clonePose = p => JSON.parse(JSON.stringify(p));
export function makeCape(){ return { init:false }; }   // 旧接口(披风已经去掉),留着免得外部调用出错

// 每个角色一种多边形(坐标:x 以半宽、y 以半高为单位)
export const SHAPES = {
  gem:   [[-0.42,-1],[0.42,-1],[1,-0.28],[0,1],[-1,-0.28]],                     // 主角:平顶小宝石
  kite:  [[0,-1],[1,-0.32],[0,1],[-1,-0.32]],                                    // 债工 / 白班:风筝
  blade: [[-1,-0.85],[1,-0.85],[0.22,1],[-0.22,1]],                              // 红线组长:倒梯形的刃
  spike: [[-0.5,-1],[0.5,-1],[0.62,-0.2],[0.16,1],[-0.16,1],[-0.62,-0.2]],      // 红线先遣:细长的尖
  hex:   [[0,-1],[0.9,-0.5],[0.9,0.55],[0,1],[-0.9,0.55],[-0.9,-0.5]],          // 摆渡:六边形
  block: [[-0.85,-1],[0.85,-1],[0.85,1],[-0.85,1]],                              // 清道夫 / 观众:方块
  tri:   [[-0.25,-1],[0.25,-1],[1,1],[-1,1]],                                    // 拾遗 / 接线员:三角
  drop:  [[0,-1],[0.55,-0.2],[0.75,0.35],[0.5,0.85],[0,1],[-0.5,0.85],[-0.75,0.35],[-0.55,-0.2]], // 记忆里的人 / 受害者:水滴
  lens:  [[-0.3,-1],[0.3,-1],[0.85,-0.45],[0.9,0.2],[0.45,0.85],[0,1],[-0.45,0.85],[-0.9,0.2],[-0.85,-0.45]], // 漂白:光滑的透镜
  trap:  [[-0.55,-1],[0.55,-1],[1,1],[-1,1]],                                    // 倒爷 / 回收商:梯形(下宽)
  pent:  [[-0.35,-1],[0.35,-1],[0.95,-0.3],[0.6,1],[-0.6,1],[-0.95,-0.3]],      // 反抗军:五边形
  shield:[[-1,-1],[1,-1],[1,0.25],[0,1],[-1,0.25]],                              // 领班:盾
};
// 「调色板即自我」:每确立一个技能音色,身上多一枚印记;四个齐了身体变成薰衣草色。
export function heroPal(marks){
  marks=marks||[]; const lv=marks.length, full=lv>=4;
  return { lit:full?PH.v[4]:PH.y[4], dark:full?PH.v[2]:PH.y[2], rim:lv>=3?PH.g[5]:PH.y[5], core:full?PH.g[6]:PH.y[6], eye:PH.g[5], slit:PH.g[5],
    void:PH.n[0], hl:SIG.L.l, hr:SIG.R.l, thread:PH.v[2], marks:marks.map(skillColor) };
}
const cp=(o)=>Object.assign({ lit:PH.y[4], dark:PH.y[2], rim:PH.y[5], core:PH.y[6], eye:PH.y[6], void:PH.n[0], hl:PH.y[5], hr:PH.y[5], thread:PH.v[1], marks:[] }, o);
// 主角的身形参数(A+:头比身子略小)。改比例只动这里:更 Q 的 A++ = {hr:4.8, bh:6.3, bw:3.8}
export const HERO_FORM = { shape:'gem', head:'soft', hr:4.1, bh:7.2, bw:4.3, hand:1.6 };
export const CHARS = {
  stranger:{ shape:'drop', head:'round', hr:3.6, bh:7.5, bw:4.3, pal:cp({lit:PH.y[3],dark:PH.y[1],rim:PH.y[4],core:PH.y[4],hl:PH.y[3],hr:PH.y[3]}) },
  redscout:{ shape:'spike', head:'tri', hr:3.8, bh:8.0, bw:4.1, pal:cp({lit:PH.y[2],dark:PH.y[1],rim:PH.m[3],core:PH.m[3],eye:PH.m[3],hl:PH.m[2],hr:PH.m[3]}), acc:['visor'] },
  redlead:{ shape:'blade', head:'tri', hr:3.9, bh:8.2, bw:4.8, pal:cp({lit:PH.y[3],dark:PH.y[1],rim:PH.m[4],core:PH.m[3],eye:PH.m[4],hl:PH.m[3],hr:PH.m[4]}), acc:['visor','redline'], s:1.12 },
  ferry:{ shape:'hex', head:'round', hr:3.9, bh:8.5, bw:5.2, pal:cp({lit:PH.t[2],dark:PH.t[1],rim:PH.t[3],core:PH.g[4],eye:PH.g[5],hl:PH.t[3],hr:PH.g[5]}), acc:['lantern','visor'], s:1.1 },
  poster:{ shape:'tri', head:'soft', hr:3.6, bh:7.1, bw:4.8, pal:cp({lit:PH.g[3],dark:PH.g[1],rim:PH.g[4],core:PH.p[3],eye:PH.g[5],hl:PH.p[3],hr:PH.p[3]}), acc:['sack'], s:0.95 },
  bleach:{ shape:'lens', head:'round', hr:3.8, bh:8.0, bw:4.8, pal:cp({lit:PH.y[6],dark:PH.y[4],rim:PH.c[5],core:PH.c[4],eye:PH.c[4],hl:PH.c[4],hr:PH.c[5]}), acc:['visor'] },
  victim:{ shape:'drop', head:'round', hr:3.4, bh:7.3, bw:4.3, pal:cp({lit:PH.y[3],dark:PH.y[1],rim:PH.y[4],core:PH.y[3],hl:PH.y[3],hr:PH.y[3]}), multi:3, ghost:true },
  scalper:{ shape:'trap', head:'sq', hr:3.6, bh:7.5, bw:5.0, pal:cp({lit:PH.g[2],dark:PH.g[1],rim:PH.g[4],core:PH.g[5],eye:PH.g[5],hl:PH.g[3],hr:PH.g[4]}), acc:['case','visor'] },
  sweeper:{ shape:'block', head:'sq', hr:3.8, bh:9.1, bw:4.8, pal:cp({lit:PH.y[2],dark:PH.y[1],rim:PH.g[3],core:PH.g[3],eye:PH.g[3],hl:PH.g[2],hr:PH.g[3]}), acc:['visor','pole'], s:1.08 },
  rebel:{ shape:'pent', head:'round', hr:3.8, bh:8.0, bw:5.0, pal:cp({lit:PH.y[3],dark:PH.y[1],rim:PH.t[3],core:PH.t[4],eye:PH.t[4],hl:PH.t[3],hr:PH.t[4]}), acc:['band'] },
  foreman:{ shape:'shield', head:'sq', hr:3.9, bh:8.7, bw:5.4, pal:cp({lit:PH.g[2],dark:PH.g[1],rim:PH.g[5],core:PH.g[5],eye:PH.g[5],hl:PH.g[4],hr:PH.g[5]}), acc:['helmet','visor'], s:1.18 },
  op:{ shape:'tri', head:'round', hr:3.6, bh:7.1, bw:4.5, pal:cp({lit:PH.c[2],dark:PH.c[1],rim:PH.c[4],core:PH.c[4],eye:PH.c[4],hl:PH.c[3],hr:PH.c[4]}), acc:['antenna','visor'], s:0.95 },
  scrap:{ shape:'trap', head:'soft', hr:3.6, bh:7.5, bw:5.0, pal:cp({lit:PH.p[2],dark:PH.p[1],rim:PH.p[3],core:PH.p[4],eye:PH.p[4],hl:PH.p[3],hr:PH.p[4]}), acc:['claw','visor'] },
  debtor:{ shape:'kite', head:'soft', hr:3.6, bh:7.5, bw:4.3, pal:cp({lit:PH.y[3],dark:PH.y[1],rim:PH.y[4],core:PH.y[5],hl:PH.y[4],hr:PH.y[4]}), acc:['tag'] },
  dayshift:{ shape:'kite', head:'soft', hr:3.6, bh:7.5, bw:4.3, pal:cp({lit:PH.y[4],dark:PH.y[2],rim:PH.g[4],core:PH.g[4],eye:PH.g[4],hl:PH.g[4],hr:PH.g[4]}), acc:['tag','visor'], ghost:true },
  crowd:{ shape:'block', head:'round', hr:3.4, bh:6.9, bw:4.3, pal:cp({lit:PH.y[2],dark:PH.y[1],rim:PH.v[3],core:PH.v[3],hl:PH.n[6],hr:PH.n[6]}), multi:5, s:0.72 },
  wildvoice:{ shape:'glitch' }, wild1:{ shape:'glitch' }, wildA:{ shape:'glitch' }, wildB:{ shape:'glitch' }, wildC:{ shape:'glitch' },
  enemy01:{ shape:'obelisk', visor:PH.m[3] }, enemy02:{ shape:'obelisk', visor:PH.t[3] }, enemy03:{ shape:'obelisk', visor:PH.g[4] },
};
// 角色 → 画法参数(主角 = HERO_FORM + 当前印记调色)
export function charForm(who,marks){
  if(who==='hero') return Object.assign({},HERO_FORM,{pal:heroPal(marks),acc:[]});
  const ch=CHARS[who]||CHARS.stranger;
  return { shape:ch.shape||'gem', head:ch.head||'soft', hr:ch.hr||HERO_FORM.hr, bh:ch.bh||HERO_FORM.bh, bw:ch.bw||HERO_FORM.bw, hand:ch.hand||HERO_FORM.hand,
    pal:ch.pal||CHARS.stranger.pal, acc:ch.acc||[], s:ch.s||1, multi:ch.multi||1, ghost:!!ch.ghost };
}
const frot=(p,c,a)=>{ if(!a) return p; const cs=Math.cos(a), sn=Math.sin(a), dx=p[0]-c[0], dy=p[1]-c[1]; return [c[0]+dx*cs-dy*sn, c[1]+dx*sn+dy*cs]; };
function headPts(kind,X,Y,r){
  if(kind==='tri') return [[X,Y-r*1.15],[X+r,Y+r*0.8],[X-r,Y+r*0.8]];
  if(kind==='sq') return [[X-r*0.88,Y-r*0.88],[X+r*0.88,Y-r*0.88],[X+r*0.88,Y+r*0.88],[X-r*0.88,Y+r*0.88]];
  if(kind==='round'){ const o=[]; for(let i=0;i<14;i++){ const a=i/14*Math.PI*2; o.push([X+Math.cos(a)*r,Y+Math.sin(a)*r]); } return o; }
  if(kind==='dia') return [[X,Y-r],[X+r,Y],[X,Y+r],[X-r,Y]];
  const k=0.24; return [[-k,-(1-k)],[k,-(1-k)],[1-k,-k],[1-k,k],[k,1-k],[-k,1-k],[-(1-k),k],[-(1-k),-k]].map(p=>[X+p[0]*r,Y+p[1]*r]);   // soft:圆角菱形
}
// 把多边形和「中线左边」求交(凸多边形够用):画亮面
function leftHalf(pts,cx){ const out=[]; for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length];
  if(a[0]<=cx) out.push(a); if((a[0]<cx)!==(b[0]<cx)){ const u=(cx-a[0])/(b[0]-a[0]); out.push([cx,a[1]+(b[1]-a[1])*u]); } } return out; }
function rimEdges(pts,c){ for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length]; const nx=b[1]-a[1], ny=-(b[0]-a[0]); const mx=(a[0]+b[0])/2-c[0], my=(a[1]+b[1])/2-c[1];
  const sgn=(nx*mx+ny*my)>=0?1:-1, l=Math.hypot(nx,ny)||1; if((nx*sgn*-0.7+ny*sgn*-0.7)/l>0.3) line(a[0],a[1],b[0],b[1],c[2]); } }
function orbHand(x,y,r,c,bright,a){ withAlpha(a==null?1:a,()=>{ glow(x,y,r*2.4,c,bright?0.5:0.3); ell(x,y,r,r,c); if(r>=2) P(x-Math.round(r*0.4),y-Math.round(r*0.4),PH.y[6]); }); }
// F:{x,y(地面),pose,face(1右/-1左),s,pal,shape,head,hr,bh,bw,hand,t,talk,fist:'L'|'R',outline,acc:[],trail,ground:false=不画影子}
export function figJoints(F){
  const pz=F.pose||POSE.stand, s=F.s||1, f=F.face||1;
  const bh=(F.bh||HERO_FORM.bh)*s*(pz.sq!=null?pz.sq:1)*(pz.st||1), bw=(F.bw||HERO_FORM.bw)*s;
  const tl=(pz.tl||0)*f, hv=(pz.hv!=null?pz.hv:4.5)*s;
  const c=[F.x, F.y-hv-bh*Math.cos(tl)];
  const hr=Math.max(2,Math.round((F.hr||HERO_FORM.hr)*s));
  const hc=frot([c[0]+(pz.hx||0)*s*f, c[1]-bh-hr-Math.max(1,Math.round(s*0.6))+(pz.hy||0)*s],c,tl*0.6);
  const hand=p=>frot([c[0]+p[0]*s*f, c[1]+p[1]*s],c,tl*0.3);
  return { c, bh, bw, tl, hv, hr, hc, ff:hand(pz.ff||[5.6,-0.8]), fb:hand(pz.fb||[-5.4,0.2]), fx:(pz.fx||0)>0.5, cr:pz.cr!=null?pz.cr:1, gz:pz.gz||0 };
}
export function drawFigure(F){
  const J=figJoints(F), s=F.s||1, f=F.face||1, pal=F.pal||heroPal([]), acc=F.acc||[], t=F.t||0;
  const shp=SHAPES[F.shape||HERO_FORM.shape]||SHAPES.gem, kind=F.head||HERO_FORM.head;
  const body=shp.map(p=>frot([J.c[0]+p[0]*J.bw, J.c[1]+p[1]*J.bh],J.c,J.tl));
  const head=headPts(kind,J.hc[0],J.hc[1],J.hr);
  const hrad=Math.max(1,Math.round((F.hand||HERO_FORM.hand)*s));
  const hcol=h=>h==='L'?(pal.hl||SIG.L.l):(pal.hr||SIG.R.l);
  const frontKey=f>0?'R':'L', backKey=f>0?'L':'R';
  // 影子 + 悬浮的细光线
  if(F.ground!==false){ withAlpha(0.5,()=>ell(F.x,F.y,Math.max(4,(J.bw+1.6*s)),Math.max(1,1.2*s),PH.n[0]));
    if(J.hv>1.5*s){ const tip=frot([J.c[0],J.c[1]+J.bh],J.c,J.tl); for(let k=Math.round(tip[1])+2;k<F.y-1;k+=2) P(Math.round(lerp(tip[0],F.x,(k-tip[1])/Math.max(1,F.y-tip[1]))),k,pal.thread||PH.v[1]); } }
  // 残影(跑)
  if(F.trail) for(let j=1;j<=F.trail;j++) withAlpha(0.16/j,()=>{ poly(body.map(p=>[p[0]-f*j*6*s,p[1]]),pal.dark); poly(head.map(p=>[p[0]-f*j*6*s,p[1]+j]),pal.dark); });
  // 描边(内心战的影子 / 记忆主题)
  if(F.outline){ for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){ poly(body.map(p=>[p[0]+dx,p[1]+dy]),F.outline); poly(head.map(p=>[p[0]+dx,p[1]+dy]),F.outline); } }
  // 后面的手(和挂在后手上的东西)
  if(!J.fx && !F.noHands) orbHand(Math.round(J.fb[0]),Math.round(J.fb[1]),hrad,hcol(backKey),false,0.75);
  if(acc.includes('case')){ const p=J.fb; R(p[0]-2*s,p[1]+hrad,4*s,3*s,PH.g[1]); R(p[0]-2*s,p[1]+hrad,4*s,1,PH.g[3]); }
  if(acc.includes('sack')){ const p=J.fb; for(let i=0;i<3;i++) ell(p[0]-f*(1+i)*s,p[1]+(2+(i%2))*s,1.3*s,1.3*s,PH.g[1]); }
  if(acc.includes('redline')){ const y0=J.c[1]-0.3*J.bh; lighter(()=>{ for(let x=-12*s;x<=12*s;x++){ const yy=y0+Math.sin(t*2+x*0.25)*0.8; P(J.c[0]+x,yy,PH.m[3]); } }); }
  if(acc.includes('claw')){ const a=frot([J.c[0]-f*J.bw*0.7,J.c[1]-J.bh*0.6],J.c,J.tl), b=[a[0]-f*4*s,a[1]-5*s], cc=[b[0]+f*3*s,b[1]-3*s]; line(a[0],a[1],b[0],b[1],PH.y[2]); line(b[0],b[1],cc[0],cc[1],PH.y[2]); P(cc[0],cc[1],pal.eye); }
  // 身体:暗面打底,左半亮面,朝左上的边描亮
  poly(body,pal.dark); poly(leftHalf(body,J.c[0]),pal.lit); rimEdges(body,[J.c[0],J.c[1],pal.rim]);
  if(acc.includes('band')){ const a=frot([J.c[0]-J.bw,J.c[1]-0.1*J.bh],J.c,J.tl), b=frot([J.c[0]+J.bw,J.c[1]-0.1*J.bh],J.c,J.tl); thick(a[0],a[1],b[0],b[1],Math.max(1,Math.round(1.2*s)),pal.rim); }
  if(acc.includes('tag')){ const p=frot([J.c[0]+f*J.bw*0.25,J.c[1]+0.1*J.bh],J.c,J.tl); R(p[0]-1,p[1],Math.round(3*s),Math.round(2*s),PH.y[5]); P(p[0],p[1]+1,PH.n[0]); }
  // 印记:沿左下的边排小方块
  (pal.marks||[]).forEach((mc,i)=>{ const a=frot([J.c[0]-J.bw*0.85,J.c[1]-0.15*J.bh],J.c,J.tl), b=frot([J.c[0],J.c[1]+J.bh],J.c,J.tl), u=0.18+i*0.2; R(lerp(a[0],b[0],u)+1,lerp(a[1],b[1],u)-1,Math.max(2,Math.round(1.3*s)),Math.max(2,Math.round(1.3*s)),mc); });
  // 核
  const cp0=frot([J.c[0],J.c[1]-0.3*J.bh],J.c,J.tl), cr=Math.max(1,Math.round(1.3*s));
  withAlpha(J.cr,()=>{ glow(cp0[0],cp0[1],5*s,pal.core,0.45); diamond(Math.round(cp0[0]),Math.round(cp0[1]),cr,pal.core); });
  if(F.talk){ const k=Math.abs(Math.sin(t*14)); lighter(()=>glow(cp0[0],cp0[1],3*s+k*3,pal.core,0.35)); }
  // 头:暗面打底 + 左半亮面 + 一道朝面向的缝(没有脸;说话时缝里是声波)
  poly(head,pal.dark); poly(leftHalf(head,J.hc[0]),pal.lit); rimEdges(head,[J.hc[0],J.hc[1],pal.rim]);
  if(acc.includes('helmet')) R(J.hc[0]-J.hr*1.1,J.hc[1]-J.hr*1.05,J.hr*2.2,Math.max(2,Math.round(J.hr*0.35)),pal.dark);
  if(acc.includes('antenna')){ line(J.hc[0]-f*J.hr*0.3,J.hc[1]-J.hr,J.hc[0]-f*J.hr*0.8,J.hc[1]-J.hr*2,pal.rim); P(J.hc[0]-f*J.hr*0.8,J.hc[1]-J.hr*2.1,pal.eye); }
  const sw=Math.max(2,Math.round(J.hr*(pal.slit?0.55:0.95))), sy=Math.round(J.hc[1]+J.gz*J.hr), sx=f>0?Math.round(J.hc[0]+J.hr*(pal.slit?0.22:0))+1:Math.round(J.hc[0]-J.hr*(pal.slit?0.22:0))-1-sw;   // 主角的金色眼缝短一些(第四轮)
  const eyeC=pal.slit||(acc.includes('visor')?pal.eye:(pal.void||PH.n[0]));
  if(F.talk){ for(let i=0;i<sw;i+=2){ const hh=Math.max(1,Math.round(Math.abs(Math.sin(t*16+i*1.3))*J.hr*0.32)); R(sx+i,sy-hh+1,1,hh*2-1,pal.eye||PH.y[6]); } R(sx,sy,sw,1,eyeC); }
  else R(sx,sy,sw,Math.max(1,Math.round(s*0.6)),eyeC);
  // 前面的手(出拳的那只亮一点、带一道拖影)
  const fc=F.fist?(SIG[F.fist]?SIG[F.fist].l:hcol(frontKey)):hcol(frontKey);
  if(!F.noHands){
    if(J.fx){ orbHand(Math.round(J.fb[0]),Math.round(J.fb[1]),hrad,hcol(backKey),false,0.9); }
    orbHand(Math.round(J.ff[0]),Math.round(J.ff[1]),hrad,fc,!!F.fist||!!F.talk); }
  if(F.fist && !F.noHands){ const x1=J.ff[0], x0=J.ff[0]-f*9*s; lighter(()=>{ const n=Math.abs(x1-x0)|0; for(let i=0;i<n;i++) withAlpha(0.55*i/n,()=>P(Math.min(x0,x1)+(f>0?i:n-i),Math.round(J.ff[1]),fc)); }); }
  if(acc.includes('lantern')){ glow(J.ff[0],J.ff[1]+2*s,9*s,PH.g[4],0.5); R(J.ff[0]-1,J.ff[1]+hrad,2,2*s,PH.g[3]); diamond(Math.round(J.ff[0]),Math.round(J.ff[1]+hrad+2*s),Math.max(1,Math.round(1.2*s)),PH.g[5]); }
  if(acc.includes('pole')){ line(J.ff[0]-f*3*s,J.ff[1]+9*s,J.ff[0]+f*3*s,J.ff[1]-13*s,PH.y[2]); P(J.ff[0]+f*3*s,J.ff[1]-13*s,pal.eye); glow(J.ff[0]+f*3*s,J.ff[1]-13*s,3*s,pal.eye,0.5); }
  return J;
}
// 把一个角色画进离屏画布,做「下线」擦除 / 碎成像素之类的效果时用

/* ---------------- 箭头记号 arrow token (挥拳方向) ---------------- */
export function dirVec(hand,dir){ return dir==='u'?[0,-1]:dir==='d'?[0,1]:(hand==='L'?[1,0]:[-1,0]); }
export function laneDir(lane){ return lane==='high'?'u':lane==='low'?'d':'s'; }
function arrowShape(x,y,ang,s){
  const base=[[-4.2,-1.6],[0.4,-1.6],[0.4,-4.4],[4.8,0],[0.4,4.4],[0.4,1.6],[-4.2,1.6]];
  const c=Math.cos(ang), sn=Math.sin(ang);
  return base.map(p=>[x+(p[0]*c-p[1]*sn)*s, y+(p[0]*sn+p[1]*c)*s]);
}
// 敌方攻击的记号:一枚带倒钩和尾羽的箭。还是箭头(朝向 = 往哪边出拳),但样子是被扔过来的东西,不再套同一个菱形框。
// 方向同时由三样东西说明:形状(箭头朝向)、位置(砸向手边圆圈的哪一段)、颜色(哪只手)。
const BIG_ARROW=[[5.3,0],[-1.3,-5.0],[0.1,-2.0],[-3.3,-2.0],[-5.4,-3.7],[-3.9,0],[-5.4,3.7],[-3.3,2.0],[0.1,2.0],[-1.3,5.0]];
const BIG_CORE=[[3.0,0],[-0.5,-2.6],[0.3,-0.8],[-2.6,-0.8],[-2.6,0.8],[0.3,0.8],[-0.5,2.6]];
function bigArrow(x,y,ang,k,base){
  const c=Math.round(Math.cos(ang)*1e6)/1e6, sn=Math.round(Math.sin(ang)*1e6)/1e6;
  return (base||BIG_ARROW).map(p=>[x+(p[0]*c-p[1]*sn)*k, y+(p[0]*sn+p[1]*c)*k]);
}
const TOKEN_K=1.9;                                        // drawToken 的 s=1 ≈ 半长 10 像素
export function drawToken(x,y,hand,dir,s,bright,dim,angOv){
  const sg=SIG[hand], v=dirVec(hand,dir), ang=angOv!=null?angOv:Math.atan2(v[1],v[0]);
  const k=Math.max(0.7,TOKEN_K*s);
  if(!dim) glow(x,y,k*8,sg.c,bright?0.6:0.3);
  poly(bigArrow(x,y,ang,k+0.5),PH.n[0]);                  // 深色描边:背景再花也分得开
  poly(bigArrow(x,y,ang,k),dim?sg.d:(bright?sg.w:sg.c));
  if(!dim && k>=1.3) poly(bigArrow(x,y,ang,k*0.62,BIG_CORE),bright?PH.y[6]:sg.l);   // 内层亮面
}
// 双拳同向(平拳交叉 / 双拳上下)记号:两色半菱形 + 中间的方向
export function drawDualToken(x,y,kind,s,bright){
  const r=Math.max(5,Math.round(9*s));
  glow(x,y,r*2.4,bright?PH.g[5]:PH.v[3],bright?0.7:0.4);
  poly([[x,y-r-1],[x,y+r+1],[x-r-1,y]],SIG.L.c); poly([[x,y-r-1],[x+r+1,y],[x,y+r+1]],SIG.R.c);
  diamond(x,y,r-1,PH.n[0]);
  const c=bright?PH.y[6]:PH.y[5];
  if(kind==='x'){ thick(x-r*0.45,y-r*0.45,x+r*0.45,y+r*0.45,Math.max(1,Math.round(1.6*s)),c); thick(x+r*0.45,y-r*0.45,x-r*0.45,y+r*0.45,Math.max(1,Math.round(1.6*s)),c); }
  else { const up=kind==='u'; for(const o of [-0.35,0.35]){ const a=arrowShape(x+o*r,y,up?-Math.PI/2:Math.PI/2,s*0.6); poly(a,c); } }
}

/* ---------------- 粒子 / 碎片 particles + shards ---------------- */
export function burst(arr,x,y,c,n,spd,grav,life){ for(let i=0;i<n;i++){ const a=Math.random()*6.283, v=(spd||60)*(0.35+Math.random()); arr.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:(life||0.45)*(0.6+Math.random()*0.8),age:0,c,s:Math.random()<0.3?2:1,g:grav||0}); } }
export function updParts(arr,dt){ for(const p of arr){ p.age+=dt; p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=0.97; p.vy*=0.97; } for(let i=arr.length-1;i>=0;i--) if(arr[i].age>=arr[i].life) arr.splice(i,1); if(arr.length>900) arr.splice(0,arr.length-900); }
export function drawParts(arr){ for(const p of arr){ if(p.glow) glow(p.x,p.y,p.glow,p.c,0.5*(1-p.age/p.life)); R(p.x,p.y,p.s,p.s,p.c); } }
function shardsFromFaces(faces,arr,cx0,cy0){
  for(const F of faces){ if(F.missing) continue; let cx=0,cy=0; for(const p of F.pts){ cx+=p[0]; cy+=p[1]; } cx/=F.pts.length; cy/=F.pts.length;
    const a=Math.atan2(cy-cy0,cx-cx0)+(Math.random()-0.5)*0.8, v=40+Math.random()*110;
    arr.push({pts:F.pts.map(p=>[p[0]-cx,p[1]-cy]),x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,rot:0,vr:(Math.random()-0.5)*8,c:F.col,age:0,life:1.4+Math.random()*0.6,g:170}); }
}
function updShards(arr,dt){ for(const s of arr){ s.age+=dt; s.vy+=s.g*dt; s.x+=s.vx*dt; s.y+=s.vy*dt; s.rot+=s.vr*dt; } for(let i=arr.length-1;i>=0;i--) if(arr[i].age>=arr[i].life) arr.splice(i,1); }
function drawShards(arr){ for(const s of arr){ const c=Math.cos(s.rot), sn=Math.sin(s.rot), k=1-Math.max(0,(s.age-s.life*0.6)/(s.life*0.4)); poly(s.pts.map(p=>[s.x+(p[0]*c-p[1]*sn)*k, s.y+(p[0]*sn+p[1]*c)*k]),s.c); } }

/* =====================================================================
   UI 层 — 像素字体文字 (Fusion Pixel 12px Proportional SC, OFL-1.1, TakWolf)
   文字先按设计尺寸 12px 渲染进小画布(带 1px 描边、alpha 二值化),缓存,
   再按整数倍 sc 无平滑放大画到主画布:sc=1 → 12px,2 → 24px(正文),3 → 36px,4 → 48px(标题)。
   ===================================================================== */
export const FONT = '"Fusion Pixel 12px Proportional SC","Fusion Pixel",monospace';
let fontReady = false;
const tCache = new Map();
const mctx = mk(8,8).getContext('2d');
function loadFont(){
  if(!(document.fonts && document.fonts.load)){ fontReady=true; return; }
  document.fonts.load('12px '+FONT, '巡检进程ABC123').then(()=>{ fontReady=true; tCache.clear(); cwCache.clear(); }).catch(()=>{ fontReady=true; });
  setTimeout(()=>{ if(!fontReady){ fontReady=true; tCache.clear(); cwCache.clear(); } }, 4000);
}
export function fontLoaded(){ return fontReady; }
const TB = 12, TPAD = 1, THT = 14 + TPAD*2;   // baseline at 11+pad; glyph rows ≈ [1..13]
function textSprite(str,color,outline){
  const key=str+'\u0001'+color+'\u0001'+(outline||'');
  let s=tCache.get(key); if(s) return s;
  mctx.font=TB+'px '+FONT;
  const wd=Math.max(1,Math.ceil(mctx.measureText(str).width))+TPAD*2;
  const c=mk(wd,THT), x=c.getContext('2d',{willReadFrequently:true});   // CPU 画布:二值化时读像素不触发 GPU 回读
  x.font=TB+'px '+FONT; x.textBaseline='alphabetic';
  const by=11+TPAD;
  if(outline){ x.fillStyle=outline; for(const [ox,oy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]) x.fillText(str,TPAD+ox,by+oy); }
  x.fillStyle=color; x.fillText(str,TPAD,by);
  const id=x.getImageData(0,0,c.width,c.height), d=id.data;
  for(let i=3;i<d.length;i+=4) d[i]=d[i]>110?255:0;   // 二值化:像素字永远锐利
  x.putImageData(id,0,0);
  s={c,w:c.width,h:c.height};
  if(fontReady){ if(tCache.size>900) tCache.clear(); tCache.set(key,s); }
  return s;
}
const cwCache = new Map();
// 大字档(第七轮):所有界面按「站远了也看得清」处理——24 像素的字一律升到 36 像素;12 像素的小字不画(调用处标了 keep 的才升到 36 像素)。
// 量宽度和换行跟着同一条规则,靠量出来的宽度排版的地方会自己适应。
let BIG=false;
export function setBig(b){ BIG=!!b; }
export function textW(str,sc){ sc=sc||2; if(BIG){ if(sc===2) sc=3; else if(sc<2) return 0; } mctx.font=TB+'px '+FONT; return Math.ceil(mctx.measureText(fixGlyphs(String(str))).width)*sc; }
function charW(ch){ let w=cwCache.get(ch); if(w==null){ mctx.font=TB+'px '+FONT; w=mctx.measureText(ch).width; cwCache.set(ch,w); } return w; }
// 文字换行:中文按字、英文按词;maxW 为画布像素
export function wrap(str,maxW,sc){
  sc=sc||2; if(BIG && sc<=2) sc=3; const lim=maxW/sc, out=[]; str=String(str);
  for(const para of str.split('\n')){
    let cur='', cw=0, word='', ww=0;
    const flushWord=()=>{ if(!word) return; if(cw+ww>lim && cur){ out.push(cur.replace(/\s+$/,'')); cur=word.replace(/^\s+/,''); cw=textW(cur,1); } else { cur+=word; cw+=ww; } word=''; ww=0; };
    for(const ch of para){
      const w=charW(ch), latin=/[A-Za-z0-9'’\-_.,!?%:;()#&@$+=*<>\/]/.test(ch);
      if(latin){ word+=ch; ww+=w; continue; }
      flushWord();
      if(ch===' '){ if(cur){ cur+=' '; cw+=w; } continue; }
      if(cw+w>lim && cur){ if(/[，。！？、：；」』）…—,.!?]/.test(ch)){ cur+=ch; cw+=w; continue; } out.push(cur); cur=ch; cw=w; } else { cur+=ch; cw+=w; }
    }
    flushWord(); out.push(cur);
  }
  return out;
}
// 画文字。opts:{sc, color, align:'left'|'center'|'right', outline, alpha, vcenter}  返回宽度(画布像素)
const GLYPH_FIX=[[/[’‘]/g,"'"],[/✓|✔/g,'★'],[/⚠\uFE0F?/g,'!'],[/✕|✖/g,'×'],[/⚡/g,'◆'],[/🗑\uFE0F?\s?/g,''],[/🥁|📂|↩\uFE0F?/g,'']];
function fixGlyphs(s){ for(const [re,r] of GLYPH_FIX) s=s.replace(re,r); return s; }
export function text(str,x,y,o){
  o=o||{}; let sc=o.sc||2; if(BIG){ if(sc<2){ if(!o.keep) return 0; sc=3; } else if(sc===2) sc=3; } str=fixGlyphs(String(str)); if(!str) return 0;
  const s=textSprite(str,o.color||UC.txt,o.outline===false?null:(o.outline||UC.ink));
  const wd=s.w*sc, ht=s.h*sc;
  let dx=Math.round(x), dy=Math.round(y);
  if(o.align==='center') dx-=Math.round(wd/2/sc)*sc; else if(o.align==='right') dx-=wd;
  if(o.vcenter) dy-=7*sc;
  dx-=TPAD*sc; dy-=TPAD*sc;
  const pa=MC.globalAlpha; if(o.alpha!=null) MC.globalAlpha=pa*clamp(o.alpha,0,1);
  MC.imageSmoothingEnabled=false; MC.drawImage(s.c,dx,dy,wd,ht);
  MC.globalAlpha=pa;
  return wd-TPAD*2*sc;
}
// 多行文字(自动换行),返回总高度
export function textBlock(str,x,y,maxW,o){ o=o||{}; const sc=(BIG&&(o.sc||2)<=2)?3:(o.sc||2), lh=BIG?Math.max(o.lh||0,15*sc):(o.lh||(16*sc)); const ls=wrap(str,maxW,sc); ls.forEach((ln,i)=>text(ln,x,y+i*lh,o)); return ls.length*lh; }

/* ---------------- UI 图元(画布像素,按 2px 网格对齐) ---------------- */
const g2 = v => Math.round(v/2)*2;
export function rect(x,y,w,h,c,a){ if(a!=null){ const pa=MC.globalAlpha; MC.globalAlpha=pa*a; MC.fillStyle=c; MC.fillRect(g2(x),g2(y),g2(w),g2(h)); MC.globalAlpha=pa; } else { MC.fillStyle=c; MC.fillRect(g2(x),g2(y),g2(w),g2(h)); } }
export function panel(x,y,w,h,o){
  o=o||{}; const e=o.edge||UC.edge, f=o.fill||'rgba(7,6,16,0.88)';
  x=g2(x); y=g2(y); w=g2(w); h=g2(h);
  MC.fillStyle=f; MC.fillRect(x,y,w,h);
  MC.fillStyle=e; MC.fillRect(x,y,w,2); MC.fillRect(x,y+h-2,w,2);
  MC.fillStyle=rgba(e,0.45); MC.fillRect(x,y,2,h); MC.fillRect(x+w-2,y,2,h);
  MC.fillStyle=rgba(e,0.16); MC.fillRect(x+6,y+6,w-12,2);
  MC.fillStyle=e; for(const [cx,cy] of [[x,y],[x+w-2,y],[x,y+h-2],[x+w-2,y+h-2]]){ MC.fillRect(cx-4,cy,10,2); MC.fillRect(cx,cy-4,2,10); }
  if(o.glow){ MC.fillStyle=rgba(e,0.10); MC.fillRect(x-4,y-4,w+8,4); MC.fillRect(x-4,y+h,w+8,4); }
}
// 按钮:sel=光标所在(手势选中) hot=鼠标悬停
export function button(label,x,y,w,h,o){
  o=o||{}; const dis=o.disabled, sel=o.sel, hot=o.hot;
  const e=dis?PH.y[2]:(o.edge||(sel?UC.gold:hot?PH.c[4]:PH.v[3]));
  const f=o.fill||(sel?'rgba(58,40,22,0.90)':hot?'rgba(14,30,52,0.90)':'rgba(10,9,24,0.86)');
  panel(x,y,w,h,{edge:e,fill:f});
  if(sel){ const tx=g2(x)+10, ty=g2(y+h/2)-6; MC.fillStyle=UC.gold; MC.fillRect(tx,ty,4,12); MC.fillRect(tx+4,ty+2,2,8); MC.fillRect(tx+6,ty+4,2,4); }
  const sc=(BIG&&(o.sc||2)<=2)?3:(o.sc||2), al=o.align||'center', tx=al==='left'?x+(sel?30:22):x+w/2;
  const col=dis?PH.y[3]:(o.color||(sel?PH.g[6]:UC.txt));
  if(o.sub && !BIG){ const lh=14*sc, top=Math.round((y+(h-(lh+4+14))/2)/2)*2; text(label,tx,top,{sc,color:col,align:al}); text(o.sub,tx,top+lh+4,{sc:1,color:dis?PH.y[2]:(o.subColor||PH.v[4]),align:al}); }
  else text(label,tx,y+h/2,{sc,color:col,align:al,vcenter:true});
  if(o.right && (!BIG || (o.rightSc||1)>=2)) text(o.right,x+w-18,y+h/2,{sc:o.rightSc||1,color:o.rightColor||UC.dim,align:'right',vcenter:true});      // 大字档:右侧的小字附注不画
}
export function bar(x,y,w,h,frac,c,o){
  o=o||{}; x=g2(x); y=g2(y); w=g2(w); h=g2(h); frac=clamp(frac,0,1);
  MC.fillStyle=o.bg||'rgba(5,4,12,0.85)'; MC.fillRect(x-2,y-2,w+4,h+4);
  MC.fillStyle=o.track||PH.n[3]; MC.fillRect(x,y,w,h);
  MC.fillStyle=c; MC.fillRect(x,y,g2(w*frac),h);
  if(o.hi){ MC.fillStyle=o.hi; MC.fillRect(x,y,g2(w*frac),2); }
  if(o.seg){ MC.fillStyle=o.bg||PH.n[0]; for(let i=1;i<o.seg;i++) MC.fillRect(x+g2(w*i/o.seg),y,2,h); }
}
export function uiDiamond(x,y,r,c,hollow){
  x=g2(x); y=g2(y); r=g2(r); MC.fillStyle=c;
  for(let dy=-r; dy<=r; dy+=2){ const hw=r-Math.abs(dy); if(hollow && hw>2 && Math.abs(dy)<r-2){ MC.fillRect(x-hw,y+dy,2,2); MC.fillRect(x+hw-2,y+dy,2,2); } else MC.fillRect(x-hw,y+dy,hw*2||2,2); }
}
// UI 里画一个世界风格的记号/小图:先画到小缓冲,再整数倍放大
const icoC = mk(48,48), ICO = icoC.getContext('2d');
export function uiToken(x,y,hand,dir,sc,bright,dual){
  const prev=T; tgt(ICO); ICO.clearRect(0,0,48,48);
  if(dual) drawDualToken(24,24,dual,1,bright); else drawToken(24,24,hand,dir,1,bright);
  tgt(prev);
  MC.imageSmoothingEnabled=false; const s=(sc||4); MC.drawImage(icoC,Math.round(x-24*s),Math.round(y-24*s),48*s,48*s);
}
// 头像 36×36:主角兜帽(无脸,说话时虚空里是波形)/ 碎片八面体 / 其他角色剪影
const portC = mk(36,36), PORT = portC.getContext('2d');
export function portrait(who,talking,t,marks){
  const prev=T; tgt(PORT); PORT.clearRect(0,0,36,36); R(0,0,36,36,PH.n[1]);
  if(who==='frag'){
    const o={mesh:MESH.oct,x:0,y:0,z:0,s:1,ry:t*1.1,rx:0.45,ramp:FRAG_RAMP,light:V3.norm([-0.4,0.7,-0.6]),missing:new Set([1,6]),missColor:PH.g[4],edge:talking&&Math.floor(t*8)%2?PH.g[6]:null};
    glow(18,18,16,PH.g[4],0.3);
    draw3D([o],{ortho:true,cx:18,cy:18+Math.round(Math.sin(t*2)),s:12.5});
  } else if(who && who.startsWith('enemy') || (CHARS[who]&&CHARS[who].shape==='obelisk')){
    const ch=CHARS[who]||{}; const o={mesh:ENEMY_MESH,x:0,y:0,z:0,s:1,ry:t*0.6,ramp:BODY_RAMP,light:B_LIGHT,amb:0.3,skip:fi=>E_SKIP.has(fi),emitTag:{band:talking&&Math.floor(t*8)%2?PH.y[6]:(ch.visor||PH.g[4])},tagBias:{band:-0.6},edge:PH.v[0]};
    draw3D([o],{ortho:true,cx:18,cy:20,s:10});
  } else if(CHARS[who] && CHARS[who].shape==='glitch'){
    for(let i=0;i<9;i++){ const a=i*0.7+t*(1+i*0.1), r=4+(i%3)*4; const x=18+Math.cos(a)*r, y=18+Math.sin(a*1.3)*r; R(x-2,y-2,4,4,[PH.t[3],PH.m[3],PH.c[4],PH.v[4],PH.g[4]][i%5]); }
    if(talking) R(10,17,16,1,PH.y[6]);
  } else {
    // 半身像:大头 + 露出上半截的多边形身体(和场上的形态一致)
    const F=charForm(who,marks), pal=F.pal, acc=F.acc||[];
    const body=(SHAPES[F.shape]||SHAPES.gem).map(p=>[18+p[0]*11, 42+p[1]*13]);
    poly(body,pal.dark); poly(leftHalf(body,18),pal.lit); rimEdges(body,[18,42,pal.rim]);
    (pal.marks||[]).forEach((mc,i)=>R(8+i*4,32,2,2,mc));
    glow(18,33,5,pal.core,0.5); diamond(18,33,2,pal.core);
    const head=headPts(F.head,18,15,10.5);
    poly(head,pal.dark); poly(leftHalf(head,18),pal.lit); rimEdges(head,[18,15,pal.rim]);
    if(acc.includes('helmet')) R(6,3,24,4,pal.dark);
    if(acc.includes('antenna')){ line(14,5,10,0,pal.rim); P(10,0,pal.eye); }
    const eyeC=pal.slit||(acc.includes('visor')?pal.eye:(pal.void||PH.n[0]));
    const ew=pal.slit?6:10, ex=pal.slit?21:19;                      // 主角的金色眼缝短一些(第四轮)
    if(talking){ for(let i=0;i<ew;i+=2){ const hh=Math.max(1,Math.round(Math.abs(Math.sin(t*16+i*1.3))*4.5)); R(ex+i,16-hh,1,hh*2,pal.eye||PH.y[6]); } }
    else R(ex,15,ew,2,eyeC);
  }
  tgt(prev);
  return portC;
}
export function drawPortrait(who,x,y,talking,t,marks,sc){
  const c=portrait(who,talking,t,marks); MC.imageSmoothingEnabled=false; MC.drawImage(c,Math.round(x),Math.round(y),36*(sc||4),36*(sc||4));
}

/* =====================================================================
   场景 SCENES
   ===================================================================== */
export const HZ = 86;                                     // 地平线 horizon row
const BCAM0 = { x:0, y:1.6, z:0, f:170, cx:160, cy:86 };
const B_LIGHT = V3.norm([0.62,0.42,0.66]);
const RIMS = [ { dir:[1,0,0], th:0.5, c:PH.p[2] }, { dir:[-1,0,0], th:0.55, c:PH.v[0] } ];
const BODY_RAMP = [PH.n[2],PH.n[3],PH.n[4],PH.n[5],PH.v[0],PH.v[1],PH.p[2]];
const BOSS_RAMP = [PH.n[1],PH.n[2],PH.m[0],PH.n[5],PH.m[1],PH.m[2],PH.p[3]];
const SELF_RAMP = [PH.n[0],PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.v[0],PH.v[1]];
const FIST_RAMP = [PH.n[4],PH.n[5],PH.v[0],PH.v[1],PH.v[2],PH.p[3]];
// 战斗里的敌人比过场里亮一档:背景压暗以后,靠明度差把它托出来
const BODY_RAMP_B = [PH.n[4],PH.n[5],PH.v[0],PH.v[0],PH.v[1],PH.v[2],PH.p[3]];
const BOSS_RAMP_B = [PH.n[3],PH.n[5],PH.m[0],PH.m[0],PH.m[1],PH.m[2],PH.p[3]];
const FRAG_RAMP = [PH.g[1],PH.g[2],PH.g[3],PH.g[4],PH.g[5],PH.g[6]];
const O_LIGHT = V3.norm([-0.35,0.55,-0.75]);
const ENEMY_MESH = meshMerge([
  { mesh:MESH.hex, tf:{x:0,y:0,z:0,sx:0.85,sy:1.35,sz:0.85}, tag:'body' },
  { mesh:MESH.hex, tf:{x:0,y:0.55,z:0,sx:0.9,sy:0.075,sz:0.9}, tag:'band' },
  { mesh:MESH.cap, tf:{x:0,y:1.35,z:0,sx:0.85,sy:0.95,sz:0.85}, tag:'cap' },
  { mesh:MESH.tip, tf:{x:0,y:-1.35,z:0,sx:0.85,sy:0.75,sz:0.85}, tag:'tip' }
]);
const E_SKIP = new Set([6,7,14,15,22,29]);
const MISS_ORDER = [17,1,21,5,16,0,19,2,23,4];
export const HAND_REST = { L:[70,120], R:[250,120] };
// 攻击提示的走法(第七轮):'lane' = 在它要砸的那一侧出现,沿一条直线朝你逼近、由小变大(默认,双手也上移了一些);
// 'arc' = 旧的走法:从敌人拳头沿弧线绕到圈上(双手在原来的位置)。⚙ 里可以切换对比。
let CUE='lane';
const CUE_VP=[160,60], CUE_FAR=0.36;
export function setCue(mode){ CUE=mode==='arc'?'arc':'lane'; HAND_REST.L[1]=HAND_REST.R[1]=CUE==='arc'?131:120; }
// 每只手外面一个接收圈,分三段:上、下、朝身体中线的那一侧 = 这只手能挥的三个方向。
// 敌人的攻击砸向圈上的哪一段,那一段从它出手起就亮着:亮哪一段,就朝哪边出拳;攻击碰到圈的那一刻 = 节拍。
export const RING_R=22, ARC_HALF=0.66, SLOT_OFF=25, SLOT_K=2.2, NOTE_S=SLOT_K/TOKEN_K;
export function slotPos(h,dir){ const p=HAND_REST[h], v=dirVec(h,dir); return [p[0]+v[0]*SLOT_OFF, p[1]+v[1]*SLOT_OFF]; }
function ringAng(h,dir){ return dir==='u'?-Math.PI/2:dir==='d'?Math.PI/2:(h==='L'?0:Math.PI); }
// 像素弧线:wd = 粗细,dot = 虚线。同一个像素只画一次,半透明时不会叠出深浅不匀
function arcPx(cx,cy,r,a0,a1,c,wd,dot){
  T.fillStyle=c; const X=Math.round(cx), Y=Math.round(cy), w=wd||1, seen=new Set();
  for(let rr=r-(w-1)/2; rr<=r+(w-1)/2+1e-6; rr+=0.5){ const n=Math.max(2,Math.ceil(Math.abs(a1-a0)*rr*1.6));
    for(let i=0;i<=n;i++){ if(dot && (Math.floor(i/3)&1)) continue; const a=a0+(a1-a0)*i/n, px=X+Math.round(Math.cos(a)*rr), py=Y+Math.round(Math.sin(a)*rr), key=px*1024+py;
      if(seen.has(key)) continue; seen.add(key); T.fillRect(px,py,1,1); } }
}
// 章节 → 背景;普通敌人护目镜颜色按章节变(红线=红,自由地=薄荷,断后=橙,编外=琥珀)
export const CHAPTER_BG = { prologue:'intranet', ch1:'city', ch2:'slum', ch3:'ruins', ch4:'rebelnet', ch5:'raincam' };
const VISOR = { intranet:PH.g[4], city:PH.m[3], slum:PH.t[3], ruins:PH.g[3], rebelnet:PH.g[4], raincam:PH.c[4], mind:PH.v[4] };

/* ---------- 背景:天空部分预渲染缓存(W×HZ),地面每帧画 ---------- */
const SKY = {};
function skyCanvas(key){
  if(SKY[key]) return SKY[key];
  const c=mkc(W,HZ), x=c.getContext('2d'), prev=T; tgt(x);
  ({city:skyDusk, slum:skySlum, ruins:skyRuins, rebelnet:skyRebel, raincam:skyRain, mind:skyMind, intranet:skyIntranet, title:skyDusk}[key]||skyDusk)();
  tgt(prev); SKY[key]=c; return c;
}
function skyDusk(){
  gradV(0,0,W,HZ,[[0,PH.n[1]],[0.3,PH.n[3]],[0.55,PH.n[5]],[0.72,PH.p[0]],[0.86,PH.p[1]],[0.95,PH.p[2]],[1,PH.p[3]]]);
  glow(160,HZ+4,120,PH.p[3],0.5); glow(160,HZ+2,60,PH.p[4],0.42); glow(160,HZ,24,PH.g[6],0.32);
  const r=mulberry(9); for(let i=0;i<60;i++){ const sx=r()*W, sy=r()*42; P(sx,sy, r()<0.2?PH.y[5]:PH.v[1]); }
  for(let i=0;i<34;i++){ const bx=Math.floor(r()*W), bw=3+Math.floor(r()*9), bh=2+Math.floor(r()*7); if(Math.abs(bx-160)<34) continue; R(bx,HZ-bh,bw,bh,PH.p[0]); }
  let yb=HZ; [[4,98,11],[14,88,9],[24,78,9],[34,68,8]].forEach(([x0,x1,hh])=>{ R(x0,yb-hh,x1-x0,hh,PH.n[3]); R(x1-2,yb-hh,2,hh,PH.p[1]); R(x0,yb-hh,x1-x0,1,PH.n[5]); yb-=hh; });
  R(44,yb-9,14,9,PH.n[2]); R(56,yb-9,2,9,PH.p[1]); poly([[42,yb-9],[60,yb-9],[51,yb-16]],PH.n[3]); line(51,yb-16,60,yb-9,PH.p[2]);
  R(49,yb-6,4,6,PH.g[4]); glow(51,yb-3,10,PH.g[4],0.5);
  R(108,24,8,HZ-24,PH.n[2]); R(114,24,2,HZ-24,PH.p[1]); R(109,40,5,8,PH.n[0]); R(109,60,5,8,PH.n[0]);
  poly([[106,24],[118,24],[112,16]],PH.n[3]); line(112,16,118,24,PH.p[2]);
  isoBox(112,6,5,5,5,PH.n[5],PH.n[3],PH.p[1]);
  R(222,40,9,HZ-40,PH.n[3]); R(222,40,2,HZ-40,PH.p[1]); R(257,40,9,HZ-40,PH.n[3]); R(257,40,2,HZ-40,PH.p[1]);
  for(let a=Math.PI;a<=Math.PI*2+0.01;a+=0.03){ const cx=244, cy=40; for(let rr=13; rr<=22; rr++) P(cx+Math.cos(a)*rr, cy+Math.sin(a)*rr, rr<15?PH.p[1]:PH.n[3]); }
  R(240,14,8,6,PH.n[3]); diamond(244,11,3,PH.g[4]); glow(244,11,9,PH.g[4],0.6);
  for(let i=0;i<6;i++){ const sx=276+i*7, hh=9*(i+1); R(sx,HZ-hh,7,hh,PH.n[3]); R(sx,HZ-hh,1,hh,PH.p[1]); R(sx,HZ-hh,7,1,PH.n[5]); }
  R(311,HZ-72,9,18,PH.n[2]); R(311,HZ-72,1,18,PH.p[1]); poly([[309,HZ-72],[322,HZ-72],[316,HZ-80]],PH.n[3]);
  R(314,HZ-66,3,6,PH.g[4]); glow(315,HZ-63,8,PH.g[4],0.45);
  isoBox(70,18,6,6,6,PH.n[5],PH.n[3],PH.p[1]); isoBox(196,28,4,4,4,PH.n[5],PH.n[3],PH.p[1]); isoBox(160,10,3,3,3,PH.n[5],PH.n[3],PH.p[1]);
}
function skySlum(){
  gradV(0,0,W,HZ,[[0,PH.n[0]],[0.35,PH.n[2]],[0.7,PH.t[0]],[1,PH.t[1]]]);
  const r=mulberry(31); for(let i=0;i<70;i++){ const sx=r()*W, sy=r()*50; P(sx,sy, r()<0.25?PH.t[4]:PH.n[5]); }
  // 极光 aurora ribbons
  lighter(()=>{ for(let b=0;b<3;b++) for(let x=0;x<W;x++){ const y0=14+b*9+Math.sin(x*0.028+b*1.7)*7+Math.sin(x*0.071+b)*3; const h=10+Math.sin(x*0.05+b*2)*4;
    const g=T.createLinearGradient(0,y0,0,y0+h); g.addColorStop(0,rgba(b===1?PH.v[3]:PH.t[3],0)); g.addColorStop(0.5,rgba(b===1?PH.v[3]:PH.t[3],0.16)); g.addColorStop(1,rgba(PH.t[2],0)); T.fillStyle=g; T.fillRect(x,y0,1,h); } });
  glow(160,HZ,110,PH.t[2],0.28);
  // 远处低矮剪影
  for(let i=0;i<40;i++){ const bx=Math.floor(r()*W), bw=4+Math.floor(r()*10), bh=3+Math.floor(r()*9); R(bx,HZ-bh,bw,bh,PH.n[2]); }
  // 高脚棚屋 stilt shacks + 灯笼
  const shacks=[[18,70,16,9,14],[52,62,12,8,22],[86,74,10,7,10],[214,72,12,8,12],[246,60,18,10,24],[288,70,14,8,14]];
  const tops=[];
  for(const [sx,sy,wd,dp,ht] of shacks){
    for(let k=0;k<3;k++) line(sx-2+k*6,sy+2,sx-2+k*6,HZ,PH.n[2]);
    const B=isoBox(sx,sy,wd,dp,ht,PH.t[1],PH.n[4],PH.n[3],null);
    isoRoof(sx,sy,wd,dp,ht,6,PH.t[2],PH.t[1]);
    for(let k=0;k<3;k++){ const p=B(wd,2+k*3,ht*0.5); if(r()<0.8){ R(p[0]-1,p[1]-1,2,2,r()<0.7?PH.g[4]:PH.m[3]); } }
    const ap=B(wd/2,dp/2,ht+6); tops.push(ap);
  }
  for(let i=0;i+1<tops.length;i++){ const a=tops[i], b=tops[i+1]; if(Math.abs(a[0]-b[0])>90) continue;
    for(let k=0;k<=12;k++){ const u=k/12, x=lerp(a[0],b[0],u), y=lerp(a[1],b[1],u)+Math.sin(u*Math.PI)*8; P(x,y,PH.n[5]); if(k%2===0 && k>0 && k<12){ P(x,y+1,k%4?PH.g[4]:PH.m[4]); glow(x,y+1,4,PH.g[4],0.35); } } }
  // 漂浮的数据包 floating packets
  for(let i=0;i<12;i++){ const x=20+r()*280, y=8+r()*50; R(x,y,2,2,r()<0.5?PH.t[4]:PH.c[4]); glow(x+1,y+1,4,PH.t[3],0.35); }
}
function skyRuins(){
  gradV(0,0,W,HZ,[[0,PH.n[0]],[0.4,PH.n[2]],[0.75,PH.p[0]],[0.92,PH.g[1]],[1,PH.g[2]]]);
  const r=mulberry(5); for(let i=0;i<40;i++){ P(r()*W,r()*40, r()<0.2?PH.v[3]:PH.n[4]); }
  // 断裂的巨环
  for(let a=Math.PI*1.03;a<Math.PI*1.97;a+=0.006){ if(a>Math.PI*1.42&&a<Math.PI*1.49) continue; const br=a>Math.PI*1.49; const x=220+Math.cos(a)*70+(br?3:0), y=HZ+6+Math.sin(a)*70+(br?4:0); R(x,y,2,2,br?PH.v[1]:PH.v[3]); }
  // 烟柱
  for(let k=0;k<4;k++){ const x0=40+k*80+r()*20; for(let y=HZ;y>8;y-=2){ const w0=6+(HZ-y)*0.18, ox=Math.sin(y*0.08+k)*4+(HZ-y)*0.15; withAlpha(0.5,()=>R(x0+ox-w0/2,y,w0,2,PH.n[1])); } }
  glow(70,HZ,70,PH.g[3],0.45); glow(250,HZ,80,PH.g[3],0.4); glow(160,HZ+6,120,PH.g[2],0.3);
  // 远处断楼
  for(let bx=0; bx<W;){ const w0=12+Math.floor(r()*22), h0=18+Math.floor(r()*44); let yy=HZ, ww=w0, xx=bx;
    for(let tier=0; tier<3 && yy>HZ-h0; tier++){ const th=Math.floor(h0/3)+Math.floor(r()*6); R(xx,yy-th,ww,th,PH.n[1]); R(xx,yy-th,ww,1,PH.n[3]); R(xx+ww-1,yy-th,1,th,PH.g[0]);
      for(let wy=yy-th+3; wy<yy-2; wy+=4) for(let wx=xx+2; wx<xx+ww-2; wx+=3) if(r()<0.1) P(wx,wy,r()<0.7?PH.g[2]:PH.g[4]);
      yy-=th; const inset=2+Math.floor(r()*4); xx+=inset; ww-=inset*2; if(ww<5) break; }
    if(r()<0.5){ poly([[xx,yy],[xx+ww,yy],[xx+ww*0.7,yy-6-r()*8]],PH.n[1]); }
    bx+=w0+2+Math.floor(r()*12); }
}
function skyRebel(){
  // 地下仓/编外:琥珀色拱廊,一点透视到消失点(160,86)
  gradV(0,0,W,HZ,[[0,PH.n[0]],[0.5,PH.n[1]],[1,PH.n[3]]]);
  const vx=160, vy=HZ-6;
  for(let i=0;i<9;i++){ const k=Math.pow(0.72,i), hw=150*k+8, top=vy-80*k-4;
    const c=i<2?PH.n[3]:i<5?PH.n[4]:PH.n[5];
    // 拱
    for(let a=Math.PI;a<=2*Math.PI;a+=0.02){ const x=vx+Math.cos(a)*hw, y=top+Math.sin(a)*hw*0.35+hw*0.35; R(x,y,Math.max(1,3*k),Math.max(1,3*k),c); }
    R(vx-hw-3*k,top+hw*0.35,Math.max(1,6*k),vy-top,c); R(vx+hw-3*k,top+hw*0.35,Math.max(1,6*k),vy-top,c);
    if(i%2===0){ const lx=vx-hw*0.55, rx2=vx+hw*0.55, ly=top+hw*0.12+4; R(lx,ly,2,2,PH.g[5]); R(rx2,ly,2,2,PH.g[5]); glow(lx+1,ly+1,14*k+4,PH.g[3],0.6); glow(rx2+1,ly+1,14*k+4,PH.g[3],0.6); }
    R(vx-hw,top+hw*0.35-1,hw*2,1,i<4?PH.g[1]:PH.g[2]);
  }
  // 机柜 + LED
  const r=mulberry(12);
  for(let side of [-1,1]) for(let i=0;i<6;i++){ const k=Math.pow(0.75,i), x=vx+side*(130*k+14), w0=Math.max(2,18*k), h0=60*k+6, y0=vy-h0;
    R(side<0?x-w0:x,y0,w0,h0,PH.n[2]); R(side<0?x-1:x,y0,1,h0,PH.n[4]);
    for(let j=0;j<h0-4;j+=Math.max(2,5*k)) if(r()<0.6) P((side<0?x-w0:x)+2+r()*(w0-4),y0+2+j, r()<0.5?PH.t[3]:PH.g[4]); }
  // 垂下的线缆
  for(let i=0;i<7;i++){ const x0=20+i*45, sag=10+r()*20; for(let x=x0;x<x0+40;x++){ const u=(x-x0)/40; P(x,6+Math.sin(u*Math.PI)*sag,PH.n[0]); } }
  glow(vx,vy,40,PH.g[4],0.45); glow(vx,vy,14,PH.g[6],0.4);
}
function skyRain(){
  gradV(0,0,W,HZ,[[0,PH.n[1]],[0.6,PH.n[3]],[1,PH.c[0]]]);
  const r=mulberry(77);
  for(let bx=0;bx<W;){ const w0=10+Math.floor(r()*24), h0=20+Math.floor(r()*56); R(bx,HZ-h0,w0,h0,r()<0.5?PH.n[2]:PH.n[1]);
    for(let wy=HZ-h0+3; wy<HZ-2; wy+=4) for(let wx=bx+2; wx<bx+w0-2; wx+=3) if(r()<0.18) P(wx,wy,r()<0.6?PH.c[3]:PH.g[4]);
    if(r()<0.25){ R(bx+2,HZ-h0+6,Math.min(8,w0-4),3,PH.m[3]); glow(bx+6,HZ-h0+7,8,PH.m[3],0.4); }
    bx+=w0+1+Math.floor(r()*6); }
  glow(160,HZ,140,PH.c[1],0.25);
}
function skyMind(){
  gradV(0,0,W,HZ+20,[[0,PH.v[2]],[0.28,PH.v[4]],[0.6,PH.p[3]],[0.86,PH.p[4]],[1,PH.p[5]]]);
  glow(236,HZ-8,110,PH.p[5],0.4); ell(236,HZ-8,13,13,PH.g[6]); glow(236,HZ-8,28,PH.g[6],0.35);
  const r=mulberry(17);
  for(let i=0;i<7;i++) cloudBlob(20+i*48+r()*20, 26+r()*30, 26+r()*26, PH.g[6], PH.p[5], PH.v[5]);
  for(let bx=12; bx<300; bx+=70+Math.floor(r()*30)) mvTower(bx,HZ+4+Math.floor(r()*6),r,0.7+r()*0.25,true);
}
function skyIntranet(){
  gradV(0,0,W,HZ,[[0,PH.n[0]],[0.5,PH.n[1]],[0.85,PH.n[3]],[1,PH.n[4]]]);
  for(let i=0;i<46;i++){ const sx=hash2(i,1,4)*W, sy=hash2(i,2,4)*56; P(sx,sy,i%6?PH.v[0]:PH.v[4]); }
  glow(160,HZ,160,PH.v[0],0.32); glow(160,HZ,70,PH.v[2],0.22);
}
function cloudBlob(cx,cy,wd,top,mid,low){ const r=mulberry(Math.floor(cx*7+cy)); const n=4+Math.floor(wd/14);
  for(let i=0;i<n;i++){ const x0=cx-wd/2+i*wd/(n-1), rr=6+r()*wd*0.18; ell(x0,cy-rr*0.35,rr,rr*0.7,low); }
  for(let i=0;i<n;i++){ const x0=cx-wd/2+i*wd/(n-1), rr=5+r()*wd*0.16; ell(x0,cy-rr*0.6-2,rr,rr*0.7,mid); }
  for(let i=1;i<n-1;i++){ const x0=cx-wd/2+i*wd/(n-1), rr=4+r()*wd*0.12; ell(x0-2,cy-rr-4,rr,rr*0.65,top); } }
function mvTower(ox,oy,r,scale,far){
  const T1=PH.g[6], L1=far?PH.p[5]:PH.p[4], R1=far?PH.v[4]:PH.v[3], D=far?PH.v[3]:PH.v[1];
  const wd=Math.floor((12+r()*6)*scale), ht=Math.floor((26+r()*30)*scale);
  const B=isoBox(ox,oy,wd,wd,ht,T1,L1,R1);
  isoArchL(B,wd,wd*0.32,wd*0.68,ht*0.28,D);
  for(let k=0;k<2;k++) isoSlitR(B,wd,wd*(0.3+k*0.35),ht*0.55,ht*0.75,D);
  let top=B(3*scale,3*scale,ht); const w2=wd-Math.floor(6*scale);
  if(w2>4){ const h2=Math.floor((10+r()*14)*scale); const B2=isoBox(top[0],top[1],w2,w2,h2,T1,L1,R1);
    if(r()<0.6) isoRoof(top[0],top[1],w2,w2,h2,Math.floor(10*scale),PH.t[3],PH.t[2]); else { const tp=B2(w2/2,w2/2,h2); diamond(Math.round(tp[0]),Math.round(tp[1])-3,2,PH.g[4]); } }
  if(r()<0.5){ const fx=ox+wd+Math.floor(8*scale), fy=oy-ht-Math.floor(r()*20*scale); isoBox(fx,fy,Math.floor(6*scale),Math.floor(6*scale),Math.floor(6*scale),T1,L1,R1); }
}
// 天空的活动部分(每帧):信标闪烁、雨、极光漂移……
function skyLive(key,t){
  if(key==='city'){ const on=Math.floor(t*1.6)%2===0; if(on){ R(111,20,2,2,PH.m[3]); glow(112,21,6,PH.m[3],0.6); R(314,HZ-82,2,2,PH.m[3]); glow(315,HZ-81,6,PH.m[3],0.5); } }
  else if(key==='slum'){ for(let i=0;i<6;i++){ const x=(i*61+t*6)%W, y=12+Math.sin(t*0.6+i)*6+i*5; P(x,y,PH.t[4]); } }
  else if(key==='ruins'){ for(let i=0;i<10;i++){ const x=(i*37+t*(4+i%3))%W, y=HZ-((t*(8+i%4*3)+i*17)%70); P(x,y,i%3?PH.g[3]:PH.g[5]); } }
  else if(key==='rebelnet'){ const k=0.5+0.5*Math.sin(t*2.2); glow(160,HZ-6,18+k*6,PH.g[5],0.25+k*0.15); }
}
// 地面:倒影水面 / 裂地 / 湿地 / 云海 / 镜面
function drawFloor(key,t,cam){
  const sky=skyCanvas(key);
  if(key==='ruins'){
    gradV(0,HZ,W,H-HZ,[[0,PH.n[2]],[0.3,PH.n[1]],[1,PH.n[0]]]);
    lighter(()=>{ glow(160,HZ+2,120,PH.g[2],0.35); });
    const r=mulberry(44);
    for(let i=0;i<10;i++){ let px=r()*W, py=HZ+6+r()*(H-HZ-10), ang=(r()-0.5)*1.0+(r()<0.5?0:Math.PI); const len=6+r()*16, hot=Math.floor(t*1.5+i*1.7)%9===0;
      for(let s2=0;s2<len;s2+=3){ ang+=(r()-0.5)*0.9; const sc2=0.5+(py-HZ)/70; const nx=px+Math.cos(ang)*3*sc2, ny=py+Math.sin(ang)*1.0*sc2; line(px,py,nx,ny,hot?PH.g[2]:PH.g[0]); px=nx; py=ny; } }
    lighter(()=>{ for(let i=0;i<5;i++){ const x=hash2(i,9,9)*W, y=HZ+10+hash2(i,8,9)*(H-HZ-20); glow(x,y,10+6*Math.sin(t*1.3+i),PH.g[2],0.18); } });
    for(let i=0;i<16;i++){ const x=(hash2(i,7,1)*W+t*12*(0.5+hash2(i,8,1)))%W, y=H-((t*(20+i*3)+i*29)%(H-HZ)); P(x,y,i%4?PH.g[3]:PH.g[5]); }
    return;
  }
  if(key==='intranet'){
    gradV(0,HZ,W,H-HZ,[[0,PH.n[3]],[0.25,PH.n[1]],[1,PH.n[0]]]);
    for(let gx=-6; gx<=6; gx++){ const a=proj(cam,[gx*0.9,0,4.3]), b=proj(cam,[gx*0.9,0,60]); if(a&&b) withAlpha(0.4,()=>line(a[0],a[1],b[0],b[1],PH.n[4])); }
    for(const gz of [4.6,5.4,6.4,7.8,9.6,12,15.5,20.5,28,40]){ const a=proj(cam,[-9,0,gz]), b=proj(cam,[9,0,gz]); if(a&&b) withAlpha(0.35,()=>line(a[0],a[1],b[0],b[1],PH.n[4])); }
    for(let zz=6; zz<34; zz+=1.4){ const q=proj(cam,[-0.4+zz*0.012,0,zz]); if(!q) continue; const k=1-(zz-6)/28; const on=((zz*0.7-t*1.2)%2+2)%2<0.5;
      const c=on?PH.v[4]:PH.v[1]; const w0=Math.max(1,Math.round(4*k)); R(q[0]-w0,q[1],w0*2,1,c); if(on) glow(q[0],q[1],6*k+2,c,0.3); }
    return;
  }
  const base = key==='slum'?[[0,PH.t[0]],[0.4,PH.n[2]],[1,PH.n[0]]] : key==='mind'?[[0,PH.p[4]],[0.45,PH.p[3]],[1,PH.v[3]]] : key==='rebelnet'?[[0,PH.n[3]],[0.4,PH.n[2]],[1,PH.n[0]]] : key==='raincam'?[[0,PH.c[0]],[0.4,PH.n[2]],[1,PH.n[0]]] : [[0,PH.n[3]],[0.4,PH.n[1]],[1,PH.n[0]]];
  gradV(0,HZ,W,H-HZ,base);
  const refA = key==='mind'?0.35:key==='rebelnet'?0.3:0.45;
  if(Q.lowFx) withAlpha(refA*0.8,()=>{ T.save(); T.translate(0,HZ*2); T.scale(1,-1); T.drawImage(sky,0,HZ-(H-HZ),W,H-HZ,0,HZ-(H-HZ),W,H-HZ); T.restore(); });   // 省电档:不做逐行波纹
  else withAlpha(refA,()=>{ for(let yy=0; yy<H-HZ; yy++){ const sy=HZ-1-Math.min(HZ-1,Math.floor(yy*0.9)); const dx=Math.round(Math.sin(yy*0.22+t*1.8)*(0.3+yy*0.035)); T.drawImage(sky,0,sy,W,1,dx,HZ+yy,W,1); } });
  const streak = key==='city'?PH.p[4]:key==='slum'?PH.t[3]:key==='mind'?PH.g[6]:key==='rebelnet'?PH.g[4]:PH.c[3];
  lighter(()=>{ for(let yy=HZ+2; yy<H; yy+=2){ const w0=6+(yy-HZ)*0.25, jit=Math.sin(yy*1.7+t*3)*3; if(hash2(yy,Math.floor(t*6),3)>0.35) R(160-w0/2+jit,yy,w0,1,rgba(streak,0.35)); } });
  for(const yy of [HZ+3,HZ+8,HZ+15,HZ+25,HZ+40,HZ+62]) withAlpha(0.35,()=>R(0,yy,W,1,key==='mind'?PH.v[4]:PH.n[4]));
  if(key==='mind'){ withAlpha(0.9,()=>{ for(let i=0;i<8;i++){ const cx=((i*53-t*4)%380+380)%380-30; cloudBlob(cx,HZ+16+((i*7)%10),40+(i%3)*14,PH.p[5],PH.p[4],PH.v[4]); } }); }
}
function drawRain(t,dense){
  const n=dense?90:60;
  for(let i=0;i<n;i++){ const x=(hash2(i,1,9)*W*1.3+t*40)%(W+30)-15, y=((hash2(i,2,9)*H)+t*(160+hash2(i,3,9)*80))%(H+20)-10; line(x,y,x-2,y+6,i%4?PH.c[2]:PH.c[4]); }
}
// 内网大厅(序章):柱廊 + 远处的门 + 系统之眼
let HALL=null;
function buildHall(){
  const objs=[]; const zs=[8.5,12,15.5,19,22.5,26,29.5];
  zs.forEach((z,i)=>{ for(const side of [-1,1]){ const x=side*(3.5+((i*37+side*11)%5)*0.08);
    const near=clamp((z-8)/22,0,1);
    const ramp=near<0.35?[PH.n[0],PH.n[1],PH.n[1],PH.n[2],PH.n[3],PH.n[4]]:near<0.7?[PH.n[1],PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.n[5]]:[PH.n[2],PH.n[2],PH.n[3],PH.n[4],PH.n[5],PH.v[0]];
    const rim={dir:[-side,0,0],th:0.5,c:near<0.4?PH.v[2]:PH.v[1]};
    const hgt=2.6+((i*53+(side>0?7:0))%9)*0.22;
    const broken=(side<0&&i===2)||(side>0&&i===4);
    if(!broken) objs.push({mesh:MESH.box,x,y:hgt,z,sx:0.26,sy:hgt,sz:0.26,ramp,rim,light:O_LIGHT});
    else { objs.push({mesh:MESH.box,x,y:0.9,z,sx:0.26,sy:0.9,sz:0.26,ramp,rim,light:O_LIGHT});
      objs.push({mesh:MESH.box,x:x+side*0.06,y:2.55,z,sx:0.26,sy:0.5,sz:0.26,rz:0.1*side,ramp,rim,light:O_LIGHT,edge:PH.v[2],float:1.2});
      objs.push({mesh:MESH.box,x:x-side*0.1,y:4.1,z,sx:0.26,sy:0.7,sz:0.26,rz:-0.16*side,ry:0.25,ramp,rim,light:O_LIGHT,edge:PH.v[2],float:2.1}); }
    objs.push({mesh:MESH.box,x,y:hgt*2+0.12,z,sx:0.34,sy:0.12,sz:0.34,ramp,rim:{dir:[0,1,0],th:0.5,c:PH.v[2]},light:O_LIGHT,hide:broken});
  }});
  const gR=[PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.n[5],PH.v[0]];
  objs.push({mesh:MESH.box,x:-1.7,y:2.6,z:34,sx:0.35,sy:2.6,sz:0.35,ramp:gR,light:O_LIGHT,edge:PH.v[3],gate:1});
  objs.push({mesh:MESH.box,x:1.7,y:2.6,z:34,sx:0.35,sy:2.6,sz:0.35,ramp:gR,light:O_LIGHT,edge:PH.v[3],gate:1});
  objs.push({mesh:MESH.box,x:0,y:5.45,z:34,sx:2.3,sy:0.28,sz:0.4,ramp:gR,light:O_LIGHT,edge:PH.v[3],gate:1});
  const r=mulberry(77);
  for(let i=0;i<14;i++) objs.push({mesh:i%3?MESH.box:MESH.oct,x:(r()*2-1)*3.6,y:1.6+r()*4.8,z:7+r()*20,s:0.07+r()*0.12,ramp:[PH.n[3],PH.n[4],PH.n[5],PH.v[0],PH.v[2],PH.v[4]],light:O_LIGHT,spin:0.3+r()*0.8,ph:r()*6,emit:r()<0.3?PH.g[4]:null,edge:null});
  return objs;
}
function hallObjs(t,alarm){
  if(!HALL) HALL=buildHall();
  const list=[];
  for(const o of HALL){ const c=Object.assign({},o);
    if(o.float) c.y=o.y+Math.sin(t*0.9+o.float)*0.08;
    if(o.spin){ c.ry=t*o.spin+o.ph; c.rx=t*o.spin*0.6; c.y=o.y+Math.sin(t*0.5+o.ph)*0.15; }
    if(alarm && o.gate) c.edge=Math.floor(t*2.2)%2===0?PH.g[4]:PH.g[2];
    list.push(c); }
  return list;
}
const HC={};
function hallCache(cam,stat){
  const key=cam.f+'|'+cam.cy+'|'+cam.y+'|'+(Math.round(cam.x*20)/20);
  let c=HC[key]; if(c) return c;
  const prev=T, refl=mkc(W,H), main=mkc(W,H);
  tgt(refl.getContext('2d')); draw3D(stat,Object.assign({},cam,{mirror:0}));
  tgt(main.getContext('2d')); draw3D(stat,cam);
  tgt(prev);
  const keys=Object.keys(HC); if(keys.length>6) delete HC[keys[0]];
  c=HC[key]={refl,main}; return c;
}
function drawEye(cam,t,al){
  const cz=44, cy=9.2, r=13, spd=al?1.6:0.35, head=(t*spd)%(Math.PI*2);
  ring3D(cam,0,cy,cz,r,0,0,160,(i,a)=>{ let d=(a-head)%(Math.PI*2); if(d<0) d+=Math.PI*2; if(d<0.9){ const k=1-d/0.9; return k>0.6?PH.y[6]:(al?PH.g[4]:PH.v[5]); } return (i%8===0)?(al?PH.g[3]:PH.v[4]):(al?PH.p[1]:PH.v[1]); },2);
  ring3D(cam,0,cy,cz,r-1.4,0,0,120,(i)=> i%10<5?(al?PH.g[1]:PH.n[4]):null,1);
  const c=proj(cam,[Math.cos(head)*r,cy+Math.sin(head)*r,cz]); if(c) glow(c[0],c[1],12,al?PH.g[4]:PH.v[4],0.6);
  const ctr=proj(cam,[0,cy,cz]); if(ctr){ glow(ctr[0],ctr[1],30,al?PH.g[2]:PH.v[1],0.25); diamond(Math.round(ctr[0]),Math.round(ctr[1]),2,al?PH.g[5]:PH.v[4]); }
}
// 完整背景(天空 + 活动层 + 地面);intranet 额外画 3D 大厅
export function backdrop(key,t,cam,opts){
  opts=opts||{}; cam=cam||BCAM0;
  R(0,0,W,H,PH.n[0]);
  const lx=Math.round(-(opts.lk||0)*4);
  T.drawImage(skyCanvas(key),lx,0); if(lx) T.drawImage(skyCanvas(key),lx+(lx<0?W:-W),0);
  if(key==='intranet') drawEye(cam,t,!!opts.alarm);
  skyLive(key,t);
  drawFloor(key,t,cam);
  if(key==='intranet'){
    // 柱廊的静态部分(柱子/柱头)按镜头缓存成两张图(倒影 + 本体),每帧只画浮动的碎块和门框
    const objs=hallObjs(t,!!opts.alarm), dyn=objs.filter(o=>o.float||o.spin||o.gate), hc=hallCache(cam,objs.filter(o=>!(o.float||o.spin||o.gate)));
    if(!Q.lowFx){ withAlpha(0.5,()=>{ T.drawImage(hc.refl,0,0); draw3D(dyn,Object.assign({},cam,{mirror:0})); }); }
    withAlpha(0.28,()=>R(0,HZ,W,H-HZ,PH.n[1]));
    draw3D(dyn.filter(o=>o.z>=12),cam); T.drawImage(hc.main,0,0); draw3D(dyn.filter(o=>o.z<12),cam);
    lighter(()=>gradV(0,HZ-26,W,40,[[0,rgba(PH.v[0],0)],[0.6,rgba(opts.alarm?PH.p[1]:PH.v[0],0.22)],[1,rgba(PH.v[0],0)]]));
  }
  if(opts.tint){ withAlpha(opts.tint[1],()=>{ lighter(()=>R(0,0,W,H,opts.tint[0])); }); }
}

/* =====================================================================
   第一人称对战 FIRST-PERSON BATTLE
   你的两只手 = 屏幕下方两团光核(左青 / 右品红);敌人的攻击是带箭头的记号,
   沿光轨从敌人的拳头飞到对应那只手——箭头 = 这一拳往哪边挥(↑高 / →←平 / ↓低)。
   view v 由 index.html 每帧组装(见 renderPixel)。
   ===================================================================== */
const BS = { seq:-1, parts:[], shards:[], swing:{L:{t:-9,dir:'s'},R:{t:-9,dir:'s'}}, knock:{L:-9,R:-9}, eHitT:-9, lastFaces:[], zoff:{}, slotFx:{}, slotMiss:{}, fistScr:{},
  ko:false, koT:-9, impactT:-9, waveT:-9, fx:[], fragT:-9, motes:null, scape:makeCape(8), skillT:-9, skillC:PH.g[5], lastTw:0, gateT:1e9, leanX:0, leanTo:0 };
function bReset(seq){
  Object.assign(BS,{ seq, parts:[], shards:[], swing:{L:{t:-9,dir:'s'},R:{t:-9,dir:'s'}}, knock:{L:-9,R:-9}, eHitT:-9, lastFaces:[], ko:false, koT:-9, impactT:-9, waveT:-9, fx:[], fragT:-9, skillT:-9, gateT:1e9, slotFx:{}, slotMiss:{} });
}
function missingSet(hpFrac){ const s=new Set(); const n=Math.floor((1-clamp(hpFrac,0,1))*8); for(let i=0;i<n;i++) s.add(MISS_ORDER[i]); return s; }
// 攻击的飞行路线:起点 = 敌人这一侧的拳头,终点 = 圈上要亮的那一段。三个方向三条不同的弧线——
// 上路从上面落到圈顶,中路沿身体中线下来再横着撞进圈的内侧,下路绕到底下兜上来;最后一小段都正对着亮起的那一段。
function railPts(h,cam,f,dir){ const s=proj(cam,[f.x,f.y,f.z]), e=dir?slotPos(h,dir):HAND_REST[h], iw=h==='L'?1:-1;
  if(CUE==='lane'){ const a=[e[0]+(CUE_VP[0]-e[0])*CUE_FAR, e[1]+(CUE_VP[1]-e[1])*CUE_FAR]; return {s:a, c:[(a[0]+e[0])/2,(a[1]+e[1])/2], e, fist:s}; }
  const c = dir==='u' ? [e[0]+iw*2, s[1]-6] : dir==='s' ? [s[0]+iw*4, e[1]-7] : dir==='d' ? [s[0]+iw*6, e[1]+14] : [lerp(s[0],e[0],0.85), lerp(s[1],e[1],0.05)-6];
  return {s,c,e}; }
function bez(r,p){ const q=1-p; return [q*q*r.s[0]+2*q*p*r.c[0]+p*p*r.e[0], q*q*r.s[1]+2*q*p*r.c[1]+p*p*r.e[1]]; }
function handKey(hand){ return hand==='left'||hand==='L'?'L':'R'; }
function fistState(h,v,tw){
  const side=h==='L'?-1:1;
  let x=side*1.95, y=2.0+Math.sin(tw*Math.PI+(side>0?Math.PI:0))*0.08, z=8.4, charge=0, jab=0;
  if(!v.idle && v.notes){
    const want=h==='L'?'left':'right', beat=v.beatMs||500; let best=null;
    for(const b of v.notes){ if(b.hit||b.missed||b.hand!==want||b.mode==='atk') continue; const L=b.tHit-(b.ap||v.approach); if(L-beat*0.5<=v.now && v.now<L+200 && (!best||L<best)) best=L; }
    if(best!=null){ if(v.now<best){ const e=clamp((v.now-(best-beat*0.5))/(beat*0.5),0,1); x+=side*0.25*e; y+=0.35*e; z+=0.4*e; charge=e; }
      else { const e=clamp((v.now-best)/160,0,1); jab=e<0.5?e*2:2-e*2; z-=0.9*jab; charge=Math.max(0,1-e*1.5); } }
  }
  if(v.alt){ const e=v.alt.mode==='atk'?clamp(v.alt.t/450,0,1):(v.alt.idx>0?1-clamp(v.alt.t/450,0,1):0);      // 攻防交替 · 进攻段:两只拳头垂下去,敌人露出身子
    if(e>0){ const q=easeIO(e); y-=0.66*q; x-=side*0.2*q; z+=0.3*q; charge*=1-q; } }
  const kn=tw-BS.knock[h]; if(kn<0.25){ const k=1-kn/0.25; x+=side*0.5*k; y+=0.4*k; z+=0.8*k; }
  return {x,y,z,charge,jab};
}
function enemyObjs(v,tw){
  const st=v.style, idle=v.idle;
  const bob=Math.sin(tw*1.6)*0.07+(v.pulse||0)*0.03;
  const boss=st==='boss', s=boss?1.16:1;
  let y=2.5+bob+(boss?0.12:0), z=9, ry=Math.sin(tw*0.7)*0.2, rz=0;
  if(v.alarm){ rz=Math.sin(tw*9)*0.05; }
  const exposed=!!(v.alt && v.alt.mode==='atk');
  if(exposed){ rz+=Math.sin(tw*6.3)*0.03; }
  const flash=tw-BS.eHitT<0.07;
  let visor=v.visor||VISOR[v.bg]||PH.g[4];
  if(v.alarm) visor=Math.floor(tw*8)%2?PH.m[3]:PH.g[6];
  if(exposed && Math.floor(tw*7)%3===0) visor=PH.n[4];           // 护目镜一明一灭:它卡住了
  if(v.specials){ for(const sp of v.specials){ if(sp.judged) continue;
    if(sp.type==='scan' && v.now>=sp.t0-(v.beatMs||500) && v.now<sp.t1) visor=PH.y[6];
    if(sp.type==='beam' && v.now>=sp.t0 && v.now<sp.tHit+300) visor=Math.floor(tw*16)%2?PH.g[6]:PH.m[3]; } }
  const miss=idle?null:missingSet(v.hpFrac);
  const objs=[];
  if(!isGiant(v)){
    const body={mesh:ENEMY_MESH,x:0,y,z,s,ry,rz,ramp:boss?BOSS_RAMP_B:BODY_RAMP_B,light:B_LIGHT,amb:0.3,rim:boss?{dir:[1,0,0],th:0.5,c:PH.m[2]}:RIMS[0],skip:fi=>E_SKIP.has(fi),emitTag:{band:visor},tagBias:{band:-0.6},
      edge:boss?PH.m[2]:PH.v[2],missing:miss,missColor:boss?PH.m[3]:PH.p[3],twoSided:!!(miss&&miss.size>0),inner:PH.n[0],bias:flash?3:0,isBody:true};
    if(v.build!=null && v.build<1){ const s2=new Set(); const n=Math.floor((1-v.build)*30); for(let i=0;i<n;i++) s2.add((i*7+3)%30); body.missing=s2; body.twoSided=true; body.missColor=visor; }
    objs.push(body);
    if(boss){ for(let i=0;i<5;i++){ const a=tw*0.8+i*Math.PI*2/5; objs.push({mesh:MESH.tet,x:Math.cos(a)*1.05,y:y+2.25+Math.sin(tw*2+i)*0.08,z:z+Math.sin(a)*1.05,s:0.2,ry:a,rx:Math.PI,ramp:BOSS_RAMP,light:B_LIGHT,amb:0.3,edge:PH.m[2],emit:Math.floor(tw*3+i)%5===0?PH.m[3]:null}); } }
  }
  if(v.voices){ for(let i=0;i<v.voices;i++){ const a=tw*0.35+i*Math.PI*2/Math.max(3,v.voices); objs.push({mesh:MESH.box,x:Math.cos(a)*2.9,y:3.1+Math.sin(tw*1.3+i)*0.25,z:11+Math.sin(a)*1.2,s:0.32,ry:tw*0.6+i,rx:0.3,ramp:[PH.n[2],PH.n[3],PH.n[4],PH.m[0],PH.m[1],PH.m[2]],light:B_LIGHT,amb:0.35,edge:PH.m[2],emit:Math.floor(tw*2+i)%4===0?PH.m[3]:null}); } }
  for(const h of ['L','R']){ const f=fistState(h,v,tw);
    const o={mesh:MESH.box,x:f.x*(boss?1.1:1),y:f.y,z:f.z,s:boss?0.5:0.42,rx:tw*0.9+(h==='L'?0:1.3),ry:tw*1.2+(h==='L'?0.4:2),ramp:st==='self'?SELF_RAMP:FIST_RAMP,light:B_LIGHT,amb:0.35,rim:RIMS[0],edge:st==='self'?PH.v[1]:boss?PH.m[2]:PH.v[3],bias:flash?2:0};
    if(f.charge>0.45){ o.emit=SIG[h].d; o.edge=SIG[h].l; }
    if((idle && v.style==='none') || isGiant(v)) o.hide=true;
    objs.push(o); }
  return objs;
}
function drawDecals(v,tw,faces){
  const hot=tw-BS.eHitT<0.12;
  const cA=v.alarm?PH.m[2]:hot?PH.g[5]:(v.style==='boss'?PH.m[1]:PH.v[2]), cB=v.alarm?PH.m[4]:hot?PH.g[6]:(v.style==='boss'?PH.m[3]:PH.v[4]);
  for(const F of faces){
    if(!F.obj || !F.obj.isBody || F.back || F.missing || F.tag!=='body' || F.fi>5) continue;
    const q=F.pts, UV=(u,v2)=>[lerp(lerp(q[0][0],q[1][0],u),lerp(q[3][0],q[2][0],u),v2), lerp(lerp(q[0][1],q[1][1],u),lerp(q[3][1],q[2][1],u),v2)];
    for(const [u0,v0,u1,v1] of [[0.32,0.1,0.32,0.46],[0.32,0.46,0.5,0.56],[0.68,0.16,0.68,0.5],[0.5,0.8,0.5,0.95],[0.2,0.82,0.42,0.82]]){ const a=UV(u0,v0), b=UV(u1,v1); line(a[0],a[1],b[0],b[1],cA); }
    for(const [u,v2] of [[0.32,0.1],[0.68,0.16],[0.5,0.95],[0.42,0.82]]){ const a=UV(u,v2); P(a[0],a[1],cB); }
    const pv=((tw*0.6+F.fi*0.17)%1)*0.36+0.1; const a=UV(0.32,pv); P(a[0],a[1],cB); glow(a[0],a[1],3,cB,0.5);
  }
}
function drawHalo(cam,v,tw){
  const n=24, lit=v.idle?n:Math.ceil(n*clamp(v.hpFrac,0,1)), cz=10.6, r=v.style==='boss'?3.5:v.style==='self'?3.3:3.05, cy=v.style==='self'?2.4:2.6;
  const flick=v.alarm && Math.floor(tw*10)%2===0;
  const on1=v.style==='boss'?PH.m[3]:PH.g[5], on2=v.style==='boss'?PH.m[5]:PH.g[6], glo=v.style==='boss'?PH.m[3]:PH.g[4];
  const pts=[]; for(let i=0;i<=192;i++){ const a=-Math.PI/2+i/192*Math.PI*2; pts.push(proj(cam,[Math.cos(a)*r, cy+Math.sin(a)*r, cz])); }
  // 血量已经在顶上的血条里说了一遍,光环退成细细的一圈暗色,只在敌人挨打的一瞬间亮起来,不再抢攻击箭头的注意力
  const hot=clamp(1-(tw-BS.eHitT)/0.3,0,1), boss=v.style==='boss';
  const q1=boss?PH.m[1]:PH.g[2], q2=boss?PH.m[2]:PH.g[3];
  for(let i=0;i<192;i++){ const seg=Math.floor(i/8); if((i%8)===7) continue; const on=seg<lit && !flick; const a=pts[i], b=pts[i+1];
    if(!on){ if(i%2===0) P(a[0],a[1],PH.n[4]); continue; }
    const last=seg===lit-1 && Math.floor(tw*4)%2;
    line(a[0],a[1],b[0],b[1],hot>0.5?on1:(last?on1:(hot>0?q2:q1))); }
  if(!flick && hot>0) lighter(()=>{ for(let i=0;i<192;i+=8){ const seg=Math.floor(i/8); if(seg<lit){ const a=pts[i+3]; glow(a[0],a[1],6,glo,0.2*hot); } } });
}
// 对面站着的「人」:过场里那个角色本人,放大成巨大的几何剪影;自我探索 = 你自己的影子(暗色、带着你确立过的音色印记)。
// 先画进离屏画布,再按血量切成错位的横条贴回去(掉血 = 信号撕裂);被打倒时整个人碎成像素。
const FIGC=mkc(W,H), FIGX=FIGC.getContext('2d');
function giantForm(v){
  if(v.style==='self'){ const sp=v.marks||[]; return Object.assign({},HERO_FORM,{ pal:{ lit:PH.n[3], dark:PH.n[1], rim:PH.v[3], core:PH.m[3], eye:PH.m[4], void:PH.n[0], hl:PH.n[5], hr:PH.n[5], thread:PH.v[0], marks:sp.map(skillColor) }, acc:['visor'], s:1, outline:PH.v[0], self:true }); }
  return Object.assign(charForm(v.foe),{outline:PH.n[0]});
}
function isGiant(v){ return v.style==='self' || !!(v.foe && CHARS[v.foe] && CHARS[v.foe].pal); }
function drawGiant(v,tw,dt){
  const F=giantForm(v), boss=v.style==='boss';
  const hurt=performance.now()/1000-BS.eHitT<0.08;
  // 朝向:转向下一拳要打的那只手(有滞后,不来回抖)
  if(v.notes && !v.idle){ let nx=null; for(const b of v.notes){ if(b.hit||b.missed) continue; if(!nx || b.tHit<nx.tHit) nx=b; }
    if(nx && nx.tHit-v.now<(v.beatMs||500)*1.5) BS.gFace=nx.hand==='left'?-1:1; }
  const face=BS.gFace||-1;
  let pose=lerpPose(POSE.stand,POSE.guard,0.5+0.5*Math.sin(tw*0.9)), fist=null;
  if(v.notes && !v.idle){ for(const b of v.notes){ const d=v.now-(b.tHit-v.approach); if(d>=0 && d<170){ pose=punchPose(b.lane==='high'?'u':b.lane==='low'?'d':'s'); fist=b.hand==='left'?'L':'R'; break; } } }
  if(v.alarm) pose=lerpPose(pose,POSE.slump,0.6);
  const sc=(F.self?3.3:3.0)*(boss?1.08:1)*(1+((F.s||1)-1)*0.5);
  const pal=hurt?Object.assign({},F.pal,{lit:PH.y[4],dark:PH.y[2]}):F.pal;
  tgt(FIGX); FIGX.clearRect(0,0,W,H);
  const J=drawFigure({x:160+Math.sin(tw*0.5)*3,y:128,pose,face,s:sc,pal,shape:F.shape,head:F.head,hr:F.hr,bh:F.bh,bw:F.bw,hand:F.hand,acc:F.acc,t:tw,outline:F.outline,fist,noHands:true});
  BS.gPal=F.pal;
  if(F.self && Math.floor(tw*0.7)%5!==0){ const ex=J.hc[0]+face*J.hr*0.5, ey=J.hc[1]+J.gz*J.hr; glow(ex,ey,8,PH.m[3],0.6); }
  tgt(WX);
  BS.giantOn=true;
  const alpha=v.build!=null?clamp(v.build,0,1):1;
  if(v.bg!=='ruins' && !Q.lowFx){ T.save(); T.translate(0,256); T.scale(1,-1); withAlpha(0.22*alpha,()=>T.drawImage(FIGC,0,0)); T.restore(); }
  const dmg=v.idle?0:1-clamp(v.hpFrac,0,1), nb=Math.floor(dmg*9);
  withAlpha(alpha,()=>{
    if(nb<=0){ T.drawImage(FIGC,0,0); return; }
    const bands=[]; for(let i=0;i<nb;i++){ const y=Math.floor(hash2(i,7,BS.seq)*100)+20, h=1+Math.floor(hash2(i,3,BS.seq)*3); bands.push([y,h,hash2(i,Math.floor(tw*7),5)<0.75?Math.round((hash2(i,9,Math.floor(tw*3))-0.5)*10):0, hash2(i,11,Math.floor(tw*5))<0.2]); }
    bands.sort((p,q)=>p[0]-q[0]);
    let y=0; for(const [by,bh2,off,gone] of bands){ if(by<y) continue; if(by>y) T.drawImage(FIGC,0,y,W,by-y,0,y,W,by-y); if(!gone) T.drawImage(FIGC,0,by,W,bh2,off,by,W,bh2); y=by+bh2; }
    if(y<H) T.drawImage(FIGC,0,y,W,H-y,0,y,W,H-y);
  });
}
// 巨大对手的两只手 = 两颗浮空光核(就是攻击飞出来的地方);蓄力时亮成你那只手的颜色
function drawGiantFists(v,tw,cam){
  const boss=v.style==='boss', pal=BS.gPal||{};
  for(const h of ['L','R']){ const f=fistState(h,v,tw), p=proj(cam,[f.x*(boss?1.1:1),f.y,f.z]); if(!p) continue;
    const r=Math.max(3,Math.round((boss?6:5)*8.4/f.z)), base=h==='L'?(pal.hl||PH.v[3]):(pal.hr||PH.v[3]);
    if(v.idle && v.style==='none') continue;
    glow(p[0],p[1],r*3,f.charge>0.45?SIG[h].c:base,0.45+f.charge*0.3);
    ell(p[0],p[1],r+1,r+1,PH.n[0]); ell(p[0],p[1],r,r,base); ell(p[0]-r*0.3,p[1]-r*0.3,Math.max(1,r*0.45),Math.max(1,r*0.45),PH.y[6]);
    if(f.charge>0.45){ ring(p[0],p[1],r+3,SIG[h].l); } }
}
function giantShatter(){
  const img=FIGX.getImageData(0,0,W,H).data; let n=0;
  for(let y=0;y<H;y+=2) for(let x=0;x<W;x+=2){ const i=(y*W+x)*4; if(img[i+3]<200) continue; if(Math.random()<0.45) continue;
    BS.parts.push({x,y,vx:(x-160)*0.9+(Math.random()-0.5)*40,vy:-30-Math.random()*60+(y-90)*0.3,life:0.9+Math.random()*0.8,age:0,c:'rgb('+img[i]+','+img[i+1]+','+img[i+2]+')',s:Math.random()<0.3?2:1,g:90});
    if(++n>700) return; }
}
function drawFragSprite(x,y,tw,s,hot){
  glow(x,y,10*s+(hot?8:0),PH.g[4],hot?0.65:0.35);
  draw3D([{mesh:MESH.oct,x:0,y:0,z:0,s:1,ry:tw*1.2,rx:0.5,ramp:FRAG_RAMP,light:V3.norm([-0.4,0.7,-0.6]),missing:new Set([1,6]),missColor:PH.g[4],edge:hot&&Math.floor(tw*10)%2?PH.g[6]:null}],{ortho:true,cx:x,cy:y,s:5*s});
  for(let i=0;i<3;i++){ const a=tw*1.6+i*2.1; diamond(Math.round(x+Math.cos(a)*9*s),Math.round(y+Math.sin(a)*3*s),1,PH.g[5]); }
}
// 接收圈(画在攻击下面):暗的一整圈 + 三段弧。攻击要砸的那一段亮起来,越近越亮;
// 最后一拍半里有一圈虚线从外面收拢,亮的那一段是实线——合到圈上的那一刻出拳。
// 攻防交替 · 进攻段:敌人身上按拍子裂开的漏洞。左边的归左手(青),右边的归右手(粉);高 / 中 / 低 = 上勾 / 平拳 / 下压。
// 没有东西朝你飞过来——准星收到最小的那一拍,朝圈上亮起的方向出拳。
const WEAK = { L:{u:[148,56],s:[143,79],d:[149,101]}, R:{u:[172,56],s:[177,79],d:[171,101]} };
function drawCracks(v,tw){
  if(!v.notes || !v.alt) return;
  const first={};
  for(const b of v.notes){ if(b.mode!=='atk'||b.hit||b.missed) continue; const h=handKey(b.hand); if(!first[h]||b.tHit<first[h].tHit) first[h]=b; }
  const list=v.notes.filter(b=>b.mode==='atk' && !b.hit && !b.missed).sort((a,b)=>b.tHit-a.tHit);
  for(const b of list){
    const prog=nProg(b,v); if(prog<0) continue;
    const h=handKey(b.hand), dir=laneDir(b.lane), sg=SIG[h], p=WEAK[h][dir], x=p[0], y=p[1], mine=first[h]===b;
    const rem=b.tHit-v.now, hot=mine && Math.abs(rem)<(v.perfectWin||120), open=clamp(prog*1.6,0,1), len=(mine?4:3)+(mine?7:4)*open, seed=Math.abs(Math.round(b.tHit/7))%97;
    // 裂口:一道锯齿形的口子——手的颜色的边,漆黑的里子,中间一根乱闪的亮丝;越靠近拍点张得越开
    const zz=[]; for(let i=0;i<=5;i++){ const jx=1.3+((seed*(i+3))%3)*0.6; zz.push([Math.round(x+(i%2?jx:-jx)+(((Math.floor(tw*14)+i+seed)%11===0)?1:0)), Math.round(y+(i/5-0.5)*2*len)]); }
    glow(x,y,10+9*open,sg.c,mine?0.6:0.25);
    for(let i=0;i<5;i++) thick(zz[i][0],zz[i][1],zz[i+1][0],zz[i+1][1],mine?6:4,hot?sg.w:mine?sg.c:sg.d);
    for(let i=0;i<5;i++) thick(zz[i][0],zz[i][1],zz[i+1][0],zz[i+1][1],mine?4:2,PH.n[0]);
    if(mine) for(let i=0;i<5;i++) thick(zz[i][0],zz[i][1],zz[i+1][0],zz[i+1][1],1,hot?PH.y[6]:(Math.floor(tw*10+i)%2?sg.l:sg.w));
    // 故障像素:口子两边乱跳的小横条
    for(let i=0;i<6;i++){ const k=(Math.floor(tw*12)*13+i*29+seed)%23; if(k<11){ const L=Math.round(len), gx=x+(k%2?4:-4-(k%3===0?4:2))+((k*5)%3), gy=y+((k*5+i*11)%(2*L+1))-L; R(gx,gy,k%3===0?4:2,1,k%2?sg.l:sg.c); } }
    // 收拢的准星:缩到和定圈重合的那一刻 = 出拳的那一拍
    if(mine && prog<=1.3){ const rr=12+16*clamp(1-prog,0,1);
      if(hot){ ring(x,y,12,PH.y[6]); ring(x,y,13,sg.w); }
      else { ring(x,y,12,sg.c,true); if(rr>13.5){ ring(x,y,rr,sg.l,true); for(const a of [0,1,2,3]){ const aa=a*Math.PI/2+Math.PI/4; R(Math.round(x+Math.cos(aa)*rr)-1,Math.round(y+Math.sin(aa)*rr)-1,2,2,sg.w); } } } }
  }
  // 哪只手打哪道口子:从圈上亮起的那一段到漏洞,一串朝敌人跑过去的光点
  for(const h of ['L','R']){ const b=first[h]; if(!b) continue; const prog=nProg(b,v); if(prog<0||prog>1.2) continue;
    const dir=laneDir(b.lane), a=slotPos(h,dir), p=WEAK[h][dir], n=16, off=(tw*2.2)%1, sg=SIG[h];
    for(let i=0;i<n;i++){ const t=(i+off)/n; if(t<0.08||t>0.9) continue; const px=Math.round(lerp(a[0],p[0],t)), py=Math.round(lerp(a[1],p[1],t));
      if(i%4===0) R(px-1,py-1,2,2,sg.w); else P(px,py,i%2?sg.l:sg.c); } }
}
function drawRing(h,v,tw){
  if(v.receptors===false) return;
  const sg=SIG[h], x=HAND_REST[h][0], y=HAND_REST[h][1], want=h==='L'?'left':'right';
  let next=null; const fly={};
  if(v.notes) for(const b of v.notes){ if(b.hit||b.missed||b.hand!==want) continue; if(!next||b.tHit<next.tHit) next=b;
    if(b.tHit-v.now<nLead(b,v)){ const d=laneDir(b.lane); if(!fly[d]||b.tHit<fly[d].tHit) fly[d]=b; } }
  const hint=v.hint && handKey(v.hint.hand)===h ? v.hint : null;
  withAlpha(0.38,()=>arcPx(x,y,RING_R,0,Math.PI*2,PH.n[0],5));     // 底:一圈半透明的深色,圈在任何背景上都看得见
  ring(x,y,RING_R,PH.n[5],true);
  for(const d of ['u','s','d']){ const a=ringAng(h,d), a0=a-ARC_HALF, a1=a+ARC_HALF, vd=dirVec(h,d), sp=slotPos(h,d);
    const nb=fly[d], mine=!!nb && nb===next, demo=!!(hint && hint.dir===d);
    const inZone=v.zones && v.zones[h] && laneDir(v.zones[h])===d;
    if(mine||demo){
      const rem=mine?nb.tHit-v.now:1e9, hot=mine && Math.abs(rem)<(v.perfectWin||120);
      const near=mine?clamp(1-rem/nLead(nb,v),0,1):0.7+0.3*Math.sin(tw*6);
      glow(sp[0],sp[1],13+near*9,sg.c,hot?0.6:0.2+0.3*near);
      arcPx(x,y,RING_R,a0,a1,PH.n[0],5);
      arcPx(x,y,RING_R,a0,a1,hot?sg.w:near>0.6?sg.l:sg.c,3);
      arcPx(x,y,RING_R,a0,a1,hot?PH.y[6]:near>0.6?sg.w:sg.l,1);
      if(mine){ const win=1.5*(v.beatMs||500); if(rem<=win && rem>-(v.goodWin||280)){ const rr=RING_R+20*clamp(rem/win,0,1);
        if(rr>RING_R+2.5){ arcPx(x,y,rr,0,Math.PI*2,sg.d,1,true); arcPx(x,y,rr,a0,a1,sg.l,2); } } }
    } else if(nb){ arcPx(x,y,RING_R,a0,a1,PH.n[0],3); arcPx(x,y,RING_R,a0,a1,sg.d,2); }      // 排在后面的那一枚:先暗暗地亮着
    else arcPx(x,y,RING_R,a0,a1,inZone?sg.d:PH.v[1],1);
    if(inZone && (v.alt||v.guardDemo)){ const ok=(mine && nb.mode==='def') || (!!v.guardDemo && demo), b0=a0-0.1, b1=a1+0.1;      // 攻防交替:手摆在哪一段,那一段就立起一面盾;摆对了(攻击正要砸这里)盾是金色
      glow(sp[0],sp[1],12,ok?PH.g[5]:sg.c,0.5); arcPx(x,y,RING_R+4,b0,b1,PH.n[0],5); arcPx(x,y,RING_R+4,b0,b1,ok?PH.g[5]:sg.l,3); arcPx(x,y,RING_R+4,b0,b1,ok?PH.y[6]:sg.w,1); }
    else if(inZone) diamond(Math.round(x+vd[0]*(RING_R-5)),Math.round(y+vd[1]*(RING_R-5)),2,sg.w);
    if(v.skillCue===d){ const k=Math.floor(tw*5)%2===0, c1=k?PH.g[6]:PH.g[4], q=[x+vd[0]*(RING_R+12),y+vd[1]*(RING_R+12)], n=[-vd[1],vd[0]];      // 技能就绪:两只手的这一段都亮金色,外面一个金色箭头 = 双拳一起往这边
      arcPx(x,y,RING_R+5,a0,a1,PH.n[0],4); arcPx(x,y,RING_R+5,a0,a1,c1,2);
      poly([[q[0]+vd[0]*6,q[1]+vd[1]*6],[q[0]+n[0]*6,q[1]+n[1]*6],[q[0]-n[0]*6,q[1]-n[1]*6]],c1); glow(q[0],q[1],9,PH.g[4],0.5); }
    if(v.silence && laneDir(v.silence)===d){ thick(sp[0]-5,sp[1]-5,sp[0]+5,sp[1]+5,1,PH.g[5]); thick(sp[0]+5,sp[1]-5,sp[0]-5,sp[1]+5,1,PH.g[5]); }
  }
}
function drawHand(h,v,tw){
  const sg=SIG[h], side=h==='L'?-1:1, rest=HAND_REST[h];
  const bp=v.idle?0:(v.pulse||0);
  let x=rest[0], y=rest[1]+Math.round(Math.sin(tw*2+(side>0?1:0))*1.2);
  if(v.zones){ const z=v.zones[h], tv=z?dirVec(h,laneDir(z)):[0,0], o=BS.zoff[h]||(BS.zoff[h]=[0,0]);   // 位置判定:光核挪向手所在的区
    o[0]+=(tv[0]*15-o[0])*0.35; o[1]+=(tv[1]*15-o[1])*0.35; x+=Math.round(o[0]); y+=Math.round(o[1]); }
  const sw=BS.swing[h]; const a=tw-sw.t; let vv=[0,0], k=0;
  if(a>=0 && a<0.32){ vv=dirVec(h,sw.dir); k=a<0.07?a/0.07:1-(a-0.07)/0.25; k=easeOut(clamp(k,0,1)); x+=vv[0]*(SLOT_OFF-5)*k; y+=vv[1]*(SLOT_OFF-5)*k;
    const ang=Math.atan2(vv[1],vv[0]), prog=clamp(a/0.14,0,1), fade=1-clamp((a-0.08)/0.22,0,1);
    if(fade>0) lighter(()=>{ let prev=null; for(let i=0;i<=20;i++){ const tt=i/20; if(tt>prog) break; const aa=ang-1.2+tt*2.4; const rr=25+Math.sin(tt*Math.PI)*7;
      const px=rest[0]+Math.cos(aa)*rr+vv[0]*10, py=rest[1]+Math.sin(aa)*rr+vv[1]*10; const wd=1+Math.round(Math.sin(tt*Math.PI)*3.5);
      if(prev){ thick(prev[0],prev[1],px,py,wd,rgba(sg.l,0.75*fade)); thick(prev[0],prev[1],px,py,1,rgba(sg.w,0.9*fade)); } prev=[px,py]; } }); }
  // 接收环 + 三个方向缺口(这只手能挥的三个方向);下一枚攻击的方向亮起
  // 圈上的回馈(画在攻击上面):打中 = 那一段一亮、一道弧往外弹开;漏掉 = 那一段暗下去闪两下
  if(v.receptors!==false){
    for(const d of ['u','s','d']){ const a=ringAng(h,d), a0=a-ARC_HALF, a1=a+ARC_HALF;
      const fx=BS.slotFx[h+d]; if(fx){ const fa=tw-fx.t; if(fa>=0 && fa<0.3){ const q=fa/0.3;
        withAlpha((1-q)*(fx.clear?0.5:1),()=>arcPx(rest[0],rest[1],RING_R,a0,a1,fx.perfect?PH.y[6]:fx.clear?PH.g[4]:sg.w,5));
        arcPx(rest[0],rest[1],RING_R+3+q*(fx.perfect?16:10),a0,a1,fx.perfect?PH.g[5]:fx.clear?PH.g[3]:sg.l,1); } }
      const ms=BS.slotMiss[h+d]; if(ms!=null){ const fa=tw-ms; if(fa>=0 && fa<0.35){ arcPx(rest[0],rest[1],RING_R,a0,a1,PH.n[0],3); if(Math.floor(fa*20)%2===0) arcPx(rest[0],rest[1],RING_R,a0,a1,PH.m[4],1,true); } } }
  }
  if(k>0.05) for(let j=1;j<=3;j++) withAlpha(0.22/j,()=>{ diamond(Math.round(x-vv[0]*6*j),Math.round(y-vv[1]*6*j),8,sg.c); });
  glow(x,y,24+bp*7,sg.c,0.42);
  const marks=v.marks||[], lv=marks.length, sats=[];
  for(let q=0;q<lv;q++){ const ang=tw*1.8+q*(Math.PI*2/lv)+(side>0?0.5:0); sats.push({x:x+Math.cos(ang)*19, y:y+Math.sin(ang)*7, front:Math.sin(ang)>0, c:skillColor(marks[q])}); }
  for(const sa of sats) if(!sa.front) R(sa.x-1,sa.y-1,2,2,sa.c);
  const rot=tw*0.55*side, fr=13.5+bp*1.5;
  const outer=[0,1,2,3].map(i=>{ const aa=rot+i*Math.PI/2; return [x+Math.cos(aa)*fr, y+Math.sin(aa)*fr*1.12]; });
  polyLine(outer,sg.d); for(const p of outer) R(p[0]-1,p[1]-1,3,3,sg.l);
  const inner=[0,1,2,3].map(i=>{ const aa=-rot*1.5+i*Math.PI/2+Math.PI/4; return [x+Math.cos(aa)*9.5, y+Math.sin(aa)*9.5]; });
  polyLine(inner,sg.c,true);
  draw3D([{mesh:MESH.oct,x:0,y:0,z:0,sx:0.72,sy:1.3,sz:0.72,ry:tw*1.9+(side>0?1:0),rx:0.22,ramp:sg.ramp,light:V3.norm([-0.3,0.8,-0.6]),amb:0.35,edge:sg.w}],{ortho:true,cx:x,cy:y,s:7});
  if(bp>0.6) P(x,y-10,sg.w);
  for(const sa of sats) if(sa.front){ glow(sa.x,sa.y,4,sa.c,0.6); R(sa.x-1,sa.y-1,2,2,sa.c); }
}
// 示范小人(教学用,第七轮改成火柴人):正面,像照镜子——你的左手在画面左边。一遍遍做当前这一步的动作:
// 出拳 = 从胸前挥到目标位置再收回;格挡 = 把手撑到那个位置并停住。三条虚线 = 下巴线 / 腰线 / 身体中线,当前这一步要过的那条是金色。
function drawCoach(v,tw){
  const c=v.coach; if(!c) return;
  const h=handKey(c.hand), side=h==='L'?-1:1, sg=SIG[h], cx=160, top=32, lit=c.dir;
  const headY=top+8, chinY=top+17, shoY=top+21, hipY=top+52, footY=top+84, W2=2;
  const ph=(tw*(c.block?0.5:0.62))%1;
  let k, hold;
  if(c.block){ k=ph<0.18?easeOut(ph/0.18):ph<0.82?1:1-easeIO((ph-0.82)/0.18); hold=ph>=0.18&&ph<0.82; }
  else { k=ph<0.22?0:ph<0.4?easeOut((ph-0.22)/0.18):ph<0.68?1:1-easeIO((ph-0.68)/0.32); hold=ph>=0.4&&ph<0.68; }
  withAlpha(0.5,()=>R(cx-44,top-8,88,100,PH.n[0]));                                  // 一块暗底,让线条在任何背景上都清楚
  line(cx-40,chinY,cx+39,chinY,lit==='u'?PH.g[4]:PH.n[5],true);
  line(cx-40,hipY+2,cx+39,hipY+2,lit==='d'?PH.g[4]:PH.n[5],true);
  line(cx,top-4,cx,footY+4,lit==='s'?PH.g[4]:PH.n[5],true);
  const bone=PH.y[5], dim=PH.y[3];
  // 腿、躯干、肩、头
  thick(cx,hipY,cx-9,footY,W2,bone); thick(cx,hipY,cx+9,footY,W2,bone);
  thick(cx,shoY,cx,hipY,W2,bone); thick(cx-11,shoY,cx+11,shoY,W2,bone);
  ring(cx,headY,6,bone); ring(cx,headY,5,bone);
  const arm=(sd,act)=>{ const sx=cx+sd*11, sy=shoY, g=[cx+sd*23,shoY+3], eg=[cx+sd*16,shoY+12];      // 起手:双拳举在肩前(上臂朝外下、前臂朝上)
    const t=!act?g : lit==='u'?[cx+sd*20,chinY-15] : lit==='d'?[cx+sd*19,hipY+15] : [cx-sd*11,shoY+9];
    const kk=act?k:0, hx=lerp(g[0],t[0],kk), hy=lerp(g[1],t[1],kk);
    const et=[(sx+t[0])/2+sd*3,(sy+t[1])/2+(lit==='s'?5:0)], ex=lerp(eg[0],et[0],kk), ey=lerp(eg[1],et[1],kk);      // 肘:从起手的位置移到「肩和目标的中点」附近
    const col=act?sg.l:dim;
    thick(sx,sy,ex,ey,W2,col); thick(ex,ey,hx,hy,W2,col);
    return [hx,hy,g,t]; };
  const o=arm(-side,false); R(Math.round(o[0])-1,Math.round(o[1])-1,3,3,dim);
  const a=arm(side,true), hx=a[0], hy=a[1], g=a[2], t=a[3];
  for(let i=1;i<6;i++){ const q=i/6; if(q>k+0.02) P(lerp(g[0],t[0],q),lerp(g[1],t[1],q),sg.d); }      // 去向:一串点通到目标
  polyLine([[t[0],t[1]-5],[t[0]+5,t[1]],[t[0],t[1]+5],[t[0]-5,t[1]]],hold?sg.w:sg.d,!hold);
  glow(hx,hy,hold?13:7,sg.c,hold?0.75:0.4); ell(hx,hy,2.5,2.5,hold?sg.w:sg.l);
  if(hold){ if(c.block){ const vd=dirVec(h,lit), an=Math.atan2(vd[1],vd[0]); arcPx(hx,hy,8,an-0.9,an+0.9,PH.n[0],4); arcPx(hx,hy,8,an-0.9,an+0.9,PH.g[5],2); }
    else { const u=(ph-0.4)/0.28; ring(hx,hy,5+u*8,u<0.5?sg.w:sg.l); } }
}
// 一枚攻击从出现到落点的时间:平时是关卡的 approach;攻防交替里换段后的第一枚短一些(b.ap)
function nLead(b,v){ return b.ap||v.approach; }
function nProg(b,v){ return v.now>=b.tHit ? 1+(v.now-b.tHit)/v.approach : 1-(b.tHit-v.now)/nLead(b,v); }
function noteScreen(b,v,cam,tw){
  const h=handKey(b.hand), prog=nProg(b,v);
  if(prog<0) return null;
  const r=railPts(h,cam,fistState(h,v,tw),laneDir(b.lane));
  // 从敌人手里出来时很小,一路长大,砸到圈上时正好是全尺寸:像是朝你扔过来的
  if(prog<=1){ const q=bez(r,prog); return {x:q[0], y:q[1], s:NOTE_S*(CUE==='lane' ? 0.16+0.84*Math.pow(prog,1.35) : 0.3+0.7*Math.pow(prog,1.3)), prog, r}; }
  // 没拦住:穿过圈,砸向屏幕下方的你
  const imp=v.impactProg||1.8, k=clamp((prog-1)/(imp-1),0,1.2), e=r.e, hc=HAND_REST[h];
  return {x:e[0]+(hc[0]-e[0])*0.6*k+(e[0]-160)*0.25*k, y:e[1]+(hc[1]-e[1])*0.6*k+34*k*k, s:NOTE_S*(1+0.45*k), prog, r};
}
function drawNotes(v,cam,tw){
  if(!v.notes) return;
  for(const h of ['L','R']){
    const f=fistState(h,v,tw); BS.fistScr[h]=proj(cam,[f.x,f.y,f.z]);      // 记下这只拳头在屏幕上的位置:打中时的回击光从圈上弹回这里
    // 去向:这只手最近那一枚还没飞完的那段路,用虚线通到它要砸的那一段圈
    const want=h==='L'?'left':'right'; let nb=null;
    for(const b of v.notes){ if(b.hit||b.missed||b.hand!==want||b.mode==='atk') continue; if(v.now<b.tHit-nLead(b,v) || v.now>=b.tHit) continue; if(!nb||b.tHit<nb.tHit) nb=b; }
    if(!nb) continue; const r=railPts(h,cam,f,laneDir(nb.lane)), p0=(v.now-(nb.tHit-v.approach))/v.approach;
    for(let i=2;i<30;i+=2){ const t=i/30; if(t<p0+0.05) continue; const q=bez(r,t); P(q[0],q[1],SIG[h].d); }
  }
  const list=v.notes.filter(b=>!b.hit && !b.impacted && b.mode!=='atk').sort((a,b)=>b.tHit-a.tHit);
  for(const b of list){
    const q=noteScreen(b,v,cam,tw); if(!q) continue;
    const h=handKey(b.hand), dir=laneDir(b.lane), sg=SIG[h], sc=(b.small?0.8:b.heavy?1.22:1)*q.s;
    let ao=null;                                                 // 防守段:箭头顺着飞行方向,冲着你要挡的那一段圈
    if(b.mode==='def'){ if(CUE==='lane'){ const vd=dirVec(h,dir); ao=Math.atan2(-vd[1],-vd[0]); }      // 同侧直来:箭头从外面压向圈,手撑向那一侧
    else if(q.prog<=1){ const q0=bez(q.r,Math.max(0,q.prog-0.05)), q1=bez(q.r,Math.min(1,q.prog+0.03)); ao=Math.atan2(q1[1]-q0[1],q1[0]-q0[0]); } else ao=Math.PI/2; }
    if(q.prog<=1){
      // 出手的一闪:看得见是敌人这只拳头扔出来的
      if(q.prog<0.14){ const u=q.prog/0.14; glow(q.r.s[0],q.r.s[1],13,sg.l,0.7*(1-u)); ring(q.r.s[0],q.r.s[1],3+u*9,u<0.6?sg.w:sg.c);
        if(q.r.fist) withAlpha(0.7*(1-u),()=>line(q.r.fist[0],q.r.fist[1],q.r.s[0],q.r.s[1],sg.c,true)); }      // 一道细光从敌人拳头连到出现的位置:看得出是谁打的
      // 拖尾:越靠近攻击本体越粗越亮
      for(let j=7;j>=1;j--){ const pp=q.prog-j*0.026; if(pp<=0) continue; const qq=bez(q.r,pp), rr=Math.max(1,Math.round(TOKEN_K*sc*2.1*(1-j/8.5)));
        withAlpha(0.5*(1-j/8),()=>diamond(Math.round(qq[0]),Math.round(qq[1]),rr,j<3?sg.c:sg.d)); }
    }
    const bright=!b.missed && Math.abs(v.now-b.tHit)<(v.perfectWin||120);
    drawToken(Math.round(q.x),Math.round(q.y),h,dir,sc,bright,b.missed,ao);
    if(b.missed && Math.floor(tw*12)%2===0) ring(q.x,q.y,Math.round(10*q.s),PH.m[3],true);
  }
}
function drawIntegrity(v,tw){
  const n=10, hp=clamp(v.hp,0,1)*n;
  if(v.shield){ const k=0.5+0.5*Math.sin(tw*6); polyLine([[118,174],[160,166],[202,174],[160,182]],k>0.5?PH.c[4]:PH.c[2],true); }
  for(let i=0;i<n;i++){ const x=124+i*8, y=174;
    if(i<Math.floor(hp)) diamond(x,y,2,v.hp<0.3&&Math.floor(tw*4)%2?PH.m[4]:PH.y[6]);
    else if(i<hp){ diamond(x,y,2,PH.y[3]); P(x,y,PH.y[6]); }
    else polyLine([[x,y-2],[x+2,y],[x,y+2],[x-2,y]],PH.n[5]); }
}
function drawSlots(v,tw){
  if(!v.slots) return;
  v.slots.forEach((sl,k)=>{ const x=149+k*16, y0=150, h=13;
    if(sl.empty){ polyLine([[x,y0],[x+6,y0],[x+6,y0+h],[x,y0+h]],PH.n[4],true); return; }
    const c=sl.color, fh=Math.round((h-2)*clamp(sl.frac,0,1));
    R(x-1,y0-1,8,h+2,PH.n[0]); polyLine([[x,y0],[x+6,y0],[x+6,y0+h],[x,y0+h]],sl.ready||sl.active?c:PH.n[5]);
    R(x+1,y0+1,5,h-1,PH.n[1]); R(x+1,y0+h-fh,5,fh,sl.active?PH.c[4]:c);
    diamond(x+3,y0+h+4,2,sl.ready?c:PH.n[5]);
    if(sl.ready){ glow(x+3,y0+h/2,10+(v.pulse||0)*4,c,0.55); if(Math.floor(tw*4)%2) R(x,y0-3,7,1,c); }
  });
}
function drawHintToken(v,tw){
  // 示范(不靠文字):亮着的那一段圈上停着一枚攻击,光核的残影一遍遍从圈心冲向它 = 往哪挥、挥到哪
  const m=v.hint; if(!m) return; const h=handKey(m.hand), p=HAND_REST[h], sp=slotPos(h,m.dir), sg=SIG[h], vd=dirVec(h,m.dir), ph=(tw*0.85)%1;
  const k=easeOut(clamp(ph/0.45,0,1)), a=ph<0.7?1:1-(ph-0.7)/0.3, touch=k>0.97 && ph<0.62;
  drawToken(Math.round(sp[0]),Math.round(sp[1]),h,m.dir,NOTE_S*(touch?1.08:1),touch);
  for(let j=4;j>=0;j--){ const kj=easeOut(clamp((ph-j*0.03)/0.45,0,1)); if(kj<=0) continue;
    withAlpha((j?0.14:0.5)*a,()=>diamond(Math.round(p[0]+vd[0]*(SLOT_OFF-7)*kj),Math.round(p[1]+vd[1]*(SLOT_OFF-7)*kj),j?6:7,j?sg.c:sg.l)); }
}
function drawSkillWorld(v,tw){
  const sk=v.skill; if(!sk) return;
  // 技能窗:画面四周金边 + 当前那一拳的大记号贴在对应的手上
  const a=sk.active;
  if(a){
    const c=a.color||PH.g[5], k=0.5+0.5*Math.sin(tw*7);
    lighter(()=>{ gradV(0,0,W,24,[[0,rgba(c,0.35)],[1,rgba(c,0)]]); gradV(0,H-24,W,24,[[0,rgba(c,0)],[1,rgba(c,0.35)]]); });
    const m=a.seq[a.index]; if(m){ const h=handKey(m.hand), sp=slotPos(h,laneDir(m.lane));
      glow(sp[0],sp[1],24,c,0.5); drawToken(Math.round(sp[0]),Math.round(sp[1]),h,laneDir(m.lane),NOTE_S*(0.88+0.12*k),true); }
  }
}
function drawSpecials(v,tw,cam){
  if(v.lock){ const r=62+Math.round((v.pulse||0)*2); const pts=[]; for(let i=0;i<6;i++){ const aa=i/6*Math.PI*2+Math.PI/6; pts.push([160+Math.cos(aa)*r, 168+Math.sin(aa)*r*0.55]); } polyLine(pts,skillColor('ember'),Math.floor(tw*8)%2===0); }
  if(v.alarm){ const k=0.5+0.5*Math.sin(tw*11); withAlpha(0.18+0.12*k,()=>lighter(()=>R(0,0,W,H,PH.m[1])));
    for(let i=0;i<10;i++){ const x=(hash2(i,4,2)*W+tw*7)%W, y=((tw*(70+i*9))+i*41)%(H+20)-10; R(x,y,3,3,PH.n[0]); R(x,y,1,1,PH.g[3]); } }
  if(v.holdDone){ withAlpha(0.22,()=>lighter(()=>R(0,0,W,H,PH.g[2]))); }
  if(v.gate!=null){ // 东闸:远处两扇门被你撑开;倒计时走完,门落下
    const open=v.holdDone?clamp(1-(tw-BS.gateT),0,1):1, gx=160, gy=HZ;
    const half=Math.round(26*open+2);
    R(gx-62,gy-58,14,58,PH.n[3]); R(gx+48,gy-58,14,58,PH.n[3]); R(gx-62,gy-64,124,8,PH.n[4]); R(gx-62,gy-64,124,1,PH.g[3]);
    lighter(()=>R(gx-half,gy-56,half*2,56,rgba(PH.g[4],0.35)));
    R(gx-48,gy-56,48-half,56,PH.n[2]); R(gx+half,gy-56,48-half,56,PH.n[2]);
    R(gx-half-1,gy-56,1,56,PH.g[4]); R(gx+half,gy-56,1,56,PH.g[4]);
  }
}
// BOSS 特殊攻击:红线横扫(危险的半边先闪条纹,箭头指向安全侧)/ 验明正身(金色扫描线横扫全场)
function drawBossSpecials(v,tw,cam){
  if(!v.specials) return;
  const beat=v.beatMs||500;
  for(const sp of v.specials){
    if(sp.type==='beam'){
      const tele=v.now>=sp.t0 && v.now<sp.tHit && !sp.judged, fire=v.now>=sp.tHit && v.now<sp.tHit+350;
      const dangerL=sp.safe==='right';
      const vis=proj(cam,[0,3.05,9]); if(!vis) continue;
      if(tele){ const k=(v.now-sp.t0)/Math.max(1,sp.tHit-sp.t0), pul=0.14+0.14*Math.abs(Math.sin(tw*12));
        T.save(); T.beginPath(); T.rect(dangerL?0:160,0,160,H); T.clip();   // 斜纹只铺在危险的那半边
        lighter(()=>{ for(let i=-4;i<20;i++){ const x0=(dangerL?0:160)+i*10-((tw*40)%10); line(x0,HZ+6,x0+26,H,rgba(PH.m[3],pul+k*0.15)); } });
        T.restore();
        const ax=dangerL?296:24, dirx=dangerL?1:-1; for(let j=0;j<3;j++){ const off=((tw*3+j/3)%1)*14; const pts=arrowShape(ax+dirx*(off-7),74,dirx>0?0:Math.PI,1.8); poly(pts,rgba(PH.g[5],0.25+0.25*(1-off/14))); }
        // 闪身示意(不靠文字):安全的那一侧出现你的金色身影,整个人往那边一偏、滑过去,循环
        const ph=(tw*2.2)%1, sx=(dangerL?246:74)+dirx*easeOut(Math.min(1,ph*1.6))*12;
        withAlpha(0.8*(1-Math.max(0,ph-0.75)/0.25),()=>drawFigure({x:sx,y:118,pose:LEAN_POSE,face:dirx,s:1.25,pal:heroPal(v.marks),t:tw,outline:PH.g[4],trail:3,ground:false}));
        glow(vis[0],vis[1],10+k*14,PH.m[3],0.5+k*0.3); }
      if(fire){ const a=(v.now-sp.tHit)/350, tx=dangerL?lerp(150,0,a):lerp(170,W,a);
        lighter(()=>{ poly([[vis[0],vis[1]],[tx,H],[tx+(dangerL?60:-60),H]],rgba(PH.m[3],0.55)); thick(vis[0],vis[1],tx+(dangerL?30:-30),H,3,rgba(PH.y[6],0.9)); }); }
    } else if(sp.type==='scan'){
      if(v.now>=sp.t0 && v.now<sp.t1 && !sp.hit){ const a=(v.now-sp.t0)/(sp.t1-sp.t0), x=lerp(-12,W+12,a);
        lighter(()=>{ const g=T.createLinearGradient(x-18,0,x+18,0); g.addColorStop(0,'rgba(255,193,94,0)'); g.addColorStop(0.5,'rgba(255,228,160,0.5)'); g.addColorStop(1,'rgba(255,193,94,0)'); T.fillStyle=g; T.fillRect(x-18,0,36,H); });
        R(x,0,1,H,PH.y[6]); for(let y=0;y<H;y+=4) withAlpha(0.18,()=>R(0,y,W,1,PH.g[2]));
        const vis=proj(cam,[0,3.05,9]); if(vis) thick(vis[0],vis[1],x,HZ+40,1,PH.g[5]); }
      else if(v.now>=sp.t0-beat && v.now<sp.t0){ if(Math.floor(tw*6)%2) withAlpha(0.5,()=>{ R(0,0,W,2,PH.g[4]); R(0,H-2,W,2,PH.g[4]); }); }
    }
  }
}
// 验明正身示意(不靠文字):两只手被金色的锁框框住、手上压着一个暂停符号 = 别出拳(画在手的上面)
function drawFreezeHands(v,tw){
  if(!v.specials) return; const beat=v.beatMs||500;
  for(const sp of v.specials){ if(sp.type!=='scan' || sp.judged) continue;
    const warn=v.now>=sp.t0-beat && v.now<sp.t0, live=v.now>=sp.t0 && v.now<sp.t1 && !sp.hit; if(!warn && !live) continue;
    const k=0.5+0.5*Math.sin(tw*(live?10:6)), c=live?PH.g[5]:PH.g[3];
    for(const h of ['L','R']){ const p=HAND_REST[h], r=39+Math.round((1-k)*3);
      for(const [sx2,sy2] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ const cx=p[0]+sx2*r, cy=p[1]+sy2*r; R(sx2<0?cx:cx-6,cy,7,1,c); R(cx,sy2<0?cy:cy-6,1,7,c); }
      withAlpha(live?0.95:0.6,()=>{ R(p[0]-6,p[1]-7,4,14,PH.n[0]); R(p[0]+2,p[1]-7,4,14,PH.n[0]); R(p[0]-5,p[1]-6,2,12,c); R(p[0]+3,p[1]-6,2,12,c); }); }
  }
}
function updFx(dt){
  updParts(BS.parts,dt); updShards(BS.shards,dt);
  for(const f of BS.fx) f.age+=dt; BS.fx=BS.fx.filter(f=>f.age<f.life);
}
function drawFx(tw){
  for(const f of BS.fx){
    const k=f.age/f.life;
    if(f.type==='beam'){ const wdt=Math.round(9*(1-k))+1; lighter(()=>{ for(const h of ['L','R']){ const p=HAND_REST[h]; thick(p[0],p[1],160,62,wdt,rgba(f.c,0.6)); thick(p[0],p[1],160,62,Math.max(1,wdt-5),rgba(PH.g[6],0.8)); } }); }
    else if(f.type==='wave'){ ring(160,150,k*320,f.c); ring(160,150,k*300,rgba(f.c,0.5)); }
    else if(f.type==='hex'){ const r=40+k*60; const pts=[]; for(let i=0;i<6;i++){ const aa=i/6*Math.PI*2+Math.PI/6; pts.push([160+Math.cos(aa)*r, 150+Math.sin(aa)*r*0.55]); } polyLine(pts,f.c); }
    else if(f.type==='impact'){ withAlpha(0.6*(1-k),()=>{ lighter(()=>{ gradV(0,H-60,W,60,[[0,rgba(PH.m[2],0)],[1,rgba(PH.m[3],0.8)]]); }); }); }
    else if(f.type==='ring'){ ring(f.x,f.y,4+k*f.r,f.c); }
    else if(f.type==='streak'){ const a=clamp(k*1.5,0,1), b=clamp(k*1.5-0.45,0,1), xa=lerp(f.x0,f.x1,b), ya=lerp(f.y0,f.y1,b), xb=lerp(f.x0,f.x1,a), yb=lerp(f.y0,f.y1,a);
      lighter(()=>{ thick(xa,ya,xb,yb,3,rgba(f.c,0.5)); thick(xa,ya,xb,yb,1,rgba(PH.y[6],0.9)); }); }
  }
}
export function battle(v){
  tgt(WX); setCue(v.cuePath);
  const tw=v.tw, dt=Math.max(0,Math.min(0.05,tw-(BS.lastTw||tw))); BS.lastTw=tw;
  if(v.seq!==BS.seq) bReset(v.seq);
  updFx(dt);
  const key=v.bg||'city';
  BS.leanTo = v.lean==='left'?-1:v.lean==='right'?1:0;
  BS.leanX += (BS.leanTo-BS.leanX)*Math.min(1,dt*14);
  const lk=easeIO(Math.abs(BS.leanX))*Math.sign(BS.leanX), cam=lk?Object.assign({},BCAM0,{x:lk*0.8}):BCAM0;
  Q.greyX=-1; Q.bloom=key==='mind'?0.3:0.6; Q.bloomT=key==='mind'?235:185; Q.spread=key==='mind'?20:28;
  const tint = v.style==='boss' ? [PH.m[0],0.22] : null;
  backdrop(key,tw,cam,{alarm:v.alarm,tint,lk});
  if(key==='raincam') drawRain(tw,false);
  // 主次:背景整体压暗、两侧更暗(手和目标格在两侧),敌人身后留一团亮,把敌人从背景里托出来
  if(v.style!=='none'){
    withAlpha(key==='mind'?0.22:0.4,()=>R(0,0,W,H,PH.n[0]));
    withAlpha(0.3,()=>{ gradH(0,0,110,H,[[0,PH.n[0]],[1,rgba(PH.n[0],0)]]); gradH(W-110,0,110,H,[[0,rgba(PH.n[0],0)],[1,PH.n[0]]]); });
    glow(160,HZ-14,74,v.style==='boss'?PH.m[1]:PH.v[1],key==='mind'?0.25:0.5);
  } else withAlpha(0.3,()=>R(0,0,W,H,PH.n[0]));
  drawSpecials(v,tw,cam);
  const showEnemy = v.style!=='none' && !BS.ko;
  if(v.foe && CHARS[v.foe] && CHARS[v.foe].shape==='obelisk' && !v.visor) v.visor=CHARS[v.foe].visor;   // 六棱碑进程:护目镜颜色和过场一致
  BS.giantOn=false;
  if(showEnemy){
    if(isGiant(v)){ drawHalo(cam,v,tw); drawGiant(v,tw,dt); const objs=enemyObjs(v,tw); BS.lastFaces=draw3D(objs,cam); drawGiantFists(v,tw,cam); }
    else {
      const eObjs=enemyObjs(v,tw);
      if(key!=='ruins') withAlpha(0.32,()=>{ draw3D([eObjs[0]],Object.assign({},cam,{mirror:0})); });
      drawHalo(cam,v,tw);
      BS.lastFaces=draw3D(eObjs,cam); drawDecals(v,tw,BS.lastFaces); glow(160,HZ+22,22,v.style==='boss'?PH.m[2]:PH.p[3],0.25);
    }
  }
  if(v.hot && !v.dim){                                             // 曲子在高潮段:每拍从地面扬起一层光尘
    const bt=Math.floor(v.now/(v.beatMs||500)), c=v.style==='boss'?PH.m[4]:PH.g[5]; BS.dropC=c;
    if(bt!==BS.hotB){ BS.hotB=bt; for(let i=0;i<9;i++) BS.parts.push({x:Math.random()*W,y:H-4-Math.random()*34,vx:(Math.random()-0.5)*8,vy:-44-Math.random()*44,life:1.1,age:0,c,s:Math.random()<0.3?2:1,g:0,glow:2}); }
  }
  if(v.tutor){ if(v.coach){ drawCoach(v,tw); drawFragSprite(96,44+Math.sin(tw*1.8)*2,tw,1.2,true); } else drawFragSprite(160,46+Math.sin(tw*1.8)*3,tw,2.2,true); }
  drawBossSpecials(v,tw,cam);
  drawCracks(v,tw);
  for(const h of ['L','R']) drawRing(h,v,tw);
  drawNotes(v,cam,tw);
  // 漂浮尘埃
  if(!BS.motes) BS.motes=Array.from({length:28},()=>({x:Math.random()*W,y:20+Math.random()*150,vx:-3-Math.random()*5,vy:-2-Math.random()*4,k:Math.random()}));
  for(const m of BS.motes){ m.x+=m.vx*dt*(0.5+m.k); m.y+=m.vy*dt*(0.5+m.k); if(m.x<-4) m.x=W+4; if(m.y<10) m.y=170;
    const c=key==='mind'?(m.k>0.7?PH.y[6]:PH.p[5]):key==='slum'?(m.k>0.7?PH.t[4]:PH.t[2]):key==='ruins'?(m.k>0.7?PH.g[5]:PH.g[3]):(m.k>0.7?PH.g[5]:PH.p[4]); if(m.k>0.8) glow(m.x,m.y,3,c,0.35); P(m.x,m.y,c); }
  drawFx(tw);
  // 碎片(伙伴)在左上角,自动技能触发时发光
  if(!v.tutor && v.frag!==false) drawFragSprite(26,34+Math.sin(tw*1.4)*2,tw,0.9,tw-BS.fragT<1.2||v.fragOn);
  drawSkillWorld(v,tw);
  for(const h of ['L','R']) drawHand(h,v,tw);
  drawFreezeHands(v,tw);
  drawHintToken(v,tw);
  if(v.hud!==false){ drawIntegrity(v,tw); drawSlots(v,tw); }
  drawShards(BS.shards); drawParts(BS.parts);
  if(v.dim) withAlpha(v.dim,()=>R(0,0,W,H,PH.n[0]));
}
// 战斗事件 → 纯视觉反馈
function battleEvent(type,d){
  const tw=performance.now()/1000;
  if(type==='punch'){ const h=handKey(d.hand); BS.swing[h]={t:tw,dir:laneDir(d.lane)}; }
  else if(type==='hit'){ const h=handKey(d.hand), dr=d.lane?laneDir(d.lane):null, p=dr?slotPos(h,dr):HAND_REST[h], sg=SIG[h]; if(!d.atk) BS.knock[h]=tw; if(!d.clear) BS.eHitT=tw;
    if(d.atk && dr){ const w=WEAK[h][dr]; burst(BS.parts,w[0],w[1],sg.l,d.perfect?18:d.clear?5:10,85); burst(BS.parts,w[0],w[1],PH.y[6],d.perfect?8:3,55); BS.fx.push({type:'ring',x:w[0],y:w[1],r:d.perfect?22:13,c:sg.w,age:0,life:0.24}); }   // 漏洞被打穿
    if(dr) BS.slotFx[h+dr]={t:tw,perfect:!!d.perfect,clear:!!d.clear};
    burst(BS.parts,p[0],p[1],sg.c,d.perfect?18:d.clear?6:11,90); burst(BS.parts,p[0],p[1],PH.y[6],d.perfect?8:2,55);
    if(d.perfect) BS.fx.push({type:'ring',x:p[0],y:p[1],r:24,c:PH.g[5],age:0,life:0.25});
    const fs=(d.atk && dr)?WEAK[h][dr]:BS.fistScr[h]; if(dr && fs && !d.clear) BS.fx.push({type:'streak',x0:p[0],y0:p[1],x1:fs[0],y1:fs[1],c:sg.l,age:0,life:0.16}); }   // 回击:一道光从圈上弹回敌人那只拳头
  else if(type==='miss'){ const h=handKey(d.hand), dr=d.lane?laneDir(d.lane):null, p=dr?slotPos(h,dr):HAND_REST[h]; if(dr) BS.slotMiss[h+dr]=tw; burst(BS.parts,p[0],p[1],PH.v[2],6,30);
    if(d.atk && dr){ const w=WEAK[h][dr]; burst(BS.parts,w[0],w[1],PH.n[5],8,28); BS.fx.push({type:'ring',x:w[0],y:w[1],r:7,c:PH.v[2],age:0,life:0.25}); } }      // 漏洞自己合上了
  else if(type==='block'){ const h=handKey(d.hand), dr=laneDir(d.lane), p=slotPos(h,dr), sg=SIG[h]; BS.knock[h]=tw; BS.slotFx[h+dr]={t:tw,perfect:!!d.perfect};      // 挡住:盾上溅一片火花,敌人那只拳头被弹回去
    burst(BS.parts,p[0],p[1],PH.y[6],d.perfect?16:8,100); burst(BS.parts,p[0],p[1],sg.l,8,60); BS.fx.push({type:'ring',x:p[0],y:p[1],r:d.perfect?24:15,c:d.perfect?PH.g[5]:sg.l,age:0,life:0.24}); FX.shake(1,90); }
  else if(type==='phase'){ if(!d.first){ if(d.mode==='atk'){ BS.fx.push({type:'ring',x:160,y:78,r:80,c:PH.g[5],age:0,life:0.5}); FX.flash(90,'#ffd166'); } else { BS.fx.push({type:'ring',x:160,y:78,r:64,c:PH.m[3],age:0,life:0.42}); FX.shake(2,180); } } }
  else if(type==='impact'){ BS.impactT=tw;
    if(d.blocked){ burst(BS.parts,160,166,d.blocked==='lock'?skillColor('ember'):PH.c[4],14,60); BS.fx.push({type:'hex',c:d.blocked==='lock'?skillColor('ember'):PH.c[4],age:0,life:0.3}); }
    else { FX.glitch(160); FX.shake(3,220); BS.fx.push({type:'impact',age:0,life:0.35}); burst(BS.parts,HAND_REST[handKey(d.hand)][0],176,PH.y[6],10,70); } }
  else if(type==='enemyDown'){ BS.ko=true; BS.koT=tw; FX.shake(4,500); FX.flash(160);
    if(BS.giantOn) giantShatter(); else shardsFromFaces(BS.lastFaces,BS.shards,160,70);
    for(let i=0;i<24;i++){ const a=i/24*Math.PI*2; BS.parts.push({x:160+Math.cos(a)*48,y:70+Math.sin(a)*48,vx:Math.cos(a)*30,vy:Math.sin(a)*30+20,life:1.2,age:0,c:PH.g[5],s:2,g:120}); } }
  else if(type==='wave'){ BS.waveT=tw; BS.ko=false; FX.flash(120,'#ff5c9d'); FX.shake(3,300);
    if(BS.giantOn) giantShatter(); else shardsFromFaces(BS.lastFaces.filter((f,i)=>i%3===0),BS.shards,160,70); }
  else if(type==='drop'){ const c=BS.dropC||PH.g[5]; FX.flash(110,c); FX.shake(3,260); BS.fx.push({type:'wave',c,age:0,life:0.75}); }        // 音乐跳进高潮段的落点
  else if(type==='skillOpen'){ BS.skillT=tw; BS.skillC=d.color||PH.g[5]; FX.flash(110,d.color||PH.g[5]); }
  else if(type==='skillStep'){ const h=handKey(d.hand), p=HAND_REST[h]; if(d.ok){ burst(BS.parts,p[0],p[1],PH.g[5],12,70); BS.fx.push({type:'ring',x:p[0],y:p[1],r:26,c:PH.g[5],age:0,life:0.3}); } }
  else if(type==='skillOk'){ const c=d.color||PH.g[5]; FX.flash(140,c);
    if(d.effect==='heal'){ for(let k=0;k<30;k++) BS.parts.push({x:120+Math.random()*80,y:176,vx:(Math.random()-0.5)*10,vy:-30-Math.random()*50,life:1.1,age:0,c,s:Math.random()<0.4?2:1,g:0,glow:3}); }
    else if(d.effect==='damage'){ BS.fx.push({type:'beam',c,age:0,life:0.45}); BS.eHitT=tw; FX.shake(4,300); }
    else if(d.effect==='lock'){ BS.fx.push({type:'hex',c,age:0,life:0.5}); }
    else if(d.effect==='silence'){ BS.fx.push({type:'wave',c,age:0,life:0.7}); } }
  else if(type==='skillFail'){ burst(BS.parts,160,150,PH.y[3],14,50); }
  else if(type==='auto'){ BS.fragT=tw; BS.fx.push({type:'ring',x:26,y:34,r:30,c:PH.c[4],age:0,life:0.6}); }
  else if(type==='alarm'){ FX.glitch(400); FX.shake(5,900); }
  else if(type==='lean'){ /* 镜头跟着偏:battle() 每帧读 v.lean */ }
  else if(type==='dodge'){ const x=d.side==='left'?50:270; burst(BS.parts,x,110,PH.g[5],24,90); BS.fx.push({type:'ring',x,y:110,r:40,c:PH.g[5],age:0,life:0.4}); FX.shake(2,200); }
  else if(type==='detected'){ FX.glitch(260); FX.flash(120,'#ff5c9d'); }
  else if(type==='scanClear'){ for(let k=0;k<24;k++) BS.parts.push({x:Math.random()*W,y:20+Math.random()*120,vx:0,vy:-10-Math.random()*20,life:0.9,age:0,c:PH.g[5],s:1,g:0,glow:2}); }
  else if(type==='holdDone'){ BS.gateT=tw; FX.shake(4,700); }
}

/* =====================================================================
   横版穿梭 RUNNER (逃脱模式):三条轨道,不会自动下落;
   双拳齐上/齐下 = 换轨,平拳交叉 = 击碎正面墙。两套主题:
   collapse 坍塌穿梭(夜、坍塌的城、身后是删除前沿) / memory 穿过记忆(粉彩黎明、身后是遗忘的灰)
   ===================================================================== */
export const LANE_Y = { high:74, mid:112, low:150 };
export const HERO_X = 84;
const RS = { seq:-1, theme:'', parts:[], cape:makeCape(7), scape:makeCape(7), fx:null, punch:{t:-9,hand:'L',dir:'s'}, hurtT:-9, lastTw:0, roll:[], doneT:-1 };
const TILES = {};
function tile(name){
  if(TILES[name]) return TILES[name];
  const c=mkc(640,180), x=c.getContext('2d'), prev=T; tgt(x);
  ({cFar:tileCollapseFar, cMid:tileCollapseMid, mClouds:()=>tileMemoryClouds(false), mNear:()=>tileMemoryClouds(true), mTowers:tileMemoryTowers, mIslands:tileMemoryIslands, iFar:tileIntranetFar, iMid:tileIntranetMid})[name]();
  tgt(prev); TILES[name]=c; return c;
}
function tileCollapseFar(){ const r=mulberry(5);
  for(let bx=0; bx<640;){ const w0=14+Math.floor(r()*24), h0=24+Math.floor(r()*64), base=102; let yy=base, ww=w0, xx=bx;
    for(let tier=0; tier<3 && yy>base-h0; tier++){ const th=Math.floor(h0/3)+Math.floor(r()*8); R(xx,yy-th,ww,th,PH.n[1]); R(xx,yy-th,ww,1,PH.n[3]); R(xx+ww-1,yy-th,1,th,PH.n[2]);
      for(let wy=yy-th+3; wy<yy-2; wy+=4) for(let wx=xx+2; wx<xx+ww-2; wx+=3) if(r()<0.12) P(wx,wy,r()<0.75?PH.g[1]:PH.v[0]);
      yy-=th; const inset=2+Math.floor(r()*4); xx+=inset; ww-=inset*2; if(ww<5) break; }
    if(r()<0.35){ const gx=xx+Math.floor(ww/2); for(let k=0;k<3;k++) R(gx-2+k*2,yy-6-k*5,3,3,PH.n[2]); }
    bx+=w0+3+Math.floor(r()*14); } }
function tileCollapseMid(){ const r=mulberry(8);
  for(let bx=6; bx<630; bx+=46+Math.floor(r()*40)){
    const wd=16+Math.floor(r()*12), top=118+Math.floor(r()*48), oy=236, ht=oy-top;
    const B1=isoBox(bx,oy,wd,wd,ht,PH.n[3],PH.n[2],PH.n[1],PH.g[1]);
    for(let k=0;k<3;k++) isoSlitR(B1,wd,3+k*5,ht-26,ht-8,k%2?PH.g[2]:PH.n[0]);
    isoArchL(B1,wd,wd*0.3,wd*0.7,ht-30,PH.n[0]);
    if(r()<0.5){ const w2=Math.max(6,wd-8), o2=B1(4,4,ht+4+Math.floor(r()*6)); isoBox(o2[0],o2[1],w2,w2,6+Math.floor(r()*8),PH.n[3],PH.n[2],PH.n[1],PH.g[1]); } } }
function tileMemoryClouds(near){ const r=mulberry(near?31:17);
  if(near){ for(let bx=-20; bx<660; bx+=46+Math.floor(r()*30)) cloudBlob(bx,196-Math.floor(r()*6),60+r()*40,PH.p[5],PH.p[4],PH.v[4]); }
  else { for(let i=0;i<9;i++) cloudBlob(20+i*70+r()*20, 40+r()*50, 30+r()*30, PH.g[6], PH.p[5], PH.v[5]); } }
function tileMemoryTowers(){ const r=mulberry(41);
  for(let bx=20; bx<620; bx+=90+Math.floor(r()*40)) mvTower(bx,128+Math.floor(r()*10),r,0.9+r()*0.3,false);
  for(let i=0;i<9;i++) isoBox(300+i*5,118-i*3,5,8,3+i*2,PH.g[6],PH.p[4],PH.v[3]); }
function tileMemoryIslands(){ const r=mulberry(53);
  for(let bx=40; bx<600; bx+=150+Math.floor(r()*60)){
    const oy=112+Math.floor(r()*14), wd=22+Math.floor(r()*10);
    poly([[bx-wd,oy],[bx+wd,oy],[bx+4,oy+26+Math.floor(r()*10)]],PH.v[3]); poly([[bx-wd,oy],[bx+2,oy],[bx+4,oy+30]],PH.p[4]);
    R(bx-wd,oy-2,wd*2,3,PH.g[6]); R(bx-wd,oy+1,wd*2,1,PH.p[4]);
    if(r()<0.6){ const tx=bx-wd+6+Math.floor(r()*(wd)); ell(tx,oy-8,6,5,PH.t[2]); ell(tx-2,oy-10,4,3,PH.t[3]); R(tx,oy-4,1,3,PH.v[2]); }
    else { const B=isoBox(bx-4,oy,8,8,12,PH.g[6],PH.p[5],PH.v[4]); isoArchL(B,8,2,6,4,PH.v[2]); } } }
function drawTile(img,off,y){ const o=((Math.round(off)%640)+640)%640; T.drawImage(img,-o,y||0); T.drawImage(img,640-o,y||0); }
function rReset(seq,theme){ Object.assign(RS,{seq,theme,parts:[],cape:makeCape(7),scape:makeCape(7),punch:{t:-9,hand:'L',dir:'s'},hurtT:-9,roll:[],doneT:-1,camY:null,ly:null,
  fx:Array.from({length:34},()=>({x:Math.random()*W,y:Math.random()*H,k:Math.random()}))}); }
function bgCollapse(tw,sc){
  gradV(0,0,W,104,[[0,PH.n[0]],[0.45,PH.n[1]],[0.85,PH.n[3]],[1,PH.n[4]]]);
  gradV(0,104,W,H-104,[[0,PH.n[1]],[0.55,PH.n[0]],[1,PH.g[0]]]);
  for(let i=0;i<50;i++){ const sx=hash2(i,3,7)*W, sy=hash2(i,4,7)*70; if(hash2(i,Math.floor(tw*1.4),2)>0.1) P(sx,sy,i%5?PH.v[0]:PH.v[4]); }
  const rx=236-((sc*0.02)%400), ry=104; glow(rx,ry-20,90,PH.v[1],0.3);
  for(let a=Math.PI*1.03;a<Math.PI*1.97;a+=0.008){ if(a>Math.PI*1.42&&a<Math.PI*1.48) continue; const ox=a>Math.PI*1.48?2:0, oy=a>Math.PI*1.48?3:0; R(rx+Math.cos(a)*62+ox,ry+Math.sin(a)*62+oy,2,2,a>Math.PI*1.48?PH.v[2]:PH.v[4]); }
  drawTile(tile('cFar'),sc*0.12,0);
  lighter(()=>gradV(0,84,W,24,[[0,rgba(PH.v[0],0)],[1,rgba(PH.v[1],0.25)]]));
  for(let i=0;i<7;i++){ const fx=((i*97-sc*0.12)%640+640)%640-20, fy=40+((tw*12+i*53)%70); if(fx>W) continue; withAlpha(0.8,()=>isoBox(fx,fy,3,3,3,PH.n[4],PH.n[3],PH.n[2])); }
  drawTile(tile('cMid'),sc*0.5,0);
  lighter(()=>{ gradV(0,120,W,60,[[0,rgba(PH.g[2],0)],[1,rgba(PH.g[2],0.45)]]); glow(120-((sc*0.5)%200),196,90,PH.g[3],0.35); glow(300-((sc*0.5)%200),200,80,PH.g[3],0.3); });
}
function bgMemory(tw,sc,v){
  gradV(0,0,W,108,[[0,PH.v[2]],[0.28,PH.v[4]],[0.6,PH.p[3]],[0.86,PH.p[4]],[1,PH.p[5]]]);
  glow(236,96,110,PH.p[5],0.4); ell(236,96,13,13,PH.g[6]); glow(236,96,28,PH.g[6],0.35);
  drawTile(tile('mClouds'),sc*0.05,-6);
  drawTile(tile('mTowers'),sc*0.2,0);
  gradV(0,108,W,H-108,[[0,PH.p[4]],[0.5,PH.p[3]],[1,PH.v[3]]]);
  withAlpha(0.9,()=>drawTile(tile('mNear'),sc*0.3,-44));
  drawTile(tile('mIslands'),sc*0.45,0);
  // 前方那个人:一直在走,追不上
  let a=1; if(v.done) a=Math.max(0,1-(tw-RS.doneT)/1.4); if(a>0){
    const glitch=hash2(Math.floor(tw*6),9,9)<0.05, x=262+Math.sin(tw*0.4)*4+(glitch?3:0), y=104;
    withAlpha(0.85*a,()=>drawFigure(Object.assign({x,y,pose:walkPose(tw*4.2),face:1,s:1.05,t:tw},figOf(charForm('stranger')))));
    if(v.done) for(let k=0;k<2;k++) RS.parts.push({x:x+(Math.random()-0.5)*10,y:y-Math.random()*26,vx:(Math.random()-0.5)*10,vy:-10-Math.random()*20,life:1,age:0,c:PH.y[5],s:1,g:0}); }
}
/* ---------- intranet 逃出内网:柱廊大厅一路往右,身后是金色的清理扫描,前方出口外是黄昏的城 ---------- */
function tileIntranetFar(){ const r=mulberry(61);
  for(let bx=0; bx<640; bx+=36){ const x=bx+Math.floor(r()*6), h=64+Math.floor(r()*22), w=7, b=104;
    if(r()<0.18){ R(x,b-h*0.45,w,h*0.45,PH.n[2]); R(x,b-h*0.45,1,h*0.45,PH.v[1]); R(x+1,b-h-4,w-1,h*0.3,PH.n[2]); R(x+1,b-h-4,1,h*0.3,PH.v[1]); continue; }   // 断柱:上半截浮着
    R(x,b-h,w,h,PH.n[2]); R(x,b-h,1,h,PH.v[1]); R(x+w-1,b-h,1,h,PH.n[1]); R(x-2,b-h-3,w+4,3,PH.n[3]); R(x-2,b-h-3,w+4,1,PH.v[2]);
    if(r()<0.35) R(x+2,b-h+10+Math.floor(r()*20),3,2,PH.v[3]); } }
function tileIntranetMid(){ const r=mulberry(67);
  for(let bx=12; bx<640; bx+=84){ const x=bx+Math.floor(r()*12), h=118+Math.floor(r()*26), w=13, b=182;
    R(x,b-h,w,h,PH.n[1]); R(x,b-h,1,h,PH.n[4]); R(x-3,b-h-4,w+6,4,PH.n[2]); R(x-3,b-h-4,w+6,1,PH.n[4]);
    for(let y=b-h+10;y<b-4;y+=12) R(x+4,y,w-8,1,PH.n[0]); } }
function bgIntranet(tw,sc,v){
  gradV(0,0,W,108,[[0,PH.n[0]],[0.5,PH.n[1]],[0.9,PH.n[3]],[1,PH.n[4]]]);
  for(let i=0;i<40;i++){ const sx=hash2(i,3,9)*W, sy=hash2(i,4,9)*60; P(sx,sy,i%6?PH.v[0]:PH.v[4]); }
  // 系统之眼:远处一直看着,警报时转得快、发金光
  const ex=252, ey=38, er=20, head=(tw*1.6)%(Math.PI*2);
  for(let k=0;k<96;k++){ const a=k/96*Math.PI*2; let d=(a-head)%(Math.PI*2); if(d<0) d+=Math.PI*2; const hot=d<0.8; P(ex+Math.cos(a)*er,ey+Math.sin(a)*er*0.92,hot?(d<0.3?PH.y[6]:PH.g[4]):(k%8===0?PH.g[3]:PH.p[1])); }
  glow(ex+Math.cos(head)*er,ey+Math.sin(head)*er*0.92,8,PH.g[4],0.55); diamond(ex,ey,2,PH.g[5]); glow(ex,ey,18,PH.g[2],0.2);
  drawTile(tile('iFar'),sc*0.12,0);
  lighter(()=>gradV(0,84,W,24,[[0,rgba(PH.v[0],0)],[1,rgba(PH.p[1],0.28)]]));
  // 地面:深色镜面 + 往后流的网格
  gradV(0,104,W,H-104,[[0,PH.n[3]],[0.3,PH.n[1]],[1,PH.n[0]]]);
  for(let x=-((Math.round(sc*0.5))%32); x<W; x+=32) withAlpha(0.18,()=>R(x,104,1,H-104,PH.n[4]));
  drawTile(tile('iMid'),sc*0.5,0);
  // 出口:门里是外面的黄昏(最后几秒先从右边透进黄昏的光,门框再滑进来)
  if(v.endMs){ const left=v.endMs-v.now, kk=clamp(1-left/7000,0,1);
    if(kk>0) lighter(()=>{ glow(W+10,110,40+kk*90,PH.p[3],0.12+kk*0.3); glow(W+4,120,20+kk*40,PH.g[5],0.1+kk*0.25); });
    const pxms=RS.pxms||0.2, gx=HERO_X+left*pxms; if(gx<W+60){ const gt=36, gb=160, gw=30;
    gradV(gx-gw/2,gt,gw,gb-gt,[[0,PH.n[3]],[0.35,PH.p[1]],[0.62,PH.p[3]],[0.82,PH.p[4]],[1,PH.g[5]]]);
    glow(gx,gb-20,40,PH.p[4],0.55); glow(gx,gb-10,16,PH.g[6],0.5);
    R(gx-gw/2-3,gt-4,3,gb-gt+4,PH.v[3]); R(gx+gw/2,gt-4,3,gb-gt+4,PH.v[3]); R(gx-gw/2-5,gt-6,gw+10,3,PH.v[4]);
    for(let k=0;k<3;k++){ const yy=gt+12+k*14; R(gx-gw/2+4,yy,gw-8,1,rgba(PH.y[6],0.25)); } } }
}
function drawObsIntranet(o,x,v,tw){
  const y=LANE_Y[o.lane]||112, X=Math.round(x);
  if(o.type==='debris'){   // 巡检无人机:小六棱碑 + 往下扫的金色光锥
    const cy=y-15+Math.sin(tw*3+o.tHit*0.002)*1.5;
    lighter(()=>poly([[X,cy+6],[X-10,y+1],[X+10,y+1]],rgba(PH.g[4],0.32))); R(X-10,y,21,1,PH.g[4]);
    glow(X,cy,10,PH.g[4],0.35);
    draw3D([{mesh:ENEMY_MESH,x:0,y:0,z:0,s:1,ry:tw*1.4+o.tHit*0.001,ramp:[PH.n[2],PH.n[3],PH.n[4],PH.n[5],PH.v[0],PH.v[1]],light:B_LIGHT,amb:0.35,skip:fi=>E_SKIP.has(fi),emitTag:{band:Math.floor(tw*6)%2?PH.g[6]:PH.g[5]},tagBias:{band:-0.6},edge:PH.g[3]}],{ortho:true,cx:X,cy,s:5.5});
    return; }
  if(o.type==='gap'){      // 防火墙:被挡的轨道上是紫色格栅,缺口那一轨亮着
    for(const ln of ['high','mid','low']){ if(ln===o.lane) continue; const yy=LANE_Y[ln];
      lighter(()=>R(X-7,yy-33,14,33,rgba(PH.v[2],0.22)));
      for(let gy2=yy-33; gy2<yy; gy2+=4) R(X-7,gy2,14,1,(Math.floor(tw*8+gy2)%7===0)?PH.v[5]:PH.v[2]);
      for(let gx2=X-7; gx2<=X+7; gx2+=4) R(gx2,yy-33,1,33,PH.v[3]);
      R(X-8,yy-34,16,1,PH.v[4]); }
    const gy=LANE_Y[o.lane];
    R(X-9,gy-34,2,34,PH.t[3]); R(X+8,gy-34,2,34,PH.t[3]); R(X-10,gy-36,21,2,PH.t[4]);
    lighter(()=>R(X-7,gy-33,15,33,rgba(PH.t[3],0.2)));
    return; }
  // solid:落下的封锁门(必须平拳交叉砸开)
  R(X-10,34,20,128,PH.m[0]); R(X-10,34,1,128,PH.m[2]); R(X+9,34,1,128,PH.n[2]);
  for(let yy=40; yy<156; yy+=6) for(let xx=X-7; xx<X+8; xx+=5){ const off=(Math.floor((yy-40)/6)%2)*2; P(xx+off,yy,Math.floor(tw*5+yy+xx)%9===0?PH.m[4]:PH.m[1]); }
  for(let k=0;k<20;k+=4){ R(X-10+k,34,2,4,PH.g[4]); R(X-10+k,158,2,4,PH.g[4]); }
  lighter(()=>R(X-12,34,24,128,rgba(PH.m[2],0.08+0.06*Math.sin(tw*7))));
  const near=o.tHit-v.now; if(near<1400 && near>-160){ const k=0.5+0.5*Math.sin(tw*9); drawDualToken(X,26,'x',0.9,k>0.5); }
}
function fgIntranet(tw,dt,sc){
  // 漂过的数据碎片
  for(let i=0;i<10;i++){ const x=((i*67-sc*1.5)%380+380)%380-30, yy=20+((i*37)%140)+Math.sin(tw*2+i)*4; R(x,yy,2,2,i%3?PH.v[2]:PH.v[4]); }   // 不用金色(金色像奖励)
  for(const f of RS.fx){ f.y-=(4+f.k*8)*dt; f.x-=(26+f.k*30)*dt; if(f.x<-4){ f.x=W+4; f.y=Math.random()*H; } if(f.y<-4) f.y=H+4; const c=f.k>0.6?PH.v[4]:PH.v[2]; if(f.k>0.85) glow(f.x,f.y,3,c,0.4); P(f.x,f.y,c); }
  // 身后追来的金色清理扫描
  const front=16+Math.sin(tw*2.1)*4+Math.sin(tw*6.3)*2;
  lighter(()=>{ for(let yy=0; yy<H; yy+=2) R(0,yy,front,1,rgba(PH.g[3],0.12+0.1*hash2(yy,Math.floor(tw*12),3))); });
  R(Math.round(front),0,1,H,PH.g[5]); glow(front,90,30,PH.g[4],0.35);
  for(let yy=0; yy<H; yy+=6) if(hash2(yy,Math.floor(tw*10),8)<0.3) R(Math.round(front)+1,yy,2,2,PH.g[6]);
  if(Math.random()<0.6) RS.parts.push({x:front+Math.random()*6,y:Math.random()*H,vx:-30-Math.random()*30,vy:(Math.random()-0.5)*10,life:0.5,age:0,c:PH.g[4],s:1,g:0});
  // 警报:上下边缘闪金
  if(Math.floor(tw*2.2)%2===0) withAlpha(0.45,()=>{ R(0,0,W,2,PH.g[3]); R(0,H-2,W,2,PH.g[3]); });
}
function drawLanes(th,sc){
  for(const ln of ['high','mid','low']){ const y=LANE_Y[ln];
    if(th==='intranet'){ lighter(()=>R(0,y-1,W,3,rgba(PH.v[1],0.25))); R(0,y,W,1,PH.v[3]); R(0,y+1,W,1,PH.n[3]);
      for(let x=-((Math.round(sc*1.0))%16); x<W; x+=16) P(x,y,(Math.floor(x/16)+Math.floor(sc/16))%5===0?PH.g[4]:PH.v[5]); }
    else if(th==='collapse'){ lighter(()=>R(0,y-1,W,4,rgba(PH.v[2],0.22))); R(0,y,W,1,PH.v[4]); R(0,y+1,W,1,PH.v[1]);
      for(let x=-((Math.round(sc))%24); x<W; x+=24) P(x,y,PH.v[5]);
      for(let x=-((Math.round(sc))%96); x<W; x+=96) R(x,y+2,1,ln!=='low'?38-2:H-y,PH.n[3]); }
    else { R(0,y,W,1,PH.g[6]); R(0,y+1,W,2,PH.p[4]); R(0,y+3,W,1,PH.v[4]); for(let x=-((Math.round(sc))%16); x<W; x+=16) P(x,y+1,PH.p[3]); }
  }
}
function cube(x,cy,s,tw,ph,ramp,edge){ draw3D([{mesh:MESH.box,x:0,y:0,z:0,s:1,rx:tw*1.2+ph,ry:tw*0.8+ph*0.7,ramp,light:V3.norm([0.5,0.6,-0.6]),edge}],{ortho:true,cx:x,cy,s}); }
const C_RAMP=[PH.n[4],PH.n[5],PH.v[0],PH.v[1],PH.v[2],PH.g[3]], M_RAMP=[PH.y[2],PH.y[3],PH.y[4],PH.y[5],PH.y[5],PH.y[6]];
function drawObs(o,x,v,tw){
  if(v.theme==='intranet'){ drawObsIntranet(o,x,v,tw); return; }
  const th=v.theme, y=LANE_Y[o.lane]||112, mem=th==='memory';
  if(o.type==='mote'){ if(o.got) return; const b=Math.round(Math.sin(tw*5+o.tHit*0.003)*1.5), X=Math.round(x), Y=y-16+b;
    glow(X,Y,10,PH.v[3],0.35); ring(X,Y,7,PH.v[3],true);
    ell(X-1,Y+3,3,2.2,PH.v[1]); ell(X-1,Y+3,2,1.3,PH.y[6]); R(X+1,Y-5,1,8,PH.v[1]); R(X+2,Y-5,1,1,PH.v[1]); line(X+2,Y-5,X+4,Y-2,PH.v[1]); P(X-2,Y+2,PH.g[6]); return; }
  if(o.type==='debris'){
    const fall=x>220?Math.min(110,(x-220)*1.5):0, cy=y-11-fall;
    if(fall>0) for(let k=-6;k<=6;k+=3) P(x+k,y-1,PH.g[3]);
    cube(x,cy,7.5,tw,o.tHit*0.001,mem?M_RAMP:C_RAMP,mem?PH.y[5]:PH.v[4]); return; }
  const blocked = o.type==='gap' ? ['high','mid','low'].filter(l=>l!==o.lane) : ['high','mid','low'];
  if(o.type==='gap'){
    for(const ln of blocked){ const yy=LANE_Y[ln];
      if(mem){ withAlpha(0.85,()=>{ for(let k=0;k<30;k+=2){ const w0=12+Math.round(Math.sin(tw*3+k)*2); R(x-w0/2,yy-30+k,w0,2,k%4?PH.y[3]:PH.y[4]); } }); }
      else { cube(x,yy-8,6,tw*0.6,o.tHit*0.002+ln.length,C_RAMP,PH.m[2]); cube(x,yy-24,5,tw*0.7,o.tHit*0.003,C_RAMP,PH.v[4]); lighter(()=>R(x-1,yy-34,2,34,rgba(PH.m[3],0.25))); } }
    const gy=LANE_Y[o.lane], X=Math.round(x);
    R(X-9,gy-34,2,34,mem?PH.g[6]:PH.v[3]); R(X+8,gy-34,2,34,mem?PH.g[6]:PH.v[3]); R(X-10,gy-36,21,2,mem?PH.g[5]:PH.v[5]);
    lighter(()=>R(X-7,gy-33,15,33,rgba(mem?PH.g[5]:PH.t[3],0.22)));
    return; }
  // solid:整面墙(必须平拳交叉击碎)
  const X=Math.round(x);
  if(mem){ R(X-10,40,20,118,PH.y[2]); R(X-10,40,20,2,PH.y[4]); R(X-8,44,1,112,PH.y[3]);
    for(let a=Math.PI;a<=Math.PI*2+0.01;a+=0.05) for(let rr=8; rr<=10; rr++) P(X+Math.cos(a)*rr, 52+Math.sin(a)*rr*0.9, PH.y[4]);
    glow(X,100,8,PH.g[5],0.4+0.2*Math.sin(tw*5)); R(X-1,98,2,5,PH.g[5]); }
  else { R(X-9,36,18,124,PH.n[0]); R(X-9,36,1,124,PH.n[4]); R(X+8,36,1,124,PH.n[3]);
    for(let y2=40;y2<156;y2+=6){ const off=Math.round(Math.sin(y2*0.7)*3); P(X+off,y2,Math.floor(tw*6+y2)%5===0?PH.m[4]:PH.m[2]); P(X+off,y2+2,PH.m[1]); }
    lighter(()=>R(X-11,36,22,124,rgba(PH.m[2],0.08+0.06*Math.sin(tw*7)))); }
  const near=o.tHit-v.now; if(near<1400 && near>-160){ const k=0.5+0.5*Math.sin(tw*9); drawDualToken(X,26,'x',0.9,k>0.5); }
}
/* =====================================================================
   横版穿梭 · 3D 侧视版(第三轮重做 · 第四轮精修):和对战 / 过场同一套画法——章节天空 + 平面着色几何体 + 镜面地面。
   · 镜头沿 x 平移,随你所在的轨道上下微跟、随节拍轻轻起伏;远近几层景物靠透视自然产生视差;
   · 三条轨道 = 三层实体平台(内网:悬浮光桥;坍塌:断钢梁 + 街面)——平台的接缝、灯点和障碍一起往后流:整个世界在动,
     而不是障碍在一张静止的背景上滑;
   · 颜色语言:红 = 危险(哨兵 / 落石 / 封锁门,头上有红色「!」),青色框 = 安全的缺口;
   · 主角更大,跑起来前倾、上下浮动,身后拖两条飘带 + 残影。
   memory 主题仍走下面的平面版 runnerFlat()。
   ===================================================================== */
const RCAM0 = { x:0, y:1.684, z:0, f:190, cx:160, cy:86 }, RZL = 5;
const LANE_WY = { high:2, mid:1, low:0 };                 // 轨道在动作平面上的高度(镜头不动时屏幕上正好是 LANE_Y 74/112/150)
const R_LIGHT = V3.norm([-0.45,0.6,-0.65]);
const I_RAMP = [[PH.n[0],PH.n[1],PH.n[1],PH.n[2],PH.n[3],PH.n[4]], [PH.n[1],PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.n[5]], [PH.n[2],PH.n[3],PH.n[4],PH.n[5],PH.v[0],PH.v[1]]];
const C_RAMP3 = [[PH.n[0],PH.n[1],PH.n[1],PH.n[2],PH.n[3],PH.g[0]], [PH.n[1],PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.g[0]], [PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.g[0],PH.g[1]]];
const R_PZF = RZL-0.32, R_PZB = RZL+0.52;                 // 平台的前沿 / 后沿(z)
function rVisX(cam,z,pad){ const half=(W/2+(pad||0))*z/cam.f; return [cam.x-half, cam.x+half]; }
// 一排柱子(内网):按序号哈希出高度 / 断柱 / 漂浮的上半截;少数柱子身上有一道竖着的数据光带
function iPillarRow(cam,z,gap,hmin,hmax,wd,ramp,rimC,tw,out,strips){
  const [a,b]=rVisX(cam,z,40), i0=Math.floor(a/gap)-1, i1=Math.ceil(b/gap)+1;
  for(let i=i0;i<=i1;i++){ const x=i*gap+(hash2(i,z|0,3)-0.5)*gap*0.35, h=lerp(hmin,hmax,hash2(i,7,z|0)), broken=hash2(i,11,z|0)<0.18;
    const rim={dir:[-1,0,0],th:0.45,c:rimC};
    if(!broken){ out.push({mesh:MESH.box,x,y:h/2,z,sx:wd,sy:h/2,sz:wd,ramp,rim,light:R_LIGHT}); out.push({mesh:MESH.box,x,y:h+0.09,z,sx:wd*1.35,sy:0.09,sz:wd*1.35,ramp,rim:{dir:[0,1,0],th:0.5,c:rimC},light:R_LIGHT});
      if(strips && hash2(i,13,z|0)<0.4) strips.push([x+wd*0.2,h*0.15,h*0.85,z-wd-0.01,hash2(i,14,z|0)]); }
    else { const h1=h*0.38; out.push({mesh:MESH.box,x,y:h1/2,z,sx:wd,sy:h1/2,sz:wd,ramp,rim,light:R_LIGHT});
      const fy=h*0.72+Math.sin(tw*0.9+i)*0.08; out.push({mesh:MESH.box,x:x+0.05,y:fy,z,sx:wd,sy:h*0.16,sz:wd,rz:0.12*(hash2(i,3,5)-0.5),ramp,rim,light:R_LIGHT,edge:PH.v[2]}); } }
}
// 一排断楼(坍塌):叠起来的方块 + 窗灯 + 底部火光;少数楼顶冒烟
function cBuildingRow(cam,z,gap,hmin,hmax,wd,ramp,tw,out,lights,smokes){
  const [a,b]=rVisX(cam,z,60), i0=Math.floor(a/gap)-1, i1=Math.ceil(b/gap)+1;
  for(let i=i0;i<=i1;i++){ const x=i*gap+(hash2(i,z|0,9)-0.5)*gap*0.4, h=lerp(hmin,hmax,hash2(i,5,z|0)), w0=wd*(0.7+hash2(i,6,z|0)*0.6);
    let y=0, ww=w0; const tiers=1+Math.floor(hash2(i,8,z|0)*3);
    for(let k=0;k<tiers;k++){ const th=h/tiers*(k===tiers-1?0.8:1); out.push({mesh:MESH.box,x,y:y+th/2,z,sx:ww,sy:th/2,sz:ww*0.8,ramp,light:R_LIGHT,rz:k===tiers-1?(hash2(i,k,4)-0.5)*0.18:0}); y+=th; ww*=0.78; }
    if(lights && hash2(i,12,z|0)<0.45) lights.push([x,(z>15?0.3:0.15),z,hash2(i,13,z|0)]);
    if(smokes && hash2(i,15,z|0)<0.35) smokes.push([x,y,z,hash2(i,16,z|0)]); }
}
function rFloorGrid(cam,tw,col,zs,step){
  for(const gz of zs){ const p=proj(cam,[cam.x,0,gz]); if(p) withAlpha(0.2,()=>R(0,Math.round(p[1]),W,1,col)); }
  const [a,b]=rVisX(cam,zs[zs.length-1],0), i0=Math.floor(a/step), i1=Math.ceil(b/step);
  for(let i=i0;i<=i1;i++){ const x=i*step, p0=proj(cam,[x,0,RZL+0.6]), p1=proj(cam,[x,0,zs[zs.length-1]]); if(p0&&p1) withAlpha(0.15,()=>line(p0[0],p0[1],p1[0],p1[1],col)); }
}
function rEye(cam,tw){   // 系统之眼:很远,几乎不动
  const wx=cam.x+20.6, wy=14.8, wz=46, r=6.2, head=(tw*1.6)%(Math.PI*2);
  ring3D(cam,wx,wy,wz,r,0,0,150,(i,a)=>{ let d=(a-head)%(Math.PI*2); if(d<0) d+=Math.PI*2; if(d<0.9){ const k=1-d/0.9; return k>0.6?PH.y[6]:PH.g[4]; } return (i%8===0)?PH.g[3]:PH.p[1]; },2);
  ring3D(cam,wx,wy,wz,r-0.7,0,0,110,(i)=> i%9<4?PH.n[4]:null,1);
  const c=proj(cam,[wx+Math.cos(head)*r,wy+Math.sin(head)*r,wz]); if(c) glow(c[0],c[1],10,PH.g[4],0.55);
  const ctr=proj(cam,[wx,wy,wz]); if(ctr){ glow(ctr[0],ctr[1],22,PH.g[2],0.22); diamond(Math.round(ctr[0]),Math.round(ctr[1]),2,PH.g[5]); }
}
// 镜头:x 跟着时间走;y 随主角所在的轨道微微上下(±0.16)+ 随节拍轻轻起伏
function rCam(v,tw,upm){
  const camX=Math.max(0,v.now)*upm;
  const k=clamp((v.now-v.laneMoveT)/240,0,1), wyHero=lerp(LANE_WY[v.laneFrom]??1, LANE_WY[v.lane]??1, easeOut(k));
  const tgtY=(wyHero-1)*0.16;
  RS.camY = RS.camY==null ? tgtY : RS.camY+(tgtY-RS.camY)*Math.min(1,(RS.dt||0.016)*5);
  const beat=(v.beatMs||400)/1000, bob=Math.sin(tw/beat*Math.PI*2)*0.012;
  return Object.assign({},RCAM0,{x:camX, y:RCAM0.y+RS.camY+bob});
}
function rLY(cam,ln){ const p=proj(cam,[cam.x,LANE_WY[ln]??1,RZL]); return p?p[1]:112; }
// ---- 内网的远景:巨大的门框(很远、很慢)+ 柱廊 + 光柱 + 全息屏 ----
function iFarGates(cam,tw){
  const z=50, gap=26, [a,b]=rVisX(cam,z,120), i0=Math.floor(a/gap)-1, i1=Math.ceil(b/gap)+1, out=[];
  const ramp=[PH.n[0],PH.n[1],PH.n[1],PH.n[2],PH.n[2],PH.n[3]];
  for(let i=i0;i<=i1;i++){ const x=i*gap+8;
    out.push({mesh:MESH.box,x:x-4.2,y:6.5,z,sx:0.7,sy:6.5,sz:0.7,ramp,light:R_LIGHT,rim:{dir:[-1,0,0],th:0.4,c:PH.n[4]}});
    out.push({mesh:MESH.box,x:x+4.2,y:6.5,z,sx:0.7,sy:6.5,sz:0.7,ramp,light:R_LIGHT,rim:{dir:[-1,0,0],th:0.4,c:PH.n[4]}});
    out.push({mesh:MESH.box,x,y:13.4,z,sx:5.4,sy:0.55,sz:0.8,ramp,light:R_LIGHT,rim:{dir:[0,1,0],th:0.4,c:PH.v[0]}}); }
  withAlpha(0.8,()=>draw3D(out,cam));
  for(let i=i0;i<=i1;i++){ const x=i*gap+8, p=proj(cam,[x,12.6,z]); if(!p) continue; const k=0.5+0.5*Math.sin(tw*1.3+i);
    diamond(Math.round(p[0]),Math.round(p[1]),1,k>0.5?PH.v[4]:PH.v[2]); glow(p[0],p[1],8,PH.v[2],0.25+0.15*k); }
}
function iShafts(cam,tw){   // 从上面斜着照下来的光柱(跟着中排柱廊视差)
  const z=21, gap=10.4, [a,b]=rVisX(cam,z,60), i0=Math.floor(a/gap)-1, i1=Math.ceil(b/gap)+1, base=proj(cam,[cam.x,0,z]);
  lighter(()=>{ for(let i=i0;i<=i1;i++){ if(hash2(i,2,9)<0.35) continue; const p=proj(cam,[i*gap+2.6,0,z]); if(!p) continue;
    const x=p[0], w0=7+hash2(i,3,9)*6, k=0.06+0.03*Math.sin(tw*0.7+i*1.9);
    poly([[x-w0*0.4-26,0],[x+w0*0.4-26,0],[x+w0,base[1]],[x-w0,base[1]]],rgba(PH.v[2],k)); } });
}
function iHolo(cam,tw){     // 柱子之间漂着的全息屏(数据面板)
  const z=15, gap=7.3, [a,b]=rVisX(cam,z,40), i0=Math.floor(a/gap)-1, i1=Math.ceil(b/gap)+1;
  for(let i=i0;i<=i1;i++){ if(hash2(i,4,11)<0.55) continue;
    const x=i*gap+hash2(i,5,11)*3, y=2.0+hash2(i,6,11)*1.6+Math.sin(tw*0.8+i)*0.05, w0=0.55+hash2(i,7,11)*0.5, h0=0.38+hash2(i,8,11)*0.3;
    const p0=proj(cam,[x-w0,y+h0,z]), p1=proj(cam,[x+w0,y-h0,z]); if(!p0||!p1) continue;
    const X0=Math.round(p0[0]), Y0=Math.round(p0[1]), Ww=Math.round(p1[0]-p0[0]), Hh=Math.round(p1[1]-p0[1]);
    withAlpha(0.55,()=>{ R(X0,Y0,Ww,Hh,PH.n[2]); polyLine([[X0,Y0],[X0+Ww,Y0],[X0+Ww,Y0+Hh],[X0,Y0+Hh]],PH.v[2]); });
    for(let yy=Y0+2; yy<Y0+Hh-1; yy+=2){ const on=hash2(i,yy,Math.floor(tw*3))<0.6; if(on) withAlpha(0.6,()=>R(X0+2,yy,Math.round((Ww-4)*(0.3+0.7*hash2(i,yy,7))),1,PH.v[3])); }
    glow(X0+Ww/2,Y0+Hh/2,Ww*0.7,PH.v[1],0.18); }
}
function cSmoke(cam,tw,smokes){   // 楼顶冒出的烟(慢慢升、往后飘)
  for(const [x,top,z,h] of smokes){ for(let k=0;k<6;k++){ const ph=((tw*0.35+h*3+k/6)%1), yy=top+ph*3.2, xx=x-ph*1.6+Math.sin(tw*0.6+k)*0.15;
    const p=proj(cam,[xx,yy,z]); if(!p) continue; const sc=190/z, r=(0.35+ph*1.1)*sc;
    withAlpha(0.42*(1-ph),()=>ell(p[0],p[1],r,r*0.7,k%2?PH.n[1]:PH.n[2])); } }
}
// ---- 三层平台 ----
function rPlatforms(cam,intra,tw){
  const SEG=intra?2.6:3.3, [a,b]=rVisX(cam,RZL,40), i0=Math.floor(a/SEG)-1, i1=Math.ceil(b/SEG)+1;
  // 下轨 = 地面上的一条路面(宽度 = 平台进深)
  { const F=proj(cam,[cam.x,0,R_PZF]), B=proj(cam,[cam.x,0,R_PZB]), yF=Math.round(F[1]), yB=Math.round(B[1]);
    R(0,yB,W,yF-yB+1,intra?PH.n[2]:PH.n[1]);
    const st=intra?0.9:1.1, j0=Math.floor(a/st)-1, j1=Math.ceil(b/st)+1;
    for(let j=j0;j<=j1;j++){ const p0=proj(cam,[j*st,0,R_PZF]), p1=proj(cam,[j*st,0,R_PZB]); line(p0[0],p0[1],p1[0],p1[1],intra?PH.n[4]:PH.n[3]); }
    if(intra){ R(0,yF,W,1,PH.v[2]); R(0,yB,W,1,PH.n[4]);
      for(let j=Math.floor(a/0.9);j<=Math.ceil(b/0.9);j++){ const p=proj(cam,[j*0.9,0,R_PZF]); const hot=((j*3+Math.floor(tw*8))%11)===0; P(p[0],yF+1,hot?PH.v[5]:PH.v[1]); if(hot) glow(p[0],yF+1,4,PH.v[4],0.4); } }
    else { R(0,yF,W,1,PH.g[1]); R(0,yB,W,1,PH.n[3]);
      const zc=(R_PZF+R_PZB)/2; for(let j=Math.floor(a/1.6)-1;j<=Math.ceil(b/1.6)+1;j++){ const p0=proj(cam,[j*1.6,0,zc]), p1=proj(cam,[j*1.6+0.7,0,zc]); R(p0[0],p0[1],p1[0]-p0[0],1,PH.g[3]); }
      for(let j=Math.floor(a/2.3)-1;j<=Math.ceil(b/2.3)+1;j++){ if(hash2(j,1,21)<0.5) continue; let p=proj(cam,[j*2.3+hash2(j,2,21)*1.4,0,R_PZF+0.15+hash2(j,3,21)*0.5]); const hot=Math.floor(tw*1.5+j*1.3)%5===0;
        for(let s2=0;s2<3;s2++){ const q=proj(cam,[j*2.3+hash2(j,2,21)*1.4+0.22*(s2+1),0,R_PZF+0.15+hash2(j,3+s2,21)*0.5]); line(p[0],p[1],q[0],q[1],hot?PH.g[3]:PH.g[0]); p=q; } if(hot) glow(p[0],p[1],5,PH.g[3],0.45); } } }
  // 中轨 / 上轨 = 悬着的平台(内网:光桥;坍塌:钢梁),分段,接缝和灯点跟着世界一起往后流
  const out=[], th=intra?0.06:0.09;
  for(const ln of ['high','mid']){ const wy=LANE_WY[ln];
    for(let i=i0;i<=i1;i++){ const x0=i*SEG+0.04, x1=(i+1)*SEG-0.04;
      if(intra) out.push({mesh:MESH.box,x:(x0+x1)/2,y:wy-th,z:(R_PZF+R_PZB)/2,sx:(x1-x0)/2,sy:th,sz:(R_PZB-R_PZF)/2,ramp:[PH.n[0],PH.n[1],PH.n[1],PH.n[2],PH.n[2],PH.n[3]],light:R_LIGHT,amb:0.4,rim:{dir:[0,1,0],th:0.6,c:PH.n[4]}});
      else { const bent=hash2(i,wy,31)<0.22?(hash2(i,wy,32)-0.5)*0.05:0;
        out.push({mesh:MESH.box,x:(x0+x1)/2,y:wy-th,z:(R_PZF+R_PZB)/2,sx:(x1-x0)/2,sy:th,sz:(R_PZB-R_PZF)/2*0.8,rz:bent,ramp:[PH.n[0],PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.g[0]],light:R_LIGHT,amb:0.32,rim:{dir:[0,1,0],th:0.6,c:PH.g[1]},edge:PH.n[3]}); } } }
  draw3D(out,cam);
  for(const ln of ['high','mid']){ const wy=LANE_WY[ln];
    const F=proj(cam,[cam.x,wy-th,R_PZF]), yE=Math.round(F[1]), yBot=Math.round(proj(cam,[cam.x,wy-2*th,R_PZF])[1]);
    if(intra){
      const yT=Math.round(proj(cam,[cam.x,wy,R_PZF])[1]);
      R(0,yT,W,1,PH.v[2]); R(0,yBot,W,1,PH.n[3]);                                              // 光桥:暗色板 + 一道细亮边
      lighter(()=>gradV(0,yBot+1,W,5,[[0,rgba(PH.v[1],0.14)],[1,rgba(PH.v[1],0)]]));
      for(let j=Math.floor(a/0.8);j<=Math.ceil(b/0.8);j++){ const p=proj(cam,[j*0.8,wy-th,R_PZF]); const hot=((j*5+Math.floor(tw*8))%11)===0; P(p[0],yE,hot?PH.v[5]:PH.v[1]); if(hot) glow(p[0],yE,4,PH.v[4],0.45); }
      for(let i=i0;i<=i1;i++){ const p=proj(cam,[i*SEG,wy,R_PZF]); R(Math.round(p[0])-1,yT-1,2,yBot-yT+2,PH.n[0]); P(Math.round(p[0]),yT,PH.v[4]); }
    } else {
      for(let j=Math.floor(a/0.35);j<=Math.ceil(b/0.35);j++){ const p=proj(cam,[j*0.35,wy-th,R_PZF]); P(p[0],yE,PH.n[5]); }
      for(let i=i0;i<=i1;i++){ const p=proj(cam,[i*SEG,wy-th,R_PZF]); R(p[0]-2,yE-2,4,4,PH.n[3]); P(p[0]-1,yE-1,PH.g[1]);   // 接缝处的连接板
        if(hash2(i,wy,41)<0.4){ const hot=Math.floor(tw*2+i)%3===0; glow(p[0]+18,yBot+2,7,PH.g[2],hot?0.5:0.3); } }
      if(ln==='high') for(let i=i0;i<=i1;i++){ if(hash2(i,9,43)<0.45) continue; const xa=i*SEG+0.6+hash2(i,10,43), sag=0.35+hash2(i,11,43)*0.5;   // 上层钢梁垂下来的线缆
        let prev=null; for(let s2=0;s2<=8;s2++){ const u=s2/8, q=proj(cam,[xa+u*0.9,wy-2*th-Math.sin(u*Math.PI)*sag,R_PZF+0.1]); if(prev) line(prev[0],prev[1],q[0],q[1],PH.n[0]); prev=q; } }
    } }
}
// ---- 障碍 ----
function rWarn(x,y,tw,hot){   // 红色「!」= 危险(撞上掉血)
  const k=0.5+0.5*Math.sin(tw*(hot?14:5)), c=hot&&k>0.5?PH.m[5]:PH.m[4], X=Math.round(x), Y=Math.round(y);
  glow(X,Y,hot?10:7,PH.m[3],0.35+0.25*k);
  poly([[X,Y-5],[X+5,Y+3],[X-5,Y+3]],PH.n[0]); polyLine([[X,Y-5],[X+5,Y+3],[X-5,Y+3]],c);
  R(X,Y-2,1,3,c); P(X,Y+2,c);
}
function rObs3D(o,v,cam,tw,heroWX,upm){
  const x=heroWX+(o.tHit-v.now)*upm, intra=v.theme==='intranet';
  const sx=proj(cam,[x,0,RZL]); if(!sx || sx[0]<-40 || sx[0]>W+40) return;
  const near=o.tHit-v.now, inLane=o.lane===v.lane;
  if(o.type==='debris'){
    const ly=rLY(cam,o.lane);
    if(intra){   // 巡检哨兵:暗色六棱碑 + 红色护目带 + 往下扫的红色光锥 —— 是敌人,不是奖励
      const bob=Math.sin(tw*3+o.tHit*0.002)*0.04, wy=LANE_WY[o.lane]+0.5+bob, p=proj(cam,[x,wy,RZL]);
      lighter(()=>poly([[p[0]-2,p[1]+5],[p[0]-13,ly],[p[0]+13,ly]],rgba(PH.m[3],0.24+0.08*Math.sin(tw*9))));
      R(p[0]-13,ly-1,27,1,PH.m[4]); glow(p[0],ly,10,PH.m[3],0.35);
      glow(p[0],p[1],14,PH.m[3],0.4);
      draw3D([{mesh:ENEMY_MESH,x,y:wy,z:RZL,s:0.24,ry:tw*1.7+o.tHit*0.001,ramp:[PH.n[0],PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.v[0]],light:R_LIGHT,amb:0.3,skip:fi=>E_SKIP.has(fi),emitTag:{band:Math.floor(tw*8)%2?PH.m[5]:PH.m[4]},tagBias:{band:-0.4},edge:PH.m[2]}],cam);
      for(let k=0;k<4;k++){ const an=tw*2.4+k*Math.PI/2, qx=p[0]+Math.cos(an)*11, qy=p[1]+Math.sin(an)*4; poly([[qx,qy-2],[qx+2,qy],[qx,qy+2],[qx-2,qy]],PH.m[3]); }
      rWarn(p[0],p[1]-19,tw,inLane && near<1600);
    } else {     // 坍塌:从上面砸下来的烧红的混凝土块
      const fall=Math.max(0,(sx[0]-210)/60), wy=LANE_WY[o.lane]+0.32+fall*1.6, p=proj(cam,[x,wy,RZL]);
      if(fall>0) for(let k=-6;k<=6;k+=3) P(sx[0]+k,ly-1,PH.m[3]);
      draw3D([{mesh:MESH.box,x,y:wy,z:RZL,s:0.3,rx:tw*1.3+o.tHit*0.001,ry:tw*0.9,ramp:C_RAMP3[2],light:R_LIGHT,amb:0.3,edge:PH.m[2]}],cam);
      lighter(()=>{ glow(p[0],p[1],12,PH.m[3],0.45); for(let k=0;k<3;k++){ const an=tw*3+k*2.1; line(p[0],p[1],p[0]+Math.cos(an)*5,p[1]+Math.sin(an)*5,PH.g[4]); } });
      if(fall<0.05) glow(p[0],ly-2,12,PH.m[2],0.3);
      rWarn(p[0],p[1]-17,tw,inLane && near<1600);
    }
    return; }
  if(o.type==='gap'){
    const objs=[];
    for(const ln of ['high','mid','low']){ if(ln===o.lane) continue; const wy=LANE_WY[ln];
      if(intra) objs.push({mesh:MESH.box,x,y:wy+0.47,z:RZL,sx:0.08,sy:0.46,sz:0.32,ramp:[PH.v[0],PH.v[1],PH.v[1],PH.v[2],PH.v[2],PH.v[3]],light:R_LIGHT,amb:0.45,edge:PH.v[4],alpha:0.82});
      else objs.push({mesh:MESH.box,x:x+(hash2(o.tHit|0,ln.length,3)-0.5)*0.1,y:wy+0.46,z:RZL,sx:0.16,sy:0.46,sz:0.3,rz:(hash2(o.tHit|0,ln.length,5)-0.5)*0.22,ramp:C_RAMP3[1],light:R_LIGHT,amb:0.3,edge:PH.m[1]}); }
    draw3D(objs,cam);
    for(const ln of ['high','mid','low']){ if(ln===o.lane) continue; const ly=rLY(cam,ln), X=Math.round(sx[0]);
      if(intra){ for(let gy=ly-34; gy<ly; gy+=3) withAlpha(0.7,()=>R(X-3,gy,7,1,(Math.floor(tw*10+gy)%7===0)?PH.v[5]:PH.v[3])); lighter(()=>R(X-7,ly-36,15,36,rgba(PH.v[2],0.14))); R(X-5,ly-36,11,1,PH.v[5]); }
      else { lighter(()=>{ for(let k=0;k<3;k++){ const yy=ly-8-k*9; line(X-3,yy,X+2,yy-4,PH.m[3]); } glow(X,ly-16,9,PH.m[2],0.3); }); } }
    const ly=rLY(cam,o.lane), X=Math.round(sx[0]), gc=PH.t[3], gl=PH.t[4];   // 缺口 = 青色框 + 往里指的箭头:从这儿过
    R(X-10,ly-35,2,35,gc); R(X+9,ly-35,2,35,gc); R(X-11,ly-37,23,2,gl); lighter(()=>R(X-8,ly-34,17,34,rgba(gc,0.16)));
    for(let k=0;k<3;k++){ const ph=((tw*2.2+k/3)%1), cx2=X-6+ph*12, cy=ly-17; withAlpha(1-ph,()=>{ line(cx2-2,cy-3,cx2+1,cy,gl); line(cx2+1,cy,cx2-2,cy+3,gl); }); }
    return; }
  // solid:整面封锁门 / 塌下来的整块楼板 —— 平拳交叉砸开
  const X=Math.round(sx[0]), top=proj(cam,[x,2.95,RZL]), bot=proj(cam,[x,0,RZL]);
  if(intra){ draw3D([{mesh:MESH.box,x,y:1.475,z:RZL,sx:0.16,sy:1.475,sz:0.4,ramp:[PH.m[1],PH.m[1],PH.m[2],PH.m[2],PH.m[3],PH.m[3]],light:R_LIGHT,amb:0.45,edge:PH.m[4]}],cam);
    T.save(); T.beginPath(); T.rect(X-5,Math.round(top[1]),11,Math.round(bot[1]-top[1])); T.clip();
    for(let yy=Math.round(top[1])-12; yy<bot[1]; yy+=9){ poly([[X-6,yy],[X-6,yy+4],[X+6,yy+12],[X+6,yy+8]],PH.n[0]); }   // 红黑警示斜纹(红 = 危险)
    T.restore();
    lighter(()=>R(X-10,top[1],20,bot[1]-top[1],rgba(PH.m[2],0.1+0.06*Math.sin(tw*7)))); }
  else { draw3D([{mesh:MESH.box,x,y:1.45,z:RZL,sx:0.22,sy:1.45,sz:0.3,rz:0.03,ramp:[PH.n[0],PH.n[0],PH.n[1],PH.n[1],PH.n[2],PH.n[3]],light:R_LIGHT,amb:0.3,edge:PH.n[3]}],cam);
    lighter(()=>{ for(let yy=Math.round(top[1])+4; yy<bot[1]-4; yy+=7){ const o2=Math.round(Math.sin(yy*0.7)*3); line(X+o2-2,yy,X+o2+2,yy+4,Math.floor(tw*6+yy)%5===0?PH.m[4]:PH.m[2]); } R(X-11,top[1],22,bot[1]-top[1],rgba(PH.m[2],0.08+0.06*Math.sin(tw*7))); }); }
  if(near<1400 && near>-160){ const k=0.5+0.5*Math.sin(tw*9); drawDualToken(X,Math.round(top[1])-10,'x',0.9,k>0.5); }
}
// ---- 主角:冲刺姿态 + 两条飘带 + 残影 ----
const R_GHOST = { lit:PH.v[3], dark:PH.v[1], rim:PH.v[4], core:PH.v[4], eye:PH.v[4], slit:PH.v[4], void:PH.n[0], hl:PH.v[3], hr:PH.v[3], thread:PH.v[1], marks:[] };
const R_RIB = [[PH.y[6],PH.g[6],PH.g[5],PH.g[4],PH.p[3],PH.p[2],PH.v[2],PH.v[1]], [PH.v[5],PH.v[4],PH.v[3],PH.v[2],PH.v[1],PH.n[4]]];
function heroStreamers(J,s,tw,pal){   // 两条光带从头后飘出去:颜色按色带一格一格暗下去(像素画的渐隐),随时间波动
  const list=[[J.hc[0]-J.hr*0.95, J.hc[1]-J.hr*0.3, R_RIB[0], 0, 2.2], [J.c[0]-J.bw*0.55, J.c[1]-J.bh*0.55, R_RIB[1], 2.1, 1.8]];
  list.forEach(([ax,ay,ramp,ph,step])=>{ let prev=[ax,ay]; const n=ramp.length*2;
    for(let k=1;k<=n;k++){ const x=ax-k*step*s*0.62, y=ay+k*0.22*s+Math.sin(tw*8.5-k*0.55+ph)*k*0.22*s;
      const c=ramp[Math.min(ramp.length-1,Math.floor((k-1)/2))]; line(prev[0],prev[1],x,y,c); if(k<=3) line(prev[0],prev[1]+1,x,y+1,c); prev=[x,y]; } });
}
function runner3D(v,tw,dt){
  const th=v.theme, intra=th==='intranet', key=intra?'intranet':'ruins';
  const pxms=(W-HERO_X+16)/Math.max(300,v.approach), upm=pxms*RZL/RCAM0.f, sc=Math.max(0,v.now)*pxms; RS.pxms=pxms; RS.now=v.now;
  const cam=rCam(v,tw,upm), heroWX=cam.x+(HERO_X-RCAM0.cx)*RZL/RCAM0.f;
  RS.ly={ high:rLY(cam,'high'), mid:rLY(cam,'mid'), low:rLY(cam,'low') };
  Q.greyX=-1; Q.bloom=0.62; Q.bloomT=182; Q.spread=24;
  // 天空 = 本章的天空(和过场 / 对战同一张)
  R(0,0,W,H,PH.n[0]); T.drawImage(skyCanvas(key),0,0);
  if(intra) rEye(cam,tw); else skyLive('ruins',tw);
  // 地面
  if(intra) gradV(0,HZ,W,H-HZ,[[0,PH.n[3]],[0.25,PH.n[1]],[1,PH.n[0]]]); else gradV(0,HZ,W,H-HZ,[[0,PH.n[2]],[0.3,PH.n[1]],[1,PH.n[0]]]);
  // 景物(远 → 近),内网的柱子在镜面地上有倒影
  const rows=[], lights=[], strips=[], smokes=[];
  if(intra){ iFarGates(cam,tw);
    iPillarRow(cam,34,6.5,5.2,7.6,0.42,I_RAMP[1],PH.v[0],tw,rows,strips); iPillarRow(cam,21,5.2,3.8,5.8,0.32,I_RAMP[0],PH.v[1],tw,rows,strips); iPillarRow(cam,13,8.5,3.0,4.6,0.26,I_RAMP[0],PH.v[1],tw,rows,strips);
    const r=mulberry(Math.floor(cam.x/6)); for(let i=0;i<6;i++){ const fx=Math.floor(cam.x/6)*6+i*1.9+r()*1.2, fz=8+r()*12; rows.push({mesh:i%3?MESH.box:MESH.oct,x:fx,y:1.4+r()*4,z:fz,s:0.06+r()*0.1,ry:tw*(0.4+r())+i,rx:tw*0.3,ramp:[PH.n[3],PH.n[4],PH.n[5],PH.v[0],PH.v[2],PH.v[4]],light:R_LIGHT,emit:r()<0.3?PH.v[4]:null}); }   // 漂浮碎块不用金色(金色像奖励)
    if(!Q.lowFx) withAlpha(0.3,()=>draw3D(rows.filter(o=>o.z<30),Object.assign({},cam,{mirror:0})));   // 倒影只做近处两排(远排在地平线附近看不出来,省一半)
    withAlpha(0.3,()=>R(0,HZ,W,H-HZ,PH.n[1]));
    rFloorGrid(cam,tw,PH.n[4],[6.2,8,11,16,24],1.6);
    { const z=7.6, [a,b]=rVisX(cam,z,10); for(let i=Math.floor(a/0.8);i<=Math.ceil(b/0.8);i++){ const p=proj(cam,[i*0.8,0,z]); if(!p) continue; const on=((i-tw*6)%8+8)%8<1; R(p[0]-1,p[1],2,1,on?PH.v[5]:PH.v[1]); if(on) glow(p[0],p[1],5,PH.v[4],0.35); } }
    if(!Q.lowFx) iShafts(cam,tw);
    draw3D(rows,cam);
    for(const [x,y0,y1,z,hh] of strips){ const p0=proj(cam,[x,y0,z]), p1=proj(cam,[x,y1,z]); if(!p0||!p1) continue; const on=Math.floor(tw*2+hh*9)%4!==0;
      R(p0[0],p1[1],1,p0[1]-p1[1],on?PH.v[3]:PH.v[1]); if(on){ const yy=p1[1]+((tw*40+hh*99)%Math.max(1,p0[1]-p1[1])); P(p0[0],yy,PH.v[5]); glow(p0[0],yy,4,PH.v[4],0.4); } }
    if(!Q.lowFx) iHolo(cam,tw);
    lighter(()=>gradV(0,HZ-26,W,40,[[0,rgba(PH.v[0],0)],[0.6,rgba(PH.p[1],0.2)],[1,rgba(PH.v[0],0)]]));
  } else {
    cBuildingRow(cam,34,7,5,9,1.1,C_RAMP3[0],tw,rows,lights,smokes); cBuildingRow(cam,20,5,2.6,5.4,0.8,C_RAMP3[1],tw,rows,lights,smokes); cBuildingRow(cam,11,4.2,1.2,2.6,0.55,C_RAMP3[2],tw,rows,null,null);
    rFloorGrid(cam,tw,PH.n[3],[6.2,8,11,16,24],2.2);
    { const [a,b]=rVisX(cam,9,20); for(let i=Math.floor(a/2.1);i<=Math.ceil(b/2.1);i++){ const zz=6.2+hash2(i,2,7)*7, x0=i*2.1+hash2(i,3,7)*1.5; let p=proj(cam,[x0,0,zz]); if(!p) continue; const hot=Math.floor(tw*1.5+i*1.7)%7===0;
      for(let s2=0;s2<4;s2++){ const q=proj(cam,[x0+0.25*(s2+1),0,zz+(hash2(i,s2,9)-0.5)*0.6]); if(!q) break; line(p[0],p[1],q[0],q[1],hot?PH.g[3]:PH.g[0]); p=q; } if(hot) glow(p[0],p[1],6,PH.g[3],0.4); } }
    cSmoke(cam,tw,smokes.filter(s2=>s2[2]>25));
    draw3D(rows,cam);
    cSmoke(cam,tw,smokes.filter(s2=>s2[2]<=25));
    for(const [lx,ly,lz,k] of lights){ const p=proj(cam,[lx,ly,lz]); if(!p) continue; glow(p[0],p[1],(lz>15?14:22)*(0.8+0.3*Math.sin(tw*3+k*9)),PH.g[3],0.35); }
    for(let i=0;i<10;i++){ const x=((i*53-tw*(18+i*3))%380+380)%380-30, y=((tw*(24+i*5))+i*31)%(H-20); P(x,y,i%3?PH.g[3]:PH.g[5]); }   // 远处往下落的火星
    lighter(()=>{ glow(120,HZ+4,90,PH.g[2],0.18); });
  }
  // 三层平台(和障碍、主角在同一个平面上,一起往后流)
  rPlatforms(cam,intra,tw);
  // 出口:一道门框慢慢靠近,门里是外面的黄昏;最后几秒先从右边透进光
  if(v.endMs){ const left=v.endMs-v.now, kk=clamp(1-left/7000,0,1);
    if(kk>0) lighter(()=>{ glow(W+10,110,40+kk*90,intra?PH.p[3]:PH.g[4],0.12+kk*0.3); glow(W+4,120,20+kk*40,PH.g[5],0.1+kk*0.25); });
    const gx=heroWX+left*upm, a=proj(cam,[gx-0.34,2.95,RZL]), b=proj(cam,[gx+0.34,0,RZL]);
    if(a && b && a[0]<W+40){ const x0=a[0], x1=b[0], y0=a[1], y1=b[1];
      if(intra) gradV(x0,y0,x1-x0,y1-y0,[[0,PH.n[3]],[0.35,PH.p[1]],[0.62,PH.p[3]],[0.82,PH.p[4]],[1,PH.g[5]]]); else lighter(()=>R(x0,y0,x1-x0,y1-y0,rgba(PH.g[5],0.45)));
      glow((x0+x1)/2,y1-20,44,intra?PH.p[4]:PH.g[5],0.55);
      draw3D([{mesh:MESH.box,x:gx-0.44,y:1.5,z:RZL,sx:0.08,sy:1.52,sz:0.16,ramp:I_RAMP[2],light:R_LIGHT,edge:PH.v[3]},{mesh:MESH.box,x:gx+0.44,y:1.5,z:RZL,sx:0.08,sy:1.52,sz:0.16,ramp:I_RAMP[2],light:R_LIGHT,edge:PH.v[3]},{mesh:MESH.box,x:gx,y:3.06,z:RZL,sx:0.54,sy:0.08,sz:0.18,ramp:I_RAMP[2],light:R_LIGHT,edge:PH.v[4]}],cam); } }
  // 障碍
  for(const o of v.obs||[]){ if(o.smashed || (o.resolved && o.type!=='debris')) continue;
    const x=HERO_X+(o.tHit-v.now)*pxms; if(x<-40||x>W+40) continue; if(o.resolved && x<HERO_X-18) continue; rObs3D(o,v,cam,tw,heroWX,upm); }
  // 主角:冲刺(前倾、上下浮动、手往后甩)+ 换轨时一个小跳
  const k=clamp((v.now-v.laneMoveT)/180,0,1), yG=lerp(RS.ly[v.laneFrom]??RS.ly.mid,RS.ly[v.lane]??RS.ly.mid,easeOut(k));
  const blink=v.invuln && Math.floor(tw*20)%2===0;
  if(!blink && !v.failed){
    const beat=(v.beatMs||400)/1000; let pz=dashPose(tw/beat*Math.PI);
    const moving=v.now-v.laneMoveT<260; if(moving){ const u=clamp((v.now-v.laneMoveT)/260,0,1); pz=lerpPose(POSE.jump,pz,u); pz.hv+=Math.sin(u*Math.PI)*3.5; }
    let fist=null; if(tw-RS.punch.t<0.18){ pz=punchPose('s'); fist=RS.punch.hand; }
    const F={x:HERO_X,y:Math.round(yG),pose:pz,face:1,s:1.7,pal:heroPal(v.marks),t:tw,fist};
    lighter(()=>{ ell(F.x,F.y,10,1.6,rgba(intra?PH.v[3]:PH.g[3],0.55)); glow(F.x,F.y,12,intra?PH.v[3]:PH.g[3],0.35);    // 脚下的落点光:看得出站在哪一层
      const J0=figJoints(F); gradH(J0.c[0]-34,J0.c[1]-3,30,6,[[0,rgba(PH.v[2],0)],[1,rgba(PH.v[3],0.22)]]); });     // 身后一道速度光
    heroStreamers(figJoints(F),F.s,tw,F.pal);
    drawFigure(F);
  }
  // 前景:离镜头很近的东西飞快掠过(内网:垂下来的数据线缆;坍塌:碎块)+ 速度线 + 身后的清理前沿
  { const zf=2.6, [a,b]=rVisX(cam,zf,30), gap=5.5;
    for(let i=Math.floor(a/gap);i<=Math.ceil(b/gap);i++){ if(hash2(i,4,4)<0.55) continue; const x=i*gap+hash2(i,5,4)*2;
      if(intra){ const len=0.9+hash2(i,6,4)*1.4, p0=proj(cam,[x,4.2,zf]), p1=proj(cam,[x,4.2-len,zf]); if(!p0||!p1) continue;
        R(p0[0],0,2,p1[1],PH.n[0]); R(p0[0]+2,0,1,p1[1],PH.n[1]); const on=Math.floor(tw*3+i)%3!==0; R(p0[0]-1,p1[1],4,3,on?PH.v[3]:PH.n[2]); if(on) glow(p0[0]+1,p1[1]+1,6,PH.v[3],0.5); }
      else { const h=0.3+hash2(i,6,4)*0.4; draw3D([{mesh:MESH.box,x,y:h*0.5-0.3,z:zf,sx:0.18+hash2(i,7,4)*0.2,sy:h*0.5,sz:0.18,ramp:[PH.n[0],PH.n[0],PH.n[1],PH.n[1],PH.n[2],PH.n[2]],light:R_LIGHT,amb:0.2}],cam); } } }
  for(let i=0;i<12;i++){ const yy=Math.round(24+hash2(i,5,5)*146), len=10+hash2(i,6,5)*24, sp=230+hash2(i,7,5)*220, x=W+len-((tw*sp+hash2(i,8,5)*W*3)%(W+len*3));
    withAlpha(0.16,()=>R(x,yy,len,1,intra?PH.v[3]:PH.g[2])); }
  if(intra) fgIntranet(tw,dt,sc);
  else {
    for(const f of RS.fx){ f.y-=(8+f.k*14)*dt; f.x-=(20+f.k*30)*dt; if(f.x<-4){ f.x=W+4; f.y=Math.random()*H; } if(f.y<-4) f.y=H+4; const c=f.k>0.6?PH.g[4]:PH.g[3]; if(f.k>0.85) glow(f.x,f.y,3,c,0.4); P(f.x,f.y,c); }
    const front=18+Math.sin(tw*2.3)*5+Math.sin(tw*7.1)*2;
    for(let cy=0; cy<H; cy+=4){ for(let cx=0; cx<front+12; cx+=4){ const hv=hash2(cx,cy,Math.floor(tw*10)); const edge=(front-cx)/12; if(hv<edge) R(cx,cy,4,4,PH.n[0]); else if(hv<edge+0.08) R(cx,cy,4,4,hv<edge+0.03?PH.y[6]:PH.v[3]); } }
    if(Math.random()<0.5) RS.parts.push({x:front+Math.random()*10,y:Math.random()*H,vx:-40-Math.random()*40,vy:(Math.random()-0.5)*10,life:0.5,age:0,c:PH.n[0],s:2,g:0});
  }
  drawParts(RS.parts);
  if(v.failed) withAlpha(0.45,()=>R(0,0,W,H,PH.n[0]));
}

export function runner(v){
  tgt(WX);
  const tw=v.tw, dt=Math.max(0,Math.min(0.05,tw-(RS.lastTw||tw))); RS.lastTw=tw; RS.dt=dt;
  if(v.seq!==RS.seq || v.theme!==RS.theme) rReset(v.seq,v.theme);
  updParts(RS.parts,dt);
  if(v.theme==='memory') runnerFlat(v,tw,dt); else runner3D(v,tw,dt);
}
// 平面版(只剩 memory「穿过记忆」主题在用;目前没有关卡用它)
function runnerFlat(v,tw,dt){
  const th=v.theme, mem=th==='memory';
  const pxms=(W-HERO_X+16)/Math.max(300,v.approach), sc=Math.max(0,v.now)*pxms; RS.pxms=pxms; RS.now=v.now;
  const intra=th==='intranet';
  Q.bloom=mem?0.18:0.62; Q.bloomT=mem?248:180; Q.spread=mem?20:24;
  Q.greyX = mem && !v.failed ? 16+Math.sin(tw*1.3)*5+clamp(v.progress,0,1)*18 : -1;
  if(mem) bgMemory(tw,sc,v); else if(intra) bgIntranet(tw,sc,v); else bgCollapse(tw,sc);
  drawLanes(th,sc);
  // 障碍
  for(const o of v.obs||[]){ if(o.smashed || (o.resolved && o.type!=='debris' && o.type!=='mote')) continue; if(o.type==='mote' && o.got) continue;
    const x=HERO_X+(o.tHit-v.now)*pxms; if(x<-30||x>W+30) continue; if(o.resolved && x<HERO_X-18) continue; drawObs(o,x,v,tw); }
  // 出口的光(内网主题的出口门在背景里画)
  if(v.endMs && !intra){ const x=HERO_X+(v.endMs-v.now)*pxms; if(x<W+30){ lighter(()=>{ R(x-10,20,24,160,rgba(mem?PH.g[6]:PH.y[6],0.3)); R(x-3,20,8,160,rgba(PH.y[6],0.6)); }); } }
  // 主角
  const k=clamp((v.now-v.laneMoveT)/140,0,1), y=lerp(LANE_Y[v.laneFrom]||112,LANE_Y[v.lane]||112,easeOut(k));
  if(k<1) for(let j=1;j<=3;j++){ const yy=lerp(LANE_Y[v.laneFrom]||112,LANE_Y[v.lane]||112,easeOut(Math.max(0,k-j*0.18))); withAlpha(0.3/j,()=>ell(HERO_X-j*5,yy-16,6,14,mem?PH.v[4]:PH.v[2])); }
  const blink=v.invuln && Math.floor(tw*20)%2===0;
  if(!blink && !v.failed){
    const beat=(v.beatMs||400)/1000; let pz=runPose(tw/beat*Math.PI, mem?0.8:1);
    if(v.now-v.laneMoveT<200) pz=POSE.jump;
    let fist=null; if(tw-RS.punch.t<0.18){ pz=punchPose('s'); fist=RS.punch.hand; }
    if(mem) glow(HERO_X,y-14,20,PH.y[6],0.25);
    drawFigure({x:HERO_X,y:Math.round(y),pose:pz,face:1,s:1.25,pal:heroPal(v.marks),t:tw,fist,outline:mem?PH.v[2]:null,trail:v.now-v.laneMoveT<300?3:1});
  }
  // 前景
  if(intra) fgIntranet(tw,dt,sc);
  else if(!mem){
    for(let i=0;i<14;i++){ const x=((i*53-sc*1.6)%360+360)%360-20, yy=((tw*(60+i%4*20)+i*41)%220)-20; R(x,yy,i%3?2:3,i%3?2:3,PH.n[0]); R(x,yy,1,1,PH.n[3]); }
    for(const f of RS.fx){ f.y-=(8+f.k*14)*dt; f.x-=(20+f.k*30)*dt; if(f.x<-4){ f.x=W+4; f.y=Math.random()*H; } if(f.y<-4) f.y=H+4; const c=f.k>0.6?PH.g[4]:PH.g[3]; if(f.k>0.85) glow(f.x,f.y,3,c,0.4); P(f.x,f.y,c); }
    const front=18+Math.sin(tw*2.3)*5+Math.sin(tw*7.1)*2;
    for(let cy=0; cy<H; cy+=4){ for(let cx=0; cx<front+12; cx+=4){ const hv=hash2(cx,cy,Math.floor(tw*10)); const edge=(front-cx)/12; if(hv<edge) R(cx,cy,4,4,PH.n[0]); else if(hv<edge+0.08) R(cx,cy,4,4,hv<edge+0.03?PH.y[6]:PH.v[3]); } }
    if(Math.random()<0.5) RS.parts.push({x:front+Math.random()*10,y:Math.random()*H,vx:-40-Math.random()*40,vy:(Math.random()-0.5)*10,life:0.5,age:0,c:PH.n[0],s:2,g:0});
  } else {
    withAlpha(0.95,()=>drawTile(tile('mNear'),sc*0.9,4));
    for(const f of RS.fx){ f.y+=Math.sin(tw+f.k*9)*dt*4; f.x-=(10+f.k*24)*dt; if(f.x<-4){ f.x=W+4; f.y=Math.random()*H; } P(f.x,f.y,f.k>0.7?PH.y[6]:PH.p[5]); }
    if(Q.greyX>0) for(let j=0;j<2;j++) if(Math.random()<0.6) RS.parts.push({x:Q.greyX+Math.random()*6,y:Math.random()*H,vx:-20-Math.random()*20,vy:(Math.random()-0.5)*8,life:0.8,age:0,c:PH.y[3],s:1,g:0});
  }
  drawParts(RS.parts);
  if(v.failed) withAlpha(0.45,()=>R(0,0,W,H,PH.n[0]));
}
function runnerEvent(type,d){
  const tw=performance.now()/1000, y=(RS.ly&&RS.ly[d.lane||'mid'])||LANE_Y[d.lane||'mid']||112;
  if(type==='escMove'){ burst(RS.parts,HERO_X,y-14,RS.theme==='memory'?PH.v[4]:PH.v[3],6,40); }
  else if(type==='escHit'){ RS.hurtT=tw; FX.glitch(200); FX.shake(3,220); burst(RS.parts,HERO_X,y-16,PH.y[6],12,80); }
  else if(type==='escBlock'){ burst(RS.parts,HERO_X,y-16,skillColor('ember'),12,60); }
  else if(type==='escSmash'){ const x=d.tHit!=null&&RS.pxms?HERO_X+(d.tHit-RS.now)*RS.pxms:HERO_X+40; RS.punch={t:tw,hand:'L',dir:'s'}; FX.shake(3,200); burst(RS.parts,x,100,RS.theme==='memory'?PH.g[6]:PH.m[3],30,110); burst(RS.parts,x,100,RS.theme==='intranet'?PH.g[4]:PH.y[6],10,70); }
  else if(type==='escPunch'){ RS.punch={t:tw,hand:d.hand==='right'?'R':'L',dir:'s'}; }
  else if(type==='escMote'){ burst(RS.parts,HERO_X+6,y-16,PH.g[6],8,40); }
  else if(type==='escDone'){ RS.doneT=tw; FX.flash(RS.theme==='intranet'?520:300,RS.theme==='memory'?PH.g[6]:RS.theme==='intranet'?PH.p[4]:PH.y[6]); }
}

/* =====================================================================
   过场舞台 CUTSCENE STAGE —— 每段对话的背景 = 该章节的世界;角色都没有脸:
   主角(灰白兜帽 + 音色印记披风)站左边,碎片(金色缺面八面体)漂在她身旁,
   说话的另一方从右边出现。说话者的兜帽虚空里会出现声波。
   ===================================================================== */
const SS = { id:'', parts:[], capes:{}, seen:{}, lastTw:0, glT:0 };
const OCAM0 = { x:0, y:1.25, z:0, f:150, cx:160, cy:80 };
function figCape(key){ return SS.capes[key] || (SS.capes[key]=makeCape(7)); }
const STAGE_Y=128;
function platform(key){
  const y=STAGE_Y;
  if(key==='intranet') return;
  if(key==='city'||key==='title'){ R(0,y,W,H-y,PH.n[2]); R(0,y,W,1,PH.p[2]); R(0,y+1,W,1,PH.n[4]); for(let x=8;x<W;x+=26){ R(x,y+3,1,H-y,PH.n[1]); } for(let x=0;x<W;x+=4) if(hash2(x,1,1)<0.2) P(x,y+1,PH.p[3]); }
  else if(key==='slum'){ R(0,y,W,H-y,PH.g[0]); for(let yy=y;yy<H;yy+=4){ R(0,yy,W,1,PH.n[1]); } R(0,y,W,1,PH.g[2]); for(let x=14;x<W;x+=40){ R(x,y-12,1,12,PH.g[1]); R(x-1,y-14,3,2,PH.g[4]); glow(x,y-13,6,PH.g[4],0.5); } }
  else if(key==='mind'){ R(0,y,W,H-y,PH.p[4]); R(0,y,W,1,PH.g[6]); R(0,y+1,W,2,PH.p[5]); for(let x=-4;x<W;x+=22){ R(x,y+3,1,H-y,PH.v[4]); } }
  else if(key==='ruins'){ R(0,y,W,H-y,PH.n[1]); R(0,y,W,1,PH.n[4]); for(let i=0;i<7;i++){ const x=20+i*44; line(x,y+2,x+6,y+14,PH.g[2]); line(x+6,y+14,x+2,H,PH.g[1]); } }
  else if(key==='rebelnet'){ R(0,y,W,H-y,PH.n[2]); R(0,y,W,1,PH.g[3]); for(let x=0;x<W;x+=6) R(x,y+2,1,H-y,PH.n[1]); for(let x=0;x<W;x+=32) R(x,y+1,16,1,PH.g[2]); }
  else if(key==='raincam'){ R(0,y,W,H-y,PH.n[1]); R(0,y,W,1,PH.c[1]); for(let i=0;i<12;i++){ const x=hash2(i,5,5)*W, yy=y+4+hash2(i,6,5)*24; R(x,yy,8+hash2(i,7,5)*14,1,PH.c[2]); } }
}
function stagePos(key,role,i){
  if(key==='intranet'){
    // 人物往镜头前站(同一套透视,所以脚还踩在地上):主角从 37 像素高长到 50 像素上下
    const p = role==='hero'?[-1.2,0,4.35] : role==='frag'?[0.05,1.5,4.2] : role==='enemy'?[1.5,1.35,5.7] : [1.3+i*0.75,0,4.6+i*0.6];
    const q=proj(OCAM0,p); return {x:q[0],y:q[1],s:(role==='other'||role==='hero')?1.45*5.4/p[2]:1.45};
  }
  if(role==='hero') return {x:88,y:STAGE_Y,s:2.05};
  if(role==='frag') return {x:128,y:66,s:1};
  if(role==='enemy') return {x:232,y:64,s:1.3};
  return {x:226+i*32,y:STAGE_Y-i*2,s:2.05*(1-i*0.12)};
}
// 角色画法参数里和「尺寸」无关的那部分(drawFigure 用)
function figOf(cf){ return { pal:cf.pal, shape:cf.shape, head:cf.head, hr:cf.hr, bh:cf.bh, bw:cf.bw, hand:cf.hand, acc:cf.acc }; }
// 下线:一条亮线从上往下扫过,线以上的部分被擦掉,线上溅起一排像素(k: 0→1)
function derez(top,bot,x0,x1,k,col,parts,drawFn){
  const yc=Math.round(lerp(top-1,bot+1,k));
  T.save(); T.beginPath(); T.rect(0,yc,W,H-yc); T.clip(); drawFn(); T.restore();
  if(k>0 && k<1){ R(x0,yc,x1-x0,1,col); lighter(()=>R(x0-2,yc-1,x1-x0+4,3,rgba(col,0.35)));
    for(let j=0;j<2;j++) parts.push({x:x0+Math.random()*(x1-x0),y:yc,vx:(Math.random()-0.5)*12,vy:-16-Math.random()*24,life:0.7,age:0,c:col,s:1,g:0}); }
}
const DOWN_MISS=new Set([17,1,21,5,16]);
export function stage(v){
  tgt(WX);
  const tw=v.tw, dt=Math.max(0,Math.min(0.05,tw-(SS.lastTw||tw))); SS.lastTw=tw;
  if(v.sceneId!==SS.id){ SS.id=v.sceneId; SS.parts=[]; SS.seen={}; }
  updParts(SS.parts,dt);
  let key=v.bg||'city'; const shaking=key==='mind_shaking'; if(shaking) key='mind';
  Q.greyX=-1; Q.bloom=key==='mind'?0.25:0.6; Q.bloomT=key==='mind'?240:182; Q.spread=key==='mind'?20:26;
  if(shaking){ Q.greyX=20+Math.sin(tw*1.7)*10+((tw*3)%1)*6; if(Math.random()<0.02) FX.glitch(140); FX.shake(1,120); }
  if(v.sys && Math.random()<0.015) FX.glitch(90);
  const cam=OCAM0;
  backdrop(key,tw,key==='intranet'?cam:BCAM0,{alarm:v.alarm});
  if(key==='raincam') drawRain(tw,true);
  if(key!=='mind') withAlpha(0.3,()=>R(0,0,W,H,PH.n[0]));     // 背景退后一步:人物才是画面的主角
  platform(key);
  const downS=new Set(v.down||[]), remoteS=new Set(v.remote||[]), castS=new Set(v.cast||[]);
  const exitT=who=>{ if(v.exitNow!==who) return -1; const e=tw-(v.lineT||tw)-(v.exitDelay!=null?v.exitDelay:0.5); return e; };
  // 出场角色
  const others=(v.present||[]).filter(w=>w!=='hero'&&w!=='frag'&&w!=='narr');
  const enemies=others.filter(w=>CHARS[w]&&CHARS[w].shape==='obelisk'), people=others.filter(w=>!(CHARS[w]&&CHARS[w].shape==='obelisk'));
  people.sort((a,b)=>(a===v.who?-1:b===v.who?1:0));
  // 远处的人先画
  for(let i=people.length-1;i>=0;i--){ const who=people[i], ch=CHARS[who]||CHARS.stranger;
    if(SS.seen[who]==null) SS.seen[who]=castS.has(who)?tw-10:tw;
    const since=tw-SS.seen[who], pos=stagePos(key,'other',i), talk=v.who===who && v.talking;
    const isDown=downS.has(who), remote=remoteS.has(who);
    // 出场:2D 舞台从右边走进来;内网大厅 / 远程通讯 = 浮现;开场就在的人(cast)不走位
    let x=pos.x, face=-1, walking=false, running=false, alpha=1, app=1, dz=-1, scatter=0;
    if(key==='intranet' || remote) app=clamp(since/0.5,0,1);
    else if(since<0.7){ x=lerp(pos.x+80,pos.x,easeOut(since/0.7)); walking=true; }
    // 离场:walk 转身走开 / flee 跑掉 / logoff 下线(被扫描线擦掉)/ scatter 散开(信号团)
    const e=exitT(who);
    if(e>0){ const how=v.exitHow||(ch.shape==='glitch'?'scatter':'walk');
      if(how==='logoff') dz=clamp(e/1.0,0,1);
      else if(how==='scatter') scatter=e;
      else if(how==='flee'){ x=pos.x+e*140; face=1; running=true; alpha=clamp(1-(e-0.55)/0.45,0,1); }
      else { x=pos.x+e*46; face=1; walking=true; alpha=clamp(1-(e-1.2)/0.8,0,1); } }
    if(alpha<=0 || dz>=1) continue;
    if(remote) alpha*=0.5+0.08*Math.sin(tw*3)+(hash2(Math.floor(tw*9),i,3)<0.05?-0.3:0);
    if(ch.shape==='glitch'){ const cx=x, cy=pos.y-26, sc2=1+scatter*3, ga=app*alpha*clamp(1-scatter/0.8,0,1); if(ga<=0) continue;
      for(let k=0;k<14;k++){ const a=k*0.7+tw*(1+k*0.1), r=(6+(k%3)*6)*sc2; const gx=cx+Math.cos(a)*r+(Math.random()<0.1?3:0), gy=cy+Math.sin(a*1.3)*r*1.2; withAlpha(ga,()=>R(gx-2,gy-2,4,4,[PH.t[3],PH.m[3],PH.c[4],PH.v[4],PH.g[4]][k%5])); }
      if(talk) glow(cx,cy,18,PH.t[3],0.4); continue; }
    const cf=charForm(who), n=cf.multi||1;
    for(let m=0;m<n;m++){ const ox=n>1?(m-(n-1)/2)*18:0, oy=n>1?(m%2)*3:0, s=pos.s*(cf.s||1)*(n>1?0.8:1);
      if(talk && m===0) glow(x+ox,pos.y-2,16,PH.y[6],0.18);
      let pose=running?runPose(tw*14+m,1):walking?walkPose(tw*6+m):isDown?(talk?lerpPose(POSE.kneel,POSE.slump,0.35+0.15*Math.sin(tw*3)):POSE.kneel)
        :talk?lerpPose(POSE.stand,POSE.reach,0.25+0.15*Math.sin(tw*3)):lerpPose(POSE.stand,POSE.slump,0.35+0.35*Math.sin(tw*0.7+m));
      const jx=isDown && hash2(Math.floor(tw*12),m,7)<0.05 ? 1 : 0;
      const F=Object.assign({x:x+ox+jx,y:pos.y+oy,pose,face,s,t:tw+m,talk:talk&&m===0&&!walking,trail:running?2:0,outline:PH.n[0]}, figOf(cf));
      if(m===0 && !cf.ghost) glow(x+ox,pos.y-18*s/1.55,30*s/1.55,PH.v[1],0.22*app*alpha);
      const a2=app*alpha*(cf.ghost?0.7:1);
      if(dz>=0){ const J=figJoints(F); const top=J.hc[1]-J.hr-1, bot=pos.y+1; derez(top,bot,x+ox-J.bw-4*s,x+ox+J.bw+4*s,dz,cf.pal.rim,SS.parts,()=>withAlpha(a2,()=>drawFigure(Object.assign(F,{x:F.x+(Math.random()<0.3?(Math.random()<0.5?-1:1):0)})))); }
      else withAlpha(a2,()=>drawFigure(F)); }
    if(app<1) for(let k=0;k<2;k++) SS.parts.push({x:x+(Math.random()-0.5)*12,y:pos.y-Math.random()*40,vx:0,vy:-20,life:0.4,age:0,c:remote?PH.c[4]:PH.y[5],s:1,g:0});
  }
  // 六棱碑进程:被打败 = 歪斜、下沉、缺面、护目镜闪烁冒火花;离场 = 下线擦除 / 退进大厅深处
  for(const who of enemies){ const ch=CHARS[who], pos=stagePos(key,'enemy',0), talk=v.who===who&&v.talking;
    if(SS.seen[who]==null) SS.seen[who]=castS.has(who)?tw-10:tw;
    const app=clamp((tw-SS.seen[who])/0.6,0,1), isDown=downS.has(who);
    let dz=-1, flee=0, alpha=app;
    const e=exitT(who);
    if(e>0){ if((v.exitHow||'logoff')==='flee'){ flee=e; alpha*=clamp(1-(e-0.5)/0.7,0,1); } else dz=clamp(e/1.1,0,1); }
    if(alpha<=0 || dz>=1) continue;
    const vOn=!isDown || hash2(Math.floor(tw*10),7,3)>0.3;
    const visor=talk&&Math.floor(tw*8)%2?PH.y[6]:(vOn?ch.visor:PH.n[3]);
    const dn=isDown?{rz:0.3,missing:DOWN_MISS,missColor:ch.visor,twoSided:true,inner:PH.n[0]}:{};
    let draw, top, bot, cx;
    if(key==='intranet'){ const p=[1.5+flee*0.5,(isDown?1.05:1.35)+Math.sin(tw*2)*(isDown?0.02:0.06),5.7+flee*7];
      const o=Object.assign({mesh:ENEMY_MESH,x:p[0],y:p[1],z:p[2],s:0.42,ry:Math.sin(tw*0.8)*0.4,ramp:BODY_RAMP,light:O_LIGHT,skip:fi=>E_SKIP.has(fi),emitTag:{band:visor},tagBias:{band:-0.4},edge:PH.n[4]},dn);
      draw=()=>withAlpha(alpha,()=>draw3D([o],cam)); const a=proj(cam,[p[0],p[1]+1.05,p[2]]), b=proj(cam,[p[0],p[1]-0.95,p[2]]); top=a[1]; bot=b[1]; cx=a[0]; }
    else { const cy=pos.y+Math.sin(tw*2)*(isDown?0.5:2)+(isDown?6:0), ox=flee*90;
      const o=Object.assign({mesh:ENEMY_MESH,x:0,y:0,z:0,s:1,ry:tw*(isDown?0.15:0.6),ramp:BODY_RAMP,light:B_LIGHT,amb:0.3,skip:fi=>E_SKIP.has(fi),emitTag:{band:visor},tagBias:{band:-0.6},edge:PH.v[0]},dn);
      draw=()=>withAlpha(alpha,()=>draw3D([o],{ortho:true,cx:pos.x+ox,cy,s:14*pos.s})); top=cy-34*pos.s; bot=cy+32*pos.s; cx=pos.x+ox; }
    if(dz>=0) derez(top,bot,cx-14*(pos.s||1),cx+14*(pos.s||1),dz,ch.visor,SS.parts,draw); else draw();
    if(isDown && Math.random()<dt*5) SS.parts.push({x:cx+(Math.random()-0.5)*14,y:lerp(top,bot,0.3+Math.random()*0.4),vx:(Math.random()-0.5)*30,vy:-20-Math.random()*30,life:0.5,age:0,c:Math.random()<0.5?ch.visor:PH.y[6],s:1,g:60});
  }
  // 警报:巡检进程从大厅深处浮出,扫描光锥对准她
  if(key==='intranet' && v.alarm){ const hs=stagePos(key,'hero',0);
    for(const [i,h] of [[0,[2.1,1.2,10.5]],[1,[2.8,1.6,13.5]],[2,[1.3,1.0,15]]]){ const y=h[1]+Math.sin(tw*2.4+i*5)*0.06;
      draw3D([{mesh:ENEMY_MESH,x:h[0],y,z:h[2],s:0.3,ry:Math.sin(tw*0.8+i)*0.4,ramp:[PH.n[0],PH.n[1],PH.n[2],PH.n[3],PH.n[4],PH.v[0]],light:O_LIGHT,skip:fi=>E_SKIP.has(fi),emitTag:{band:PH.g[4]},tagBias:{band:-0.3},edge:PH.n[4]}],cam);
      const q=proj(cam,[h[0],y+0.25,h[2]]); if(!q) continue; const sw=Math.sin(tw*1.3+i*4)*26;
      lighter(()=>{ const g=T.createLinearGradient(q[0],q[1],hs.x,hs.y); g.addColorStop(0,rgba(PH.g[4],0.3)); g.addColorStop(1,rgba(PH.g[3],0)); T.fillStyle=g;
        T.beginPath(); T.moveTo(q[0],q[1]); T.lineTo(hs.x+sw-30,hs.y+6); T.lineTo(hs.x+sw+12,hs.y+6); T.closePath(); T.fill(); }); } }
  // 主角
  const hp=stagePos(key,'hero',0), htalk=v.who==='hero'&&v.talking;
  let hpose=POSE.stand;
  if(v.pose && POSE[v.pose]) hpose=htalk?lerpPose(POSE[v.pose],POSE.reach,0.12):POSE[v.pose];
  else if(htalk) hpose=lerpPose(POSE.stand,POSE.reach,0.15+0.1*Math.sin(tw*2.4));
  else hpose=lerpPose(POSE.stand,POSE.lookup,0.5+0.5*Math.sin(tw*0.4));
  const hero={x:hp.x,y:hp.y,pose:hpose,face:1,s:hp.s,pal:heroPal(v.marks),t:tw,talk:htalk,outline:PH.n[0]};
  glow(hp.x,hp.y-18*hp.s/1.55,32*hp.s/1.55,PH.v[1],0.26);     // 身后一团柔光,把她从背景里托出来
  if(key==='intranet'){ lighter(()=>{ const g=T.createLinearGradient(0,0,0,hp.y); g.addColorStop(0,rgba(v.alarm?PH.g[2]:PH.v[1],0)); g.addColorStop(1,rgba(v.alarm?PH.g[3]:PH.v[3],0.13)); T.fillStyle=g;
    T.beginPath(); T.moveTo(hp.x-3,0); T.lineTo(hp.x+3,0); T.lineTo(hp.x+24,hp.y); T.lineTo(hp.x-24,hp.y); T.closePath(); T.fill(); }); glow(hp.x,hp.y+1,26,PH.v[3],0.32);
    T.save(); T.translate(0,2*hp.y); T.scale(1,-1); withAlpha(0.35,()=>drawFigure(Object.assign({},hero,{talk:false,ground:false}))); T.restore(); }
  if(htalk) glow(hp.x,hp.y-14,18,PH.y[6],0.14);
  drawFigure(hero);
  // 碎片
  if(v.withFrag){ const fp=stagePos(key,'frag',0), ftalk=v.who==='frag'&&v.talking; drawFragSprite(fp.x,fp.y+Math.sin(tw*1.8)*2,tw,1.8,ftalk); }
  // 漂浮粒子
  for(let i=0;i<30;i++){ const x=(hash2(i,1,3)*W+tw*(3+i%4))%W, y=H-((tw*(5+i%5*2)+hash2(i,2,3)*H)%H); const c=key==='mind'?PH.y[6]:key==='slum'?PH.t[4]:key==='ruins'?PH.g[4]:key==='rebelnet'?PH.g[5]:PH.v[4]; if(i%7===0) glow(x,y,3,c,0.3); P(x,y,c); }
  drawParts(SS.parts);
  if(v.alarm && Math.floor(tw*2.2)%2===0) withAlpha(0.5,()=>{ R(0,0,W,2,PH.g[2]); R(0,H-2,W,2,PH.g[2]); });
}

/* ---------- 标题 / 菜单背景:黄昏的码头,她背对我们看着远处的纪念碑 ---------- */
const TS = { cape:makeCape(8), lastTw:0, parts:[] };
export function title(v){
  tgt(WX);
  const tw=v.tw, dt=Math.max(0,Math.min(0.05,tw-(TS.lastTw||tw))); TS.lastTw=tw;
  Q.greyX=-1; Q.bloom=0.6; Q.bloomT=185; Q.spread=26;
  backdrop('city',tw,BCAM0,{});
  // 码头:平顶石台 + 灯柱
  const py=146; R(0,py,150,H-py,PH.n[2]); R(0,py,150,1,PH.p[2]); R(0,py+1,150,1,PH.n[4]); R(150,py,2,H-py,PH.n[1]);
  for(let x=10;x<150;x+=24) R(x,py+3,1,H-py,PH.n[1]); for(let yy=py+9;yy<H;yy+=9) R(0,yy,150,1,PH.n[1]);
  withAlpha(0.35,()=>R(0,py-1,150,1,PH.p[3]));
  R(131,py-34,2,34,PH.n[4]); R(129,py-37,6,3,PH.n[5]); R(130,py-43,4,6,PH.g[4]); glow(132,py-40,14,PH.g[4],0.55); glow(132,py-40,5,PH.g[6],0.5);
  const hx=84, hy=py;
  const pose=lerpPose(POSE.stand,POSE.lookup,0.35+0.25*Math.sin(tw*0.35));
  glow(hx,hy,18,PH.p[3],0.25);
  drawFigure({x:hx,y:hy,pose,face:1,s:1.5,pal:heroPal(v.marks),t:tw});
  drawFragSprite(108,106+Math.sin(tw*1.6)*3,tw,1.3,false);
  for(let i=0;i<26;i++){ const x=(hash2(i,1,8)*W+tw*(4+i%5))%W, y=H-((tw*(4+i%4*2)+hash2(i,2,8)*H)%H); const c=i%5?PH.p[4]:PH.g[5]; if(i%6===0) glow(x,y,3,c,0.35); P(x,y,c); }
  if(v.dim) withAlpha(v.dim,()=>R(0,0,W,H,PH.n[0]));
}

/* ---------- 事件入口 ---------- */
/* =====================================================================
   双人 · 节奏拔河 DUEL(第四轮新增)
   两人打同一张谱:谁打得准,中间那颗能量核就往对面拉;拉到底 = 提前获胜。
   左半 = 1P(金),右半 = 2P(青绿);两只手照旧左青右品红。音符从各自区域上方飞到下面的光核接收器。
   ===================================================================== */
const DUEL_HANDS = [ {L:[46,148], R:[114,148]}, {L:[206,148], R:[274,148]} ];
const DUEL_SRC = [[80,80],[240,80]];
const DUEL_PC = [ {c:PH.g[5], l:PH.g[6], d:PH.g[3], name:'1P'}, {c:PH.t[4], l:PH.t[5], d:PH.t[2], name:'2P'} ];
const ROPE_Y = 46, ROPE_X0 = 34, ROPE_X1 = 286, ROPE_GOAL = 116;    // 能量核离中心 ±116px = 拉到底(绳子两头接在两个人手上)
const DS = { parts:[], pulses:[], swing:[{L:{t:-9,dir:'s'},R:{t:-9,dir:'s'}},{L:{t:-9,dir:'s'},R:{t:-9,dir:'s'}}], knot:160, wave:0, lastTw:0, flash:[ -9,-9 ], zoff:[{},{}], endT:-9 };
const DUEL_FIG = [
  { lit:PH.g[4], dark:PH.g[2], rim:PH.g[6], core:PH.y[6], eye:PH.g[6], slit:PH.g[6], void:PH.n[0], hl:SIG.L.l, hr:SIG.R.l, thread:PH.g[2], marks:[] },
  { lit:PH.t[3], dark:PH.t[1], rim:PH.t[5], core:PH.y[6], eye:PH.t[5], slit:PH.t[5], void:PH.n[0], hl:SIG.L.l, hr:SIG.R.l, thread:PH.t[2], marks:[] } ];
function duelKnotX(rope){ return 160 - clamp(rope/100,-1,1)*ROPE_GOAL; }            // rope > 0 = 1P 领先 → 能量核被拉向左边的 1P
function duelEvent(type,d){
  const tw=performance.now()/1000, p=d&&d.p!=null?d.p:0;
  if(type==='duelPunch'){ const h=handKey(d.hand); DS.swing[p][h]={t:tw,dir:laneDir(d.lane)}; }
  else if(type==='duelHit'){ const h=handKey(d.hand), r=DUEL_HANDS[p][h];
    burst(DS.parts,r[0],r[1],SIG[h].l,d.perfect?16:10,d.perfect?70:50); burst(DS.parts,r[0],r[1],PH.y[6],d.perfect?6:3,40);
    DS.pulses.push({p, x:r[0], y:r[1], t:tw, c:DUEL_PC[p].c, big:!!d.perfect}); DS.flash[p]=tw; }
  else if(type==='duelMiss'){ const h=handKey(d.hand), r=DUEL_HANDS[p][h]; burst(DS.parts,r[0],r[1]+4,PH.n[5],6,30); }
  else if(type==='duelEnd'){ DS.endT=tw; FX.flash(420,d.winner===1?PH.t[5]:d.winner===0?PH.g[6]:PH.y[6]); FX.shake(3,300); }
  else if(type==='duelStart'){ DS.parts=[]; DS.pulses=[]; DS.endT=-9; }
}
function duelNoteXY(p,b,v){
  const h=handKey(b.hand), r=DUEL_HANDS[p][h], s=DUEL_SRC[p], prog=(v.now-(b.tHit-v.approach))/v.approach;
  if(prog<0) return null;
  const c=[(s[0]+r[0])/2+(r[0]-s[0])*0.25, s[1]+(r[1]-s[1])*0.1];
  if(prog<=1){ const q=1-prog; return {x:q*q*s[0]+2*q*prog*c[0]+prog*prog*r[0], y:q*q*s[1]+2*q*prog*c[1]+prog*prog*r[1], prog, s:0.6+0.4*prog}; }
  const k=prog-1; return {x:r[0]+(r[0]-s[0])*0.25*k, y:r[1]+30*k, prog, s:1};          // 漏掉的:继续往下掉、变暗
}
function duelReceptor(p,h,v,tw,pl){
  const sg=SIG[h], r=DUEL_HANDS[p][h], side=h==='L'?-1:1;
  let x=r[0], y=r[1]+Math.round(Math.sin(tw*2+p+(side>0?1:0))*1.2);
  if(pl.zones){ const z=pl.zones[h], tv=z?dirVec(h,laneDir(z)):[0,0], o=DS.zoff[p][h]||(DS.zoff[p][h]=[0,0]);
    o[0]+=(tv[0]*12-o[0])*0.35; o[1]+=(tv[1]*12-o[1])*0.35; x+=Math.round(o[0]); y+=Math.round(o[1]); }
  const sw=DS.swing[p][h], a=tw-sw.t; if(a>=0 && a<0.3){ const vv=dirVec(h,sw.dir), k=easeOut(clamp(a<0.07?a/0.07:1-(a-0.07)/0.23,0,1)); x+=vv[0]*12*k; y+=vv[1]*12*k; }
  // 接收环 + 三个方向缺口(下一枚音符的方向亮起)
  ring(r[0],r[1],13,PH.n[5],true);
  let next=null, want=h==='L'?'left':'right';
  if(pl.notes) for(const b of pl.notes){ if(b.hit||b.missed||b.hand!==want) continue; if(!next||b.tHit<next.tHit) next=b; }
  for(const d of ['u','s','d']){ const v2=dirVec(h,d), on=next && laneDir(next.lane)===d && next.tHit-v.now<v.approach, px=r[0]+v2[0]*19, py=r[1]+v2[1]*19;
    poly(arrowShape(px,py,Math.atan2(v2[1],v2[0]),0.5).slice(2,5),on?sg.l:PH.n[5]); if(on) glow(px,py,6,sg.c,0.5);
    if(pl.zones && pl.zones[h] && laneDir(pl.zones[h])===d){ diamond(Math.round(px+v2[0]*4),Math.round(py+v2[1]*4),1,sg.w); glow(px,py,7,sg.c,0.55); } }
  if(next){ const rem=next.tHit-v.now, win=1.5*(v.beatMs||500); if(rem<=win && rem>-(v.goodWin||340)){ const rr=13+16*clamp(rem/win,0,1); ring(r[0],r[1],rr,Math.abs(rem)<(v.perfectWin||150)?PH.y[6]:sg.l); } }
  // 光核
  glow(x,y,18,sg.c,0.4);
  const rot=tw*0.55*side, fr=10;
  polyLine([0,1,2,3].map(i=>{ const aa=rot+i*Math.PI/2; return [x+Math.cos(aa)*fr, y+Math.sin(aa)*fr*1.12]; }),sg.d);
  draw3D([{mesh:MESH.oct,x:0,y:0,z:0,sx:0.72,sy:1.3,sz:0.72,ry:tw*1.9+p,rx:0.22,ramp:sg.ramp,light:V3.norm([-0.3,0.8,-0.6]),amb:0.35,edge:sg.w}],{ortho:true,cx:x,cy:y,s:5.5});
}
export function duel(v){
  tgt(WX);
  const tw=v.tw, dt=Math.max(0,Math.min(0.05,tw-(DS.lastTw||tw))); DS.lastTw=tw;
  Q.greyX=-1; Q.bloom=0.55; Q.bloomT=186; Q.spread=24;
  backdrop(v.bg||'city',tw);
  withAlpha(0.42,()=>gradV(0,64,W,H-64,[[0,rgba(PH.n[0],0)],[0.35,rgba(PH.n[0],0.8)],[1,PH.n[0]]]));   // 下半压暗,音符看得清
  // 中线 + 两边的区
  for(let y=70;y<H;y+=4) P(160,y,PH.n[4]);
  // ---- 绳子 + 能量核 ----
  const kx=duelKnotX(v.rope); DS.knot+=(kx-DS.knot)*Math.min(1,dt*9); const K=DS.knot;
  DS.wave=Math.max(0,DS.wave-dt*1.6);
  const ropeY=x=>ROPE_Y+Math.sin(x*0.09-tw*9)*DS.wave*2.2+Math.sin(x*0.031+tw*1.3)*0.6;
  for(const gx of [160-ROPE_GOAL,160+ROPE_GOAL]){ const pc=gx<160?DUEL_PC[0]:DUEL_PC[1];   // 自己那条线:把能量核拉过来 = 提前获胜
    for(let y=ROPE_Y-10;y<=ROPE_Y+10;y+=2) P(gx,y,pc.d); diamond(gx,ROPE_Y-12,2,pc.c); }
  for(let x=ROPE_X0;x<ROPE_X1;x++){ const y=ropeY(x), left=x<K, pc=DUEL_PC[left?0:1];
    P(x,Math.round(y),left?pc.d:pc.d); P(x,Math.round(y)-1,pc.c); if((x+Math.floor(tw*20))%9===0) P(x,Math.round(y)-1,pc.l); }
  for(const pu of DS.pulses){ const a=tw-pu.t, dur=0.42; if(a>dur){ pu.dead=true; if(!pu.done){ pu.done=true; DS.wave=Math.min(1.2,DS.wave+(pu.big?0.6:0.35)); burst(DS.parts,K,ROPE_Y,pu.c,pu.big?10:6,50); } continue; }
    const u=easeOut(a/dur), ex=K+(pu.p===0?-6:6), x=lerp(pu.x,ex,u), y=lerp(pu.y,ROPE_Y,u)-Math.sin(u*Math.PI)*18;
    glow(x,y,6,pu.c,0.6); diamond(Math.round(x),Math.round(y),pu.big?2:1,PH.y[6]); }
  DS.pulses=DS.pulses.filter(p=>!p.dead);
  const lead=v.rope>3?0:v.rope<-3?1:-1;
  glow(K,ROPE_Y,22+(v.pulse||0)*6,lead<0?PH.g[4]:DUEL_PC[lead].c,0.55);
  draw3D([{mesh:MESH.oct,x:0,y:0,z:0,s:1,ry:tw*1.6,rx:0.5,ramp:FRAG_RAMP,light:V3.norm([-0.4,0.7,-0.6]),edge:Math.floor(tw*8)%2?PH.g[6]:null}],{ortho:true,cx:Math.round(K),cy:ROPE_Y,s:6.5+(v.pulse||0)*0.8});
  // ---- 两头拉绳的人(1P 金 / 2P 青绿):落后的一方被拖得往前倾 ----
  for(let p=0;p<2;p++){ const face=p===0?1:-1, x=p===0?26:294, pull=clamp((p===0?v.rope:-v.rope)/100,-1,1);
    const pz={hv:3.2, tl:-0.32+(-pull)*0.25, sq:1, st:1, hx:-0.6, hy:0, gz:-0.1, ff:[7.5,-3.2+pull*1.5], fb:[4.2,-2.6+pull*1.5], fx:1, cr:1};
    const lost=v.winner!=null && v.winner!==-1 && v.winner!==p;
    withAlpha(lost?0.55:1,()=>drawFigure({x,y:ROPE_Y+20,pose:pz,face,s:1.15,pal:DUEL_FIG[p],t:tw,shape:'gem',head:'soft'}));
    if(tw-DS.flash[p]<0.25) glow(x+face*6,ROPE_Y,10,DUEL_PC[p].c,0.5*(1-(tw-DS.flash[p])/0.25)); }
  // ---- 每个人的接收器 + 音符 ----
  for(let p=0;p<2;p++){ const pl=v.players[p];
    withAlpha(pl.seen?1:0.4,()=>{ for(const h of ['L','R']) duelReceptor(p,h,v,tw,pl); });   // 没认到这个人 = 他的接收器变暗
    if(pl.notes){ const list=pl.notes.filter(b=>!b.hit).map(b=>({b,q:duelNoteXY(p,b,v)})).filter(o=>o.q).sort((a,c)=>c.q.prog-a.q.prog);
      for(const {b,q} of list){ const h=handKey(b.hand); if(q.prog>1){ withAlpha(Math.max(0,1-(q.prog-1)*3),()=>drawToken(Math.round(q.x),Math.round(q.y),h,laneDir(b.lane),q.s,false,true)); continue; }
        drawToken(Math.round(q.x),Math.round(q.y),h,laneDir(b.lane),q.s,q.prog>0.82); } }
  }
  updParts(DS.parts,dt); drawParts(DS.parts);
  if(v.winner!=null){ const a=clamp((tw-DS.endT)/0.5,0,1); withAlpha(0.35*a,()=>R(0,0,W,H,PH.n[0]));
    if(v.winner>=0){ const pc=DUEL_PC[v.winner], gx=v.winner===0?40:280; lighter(()=>{ glow(gx,90,60*a,pc.c,0.35); }); } }
}

export function ev(type,d){
  d=d||{};
  if(type.startsWith('esc')) runnerEvent(type,d); else if(type.startsWith('duel')) duelEvent(type,d); else battleEvent(type,d);
}
export function resetFx(){ FX.reset(); }
