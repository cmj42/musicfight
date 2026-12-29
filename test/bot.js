// In-page autoplayer: plays the story campaign with (near) perfect timing through window.__mf.
// Injected by playthrough.mjs. Writes progress to window.__botLog (array of strings) and window.__botState.
(function(){
  const M = window.__mf;
  const log = (window.__botLog = window.__botLog || []);
  const S = (window.__botState = { started:false, done:false, levelsSeen:[], perLevel:{}, lastPhase:null, lastPhaseAt:0, stuckWarned:false, losses:0, mode: window.__botMode||'story' });
  const L = (m)=>log.push(((performance.now()/1000).toFixed(1))+'s '+m);
  let lastPunch=0, sceneTick=0, tutTick=0, levelStartWall=0, lastWave=1, menuDone=false, stateVisits=0;
  const punch=(hand,lane,hitT)=>{ const now=M.gameNow(); M.registerPunch(hand,lane,now,hitT==null?now:hitT); lastPunch=performance.now(); };
  const both=(lane)=>{ const now=M.gameNow(); M.registerPunch('left',lane,now,now); M.registerPunch('right',lane,now,now); lastPunch=performance.now(); };
  function levelKey(){ const lv=M.LEVELS[M.currentLevel]; return lv?lv.id:'?'; }
  function tick(){
    if(S.done) return;
    const ph=M.phase, wall=performance.now();
    if(ph!==S.lastPhase){
      L('phase '+S.lastPhase+' → '+ph+(ph==='cutscene'&&M.scene?(' ['+M.scene.id+']'):'')+(ph==='game'?(' level '+levelKey()+(M.trainingMode?' (training)':'')):''));
      if(ph==='game'){ levelStartWall=wall; lastWave=1; if(!M.trainingMode) S.levelsSeen.push(levelKey()); }
      if(S.lastPhase==='game' && ph==='gameover'){
        const lv=levelKey(); S.perLevel[lv]={ win:M.win, dur:((wall-levelStartWall)/1000).toFixed(1), score:M.score, stats:JSON.parse(JSON.stringify(M.stats)), playerHP:Math.round(M.playerHP), maxCombo:M.combo };
        L('  result '+lv+' '+(M.win?'WIN':'LOSS')+' '+JSON.stringify(S.perLevel[lv]));
        if(!M.win) S.losses++;
      }
      if(S.lastPhase==='game' && ph==='cutscene'){ const lv=levelKey(); S.perLevel[lv]={ win:'abort→scene', dur:((wall-levelStartWall)/1000).toFixed(1), score:M.score, stats:JSON.parse(JSON.stringify(M.stats)), playerHP:Math.round(M.playerHP) }; L('  result '+lv+' ABORT '+JSON.stringify(S.perLevel[lv])); }
      S.lastPhase=ph; S.lastPhaseAt=wall; S.stuckWarned=false;
    } else if(wall-S.lastPhaseAt>150000 && !S.stuckWarned){ S.stuckWarned=true; L('!! STUCK in phase '+ph+' for 150s (level '+levelKey()+')'); }
    const now=M.gameNow();
    switch(ph){
      case 'menu': {
        if(S.mode==='training'){ if(!menuDone){ menuDone=true; M.openTrainingMenu(); } return; }
        const sd=M.saveData; const next=Math.max(0, sd.unlockedMax|0);
        if(sd.clearedLevels.length>=M.LEVELS.length){ if(!S.done){ S.done=true; L('ALL LEVELS CLEARED'); } return; }
        if(!menuDone){ menuDone=true; L('menu: doNewGame'); M.doNewGame(); return; }
        if(wall-S.lastPhaseAt>800){ L('menu: continue at level '+next+' '+M.LEVELS[next].id); M.startLevel(next); S.lastPhaseAt=wall; }
        return; }
      case 'training': { if(M.gmenu && wall-S.lastPhaseAt>300){ M.startTraining(window.__botSong||0); } return; }
      case 'getset': if(wall-S.lastPhaseAt>300) M.confirmReady(); return;
      case 'cutscene': if(wall-sceneTick>70){ sceneTick=wall; M.advanceScene(); } return;
      case 'menu_state': {
        if(wall-S.lastPhaseAt<200) return;
        // exercise the self-check UI once: pick slot A → first module → exit
        if(stateVisits===0 && wall-S.lastPhaseAt<2500){ if(wall-S.lastPhaseAt>400 && !window.__stateStep){ window.__stateStep=1; M.stateNav('confirm'); L('state: confirm slot A'); }
          else if(window.__stateStep===1 && wall-S.lastPhaseAt>900){ window.__stateStep=2; M.stateNav('confirm'); L('state: confirm module → equipped '+JSON.stringify(M.equippedSkills)); }
          else if(window.__stateStep===2 && wall-S.lastPhaseAt>1400){ window.__stateStep=3; stateVisits++; M.closeStateMenu(); L('state: close'); }
          return; }
        M.closeStateMenu(); return; }
      case 'tutorial': {
        if(M.tutHoldUntil) return;
        if(wall-tutTick<220) return; tutTick=wall;
        const g=M.TUTORIAL[M.tutStep]; if(!g) return;
        if(g.block){ const h=M.hands[g.hand];                       // 格挡教学:把手撑到那一侧停 0.7 秒,收回,再来
          if(!S.blkT){ S.blkT=wall; h.zone=g.lane; } else if(wall-S.blkT>700){ h.zone=null; if(wall-S.blkT>950) S.blkT=0; }
          return; }
        punch(g.hand,g.lane);
        return; }
      case 'skilltutorial': { if(wall-tutTick<250) return; tutTick=wall; L('skilltutorial (unexpected in story)'); return; }
      case 'getready': return;
      case 'gameover': {
        if(M.trainingMode){ if(wall-S.lastPhaseAt>1500){ S.done=true; L('training battle over, stopping'); } return; }
        if(!M.win && wall-S.lastPhaseAt>1500){ L('LOSS → retry '+levelKey()); M.doMenu('up'); }
        return; }
      case 'game': {
        if(M.pauseMenuOpen) return;
        if(M.battleWave!==lastWave){ lastWave=M.battleWave; L('  wave '+lastWave+' (HP '+Math.round(M.enemyHP)+'/'+M.levelMaxHP+')'); }
        if(M.escapeMode){
          if(wall-lastPunch<120) return;
          const obs=M.escObs, pl=M.playerLane, lanes=['high','mid','low'];
          let next=null; for(const o of obs){ if(o.resolved||o.smashed) continue; const d=o.tHit-now; if(d>-100 && d<900){ next=o; break; } }
          if(!next) return;
          if(next.type==='solid'){ if(next.tHit-now<1200){ both('mid'); } return; }
          const want = (next.type==='gap'||next.type==='mote') ? next.lane : (pl===next.lane ? (pl==='mid'?'high':'mid') : pl);
          if(want!==pl){ const di=lanes.indexOf(want)-lanes.indexOf(pl); both(di<0?'high':'low'); }
          return;
        }
        if(M.specials && M.specials.length){                      // BOSS 特殊攻击:红线横扫 → 往安全侧闪身;扫描中 → 什么都不做
          for(const sp of M.specials){ if(sp.judged) continue;
            if(sp.type==='beam' && now>=sp.t0+80 && now<sp.tHit && !sp._bot){ sp._bot=true; M.simLean(sp.safe, Math.max(900, sp.tHit-now+600)); L('  dodge '+sp.safe); }   // 和真人一样:一直偏到红线扫过之后
            if(sp.type==='scan' && now>=sp.t0-60 && now<sp.t1+20) return; }
        }
        const ss=M.skillState;
        if(ss.active){ if(wall-lastPunch<160) return; const ex=ss.active.skill.sequence[ss.active.index]; if(ex) punch(ex.hand,ex.lane); return; }
        if(!M.noSkills){ for(const slot of ['A','B']){ const av=ss.available[slot]; if(av && av.def){ if(wall-lastPunch<200) return; L('  skill READY '+slot+' '+av.def.id+' → trigger '+av.def.triggerLane); both(av.def.triggerLane); return; } } }
        // hit every ball exactly on its beat (calibration is added back by judgeHit)
        // window.__botAcc (0..1) = how many of the cues the bot answers: 1 = all of them (regression), lower = a human-like run for balance checks
        const cal=M.cfg.calibration, acc=(window.__botAcc==null?1:window.__botAcc);
        for(const b of M.balls){                                   // 防守段:提前把手摆到那个位置(不挥拳)
          if(b.hit||b.missed||b.mode!=='def') continue;
          if(b._bot==null) b._bot=Math.random()<acc;
          if(b._bot && now>=b.tHit-520) M.hands[b.hand].zone=b.lane;
        }
        for(const b of M.balls){
          if(b.hit||b.missed||b.mode==='def') continue;
          if(b._bot==null) b._bot=Math.random()<acc;
          if(!b._bot) continue;
          const t=b.tHit-cal;
          if(now>=t-8){ punch(b.hand,b.lane,t); break; }
        }
        return; }
    }
  }
  setInterval(tick, 16);
  S.started=true; L('bot started mode='+S.mode);
})();
