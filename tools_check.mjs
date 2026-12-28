// Static consistency check for MusicFight data files (run: node tools_check.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, locLine, speakerName } from './story.js';
import { CHAPTERS, LEVELS, levelIndexById } from './chapters.js';
import { STRINGS } from './i18n.js';
import { TRACKS, AMBIENCE, trackOfUrl } from './music.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const problems = [];
const warn = (m)=>problems.push(m);

// 1) every level bgm exists
for(const lv of LEVELS){
  if(!fs.existsSync(path.join(root, lv.bgm))) warn(`level ${lv.id}: bgm missing on disk: ${lv.bgm}`);
  const t=TRACKS[trackOfUrl(lv.bgm)];
  if(!t) warn(`level ${lv.id}: no TRACKS entry in music.js for ${lv.bgm}`);
  else if(t.bpm!==lv.bpm) warn(`level ${lv.id}: bpm ${lv.bpm} differs from the track's ${t.bpm}`);
}
// 1b) every recording the soundtrack table names is on disk
for(const [n,t] of Object.entries(TRACKS)) for(const f of (t.parts||[n])) if(!fs.existsSync(path.join(root,'music',f+'.ogg'))) warn(`track ${n}: recording missing: music/${f}.ogg`);
for(const [n,a] of Object.entries(AMBIENCE)) if(!fs.existsSync(path.join(root,'music',a.file+'.ogg'))) warn(`ambience ${n}: recording missing: music/${a.file}.ogg`);
for(const n of ['intranet','city','wild','camp','rain','mind']) if(!AMBIENCE[n]) warn(`ambience ${n}: not in music.js`);
if(!TRACKS.title) warn('no title theme in music.js');
// 2) every chapter level id resolves
for(const ch of CHAPTERS) for(const id of ch.levels) if(levelIndexById(id)<0) warn(`chapter ${ch.id}: unknown level id ${id}`);
// levels not in any chapter
for(const lv of LEVELS) if(!CHAPTERS.some(c=>c.levels.includes(lv.id))) warn(`level ${lv.id} is not listed in any chapter`);
// 3) pre/post scenes exist
for(const lv of LEVELS){
  for(const k of ['pre','post']){ const s=lv[k]; if(s && !SCENES[s]) warn(`level ${lv.id}: ${k} scene '${s}' not found in SCENES`); }
}
// 4) scene next / stateNext targets valid
const VALID_NEXT = new Set(['battle','level','menu','menu_state','tutorial']);
const referenced = new Set();
for(const [id,s] of Object.entries(SCENES)){
  if(!Array.isArray(s.lines) || !s.lines.length) warn(`scene ${id}: no lines`);
  const nx = s.next;
  if(nx && !VALID_NEXT.has(nx) && !SCENES[nx]) warn(`scene ${id}: next '${nx}' is neither a keyword nor a scene id`);
  if(nx && SCENES[nx]) referenced.add(nx);
  if(s.stateNext && !SCENES[s.stateNext]) warn(`scene ${id}: stateNext '${s.stateNext}' not found`);
  if(s.stateNext) referenced.add(s.stateNext);
  if(nx==='menu_state' && !s.stateNext) warn(`scene ${id}: next='menu_state' but no stateNext (will drop to main menu after self-check)`);
  // lines
  s.lines.forEach((ln,i)=>{
    if(!ln.zh) warn(`scene ${id} line ${i}: empty zh`);
    if(!ln.en) warn(`scene ${id} line ${i}: empty en (falls back to zh)`);
    if(ln.who && speakerName(ln.who,'zh')==='' && ln.who!=='narr') warn(`scene ${id} line ${i}: unknown speaker '${ln.who}' (renders as narration)`);
    if(ln.bg && !['city','mind','mind_shaking','intranet','slum','ruins','rebelnet','raincam'].includes(ln.bg)) warn(`scene ${id} line ${i}: unknown bg '${ln.bg}'`);
  });
  if(s.bg && !['city','mind','mind_shaking','intranet','slum','ruins','rebelnet','raincam'].includes(s.bg)) warn(`scene ${id}: unknown bg '${s.bg}'`);
}
// 5) scenes referenced from levels
for(const lv of LEVELS){ if(lv.pre) referenced.add(lv.pre); if(lv.post) referenced.add(lv.post); }
referenced.add('opening'); referenced.add('after_tutorial');
for(const id of Object.keys(SCENES)) if(!referenced.has(id)) warn(`scene ${id}: never referenced (orphan)`);
// 6) grants
const SKILL_IDS = ['tether','pyre','effigy','severance','ember','denoise'];
const AUTO_IDS = ['strike','sync','aegis','buffer','overclock','guard','balance'];
const known = new Set([...SKILL_IDS,...AUTO_IDS]);
for(const [id,s] of Object.entries(SCENES)){
  const gl = [];
  if(s.grant) gl.push(...(Array.isArray(s.grant)?s.grant:[s.grant]));
  s.lines.forEach(ln=>{ if(ln.grant) gl.push(...(Array.isArray(ln.grant)?ln.grant:[ln.grant])); });
  for(const g of gl) if(!known.has(g)) warn(`scene ${id}: grants unknown skill/module id '${g}'`);
}
// 6b) staging cues (pixel art): foe / cast / down / up / exit / how / remote refer to real speakers in that scene
const asList=v=>v==null?[]:(Array.isArray(v)?v:[v]);
const isSpeaker=w=>w && w!=='narr' && speakerName(w,'zh')!=='';
for(const lv of LEVELS) if(lv.foe && !isSpeaker(lv.foe)) warn(`level ${lv.id}: foe '${lv.foe}' is not a known speaker (story.js speakerName)`);
for(const lv of LEVELS) if(lv.escTheme && !['collapse','intranet','memory'].includes(lv.escTheme)) warn(`level ${lv.id}: unknown escTheme '${lv.escTheme}'`);
for(const [id,s] of Object.entries(SCENES)){
  const onStage=new Set([...asList(s.cast),...asList(s.down)]);
  for(const w of onStage) if(!isSpeaker(w)) warn(`scene ${id}: cast/down '${w}' is not a known speaker`);
  s.lines.forEach((ln,i)=>{
    if(ln.who && ln.who!=='narr' && ln.who!=='hero' && ln.who!=='frag') onStage.add(ln.who);
    for(const w of [...asList(ln.down),...asList(ln.up)]) if(!onStage.has(w)) warn(`scene ${id} line ${i}: down/up '${w}' is not on stage yet`);
    if(ln.exit && !onStage.has(ln.exit)) warn(`scene ${id} line ${i}: exit '${ln.exit}' is not on stage yet`);
    if(ln.how && !['walk','flee','logoff','scatter'].includes(ln.how)) warn(`scene ${id} line ${i}: unknown how '${ln.how}'`);
    if(ln.act && !['curl','kneel','lookup','guard','reach','slump','arms','stand'].includes(ln.act)) warn(`scene ${id} line ${i}: unknown act '${ln.act}'`);
  });
}
// 7) i18n completeness
for(const [k,v] of Object.entries(STRINGS)){ if(!v.zh) warn(`i18n ${k}: missing zh`); if(!v.en) warn(`i18n ${k}: missing en`); }

// summary
const enMissing = problems.filter(p=>p.includes('empty en'));
const other = problems.filter(p=>!p.includes('empty en'));
console.log(`scenes: ${Object.keys(SCENES).length}, levels: ${LEVELS.length}, chapters: ${CHAPTERS.length}`);
console.log(`lines total: ${Object.values(SCENES).reduce((a,s)=>a+s.lines.length,0)}, lines missing en: ${enMissing.length}`);
console.log('--- other problems ---');
for(const p of other) console.log(' -', p);
if(enMissing.length){
  const byScene = {};
  for(const p of enMissing){ const m=p.match(/^scene (\S+) line/); byScene[m[1]]=(byScene[m[1]]||0)+1; }
  console.log('--- scenes with missing EN (count) ---');
  console.log(byScene);
}
