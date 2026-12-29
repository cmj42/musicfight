// End-to-end judgment bot: plays a real battle by feeding SYNTHETIC WRIST LANDMARKS through the real detector
// (processHand → swing classifier / position zones → registerPunch), instead of calling registerPunch directly.
// Usage: node test/pose_bot.mjs <levelId> <motion|position|hold> [latencyMs]
//   motion   = swing from the guard so the wrist crosses the line on the beat (+latency)
//   position = move the hand into the zone just before the beat, back to guard after
//   hold     = position mode, but the hand is parked in the zone early and held (tests the dwell rule)
import { serve, launch, boot } from './smoke.mjs';
const [LEVEL = 'c1_1', MODE = 'motion', LAT = '110'] = process.argv.slice(2);
const PORT = +(process.env.PORT || 8135);
const srv = await serve(PORT);
const { browser, page, logs } = await launch();
await boot(page, `http://localhost:${PORT}/`);
await page.evaluate(() => { window.__mf.disablePose(); });
const res = await page.evaluate(async ([LEVEL, MODE, LAT]) => {
  const M = window.__mf, sleep = ms => new Promise(r => setTimeout(r, ms));
  M.cfg.judge = MODE === 'motion' ? 'motion' : 'position';
  const idx = M.LEVELS.findIndex(l => l.id === LEVEL); M.saveData.unlockedMax = Math.max(M.saveData.unlockedMax, idx);
  M.saveData.unlockedSkills = ['tether', 'pyre', 'ember', 'denoise']; M.equippedSkills.A = 'tether'; M.equippedSkills.B = 'pyre';   // 技能装上(按关卡进度还会被钳制)
  M.saveData.guardTaught=true; M.startLevel(idx);      // skip the block tutorial: this tool measures the fight itself
  for (let i = 0; i < 400 && M.phase !== 'game'; i++) { if (M.phase === 'cutscene') M.advanceScene(); if (M.phase === 'getset') M.confirmReady(); await sleep(60); }
  const body = { cx: 0.5, shoY: 0.30, hipY: 0.60, torso: 0.30, shoW: 0.20 };
  const GUARD = { left: [0.30, -0.55], right: [0.30, 0.55] };
  const ZONE = { left: { high: [-0.45, -0.5], low: [0.85, -0.5], mid: [0.32, 0.2] }, right: { high: [-0.45, 0.5], low: [0.85, 0.5], mid: [0.32, -0.2] } };
  const lat = +LAT;
  // each hand: a queue of planned moves {t0 (game ms, start), dur, to:[vy,hx], hold}
  const plan = { left: [], right: [] }, planned = new Set();
  const ease = u => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const jit = () => (rnd() - 0.5) * 0.006;
  function addMove(hand, lane, tHit, kind) {
    const to = ZONE[hand][lane];
    // plan in PHYSICAL time (the camera then sees it `lat` ms late; calibration -120 compensates)
    if (MODE === 'motion') plan[hand].push({ t0: tHit - 90, dur: 150, to, hold: 60, back: 170 });          // the wrist crosses the line ≈ on the beat
    else if (MODE === 'position') plan[hand].push({ t0: tHit - 160, dur: 200, to, hold: 200, back: 200 }); // enters the zone ≈ on the beat
    else plan[hand].push({ t0: tHit - 900, dur: 250, to, hold: 1050, back: 220 });                          // parked early, held through the window
    plan[hand].sort((a, b) => a.t0 - b.t0);
  }
  const lerp2 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  function posOf(hand, now) {                         // a later move interrupts the previous one from wherever the hand is
    const ms = plan[hand]; let cur = GUARD[hand];
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i]; if (now < m.t0) break;
      const nx = ms[i + 1], end = (nx && nx.t0 <= now) ? nx.t0 : now, from = cur;
      const t1 = m.t0 + m.dur, t2 = t1 + m.hold, t3 = t2 + m.back;
      cur = end < t1 ? lerp2(from, m.to, ease((end - m.t0) / m.dur)) : end < t2 ? m.to : end < t3 ? lerp2(m.to, GUARD[hand], ease((end - t2) / m.back)) : GUARD[hand];
    }
    return cur;
  }
  let skillsOpened = 0, skillsDone = 0, lastSkill = null; M.tapPunches();
  const t0wall = performance.now();
  while (M.phase === 'game' && performance.now() - t0wall < 120000) {
    const now = M.gameNow();
    // plan moves for balls coming up (one per ball)
    for (const b of M.balls) { if (b.missed && !b._logged) { b._logged = true; (window.__missed = window.__missed || []).push({ hand: b.hand, lane: b.lane, tHit: Math.round(b.tHit), planned: planned.has(b), skill: !!M.skillState.active }); }
      if (b.hit || b.missed || planned.has(b)) continue; if (b.tHit - now < 1400) { planned.add(b); addMove(b.hand, b.lane, b.tHit, 'ball'); } }
    // skills: open when ready (both hands to the trigger lane), then play the sequence
    const ss = M.skillState;
    if (!ss.active) { for (const s of ['A', 'B']) { const av = ss.available[s]; if (av && av.def && !lastSkill) { const ln = av.def.triggerLane; const t = now + 300; addMove('left', ln, t); addMove('right', ln, t); lastSkill = { t: now }; break; } } }
    if (ss.active && (!lastSkill || !lastSkill.active)) { skillsOpened++; lastSkill = { active: true, idx: -1 }; }
    if (ss.active && lastSkill && lastSkill.active && lastSkill.idx !== ss.active.index && !lastSkill.busy) {
      const m = ss.active.skill.sequence[ss.active.index]; if (m) { lastSkill.idx = ss.active.index; lastSkill.busy = true; const t = now + 350; addMove(m.hand, m.lane, t); setTimeout(() => { if (lastSkill) lastSkill.busy = false; }, MODE === 'hold' ? 1500 : 900); }
    }
    if (!ss.active && lastSkill && lastSkill.active) { skillsDone++; lastSkill = null; }
    if (lastSkill && !lastSkill.active && now - lastSkill.t > 2500) lastSkill = null;
    for (const hand of ['left', 'right']) {
      const [vy, hx] = posOf(hand, now - lat);            // the camera sees the hand `lat` ms late
      M.processHand(hand, { x: body.cx - hx * body.shoW + jit(), y: body.shoY + vy * body.torso + jit(), z: 0, visibility: 0.97 }, { z: 0 }, body, now);
    }
    if (M.updateZones) M.updateZones(body, now);
    await sleep(33);
  }
  return { phase: M.phase, win: M.win, stats: JSON.parse(JSON.stringify(M.stats)), hp: Math.round(M.playerHP), skillsOpened, skillsDone, judge: M.cfg.judge, missed: window.__missed || [], punches: (window.__punchLog||[]).map(e=>[e.hand[0],e.lane,Math.round(e.now),Math.round(e.hitT)]) };
}, [LEVEL, MODE, LAT]);
const s = res.stats, tot = s.perfect + s.good + s.miss;
console.log(`${LEVEL} ${MODE}: ${res.win ? 'WIN' : 'LOSS/' + res.phase}  perfect ${s.perfect}  good ${s.good}  miss ${s.miss}  clear ${s.clear || 0}  hit-rate ${tot ? Math.round((s.perfect + s.good) / tot * 100) : 0}%  HP ${res.hp}  skills opened ${res.skillsOpened}`);
if (res.missed.length){ console.log('missed:', JSON.stringify(res.missed)); for (const m of res.missed) console.log('  punches near', m.tHit, JSON.stringify(res.punches.filter(p => Math.abs(p[3] - m.tHit) < 1500))); }
for (const l of logs) if (!/GL Driver|gl_context|GPU stall/.test(l)) console.log(l);
await browser.close(); srv.close();
