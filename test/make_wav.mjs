// Synthesises a 40 s drum-loop WAV at a known tempo (for testing the own-music beat analysis).
import fs from 'node:fs';
export function makeWav(path, {bpm=130, seconds=40, sr=22050, offsetMs=137}={}){
  const n=Math.floor(sr*seconds), out=new Float32Array(n);
  const beat=60/bpm, hits=[];
  const add=(t,kind)=>{ const s0=Math.floor(t*sr); if(s0>=n) return; hits.push({t,kind});
    if(kind==='kick'){ for(let i=0;i<sr*0.18;i++){ const k=i/sr; const f=150*Math.exp(-k*18)+45; out[s0+i]+= (out[s0+i]||0)+0.9*Math.sin(2*Math.PI*f*k)*Math.exp(-k*14); } }
    else if(kind==='snare'){ for(let i=0;i<sr*0.14;i++){ const k=i/sr; out[s0+i]+=0.55*(Math.random()*2-1)*Math.exp(-k*22); } }
    else { for(let i=0;i<sr*0.05;i++){ const k=i/sr; out[s0+i]+=0.18*(Math.random()*2-1)*Math.exp(-k*60); } } };
  // pad + bass drone so it isn't silent between hits
  for(let i=0;i<n;i++){ const t=i/sr; out[i]+=0.08*Math.sin(2*Math.PI*55*t)+0.04*Math.sin(2*Math.PI*220.5*t); }
  for(let b=0; b*beat+offsetMs/1000<seconds; b++){
    const t=offsetMs/1000+b*beat;
    if(b%2===0) add(t,'kick'); else add(t,'snare');
    add(t,'hat'); add(t+beat/2,'hat');
    if(b%8===7) add(t+beat*0.75,'kick');
  }
  // 16-bit PCM WAV
  const buf=Buffer.alloc(44+n*2);
  buf.write('RIFF',0); buf.writeUInt32LE(36+n*2,4); buf.write('WAVE',8); buf.write('fmt ',12); buf.writeUInt32LE(16,16); buf.writeUInt16LE(1,20); buf.writeUInt16LE(1,22);
  buf.writeUInt32LE(sr,24); buf.writeUInt32LE(sr*2,28); buf.writeUInt16LE(2,32); buf.writeUInt16LE(16,34); buf.write('data',36); buf.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){ const v=Math.max(-1,Math.min(1,out[i]*0.8)); buf.writeInt16LE(Math.round(v*32767),44+i*2); }
  fs.writeFileSync(path,buf);
  return hits;
}
if(import.meta.url===`file://${process.argv[1]}`){ const hits=makeWav(process.argv[2]||'/tmp/loop130.wav'); console.log('wrote', hits.length, 'hits'); }
