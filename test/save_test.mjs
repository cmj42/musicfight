// save.js layout migration (Node, no browser): inserting p4 must not shift old progress.
import { remapLayout, loadSaveData, writeSaveData, continueLevelIndex } from '../save.js';
import { LEVELS } from '../chapters.js';
const ids = LEVELS.map(l=>l.id), legacy = ids.filter(id=>id!=='p4');
const idx = id => ids.indexOf(id);
let fail=0; const ok=(name,cond,info)=>{ console.log((cond?'PASS':'FAIL')+'  '+name+(info!==undefined?'  ('+JSON.stringify(info)+')':'')); if(!cond) fail++; };
const L = id => legacy.indexOf(id);
// A: finished the prologue (p0..p3 cleared), sitting at c1_1
{ const d={ver:2, clearedLevels:[0,1,2,3], unlockedMax:L('c1_1'), lastLevel:L('p3'), bestScores:{3:1200}}; remapLayout(d,ids,legacy);
  ok('A: p3 stays cleared', d.clearedLevels.includes(idx('p3')));
  ok('A: p4 unlocked, not auto-cleared', d.unlockedMax>=idx('p4') && !d.clearedLevels.includes(idx('p4')), d);
  ok('A: c1_1 still unlocked', d.unlockedMax>=idx('c1_1'));
  ok('A: best score follows p3', d.bestScores[idx('p3')]===1200);
  ok('A: continue → p4 (the new run)', continueLevelIndex(d,ids.length)===idx('p4'), continueLevelIndex(d,ids.length)); }
// B: deep in chapter 2
{ const d={ver:2, clearedLevels:[0,1,2,3,L('c1_1'),L('c1_2'),L('c1_3'),L('c1_boss'),L('c1_self'),L('c2_1')], unlockedMax:L('c2_2'), lastLevel:L('c2_2'), bestScores:{[L('c2_1')]:5000}}; remapLayout(d,ids,legacy);
  ok('B: every old clear maps by id', ['p0','p1','p2','p3','c1_1','c1_2','c1_3','c1_boss','c1_self','c2_1'].every(id=>d.clearedLevels.includes(idx(id))), d.clearedLevels);
  ok('B: p4 counted as passed (behind progress)', d.clearedLevels.includes(idx('p4')));
  ok('B: lastLevel = c2_2', d.lastLevel===idx('c2_2'), d.lastLevel);
  ok('B: unlockedMax = c2_2', d.unlockedMax===idx('c2_2'), d.unlockedMax);
  ok('B: best score moved with c2_1', d.bestScores[idx('c2_1')]===5000);
  ok('B: continue → c2_2', continueLevelIndex(d,ids.length)===idx('c2_2')); }
// C: finished everything (unlockedMax past the end)
{ const d={ver:2, clearedLevels:legacy.map((_,i)=>i), unlockedMax:legacy.length, lastLevel:legacy.length-1, bestScores:{}}; remapLayout(d,ids,legacy);
  ok('C: all unlocked', d.unlockedMax===ids.length); ok('C: all cleared incl. p4', ids.every((_,i)=>d.clearedLevels.includes(i))); }
// D: fresh v3 save with matching layout is untouched
{ const d={ver:3, layout:ids.slice(), clearedLevels:[0,1], unlockedMax:2, lastLevel:1, bestScores:{1:10}}; const before=JSON.stringify(d); remapLayout(d,ids,null); ok('D: same layout untouched', JSON.stringify(d)===before); }
// E: localStorage round-trip through loadSaveData (ver 2 → 3)
{ const store={}; globalThis.localStorage={ getItem:k=>store[k]??null, setItem:(k,v)=>{store[k]=v;} };
  store['musicfight_save_v1']=JSON.stringify({ver:2, clearedLevels:[0,1,2,3,4], unlockedMax:5, lastLevel:4, seenScenes:['opening'], settings:{lang:'en'}});
  const d=loadSaveData(ids); ok('E: ver bumped + layout stored', d.ver===3 && Array.isArray(d.layout) && d.layout.length===ids.length);
  ok('E: old c1_1 clear → new c1_1', d.clearedLevels.includes(idx('c1_1')) && d.clearedLevels.includes(idx('p4')), d.clearedLevels);
  ok('E: settings kept', d.settings.lang==='en');
  writeSaveData(d); const again=loadSaveData(ids); ok('E: migrated save written back loads identically (no double shift)', JSON.stringify(again.clearedLevels)===JSON.stringify(d.clearedLevels) && again.lastLevel===d.lastLevel, again.clearedLevels);
  const fresh={ver:3, clearedLevels:[0,1], unlockedMax:2, lastLevel:1}; store['musicfight_save_v1']=JSON.stringify(fresh); const f2=loadSaveData(ids); ok('E: v3 save without layout (after a reset) is not shifted', JSON.stringify(f2.clearedLevels)==='[0,1]' && f2.unlockedMax===2); }
console.log(fail?`${fail} FAILED`:'all save migration checks passed'); process.exit(fail?1:0);
