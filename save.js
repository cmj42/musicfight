// save.js — tiny persistence layer (localStorage now; swap to Electron fs later)
// v2: per-LEVEL progress (indices into LEVELS). Pure helpers are unit-testable in Node.
// v3: the save also remembers the LEVELS id order it was written with (`layout`), so inserting or
//     moving levels later never shifts a player's progress — indices are re-mapped by level id on load.
const KEY = 'musicfight_save_v1';   // storage key kept stable; internal `ver` tracks schema

export function defaultSave(){
  return { ver:3, tutorialDone:false,
           clearedLevels:[], unlockedMax:0, lastLevel:0, seenScenes:[], unlockedSkills:[],
           equipped:{A:null,B:null,auto:null}, bestScore:0, bestScores:{}, settings:{} };
}

// 关卡顺序变了(插入 / 挪动关卡)→ 按 id 把旧下标换算成新下标。
//   旧存档(ver 2)没有 layout:那是插入「p4 逃出内网」之前的顺序 = 现在的顺序去掉 p4。
//   新插进来的关:排在玩家已通关进度之前的直接算「已通过」(老玩家不用回头补),之后的照常按进度解锁。
export function remapLayout(d, ids, legacy){
  if(!Array.isArray(ids) || !ids.length) return d;
  const old = (Array.isArray(d.layout) && d.layout.length) ? d.layout : (legacy || ids);
  const same = old.length===ids.length && old.every((id,i)=>id===ids[i]);
  d.layout = ids.slice();
  if(same) return d;
  const map = i => (Number.isInteger(i) && i>=0 && i<old.length) ? ids.indexOf(old[i]) : -1;
  const cleared = [...new Set((d.clearedLevels||[]).map(map).filter(i=>i>=0))];
  const maxC = cleared.length ? Math.max(...cleared) : -1;
  ids.forEach((id,i)=>{ if(!old.includes(id) && i<maxC && !cleared.includes(i)) cleared.push(i); });
  cleared.sort((a,b)=>a-b);
  const u0 = Math.max(0, d.unlockedMax|0);
  let un = 0;
  if(u0 >= old.length) un = ids.length;                       // 旧存档已经打穿最后一关 → 全开
  else for(let j=0;j<=u0;j++){ const k=map(j); if(k>un) un=k; }
  const bs = {};
  for(const k of Object.keys(d.bestScores||{})){ const n=map(+k); if(n>=0) bs[n]=Math.max(bs[n]|0, d.bestScores[k]|0); }
  d.clearedLevels = cleared;
  d.unlockedMax = un;
  d.lastLevel = Math.max(0, map(d.lastLevel|0));
  d.bestScores = bs;
  return d;
}

function migrate(d, ids){
  const base = defaultSave();
  // v1 (old chapter placeholders, no real content) → reset progress, KEEP settings
  if(!d || (d.ver|0) < 2){
    base.settings = (d && typeof d.settings==='object' && d.settings) ? d.settings : {};
    if(d && typeof d.tutorialDone==='boolean') base.tutorialDone = d.tutorialDone;
    if(Array.isArray(ids)) base.layout = ids.slice();
    return base;
  }
  const legacy = ((d.ver|0) < 3 && Array.isArray(ids)) ? ids.filter(id=>id!=='p4') : null;
  const out = Object.assign(base, d);
  if(!Array.isArray(out.clearedLevels)) out.clearedLevels = [];
  if(!Array.isArray(out.seenScenes))    out.seenScenes = [];
  if(!Array.isArray(out.unlockedSkills)) out.unlockedSkills = [];
  if(typeof out.equipped!=='object' || out.equipped===null) out.equipped = {A:null,B:null,auto:null};
  if(typeof out.bestScores!=='object' || out.bestScores===null) out.bestScores = {};
  out.unlockedMax = Math.max(0, out.unlockedMax|0);
  out.lastLevel   = Math.max(0, out.lastLevel|0);
  if(typeof out.settings!=='object' || out.settings===null) out.settings = {};
  if(Array.isArray(ids)) remapLayout(out, ids, legacy);
  out.ver = 3;
  return out;
}

// ids = 当前 LEVELS 的 id 顺序(用来换算旧存档;不传则不换算)
export function loadSaveData(ids){
  try{
    const raw = (typeof localStorage!=='undefined') ? localStorage.getItem(KEY) : null;
    if(raw) return migrate(JSON.parse(raw), ids);
    const d = defaultSave(); if(Array.isArray(ids)) d.layout = ids.slice(); return d;
  }catch(e){ console.warn('save load failed:', e); const d = defaultSave(); if(Array.isArray(ids)) d.layout = ids.slice(); return d; }
}

export function writeSaveData(d){
  try{ if(typeof localStorage!=='undefined') localStorage.setItem(KEY, JSON.stringify(d)); }
  catch(e){ console.warn('save write failed:', e); }
}

// progress is per LEVEL index (position in LEVELS)
export function markCleared(d, idx, score){
  if(!d.clearedLevels.includes(idx)) d.clearedLevels.push(idx);
  d.unlockedMax = Math.max(d.unlockedMax, idx+1);
  d.lastLevel   = idx;
  if(score){
    d.bestScore = Math.max(d.bestScore||0, score);
    d.bestScores = d.bestScores || {};
    d.bestScores[idx] = Math.max(d.bestScores[idx]|0, score);   // per-level best (shown on the level cards)
  }
  return d;
}
export function isUnlocked(d, idx){ return idx <= (d.unlockedMax|0); }
export function isCleared(d, idx){ return d.clearedLevels.includes(idx); }
export function getBestScore(d, idx){ return (d && d.bestScores && d.bestScores[idx]) | 0; }

// Which level "Continue" should open: the level we were in if it is still uncleared,
// otherwise the first uncleared level we have unlocked (so finishing a level and quitting
// at the victory screen does not replay it). `total` = LEVELS.length.
export function continueLevelIndex(d, total){
  const last = Math.max(0, Math.min(total-1, d.lastLevel|0));
  if(!isCleared(d, last)) return last;
  for(let i=last+1; i<total && isUnlocked(d,i); i++){ if(!isCleared(d,i)) return i; }
  for(let i=0; i<total && isUnlocked(d,i); i++){ if(!isCleared(d,i)) return i; }
  return Math.min(total-1, Math.max(last, d.unlockedMax|0));
}

// cutscenes already viewed (so replays can skip)
export function markSceneSeen(d, id){ if(!d.seenScenes.includes(id)) d.seenScenes.push(id); return d; }
export function isSceneSeen(d, id){ return Array.isArray(d.seenScenes) && d.seenScenes.includes(id); }
