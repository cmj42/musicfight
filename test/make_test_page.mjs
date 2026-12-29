// Generates index.test.html = index.html + a test seam exposing module internals on window.__mf.
// Used only by the headless test harness; the shipped index.html is untouched.
import fs from 'node:fs';
const SRC = process.env.SRC||'index.html', OUT = process.env.OUT||'index.test.html';
const src = fs.readFileSync(new URL('../'+SRC, import.meta.url), 'utf8');
const hook = `
// ---- TEST SEAM (generated; not part of the shipped game) ----
Object.defineProperties(window.__mf, Object.getOwnPropertyDescriptors({
  get phase(){ return phase; }, set phase(v){ phase=v; },
  get started(){ return started; },
  get scene(){ return scene; }, get sceneIdx(){ return sceneIdx; }, set sceneIdx(v){ sceneIdx=v; }, playScene,
  get balls(){ return balls; }, get score(){ return score; }, get combo(){ return combo; },
  get enemyHP(){ return enemyHP; }, get playerHP(){ return playerHP; }, set playerHP(v){ playerHP=v; },
  get levelMaxHP(){ return levelMaxHP; }, get currentLevel(){ return currentLevel; },
  get saveData(){ return saveData; }, get cfg(){ return cfg; },
  get skillState(){ return skillState; }, get equippedSkills(){ return equippedSkills; }, get equippedAuto(){ return equippedAuto; },
  get autoState(){ return autoState; },
  get win(){ return win; }, get gameOver(){ return gameOver; }, get trainingMode(){ return trainingMode; },
  get escapeMode(){ return escapeMode; }, get escObs(){ return escObs; }, get playerLane(){ return playerLane; },
  get battleWave(){ return battleWave; }, get aborting(){ return aborting; }, get abortArmed(){ return abortArmed; },
  get midiSong(){ return midiSong; }, get atkChart(){ return atkChart; }, get stats(){ return stats; },
  get tutStep(){ return tutStep; }, get tutReps(){ return tutReps; }, get tutHoldUntil(){ return tutHoldUntil; },
  get noSkills(){ return noSkills; }, get gmenu(){ return gmenu; }, get pauseMenuOpen(){ return pauseMenuOpen; },
  get voteState(){ return voteState; }, get segEndMs(){ return segEndMs; }, get hpCutArmed(){ return hpCutArmed; },
  get silenceLane(){ return silenceLane; }, get hpLockUntil(){ return hpLockUntil; },
  get winAutoAt(){ return winAutoAt; },
  get specials(){ return specials; }, get lean(){ return lean; }, simLean,
  updateSwipe, menuGesture, updateGesture, get gest(){ return gest; }, get gestFb(){ return gestFb; }, get swipe(){ return swipe; },
  gameNow, startLevel, registerPunch, advanceScene, confirmReady, doMenu, enterGame, doNewGame,
  startTraining, openTrainingMenu, openPauseMenu, closePause, restartLevel, exitToMenu,
  proceedAfterWin, endGame, startCalib, cancelCalib, calibPunch, openStateMenu, stateNav, closeStateMenu,
  applyGrant, restart, persistSettings, loadLevelBgm, resetGame,
  LEVELS, SCENES, SKILLS, AUTO_SKILLS, get TUTORIAL(){ return TUTORIAL; }, set selectedChapter(v){ selectedChapter=v; }, r7OpenDuel:()=>openDuelMenu(), r7ClosePause:()=>closePause(), TUT_PUNCH, TUT_BLOCK, tutReset,
  get hands(){ return hands; }, get pops(){ return pops; }, get calib(){ return calib; },
  disablePose(){ pose=null; }, get detLatency(){ return detLatency; }, get fps(){ return fps; },
  processHand, classifyPts,
  get updateZones(){ return typeof updateZones==='function'?updateZones:null; },
  get applyBallHit(){ return typeof applyBallHit==='function'?applyBallHit:null; },
  get setHP(){ return v=>{ enemyHP=v; }; },
  tapPunches(){ if(window.__punchTap) return; window.__punchTap=true; window.__punchLog=[]; const orig=registerPunch;
    registerPunch=function(hand,lane,now,hitT){ window.__punchLog.push({hand,lane,now,hitT}); return orig.apply(this,arguments); }; },
  get openPauseMenuFn(){ return openPauseMenu; }, get skipTutorialFn(){ return typeof skipTutorial==='function'?skipTutorial:null; },
  // 双人拔河(第四轮)
  get DUEL(){ return typeof DUEL!=='undefined'?DUEL:null; },
  get duel(){ return typeof DUEL==='undefined'?null:{ openDuelMenu, duelPick, duelConfirm, enterDuel, duelPunch, duelPoseFrame, duelEnd, duelRematch,
    duelBackToList, scanLocalMusic, duelNav, get poseMax(){ return poseMax; }, get endAt(){ return DUEL.endAt; },
    tap(){ if(window.__duelTap) return; window.__duelTap=true; window.__duelLog=[]; const orig=duelPunch;
      duelPunch=function(pi,hand,lane,now,hitT){ window.__duelLog.push({pi,hand,lane,now,hitT}); return orig.apply(this,arguments); }; } }; },
  get usingSong(){ return usingSong; }, get songAnalysis(){ return songAnalysis; }, get songBuf(){ return songBuf; },
  get actx(){ return actx; }, analyzeSongBuffer,
  // 第五轮:成品音乐
  Music, get trackH(){ return trackH; }, get t0(){ return t0; }, audioLeadMs, bedWanted, get bgmReady(){ return bgmReady; }, get escDur(){ return escDur; },
  onEnemyDown, songPosMs, get songRef(){ return songRef; }, get jumpAt(){ return jumpAt; }, get atkMinHit(){ return atkMinHit; }, get atkCarry(){ return atkCarry; },
  get atkLoop(){ return atkLoop; }, get atkPassStartMs(){ return atkPassStartMs; }, get atkLoopLMs(){ return atkLoopLMs; },
}));
`;
const out = src.replace(/window\.__mf=\{laneFromY,newPunch,updatePunch,judgeHit\};/, m => m + hook);
if(out===src) throw new Error('seam anchor not found');
fs.writeFileSync(new URL('../'+OUT, import.meta.url), out);
console.log('wrote', OUT, 'from', SRC);
